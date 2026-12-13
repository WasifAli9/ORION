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

    async def run(
        self, query, conversation_id, history, last_agent_message, unresolved_count, unresolved_limit=2, on_text=None
    ):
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
        if on_text and "slowly" in query:
            await on_text("The fee is")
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


def open_chat(world, conversation_id=None, origin=ORIGIN, hub=None):
    socket = FakeSocket(origin)
    task = asyncio.create_task(
        serve_chat(socket, conversation_id, world["pipeline"], world["store"], world["db"], world["settings"], hub)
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
    closed = close_quiet(world["db"], world["settings"])
    assert len(closed) == 1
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
    assert close_quiet(down_db, world["settings"]) == []


def test_one_case_for_two_requests(world):
    async def go():
        socket, task = open_chat(world)
        await wait_for(socket, 1)
        socket.push({"type": "human_request"})
        await wait_for(socket, 2)
        socket.push({"type": "human_request"})
        await wait_for(socket, 3)
        task.cancel()

    asyncio.run(go())
    with world["db"]() as db:
        from orion.db import EscalationCase

        assert db.query(EscalationCase).count() == 1


def test_first_accept_wins_and_a_reply_reaches_the_customer(world):
    from types import SimpleNamespace

    from orion.auth import hash_password
    from orion.cases import accept_case
    from orion.db import EscalationCase, StaffUser
    from orion.live import LiveHub
    from orion.staff_api import _operator_event

    hub = LiveHub()

    async def go():
        socket, task = open_chat(world, hub=hub)
        await wait_for(socket, 1)
        socket.push({"type": "human_request"})
        await wait_for(socket, 2)
        db = world["db"]()
        first = StaffUser(email="one@test", password_hash=hash_password("secret-pass", "one@test"), role="operator", name="One")
        second = StaffUser(email="two@test", password_hash=hash_password("secret-pass", "two@test"), role="operator", name="Two")
        db.add_all([first, second])
        db.commit()
        case = db.query(EscalationCase).one()
        assert accept_case(db, case.id, first.id) == "ok"
        db.commit()
        assert accept_case(db, case.id, second.id) == "taken"
        db.commit()
        app = SimpleNamespace(
            state=SimpleNamespace(db_factory=world["db"], hub=hub, sessions=world["store"], settings=world["settings"])
        )

        class OperatorSocket:
            async def send_json(self, payload):
                return None

        operator = OperatorSocket()
        operator.app = app
        await _operator_event(operator, {"type": "reply", "case_id": case.id, "text": "I can help."}, first.id, "One")
        task.cancel()
        db.close()
        return socket.sent[-1]

    event = asyncio.run(go())
    assert event == {"type": "operator_message", "text": "I can help.", "name": "One"}


def test_a_reconnected_customer_hears_that_the_operator_joined(world):
    from orion.auth import hash_password
    from orion.cases import accept_case
    from orion.db import EscalationCase, StaffUser
    from orion.live import LiveHub

    hub = LiveHub()

    async def go():
        socket, task = open_chat(world, hub=hub)
        await wait_for(socket, 1)
        conversation_id = socket.sent[0]["conversation_id"]
        socket.push({"type": "human_request"})
        await wait_for(socket, 2)
        db = world["db"]()
        staff = StaffUser(email="one@test", password_hash=hash_password("secret-pass", "one@test"), role="operator", name="One")
        db.add(staff)
        db.commit()
        case = db.query(EscalationCase).one()
        accept_case(db, case.id, staff.id)
        db.commit()
        db.close()
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)
        again, second = open_chat(world, conversation_id, hub=hub)
        events = await wait_for(again, 2)
        second.cancel()
        await asyncio.gather(second, return_exceptions=True)
        return events

    session, joined = asyncio.run(go())
    assert session["type"] == "session"
    assert joined == {"type": "operator_joined", "name": "One"}


def test_return_to_ai_leaves_the_case_open_and_end_closes_it(world):
    from types import SimpleNamespace

    from orion.auth import hash_password
    from orion.cases import accept_case
    from orion.db import Conversation, EscalationCase, StaffUser
    from orion.live import LiveHub
    from orion.staff_api import _operator_event

    async def handoff(kind):
        hub = LiveHub()
        socket, task = open_chat(world, hub=hub)
        await wait_for(socket, 1)
        socket.push({"type": "human_request"})
        await wait_for(socket, 2)
        db = world["db"]()
        staff = StaffUser(
            email=f"{kind}@test",
            password_hash=hash_password("secret-pass", f"{kind}@test"),
            role="operator",
            name="Op",
        )
        db.add(staff)
        db.commit()
        case = db.query(EscalationCase).order_by(EscalationCase.id.desc()).first()
        accept_case(db, case.id, staff.id)
        db.commit()
        app = SimpleNamespace(
            state=SimpleNamespace(db_factory=world["db"], hub=hub, sessions=world["store"], settings=world["settings"])
        )

        class OperatorSocket:
            async def send_json(self, payload):
                return None

        operator = OperatorSocket()
        operator.app = app
        await _operator_event(operator, {"type": kind, "case_id": case.id}, staff.id, "Op")
        case_id = case.id
        conversation_id = case.conversation_id
        task.cancel()
        db.close()
        check = world["db"]()
        status = check.get(EscalationCase, case_id).status
        conversation = check.get(Conversation, conversation_id).status
        check.close()
        return status, conversation, socket.sent[-1]["type"]

    async def go():
        returned = await handoff("return_to_ai")
        ended = await handoff("end")
        return returned, ended

    returned, ended = asyncio.run(go())
    assert returned == ("accepted", "open", "operator_left")
    assert ended[0] == "resolved"
    assert ended[1] == "closed"
    assert ended[2] == "closed"


def test_wait_timeout_and_callback_stop_at_three(world):
    from orion.auth import hash_password
    from orion.cases import accept_case, due_timeouts, record_attempt, return_to_ai
    from orion.db import CallbackRequest, EscalationCase, StaffUser

    async def go():
        socket, task = open_chat(world)
        await wait_for(socket, 1)
        socket.push({"type": "human_request"})
        await wait_for(socket, 2)
        socket.push({"type": "callback", "consent": False, "phone": "042111000777"})
        denied = await wait_for(socket, 3)
        socket.push({"type": "callback", "consent": True, "phone": "042111000777", "preferred_time": "morning"})
        saved = await wait_for(socket, 4)
        task.cancel()
        return denied[-1], saved[-1]

    denied, saved = asyncio.run(go())
    assert denied["type"] == "error"
    assert saved["type"] == "callback_saved"
    with world["db"]() as db:
        staff = StaffUser(email="op@test", password_hash=hash_password("secret-pass", "op@test"), role="operator", name="Op")
        db.add(staff)
        db.commit()
        case = db.query(EscalationCase).one()
        assert case.status == "callback_scheduled"
        assert accept_case(db, case.id, staff.id) == "ok"
        db.commit()
        db.refresh(case)
        assert case.status == "callback_scheduled" and case.phase == "operator"
        assert return_to_ai(db, case.id, staff.id) is not None
        db.refresh(case)
        assert case.phase == "ai" and case.status == "callback_scheduled"
        case.status = "pending"
        case.owner_id = None
        case.phase = "waiting"
        case.wait_deadline = datetime.now(UTC) - timedelta(seconds=5)
        case.wait_notified = False
        db.commit()
        assert due_timeouts(db) == [str(case.conversation_id)]
        db.commit()
        assert due_timeouts(db) == []
        accept_case(db, case.id, staff.id)
        db.commit()
        assert db.query(CallbackRequest).count() == 1
        assert record_attempt(db, case.id, staff.id, "no_answer") == "ok"
        assert record_attempt(db, case.id, staff.id, "wrong_number") == "ok"
        assert record_attempt(db, case.id, staff.id, "no_answer") == "closed"
        db.commit()
        closed = db.get(EscalationCase, case.id)
        assert closed.status == "unreachable" and closed.phase == "ai"
        assert record_attempt(db, case.id, staff.id, "no_answer") == "full"


def test_a_call_without_a_token_is_rejected(world):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from orion.live import LiveHub
    from orion.staff_api import router

    app = FastAPI()
    app.include_router(router)
    app.state.db_factory = world["db"]
    app.state.settings = world["settings"]
    app.state.hub = LiveHub()
    app.state.sessions = world["store"]
    client = TestClient(app)
    assert client.get("/api/conversations").status_code == 401


def test_the_answer_so_far_is_sent_before_the_answer(world):
    async def go():
        socket, task = open_chat(world)
        await wait_for(socket, 1)
        socket.push({"type": "message", "client_id": "c-1", "text": "Tell me the fee slowly"})
        events = await wait_for(socket, 5)
        task.cancel()
        return events

    events = asyncio.run(go())
    assert [e["type"] for e in events[1:]] == ["ack", "typing", "partial", "answer"]
    assert events[3]["text"] == "The fee is"


class OperatorInbox:
    def __init__(self):
        self.sent = []

    async def send_json(self, payload):
        self.sent.append(payload)


def test_ai_turn_pushes_session_events_to_operators(world):
    from orion.live import LiveHub

    hub = LiveHub()
    inbox = OperatorInbox()
    hub.operators.add(inbox)

    async def go():
        socket, task = open_chat(world, hub=hub)
        await wait_for(socket, 1)
        conversation_id = socket.sent[0]["conversation_id"]
        socket.push({"type": "message", "client_id": "c-1", "text": "What is the late fee?"})
        await wait_for(socket, 4)
        for _ in range(50):
            kinds = [item["type"] for item in inbox.sent]
            if kinds.count("session_message") >= 2 and "session_upsert" in kinds:
                break
            await asyncio.sleep(0.02)
        task.cancel()
        return conversation_id, list(inbox.sent)

    conversation_id, events = asyncio.run(go())
    kinds = [item["type"] for item in events]
    assert "session_upsert" in kinds
    messages = [item for item in events if item["type"] == "session_message"]
    assert messages[0]["conversation_id"] == conversation_id
    assert messages[0]["role"] == "customer"
    assert messages[0]["text"] == "What is the late fee?"
    assert messages[1]["role"] == "agent"
    assert messages[1]["text"] == "The fee is Rs 150."
    assert messages[1]["intent"] == "billing"
    assert messages[1]["outcome"] == "verified"
    assert any(item["type"] == "session_upsert" and item["conversation_id"] == conversation_id for item in events)


def test_end_chat_pushes_session_closed_to_operators(world):
    from orion.live import LiveHub

    hub = LiveHub()
    inbox = OperatorInbox()
    hub.operators.add(inbox)

    async def go():
        socket, task = open_chat(world, hub=hub)
        await wait_for(socket, 1)
        conversation_id = socket.sent[0]["conversation_id"]
        socket.push({"type": "message", "client_id": "c-1", "text": "What is the late fee?"})
        await wait_for(socket, 4)
        socket.push({"type": "end"})
        await wait_for(socket, 5)
        for _ in range(50):
            if any(item["type"] == "session_closed" for item in inbox.sent):
                break
            await asyncio.sleep(0.02)
        task.cancel()
        return conversation_id, list(inbox.sent)

    conversation_id, events = asyncio.run(go())
    closed = [item for item in events if item["type"] == "session_closed"]
    assert closed and closed[-1]["conversation_id"] == conversation_id


def test_operator_end_pushes_session_closed_and_case_update(world):
    from types import SimpleNamespace

    from orion.auth import hash_password
    from orion.cases import accept_case
    from orion.db import EscalationCase, StaffUser
    from orion.live import LiveHub
    from orion.staff_api import _operator_event

    async def go():
        hub = LiveHub()
        inbox = OperatorInbox()
        hub.operators.add(inbox)
        socket, task = open_chat(world, hub=hub)
        await wait_for(socket, 1)
        socket.push({"type": "human_request"})
        await wait_for(socket, 2)
        db = world["db"]()
        staff = StaffUser(
            email="ender@test",
            password_hash=hash_password("secret-pass", "ender@test"),
            role="operator",
            name="Op",
        )
        db.add(staff)
        db.commit()
        case = db.query(EscalationCase).order_by(EscalationCase.id.desc()).first()
        accept_case(db, case.id, staff.id)
        db.commit()
        conversation_id = str(case.conversation_id)
        case_id = case.id
        app = SimpleNamespace(
            state=SimpleNamespace(
                db_factory=world["db"], hub=hub, sessions=world["store"], settings=world["settings"]
            )
        )

        class OperatorSocket:
            async def send_json(self, payload):
                return None

        operator = OperatorSocket()
        operator.app = app
        await _operator_event(operator, {"type": "end", "case_id": case_id}, staff.id, "Op")
        task.cancel()
        db.close()
        return conversation_id, list(inbox.sent)

    conversation_id, events = asyncio.run(go())
    assert any(
        item["type"] == "session_closed" and item["conversation_id"] == conversation_id for item in events
    )
    assert any(item["type"] == "case_update" and item["case"]["status"] == "resolved" for item in events)
