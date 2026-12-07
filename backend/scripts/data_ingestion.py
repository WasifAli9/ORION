"""Store the knowledge-base documents in Qdrant, one collection per topic (from the BAHL prototype).

Sends the document text to Azure to be embedded, which costs money. Safe to run again after a
stop: unchanged files are skipped, and changed or deleted files lose their old chunks. Check the
result with check_topics.py --stored.

    uv run python scripts/data_ingestion.py --topic schedule_of_charges
    uv run python scripts/data_ingestion.py --all
"""

import argparse
import asyncio
import logging
import time

from orion.config import get_settings
from orion.embeddings import AzureEmbedder
from orion.ingest import ingest_directory, kb_files
from orion.logs import setup_logging
from orion.retrieval import qdrant_client
from orion.topics import load_topics

logger = logging.getLogger("orion.data_ingestion")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    choice = parser.add_mutually_exclusive_group(required=True)
    choice.add_argument("--topic", action="append", help="topic folder to load; can be repeated")
    choice.add_argument("--all", action="store_true", help="load every topic")
    args = parser.parse_args()
    s = get_settings()
    folders = {topic for _, topic in kb_files(s.KB_DIR)}
    topics = sorted(folders if args.all else set(args.topic))
    if not topics:
        raise SystemExit(f"No documents found in {s.KB_DIR}")
    if unknown := set(topics) - folders:
        raise SystemExit(f"No documents for: {', '.join(sorted(unknown))}. Topics: {', '.join(sorted(folders))}")
    if undescribed := set(topics) - set(load_topics(s.QUERY_ENGINE_FILE)):
        raise SystemExit(f"Not in the query-engine file, so never searched: {', '.join(sorted(undescribed))}")
    setup_logging()
    start = time.time()
    # Many retries: a large file can hit the Azure rate limit.
    failed = asyncio.run(ingest_directory(qdrant_client(s), AzureEmbedder(s, max_retries=8), s.KB_DIR, topics, s))
    logger.info(f"Ingestion complete: {len(topics)} topics in {time.time() - start:.0f}s, {len(failed)} files failed")
    for name in failed:
        logger.error(f"FAILED: {name}")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
