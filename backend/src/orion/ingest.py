"""Knowledge-base ingestion: PDF/Markdown to chunks to Qdrant."""

import hashlib
import json
import re
import uuid
from collections.abc import Callable
from os.path import commonprefix
from pathlib import Path

import pymupdf
from qdrant_client import AsyncQdrantClient, models
from qdrant_client.http.exceptions import ApiException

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


def _heading(line: str) -> tuple[int, str] | None:
    match = re.match(r"(#{1,6})\s+(.+)", line)
    return (len(match[1]), match[2].strip(" *_#")) if match else None


def document_source(path: Path, business_name: str) -> tuple[str, str | None]:
    """(title, web address) of a document: its first heading and its "Source: https://..." line.

    The file name is the title when that heading is only the business name."""
    text = path.read_text(encoding="utf-8") if path.suffix.lower() == ".md" else ""
    headings = (h for line in text.splitlines() if (h := _heading(line)) and h[1])
    _, title = next(headings, (1, ""))
    if title.lower() in ("", business_name.lower()):
        title = re.sub(r"[-_]+", " ", path.stem)
        title = title[:1].upper() + title[1:]
    url = re.search(r"^\W*source\s*:\s*(https?://[^\s)>\]]+)", text, re.I | re.M)
    return title, url[1] if url else None


def section_of(text: str, title: str) -> str | None:
    """The headings a chunk covers, such as "Cards > Fees, Limits"."""
    open_headings: list[tuple[int, str]] = []
    paths = []
    for line in text.splitlines():
        if heading := _heading(line):
            open_headings = [h for h in open_headings if h[0] < heading[0]] + [heading]
        elif re.search(r"\w", line):
            paths.append([name for _, name in open_headings])
    shared = commonprefix(paths)
    branches = list(dict.fromkeys(path[len(shared)] for path in paths if len(path) > len(shared)))
    covered = [name for name in shared if name != title]
    if branches:
        covered.append(", ".join(branches[:3]) + ("…" if len(branches) > 3 else ""))
    return " > ".join(covered) or None


def chunk_document(path: Path, document_id: str, title: str, s: Settings) -> list[dict]:
    config = ChunkingConfig(chunk_size=s.CHUNK_SIZE, chunk_overlap=s.CHUNK_OVERLAP)
    chunks = []
    for page_number, text in read_pages(path):
        meta = ChunkMetadata(document_id=document_id, title=title, page_number=page_number)
        for chunk in _chunker.chunk(text, config, meta):
            chunks.append({"text": chunk.text, "page_number": page_number, "heading": section_of(chunk.text, title)})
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


def _match(**values: str) -> list[models.FieldCondition]:
    return [models.FieldCondition(key=k, match=models.MatchValue(value=v)) for k, v in values.items()]


async def ingest_file(
    client: AsyncQdrantClient,
    path: Path,
    topic: str,
    title: str | None = None,
    document_id: str | None = None,
    settings: Settings | None = None,
) -> dict:
    """Index one file. Returns {document_id, chunk_count, skipped}. Raises ValueError on a bad file.

    With the same document_id, an unchanged file is skipped and a changed one replaces its old chunks."""
    s = settings or get_settings()
    document_id = document_id or str(uuid.uuid4())
    own_title, url = document_source(path, s.BUSINESS_NAME)
    title = title or own_title
    chunks = chunk_document(path, document_id, title, s)
    if not chunks:
        raise ValueError("No text could be extracted from the file")
    await ensure_collection(client, s)
    models_used = [s.EMBEDDING_DENSE_MODEL, s.EMBEDDING_SPARSE_MODEL]
    fingerprint = json.dumps([chunks, title, url, topic, s.BUSINESS_ID, models_used])
    version = hashlib.sha256(fingerprint.encode()).hexdigest()
    same_document, same_version = _match(document_id=document_id), _match(version=version)
    counts = [
        (await client.count(s.QDRANT_COLLECTION, count_filter=models.Filter(must=must))).count
        for must in (same_document, same_document + same_version)
    ]
    if counts == [len(chunks), len(chunks)]:
        return {"document_id": document_id, "chunk_count": len(chunks), "skipped": True}
    dense_embedder = dense_model(s.EMBEDDING_DENSE_MODEL)
    sparse_embedder = sparse_model(s.EMBEDDING_SPARSE_MODEL)
    for start in range(0, len(chunks), EMBED_BATCH):
        batch = chunks[start : start + EMBED_BATCH]
        texts = [c["text"] for c in batch]
        dense = list(dense_embedder.embed(texts, batch_size=EMBED_BATCH))
        sparse = list(sparse_embedder.embed(texts, batch_size=EMBED_BATCH))
        points = [
            models.PointStruct(
                id=str(uuid.uuid5(uuid.UUID(document_id), str(index))),
                vector={
                    DENSE: d.tolist(),
                    SPARSE: models.SparseVector(indices=sp.indices.tolist(), values=sp.values.tolist()),
                },
                payload={
                    **c,
                    "document_id": document_id,
                    "title": title,
                    "url": url,
                    "topic": topic,
                    "business_id": s.BUSINESS_ID,
                    "version": version,
                },
            )
            for index, (c, d, sp) in enumerate(zip(batch, dense, sparse, strict=True), start)
        ]
        await client.upsert(s.QDRANT_COLLECTION, points=points, wait=True)
    old_chunks = models.Filter(must=same_document, must_not=same_version)
    await client.delete(s.QDRANT_COLLECTION, points_selector=models.FilterSelector(filter=old_chunks), wait=True)
    return {"document_id": document_id, "chunk_count": len(chunks), "skipped": False}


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
    client: AsyncQdrantClient,
    kb_dir: str | Path,
    topics: list[str] | None = None,
    settings: Settings | None = None,
    report: Callable[[str], None] = print,
) -> list[str]:
    """Make Qdrant match the knowledge-base folder, for all topics or the given ones.

    Safe to run again: unchanged files are skipped. Other chunks stored under a loaded topic are
    removed. Returns the files that could not be read."""
    s = settings or get_settings()
    by_topic: dict[str, list[Path]] = {}
    for path, topic in kb_files(kb_dir):
        if topics is None or topic in topics:
            by_topic.setdefault(topic, []).append(path)
    failed = []
    for topic, paths in by_topic.items():
        document_ids = []
        for i, path in enumerate(paths, 1):
            name = path.relative_to(kb_dir).as_posix()
            document_ids.append(str(uuid.uuid5(uuid.NAMESPACE_URL, f"{s.BUSINESS_ID}/{name}")))
            try:
                info = await ingest_file(client, path, topic, document_id=document_ids[-1], settings=s)
                result = f"{info['chunk_count']} chunks{' (unchanged)' if info['skipped'] else ''}"
            except ApiException:
                raise
            except Exception as e:
                failed.append(name)
                result = f"FAILED: {type(e).__name__}: {e}"
            report(f"{topic} {i}/{len(paths)} {path.name}: {result}")
        if await client.collection_exists(s.QDRANT_COLLECTION):
            others = models.FieldCondition(key="document_id", match=models.MatchExcept(**{"except": document_ids}))
            leftover = models.Filter(must=[*_match(topic=topic, business_id=s.BUSINESS_ID), others])
            await client.delete(s.QDRANT_COLLECTION, points_selector=models.FilterSelector(filter=leftover), wait=True)
    return failed
