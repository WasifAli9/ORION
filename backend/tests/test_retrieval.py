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
