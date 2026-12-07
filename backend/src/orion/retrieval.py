"""Hybrid dense + BM25 search over the knowledge base."""

import math
import re
from collections import Counter
from dataclasses import dataclass, field
from functools import lru_cache

from qdrant_client import AsyncQdrantClient, models

from orion.config import Settings, get_settings

DENSE = "dense"
SPARSE = "bm25"
CANDIDATE_POOL = 20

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
    page_number: int | None = None
    topic: str | None = None
    url: str | None = None
    payload: dict = field(default_factory=dict)


@lru_cache
def dense_model(name: str):
    from fastembed import TextEmbedding

    return TextEmbedding(name)


@lru_cache
def sparse_model(name: str):
    from fastembed import SparseTextEmbedding

    return SparseTextEmbedding(name)


def embed_query(text: str, s: Settings) -> tuple[list[float], models.SparseVector]:
    dense = next(iter(dense_model(s.EMBEDDING_DENSE_MODEL).query_embed(text))).tolist()
    sp = next(iter(sparse_model(s.EMBEDDING_SPARSE_MODEL).query_embed(text)))
    return dense, models.SparseVector(indices=sp.indices.tolist(), values=sp.values.tolist())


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
    def __init__(self, client: AsyncQdrantClient | None = None, settings: Settings | None = None):
        self.s = settings or get_settings()
        self.client = client or AsyncQdrantClient(
            host=self.s.QDRANT_HOST,
            port=self.s.QDRANT_PORT,
            api_key=self.s.QDRANT_API_KEY or None,
            https=False,
        )

    async def search(self, query: str, topic: str | None = None, limit: int | None = None) -> list[Passage]:
        limit = limit or self.s.TOP_K
        dense, sparse = embed_query(query, self.s)
        flt = (
            models.Filter(must=[models.FieldCondition(key="topic", match=models.MatchValue(value=topic))])
            if topic
            else None
        )
        result = await self.client.query_points(
            collection_name=self.s.QDRANT_COLLECTION,
            prefetch=[
                models.Prefetch(query=dense, using=DENSE, limit=CANDIDATE_POOL, filter=flt),
                models.Prefetch(query=sparse, using=SPARSE, limit=CANDIDATE_POOL, filter=flt),
            ],
            query=models.FusionQuery(fusion=models.Fusion.RRF),
            limit=CANDIDATE_POOL,
            with_payload=True,
        )
        passages = [
            Passage(
                text=p.payload.get("text", ""),
                score=p.score,
                document_id=p.payload.get("document_id"),
                title=p.payload.get("title"),
                heading=p.payload.get("heading"),
                page_number=p.payload.get("page_number"),
                topic=p.payload.get("topic"),
                url=p.payload.get("url"),
                payload=p.payload,
            )
            for p in result.points
        ]
        return rerank_by_query_terms(passages, query, limit)
