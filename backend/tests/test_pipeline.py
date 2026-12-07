"""RAGPipeline with a fake LLM and fake search: no Foundry key or Qdrant needed."""

import asyncio

from orion.pipeline import RAGPipeline, detect_language, parse_classification
from orion.prompts import CANNOT_CONFIRM
from orion.retrieval import Passage

FEE = Passage(
    text="## Late payment\nA late fee of Rs 150 is added after the 15th.",
    score=1.0,
    title="Fee Schedule 2026",
    heading="Late payment",
    page_number=3,
)


class FakeLLM:
    def __init__(self, classification, answers):
        self.classification = classification
        self.answers = list(answers)
        self.calls = []

    async def chat(self, messages, deployment, json_mode=False, temperature=0.3):
        self.calls.append("classification" if json_mode else "generation")
        return self.classification if json_mode else self.answers.pop(0)


class FakeRetriever:
    async def search(self, query, topic=None, limit=8):
        return [FEE]


async def topics():
    return {"billing": "Documents: Fee Schedule 2026"}


def run(llm, text="What is the late fee?", **kw):
    return asyncio.run(RAGPipeline(llm, FakeRetriever(), topics).run(text, "c1", [], **kw))


def test_parse_classification_formats():
    assert parse_classification('{"chapter_name": {"billing": "late fee", "a": "b", "c": "d"}}') == {
        "billing": "late fee",
        "a": "b",
    }
    assert parse_classification('```json\n[{"billing": "x"}]\n```') == {"billing": "x"}
    assert parse_classification("not json") == {}


def test_detect_language():
    assert detect_language("late fee kitni hai?") == "roman"
    assert detect_language("فیس کتنی ہے") == "ur"
    assert detect_language("What is the fee?") == "en"


def test_verified_answer_with_sources_uses_two_llm_calls():
    llm = FakeLLM(
        '{"chapter_name": {"billing": "late fee"}}', ["A late fee of Rs 150 applies after the 15th.\nSOURCES: 1"]
    )
    r = run(llm)
    assert r.outcome == "verified" and r.answer.startswith("A late fee of Rs 150")
    assert r.sources == [{"title": "Fee Schedule 2026", "section": "Late payment", "page": 3}]
    assert r.claims_checked == 2 and llm.calls == ["classification", "generation"]
    assert {"ClassificationTime", "RetrievalTime", "GenerationTime", "VerificationTime", "TotalTime"} <= set(r.timings)


def test_wrong_number_is_retried_then_fixed():
    llm = FakeLLM(
        '{"chapter_name": {"billing": "late fee"}}',
        [
            "The late fee is Rs 200.\nSOURCES: 1",
            "The late fee is Rs 150 after the 15th.\nSOURCES: 1",
        ],
    )
    r = run(llm)
    assert r.outcome == "retried_verified" and "150" in r.answer


def test_wrong_number_twice_gives_cannot_confirm():
    llm = FakeLLM('{"chapter_name": {"billing": "late fee"}}', ["Rs 200.\nSOURCES: 1", "Rs 300.\nSOURCES: 1"])
    r = run(llm, "late fee kitni hai?")
    assert r.outcome == "cannot_confirm" and r.answer == CANNOT_CONFIRM["roman"]
    assert r.verification["unsupported"] == ["300"]


def test_explicit_request_escalates_without_llm():
    llm = FakeLLM("{}", [])
    r = run(llm, "I want to talk to a person")
    assert r.outcome == "escalate" and r.escalation_trigger == "explicit_request" and llm.calls == []


def test_meta_topics_short_circuit():
    r = run(FakeLLM('{"chapter_name": {"out_of_scope": "write a poem"}}', []), "write a poem")
    assert r.outcome == "fixed" and "only able to help" in r.answer
    r = run(FakeLLM('{"chapter_name": {"agent_handover": "x"}}', []), "can someone call me back")
    assert r.outcome == "escalate"


def test_classifier_failure_still_answers():
    class Broken(FakeLLM):
        async def chat(self, messages, deployment, json_mode=False, temperature=0.3):
            if json_mode:
                raise TimeoutError("classifier down")
            return await super().chat(messages, deployment, json_mode, temperature)

    r = run(Broken("", ["Hello! How can I help?\nSOURCES: none"]), "hi")
    assert r.outcome == "small_talk" and r.answer == "Hello! How can I help?"


def test_pii_is_masked_before_llm():
    llm = FakeLLM('{"chapter_name": {"billing": "x"}}', ["Noted.\nSOURCES: none"])
    r = run(llm, "my cnic is 42101-1234567-1, what is the late fee?")
    assert "[CNIC]" in r.masked_query and "42101" not in r.masked_query


def test_pii_in_history_is_masked_before_llm():
    seen = []

    class Recording(FakeLLM):
        async def chat(self, messages, deployment, json_mode=False, temperature=0.3):
            seen.extend(m["content"] for m in messages)
            return await super().chat(messages, deployment, json_mode, temperature)

    llm = Recording('{"chapter_name": {"billing": "x"}}', ["Noted.\nSOURCES: none"])
    history = [
        {"role": "user", "content": "my otp is 482913"},
        {"role": "assistant", "content": "Please never share it."},
    ]
    asyncio.run(RAGPipeline(llm, FakeRetriever(), topics).run("and the late fee?", "c2", history))
    assert not any("482913" in text for text in seen)
