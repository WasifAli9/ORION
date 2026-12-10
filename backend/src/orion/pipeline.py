"""One customer turn: classify, retrieve, generate, verify."""

import asyncio
import json
import logging
import re
import time
from dataclasses import dataclass, field
from datetime import datetime
from zoneinfo import ZoneInfo

from openai import BadRequestError

from orion import cache
from orion.citations import extract_source_ids, pick_sources, to_widget_sources
from orion.config import Settings, get_settings
from orion.escalation import escalation_trigger
from orion.llm import classification_deployment, generation_deployment
from orion.pii import mask_pii
from orion.prompts import (
    CANNOT_CONFIRM,
    CONTENT_FILTER_RESPONSE,
    FIXED_REPLIES,
    RETRY_INSTRUCTIONS,
    ROUTING_CHAPTERS,
    SOURCES_REMINDER,
    build_system_prompt,
    instant_reply,
)
from orion.retrieval import Passage
from orion.timing import log_latency_summary, record_step, start_latency_tracking
from orion.topics import TopicsUnavailableError
from orion.verify import verify_answer

logger = logging.getLogger(__name__)

MAX_TOPICS = 2
CLASSIFICATION_HISTORY_TURNS = 2
CLASSIFICATION_HISTORY_ASSISTANT_CHARS = 200
CLASSIFICATION_TTL = 900
GENERATION_TEMPERATURE = 0.7  # as in the BAHL prototype (Orion-3)
_NO_ANSWER = re.compile(r"\bSOURCES[\s*_]*:[\s*_]*unavailable\b", re.I)
_CLARIFY = re.compile(r"\bSOURCES[\s*_]*:[\s*_]*clarify\b", re.I)
_URDU_SCRIPT = re.compile(r"[؀-ۿ]")
_ROMAN_URDU = re.compile(
    r"\b(?:kya|kaise|kitna|kitni|mujhe|mera|meri|aap|hai|hain|nahi|chahiye|karna|batao|batain|ka|ki|ke)\b",
    re.I,
)


def detect_language(text: str) -> str:
    if _URDU_SCRIPT.search(text or ""):
        return "ur"
    return "roman" if _ROMAN_URDU.search(text or "") else "en"


def parse_classification(response: str, max_topics: int = MAX_TOPICS) -> dict[str, str]:
    text = (response or "").strip()
    fence = re.search(r"```[ \t]*(?:json)?[ \t]*\r?\n(.*?)\r?\n[ \t]*```", text, re.S)
    if fence:
        text = fence.group(1).strip()
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        logger.warning(f"Classification is not JSON ({len(text)} characters, error at {e.pos})")
        return {}
    items: list = []
    if isinstance(data, dict):
        inner = data.get("chapter_name", data)
        items = list(inner.items()) if isinstance(inner, dict) else []
    elif isinstance(data, list):
        items = [kv for d in data if isinstance(d, dict) for kv in d.items()]
    topics = {str(k).strip(): str(v).strip() if v is not None else "" for k, v in items if str(k).strip()}
    return dict(list(topics.items())[:max_topics])


@dataclass
class TurnResult:
    answer: str
    outcome: str  # verified | retried_verified | cannot_confirm | clarified | small_talk | fixed | escalate
    language: str
    sources: list[dict] = field(default_factory=list)
    claims_checked: int = 0
    chapters: dict[str, str] = field(default_factory=dict)
    escalation_trigger: str | None = None
    verification: dict = field(default_factory=dict)
    timings: dict = field(default_factory=dict)
    masked_query: str = ""


class RAGPipeline:
    def __init__(self, llm, retriever, classification_prompt, redis=None, settings: Settings | None = None):
        """llm.chat(messages, deployment, json_mode=, temperature=) -> str;
        retriever.search(query, topic, limit) -> list[Passage];
        classification_prompt(previous_chapters) -> awaitable str; redis: optional redis.asyncio client."""
        self.llm = llm
        self.retriever = retriever
        self.classification_prompt = classification_prompt
        self.redis = redis
        self.s = settings or get_settings()

    async def _chat(self, messages: list[dict], deployment, step: str, **kw) -> str:
        start = time.time()
        try:
            return await self.llm.chat(messages, deployment, **kw)
        finally:
            record_step(step, time.time() - start)

    async def warm_up(self) -> None:
        """Open the Azure connections, so the first question does not wait for them."""
        hello = [{"role": "user", "content": "Reply with ok"}]
        results = await asyncio.gather(
            self.llm.chat(hello, generation_deployment(self.s)),
            *[self.retriever.embed_query("ok") for _ in range(MAX_TOPICS)],
            return_exceptions=True,
        )
        for e in results:
            if isinstance(e, Exception):
                logger.warning(f"Warm-up failed: {type(e).__name__}")

    # ---- classification (LLM call 1) -------------------------------------------------
    async def _previous_chapters(self, conversation_id: str | None) -> dict | None:
        if not (self.redis and conversation_id):
            return None
        raw = await self.redis.get(f"orion:classification:{conversation_id}")
        return json.loads(raw) if raw else None

    async def _remember_chapters(self, conversation_id: str | None, chapters: dict) -> None:
        if self.redis and conversation_id and chapters and not any(c in ROUTING_CHAPTERS for c in chapters):
            await self.redis.set(f"orion:classification:{conversation_id}", json.dumps(chapters), ex=CLASSIFICATION_TTL)

    @staticmethod
    def _classification_history(history: list[dict]) -> list[dict]:
        recent = history[-(CLASSIFICATION_HISTORY_TURNS * 2) :]
        return [
            {
                "role": m["role"],
                "content": m["content"][:CLASSIFICATION_HISTORY_ASSISTANT_CHARS]
                if m["role"] == "assistant"
                else m["content"],
            }
            for m in recent
        ]

    async def classify(self, query: str, history: list[dict], conversation_id: str | None) -> dict[str, str]:
        prompt = await self.classification_prompt(await self._previous_chapters(conversation_id))
        messages = [
            {"role": "system", "content": prompt},
            *self._classification_history(history),
            {"role": "user", "content": query},
        ]
        response = await self._chat(
            messages, classification_deployment(self.s), "ClassificationTime", json_mode=True, temperature=0.3
        )
        chapters = parse_classification(response)
        await self._remember_chapters(conversation_id, chapters)
        return chapters

    # ---- retrieval ------------------------------------------------------------------
    async def retrieve(self, chapters: dict[str, str], query: str) -> list[Passage]:
        start = time.time()
        searches = chapters or {"": query}
        results = await asyncio.gather(
            *[
                self.retriever.search(q or query, topic or None, self.s.PASSAGES_PER_TOPIC)
                for topic, q in searches.items()
            ]
        )
        seen, merged = set(), []
        for p in (p for found in results for p in found):
            if p.text not in seen:
                seen.add(p.text)
                merged.append(p)
        record_step("RetrievalTime", time.time() - start)
        return merged

    # ---- generation (LLM call 2) ----------------------------------------------------
    @staticmethod
    def _system_prompt(passages: list[Passage]) -> str:
        now = datetime.now(ZoneInfo("Asia/Karachi")).strftime("%A %d %B %Y, %I:%M %p")
        return build_system_prompt("\n\n".join(f"[Source {i}]\n{p.text}" for i, p in enumerate(passages, 1)), now)

    async def generate(
        self,
        query: str,
        passages: list[Passage],
        history: list[dict],
        extra: str = "",
        step: str = "GenerationTime",
        on_text=None,
    ) -> str:
        messages = [
            {"role": "system", "content": self._system_prompt(passages) + extra},
            *history[-self.s.CHAT_HISTORY_TURNS * 2 :],
            {"role": "user", "content": query},
            {"role": "system", "content": SOURCES_REMINDER},
        ]
        if on_text:
            answer = await self._stream(messages, passages, step, on_text)
        else:
            answer = await self._chat(messages, generation_deployment(self.s), step, temperature=GENERATION_TEMPERATURE)
        if not answer.strip():
            messages[0]["content"] = self._system_prompt(passages[:3])
            answer = await self._chat(messages, generation_deployment(self.s), "EmptyRetryTime")
        return answer

    async def _stream(self, messages: list[dict], passages: list[Passage], step: str, on_text) -> str:
        """The whole draft. on_text gets the answer so far after each finished line that passes the number check."""
        start = time.time()
        evidence = [p.text for p in passages]
        draft, checked, shown, holding = "", 0, "", False
        try:
            deployment = generation_deployment(self.s)
            async for piece in self.llm.stream(messages, deployment, temperature=GENERATION_TEMPERATURE):
                draft += piece
                end = draft.rfind("\n")
                if holding or end < checked:
                    continue
                for line in draft[checked:end].split("\n"):
                    text = extract_source_ids(line)[0]
                    # Nothing after a failing line is shown: the whole answer is about to be rewritten.
                    if not verify_answer(text, evidence).passed:
                        holding = True
                        break
                    so_far = f"{shown}\n{text}" if shown else text
                    if so_far.rstrip() != shown.rstrip():
                        if not shown.strip():
                            record_step("FirstLineTime", time.time() - start)
                        await on_text(so_far.rstrip())
                    shown = so_far
                checked = end + 1
            return draft
        finally:
            record_step(step, time.time() - start)

    # ---- one turn -------------------------------------------------------------------
    async def run(
        self,
        query: str,
        conversation_id: str | None = None,
        history: list[dict] | None = None,
        last_agent_message: str | None = None,
        unresolved_count: int = 0,
        unresolved_limit: int = 2,
        on_text=None,
    ) -> TurnResult:
        start_latency_tracking()
        history = [
            {"role": m["role"], "content": mask_pii(m["content"]) if m["role"] == "user" else m["content"]}
            for m in history or []
        ]
        masked = mask_pii(query)
        language = detect_language(masked)

        def done(**kw) -> TurnResult:
            result = TurnResult(language=language, masked_query=masked, timings=log_latency_summary(), **kw)
            logger.info(
                f"Turn {conversation_id}: outcome={result.outcome} trigger={result.escalation_trigger} "
                f"topics={list(result.chapters)} sources={len(result.sources)}"
            )
            return result

        trigger = escalation_trigger(masked, last_agent_message, unresolved_count, unresolved_limit)
        if trigger:
            return done(answer="", outcome="escalate", escalation_trigger=trigger)
        if reply := instant_reply(masked):
            return done(answer=reply, outcome="fixed")

        # Only a first question without private data: a follow-up's answer depends on the chat before it.
        cacheable = (
            bool(self.redis)
            and masked == query
            and all(m["role"] != "user" or instant_reply(m["content"]) for m in history)
        )
        if cacheable:
            t = time.time()
            hit = await cache.find(self.redis, masked)
            record_step("CacheTime", time.time() - t)
            if hit:
                await self._remember_chapters(conversation_id, hit["chapters"])
                return done(**hit)

        try:
            chapters = await self.classify(masked, history, conversation_id)
        except TopicsUnavailableError:
            raise
        except Exception as e:
            logger.error(f"Classification failed: {type(e).__name__}: {e}")
            chapters = {}

        if "agent_handover" in chapters:
            return done(answer="", outcome="escalate", escalation_trigger="explicit_request", chapters=chapters)
        for meta in ("user_goodbye", "out_of_scope"):
            if meta in chapters:
                return done(answer=FIXED_REPLIES[meta], outcome="fixed", chapters=chapters)

        passages = await self.retrieve(chapters, masked)
        try:
            draft = await self.generate(masked, passages, history, on_text=on_text)
        except BadRequestError as e:
            if e.code != "content_filter":
                raise
            return done(answer=CONTENT_FILTER_RESPONSE, outcome="fixed", chapters=chapters)
        answer, ids = extract_source_ids(draft)
        source_map = {
            str(i): {"document_name": p.title, "heading": p.heading, "url": p.url} for i, p in enumerate(passages, 1)
        }

        t = time.time()
        check = verify_answer(answer, [p.text for p in passages])
        record_step("VerificationTime", time.time() - t)
        outcome = "verified" if ids else "small_talk"

        if not check.passed:
            draft = await self.generate(masked, passages, history, extra=RETRY_INSTRUCTIONS, step="RetryGenerationTime")
            answer, ids = extract_source_ids(draft)
            check = verify_answer(answer, [p.text for p in passages])
            outcome = "retried_verified"
        if not check.passed:
            return done(
                answer="",
                outcome="escalate",
                escalation_trigger="verification_failed",
                chapters=chapters,
                verification=check.as_dict(),
            )
        if _CLARIFY.search(draft):
            return done(answer=answer, outcome="clarified", chapters=chapters, verification=check.as_dict())
        if _NO_ANSWER.search(draft):
            return done(
                answer=answer or CANNOT_CONFIRM[language],
                outcome="cannot_confirm",
                chapters=chapters,
                verification=check.as_dict(),
            )

        sources = to_widget_sources(pick_sources(source_map, ids))
        if cacheable and sources:
            await cache.keep(
                self.redis,
                masked,
                {
                    "answer": answer,
                    "outcome": "verified",
                    "sources": sources,
                    "claims_checked": len(check.claims),
                    "chapters": chapters,
                    "verification": check.as_dict(),
                },
            )
        return done(
            answer=answer,
            outcome=outcome if sources else "small_talk",
            sources=sources,
            claims_checked=len(check.claims),
            chapters=chapters,
            verification=check.as_dict(),
        )
