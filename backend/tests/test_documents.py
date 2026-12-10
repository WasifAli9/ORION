"""Staff document upload, list, delete, chunks, and knowledge search."""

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


def test_list_includes_disk_files_after_sync(kb_world):
    response = kb_world["http"].get("/api/documents", headers=kb_world["auth"]())
    assert response.status_code == 200
    body = response.json()
    assert body["topics"]
    assert any(item["title"] == "Fees" or "fees" in item["filename"].lower() for item in body["items"])


def test_admin_can_upload_ingest_search_and_delete(kb_world):
    http = kb_world["http"]
    headers = kb_world["auth"]()
    upload = http.post(
        "/api/documents",
        headers=headers,
        data={"topic": "deposit"},
        files={"file": ("late-fee.md", long_md("Late fee", "Rs-200"), "text/markdown")},
    )
    assert upload.status_code == 202, upload.text
    assert upload.json()["status"] == "Queued"
    doc = document(kb_world, upload.json()["id"])
    assert doc["status"] == "Active"
    assert doc["chunk_count"] >= 1
    assert doc["type"] == "Markdown"

    listed = http.get("/api/documents", headers=headers).json()["items"]
    assert any(item["id"] == doc["id"] for item in listed)

    chunks = http.get(f"/api/documents/{doc['id']}/chunks", headers=headers)
    assert chunks.status_code == 200
    assert chunks.json()["items"]

    search = http.get("/api/knowledge/search", headers=headers, params={"q": "late fee"})
    assert search.status_code == 200
    assert search.json()["items"]

    deleted = http.delete(f"/api/documents/{doc['id']}", headers=headers)
    assert deleted.status_code == 204
    after = http.get("/api/documents", headers=headers).json()["items"]
    gone = next(item for item in after if item["id"] == doc["id"])
    assert gone["status"] == "Deleted"


def test_duplicate_checksum_is_rejected(kb_world):
    http = kb_world["http"]
    headers = kb_world["auth"]()
    content = long_md("Dup", "checksum")
    first = http.post(
        "/api/documents",
        headers=headers,
        data={"topic": "deposit"},
        files={"file": ("dup.md", content, "text/markdown")},
    )
    assert first.status_code == 202
    assert document(kb_world, first.json()["id"])["status"] == "Active"
    second = http.post(
        "/api/documents",
        headers=headers,
        data={"topic": "deposit"},
        files={"file": ("dup-copy.md", content, "text/markdown")},
    )
    assert second.status_code == 409


def test_operator_cannot_upload(kb_world):
    response = kb_world["http"].post(
        "/api/documents",
        headers=kb_world["auth"]("operator"),
        data={"topic": "deposit"},
        files={"file": ("x.md", long_md("X", "operator"), "text/markdown")},
    )
    assert response.status_code == 403


def test_bad_type_is_rejected(kb_world):
    response = kb_world["http"].post(
        "/api/documents",
        headers=kb_world["auth"](),
        data={"topic": "deposit"},
        files={"file": ("notes.txt", b"plain text", "text/plain")},
    )
    assert response.status_code == 400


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
    return response.json()["id"]


def stored_words(world, doc_id):
    """What the search store holds for this document."""
    response = world["http"].get(f"/api/documents/{doc_id}/chunks", headers=world["auth"]())
    return " ".join(item["text"] for item in response.json()["items"])


def test_rollback_brings_back_the_old_content(kb_world):
    doc_id = upload(kb_world, "card-fee.md", long_md("Card fee", "first-edition"))
    assert upload(kb_world, "card-fee.md", long_md("Card fee", "second-edition")) == doc_id
    doc = document(kb_world, doc_id)
    assert doc["version"] == 2 and [v["status"] for v in doc["versions"]] == ["Active", "Archived"]
    assert "second-edition" in stored_words(kb_world, doc_id)

    response = kb_world["http"].post(
        f"/api/documents/{doc_id}/rollback", headers=kb_world["auth"](), data={"version": "1"}
    )
    assert response.status_code == 202, response.text
    doc = document(kb_world, doc_id)
    assert (doc["status"], doc["version"]) == ("Active", 1)
    assert [v["status"] for v in doc["versions"]] == ["Archived", "Active"]
    words = stored_words(kb_world, doc_id)
    assert "first-edition" in words and "second-edition" not in words


def test_a_deleted_document_leaves_the_folder_but_keeps_its_record(kb_world):
    doc_id = upload(kb_world, "old-offer.md", long_md("Old offer", "expired"))
    live = kb_world["kb"] / "deposit" / "old-offer.md"
    assert live.is_file()
    assert kb_world["http"].delete(f"/api/documents/{doc_id}", headers=kb_world["auth"]()).status_code == 204
    assert not live.exists()
    assert document(kb_world, doc_id)["status"] == "Deleted"
    assert "expired" not in stored_words(kb_world, doc_id)


def test_changing_documents_empties_the_answer_cache(kb_world):
    upload(kb_world, "rates.md", long_md("Rates", "new-rate"))
    assert kb_world["redis"].data == {"orion:session:1": "chat"}


def test_a_failed_load_can_be_retried(kb_world, monkeypatch):
    class Broken:
        async def embed(self, texts):
            raise RuntimeError("azure down")

    working = kb_world["retriever"].embedder
    kb_world["retriever"].embedder = Broken()
    doc_id = upload(kb_world, "branches.md", long_md("Branches", "karachi"))
    failed = document(kb_world, doc_id)
    assert failed["status"] == "Failed" and "azure down" in failed["error"]

    kb_world["retriever"].embedder = working
    response = kb_world["http"].post(f"/api/documents/{doc_id}/retry", headers=kb_world["auth"]())
    assert response.status_code == 202
    assert document(kb_world, doc_id)["status"] == "Active"


def test_loads_cut_off_by_a_restart_are_marked_failed(kb_world):
    from orion.db import KnowledgeDocument
    from orion.documents import fail_unfinished

    doc_id = upload(kb_world, "stuck.md", long_md("Stuck", "stuck"))
    with kb_world["db"]() as db:
        db.get(KnowledgeDocument, __import__("uuid").UUID(doc_id)).status = "Processing"
        db.commit()
        assert fail_unfinished(db, kb_world["settings"]) == 1
        db.commit()
    doc = document(kb_world, doc_id)
    assert doc["status"] == "Failed" and "Retry" in doc["error"]
