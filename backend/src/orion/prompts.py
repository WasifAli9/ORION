"""The Bank AL Habib prompts (bahl_prompts.py, only the assistant's name is changed) and what ORION adds around them."""

import re
import sys
from types import ModuleType, SimpleNamespace

from orion.topics import load_knowledge_summaries


def _provide(module_name: str, **names) -> None:
    module = ModuleType(module_name)
    module.__dict__.update(names)
    sys.modules[module_name] = module


# bahl_prompts.py keeps the original text, so its two imports from the old project are supplied here.
_provide("src.common.config.settings", settings=SimpleNamespace(ENABLE_AGENT_HANDOVER=True))
_provide(
    "src.projects.bank_al_habib.config.chapter_summaries",
    load_knowledge_summaries=load_knowledge_summaries,
)

from orion.bahl_prompts import (  # noqa: E402
    BASE_SYSTEM_PROMPT,
    CONTENT_FILTER_RESPONSE,
    CONTEXT_INSTRUCTIONS,
    HARDCODED_RESPONSES,
    build_classification_prompt,
)

__all__ = [
    "CANNOT_CONFIRM",
    "CONTENT_FILTER_RESPONSE",
    "FIXED_REPLIES",
    "RETRY_INSTRUCTIONS",
    "ROUTING_CHAPTERS",
    "SOURCES_REMINDER",
    "SOURCES_RULE",
    "build_classification_prompt",
    "build_system_prompt",
    "instant_reply",
]

ROUTING_CHAPTERS = set(HARDCODED_RESPONSES)

# The bank's file leaves the goodbye text to the chat channel.
FIXED_REPLIES = {
    "user_goodbye": "Thank you for contacting Bank AL Habib. Goodbye!",
    "out_of_scope": HARDCODED_RESPONSES["out_of_scope"],
}

# Shown when an answer still fails the number check after the retry.
CANNOT_CONFIRM = {
    "en": "I can't confirm that from our documents. Would you like me to connect you with a human agent?",
    "roman": (
        "Main yeh hamare documents se confirm nahi kar sakta. "
        "Kya aap chahenge ke main aapko human agent se connect karwa doon?"
    ),
    "ur": "میں ہمارے دستاویزات سے اس کی تصدیق نہیں کر سکتا۔ کیا آپ چاہیں گے کہ میں آپ کو کسی نمائندے سے ملا دوں؟",
}

# A message that is only a greeting, or only asks ORION's name, gets its reply at once, without an AI call.
_INSTANT_REPLIES = (
    (
        re.compile(r"\W*(?:hi+|hello+|hlo+|helo+|hey+|good (?:morning|afternoon|evening))\W*", re.I),
        "Hello! How can I assist you with your Bank AL Habib needs today?",
    ),
    (
        re.compile(r"\W*(?:as+alam\W*(?:[ou]\W*)?ala[iy]kum|a?s+ala+m|aoa)\W*", re.I),
        "Wa alaikum assalam! Main Bank AL Habib ke hawale se aap ki kya madad kar sakta hoon?",
    ),
    (
        re.compile(r"\W*(?:ال?سلام\s*(?:و\s*)?علیکم|سلام|ہیلو)\W*"),
        "وعلیکم السلام! میں بینک الحبیب کے حوالے سے آپ کی کیا مدد کر سکتا ہوں؟",
    ),
    (
        re.compile(r"\W*(?:what(?: i|')?s your name|who are you)\W*", re.I),
        "I am ORION, the AI assistant for Bank AL Habib. How can I help you today?",
    ),
    (
        re.compile(r"\W*(?:(?:aap|ap) ?ka naam kya (?:hai|he)|(?:aap|ap|tum) (?:kaun|kon) (?:hain|hai|ho))\W*", re.I),
        "Main ORION hoon, Bank AL Habib ka AI assistant. Main aap ki kya madad kar sakta hoon?",
    ),
    (
        re.compile(r"\W*(?:آپ کا نام کیا ہے|آپ کون ہیں)\W*"),
        "میں ORION ہوں، بینک الحبیب کا اے آئی معاون۔ میں آپ کی کیا مدد کر سکتا ہوں؟",
    ),
)

SOURCES_RULE = """
# Sources (MANDATORY)
- Each passage in the information starts with a label like [Source 3].
- After your reply, add ONE final line. The system removes it before the user sees the reply, so
  it does not count as citing or mentioning the information. Write it in exactly this format, in
  English, whatever language the reply is in:
  SOURCES: 3, 7
  listing only the sources you actually used. Include every source you took a figure, fee,
  limit, date or fact from.
- If you apologized because you do not have the answer, write: SOURCES: unavailable
- If you used no source for any other reason (greeting, thanks, small talk), write: SOURCES: none
- Never mention source numbers or "[Source N]" anywhere else in the reply.
"""

# As in the Orion-2 and Orion-4 prompts: ask once when the unnamed variant changes the answer.
CLARIFY_RULE = """
# Broad or Ambiguous Queries (CRITICAL, overrides the follow-up rule above)
- When the user wants ONE value or ONE action ("I want to open an account", "I need a card",
  "what is the profit rate?") and the information shows it for more than one variant (Conventional
  and Islamic, or several account, card or fee types), do not assume one.
  Ask ONE short clarifying question that names the options, for example:
  "Are you interested in a Conventional or an Islamic account?"
- When the user asks to learn about a whole product family, do not ask. Give an overview: a short
  heading for each variant in the information with its key limits, fees and features, then the
  features they all share.
- If the user has named the variant, or it is clear from the conversation, answer directly.
- Ask at most once about the same thing. If the user does not choose, answer for the most common
  variant and say which one it is.
- After a clarifying question write: SOURCES: clarify
"""

# Sent after the question: earlier answers in the history have no SOURCES line, and the AI copies that.
SOURCES_REMINDER = "End your reply with the SOURCES: line, as instructed."

RETRY_INSTRUCTIONS = """
Your previous draft contained figures that are not in the information. Write the answer again
using ONLY figures that appear word for word in the information above. If the information
does not contain the answer, say that you do not have it, as instructed above.
"""


def instant_reply(text: str) -> str | None:
    return next((reply for pattern, reply in _INSTANT_REPLIES if pattern.fullmatch(text)), None)


def build_system_prompt(context: str, current_datetime: str) -> str:
    return (
        BASE_SYSTEM_PROMPT.replace("{current_datetime}", current_datetime)
        + CONTEXT_INSTRUCTIONS.replace("{context}", context or "(no information found)")
        + SOURCES_RULE
        + CLARIFY_RULE
    )
