"""Escalation rules for ORION chat (SRS M10, FR17.1).

Ported from the Orion-2 prototype handover rules (rag.py: _EXPLICIT_PERSON_REQUEST,
_AFFIRMATIVE, _AGENT_OFFER, _SENSITIVE_HANDOVER), generalised from banking to any
business. Triggers, highest priority first:

1. explicit_request   - the customer asks for a person, or accepts an offered agent
2. sensitive_topic    - fraud/complaint-type keywords that must go to a human
3. unresolved_turns   - the bot could not confirm an answer N turns in a row

The sentiment trigger (3 negative turns) is added after the demo, with the sentiment model.
"""

import re

UNRESOLVED_LIMIT = 2

_EXPLICIT_PERSON_REQUEST = re.compile(
    r"\b(?:connect|speak|talk|transfer|put me through|baat)\b.{0,50}"
    r"\b(?:agent|human|representative|person|insaan|operator)\b"
    r"|\b(?:agent|human|representative|person|insaan|operator)\b.{0,30}"
    r"\b(?:connect|speak|talk|transfer|baat|chahiye)\b"
    r"|(?:ایجنٹ|انسان|آپریٹر|نمائندے).{0,30}(?:بات|رابطہ)|(?:بات|رابطہ).{0,30}(?:ایجنٹ|انسان|آپریٹر|نمائندے)"
    r"|^\s*(?:(?:live|senior|human)\s+)?(?:agent|operator)\s*[?.!]*$",
    re.IGNORECASE,
)

_AFFIRMATIVE = re.compile(
    r"^\s*(?:yes(?:,? please)?|sure|okay|ok|go ahead|please do|"
    r"jee|ji|haan|theek hai|bilkul|جی|ہاں|ٹھیک ہے)\s*[.!]*$",
    re.IGNORECASE,
)

# Wording ORION itself uses when it offers a human (see chat.py prompts).
_AGENT_OFFER = re.compile(
    r"connect you.{0,30}(?:agent|person|operator)|human agent|live agent|"
    r"agent se connect|operator se baat",
    re.IGNORECASE,
)

_SENSITIVE_TOPIC = re.compile(
    r"\b(?:fraud\w*|scam\w*|phish\w*|unauthori[sz]ed|stolen|hack\w*|legal action|"
    r"court|lawyer|harass\w*)\b|فراڈ|دھوکہ|چوری",
    re.IGNORECASE,
)


def accepted_agent_offer(text: str, last_agent_message: str | None) -> bool:
    """True when the customer says "yes" right after ORION offered a human."""
    return bool(
        last_agent_message
        and _AFFIRMATIVE.fullmatch(text or "")
        and _AGENT_OFFER.search(last_agent_message)
    )


def escalation_trigger(
    text: str,
    last_agent_message: str | None = None,
    unresolved_count: int = 0,
) -> str | None:
    """Return the trigger name if this customer turn must escalate, else None."""
    if _EXPLICIT_PERSON_REQUEST.search(text or "") or accepted_agent_offer(text, last_agent_message):
        return "explicit_request"
    if _SENSITIVE_TOPIC.search(text or ""):
        return "sensitive_topic"
    if unresolved_count >= UNRESOLVED_LIMIT:
        return "unresolved_turns"
    return None
