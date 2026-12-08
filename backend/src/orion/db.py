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
    conversation.status, conversation.outcome, conversation.ended_at = "closed", outcome, _now()


def close_inactive(db: Session, business_id: str, cutoff: datetime) -> int:
    """Close open conversations with no message since cutoff. Returns how many."""
    result = db.execute(
        update(Conversation)
        .where(
            Conversation.business_id == business_id,
            Conversation.status == "open",
            Conversation.last_active_at < cutoff,
        )
        .values(status="closed", outcome="inactive", ended_at=_now())
        .execution_options(synchronize_session="fetch")
    )
    return result.rowcount
