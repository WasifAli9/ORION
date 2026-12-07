"""Loading a knowledge-base folder into an in-memory Qdrant, with fake embeddings."""

import asyncio
from types import SimpleNamespace

import numpy as np
import pytest
from qdrant_client import AsyncQdrantClient
from qdrant_client.http.exceptions import ResponseHandlingException

from orion import ingest
from orion.config import Settings

S = Settings(_env_file=None)


def page(last_word):
    return f"# Product\nThe bank offers this product to every customer in all of its branches: {last_word}"


class FakeModel:
    embedding_size = 2

    def __init__(self, make):
        self.make, self.texts = make, []

    def embed(self, texts, batch_size):
        self.texts += texts
        return [self.make() for _ in texts]


@pytest.fixture
def embedded(monkeypatch):
    dense = FakeModel(lambda: np.array([1.0, 0.0]))
    sparse = FakeModel(lambda: SimpleNamespace(indices=np.array([1]), values=np.array([1.0])))
    monkeypatch.setattr(ingest, "dense_model", lambda name: dense)
    monkeypatch.setattr(ingest, "sparse_model", lambda name: sparse)
    return dense.texts


@pytest.fixture
def kb(tmp_path):
    for name, word in (("deposit/a.md", "Savings"), ("deposit/b.md", "Current"), ("cards/c.md", "Visa")):
        path = tmp_path / name
        path.parent.mkdir(exist_ok=True)
        path.write_text(page(word))
    return tmp_path


async def load(client, kb, topics=None):
    return await ingest.ingest_directory(client, kb, topics, S, report=lambda line: None)


async def stored(client):
    points, _ = await client.scroll(S.QDRANT_COLLECTION, limit=100)
    return sorted(p.payload["text"].split()[-1] for p in points)


def test_second_run_adds_and_embeds_nothing(kb, embedded):
    async def go():
        client = AsyncQdrantClient(":memory:")
        assert await load(client, kb) == []
        assert await load(client, kb) == []
        assert await stored(client) == ["Current", "Savings", "Visa"]
        assert len(embedded) == 3

    asyncio.run(go())


def test_changed_and_deleted_files_replace_their_old_chunks(kb, embedded):
    async def go():
        client = AsyncQdrantClient(":memory:")
        (kb / "deposit/a.md").write_text(
            "# A\n" + "\n\n".join(f"Paragraph {i} describes old account rules. " * 5 for i in range(60))
        )
        await load(client, kb)
        assert len(await stored(client)) > 3
        (kb / "deposit/a.md").write_text(page("New"))
        (kb / "deposit/b.md").unlink()
        await load(client, kb)
        assert await stored(client) == ["New", "Visa"]

    asyncio.run(go())


def test_chunks_from_the_old_loader_are_removed_only_in_the_loaded_topic(kb, embedded):
    async def go():
        client = AsyncQdrantClient(":memory:")
        for name, topic in (("deposit/a.md", "deposit"), ("cards/c.md", "cards")):
            await ingest.ingest_file(client, kb / name, topic, settings=S)
        await load(client, kb, ["deposit"])
        assert await stored(client) == ["Current", "Savings", "Visa"]

    asyncio.run(go())


def test_a_bad_file_is_reported_and_the_rest_is_loaded(kb, embedded):
    async def go():
        client = AsyncQdrantClient(":memory:")
        (kb / "deposit/a.md").write_text("")
        assert await load(client, kb) == ["deposit/a.md"]
        assert await stored(client) == ["Current", "Visa"]

    asyncio.run(go())


def test_a_lost_database_stops_the_run(kb, embedded, monkeypatch):
    async def down(*args, **kw):
        raise ResponseHandlingException(ConnectionError("down"))

    monkeypatch.setattr(AsyncQdrantClient, "upsert", down)
    with pytest.raises(ResponseHandlingException):
        asyncio.run(load(AsyncQdrantClient(":memory:"), kb))


def test_source_details_come_from_the_document(tmp_path):
    path = tmp_path / "e-statement.md"
    path.write_text(
        "# **E-Statement**\nSource: https://bank.example/e-statement 06 May 2026\n"
        "## Fees\n### Local\nThe local statement costs Rs 100 for each copy that the customer asks for."
    )
    title, url = ingest.document_source(path, "My Bank")
    assert (title, url) == ("E-Statement", "https://bank.example/e-statement")
    assert ingest.document_source(tmp_path / "fee-schedule.pdf", "My Bank") == ("Fee schedule", None)
    path.write_text("# My Bank\n## Cards")
    assert ingest.document_source(path, "My Bank") == ("E statement", None)


def test_section_names_what_the_chunk_covers():
    one = "# Guide\n## Cards\n### Fees\nRs 100"
    two = "# Guide\n## Cards\n### Fees\nRs 100\n### Limits\nRs 500"
    unrelated = "# Guide\n## Cards\nRs 100\n## Loans\nRs 500"
    assert ingest.section_of(one, "Guide") == "Cards > Fees"
    assert ingest.section_of(two, "Guide") == "Cards > Fees, Limits"
    assert ingest.section_of(unrelated, "Guide") == "Cards, Loans"
    assert ingest.section_of(unrelated + "\n## Tax\nx\n## Lockers\ny", "Guide") == "Cards, Loans, Tax…"
    assert ingest.section_of("# Guide\nWelcome", "Guide") is None
