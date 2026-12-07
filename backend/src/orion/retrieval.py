"""Hybrid dense + BM25 search over the knowledge base."""

import asyncio
import logging
import math
import re
from collections import Counter
from dataclasses import dataclass, field
from functools import lru_cache

from qdrant_client import AsyncQdrantClient, models

from orion.config import Settings, get_settings
from orion.embeddings import AzureEmbedder

logger = logging.getLogger(__name__)

DENSE = "dense"
SPARSE = "bm25"
CANDIDATE_POOL = 20
COLLECTION_PREFIX = "bahl__"

_WORD = re.compile(r"\w{3,}|\d+", re.UNICODE)
_STOP = {
    "the",
    "and",
    "for",
    "what",
    "how",
    "much",
    "with",
    "are",
    "you",
    "your",
    "please",
    "can",
    "does",
    "about",
    "tell",
    "kya",
    "hai",
    "hain",
    "kitna",
    "kitni",
    "mujhe",
    "aap",
    "ka",
    "ki",
    "ke",
    "information",
}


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


def _words(value: str) -> set[str]:
    words = set()
    for word in _WORD.findall(value.lower()):
        if word in _STOP:
            continue
        if len(word) > 5 and word.endswith("ies"):
            word = word[:-3] + "y"
        elif len(word) > 4 and word.endswith("s") and not word.endswith(("ss", "us", "is")):
            word = word[:-1]
        words.add(word)
    return words


def rerank_by_query_terms(passages: list[Passage], query: str, limit: int) -> list[Passage]:
    """Order passages by IDF-weighted query-term overlap (heading x1.5), score as tie-break."""
    terms = _words(query)
    if not terms or not passages:
        return passages[:limit]
    texts = [_words(p.text) for p in passages]
    heads = [_words(p.heading or "") for p in passages]
    df = Counter(t for tw, hw in zip(texts, heads, strict=True) for t in terms if t in tw or t in hw)
    acronyms = {w.lower() for w in re.findall(r"\b[A-Z]{2,}\b", query)}

    def relevance(i: int) -> float:
        score = 0.0
        for t in terms:
            weight = math.log((len(passages) + 1) / (df[t] + 1)) + 0.2
            if t in texts[i]:
                score += weight
            if t in heads[i]:
                score += weight * 1.5
        score += sum(5 for a in acronyms if a in passages[i].text.lower())
        return score + passages[i].score * 0.1

    order = sorted(range(len(passages)), key=lambda i: (-relevance(i), i))
    return [passages[i] for i in order[:limit]]


class Retriever:
    def __init__(self, client: AsyncQdrantClient | None = None, settings: Settings | None = None, embedder=None):
        """embedder.embed(texts) -> awaitable list of vectors."""
        self.s = settings or get_settings()
        self.client = client or qdrant_client(self.s)
        self.embedder = embedder or AzureEmbedder(self.s)

    async def embed_query(self, text: str) -> tuple[list[float], models.SparseVector]:
        dense = (await self.embedder.embed([text]))[0]
        sparse = next(iter(sparse_model(self.s.EMBEDDING_SPARSE_MODEL).query_embed(text)))
        return dense, models.SparseVector(indices=sparse.indices.tolist(), values=sparse.values.tolist())

    async def search(self, query: str, topic: str | None = None, limit: int | None = None) -> list[Passage]:
        """Search one topic, or every stored topic when none is given."""
        stored = {c.name for c in (await self.client.get_collections()).collections}
        names = [collection_name(topic)] if topic else sorted(n for n in stored if n.startswith(COLLECTION_PREFIX))
        names = [n for n in names if n in stored]
        if not names:
            logger.warning(f"Nothing is stored for topic {topic or 'all'}")
            return []
        dense, sparse = await self.embed_query(query)
        results = await asyncio.gather(
            *[
                self.client.query_points(
                    name,
                    prefetch=[
                        models.Prefetch(query=dense, using=DENSE, limit=CANDIDATE_POOL),
                        models.Prefetch(query=sparse, using=SPARSE, limit=CANDIDATE_POOL),
                    ],
                    query=models.FusionQuery(fusion=models.Fusion.RRF),
                    limit=CANDIDATE_POOL,
                    with_payload=True,
                )
                for name in names
            ]
        )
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
        return rerank_by_query_terms(passages, query, limit or self.s.PASSAGES_PER_TOPIC)
