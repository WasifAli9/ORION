"""Staff knowledge documents: disk + Postgres registry + Qdrant ingest."""

from __future__ import annotations

import hashlib
import logging
import re
import uuid
from datetime import UTC, datetime
from pathlib import Path

from qdrant_client import models
from sqlalchemy.orm import Session

from orion.config import Settings
from orion.db import KnowledgeDocument, KnowledgeDocumentVersion, StaffUser
from orion.ingest import ALLOWED_TYPES, document_source, ingest_file, kb_files, read_text
from orion.retrieval import collection_name
from orion.topics import TopicsUnavailableError, load_topics

logger = logging.getLogger(__name__)

SAFE_NAME = re.compile(r"[^A-Za-z0-9._-]+")


def _now() -> datetime:
    return datetime.now(UTC)


def file_checksum(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def file_type_of(name: str) -> str:
    suffix = Path(name).suffix.lower()
    if suffix == ".pdf":
        return "PDF"
    if suffix in {".md", ".markdown"}:
        return "Markdown"
    raise ValueError("Only PDF and Markdown files are accepted.")


def safe_filename(name: str) -> str:
    cleaned = SAFE_NAME.sub("-", Path(name).name).strip(".-")
    if not cleaned:
        raise ValueError("That file name is not usable.")
    suffix = Path(cleaned).suffix.lower()
    if suffix == ".markdown":
        cleaned = f"{Path(cleaned).stem}.md"
        suffix = ".md"
    if suffix not in ALLOWED_TYPES and suffix != ".md":
        raise ValueError("Only PDF and Markdown files are accepted.")
    return cleaned


def document_id_for(settings: Settings, relpath: str) -> uuid.UUID:
    return uuid.uuid5(uuid.NAMESPACE_URL, f"{settings.BUSINESS_ID}/{relpath.replace(chr(92), '/')}")


def available_topics(settings: Settings) -> list[str]:
    try:
        return sorted(load_topics(settings.QUERY_ENGINE_FILE))
    except TopicsUnavailableError:
        folders = {topic for _, topic in kb_files(settings.KB_DIR)}
        root = Path(settings.KB_DIR)
        if root.is_dir():
            folders |= {path.name for path in root.iterdir() if path.is_dir() and not path.name.startswith(".")}
        return sorted(folders)


def serialize_document(row: KnowledgeDocument) -> dict:
    return {
        "id": str(row.id),
        "title": row.title,
        "filename": row.filename,
        "topic": row.topic,
        "type": row.file_type,
        "size": row.size_bytes,
        "checksum": row.checksum,
        "status": row.status,
        "version": row.version,
        "uploader": row.uploader,
        "uploaded": row.uploaded_at.date().isoformat() if row.uploaded_at else "",
        "chunk_count": row.chunk_count,
        "error": row.error or "",
        "managed": row.managed,
        "versions": [
            {
                "n": item.version,
                "checksum": item.checksum,
                "status": item.status,
                "date": item.uploaded_at.date().isoformat() if item.uploaded_at else "",
                "size": item.size_bytes,
                "chunk_count": item.chunk_count,
            }
            for item in sorted(row.versions, key=lambda version: version.version, reverse=True)
        ],
    }


def sync_disk_documents(db: Session, settings: Settings) -> None:
    """Register knowledge-base files that were ingested outside the admin UI."""
    root = Path(settings.KB_DIR)
    known = {
        str(row.id): row
        for row in db.query(KnowledgeDocument).filter_by(business_id=settings.BUSINESS_ID).all()
    }
    for path, topic in kb_files(root):
        rel = path.relative_to(root).as_posix()
        doc_id = document_id_for(settings, rel)
        if str(doc_id) in known:
            continue
        data = path.read_bytes()
        try:
            title, _url = document_source(path, settings.BUSINESS_NAME)
            kind = file_type_of(path.name)
        except ValueError:
            continue
        row = KnowledgeDocument(
            id=doc_id,
            business_id=settings.BUSINESS_ID,
            title=title,
            filename=path.name,
            topic=topic,
            file_type=kind,
            size_bytes=len(data),
            checksum=file_checksum(data),
            status="Active",
            version=1,
            uploader="On disk",
            uploaded_at=_now(),
            chunk_count=None,
            storage_relpath=rel,
            managed=False,
        )
        db.add(row)
        db.add(
            KnowledgeDocumentVersion(
                document_id=doc_id,
                version=1,
                checksum=row.checksum,
                status="Active",
                size_bytes=row.size_bytes,
                uploaded_at=row.uploaded_at,
                storage_relpath=rel,
                chunk_count=None,
            )
        )
        known[str(doc_id)] = row
    db.flush()


def get_document(db: Session, settings: Settings, document_id: str) -> KnowledgeDocument | None:
    try:
        row_id = uuid.UUID(document_id)
    except ValueError:
        return None
    return (
        db.query(KnowledgeDocument)
        .filter_by(id=row_id, business_id=settings.BUSINESS_ID)
        .one_or_none()
    )


def active_checksum_conflict(db: Session, settings: Settings, checksum: str, skip_id: uuid.UUID | None = None) -> bool:
    query = db.query(KnowledgeDocument).filter_by(
        business_id=settings.BUSINESS_ID,
        checksum=checksum,
        status="Active",
    )
    if skip_id is not None:
        query = query.filter(KnowledgeDocument.id != skip_id)
    return query.first() is not None


async def remove_from_qdrant(client, topic: str, document_id: str, business_id: str) -> None:
    name = collection_name(topic)
    if not await client.collection_exists(name):
        return
    selector = models.FilterSelector(
        filter=models.Filter(
            must=[
                models.FieldCondition(key="document_id", match=models.MatchValue(value=document_id)),
                models.FieldCondition(key="business_id", match=models.MatchValue(value=business_id)),
            ]
        )
    )
    await client.delete(name, points_selector=selector, wait=True)


async def chunks_for(client, topic: str, document_id: str, limit: int = 40) -> list[dict]:
    name = collection_name(topic)
    if not await client.collection_exists(name):
        return []
    points, _ = await client.scroll(
        name,
        scroll_filter=models.Filter(
            must=[models.FieldCondition(key="document_id", match=models.MatchValue(value=document_id))]
        ),
        limit=limit,
        with_payload=True,
    )
    return [
        {
            "section": point.payload.get("heading") or point.payload.get("title") or "",
            "text": (point.payload.get("text") or "")[:1200],
        }
        for point in points
    ]


async def ingest_document(
    client,
    embedder,
    settings: Settings,
    path: Path,
    topic: str,
    document_id: uuid.UUID,
) -> dict:
    return await ingest_file(
        client,
        embedder,
        path,
        topic,
        document_id=str(document_id),
        settings=settings,
    )


async def save_upload(
    db: Session,
    settings: Settings,
    client,
    embedder,
    staff: StaffUser,
    topic: str,
    filename: str,
    data: bytes,
) -> KnowledgeDocument:
    topics = available_topics(settings)
    if topic not in topics:
        raise ValueError("Choose a topic that exists in the knowledge base.")
    if len(data) > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise ValueError(f"That file is larger than {settings.MAX_UPLOAD_MB} MB.")
    name = safe_filename(filename)
    kind = file_type_of(name)
    checksum = file_checksum(data)
    if active_checksum_conflict(db, settings, checksum):
        raise FileExistsError("That file matches the checksum of an active version.")

    root = Path(settings.KB_DIR)
    topic_dir = root / topic
    topic_dir.mkdir(parents=True, exist_ok=True)
    rel = f"{topic}/{name}"
    path = root / rel
    doc_id = document_id_for(settings, rel)
    existing = db.get(KnowledgeDocument, doc_id)

    if existing and existing.status != "Deleted" and existing.checksum == checksum:
        raise FileExistsError("That file matches the checksum of an active version.")

    path.write_bytes(data)
    try:
        title, _url = document_source(path, settings.BUSINESS_NAME)
    except Exception:
        title = Path(name).stem.replace("-", " ").replace("_", " ").title()

    if existing is None:
        row = KnowledgeDocument(
            id=doc_id,
            business_id=settings.BUSINESS_ID,
            title=title,
            filename=name,
            topic=topic,
            file_type=kind,
            size_bytes=len(data),
            checksum=checksum,
            status="Processing",
            version=1,
            uploader=staff.name,
            uploaded_at=_now(),
            chunk_count=None,
            storage_relpath=rel,
            managed=True,
        )
        db.add(row)
        db.flush()
        db.add(
            KnowledgeDocumentVersion(
                document_id=doc_id,
                version=1,
                checksum=checksum,
                status="Active",
                size_bytes=len(data),
                uploaded_at=row.uploaded_at,
                storage_relpath=rel,
                chunk_count=None,
            )
        )
    else:
        for version in existing.versions:
            if version.status == "Active":
                version.status = "Archived"
        existing.title = title
        existing.filename = name
        existing.file_type = kind
        existing.size_bytes = len(data)
        existing.checksum = checksum
        existing.status = "Processing"
        existing.version += 1
        existing.uploader = staff.name
        existing.uploaded_at = _now()
        existing.error = None
        existing.managed = True
        existing.storage_relpath = rel
        row = existing
        db.add(
            KnowledgeDocumentVersion(
                document_id=doc_id,
                version=row.version,
                checksum=checksum,
                status="Active",
                size_bytes=len(data),
                uploaded_at=row.uploaded_at,
                storage_relpath=rel,
                chunk_count=None,
            )
        )
    db.flush()

    try:
        # Touch text early so PDF/MD parse errors become Failed, not a 500 after commit.
        read_text(path)
        info = await ingest_document(client, embedder, settings, path, topic, doc_id)
        row.status = "Active"
        row.chunk_count = info["chunk_count"]
        row.error = None
        active = next(item for item in row.versions if item.version == row.version)
        active.chunk_count = info["chunk_count"]
        active.status = "Active"
    except Exception as exc:
        logger.exception("Document ingest failed for %s", rel)
        row.status = "Failed"
        row.error = str(exc)[:500]
        row.chunk_count = None
    db.flush()
    return row


async def retry_document(db: Session, settings: Settings, client, embedder, row: KnowledgeDocument) -> KnowledgeDocument:
    path = Path(settings.KB_DIR) / row.storage_relpath
    if not path.is_file():
        raise FileNotFoundError("The stored file is missing.")
    row.status = "Processing"
    row.error = None
    db.flush()
    try:
        info = await ingest_document(client, embedder, settings, path, row.topic, row.id)
        row.status = "Active"
        row.chunk_count = info["chunk_count"]
        active = next((item for item in row.versions if item.version == row.version), None)
        if active:
            active.chunk_count = info["chunk_count"]
            active.status = "Active"
    except Exception as exc:
        logger.exception("Retry ingest failed for %s", row.id)
        row.status = "Failed"
        row.error = str(exc)[:500]
    db.flush()
    return row


async def delete_document(db: Session, settings: Settings, client, row: KnowledgeDocument) -> None:
    await remove_from_qdrant(client, row.topic, str(row.id), settings.BUSINESS_ID)
    row.status = "Deleted"
    for version in row.versions:
        if version.status == "Active":
            version.status = "Archived"
    db.flush()


async def rollback_document(
    db: Session,
    settings: Settings,
    client,
    embedder,
    row: KnowledgeDocument,
    version_number: int,
) -> KnowledgeDocument:
    target = next((item for item in row.versions if item.version == version_number), None)
    if target is None:
        raise ValueError("That version was not found.")
    path = Path(settings.KB_DIR) / target.storage_relpath
    if not path.is_file():
        raise FileNotFoundError("The stored file for that version is missing.")
    if active_checksum_conflict(db, settings, target.checksum, skip_id=row.id):
        raise FileExistsError("That file matches the checksum of an active version.")
    for version in row.versions:
        version.status = "Archived" if version.version != version_number else "Active"
    row.checksum = target.checksum
    row.size_bytes = target.size_bytes
    row.storage_relpath = target.storage_relpath
    row.version = target.version
    row.status = "Processing"
    row.error = None
    row.uploaded_at = _now()
    db.flush()
    try:
        info = await ingest_document(client, embedder, settings, path, row.topic, row.id)
        row.status = "Active"
        row.chunk_count = info["chunk_count"]
        target.chunk_count = info["chunk_count"]
    except Exception as exc:
        row.status = "Failed"
        row.error = str(exc)[:500]
    db.flush()
    return row
