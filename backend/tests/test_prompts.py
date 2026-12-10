"""The Bank AL Habib prompt file and what ORION supplies to it."""

import asyncio
import hashlib
import json
from pathlib import Path

import pytest

from orion import bahl_prompts, prompts, topics
from orion.prompts import build_classification_prompt, build_system_prompt
from orion.topics import TopicsUnavailableError

EXPECTED_SHA256 = "1fead4b07dd5b92d254fec2ef1b0b22f143e9ac24b4f657324e98d400463e574"
STORED = json.dumps({"Deposit": {"query_engine": "deposit", "description": "Savings accounts."}})


class FakeRedis:
    def __init__(self, value):
        self.value = value

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass

    async def get(self, key):
        return self.value if key == "query_engine:bahl" else None


def test_bank_prompt_file_changes_only_the_name():
    assert hashlib.sha256(Path(bahl_prompts.__file__).read_bytes()).hexdigest() == EXPECTED_SHA256


def test_classification_prompt_lists_stored_and_routing_chapters(monkeypatch):
    monkeypatch.setattr(topics, "_redis", lambda: FakeRedis(STORED))
    prompt = asyncio.run(build_classification_prompt({"deposit": "savings"}))
    assert "\ndeposit\nSavings accounts.\n" in prompt
    assert all(f"\n{name}\n" in prompt for name in ("agent_handover", "user_goodbye", "out_of_scope"))
    assert '{"chapter_name": {"deposit": "savings"}}' in prompt


def test_missing_chapter_descriptions_are_an_error(monkeypatch):
    monkeypatch.setattr(topics, "_redis", lambda: FakeRedis(None))
    with pytest.raises(TopicsUnavailableError):
        asyncio.run(build_classification_prompt())


def test_system_prompt_is_the_bank_text_then_the_sources_rule():
    prompt = build_system_prompt("[Source 1]\nFee {x} is Rs 150.", "Monday")
    assert prompt.startswith(bahl_prompts.BASE_SYSTEM_PROMPT.split("{current_datetime}")[0] + "Monday")
    assert "Fee {x} is Rs 150." in prompt and "{context}" not in prompt
    assert prompt.endswith(prompts.SOURCES_RULE + prompts.CLARIFY_RULE)


def test_the_answer_prompt_allows_one_clarifying_question():
    prompt = build_system_prompt("[Source 1]\nFees.", "Monday")
    assert "ONE short clarifying question" in prompt and "SOURCES: clarify" in prompt
