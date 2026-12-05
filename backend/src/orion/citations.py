"""Sources: which knowledge-base chunks an ORION answer used (SRS FR2.4, FR16.8).

The chat pipeline numbers the retrieved chunks [Source 1..N] and keeps
{N -> document_name, heading, page_number} for the turn. The model ends its
answer with a "SOURCES: 2, 5" line; extract_source_ids() strips that line and
pick_sources() turns the ids into sources, dropping ids the model made up.
Ported from the Orion-1 prototype (services/sources.py).
"""

import json
import re

import logging

logger = logging.getLogger(__name__)

SOURCES_TTL_S = 24 * 60 * 60

# Tolerates Markdown around the label, e.g. "**SOURCES:** 2, 5".
# "SOURCES: ..." at the end of a line: on its own line, or glued to the last
# sentence/cell ("...at ORION. SOURCES: none"). Mid-line only the
# upper-case label the prompt asks for counts; any case at the line start. At
# least one id (also as "[Source 2]") or "none" must follow, so answer text like
# "Sources: salary" or a "**Funding sources:**" heading is kept.
_ID_CHAR = r"(?:[\s*_,.\[\]]|(?i:source))"
_SOURCES_TAIL = re.compile(
    r"(?:^[\s*_]*(?i:sources)|\s*[*_]*\bSOURCES)[\s*_]*:"
    rf"({_ID_CHAR}*\d(?:{_ID_CHAR}|\d)*|[\s*_]*(?i:none)[\s*_.]*)$"
)
_SOURCE_LABEL = re.compile(r" ?\[Source \d+\]", re.IGNORECASE)


def sources_cache_key(conversation_id: str, message_id: str) -> str:
    return f"orion:sources:{conversation_id}:{message_id}"


def extract_source_ids(response: str) -> tuple[str, list[int]]:
    """Strip "SOURCES: ..." lines and stray "[Source N]" labels so they never
    reach the customer. Returns (answer, ids from the last SOURCES line, in the
    model's order). No such line (fixed replies, fallback) -> ids []."""
    if not isinstance(response, str):
        return response, []
    kept, ids, found = [], [], False
    for line in response.split("\n"):
        match = _SOURCES_TAIL.search(line)
        if match:
            found = True
            ids = [int(n) for n in re.findall(r"\d+", match.group(1))]  # "none" -> []
            line = line[: match.start()].rstrip()
            if not line:
                continue
        kept.append(line)
    if not found:
        logger.info("No SOURCES line in answer; returning no sources")
    answer = _SOURCE_LABEL.sub("", "\n".join(kept)).rstrip()
    return answer, ids


def pick_sources(source_map: dict, ids: list[int]) -> list[dict]:
    """Keep ids that exist in the cached map (drops made-up ids), in the
    model's order, without repeating the same document/heading/page."""
    sources, seen = [], set()
    for source_id in ids:
        source = source_map.get(str(source_id))
        if not source:
            continue
        document_name = source.get("document_name")
        heading = source.get("heading")
        page_number = source.get("page_number")
        if (document_name, heading, page_number) in seen:
            continue
        seen.add((document_name, heading, page_number))
        sources.append(
            {
                "id": source_id,
                "document_name": document_name,
                "heading": heading,
                "page_number": page_number,
            }
        )
    return sources


async def resolve_sources(redis_client, conversation_id, message_id, ids) -> list[dict]:
    if not ids:
        return []
    try:
        raw = await redis_client.get(sources_cache_key(conversation_id, message_id))
        source_map = json.loads(raw) if raw else {}
    except Exception as e:
        logger.error(f"Could not read sources for {conversation_id}: {e}")
        return []
    return pick_sources(source_map, ids)


def format_sources_section(sources: list[dict]) -> str:
    """'**Sources**' list appended to the shown answer; '' when there are none."""
    lines = []
    for source in sources:
        page = f"p. {source['page_number']}" if source.get("page_number") else None
        parts = [source.get("document_name"), source.get("heading"), page]
        label = " – ".join(str(part) for part in parts if part)
        if label:
            lines.append(f"- {label}")
    return "\n\n**Sources**\n" + "\n".join(lines) if lines else ""


def to_widget_sources(sources: list[dict]) -> list[dict]:
    """Shape sources the way the chat widget shows them: {title, section, page}."""
    return [
        {
            "title": source.get("document_name"),
            "section": source.get("heading"),
            "page": source.get("page_number"),
        }
        for source in sources
        if source.get("document_name")
    ]
