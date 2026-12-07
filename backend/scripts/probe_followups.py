"""Check that a follow-up like "and the replacement fee?" keeps the product of the earlier turn.

Makes five classification calls and nothing else. Exit code 0 only if every turn is right.

    uv run python scripts/probe_followups.py
"""

import asyncio

from _common import build_pipeline

# (customer message, word the rewritten search question must contain, or None for a handover)
TURNS = [
    ("What is the annual fee for the PayPak debit card?", "paypak"),
    ("And the replacement fee?", "paypak"),
    ("What is the daily transfer limit in the mobile app?", "mobile"),
    ("How do I register for it?", "mobile"),
    ("Can I speak to a senior agent?", None),
]


class MemoryRedis(dict):
    """The two Redis calls the pipeline makes, kept in memory for this run."""

    async def get(self, key):
        return dict.get(self, key)

    async def set(self, key, value, ex=None):
        self[key] = value


async def main() -> int:
    pipeline = build_pipeline(redis=MemoryRedis())
    history: list[dict] = []
    wrong = 0
    for text, product in TURNS:
        chapters = await pipeline.classify(text, history, "probe")
        if product:
            ok = bool(chapters) and all(product in search.lower() for search in chapters.values())
        else:
            ok = "agent_handover" in chapters
        wrong += not ok
        print(f"{'ok' if ok else 'WRONG':5} {text} -> {chapters}")
        history += [{"role": "user", "content": text}, {"role": "assistant", "content": "Understood."}]
    print(f"\n{len(TURNS)} turns, {wrong} wrong")
    return 1 if wrong else 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
