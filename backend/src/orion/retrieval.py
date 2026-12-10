"""Search over the knowledge base: by meaning, as in the BAHL prototype (Orion-3), optionally also by words."""

import asyncio
import logging
import re
from dataclasses import dataclass, field
from functools import lru_cache

from qdrant_client import AsyncQdrantClient, models

from orion.config import Settings, get_settings
from orion.embeddings import AzureEmbedder

logger = logging.getLogger(__name__)

DENSE = "dense"
SPARSE = "bm25"
COLLECTION_PREFIX = "bahl__"


@dataclass
class Passage:
    text: str
    score: float
    document_id: str | None = None
    title: str | None = None
    heading: str | None = None
    topic: str | None = None
    url: str | None = None
    payload: dict = field(default_factory=dict)


@lru_cache
def sparse_model(name: str):
    from fastembed import SparseTextEmbedding

    return SparseTextEmbedding(name)


def collection_name(topic: str) -> str:
    """One Qdrant collection per topic, named as in the BAHL prototype."""
    return COLLECTION_PREFIX + re.sub(r"[ _]", "-", topic)


def qdrant_client(s: Settings) -> AsyncQdrantClient:
    return AsyncQdrantClient(
        host=s.QDRANT_HOST, port=s.QDRANT_PORT, api_key=s.QDRANT_API_KEY or None, https=False, timeout=30
    )


class Retriever:
    def __init__(self, client: AsyncQdrantClient | None = None, settings: Settings | None = None, embedder=None):
        """embedder.embed(texts) -> awaitable list of vectors."""
        self.s = settings or get_settings()
        self.client = client or qdrant_client(self.s)
        self.embedder = embedder or AzureEmbedder(self.s)

    async def embed_query(self, text: str) -> list[float]:
        return (await self.embedder.embed([text]))[0]

    async def search(self, query: str, topic: str | None = None, limit: int | None = None) -> list[Passage]:
        """Search one topic, or every stored topic when none is given."""
        stored = {c.name for c in (await self.client.get_collections()).collections}
        names = [collection_name(topic)] if topic else sorted(n for n in stored if n.startswith(COLLECTION_PREFIX))
        names = [n for n in names if n in stored]
        if not names:
            logger.warning(f"Nothing is stored for topic {topic or 'all'}")
            return []
        limit = limit or self.s.PASSAGES_PER_TOPIC
        vector = await self.embed_query(query)
        if self.s.SEARCH_MODE == "hybrid":
            words = next(iter(sparse_model(self.s.EMBEDDING_SPARSE_MODEL).query_embed(query)))
            sparse = models.SparseVector(indices=words.indices.tolist(), values=words.values.tolist())
            # Rank fusion: a passage high in either list moves up; scores are ranks, not similarities.
            searches = [
                self.client.query_points(
                    name,
                    prefetch=[
                        models.Prefetch(query=vector, using=DENSE, limit=limit),
                        models.Prefetch(query=sparse, using=SPARSE, limit=limit),
                    ],
                    query=models.FusionQuery(fusion=models.Fusion.RRF),
                    limit=limit,
                    with_payload=True,
                )
                for name in names
            ]
        else:
            searches = [
                self.client.query_points(name, query=vector, using=DENSE, limit=limit, with_payload=True)
                for name in names
            ]
        results = await asyncio.gather(*searches)
        passages = [
            Passage(
                text=p.payload.get("text", ""),
                score=p.score,
                document_id=p.payload.get("document_id"),
                title=p.payload.get("title"),
                heading=p.payload.get("heading"),
                topic=p.payload.get("topic"),
                url=p.payload.get("url"),
                payload=p.payload,
            )
            for result in results
            for p in result.points
        ]
        return sorted(passages, key=lambda p: -p.score)[:limit]
