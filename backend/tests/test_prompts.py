"""Prompt building."""

from orion.prompts import build_classification_prompt, build_system_prompt


def test_classification_prompt_lists_topics_and_meta_topics():
    prompt = build_classification_prompt({"billing": "Documents: Fee Schedule"}, "ORION")
    assert "topic_name: billing" in prompt and "Documents: Fee Schedule" in prompt
    assert "topic_name: agent_handover" in prompt and "topic_name: out_of_scope" in prompt
    assert "No previous classification" in prompt
    assert '{"chapter_name": {"<topic_name>": "<information_to_search>"}}' in prompt


def test_previous_classification_is_injected():
    prompt = build_classification_prompt({"billing": "x"}, "ORION", {"billing": "late fee"})
    assert '{"chapter_name": {"billing": "late fee"}}' in prompt


def test_system_prompt_has_business_details():
    prompt = build_system_prompt("ORION", "Demo Net", "042 111 000 777", "Saturday")
    assert "Demo Net" in prompt and "042 111 000 777" in prompt and "{" not in prompt
