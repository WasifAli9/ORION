"""Staff knowledge documents: disk + Postgres registry + Qdrant ingest."""

from __future__ import annotations

import hashlib
import logging
import re
import shutil
import uuid
from datetime import UTC, datetime
from pathlib import Path

from qdrant_client import models
from sqlalchemy.orm import Session

from orion.cache import clear_answers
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
    known = {str(row.id): row for row in db.query(KnowledgeDocument).filter_by(business_id=settings.BUSINESS_ID).all()}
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
    return db.query(KnowledgeDocument).filter_by(id=row_id, business_id=settings.BUSINESS_ID).one_or_none()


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


def version_file(settings: Settings, doc_id: uuid.UUID, number: int, suffix: str) -> Path:
    """Every version keeps its own copy here; the file in KB_DIR is only the active one."""
    return Path(settings.KB_DIR).parent / "document_versions" / str(doc_id) / f"v{number}{suffix}"


def _live(settings: Settings, row: KnowledgeDocument) -> Path:
    return Path(settings.KB_DIR) / row.storage_relpath


def _keep_active(settings: Settings, row: KnowledgeDocument) -> None:
    """Copy the active file into the archive before it is replaced or deleted (files found on disk had none)."""
    live, copy = _live(settings, row), version_file(settings, row.id, row.version, Path(row.filename).suffix)
    if live.is_file() and not copy.exists():
        copy.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(live, copy)


def save_upload(db: Session, settings: Settings, staff: StaffUser, topic: str, filename: str, data: bytes):
    """Store the file on disk. Staff must press Inject before it enters search."""
    if topic not in available_topics(settings):
        raise ValueError("Choose a topic that exists in the knowledge base.")
    if len(data) > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise ValueError(f"That file is larger than {settings.MAX_UPLOAD_MB} MB.")
    name = safe_filename(filename)
    kind = file_type_of(name)
    checksum = file_checksum(data)
    if active_checksum_conflict(db, settings, checksum):
        raise FileExistsError("That file matches the checksum of an active version.")

    rel = f"{topic}/{name}"
    doc_id = document_id_for(settings, rel)
    row = db.get(KnowledgeDocument, doc_id)
    was_searchable = row is not None and row.status == "Active"
    if row is not None and row.status != "Deleted" and row.checksum == checksum:
        raise FileExistsError("That file matches the checksum of an active version.")
    if row is None:
        row = KnowledgeDocument(
            id=doc_id, business_id=settings.BUSINESS_ID, topic=topic, version=0, storage_relpath=rel
        )
        db.add(row)
    else:
        _keep_active(settings, row)

    path = Path(settings.KB_DIR) / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    number = max((v.version for v in row.versions), default=0) + 1
    copy = version_file(settings, doc_id, number, path.suffix)
    copy.parent.mkdir(parents=True, exist_ok=True)
    copy.write_bytes(data)
    try:
        title, _url = document_source(path, settings.BUSINESS_NAME)
    except Exception:
        title = Path(name).stem.replace("-", " ").replace("_", " ").title()

    row.title, row.filename, row.file_type, row.size_bytes, row.checksum = title, name, kind, len(data), checksum
    row.version, row.uploader, row.uploaded_at, row.managed = number, staff.name, _now(), True
    row.status, row.error, row.chunk_count = "Uploaded", None, None
    db.add(
        KnowledgeDocumentVersion(
            document_id=doc_id,
            version=number,
            checksum=checksum,
            status="Uploaded",
            size_bytes=len(data),
            uploaded_at=row.uploaded_at,
            storage_relpath=copy.relative_to(Path(settings.KB_DIR).parent).as_posix(),
            chunk_count=None,
        )
    )
    db.flush()
    return row, was_searchable


async def load_document(db_factory, settings: Settings, client, embedder, redis, doc_id: uuid.UUID) -> None:
    """Background job: load the active file into the search store. The earlier version is archived only
    once the new one is Active (FR7.5)."""
    with db_factory() as db:
        row = db.get(KnowledgeDocument, doc_id)
        if row is None:
            return
        row.status = "Processing"
        db.commit()
        current = next((v for v in row.versions if v.version == row.version), None)
        try:
            read_text(_live(settings, row))
            info = await ingest_file(
                client, embedder, _live(settings, row), row.topic, document_id=str(row.id), settings=settings
            )
        except Exception as exc:
            logger.exception("Loading document %s failed", row.id)
            row.status, row.error, row.chunk_count = "Failed", str(exc)[:500], None
            if current:
                current.status = "Failed"
            db.commit()
            return
        row.status, row.error, row.chunk_count = "Active", None, info["chunk_count"]
        for version in row.versions:
            if version is current:
                version.status, version.chunk_count = "Active", info["chunk_count"]
            elif version.status in ("Active", "Queued", "Processing", "Uploaded", "Paused"):
                version.status = "Archived"
        db.commit()
    await forget_answers(redis)


async def forget_answers(redis) -> None:
    # Saved answers may quote the old document (F010).
    if redis is not None:
        await clear_answers(redis)


INJECTABLE = frozenset({"Uploaded", "Paused", "Failed"})


def queue_inject(db: Session, settings: Settings, row: KnowledgeDocument) -> KnowledgeDocument:
    """Mark a stored file ready for background load into the search store."""
    if row.status not in INJECTABLE:
        raise ValueError("Only uploaded, paused, or failed documents can be injected.")
    live, copy = _live(settings, row), version_file(settings, row.id, row.version, Path(row.filename).suffix)
    if copy.is_file():
        live.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(copy, live)
    if not live.is_file():
        raise FileNotFoundError("The stored file is missing.")
    row.status, row.error = "Queued", None
    current = next((v for v in row.versions if v.version == row.version), None)
    if current is not None:
        current.status = "Queued"
    db.flush()
    return row


def queue_retry(db: Session, settings: Settings, row: KnowledgeDocument) -> KnowledgeDocument:
    """Alias for queue_inject (older clients called this Retry)."""
    return queue_inject(db, settings, row)


def queue_rollback(
    db: Session, settings: Settings, row: KnowledgeDocument, number: int
) -> tuple[KnowledgeDocument, bool]:
    """Restore an archived file on disk. Staff must Inject again to put it in search."""
    target = next((v for v in row.versions if v.version == number), None)
    if target is None:
        raise ValueError("That version was not found.")
    copy = version_file(settings, row.id, number, Path(row.filename).suffix)
    if not copy.is_file():
        raise FileNotFoundError("The stored file for that version is missing.")
    if active_checksum_conflict(db, settings, target.checksum, skip_id=row.id):
        raise FileExistsError("That file matches the checksum of an active version.")
    was_searchable = row.status == "Active"
    _keep_active(settings, row)
    shutil.copyfile(copy, _live(settings, row))
    row.version, row.checksum, row.size_bytes = number, target.checksum, target.size_bytes
    row.status, row.error, row.chunk_count, row.uploaded_at = "Uploaded", None, None, _now()
    target.status = "Uploaded"
    db.flush()
    return row, was_searchable


async def pause_document(db: Session, settings: Settings, client, redis, row: KnowledgeDocument) -> KnowledgeDocument:
    """Remove from search while keeping the file. Staff can Inject again later."""
    if row.status != "Active":
        raise ValueError("Only an active document can be paused.")
    await remove_from_qdrant(client, row.topic, str(row.id), settings.BUSINESS_ID)
    row.status, row.error, row.chunk_count = "Paused", None, None
    current = next((v for v in row.versions if v.version == row.version), None)
    if current is not None and current.status == "Active":
        current.status = "Paused"
    db.flush()
    await forget_answers(redis)
    return row


async def delete_document(db: Session, settings: Settings, client, redis, row: KnowledgeDocument) -> None:
    """Out of search and out of the folder at once; the rows and the archived copies stay as the record."""
    await remove_from_qdrant(client, row.topic, str(row.id), settings.BUSINESS_ID)
    _keep_active(settings, row)
    _live(settings, row).unlink(missing_ok=True)
    row.status = "Deleted"
    for version in row.versions:
        if version.status in ("Active", "Paused", "Uploaded", "Queued", "Processing"):
            version.status = "Archived"
    db.flush()
    await forget_answers(redis)


def fail_unfinished(db: Session, settings: Settings) -> int:
    """At start-up: loads cut off by a restart would stay Queued for ever."""
    rows = (
        db.query(KnowledgeDocument)
        .filter(
            KnowledgeDocument.business_id == settings.BUSINESS_ID,
            KnowledgeDocument.status.in_(["Queued", "Processing"]),
        )
        .all()
    )
    for row in rows:
        row.status, row.error = "Failed", "Stopped by a server restart. Press Inject."
    return len(rows)
