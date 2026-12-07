"""Run hybrid search only (no AI calls) and print what comes back. For debugging search.

uv run python scripts/retrieve_only.py "debit card annual fee"
uv run python scripts/retrieve_only.py "debit card annual fee" --topic schedule_of_charges --limit 5
"""

import argparse
import asyncio
import time

from orion.config import get_settings
from orion.retrieval import Retriever


async def run(query: str, topic: str | None, limit: int, full: bool) -> None:
    retriever = Retriever(settings=get_settings())
    start = time.time()
    passages = await retriever.search(query, topic=topic, limit=limit)
    print(f"{len(passages)} passages in {1000 * (time.time() - start):.0f} ms (topic: {topic or 'all'})\n")
    for i, p in enumerate(passages, 1):
        page = f", page {p.page_number}" if p.page_number else ""
        print(f"[{i}] score {p.score:.4f} | {p.topic} | {p.title} / {p.heading}{page}")
        text = p.text.strip()
        print(text if full else text.replace("\n", " ")[:300], end="\n\n")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("query")
    parser.add_argument("--topic", help="limit the search to one topic (chapter)")
    parser.add_argument("--limit", type=int, default=5)
    parser.add_argument("--full", action="store_true", help="print whole passages")
    args = parser.parse_args()
    asyncio.run(run(args.query, args.topic, args.limit, args.full))


if __name__ == "__main__":
    main()
