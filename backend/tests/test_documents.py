"""Staff document upload, inject, pause, list, delete, chunks, and knowledge search."""

from pathlib import Path
from types import SimpleNamespace

import numpy as np
import pytest
from alembic.config import Config
from fastapi import FastAPI
from fastapi.testclient import TestClient
from qdrant_client import AsyncQdrantClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from alembic import command
from orion import ingest
from orion.auth import hash_password, issue_token
from orion.config import Settings
from orion.db import StaffUser
from orion.live import LiveHub
from orion.retrieval import Retriever
from orion.staff_api import router

BACKEND = Path(__file__).resolve().parents[1]


def long_md(title: str, word: str) -> bytes:
    body = "\n\n".join(f"Paragraph {i} explains the {word} rule for every customer. " * 8 for i in range(12))
    return f"# {title}\n\n{body}\n".encode()


class FakeEmbedder:
    async def embed(self, texts):
        return [[1.0, 0.0] for _ in texts]


class FakeRedis:
    def __init__(self):
        self.data = {"orion:answer:abc": "old fee", "orion:session:1": "chat"}

    async def scan_iter(self, match):
        for key in list(self.data):
            if key.startswith(match.rstrip("*")):
                yield key

    async def delete(self, *keys):
        for key in keys:
            self.data.pop(key, None)


class FakeSparse:
    def embed(self, texts, batch_size):
        return [SimpleNamespace(indices=np.array([1]), values=np.array([1.0])) for _ in texts]


@pytest.fixture
def kb_world(tmp_path, monkeypatch):
    monkeypatch.setattr(ingest, "sparse_model", lambda name: FakeSparse())
    engine = create_engine(f"sqlite:///{tmp_path}/docs.db")
    config = Config(BACKEND / "alembic.ini")
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")

    kb = tmp_path / "kb"
    (kb / "deposit").mkdir(parents=True)
    (kb / "deposit" / "fees.md").write_bytes(long_md("Fees", "late-fee"))

    settings = Settings(
        _env_file=None,
        BUSINESS_ID="orion",
        BUSINESS_NAME="ORION",
        KB_DIR=str(kb),
        QUERY_ENGINE_FILE=str(BACKEND / "data" / "bahl_query_engine.json"),
        STAFF_TOKEN_SECRET="test-secret",
        MAX_UPLOAD_MB=20,
    )
    client = AsyncQdrantClient(":memory:")
    embedder = FakeEmbedder()
    retriever = Retriever(client=client, settings=settings, embedder=embedder)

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

    app = FastAPI()
    app.include_router(router)
    app.state.db_factory = db_factory
    app.state.settings = settings
    app.state.hub = LiveHub()
    redis = FakeRedis()
    app.state.pipeline = SimpleNamespace(retriever=retriever, redis=redis)
    http = TestClient(app)

    def auth(role="administrator"):
        user_id = admin_id if role == "administrator" else operator_id
        token = issue_token(SimpleNamespace(id=user_id, role=role), settings.STAFF_TOKEN_SECRET)
        return {"Authorization": f"Bearer {token}"}

    yield {
        "http": http,
        "auth": auth,
        "settings": settings,
        "kb": kb,
        "client": client,
        "retriever": retriever,
        "db": db_factory,
        "redis": redis,
    }
    engine.dispose()


def document(world, doc_id):
    items = world["http"].get("/api/documents", headers=world["auth"]()).json()["items"]
    return next(item for item in items if item["id"] == doc_id)


def upload(world, name, content, topic="deposit"):
    response = world["http"].post(
        "/api/documents",
        headers=world["auth"](),
        data={"topic": topic},
        files={"file": (name, content, "text/markdown")},
    )
    assert response.status_code == 202, response.text
    return response.json()


def inject(world, doc_id):
    response = world["http"].post(f"/api/documents/{doc_id}/inject", headers=world["auth"]())
    assert response.status_code == 202, response.text
    return response.json()


def stored_words(world, doc_id):
    """What the search store holds for this document."""
    response = world["http"].get(f"/api/documents/{doc_id}/chunks", headers=world["auth"]())
    return " ".join(item["text"] for item in response.json()["items"])


def test_list_includes_disk_files_after_sync(kb_world):
    response = kb_world["http"].get("/api/documents", headers=kb_world["auth"]())
    assert response.status_code == 200
    body = response.json()
    assert body["topics"]
    assert any(item["title"] == "Fees" or "fees" in item["filename"].lower() for item in body["items"])


def test_upload_stays_uploaded_until_inject(kb_world):
    http = kb_world["http"]
    headers = kb_world["auth"]()
    uploaded = upload(kb_world, "late-fee.md", long_md("Late fee", "Rs-200"))
    assert uploaded["status"] == "Uploaded"
    doc_id = uploaded["id"]
    assert document(kb_world, doc_id)["status"] == "Uploaded"
    assert http.get(f"/api/documents/{doc_id}/chunks", headers=headers).json()["items"] == []

    injected = inject(kb_world, doc_id)
    assert injected["status"] in ("Queued", "Processing", "Active")
    doc = document(kb_world, doc_id)
    assert doc["status"] == "Active"
    assert doc["chunk_count"] >= 1
    assert doc["type"] == "Markdown"

    listed = http.get("/api/documents", headers=headers).json()["items"]
    assert any(item["id"] == doc["id"] for item in listed)

    chunks = http.get(f"/api/documents/{doc_id}/chunks", headers=headers)
    assert chunks.status_code == 200
    assert chunks.json()["items"]

    search = http.get("/api/knowledge/search", headers=headers, params={"q": "late fee"})
    assert search.status_code == 200
    assert search.json()["items"]

    deleted = http.delete(f"/api/documents/{doc_id}", headers=headers)
    assert deleted.status_code == 204
    after = http.get("/api/documents", headers=headers).json()["items"]
    gone = next(item for item in after if item["id"] == doc_id)
    assert gone["status"] == "Deleted"


def test_pause_removes_from_search_and_inject_restores(kb_world):
    doc_id = upload(kb_world, "pause-me.md", long_md("Pause me", "pause-word"))["id"]
    inject(kb_world, doc_id)
    assert document(kb_world, doc_id)["status"] == "Active"
    assert "pause-word" in stored_words(kb_world, doc_id)

    paused = kb_world["http"].post(f"/api/documents/{doc_id}/pause", headers=kb_world["auth"]())
    assert paused.status_code == 200, paused.text
    doc = document(kb_world, doc_id)
    assert doc["status"] == "Paused"
    assert doc["chunk_count"] is None
    assert stored_words(kb_world, doc_id) == ""
    assert kb_world["redis"].data == {"orion:session:1": "chat"}

    inject(kb_world, doc_id)
    restored = document(kb_world, doc_id)
    assert restored["status"] == "Active"
    assert restored["chunk_count"] >= 1
    assert "pause-word" in stored_words(kb_world, doc_id)


def test_pause_only_when_active(kb_world):
    doc_id = upload(kb_world, "not-yet.md", long_md("Not yet", "waiting"))["id"]
    response = kb_world["http"].post(f"/api/documents/{doc_id}/pause", headers=kb_world["auth"]())
    assert response.status_code == 400


def test_duplicate_checksum_is_rejected_only_when_active(kb_world):
    http = kb_world["http"]
    headers = kb_world["auth"]()
    content = long_md("Dup", "checksum")
    first = upload(kb_world, "dup.md", content)
    assert first["status"] == "Uploaded"
    # Same content while not Active is still a path conflict on the same checksum for that row,
    # but a different filename with same bytes is allowed until one is Active.
    second = http.post(
        "/api/documents",
        headers=headers,
        data={"topic": "deposit"},
        files={"file": ("dup-copy.md", content, "text/markdown")},
    )
    assert second.status_code == 202
    inject(kb_world, first["id"])
    assert document(kb_world, first["id"])["status"] == "Active"
    third = http.post(
        "/api/documents",
        headers=headers,
        data={"topic": "deposit"},
        files={"file": ("dup-again.md", content, "text/markdown")},
    )
    assert third.status_code == 409


def test_operator_cannot_upload(kb_world):
    response = kb_world["http"].post(
        "/api/documents",
        headers=kb_world["auth"]("operator"),
        data={"topic": "deposit"},
        files={"file": ("x.md", long_md("X", "operator"), "text/markdown")},
    )
    assert response.status_code == 403


def test_operator_cannot_inject_or_pause(kb_world):
    doc_id = upload(kb_world, "op-block.md", long_md("Op", "block"))["id"]
    inject(kb_world, doc_id)
    op = kb_world["auth"]("operator")
    assert kb_world["http"].post(f"/api/documents/{doc_id}/pause", headers=op).status_code == 403
    assert kb_world["http"].post(f"/api/documents/{doc_id}/inject", headers=op).status_code == 403


def test_bad_type_is_rejected(kb_world):
    response = kb_world["http"].post(
        "/api/documents",
        headers=kb_world["auth"](),
        data={"topic": "deposit"},
        files={"file": ("notes.txt", b"plain text", "text/plain")},
    )
    assert response.status_code == 400


def test_rollback_leaves_uploaded_until_inject(kb_world):
    first = upload(kb_world, "card-fee.md", long_md("Card fee", "first-edition"))
    doc_id = first["id"]
    inject(kb_world, doc_id)
    assert upload(kb_world, "card-fee.md", long_md("Card fee", "second-edition"))["id"] == doc_id
    inject(kb_world, doc_id)
    doc = document(kb_world, doc_id)
    assert doc["version"] == 2 and [v["status"] for v in doc["versions"]] == ["Active", "Archived"]
    assert "second-edition" in stored_words(kb_world, doc_id)

    response = kb_world["http"].post(
        f"/api/documents/{doc_id}/rollback", headers=kb_world["auth"](), data={"version": "1"}
    )
    assert response.status_code == 202, response.text
    doc = document(kb_world, doc_id)
    assert (doc["status"], doc["version"]) == ("Uploaded", 1)
    assert stored_words(kb_world, doc_id) == ""

    inject(kb_world, doc_id)
    words = stored_words(kb_world, doc_id)
    assert "first-edition" in words and "second-edition" not in words
    assert document(kb_world, doc_id)["status"] == "Active"


def test_a_deleted_document_leaves_the_folder_but_keeps_its_record(kb_world):
    doc_id = upload(kb_world, "old-offer.md", long_md("Old offer", "expired"))["id"]
    inject(kb_world, doc_id)
    live = kb_world["kb"] / "deposit" / "old-offer.md"
    assert live.is_file()
    assert kb_world["http"].delete(f"/api/documents/{doc_id}", headers=kb_world["auth"]()).status_code == 204
    assert not live.exists()
    assert document(kb_world, doc_id)["status"] == "Deleted"
    assert "expired" not in stored_words(kb_world, doc_id)


def test_injecting_empties_the_answer_cache(kb_world):
    doc_id = upload(kb_world, "rates.md", long_md("Rates", "new-rate"))["id"]
    assert "orion:answer:abc" in kb_world["redis"].data
    inject(kb_world, doc_id)
    assert kb_world["redis"].data == {"orion:session:1": "chat"}


def test_a_failed_load_can_be_injected_again(kb_world, monkeypatch):
    class Broken:
        async def embed(self, texts):
            raise RuntimeError("azure down")

    working = kb_world["retriever"].embedder
    kb_world["retriever"].embedder = Broken()
    doc_id = upload(kb_world, "branches.md", long_md("Branches", "karachi"))["id"]
    inject(kb_world, doc_id)
    failed = document(kb_world, doc_id)
    assert failed["status"] == "Failed" and "azure down" in failed["error"]

    kb_world["retriever"].embedder = working
    response = kb_world["http"].post(f"/api/documents/{doc_id}/inject", headers=kb_world["auth"]())
    assert response.status_code == 202
    assert document(kb_world, doc_id)["status"] == "Active"
    # retry remains an alias
    kb_world["retriever"].embedder = Broken()
    broken_id = upload(kb_world, "retry-alias.md", long_md("Retry", "alias"))["id"]
    inject(kb_world, broken_id)
    kb_world["retriever"].embedder = working
    alias = kb_world["http"].post(f"/api/documents/{broken_id}/retry", headers=kb_world["auth"]())
    assert alias.status_code == 202
    assert document(kb_world, broken_id)["status"] == "Active"


def test_loads_cut_off_by_a_restart_are_marked_failed(kb_world):
    from orion.db import KnowledgeDocument
    from orion.documents import fail_unfinished

    doc_id = upload(kb_world, "stuck.md", long_md("Stuck", "stuck"))["id"]
    inject(kb_world, doc_id)
    with kb_world["db"]() as db:
        db.get(KnowledgeDocument, __import__("uuid").UUID(doc_id)).status = "Processing"
        db.commit()
        assert fail_unfinished(db, kb_world["settings"]) == 1
        db.commit()
    doc = document(kb_world, doc_id)
    assert doc["status"] == "Failed" and "Inject" in doc["error"]
