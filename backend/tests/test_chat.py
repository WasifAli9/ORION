"""Website chat with a fake answer engine, fake Redis, and SQLite."""

import asyncio
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from alembic.config import Config
from fastapi import WebSocketException
from sqlalchemy import create_engine
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from alembic import command
from orion.chat import close_quiet, serve_chat
from orion.config import Settings
from orion.db import Conversation, Message, start_conversation
from orion.sessions import SessionStore

BACKEND = Path(__file__).parents[1]
ORIGIN = "http://localhost:5173"
CNIC = "42101-1234567-1"


class FakeRedis:
    def __init__(self):
        self.data = {}

    async def get(self, key):
        return self.data.get(key)

    async def set(self, key, value, ex=None, xx=False):
        if xx and key not in self.data:
            return None
        self.data[key] = value
        return True

    async def delete(self, key):
        self.data.pop(key, None)


class DownRedis(FakeRedis):
    async def _down(self, *args, **kwargs):
        from redis.exceptions import ConnectionError as RedisConnectionError

        raise RedisConnectionError("down")

    get = set = delete = _down


class _Result:
    def __init__(self, **kw):
        self.answer = ""
        self.outcome = "verified"
        self.sources = []
        self.claims_checked = 0
        self.chapters = {}
        self.escalation_trigger = None
        self.verification = {}
        self.timings = {}
        self.__dict__.update(kw)


class FakePipeline:
    def __init__(self):
        self.calls = []
        self.fail = False

    async def run(self, query, conversation_id, history, last_agent_message, unresolved_count):
        self.calls.append(
            {
                "query": query,
                "id": conversation_id,
                "history": history,
                "last": last_agent_message,
                "unresolved": unresolved_count,
            }
        )
        if self.fail:
            raise RuntimeError("azure down")
        if "person" in query.lower():
            return _Result(answer="", outcome="escalate", escalation_trigger="explicit_request")
        return _Result(
            answer="The fee is Rs 150.",
            sources=[{"title": "Fees", "section": "Late fee"}],
            claims_checked=1,
            chapters={"billing": "late fee"},
        )


class FakeSocket:
    def __init__(self, origin=ORIGIN):
        self.headers = {"origin": origin}
        self.sent = []
        self.incoming = asyncio.Queue()
        self.accepted = False

    async def accept(self):
        self.accepted = True

    async def send_json(self, payload):
        self.sent.append(payload)

    async def receive_json(self):
        return await self.incoming.get()

    async def close(self):
        await self.incoming.put(None)

    def push(self, payload):
        self.incoming.put_nowait(payload)


@pytest.fixture
def world(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path}/chat.db")
    config = Config(BACKEND / "alembic.ini")
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")
    settings = Settings(_env_file=None, BUSINESS_ID="orion", SESSION_TTL_SECONDS=1800, ALLOWED_ORIGINS=ORIGIN)
    store = SessionStore(FakeRedis(), settings)
    pipeline = FakePipeline()

    def db_factory():
        return Session(engine)

    yield {"store": store, "pipeline": pipeline, "settings": settings, "db": db_factory}
    engine.dispose()


def open_chat(world, conversation_id=None, origin=ORIGIN):
    socket = FakeSocket(origin)
    task = asyncio.create_task(
        serve_chat(socket, conversation_id, world["pipeline"], world["store"], world["db"], world["settings"])
    )
    return socket, task


async def wait_for(socket, count):
    for _ in range(100):
        if len(socket.sent) >= count:
            return socket.sent[:count]
        await asyncio.sleep(0.01)
    raise AssertionError(socket.sent)


def test_new_connection_sends_a_session(world):
    async def go():
        socket, task = open_chat(world)
        event = (await wait_for(socket, 1))[0]
        task.cancel()
        return event

    event = asyncio.run(go())
    assert event["type"] == "session"
    assert uuid.UUID(event["conversation_id"]).version == 4


def test_a_question_is_acked_then_answered_without_sources(world):
    async def go():
        socket, task = open_chat(world)
        await wait_for(socket, 1)
        socket.push({"type": "message", "client_id": "c-1", "text": "What is the late fee?", "locale": "en"})
        events = await wait_for(socket, 4)
        task.cancel()
        return events[1:]

    events = asyncio.run(go())
    assert [event["type"] for event in events] == ["ack", "typing", "answer"]
    assert events[0] == {"type": "ack", "client_id": "c-1"}
    assert "sources" not in events[2]
    assert events[2]["text"] == "The fee is Rs 150."
    assert events[2]["intent"] == "billing"
    assert events[2]["claimsChecked"] == 1


def test_the_second_question_sees_the_first_turn(world):
    async def go():
        socket, task = open_chat(world)
        await wait_for(socket, 1)
        socket.push({"type": "message", "client_id": "c-1", "text": "What is the late fee?", "locale": "en"})
        await wait_for(socket, 4)
        socket.push({"type": "message", "client_id": "c-2", "text": "and the replacement fee?", "locale": "en"})
        await wait_for(socket, 7)
        task.cancel()

    asyncio.run(go())
    history = world["pipeline"].calls[1]["history"]
    assert history[0]["role"] == "user"
    assert history[1] == {"role": "assistant", "content": "The fee is Rs 150."}


def test_reconnect_keeps_the_same_chat(world):
    async def go():
        socket, task = open_chat(world)
        session_id = (await wait_for(socket, 1))[0]["conversation_id"]
        socket.push({"type": "message", "client_id": "c-1", "text": "What is the late fee?", "locale": "en"})
        await wait_for(socket, 4)
        task.cancel()
        again, task2 = open_chat(world, session_id)
        resumed = (await wait_for(again, 1))[0]
        again.push({"type": "message", "client_id": "c-2", "text": "and the replacement fee?", "locale": "en"})
        await wait_for(again, 4)
        task2.cancel()
        return session_id, resumed

    session_id, resumed = asyncio.run(go())
    assert resumed["conversation_id"] == session_id
    assert world["pipeline"].calls[1]["id"] == session_id
    assert world["pipeline"].calls[1]["history"]


def test_a_cnic_is_hidden_and_the_source_is_saved(world):
    async def go():
        socket, task = open_chat(world)
        session_id = (await wait_for(socket, 1))[0]["conversation_id"]
        socket.push({"type": "message", "client_id": "c-1", "text": f"My CNIC is {CNIC}", "locale": "en"})
        await wait_for(socket, 4)
        task.cancel()
        return session_id

    session_id = asyncio.run(go())
    assert CNIC not in str(world["store"].redis.data)
    with world["db"]() as db:
        rows = db.query(Message).filter_by(conversation_id=uuid.UUID(session_id)).all()
        customer, agent = rows
        assert CNIC not in customer.text
        assert "[CNIC]" in customer.text
        assert agent.sources == [{"title": "Fees", "section": "Late fee"}]
        assert agent.model == world["settings"].FOUNDRY_GENERATION_DEPLOYMENT_NAME


def test_asking_for_a_person_escalates_without_a_pretend_reply(world):
    async def go():
        socket, task = open_chat(world)
        await wait_for(socket, 1)
        socket.push({"type": "message", "client_id": "c-1", "text": "I want to talk to a person", "locale": "en"})
        events = await wait_for(socket, 4)
        task.cancel()
        return events[3]

    event = asyncio.run(go())
    assert event == {"type": "escalated", "trigger": "explicit_request"}
    assert "case_id" not in event


def test_empty_and_long_messages_do_not_call_the_engine(world):
    async def go():
        socket, task = open_chat(world)
        await wait_for(socket, 1)
        socket.push({"type": "message", "client_id": "c-1", "text": "   ", "locale": "en"})
        socket.push({"type": "message", "client_id": "c-2", "text": "x" * 1001, "locale": "en"})
        events = await wait_for(socket, 3)
        task.cancel()
        return events[1:]

    empty, long = asyncio.run(go())
    assert empty["type"] == long["type"] == "error"
    assert world["pipeline"].calls == []


def test_a_repeated_client_id_is_answered_once(world):
    async def go():
        socket, task = open_chat(world)
        await wait_for(socket, 1)
        message = {"type": "message", "client_id": "c-1", "text": "What is the late fee?", "locale": "en"}
        socket.push(message)
        socket.push(message)
        events = await wait_for(socket, 4)
        await asyncio.sleep(0.05)
        task.cancel()
        return events[1:]

    events = asyncio.run(go())
    assert [event["type"] for event in events] == ["ack", "typing", "answer"]
    assert len(world["pipeline"].calls) == 1


def test_an_unknown_id_starts_an_empty_chat(world):
    async def go():
        socket, task = open_chat(world, "not-a-uuid")
        event = (await wait_for(socket, 1))[0]
        task.cancel()
        return event

    event = asyncio.run(go())
    assert event["type"] == "session"
    assert event["conversation_id"] != "not-a-uuid"
    assert world["pipeline"].calls == []


def test_an_unknown_website_is_refused(world):
    async def go():
        with pytest.raises(WebSocketException):
            await serve_chat(
                FakeSocket("http://evil.example"),
                None,
                world["pipeline"],
                world["store"],
                world["db"],
                world["settings"],
            )

    asyncio.run(go())


def test_redis_down_sends_an_error_and_no_history(world):
    async def go():
        world["store"].redis = DownRedis()
        socket, task = open_chat(world)
        event = (await wait_for(socket, 1))[0]
        task.cancel()
        return event

    event = asyncio.run(go())
    assert event["type"] == "error"
    assert world["pipeline"].calls == []


def test_a_failed_answer_does_not_block_the_next_question(world):
    async def go():
        world["pipeline"].fail = True
        socket, task = open_chat(world)
        await wait_for(socket, 1)
        socket.push({"type": "message", "client_id": "c-1", "text": "What is the late fee?", "locale": "en"})
        failed = await wait_for(socket, 4)
        world["pipeline"].fail = False
        socket.push({"type": "message", "client_id": "c-2", "text": "What is the late fee?", "locale": "en"})
        recovered = await wait_for(socket, 7)
        task.cancel()
        return failed[3], recovered[6]

    failed, recovered = asyncio.run(go())
    assert failed["type"] == "error"
    assert recovered["type"] == "answer"


def test_quiet_chats_are_closed(world):
    with world["db"]() as db:
        row = start_conversation(db, "orion", str(uuid.uuid4()))
        row.last_active_at = datetime.now(UTC) - timedelta(hours=2)
        db.commit()
    assert close_quiet(world["db"], world["settings"]) == 1
    with world["db"]() as db:
        assert db.query(Conversation).one().outcome == "inactive"


def ask(client_id, text="What is the late fee?"):
    return {"type": "message", "client_id": client_id, "text": text, "locale": "en"}


def down_db():
    raise OperationalError("select 1", {}, Exception("down"))


def test_an_expired_chat_with_an_open_socket_still_gets_an_answer(world):
    async def go():
        socket, task = open_chat(world)
        await wait_for(socket, 1)
        world["store"].redis.data.clear()
        socket.push(ask("c-1"))
        events = await wait_for(socket, 5)
        task.cancel()
        return events

    first, second, *rest = asyncio.run(go())
    assert second["type"] == "session"
    assert second["conversation_id"] != first["conversation_id"]
    assert [event["type"] for event in rest] == ["ack", "typing", "answer"]
    with world["db"]() as db:
        assert str(db.query(Conversation).one().id) == second["conversation_id"]


def test_a_message_while_waiting_for_a_person_is_saved(world):
    async def go():
        socket, task = open_chat(world)
        await wait_for(socket, 1)
        socket.push({"type": "human_request"})
        await wait_for(socket, 2)
        socket.push(ask("c-1", f"My CNIC is {CNIC}"))
        events = await wait_for(socket, 5)
        task.cancel()
        return events

    assert asyncio.run(go())[4]["type"] == "escalated"
    assert world["pipeline"].calls == []
    with world["db"]() as db:
        last = db.query(Message).order_by(Message.id.desc()).first()
        assert last.role == "customer"
        assert "[CNIC]" in last.text


def test_a_database_failure_sends_an_error_and_the_next_question_works(world):
    working = world["db"]
    state = {"down": True}
    world["db"] = lambda: down_db() if state["down"] else working()

    async def go():
        socket, task = open_chat(world)
        await wait_for(socket, 1)
        socket.push(ask("c-1"))
        failed = await wait_for(socket, 4)
        state["down"] = False
        socket.push(ask("c-2"))
        recovered = await wait_for(socket, 7)
        task.cancel()
        return failed[3], recovered[6]

    failed, recovered = asyncio.run(go())
    assert failed["type"] == "error"
    assert recovered["type"] == "answer"


def test_closing_quiet_chats_survives_a_database_failure(world):
    assert close_quiet(down_db, world["settings"]) == 0
