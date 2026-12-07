"""SessionStore with a fake Redis."""

import asyncio
import uuid

import pytest
from redis.exceptions import ConnectionError as RedisConnectionError

from orion.config import Settings
from orion.sessions import SessionStore, SessionStoreUnavailableError


class FakeRedis:
    def __init__(self):
        self.data, self.ttl = {}, {}

    async def get(self, key):
        return self.data.get(key)

    async def set(self, key, value, ex=None, xx=False):
        if xx and key not in self.data:
            return None
        self.data[key], self.ttl[key] = value, ex
        return True

    async def delete(self, key):
        self.data.pop(key, None)


class DownRedis:
    async def _fail(self, *args, **kw):
        raise RedisConnectionError("down")

    get = set = delete = _fail


def make_store(redis=None, business="orion"):
    settings = Settings(_env_file=None, BUSINESS_ID=business, SESSION_TTL_SECONDS=1800, CHAT_HISTORY_TURNS=6)
    return SessionStore(redis or FakeRedis(), settings)


def test_new_session_is_empty_and_expires():
    async def go():
        store = make_store()
        sid = await store.create()
        assert uuid.UUID(sid).version == 4
        session = await store.load(sid)
        assert (session.history, session.unresolved_count) == ([], 0)
        assert list(store.redis.ttl.values()) == [1800]

    asyncio.run(go())


def test_unknown_invalid_and_other_business_ids_load_nothing():
    async def go():
        store = make_store()
        sid = await store.create()
        assert await store.load(str(uuid.uuid4())) is None
        assert await store.load("not-a-uuid") is None
        assert await make_store(store.redis, business="other").load(sid) is None

    asyncio.run(go())


def test_turns_are_masked_and_limited():
    async def go():
        store = make_store()
        sid = await store.create()
        for i in range(8):
            await store.add_turn(sid, f"question {i}, my CNIC is 42101-1234567-1", f"answer {i}", "verified")
        history = (await store.load(sid)).history
        assert len(history) == 12
        assert history[0]["role"] == "user" and history[0]["content"].startswith("question 2")
        assert history[-1] == {"role": "assistant", "content": "answer 7"}
        assert "42101" not in str(store.redis.data)

    asyncio.run(go())


def test_unresolved_count_rises_and_resets():
    async def go():
        store = make_store()
        sid = await store.create()
        counts = []
        for outcome in ("cannot_confirm", "cannot_confirm", "verified"):
            counts.append((await store.add_turn(sid, "q", "a", outcome)).unresolved_count)
        assert counts == [1, 2, 0]

    asyncio.run(go())


def test_expired_or_ended_session_is_not_brought_back():
    async def go():
        store = make_store()
        sid = await store.create()
        await store.end(sid)
        assert await store.add_turn(sid, "q", "a", "verified") is None
        assert store.redis.data == {}

    asyncio.run(go())


def test_redis_outage_is_reported():
    store = make_store(DownRedis())
    for call in (store.create, lambda: store.load(str(uuid.uuid4())), lambda: store.end(str(uuid.uuid4()))):
        with pytest.raises(SessionStoreUnavailableError):
            asyncio.run(call())
