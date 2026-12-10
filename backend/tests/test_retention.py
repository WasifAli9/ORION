"""Grading queue and transcript retention, on SQLite."""

import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from alembic.config import Config
from pydantic import ValidationError
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from alembic import command
from orion.cases import open_case, save_callback
from orion.config import Settings
from orion.db import (
    CallbackRequest,
    Conversation,
    EscalationCase,
    GradingJob,
    close_conversation,
    save_message,
    start_conversation,
)
from orion.retention import anonymize_expired, queue_grading

BACKEND = Path(__file__).parents[1]
SETTINGS = Settings(_env_file=None, RETENTION_DAYS=90)


@pytest.fixture
def db_factory(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path}/retention.db")
    config = Config(BACKEND / "alembic.ini")
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")
    yield lambda: Session(engine)
    engine.dispose()


def add_chat(db_factory, ended_days_ago=None, business="orion"):
    chat_id = str(uuid.uuid4())
    with db_factory() as db:
        chat = start_conversation(db, business, chat_id)
        save_message(db, chat, "customer", "I am Ali, what is the fee?")
        save_message(db, chat, "agent", "Rs 150.", outcome="verified", topics={"Cards": "fee for Ali"},
                     verification={"claims": ["150"]}, timings={"TotalTime": 2.0})
        open_case(db, chat_id, "explicit_request", "Ali asked about a fee.")
        save_callback(db, chat_id, "03001234567", "evening")
        chat.summary = "Ali asked about a fee."
        if ended_days_ago is not None:
            close_conversation(chat, "customer_ended")
            chat.ended_at = datetime.now(UTC) - timedelta(days=ended_days_ago)
        db.commit()
    return uuid.UUID(chat_id)


def test_each_closed_chat_is_queued_for_grading_once(db_factory):
    closed = add_chat(db_factory, ended_days_ago=0)
    add_chat(db_factory)  # still open
    add_chat(db_factory, ended_days_ago=0, business="other")

    assert queue_grading(db_factory, SETTINGS) == 1
    assert queue_grading(db_factory, SETTINGS) == 0
    with db_factory() as db:
        job = db.scalars(select(GradingJob)).one()
        assert (job.conversation_id, job.status) == (closed, "pending")


def test_expired_transcript_is_anonymised_and_metrics_stay(db_factory):
    old = add_chat(db_factory, ended_days_ago=91)

    assert anonymize_expired(db_factory, SETTINGS) == 1
    assert anonymize_expired(db_factory, SETTINGS) == 0
    with db_factory() as db:
        chat = db.get(Conversation, old)
        assert chat.summary is None and chat.anonymized_at is not None
        assert chat.summarized_at >= chat.last_active_at  # no new summary of removed text
        assert [m.text for m in chat.messages] == ["[removed]", "[removed]"]
        answer = chat.messages[1]
        assert answer.topics == {"Cards": ""} and answer.verification is None
        assert (answer.outcome, answer.timings) == ("verified", {"TotalTime": 2.0})
        case = db.scalars(select(EscalationCase)).one()
        assert case.summary is None and case.resolution_note is None
        callback = db.scalars(select(CallbackRequest)).one()
        assert (callback.phone, callback.preferred_time) == ("[removed]", None)


def test_recent_open_and_other_business_chats_are_kept(db_factory):
    add_chat(db_factory, ended_days_ago=89)
    add_chat(db_factory)
    add_chat(db_factory, ended_days_ago=91, business="other")

    assert anonymize_expired(db_factory, SETTINGS) == 0


@pytest.mark.parametrize("days", [6, 366])
def test_retention_days_must_be_between_7_and_365(days):
    with pytest.raises(ValidationError):
        Settings(_env_file=None, RETENTION_DAYS=days)
