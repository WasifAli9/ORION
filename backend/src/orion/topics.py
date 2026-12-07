"""Knowledge-base topics and their descriptions.

The query-engine file is published to Redis at start-up, and the Bank AL Habib classification
prompt reads them from there, as in the prototypes.
"""

import json
from pathlib import Path

import redis
import redis.asyncio
from redis.exceptions import RedisError

from orion.config import Settings, get_settings

QUERY_ENGINE_KEY = "query_engine:bahl"


class TopicsUnavailableError(RuntimeError):
    pass


def parse_topics(raw: str, source: str) -> dict[str, str]:
    """{topic: description} from query-engine JSON: {"<label>": {"query_engine": ..., "description": ...}}."""
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as e:
        raise TopicsUnavailableError(f"{source} is not valid JSON: {e}") from e
    if not isinstance(data, dict) or not data:
        raise TopicsUnavailableError(f"{source} must hold a non-empty JSON object")
    topics = {}
    for label, entry in data.items():
        entry = entry if isinstance(entry, dict) else {}
        name, description = entry.get("query_engine"), entry.get("description")
        if not (isinstance(name, str) and name.strip() and isinstance(description, str) and description.strip()):
            raise TopicsUnavailableError(
                f"{source}: entry {label!r} needs a non-empty 'query_engine' and 'description'"
            )
        topics[name.strip()] = description.strip()
    return topics


def _read(path: str | Path) -> str:
    try:
        return Path(path).read_text(encoding="utf-8")
    except OSError as e:
        raise TopicsUnavailableError(f"Cannot read the query-engine file {path}: {e}") from e


def load_topics(path: str | Path) -> dict[str, str]:
    return parse_topics(_read(path), str(path))


def _connection(s: Settings) -> dict:
    return {
        "host": s.REDIS_HOST,
        "port": s.REDIS_PORT,
        "db": s.REDIS_DB,
        "password": s.REDIS_PASSWORD or None,
        "decode_responses": True,
    }


def _redis() -> redis.asyncio.Redis:
    return redis.asyncio.Redis(**_connection(get_settings()))


def publish_topics(settings: Settings | None = None) -> None:
    """Copy the query-engine file to Redis. Call once at start-up."""
    s = settings or get_settings()
    raw = _read(s.QUERY_ENGINE_FILE)
    parse_topics(raw, s.QUERY_ENGINE_FILE)
    try:
        with redis.Redis(**_connection(s)) as client:
            client.set(QUERY_ENGINE_KEY, raw)
    except RedisError as e:
        raise TopicsUnavailableError(f"Cannot write the topics to Redis: {e}") from e


async def load_knowledge_summaries() -> str:
    """The stored topics in the layout the Bank AL Habib prompt expects."""
    try:
        async with _redis() as client:
            raw = await client.get(QUERY_ENGINE_KEY)
    except RedisError as e:
        raise TopicsUnavailableError(f"Cannot read the topics from Redis: {e}") from e
    if not raw:
        raise TopicsUnavailableError(f"Redis key {QUERY_ENGINE_KEY!r} is empty: run publish_topics() first")
    topics = parse_topics(raw, f"Redis key {QUERY_ENGINE_KEY!r}")
    return "\n" + "\n\n".join(f"{name}\n{description}" for name, description in topics.items()) + "\n\n\n"
