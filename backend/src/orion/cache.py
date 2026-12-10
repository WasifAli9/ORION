"""Answers to opening questions, kept in Redis so the same question is answered at once."""

import hashlib
import json
import re

PREFIX = "orion:answer:"
TTL_SECONDS = 24 * 3600  # ponytail: one day; re-storing the documents clears it sooner


def _key(question: str) -> str:
    # Same words only: case, spaces and punctuation are ignored, so "Gold" and "Platinum" never match.
    words = re.sub(r"[^\w]+", " ", question.lower()).strip()
    return PREFIX + hashlib.sha256(words.encode()).hexdigest()


async def find(redis, question: str) -> dict | None:
    raw = await redis.get(_key(question))
    return json.loads(raw) if raw else None


async def keep(redis, question: str, answer: dict) -> None:
    await redis.set(_key(question), json.dumps(answer), ex=TTL_SECONDS)


async def clear_answers(redis) -> int:
    keys = [key async for key in redis.scan_iter(match=PREFIX + "*")]
    if keys:
        await redis.delete(*keys)
    return len(keys)
