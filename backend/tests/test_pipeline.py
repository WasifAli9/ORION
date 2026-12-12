"""RAGPipeline with a fake LLM and fake search: no Foundry key or Qdrant needed."""

import asyncio

import httpx
import pytest
from openai import BadRequestError

from orion.pipeline import RAGPipeline, detect_language, parse_classification
from orion.retrieval import Passage
from orion.topics import TopicsUnavailableError

FEE = Passage(
    text="## Late payment\nA late fee of Rs 150 is added after the 15th.",
    score=1.0,
    title="Fee Schedule 2026",
    heading="Late payment",
    url="https://bank.example/fees",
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


async def classification_prompt(previous_chapters=None):
    return "Choose the chapters."


def run(llm, text="What is the late fee?", **kw):
    return asyncio.run(RAGPipeline(llm, FakeRetriever(), classification_prompt).run(text, "c1", [], **kw))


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


@pytest.mark.atc("ATC-09", "FR16.4")
def test_verified_answer_with_sources_uses_two_llm_calls():
    llm = FakeLLM(
        '{"chapter_name": {"billing": "late fee"}}', ["A late fee of Rs 150 applies after the 15th.\nSOURCES: 1"]
    )
    r = run(llm)
    assert r.outcome == "verified" and r.answer.startswith("A late fee of Rs 150")
    assert r.sources == [{"title": "Fee Schedule 2026", "section": "Late payment", "url": "https://bank.example/fees"}]
    assert r.claims_checked == 2 and llm.calls == ["classification", "generation"]
    assert {"ClassificationTime", "RetrievalTime", "GenerationTime", "VerificationTime", "TotalTime"} <= set(r.timings)


@pytest.mark.atc("ATC-17", "FR16.7, BR-06")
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


def test_a_number_from_a_passage_the_ai_did_not_name_is_accepted():
    class TwoPassages:
        async def search(self, query, topic=None, limit=8):
            return [FEE, Passage(text="Points are earned on every PKR 50 spent.", score=0.5, title="Cards")]

    llm = FakeLLM('{"chapter_name": {"billing": "x"}}', ["Earn points on every PKR 50 spent.\nSOURCES: 1"])
    r = asyncio.run(RAGPipeline(llm, TwoPassages(), classification_prompt).run("rewards?", "c1", []))
    assert r.outcome == "verified" and llm.calls == ["classification", "generation"]


@pytest.mark.atc("ATC-18", "FR16.7, BR-07")
def test_wrong_number_twice_escalates():
    llm = FakeLLM('{"chapter_name": {"billing": "late fee"}}', ["Rs 200.\nSOURCES: 1", "Rs 300.\nSOURCES: 1"])
    r = run(llm, "late fee kitni hai?")
    assert r.outcome == "escalate" and r.escalation_trigger == "verification_failed"
    assert r.verification["unsupported"] == ["300"]


def test_explicit_request_escalates_without_llm():
    llm = FakeLLM("{}", [])
    r = run(llm, "I want to talk to a person")
    assert r.outcome == "escalate" and r.escalation_trigger == "explicit_request" and llm.calls == []


@pytest.mark.atc("ATC-10", "FR16.1")
def test_meta_topics_short_circuit():
    r = run(FakeLLM('{"chapter_name": {"out_of_scope": "write a poem"}}', []), "write a poem")
    assert r.outcome == "fixed" and "only able to help" in r.answer
    r = run(FakeLLM('{"chapter_name": {"agent_handover": "x"}}', []), "can someone call me back")
    assert r.outcome == "escalate"


@pytest.mark.atc("ATC-11", "FR16.1, REL-3")
def test_classifier_failure_still_answers():
    class Broken(FakeLLM):
        async def chat(self, messages, deployment, json_mode=False, temperature=0.3):
            if json_mode:
                raise TimeoutError("classifier down")
            return await super().chat(messages, deployment, json_mode, temperature)

    r = run(Broken("", ["Hello! How can I help?\nSOURCES: none"]), "hi, are you there?")
    assert r.outcome == "small_talk" and r.answer == "Hello! How can I help?"


@pytest.mark.parametrize("text", ["hlo", "Hi!", "hello", "Assalam o Alaikum", "salam", "السلام علیکم"])
def test_a_plain_greeting_is_answered_without_ai(text):
    llm = FakeLLM("{}", [])
    r = run(llm, text)
    assert r.outcome == "fixed" and r.answer and llm.calls == []


@pytest.mark.parametrize("text", ["What is your name?", "who are you", "aap ka naam kya hai?", "آپ کا نام کیا ہے؟"])
def test_orion_says_its_name_without_ai(text):
    llm = FakeLLM("{}", [])
    r = run(llm, text)
    assert r.outcome == "fixed" and "ORION" in r.answer and llm.calls == []


def test_the_sources_line_is_asked_for_after_the_question():
    """Earlier answers in the history have no SOURCES line, and the AI copies that."""
    sent = []

    class Recording(FakeLLM):
        async def chat(self, messages, deployment, json_mode=False, temperature=0.3):
            sent.append(messages)
            return await super().chat(messages, deployment, json_mode, temperature)

    run(Recording('{"chapter_name": {"billing": "x"}}', ["Rs 150.\nSOURCES: 1"]))
    assert sent[1][-2]["role"] == "user"
    assert sent[1][-1]["role"] == "system" and "SOURCES:" in sent[1][-1]["content"]


def test_a_greeting_with_a_question_goes_to_the_ai():
    llm = FakeLLM('{"chapter_name": {"billing": "late fee"}}', ["Rs 150 after the 15th.\nSOURCES: 1"])
    assert run(llm, "hi, what is the late fee?").outcome == "verified"


@pytest.mark.atc("ATC-22", "SEC-6, ADR-0005")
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
    asyncio.run(RAGPipeline(llm, FakeRetriever(), classification_prompt).run("and the late fee?", "c2", history))
    assert not any("482913" in text for text in seen)


@pytest.mark.atc("ATC-13", "FR2.8")
def test_bank_no_answer_reply_is_kept_and_counts_as_cannot_confirm():
    reply = "Sorry, I do not have that right now. Shall I connect you with our contact centre at (021) 111 014 014?"
    llm = FakeLLM('{"chapter_name": {"billing": "x"}}', [f"{reply}\nSOURCES: unavailable"])
    r = run(llm)
    assert (r.outcome, r.answer, r.sources) == ("cannot_confirm", reply, [])
    assert llm.calls == ["classification", "generation"]


def test_both_chapters_reach_the_answer():
    class PerTopic:
        async def search(self, query, topic=None, limit=8):
            return [Passage(text=f"{topic} {i}", score=1.0) for i in range(limit)]

    pipeline = RAGPipeline(None, PerTopic(), None)
    found = asyncio.run(pipeline.retrieve({"deposit": "a", "schedule_of_charges": "b"}, "q"))
    limit = pipeline.s.PASSAGES_PER_TOPIC
    assert [p.text for p in found] == [
        f"{topic} {i}" for topic in ("deposit", "schedule_of_charges") for i in range(limit)
    ]


def test_missing_chapter_descriptions_are_not_hidden():
    async def missing(previous_chapters=None):
        raise TopicsUnavailableError("no descriptions")

    with pytest.raises(TopicsUnavailableError):
        asyncio.run(RAGPipeline(FakeLLM("{}", []), FakeRetriever(), missing).run("What is the fee?"))


def test_content_filter_gives_the_bank_refusal():
    class Blocked(FakeLLM):
        async def chat(self, messages, deployment, json_mode=False, temperature=0.3):
            response = httpx.Response(400, request=httpx.Request("POST", "http://test"))
            raise BadRequestError("blocked", response=response, body={"code": "content_filter"})

    r = run(Blocked("", []))
    assert (r.outcome, r.answer) == ("fixed", "Unfortunately, I can't assist with that.")


def test_unreadable_classification_is_not_written_to_the_log(caplog):
    assert parse_classification("customer said something private") == {}
    assert "not JSON" in caplog.text and "private" not in caplog.text


def test_turn_is_logged_without_the_customer_text(caplog):
    caplog.set_level("INFO", logger="orion")
    run(FakeLLM('{"chapter_name": {"billing": "secret plan"}}', ["Hello!\nSOURCES: none"]), "my secret plan")
    assert "Turn c1: outcome=small_talk" in caplog.text and "secret" not in caplog.text


def test_warm_up_never_raises_when_azure_is_down():
    class Down:
        async def chat(self, *args, **kw):
            raise TimeoutError

        async def embed_query(self, text):
            raise TimeoutError

    asyncio.run(RAGPipeline(Down(), Down(), None).warm_up())


class MemoryRedis:
    def __init__(self):
        self.data, self.ttl = {}, {}

    async def get(self, key):
        return self.data.get(key)

    async def set(self, key, value, ex=None):
        self.data[key], self.ttl[key] = value, ex

    async def scan_iter(self, match):
        for key in list(self.data):
            if key.startswith(match.rstrip("*")):
                yield key

    async def delete(self, *keys):
        for key in keys:
            self.data.pop(key, None)


def answers(redis):
    return [k for k in redis.data if k.startswith("orion:answer:")]


ANSWER = "A late fee of Rs 150 applies after the 15th.\nSOURCES: 1"


def ask(redis, text, history=(), llm=None):
    llm = llm or FakeLLM('{"chapter_name": {"billing": "late fee"}}', [ANSWER])
    result = asyncio.run(
        RAGPipeline(llm, FakeRetriever(), classification_prompt, redis=redis).run(text, "c1", list(history))
    )
    return result, llm


def test_the_same_first_question_is_answered_from_the_cache():
    redis = MemoryRedis()
    first, _ = ask(redis, "What is the late fee?")
    again, llm = ask(redis, "  what is the LATE fee  ")
    assert llm.calls == [] and again.answer == first.answer and again.outcome == "verified"
    assert again.sources == first.sources and again.chapters == {"billing": "late fee"}
    assert "CacheTime" in again.timings


def test_follow_ups_private_data_and_failed_checks_are_not_cached():
    redis = MemoryRedis()
    ask(redis, "What is the late fee?", history=[{"role": "user", "content": "card fee?"}])
    ask(redis, "My CNIC is 42101-1234567-1, what is the late fee?")
    ask(
        redis,
        "What is the late fee for cards?",
        llm=FakeLLM('{"chapter_name": {"b": "x"}}', ["Rs 999.\nSOURCES: 1"] * 2),
    )
    assert answers(redis) == []


def test_a_greeting_before_the_question_still_counts_as_first():
    redis = MemoryRedis()
    ask(redis, "What is the late fee?")
    _, llm = ask(
        redis,
        "What is the late fee?",
        history=[{"role": "user", "content": "hi"}, {"role": "assistant", "content": "Hello"}],
    )
    assert llm.calls == []


def test_clearing_the_cache_forgets_every_answer():
    from orion.cache import clear_answers

    redis = MemoryRedis()
    ask(redis, "What is the late fee?")
    redis.data["orion:session:x"] = "kept"
    asyncio.run(clear_answers(redis))
    assert answers(redis) == [] and redis.data["orion:session:x"] == "kept"


class StreamingLLM(FakeLLM):
    async def stream(self, messages, deployment, temperature=0.3):
        self.calls.append("generation")
        answer = self.answers.pop(0)
        for i in range(0, len(answer), 7):
            yield answer[i : i + 7]


def run_streaming(*answers):
    shown = []

    async def on_text(text):
        shown.append(text)

    llm = StreamingLLM('{"chapter_name": {"billing": "late fee"}}', answers)
    return run(llm, on_text=on_text), shown


def test_checked_lines_are_shown_before_the_answer_is_finished():
    r, shown = run_streaming("The late fee is Rs 150.\nIt applies after the 15th.\nSOURCES: 1")
    assert shown == ["The late fee is Rs 150.", "The late fee is Rs 150.\nIt applies after the 15th."]
    assert r.outcome == "verified" and r.answer == shown[-1]


@pytest.mark.atc("ATC-19", "FR16.7, BR-07")
def test_a_line_with_a_wrong_number_is_never_shown():
    r, shown = run_streaming(
        "Here is the fee.\nThe late fee is Rs 200.\nPay after the 15th.\nSOURCES: 1",
        "The late fee is Rs 150.\nSOURCES: 1",
    )
    assert shown == ["Here is the fee."]
    assert r.outcome == "retried_verified" and "150" in r.answer


@pytest.mark.atc("ATC-12", "FR2.8")
def test_a_clarifying_question_is_marked_and_has_no_sources():
    question = "Do you mean the Conventional or the Islamic account?"
    r = run(FakeLLM('{"chapter_name": {"billing": "fee"}}', [f"{question}\nSOURCES: clarify"]))
    assert (r.outcome, r.answer, r.sources) == ("clarified", question, [])
