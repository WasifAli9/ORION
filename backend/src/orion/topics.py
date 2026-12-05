"""Knowledge-base topics and their descriptions, read from the query-engine file."""

import json
from pathlib import Path


class TopicsUnavailableError(RuntimeError):
    pass


def load_topics(path: str | Path) -> dict[str, str]:
    """{topic: description} from a query-engine file: {"<label>": {"query_engine": ..., "description": ...}}."""
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as e:
        raise TopicsUnavailableError(f"Cannot read the query-engine file {path}: {e}") from e
    if not isinstance(data, dict) or not data:
        raise TopicsUnavailableError(f"{path} must hold a non-empty JSON object")
    topics = {}
    for label, entry in data.items():
        entry = entry if isinstance(entry, dict) else {}
        name, description = entry.get("query_engine"), entry.get("description")
        if not (isinstance(name, str) and name.strip() and isinstance(description, str) and description.strip()):
            raise TopicsUnavailableError(f"{path}: entry {label!r} needs a non-empty 'query_engine' and 'description'")
        topics[name.strip()] = description.strip()
    return topics
