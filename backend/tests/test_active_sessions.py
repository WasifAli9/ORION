"""Active live sessions for staff (FR5.4 / web M3-style monitor)."""

import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace

import pytest
from alembic.config import Config
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from alembic import command
from orion.auth import hash_password, issue_token
from orion.config import Settings
from orion.db import Conversation, EscalationCase, Message, StaffUser, start_conversation
from orion.live import LiveHub
from orion.staff_api import router

BACKEND = Path(__file__).resolve().parents[1]


@pytest.fixture
def staff_world(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path}/sessions.db")
    config = Config(BACKEND / "alembic.ini")
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")

    settings = Settings(
        _env_file=None,
        BUSINESS_ID="orion",
        BUSINESS_NAME="ORION",
        STAFF_TOKEN_SECRET="test-secret",
        QUERY_ENGINE_FILE=str(BACKEND / "data" / "bahl_query_engine.json"),
    )

    def db_factory():
        return Session(engine)

    db = db_factory()
    admin = StaffUser(
        email="admin@orion.test",
        password_hash=hash_password("password123", "admin@orion.test"),
        role="administrator",
        name="Admin",
        active=True,
    )
    operator = StaffUser(
        email="op@orion.test",
        password_hash=hash_password("password123", "op@orion.test"),
        role="operator",
        name="Operator",
        active=True,
    )
    db.add_all([admin, operator])
    db.commit()
    admin_id, operator_id = admin.id, operator.id
    db.close()

    hub = LiveHub()
    app = FastAPI()
    app.include_router(router)
    app.state.db_factory = db_factory
    app.state.settings = settings
    app.state.hub = hub
    http = TestClient(app)

    def auth(role="administrator"):
        user_id = admin_id if role == "administrator" else operator_id
        token = issue_token(SimpleNamespace(id=user_id, role=role), settings.STAFF_TOKEN_SECRET)
        return {"Authorization": f"Bearer {token}"}

    yield {
        "http": http,
        "auth": auth,
        "settings": settings,
        "db": db_factory,
        "hub": hub,
        "operator_id": operator_id,
    }
    engine.dispose()


def _open_chat(db, business_id="orion", *, minutes_ago=0, status="open", channel="web"):
    cid = str(uuid.uuid4())
    conversation = start_conversation(db, business_id, cid)
    conversation.channel = channel
    conversation.status = status
    when = datetime.now(UTC) - timedelta(minutes=minutes_ago)
    conversation.started_at = when
    conversation.last_active_at = when
    if status == "closed":
        conversation.ended_at = when
        conversation.outcome = "resolved"
    db.flush()
    return conversation


def test_active_sessions_require_staff(staff_world):
    response = staff_world["http"].get("/api/sessions/active")
    assert response.status_code == 401


def test_active_sessions_empty(staff_world):
    body = staff_world["http"].get("/api/sessions/active", headers=staff_world["auth"]()).json()
    assert body == {"items": []}


def test_active_sessions_lists_open_within_ttl(staff_world):
    db = staff_world["db"]()
    live = _open_chat(db, minutes_ago=5)
    _open_chat(db, minutes_ago=5, status="closed")
    stale = _open_chat(db, minutes_ago=45)
    db.commit()
    live_id, stale_id = str(live.id), str(stale.id)
    db.close()

    items = staff_world["http"].get("/api/sessions/active", headers=staff_world["auth"]("operator")).json()["items"]
    ids = {row["id"] for row in items}
    assert live_id in ids
    assert stale_id not in ids
    row = next(item for item in items if item["id"] == live_id)
    assert row["channel"] == "web"
    assert row["status"] == "open"
    assert row["sentiment"] is None
    assert row["agent_state"] == "idle"
    assert row["phase"] == "ai"
    assert row["duration_seconds"] >= 5 * 60
    assert "started_at" in row and "last_active_at" in row


def test_active_sessions_include_intent_preview_and_phase(staff_world):
    db = staff_world["db"]()
    conversation = _open_chat(db, minutes_ago=1)
    db.add(
        Message(
            conversation_id=conversation.id,
            role="customer",
            text="What is the late fee?",
            created_at=datetime.now(UTC),
        )
    )
    db.add(
        Message(
            conversation_id=conversation.id,
            role="agent",
            text="The fee is Rs 150.",
            outcome="verified",
            topics={"billing": "late fee"},
            created_at=datetime.now(UTC),
        )
    )
    db.commit()
    cid = str(conversation.id)
    db.close()

    row = staff_world["http"].get("/api/sessions/active", headers=staff_world["auth"]()).json()["items"][0]
    assert row["id"] == cid
    assert row["intent"] == "billing"
    assert row["preview"] == "The fee is Rs 150."
    assert row["phase"] == "ai"
    assert row["case_id"] is None


def test_active_sessions_phase_queued_and_operator(staff_world):
    db = staff_world["db"]()
    queued = _open_chat(db, minutes_ago=2)
    owned = _open_chat(db, minutes_ago=2)
    db.add(
        EscalationCase(
            conversation_id=queued.id,
            trigger="explicit_request",
            priority="high",
            status="pending",
            phase="waiting",
            summary="Needs a person",
        )
    )
    db.add(
        EscalationCase(
            conversation_id=owned.id,
            trigger="explicit_request",
            priority="high",
            status="accepted",
            phase="operator",
            owner_id=staff_world["operator_id"],
            summary="Taken",
        )
    )
    db.commit()
    queued_id, owned_id = str(queued.id), str(owned.id)
    db.close()

    items = {row["id"]: row for row in staff_world["http"].get("/api/sessions/active", headers=staff_world["auth"]()).json()["items"]}
    assert items[queued_id]["phase"] == "queued"
    assert items[queued_id]["case_id"] is not None
    assert items[owned_id]["phase"] == "operator"


def test_active_sessions_agent_state_from_hub(staff_world):
    db = staff_world["db"]()
    conversation = _open_chat(db, minutes_ago=1)
    db.commit()
    cid = str(conversation.id)
    db.close()
    staff_world["hub"].set_processing(cid, True)

    row = staff_world["http"].get("/api/sessions/active", headers=staff_world["auth"]()).json()["items"][0]
    assert row["agent_state"] == "processing"
