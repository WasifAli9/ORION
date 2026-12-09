"""Rules that decide when a chat turn is escalated to a human."""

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
    return bool(last_agent_message and _AFFIRMATIVE.fullmatch(text or "") and _AGENT_OFFER.search(last_agent_message))


def escalation_trigger(
    text: str,
    last_agent_message: str | None = None,
    unresolved_count: int = 0,
    unresolved_limit: int = UNRESOLVED_LIMIT,
) -> str | None:
    """Return the trigger name if this customer turn must escalate, else None."""
    # An unanswered question always ends with an offer of a person, in the AI's own words.
    accepted = accepted_agent_offer(text, last_agent_message) or (
        unresolved_count > 0 and _AFFIRMATIVE.fullmatch(text or "")
    )
    if _EXPLICIT_PERSON_REQUEST.search(text or "") or accepted:
        return "explicit_request"
    if _SENSITIVE_TOPIC.search(text or ""):
        return "sensitive_topic"
    if unresolved_count >= unresolved_limit:
        return "unresolved_turns"
    return None
