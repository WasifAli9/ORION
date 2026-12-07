"""Prompt building."""

from orion.prompts import DEFAULT_PROFILE, build_classification_prompt, build_system_prompt


def test_classification_prompt_lists_topics_and_meta_topics():
    prompt = build_classification_prompt({"billing": "Documents: Fee Schedule"}, "ORION", DEFAULT_PROFILE)
    assert "billing\nDocuments: Fee Schedule" in prompt
    assert "\nagent_handover\n" in prompt and "\nout_of_scope\n" in prompt
    assert "No previous classification" in prompt
    assert '{"chapter_name": {"<chapter_1>": ' in prompt


def test_previous_classification_is_injected():
    prompt = build_classification_prompt({"billing": "x"}, "ORION", DEFAULT_PROFILE, {"billing": "late fee"})
    assert '{"chapter_name": {"billing": "late fee"}}' in prompt


def test_system_prompt_has_business_details():
    prompt = build_system_prompt("ORION", "Demo Net", "042 111 000 777", "Saturday", DEFAULT_PROFILE)
    assert "Demo Net" in prompt and "042 111 000 777" in prompt and "{" not in prompt
