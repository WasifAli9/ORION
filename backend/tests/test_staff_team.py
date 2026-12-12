"""Administrator team management: list, create, update role, disable, reset password."""

from pathlib import Path
from types import SimpleNamespace

import pytest
from alembic.config import Config
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from alembic import command
from orion.auth import check_password, hash_password, issue_token
from orion.config import Settings
from orion.db import StaffUser
from orion.staff_api import router

BACKEND = Path(__file__).resolve().parents[1]


@pytest.fixture
def team_world(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path}/team.db")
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
        name="Admin One",
        active=True,
    )
    operator = StaffUser(
        email="op@orion.test",
        password_hash=hash_password("password123", "op@orion.test"),
        role="operator",
        name="Operator One",
        active=True,
    )
    db.add_all([admin, operator])
    db.commit()
    admin_id, operator_id = admin.id, operator.id
    db.close()

    app = FastAPI()
    app.include_router(router)
    app.state.db_factory = db_factory
    app.state.settings = settings
    http = TestClient(app)

    def auth(role="administrator", user_id=None):
        uid = user_id if user_id is not None else (admin_id if role == "administrator" else operator_id)
        token = issue_token(SimpleNamespace(id=uid, role=role), settings.STAFF_TOKEN_SECRET)
        return {"Authorization": f"Bearer {token}"}

    yield {
        "http": http,
        "auth": auth,
        "db": db_factory,
        "admin_id": admin_id,
        "operator_id": operator_id,
    }
    engine.dispose()


def test_list_staff_requires_admin(team_world):
    assert team_world["http"].get("/api/staff").status_code == 401
    assert team_world["http"].get("/api/staff", headers=team_world["auth"]("operator")).status_code == 403


def test_list_staff_returns_accounts(team_world):
    items = team_world["http"].get("/api/staff", headers=team_world["auth"]()).json()["items"]
    emails = {row["email"] for row in items}
    assert emails == {"admin@orion.test", "op@orion.test"}
    row = next(item for item in items if item["email"] == "op@orion.test")
    assert row["role"] == "operator"
    assert row["active"] is True
    assert row["name"] == "Operator One"
    assert "password" not in row and "password_hash" not in row


def test_create_staff_operator_and_admin(team_world):
    headers = team_world["auth"]()
    created = team_world["http"].post(
        "/api/staff",
        headers=headers,
        json={"name": "Sara Khan", "email": "sara@orion.test", "role": "operator", "password": "securepass1"},
    )
    assert created.status_code == 201
    body = created.json()
    assert body["email"] == "sara@orion.test"
    assert body["role"] == "operator"
    assert body["active"] is True

    admin = team_world["http"].post(
        "/api/staff",
        headers=headers,
        json={"name": "Admin Two", "email": "admin2@orion.test", "role": "administrator", "password": "securepass2"},
    )
    assert admin.status_code == 201
    assert admin.json()["role"] == "administrator"


def test_create_staff_rejects_duplicate_and_short_password(team_world):
    headers = team_world["auth"]()
    short = team_world["http"].post(
        "/api/staff",
        headers=headers,
        json={"name": "X", "email": "x@orion.test", "role": "operator", "password": "short"},
    )
    assert short.status_code == 400

    dup = team_world["http"].post(
        "/api/staff",
        headers=headers,
        json={"name": "Again", "email": "op@orion.test", "role": "operator", "password": "securepass1"},
    )
    assert dup.status_code == 409


def test_disable_and_enable_operator(team_world):
    headers = team_world["auth"]()
    op_id = team_world["operator_id"]
    disabled = team_world["http"].patch(f"/api/staff/{op_id}", headers=headers, json={"active": False})
    assert disabled.status_code == 200
    assert disabled.json()["active"] is False

    login = team_world["http"].post(
        "/api/staff/login",
        json={"email": "op@orion.test", "password": "password123"},
    )
    assert login.status_code == 401

    enabled = team_world["http"].patch(f"/api/staff/{op_id}", headers=headers, json={"active": True})
    assert enabled.status_code == 200
    assert enabled.json()["active"] is True
    assert team_world["http"].post(
        "/api/staff/login",
        json={"email": "op@orion.test", "password": "password123"},
    ).status_code == 200


def test_cannot_disable_self_or_last_admin(team_world):
    headers = team_world["auth"]()
    self_disable = team_world["http"].patch(
        f"/api/staff/{team_world['admin_id']}",
        headers=headers,
        json={"active": False},
    )
    assert self_disable.status_code == 409

    demote = team_world["http"].patch(
        f"/api/staff/{team_world['admin_id']}",
        headers=headers,
        json={"role": "operator"},
    )
    assert demote.status_code == 409


def test_change_role_and_name(team_world):
    headers = team_world["auth"]()
    op_id = team_world["operator_id"]
    updated = team_world["http"].patch(
        f"/api/staff/{op_id}",
        headers=headers,
        json={"name": "Operator Prime", "role": "administrator"},
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Operator Prime"
    assert updated.json()["role"] == "administrator"


def test_reset_password(team_world):
    headers = team_world["auth"]()
    op_id = team_world["operator_id"]
    reset = team_world["http"].post(
        f"/api/staff/{op_id}/reset-password",
        headers=headers,
        json={"password": "newpassword9"},
    )
    assert reset.status_code == 200
    assert team_world["http"].post(
        "/api/staff/login",
        json={"email": "op@orion.test", "password": "password123"},
    ).status_code == 401
    assert team_world["http"].post(
        "/api/staff/login",
        json={"email": "op@orion.test", "password": "newpassword9"},
    ).status_code == 200

    db = team_world["db"]()
    row = db.get(StaffUser, op_id)
    assert check_password("newpassword9", row)
    db.close()
