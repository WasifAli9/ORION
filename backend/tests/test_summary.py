"""Chat summaries with a fake AI and SQLite."""

import asyncio
import uuid
from pathlib import Path

import httpx
import pytest
from alembic.config import Config
from openai import BadRequestError
from sqlalchemy import create_engine
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from alembic import command
from orion.config import Settings
from orion.db import Conversation, close_conversation, save_message, start_conversation
from orion.summary import summarize_chats

BACKEND = Path(__file__).parents[1]


class FakeLLM:
    def __init__(self, error=None):
        self.error = error
        self.seen = []

    async def chat(self, messages, deployment, **kw):
        self.seen.append(messages[-1]["content"])
        if self.error:
            raise self.error
        return f"Summary {len(self.seen)}"


@pytest.fixture
def db_factory(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path}/summary.db")
    config = Config(BACKEND / "alembic.ini")
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")
    yield lambda: Session(engine)
    engine.dispose()


def add_chat(db_factory, closed=False, outcome="verified", business="orion"):
    chat_id = str(uuid.uuid4())
    with db_factory() as db:
        chat = start_conversation(db, business, chat_id)
        save_message(db, chat, "customer", "My CNIC is 42101-1234567-1, what is the fee?")
        save_message(db, chat, "agent", "Rs 150.", outcome=outcome)
        if closed:
            close_conversation(chat, "customer_ended")
        db.commit()
    return chat_id


def summary_of(db_factory, chat_id):
    with db_factory() as db:
        return db.get(Conversation, uuid.UUID(chat_id)).summary


def go(llm, db_factory):
    asyncio.run(summarize_chats(llm, db_factory, Settings(_env_file=None, BUSINESS_ID="orion")))


def test_closed_and_waiting_chats_get_a_summary_and_open_ones_do_not(db_factory):
    closed = add_chat(db_factory, closed=True)
    waiting = add_chat(db_factory, outcome="escalate")
    active = add_chat(db_factory)
    other_business = add_chat(db_factory, closed=True, business="other")
    llm = FakeLLM()
    go(llm, db_factory)
    assert summary_of(db_factory, closed) and summary_of(db_factory, waiting)
    assert summary_of(db_factory, active) is None and summary_of(db_factory, other_business) is None
    assert all("[CNIC]" in text and "42101" not in text for text in llm.seen)


def test_a_summary_is_written_again_only_after_a_new_message(db_factory):
    chat_id = add_chat(db_factory, outcome="escalate")
    llm = FakeLLM()
    go(llm, db_factory)
    go(llm, db_factory)
    assert len(llm.seen) == 1
    with db_factory() as db:
        save_message(db, db.get(Conversation, uuid.UUID(chat_id)), "customer", "My card was stolen")
        db.commit()
    go(llm, db_factory)
    assert summary_of(db_factory, chat_id) == "Summary 2" and "stolen" in llm.seen[1]


def test_a_failed_summary_is_tried_again_later(db_factory):
    chat_id = add_chat(db_factory, closed=True)
    go(FakeLLM(RuntimeError("azure down")), db_factory)
    assert summary_of(db_factory, chat_id) is None
    go(FakeLLM(), db_factory)
    assert summary_of(db_factory, chat_id) == "Summary 1"


def test_a_chat_the_ai_refuses_is_not_tried_again(db_factory):
    add_chat(db_factory, closed=True)
    response = httpx.Response(400, request=httpx.Request("POST", "https://azure.example"))
    llm = FakeLLM(BadRequestError("blocked", response=response, body={"code": "content_filter"}))
    go(llm, db_factory)
    go(llm, db_factory)
    assert len(llm.seen) == 1


def test_a_database_failure_does_not_stop_the_timer():
    def down():
        raise OperationalError("select 1", {}, Exception("down"))

    go(FakeLLM(), down)
