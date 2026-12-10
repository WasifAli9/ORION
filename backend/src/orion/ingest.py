"""Knowledge-base ingestion: PDF/Markdown to chunks to Qdrant."""

import hashlib
import json
import logging
import re
import uuid
from collections.abc import Iterator
from os.path import commonprefix
from pathlib import Path

import pymupdf
import tiktoken
from openai import BadRequestError, OpenAIError
from qdrant_client import AsyncQdrantClient, models
from qdrant_client.http.exceptions import ApiException

from orion.chunker import ChunkingConfig, ChunkMetadata, CustomChunker
from orion.config import Settings, get_settings
from orion.retrieval import DENSE, SPARSE, collection_name, sparse_model

logger = logging.getLogger(__name__)

ALLOWED_TYPES = {".pdf", ".md"}
MAX_BATCH_TOKENS = 20_000
MAX_BATCH_CHUNKS = 100
SPARSE_BATCH = 32
_chunker = CustomChunker()


def read_text(path: Path) -> str:
    suffix = path.suffix.lower()
    if suffix not in ALLOWED_TYPES:
        raise ValueError(f"Only PDF and Markdown files are accepted, got {suffix or 'no extension'}")
    if suffix == ".md":
        return path.read_text(encoding="utf-8")
    with pymupdf.open(path) as doc:
        return "\n".join(page.get_text() for page in doc)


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
    last_line = ""
    for line in text.splitlines():
        if heading := _heading(line):
            open_headings = [h for h in open_headings if h[0] < heading[0]] + [heading]
        elif re.search(r"\w", line):
            paths.append([name for _, name in open_headings])
            last_line = line
    if "|" in last_line:
        # A table piece holds one table; text above it was carried over from the piece before.
        paths = paths[-1:]
    shared = commonprefix(paths)
    branches = list(dict.fromkeys(path[len(shared)] for path in paths if len(path) > len(shared)))
    covered = [name for name in shared if name != title]
    if branches:
        covered.append(", ".join(branches[:3]) + ("…" if len(branches) > 3 else ""))
    return " > ".join(covered) or None


def title_tables(text: str) -> str:
    """Turn a bold line directly above a table into a heading, which the chunker keeps with the table.

    Without it, the primary and supplementary card fees look the same to the AI (B004). After the
    table the section heading is repeated, so the title does not cover what follows."""
    lines = text.split("\n")
    out: list[str] = []
    section = ""
    table = ""  # "titled": the title was written; "rows": inside its table; "ended": a blank line came after it
    for i, line in enumerate(lines):
        stripped = line.strip()
        is_row = stripped.startswith("|")
        if table == "rows" and not stripped:
            table = "ended"
        elif table == "ended" and stripped or table == "rows" and not is_row:
            table = ""
            if not _heading(line):
                out += ["", section, ""]
        elif table == "titled" and is_row:
            table = "rows"
        if _heading(line):
            section = line
        # A note may follow the bold text: "**Primary Card** (one amount)".
        if section and re.fullmatch(r"\*\*[^*|]+\*\*:?\s*(?:\*?\([^|]*\)\*?)?", stripped):
            following = next((later.strip() for later in lines[i + 1 :] if later.strip()), "")
            if following.startswith("|"):
                out += ["", f"{'#' * (_heading(section)[0] + 1)} {stripped.replace('*', '')}", ""]
                table = "titled"
                continue
        out.append(line)
    return "\n".join(out)


# "**Q What ...?**", "Q **What ...?**", "**Q:** **What ...?**"; the lookbehind keeps "Quick ...?" out.
_QUESTION = re.compile(r"\**Q\**:?\**\s*\**(?<=[\s*:])([^*]+\?)\**")


def question_headings(text: str) -> str:
    """Turn FAQ question lines into headings, so each answer is filed under its own question.

    Otherwise every answer in an FAQ is filed under the heading above them all, and one card's
    fees reach the AI under another card's name. Under a heading that is itself a question, the
    new heading takes its place; under any other heading it goes one level below."""
    out = []
    level, is_question = 0, False
    for line in text.split("\n"):
        if heading := _heading(line):
            level, is_question = heading[0], heading[1].endswith("?")
        elif level and (match := _QUESTION.fullmatch(line.strip())):
            line = f"{'#' * min(level + (not is_question), 6)} {match[1].strip()}"
        out.append(line)
    return "\n".join(out)


def chunk_document(path: Path, document_id: str, title: str, s: Settings) -> list[dict]:
    config = ChunkingConfig(chunk_size=s.CHUNK_TOKENS, chunk_overlap=s.CHUNK_OVERLAP_TOKENS)
    meta = ChunkMetadata(document_id=document_id, title=title)
    chunks = _chunker.chunk(title_tables(question_headings(read_text(path))), config, meta)
    return [{"text": chunk.text, "heading": section_of(chunk.text, title)} for chunk in chunks]


async def ensure_collection(client: AsyncQdrantClient, name: str, vector_size: int) -> None:
    if await client.collection_exists(name):
        return
    await client.create_collection(
        name,
        vectors_config={DENSE: models.VectorParams(size=vector_size, distance=models.Distance.COSINE)},
        sparse_vectors_config={SPARSE: models.SparseVectorParams(modifier=models.Modifier.IDF)},
    )
    for key in ("document_id", "business_id", "version"):
        await client.create_payload_index(name, key, models.PayloadSchemaType.KEYWORD)


def batch_by_tokens(chunks: list[dict]) -> Iterator[list[dict]]:
    """Groups small enough for one Azure request and one Qdrant write."""
    encoder = tiktoken.get_encoding("cl100k_base")
    batch, tokens = [], 0
    for chunk in chunks:
        size = len(encoder.encode(chunk["text"], disallowed_special=()))
        if batch and (tokens + size > MAX_BATCH_TOKENS or len(batch) == MAX_BATCH_CHUNKS):
            yield batch
            batch, tokens = [], 0
        batch.append(chunk)
        tokens += size
    if batch:
        yield batch


def _match(**values: str) -> list[models.FieldCondition]:
    return [models.FieldCondition(key=k, match=models.MatchValue(value=v)) for k, v in values.items()]


async def ingest_file(
    client: AsyncQdrantClient,
    embedder,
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
    name = collection_name(topic)
    models_used = [s.AZURE_OPENAI_EMBEDDINGS_MODEL, s.EMBEDDING_SPARSE_MODEL]
    fingerprint = json.dumps([chunks, title, url, topic, s.BUSINESS_ID, models_used])
    version = hashlib.sha256(fingerprint.encode()).hexdigest()
    same_document, same_version = _match(document_id=document_id), _match(version=version)
    if await client.collection_exists(name):
        counts = [
            (await client.count(name, count_filter=models.Filter(must=must))).count
            for must in (same_document, same_document + same_version)
        ]
        if counts == [len(chunks), len(chunks)]:
            return {"document_id": document_id, "chunk_count": len(chunks), "skipped": True}
    index = 0
    for batch in batch_by_tokens(chunks):
        texts = [c["text"] for c in batch]
        dense = await embedder.embed(texts)
        sparse = sparse_model(s.EMBEDDING_SPARSE_MODEL).embed(texts, batch_size=SPARSE_BATCH)
        await ensure_collection(client, name, len(dense[0]))
        points = [
            models.PointStruct(
                id=str(uuid.uuid5(uuid.UUID(document_id), str(i))),
                vector={
                    DENSE: d,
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
            for i, (c, d, sp) in enumerate(zip(batch, dense, sparse, strict=True), index)
        ]
        await client.upsert(name, points=points, wait=True)
        index += len(batch)
    old_chunks = models.Filter(must=same_document, must_not=same_version)
    await client.delete(name, points_selector=models.FilterSelector(filter=old_chunks), wait=True)
    return {"document_id": document_id, "chunk_count": len(chunks), "skipped": False}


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
    embedder,
    kb_dir: str | Path,
    topics: list[str] | None = None,
    settings: Settings | None = None,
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
                info = await ingest_file(client, embedder, path, topic, document_id=document_ids[-1], settings=s)
                result = f"{info['chunk_count']} chunks{' (unchanged)' if info['skipped'] else ''}"
            except Exception as e:
                # A lost database or AI service stops the run; a bad file does not.
                if isinstance(e, (ApiException, OpenAIError)) and not isinstance(e, BadRequestError):
                    raise
                failed.append(name)
                result = f"FAILED: {type(e).__name__}: {e}"
            logger.info(f"{topic} {i}/{len(paths)} {path.name}: {result}")
        if await client.collection_exists(collection_name(topic)):
            others = models.FieldCondition(key="document_id", match=models.MatchExcept(**{"except": document_ids}))
            leftover = models.Filter(must=[*_match(business_id=s.BUSINESS_ID), others])
            selector = models.FilterSelector(filter=leftover)
            await client.delete(collection_name(topic), points_selector=selector, wait=True)
    return failed
