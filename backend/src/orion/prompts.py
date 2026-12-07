"""The Bank AL Habib prompts (bahl_prompts.py, never edited) and what ORION adds around them."""

import sys
from types import ModuleType, SimpleNamespace

from orion.topics import load_knowledge_summaries


def _provide(module_name: str, **names) -> None:
    module = ModuleType(module_name)
    module.__dict__.update(names)
    sys.modules[module_name] = module


# bahl_prompts.py must stay identical to the original, so its two imports from the old project are supplied here.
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
    "SOURCES_RULE",
    "build_classification_prompt",
    "build_system_prompt",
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

RETRY_INSTRUCTIONS = """
Your previous draft contained figures that are not in the information. Write the answer again
using ONLY figures that appear word for word in the information above. If the information
does not contain the answer, say that you do not have it, as instructed above.
"""


def build_system_prompt(context: str, current_datetime: str) -> str:
    return (
        BASE_SYSTEM_PROMPT.replace("{current_datetime}", current_datetime)
        + CONTEXT_INSTRUCTIONS.replace("{context}", context or "(no information found)")
        + SOURCES_RULE
    )
