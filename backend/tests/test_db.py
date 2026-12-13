"""Conversation records on a temporary SQLite database, created by the real migration."""

import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from alembic import command
from orion.cases import open_case
from orion.db import (
    Base,
    Conversation,
    EscalationCase,
    close_conversation,
    close_inactive,
    save_message,
    start_conversation,
)

BACKEND = Path(__file__).parents[1]
SESSION_ID = "6f1c2c1e-3b0a-4c57-9d53-0d7a4f1f2b11"


@pytest.fixture
def engine(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path}/test.db")
    config = Config(BACKEND / "alembic.ini")
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")
    yield engine
    engine.dispose()


def test_migration_matches_models(engine):
    with engine.connect() as connection:
        assert compare_metadata(MigrationContext.configure(connection), Base.metadata) == []


def test_messages_are_saved_in_order_with_their_trace(engine):
    with Session(engine) as db:
        conversation = start_conversation(db, "orion", SESSION_ID)
        save_message(db, conversation, "customer", "my CNIC is 42101-1234567-1")
        save_message(
            db,
            conversation,
            "agent",
            "The fee is Rs 150.",
            outcome="verified",
            topics={"billing": "late fee"},
            sources=[{"title": "Fees"}],
            verification={"claims_checked": 1},
            timings={"TotalTime": 1.5},
        )
        db.commit()
    with Session(engine) as db:
        customer, agent = db.get(Conversation, uuid.UUID(SESSION_ID)).messages
        assert "42101" not in customer.text
        assert (agent.role, agent.outcome, agent.topics) == ("agent", "verified", {"billing": "late fee"})
        assert agent.sources == [{"title": "Fees"}]
        assert agent.verification == {"claims_checked": 1}
        assert agent.timings == {"TotalTime": 1.5}


def test_only_open_old_conversations_are_closed_as_inactive(engine):
    now = datetime.now(UTC)
    with Session(engine) as db:
        old, recent, ended, other = (
            start_conversation(db, business, str(uuid.uuid4())) for business in ("orion", "orion", "orion", "other")
        )
        close_conversation(ended, "completed")
        old.last_active_at = ended.last_active_at = other.last_active_at = now - timedelta(minutes=31)
        db.flush()
        closed_ids = close_inactive(db, "orion", now - timedelta(minutes=30))
        assert closed_ids == [old.id]
        db.commit()
        assert (old.status, old.outcome) == ("closed", "inactive")
        assert old.ended_at is not None
        assert (recent.status, recent.outcome) == ("open", None)
        assert ended.outcome == "completed"
        assert other.status == "open"


def test_closing_a_chat_cancels_its_open_handoff_case(engine):
    chat_id = str(uuid.uuid4())
    with Session(engine) as db:
        start_conversation(db, "orion", chat_id)
        case = open_case(db, chat_id, "explicit_request", "needs a person")
        chat = db.get(Conversation, uuid.UUID(chat_id))
        close_conversation(chat, "customer_ended")
        db.commit()
        closed = db.get(EscalationCase, case.id)
        assert closed.status == "cancelled"
        assert closed.resolution_category == "chat_ended"


def test_idle_close_cancels_open_handoff_cases(engine):
    now = datetime.now(UTC)
    chat_id = str(uuid.uuid4())
    with Session(engine) as db:
        chat = start_conversation(db, "orion", chat_id)
        case = open_case(db, chat_id, "explicit_request", "waiting")
        chat.last_active_at = now - timedelta(minutes=31)
        db.flush()
        closed_ids = close_inactive(db, "orion", now - timedelta(minutes=30))
        assert closed_ids == [chat.id]
        db.commit()
        closed = db.get(EscalationCase, case.id)
        assert closed.status == "cancelled"
        assert db.get(Conversation, uuid.UUID(chat_id)).status == "closed"
