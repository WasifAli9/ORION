"""Staff sign-in, token checks, role checks and the settings limits of the staff API."""

import base64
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
from orion.db import SettingVersion, StaffUser
from orion.live import LiveHub
from orion.staff_api import router

BACKEND = Path(__file__).resolve().parents[1]
SECRET = "test-secret"


@pytest.fixture
def api(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path}/staff.db")
    config = Config(BACKEND / "alembic.ini")
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")
    with Session(engine) as db:
        for email, role, active in [
            ("admin@orion.test", "administrator", True),
            ("op@orion.test", "operator", True),
            ("gone@orion.test", "operator", False),
        ]:
            db.add(
                StaffUser(
                    email=email, password_hash=hash_password("password123", email), role=role, name=role, active=active
                )
            )
        db.commit()
        ids = {u.email: u.id for u in db.query(StaffUser)}
    app = FastAPI()
    app.include_router(router)
    app.state.db_factory = lambda: Session(engine)
    app.state.settings = Settings(_env_file=None, BUSINESS_ID="orion", STAFF_TOKEN_SECRET=SECRET)
    app.state.hub = LiveHub()
    yield SimpleNamespace(http=TestClient(app), ids=ids, engine=engine)
    engine.dispose()


def bearer(user_id: int, role: str, secret: str = SECRET, ttl: int = 3600) -> dict:
    return {"Authorization": f"Bearer {issue_token(SimpleNamespace(id=user_id, role=role), secret, ttl)}"}


@pytest.mark.atc("ATC-41", "FR4.1")
def test_valid_login_returns_a_token_and_the_role(api):
    reply = api.http.post("/api/staff/login", json={"email": " Admin@Orion.test ", "password": "password123"})
    assert reply.status_code == 200
    body = reply.json()
    assert body["role"] == "administrator" and body["email"] == "admin@orion.test"
    assert api.http.get("/api/settings", headers={"Authorization": f"Bearer {body['token']}"}).status_code == 200


@pytest.mark.atc("ATC-42", "FR4.3")
@pytest.mark.parametrize(
    "email, password",
    [("admin@orion.test", "wrong-password"), ("nobody@orion.test", "password123"), ("gone@orion.test", "password123")],
    ids=["wrong password", "unknown email", "inactive account"],
)
def test_failed_login_gives_one_generic_message(api, email, password):
    reply = api.http.post("/api/staff/login", json={"email": email, "password": password})
    assert reply.status_code == 401
    assert reply.json()["detail"] == "Those details were not recognised."


@pytest.mark.atc("ATC-43", "SEC-3")
@pytest.mark.parametrize("case", ["no token", "other secret", "expired", "forged role", "garbage"])
def test_requests_without_a_valid_token_are_refused(api, case):
    op = api.ids["op@orion.test"]
    headers = {
        "no token": {},
        "other secret": bearer(op, "operator", secret="not-the-secret"),
        "expired": bearer(op, "operator", ttl=-10),
        "forged role": bearer(op, "administrator"),
        "garbage": {"Authorization": "Bearer " + base64.urlsafe_b64encode(b"1|administrator|9999999999|x").decode()},
    }[case]
    assert api.http.get("/api/conversations", headers=headers).status_code == 401


@pytest.mark.atc("ATC-44", "FR4.2, SEC-3")
def test_an_operator_cannot_read_or_change_settings(api):
    op = bearer(api.ids["op@orion.test"], "operator")
    assert api.http.get("/api/settings", headers=op).status_code == 403
    body = {"unresolved_limit": 3, "wait_seconds": 120, "idle_minutes": 30, "negative_streak": 3}
    assert api.http.post("/api/settings", json=body, headers=op).status_code == 403
    assert api.http.get("/api/conversations", headers=op).status_code == 200


@pytest.mark.atc("ATC-45", "FR11.2, BR-05, BR-09")
@pytest.mark.parametrize(
    "field, value, status",
    [
        ("unresolved_limit", 2, 200),
        ("unresolved_limit", 5, 200),
        ("unresolved_limit", 1, 422),
        ("unresolved_limit", 6, 422),
        ("wait_seconds", 30, 200),
        ("wait_seconds", 600, 200),
        ("wait_seconds", 29, 422),
        ("wait_seconds", 601, 422),
        ("idle_minutes", 10, 200),
        ("idle_minutes", 60, 200),
        ("idle_minutes", 9, 422),
        ("idle_minutes", 61, 422),
    ],
)
def test_settings_accept_only_values_inside_their_limits(api, field, value, status):
    admin = bearer(api.ids["admin@orion.test"], "administrator")
    body = {"unresolved_limit": 3, "wait_seconds": 120, "idle_minutes": 30, "negative_streak": 3, field: value}
    before = Session(api.engine).query(SettingVersion).count()
    reply = api.http.post("/api/settings", json=body, headers=admin)
    assert reply.status_code == status
    after = Session(api.engine).query(SettingVersion).count()
    if status == 200:
        assert reply.json()[field] == value
        assert after == before + 1  # every change is kept as a new version
        assert api.http.get("/api/settings", headers=admin).json()[field] == value
    else:
        assert after == before
