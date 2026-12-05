"""Knowledge-base ingestion: PDF/Markdown to chunks to Qdrant."""

import uuid
from pathlib import Path

import pymupdf
from qdrant_client import AsyncQdrantClient, models

from orion.chunker import ChunkingConfig, ChunkMetadata, CustomChunker
from orion.config import Settings, get_settings
from orion.retrieval import DENSE, SPARSE, dense_model, sparse_model

ALLOWED_TYPES = {".pdf", ".md"}
EMBED_BATCH = 32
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
    dense_embedder = dense_model(s.EMBEDDING_DENSE_MODEL)
    sparse_embedder = sparse_model(s.EMBEDDING_SPARSE_MODEL)
    for start in range(0, len(chunks), EMBED_BATCH):
        batch = chunks[start : start + EMBED_BATCH]
        texts = [c["text"] for c in batch]
        dense = list(dense_embedder.embed(texts, batch_size=EMBED_BATCH))
        sparse = list(sparse_embedder.embed(texts, batch_size=EMBED_BATCH))
        points = [
            models.PointStruct(
                id=str(uuid.uuid4()),
                vector={
                    DENSE: d.tolist(),
                    SPARSE: models.SparseVector(indices=sp.indices.tolist(), values=sp.values.tolist()),
                },
                payload={**c, "document_id": document_id, "title": title, "topic": topic, "business_id": s.BUSINESS_ID},
            )
            for c, d, sp in zip(batch, dense, sparse, strict=True)
        ]
        await client.upsert(s.QDRANT_COLLECTION, points=points, wait=True)
    return {"document_id": document_id, "chunk_count": len(chunks)}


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


def kb_files(kb_dir: str | Path) -> list[tuple[Path, str]]:
    """[(file, topic)] for every PDF/Markdown file; the topic is its top-level folder."""
    root = Path(kb_dir)
    found = []
    for path in sorted(root.rglob("*")):
        if path.is_file() and path.suffix.lower() in ALLOWED_TYPES and len(path.relative_to(root).parts) > 1:
            found.append((path, path.relative_to(root).parts[0]))
    return found


async def ingest_directory(
    client: AsyncQdrantClient, kb_dir: str | Path, settings: Settings | None = None
) -> dict[str, int]:
    """Index a whole knowledge-base folder. Returns {topic: chunk_count}."""
    counts: dict[str, int] = {}
    for path, topic in kb_files(kb_dir):
        info = await ingest_file(client, path, topic=topic, settings=settings)
        counts[topic] = counts.get(topic, 0) + info["chunk_count"]
    return counts
