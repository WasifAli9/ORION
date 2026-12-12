"""Permanent record of conversations in PostgreSQL. Synchronous: async callers use asyncio.to_thread."""

import uuid
from datetime import UTC, datetime
from functools import lru_cache

from sqlalchemy import JSON, DateTime, Engine, ForeignKey, String, Text, create_engine, update
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship

from orion.config import get_settings
from orion.pii import mask_pii


def _now() -> datetime:
    return datetime.now(UTC)


class Base(DeclarativeBase):
    type_annotation_map = {
        datetime: DateTime(timezone=True),
        dict: JSON(none_as_null=True),
        list: JSON(none_as_null=True),
    }


class Conversation(Base):
    __tablename__ = "conversations"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    business_id: Mapped[str] = mapped_column(String(64), index=True)
    channel: Mapped[str] = mapped_column(String(16), default="web")
    status: Mapped[str] = mapped_column(String(16), default="open")  # open | closed
    outcome: Mapped[str | None] = mapped_column(String(32))
    started_at: Mapped[datetime] = mapped_column(default=_now)
    last_active_at: Mapped[datetime] = mapped_column(default=_now)
    ended_at: Mapped[datetime | None]
    summary: Mapped[str | None] = mapped_column(Text)
    summarized_at: Mapped[datetime | None]
    anonymized_at: Mapped[datetime | None]
    messages: Mapped[list["Message"]] = relationship(back_populates="conversation", order_by="Message.id")


class Message(Base):
    __tablename__ = "messages"

    id: Mapped[int] = mapped_column(primary_key=True)
    conversation_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("conversations.id"), index=True)
    role: Mapped[str] = mapped_column(String(16))  # customer | agent | operator
    text: Mapped[str] = mapped_column(Text)
    outcome: Mapped[str | None] = mapped_column(String(32))
    topics: Mapped[dict | None]
    sources: Mapped[list | None]
    verification: Mapped[dict | None]
    timings: Mapped[dict | None]
    model: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(default=_now)
    conversation: Mapped[Conversation] = relationship(back_populates="messages")


class GradingJob(Base):
    __tablename__ = "grading_jobs"

    id: Mapped[int] = mapped_column(primary_key=True)
    conversation_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("conversations.id"), unique=True)
    status: Mapped[str] = mapped_column(String(16), default="pending")
    created_at: Mapped[datetime] = mapped_column(default=_now)


@lru_cache
def get_engine() -> Engine:
    return create_engine(get_settings().database_url, pool_pre_ping=True)


def start_conversation(db: Session, business_id: str, session_id: str) -> Conversation:
    """session_id: the id from SessionStore, so Redis and PostgreSQL share one id."""
    conversation = Conversation(id=uuid.UUID(session_id), business_id=business_id)
    db.add(conversation)
    db.flush()
    return conversation


def save_message(db: Session, conversation: Conversation, role: str, text: str, **trace) -> Message:
    """trace: outcome, topics, sources, verification, timings and model of an agent answer."""
    text = mask_pii(text) if role == "customer" else text
    message = Message(conversation=conversation, role=role, text=text, **trace)
    conversation.last_active_at = _now()
    db.add(message)
    db.flush()
    return message


def close_conversation(conversation: Conversation, outcome: str) -> None:
    from sqlalchemy.orm import object_session

    from orion.cases import cancel_open_cases_for_conversation

    conversation.status, conversation.outcome, conversation.ended_at = "closed", outcome, _now()
    session = object_session(conversation)
    if session is not None:
        cancel_open_cases_for_conversation(session, conversation.id, "chat_ended")


class StaffUser(Base):
    __tablename__ = "staff_users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password_hash: Mapped[str] = mapped_column(String(128))
    role: Mapped[str] = mapped_column(String(32))
    name: Mapped[str] = mapped_column(String(120))
    active: Mapped[bool] = mapped_column(default=True)


class SettingVersion(Base):
    __tablename__ = "setting_versions"

    id: Mapped[int] = mapped_column(primary_key=True)
    unresolved_limit: Mapped[int] = mapped_column(default=2)
    wait_seconds: Mapped[int] = mapped_column(default=120)
    idle_minutes: Mapped[int] = mapped_column(default=30)
    negative_streak: Mapped[int] = mapped_column(default=3)
    created_at: Mapped[datetime] = mapped_column(default=_now)


class EscalationCase(Base):
    __tablename__ = "escalation_cases"

    id: Mapped[int] = mapped_column(primary_key=True)
    conversation_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("conversations.id"), index=True)
    channel: Mapped[str] = mapped_column(String(16), default="web")
    trigger: Mapped[str] = mapped_column(String(32))
    priority: Mapped[str] = mapped_column(String(16))
    status: Mapped[str] = mapped_column(String(32), default="pending")
    phase: Mapped[str] = mapped_column(String(16), default="waiting")
    summary: Mapped[str | None] = mapped_column(Text)
    owner_id: Mapped[int | None] = mapped_column(ForeignKey("staff_users.id"))
    resolution_category: Mapped[str | None] = mapped_column(String(64))
    resolution_note: Mapped[str | None] = mapped_column(Text)
    wait_deadline: Mapped[datetime | None]
    wait_notified: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(default=_now)
    accepted_at: Mapped[datetime | None]
    resolved_at: Mapped[datetime | None]
    conversation: Mapped[Conversation] = relationship()
    owner: Mapped[StaffUser | None] = relationship()
    callbacks: Mapped[list["CallbackRequest"]] = relationship(back_populates="case")


class CallbackRequest(Base):
    __tablename__ = "callback_requests"

    id: Mapped[int] = mapped_column(primary_key=True)
    case_id: Mapped[int] = mapped_column(ForeignKey("escalation_cases.id"), index=True)
    phone: Mapped[str] = mapped_column(String(32))
    preferred_time: Mapped[str | None] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(default=_now)
    case: Mapped[EscalationCase] = relationship(back_populates="callbacks")
    attempts: Mapped[list["CallbackAttempt"]] = relationship(back_populates="callback")


class CallbackAttempt(Base):
    __tablename__ = "callback_attempts"

    id: Mapped[int] = mapped_column(primary_key=True)
    callback_id: Mapped[int] = mapped_column(ForeignKey("callback_requests.id"), index=True)
    result: Mapped[str] = mapped_column(String(32))
    created_at: Mapped[datetime] = mapped_column(default=_now)
    callback: Mapped[CallbackRequest] = relationship(back_populates="attempts")


class KnowledgeDocument(Base):
    __tablename__ = "knowledge_documents"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    business_id: Mapped[str] = mapped_column(String(64), index=True)
    title: Mapped[str] = mapped_column(String(255))
    filename: Mapped[str] = mapped_column(String(255))
    topic: Mapped[str] = mapped_column(String(64), index=True)
    file_type: Mapped[str] = mapped_column(String(16))
    size_bytes: Mapped[int]
    checksum: Mapped[str] = mapped_column(String(64), index=True)
    status: Mapped[str] = mapped_column(String(16), default="Active")
    version: Mapped[int] = mapped_column(default=1)
    uploader: Mapped[str] = mapped_column(String(120), default="")
    uploaded_at: Mapped[datetime] = mapped_column(default=_now)
    chunk_count: Mapped[int | None]
    error: Mapped[str | None] = mapped_column(Text)
    storage_relpath: Mapped[str] = mapped_column(String(512))
    managed: Mapped[bool] = mapped_column(default=True)
    versions: Mapped[list["KnowledgeDocumentVersion"]] = relationship(
        back_populates="document", order_by="KnowledgeDocumentVersion.version"
    )


class KnowledgeDocumentVersion(Base):
    __tablename__ = "knowledge_document_versions"

    id: Mapped[int] = mapped_column(primary_key=True)
    document_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("knowledge_documents.id"), index=True)
    version: Mapped[int]
    checksum: Mapped[str] = mapped_column(String(64))
    status: Mapped[str] = mapped_column(String(16), default="Active")
    size_bytes: Mapped[int]
    uploaded_at: Mapped[datetime] = mapped_column(default=_now)
    storage_relpath: Mapped[str] = mapped_column(String(512))
    chunk_count: Mapped[int | None]
    document: Mapped[KnowledgeDocument] = relationship(back_populates="versions")


def close_inactive(db: Session, business_id: str, cutoff: datetime) -> int:
    """Close open conversations with no message since cutoff. Returns how many."""
    from orion.cases import cancel_open_cases_for_conversation

    stale = (
        db.query(Conversation.id)
        .filter(
            Conversation.business_id == business_id,
            Conversation.status == "open",
            Conversation.last_active_at < cutoff,
        )
        .all()
    )
    ids = [row.id for row in stale]
    if not ids:
        return 0
    result = db.execute(
        update(Conversation)
        .where(Conversation.id.in_(ids))
        .values(status="closed", outcome="inactive", ended_at=_now())
        .execution_options(synchronize_session="fetch")
    )
    for cid in ids:
        cancel_open_cases_for_conversation(db, cid, "chat_ended")
    return result.rowcount
