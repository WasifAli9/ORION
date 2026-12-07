"""One customer turn: classify, retrieve, generate, verify."""

import asyncio
import json
import logging
import re
import time
from dataclasses import dataclass, field
from datetime import datetime
from zoneinfo import ZoneInfo

from orion.citations import extract_source_ids, pick_sources, to_widget_sources
from orion.config import Settings, get_settings
from orion.escalation import escalation_trigger
from orion.llm import classification_deployment, generation_deployment
from orion.pii import mask_pii
from orion.prompts import (
    CANNOT_CONFIRM,
    CONTEXT_INSTRUCTIONS,
    META_TOPIC_NAMES,
    RETRY_INSTRUCTIONS,
    build_classification_prompt,
    build_system_prompt,
    fixed_reply,
    load_profile,
)
from orion.retrieval import Passage
from orion.timing import log_latency_summary, record_step, start_latency_tracking
from orion.verify import verify_answer

logger = logging.getLogger(__name__)

MAX_TOPICS = 2
CLASSIFICATION_HISTORY_TURNS = 2
CLASSIFICATION_HISTORY_ASSISTANT_CHARS = 200
CLASSIFICATION_TTL = 900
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
    except Exception:
        logger.warning(f"Classification is not JSON: {response!r}")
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
    outcome: str  # verified | retried_verified | cannot_confirm | small_talk | fixed | escalate
    language: str
    sources: list[dict] = field(default_factory=list)
    claims_checked: int = 0
    chapters: dict[str, str] = field(default_factory=dict)
    escalation_trigger: str | None = None
    verification: dict = field(default_factory=dict)
    timings: dict = field(default_factory=dict)
    masked_query: str = ""


class RAGPipeline:
    def __init__(
        self,
        llm,
        retriever,
        topics_provider,
        redis=None,
        settings: Settings | None = None,
        profile: dict[str, str] | None = None,
    ):
        """llm.chat(messages, deployment, json_mode=, temperature=) -> str;
        retriever.search(query, topic, limit) -> list[Passage];
        topics_provider() -> awaitable {topic: description}; redis: optional redis.asyncio client."""
        self.llm = llm
        self.retriever = retriever
        self.topics_provider = topics_provider
        self.redis = redis
        self.s = settings or get_settings()
        self.profile = profile if profile is not None else load_profile(self.s.BUSINESS_PROFILE_FILE)

    async def _chat(self, messages: list[dict], deployment, step: str, **kw) -> str:
        start = time.time()
        try:
            return await self.llm.chat(messages, deployment, **kw)
        finally:
            record_step(step, time.time() - start)

    # ---- classification (LLM call 1) -------------------------------------------------
    async def _previous_chapters(self, conversation_id: str | None) -> dict | None:
        if not (self.redis and conversation_id):
            return None
        raw = await self.redis.get(f"orion:classification:{conversation_id}")
        return json.loads(raw) if raw else None

    async def _remember_chapters(self, conversation_id: str | None, chapters: dict) -> None:
        if self.redis and conversation_id and chapters and not any(c in META_TOPIC_NAMES for c in chapters):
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
        topics = await self.topics_provider()
        prompt = build_classification_prompt(
            topics, self.s.BUSINESS_NAME, self.profile, await self._previous_chapters(conversation_id)
        )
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
            *[self.retriever.search(q or query, topic or None, self.s.TOP_K) for topic, q in searches.items()]
        )
        seen, merged = set(), []
        for passages in results:  # topic 1 first, then topic 2
            for p in passages:
                if p.text not in seen:
                    seen.add(p.text)
                    merged.append(p)
        record_step("RetrievalTime", time.time() - start)
        return merged[: self.s.TOP_K]

    # ---- generation (LLM call 2) ----------------------------------------------------
    def _system_prompt(self) -> str:
        now = datetime.now(ZoneInfo("Asia/Karachi")).strftime("%A %d %B %Y, %I:%M %p")
        return build_system_prompt(self.s.APP_NAME, self.s.BUSINESS_NAME, self.s.BUSINESS_PHONE, now, self.profile)

    async def generate(
        self, query: str, passages: list[Passage], history: list[dict], extra: str = "", step: str = "GenerationTime"
    ) -> str:
        context = "\n\n".join(f"[Source {i}]\n{p.text}" for i, p in enumerate(passages, 1))
        system = (
            self._system_prompt()
            + CONTEXT_INSTRUCTIONS.replace("{context}", context or "(no information found)")
            + extra
        )
        messages = [
            {"role": "system", "content": system},
            *history[-self.s.CHAT_HISTORY_TURNS * 2 :],
            {"role": "user", "content": query},
        ]
        answer = await self._chat(messages, generation_deployment(self.s), step)
        if not answer.strip():
            short = "\n\n".join(f"[Source {i}]\n{p.text}" for i, p in enumerate(passages[:3], 1))
            messages[0]["content"] = self._system_prompt() + CONTEXT_INSTRUCTIONS.replace(
                "{context}", short or "(no information found)"
            )
            answer = await self._chat(messages, generation_deployment(self.s), "EmptyRetryTime")
        return answer

    # ---- one turn -------------------------------------------------------------------
    async def run(
        self,
        query: str,
        conversation_id: str | None = None,
        history: list[dict] | None = None,
        last_agent_message: str | None = None,
        unresolved_count: int = 0,
    ) -> TurnResult:
        start_latency_tracking()
        history = [
            {"role": m["role"], "content": mask_pii(m["content"]) if m["role"] == "user" else m["content"]}
            for m in history or []
        ]
        masked = mask_pii(query)
        language = detect_language(masked)

        def done(**kw) -> TurnResult:
            return TurnResult(language=language, masked_query=masked, timings=log_latency_summary(), **kw)

        trigger = escalation_trigger(masked, last_agent_message, unresolved_count)
        if trigger:
            return done(answer="", outcome="escalate", escalation_trigger=trigger)

        try:
            chapters = await self.classify(masked, history, conversation_id)
        except Exception as e:
            logger.error(f"Classification failed: {type(e).__name__}: {e}")
            chapters = {}

        if "agent_handover" in chapters:
            return done(answer="", outcome="escalate", escalation_trigger="explicit_request", chapters=chapters)
        for meta in ("user_goodbye", "out_of_scope"):
            if meta in chapters:
                reply = fixed_reply(meta, self.s.BUSINESS_NAME, self.profile)
                return done(answer=reply, outcome="fixed", chapters=chapters)

        passages = await self.retrieve(chapters, masked)
        draft = await self.generate(masked, passages, history)
        answer, ids = extract_source_ids(draft)
        source_map = {
            str(i): {"document_name": p.title, "heading": p.heading, "page_number": p.page_number}
            for i, p in enumerate(passages, 1)
        }
        cited = [passages[i - 1] for i in ids if 0 < i <= len(passages)]

        t = time.time()
        check = verify_answer(answer, [p.text for p in (cited or passages)])
        record_step("VerificationTime", time.time() - t)
        outcome = "verified" if ids else "small_talk"

        if not check.passed:
            draft = await self.generate(masked, passages, history, extra=RETRY_INSTRUCTIONS, step="RetryGenerationTime")
            answer, ids = extract_source_ids(draft)
            cited = [passages[i - 1] for i in ids if 0 < i <= len(passages)]
            check = verify_answer(answer, [p.text for p in (cited or passages)])
            outcome = "retried_verified"
        if not check.passed or any(answer.strip() == s for s in CANNOT_CONFIRM.values()):
            return done(
                answer=CANNOT_CONFIRM[language],
                outcome="cannot_confirm",
                chapters=chapters,
                verification=check.as_dict(),
            )

        sources = to_widget_sources(pick_sources(source_map, ids))
        return done(
            answer=answer,
            outcome=outcome if sources else "small_talk",
            sources=sources,
            claims_checked=len(check.claims),
            chapters=chapters,
            verification=check.as_dict(),
        )
