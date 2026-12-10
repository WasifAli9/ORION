"""Store the knowledge-base documents in Qdrant, one collection per topic (from the BAHL prototype).

With no arguments it loads every topic.

Sends the document text to Azure to be embedded, which costs money. Safe to run again after a
stop: unchanged files are skipped, and changed or deleted files lose their old chunks. Check the
result with check_topics.py --stored.

    uv run python scripts/data_ingestion.py
    uv run python scripts/data_ingestion.py --topic schedule_of_charges
"""

import argparse
import asyncio
import logging
import time

import redis.asyncio as redis

from orion.cache import clear_answers
from orion.config import get_settings
from orion.embeddings import AzureEmbedder
from orion.ingest import ingest_directory, kb_files
from orion.logs import setup_logging
from orion.retrieval import qdrant_client
from orion.topics import load_topics

logger = logging.getLogger("orion.data_ingestion")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--topic", action="append", help="load only this topic folder; can be repeated")
    args = parser.parse_args()
    s = get_settings()
    folders = {topic for _, topic in kb_files(s.KB_DIR)}
    topics = sorted(set(args.topic) if args.topic else folders)
    if not topics:
        raise SystemExit(f"No documents found in {s.KB_DIR}")
    if unknown := set(topics) - folders:
        raise SystemExit(f"No documents for: {', '.join(sorted(unknown))}. Topics: {', '.join(sorted(folders))}")
    if undescribed := set(topics) - set(load_topics(s.QUERY_ENGINE_FILE)):
        raise SystemExit(f"Not in the query-engine file, so never searched: {', '.join(sorted(undescribed))}")
    setup_logging()
    start = time.time()
    # Many retries: a large file can hit the Azure rate limit. The backup is only for errors, to not pay twice.
    embedder = AzureEmbedder(s, max_retries=8, backup_after=None)
    failed = asyncio.run(ingest_directory(qdrant_client(s), embedder, s.KB_DIR, topics, s))
    cleared = asyncio.run(_clear_cached_answers(s))
    logger.info(f"Cleared {cleared} cached answers, so customers get answers from the new documents")
    logger.info(f"Ingestion complete: {len(topics)} topics in {time.time() - start:.0f}s, {len(failed)} files failed")
    for name in failed:
        logger.error(f"FAILED: {name}")
    return 1 if failed else 0


async def _clear_cached_answers(s) -> int:
    client = redis.Redis(host=s.REDIS_HOST, port=s.REDIS_PORT, db=s.REDIS_DB, password=s.REDIS_PASSWORD or None)
    try:
        return await clear_answers(client)
    finally:
        await client.aclose()


if __name__ == "__main__":
    raise SystemExit(main())
