"""Compare the knowledge-base folders with the query-engine topics, and optionally with Qdrant.

A topic whose name differs from its folder, or that has no stored chunks, finds nothing when a
search is limited to it. Makes no AI calls and changes nothing.

    uv run python scripts/check_topics.py
    uv run python scripts/check_topics.py --stored
"""

import argparse
import asyncio

from orion.config import get_settings
from orion.ingest import kb_files
from orion.retrieval import collection_name, qdrant_client
from orion.topics import load_topics


async def stored_chunks(topics: list[str], s) -> dict[str, int]:
    client = qdrant_client(s)
    counts = {}
    for topic in topics:
        name = collection_name(topic)
        counts[topic] = (await client.count(name)).count if await client.collection_exists(name) else 0
    return counts


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--stored", action="store_true", help="also count the chunks stored in Qdrant")
    args = parser.parse_args()
    s = get_settings()
    folders = [topic for _, topic in kb_files(s.KB_DIR)]
    described = set(load_topics(s.QUERY_ENGINE_FILE))
    topics = sorted(described | set(folders))
    stored = asyncio.run(stored_chunks(topics, s)) if args.stored else {}
    problems = 0
    for topic in topics:
        notes = []
        if topic not in folders:
            notes.append("NO FILES")
        if topic not in described:
            notes.append("NO DESCRIPTION")
        if args.stored and not stored[topic]:
            notes.append("NOTHING STORED")
        problems += bool(notes)
        count = f"{stored[topic]:5} chunks" if args.stored else ""
        print(f"{topic:30} {folders.count(topic):4} files {count} {', '.join(notes)}".rstrip())
    print(f"\n{len(topics)} topics, {problems} with a problem")
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main())
