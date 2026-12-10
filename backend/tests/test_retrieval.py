import asyncio
from types import SimpleNamespace

from orion.config import Settings
from orion.retrieval import DENSE, Retriever


class FakeClient:
    """Two topics; the second one has the better matches."""

    async def get_collections(self):
        return SimpleNamespace(collections=[SimpleNamespace(name="bahl__cards"), SimpleNamespace(name="bahl__loans")])

    async def query_points(self, name, query, using, limit, with_payload):
        assert using == DENSE
        best = 0.9 if name == "bahl__loans" else 0.5
        points = [SimpleNamespace(payload={"text": f"{name} {i}"}, score=best - i / 1000) for i in range(limit)]
        return SimpleNamespace(points=points)


class FakeEmbedder:
    async def embed(self, texts):
        return [[1.0] for _ in texts]


def search(topic):
    return asyncio.run(Retriever(FakeClient(), Settings(_env_file=None), FakeEmbedder()).search("fee", topic))


def test_search_keeps_the_order_by_meaning_and_returns_30_passages():
    assert [p.text for p in search("cards")] == [f"bahl__cards {i}" for i in range(30)]


def test_search_without_a_topic_takes_the_best_of_all_topics():
    assert [p.text for p in search(None)] == [f"bahl__loans {i}" for i in range(30)]


def test_word_search_puts_the_exact_name_first(monkeypatch):
    """Meaning search prefers Fibre 100 here; only the words tell the customer meant Fibre 50."""
    import numpy as np
    from qdrant_client import AsyncQdrantClient, models

    from orion import retrieval
    from orion.ingest import ensure_collection

    words = {"50": 1, "100": 2}

    def bag(text):
        ids = sorted({words[w] for w in text.lower().split() if w in words})
        return SimpleNamespace(indices=np.array(ids), values=np.ones(len(ids)))

    class Words:
        def query_embed(self, text):
            yield bag(text)

    class TwoNumbers:
        async def embed(self, texts):
            return [[1.0, 0.0] for _ in texts]

    monkeypatch.setattr(retrieval, "sparse_model", lambda name: Words())
    chunks = [("Fibre 100 costs Rs 4000", [1.0, 0.0]), ("Fibre 50 costs Rs 2500", [0.8, 0.6])]

    async def go(mode):
        client = AsyncQdrantClient(":memory:")
        await ensure_collection(client, "bahl__packages", 2)
        points = [
            models.PointStruct(
                id=i,
                vector={
                    DENSE: dense,
                    retrieval.SPARSE: models.SparseVector(
                        indices=bag(text).indices.tolist(), values=bag(text).values.tolist()
                    ),
                },
                payload={"text": text},
            )
            for i, (text, dense) in enumerate(chunks)
        ]
        await client.upsert("bahl__packages", points=points, wait=True)
        settings = Settings(_env_file=None, SEARCH_MODE=mode)
        found = await Retriever(client, settings, TwoNumbers()).search("Fibre 50 price", "packages", 2)
        return found[0].text

    assert asyncio.run(go("dense")) == "Fibre 100 costs Rs 4000"
    assert asyncio.run(go("hybrid")) == "Fibre 50 costs Rs 2500"
    assert Settings(_env_file=None).SEARCH_MODE == "dense"
