"""Knowledge-base ingestion: PDF/Markdown to chunks to Qdrant."""

import uuid
from pathlib import Path

import pymupdf
from qdrant_client import AsyncQdrantClient, models

from orion.chunker import ChunkingConfig, ChunkMetadata, CustomChunker
from orion.config import Settings, get_settings
from orion.retrieval import DENSE, SPARSE, dense_model, sparse_model

ALLOWED_TYPES = {".pdf", ".md"}
_chunker = CustomChunker()


def read_pages(path: Path) -> list[tuple[int | None, str]]:
    """[(page_number, text)]. Markdown is one page with no number."""
    suffix = path.suffix.lower()
    if suffix not in ALLOWED_TYPES:
        raise ValueError(f"Only PDF and Markdown files are accepted, got {suffix or 'no extension'}")
    if suffix == ".md":
        return [(None, path.read_text(encoding="utf-8"))]
    with pymupdf.open(path) as doc:
        return [(i + 1, page.get_text()) for i, page in enumerate(doc)]


def last_heading(text: str) -> str | None:
    headings = [line.lstrip("#").strip() for line in text.splitlines() if line.startswith("#")]
    return headings[-1] if headings else None


def chunk_document(path: Path, document_id: str, title: str, s: Settings) -> list[dict]:
    config = ChunkingConfig(chunk_size=s.CHUNK_SIZE, chunk_overlap=s.CHUNK_OVERLAP)
    chunks = []
    for page_number, text in read_pages(path):
        meta = ChunkMetadata(document_id=document_id, title=title, page_number=page_number)
        for chunk in _chunker.chunk(text, config, meta):
            chunks.append({"text": chunk.text, "page_number": page_number, "heading": last_heading(chunk.text)})
    return chunks


async def ensure_collection(client: AsyncQdrantClient, s: Settings) -> None:
    if await client.collection_exists(s.QDRANT_COLLECTION):
        return
    size = dense_model(s.EMBEDDING_DENSE_MODEL).embedding_size
    await client.create_collection(
        s.QDRANT_COLLECTION,
        vectors_config={DENSE: models.VectorParams(size=size, distance=models.Distance.COSINE)},
        sparse_vectors_config={SPARSE: models.SparseVectorParams(modifier=models.Modifier.IDF)},
    )
    for key in ("topic", "title", "document_id", "business_id"):
        await client.create_payload_index(s.QDRANT_COLLECTION, key, models.PayloadSchemaType.KEYWORD)


async def ingest_file(
    client: AsyncQdrantClient,
    path: Path,
    topic: str,
    title: str | None = None,
    document_id: str | None = None,
    settings: Settings | None = None,
) -> dict:
    """Index one file. Returns {document_id, chunk_count}. Raises ValueError on a bad file."""
    s = settings or get_settings()
    document_id = document_id or str(uuid.uuid4())
    title = title or path.stem
    chunks = chunk_document(path, document_id, title, s)
    if not chunks:
        raise ValueError("No text could be extracted from the file")
    await ensure_collection(client, s)
    texts = [c["text"] for c in chunks]
    dense = list(dense_model(s.EMBEDDING_DENSE_MODEL).embed(texts))
    sparse = list(sparse_model(s.EMBEDDING_SPARSE_MODEL).embed(texts))
    points = [
        models.PointStruct(
            id=str(uuid.uuid4()),
            vector={
                DENSE: d.tolist(),
                SPARSE: models.SparseVector(indices=sp.indices.tolist(), values=sp.values.tolist()),
            },
            payload={**c, "document_id": document_id, "title": title, "topic": topic, "business_id": s.BUSINESS_ID},
        )
        for c, d, sp in zip(chunks, dense, sparse, strict=True)
    ]
    await client.upsert(s.QDRANT_COLLECTION, points=points, wait=True)
    return {"document_id": document_id, "chunk_count": len(points)}


async def delete_document(client: AsyncQdrantClient, document_id: str, settings: Settings | None = None) -> None:
    s = settings or get_settings()
    await client.delete(
        s.QDRANT_COLLECTION,
        points_selector=models.FilterSelector(
            filter=models.Filter(
                must=[models.FieldCondition(key="document_id", match=models.MatchValue(value=document_id))]
            )
        ),
        wait=True,
    )


async def topic_descriptions(client: AsyncQdrantClient, settings: Settings | None = None) -> dict[str, str]:
    """{topic: "Documents: title A, title B"} for the classification prompt."""
    s = settings or get_settings()
    if not await client.collection_exists(s.QDRANT_COLLECTION):
        return {}
    topics = await client.facet(s.QDRANT_COLLECTION, key="topic", limit=100)
    out = {}
    for hit in topics.hits:
        titles = await client.facet(
            s.QDRANT_COLLECTION,
            key="title",
            facet_filter=models.Filter(
                must=[models.FieldCondition(key="topic", match=models.MatchValue(value=hit.value))]
            ),
            limit=50,
        )
        out[str(hit.value)] = "Documents: " + ", ".join(str(t.value) for t in titles.hits)
    return out
