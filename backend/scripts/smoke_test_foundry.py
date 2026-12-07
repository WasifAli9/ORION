"""Check that embeddings, classification and generation really work. Run this first when keys arrive.

Calls the same pipeline methods a customer question uses. Makes two AI calls (a third if the
answer comes back empty) and needs no Qdrant. Exit code 0 only if every step passes.

    uv run python scripts/smoke_test_foundry.py
"""

import asyncio
import time

from _common import build_pipeline

from orion.citations import extract_source_ids
from orion.config import get_settings
from orion.retrieval import Passage, embed_query
from orion.topics import load_topics

QUERY = "What documents do I need to open an account?"
PASSAGE = Passage(text="## Opening an account\nBring a valid CNIC and proof of income.", score=1.0)
SETTINGS = [
    "FOUNDRY_PRIMARY_ENDPOINT",
    "FOUNDRY_PRIMARY_API_KEY",
    "FOUNDRY_SECONDARY_BACKUP_ENDPOINT_1",
    "FOUNDRY_SECONDARY_BACKUP_API_KEY_1",
    "FOUNDRY_CLASSIFICATION_DEPLOYMENT_NAME",
    "FOUNDRY_GENERATION_DEPLOYMENT_NAME",
]


async def check_embeddings(pipeline) -> str:
    dense, sparse = embed_query(QUERY, pipeline.s)
    assert any(dense) and sparse.indices, "empty vectors"
    return f"{len(dense)} numbers by meaning, {len(sparse.indices)} words"


async def check_classification(pipeline) -> str:
    chapters = await pipeline.classify(QUERY, [], None)
    known = load_topics(pipeline.s.QUERY_ENGINE_FILE)
    assert chapters, "no topic came back (empty or not JSON)"
    assert set(chapters) <= set(known), f"topic is not in the query-engine file: {chapters}"
    return str(chapters)


async def check_generation(pipeline) -> str:
    draft = await pipeline.generate(QUERY, [PASSAGE], [])
    assert draft.strip(), "empty answer: raise FOUNDRY_GENERATION_MAX_TOKENS or lower the reasoning effort"
    assert "<think>" not in draft, "the model's hidden reasoning leaked into the answer"
    answer, ids = extract_source_ids(draft)
    assert ids, f"no SOURCES line, so the answer would show no sources: {draft!r}"
    return f"{answer!r}, sources {ids}"


async def main() -> int:
    s = get_settings()
    for name in SETTINGS:
        print(f"{'set    ' if getattr(s, name) else 'MISSING'} {name}")
    pipeline = build_pipeline()
    failed = 0
    for name, check in (
        ("embeddings", check_embeddings),
        ("classification", check_classification),
        ("generation", check_generation),
    ):
        start = time.time()
        try:
            status, detail = "PASS", await check(pipeline)
        except Exception as exc:
            status, detail = "FAIL", f"{type(exc).__name__}: {exc}"
            failed += 1
        print(f"{status} {name} ({time.time() - start:.1f}s): {detail}")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
