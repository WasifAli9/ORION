"""Short-term memory of active chats, kept in Redis until they go quiet."""

import json
import uuid
from dataclasses import asdict, dataclass, field

from redis.exceptions import RedisError

from orion.config import Settings, get_settings
from orion.pii import mask_pii


class SessionStoreUnavailableError(RuntimeError):
    pass


@dataclass
class ChatSession:
    history: list[dict] = field(default_factory=list)  # [{"role": "user" | "assistant", "content": str}]
    unresolved_count: int = 0
    escalated: bool = False
    seen: list[str] = field(default_factory=list)


class SessionStore:
    """redis: a redis.asyncio client. One chat must handle its turns one at a time."""

    def __init__(self, redis, settings: Settings | None = None):
        self.redis = redis
        self.s = settings or get_settings()

    def _key(self, session_id: str) -> str | None:
        try:
            return f"orion:session:{self.s.BUSINESS_ID}:{uuid.UUID(session_id)}"
        except ValueError:
            return None

    async def _redis(self, method: str, *args, **kw):
        try:
            return await getattr(self.redis, method)(*args, **kw)
        except RedisError as e:
            raise SessionStoreUnavailableError("The session store is not available") from e

    async def create(self) -> str:
        session_id = str(uuid.uuid4())
        await self._redis(
            "set", self._key(session_id), json.dumps(asdict(ChatSession())), ex=self.s.SESSION_TTL_SECONDS
        )
        return session_id

    async def load(self, session_id: str) -> ChatSession | None:
        """None when the id is invalid, unknown or expired: the caller must start a new session."""
        key = self._key(session_id)
        raw = await self._redis("get", key) if key else None
        return ChatSession(**json.loads(raw)) if raw else None

    async def add_turn(self, session_id: str, question: str, answer: str, outcome: str) -> ChatSession | None:
        """Remember one turn and restart the expiry. None when the session no longer exists."""
        session = await self.load(session_id)
        if session is None:
            return None
        session.history += [
            {"role": "user", "content": mask_pii(question)},
            {"role": "assistant", "content": answer},
        ]
        session.history = session.history[-self.s.CHAT_HISTORY_TURNS * 2 :]
        session.unresolved_count = session.unresolved_count + 1 if outcome == "cannot_confirm" else 0
        session.escalated = session.escalated or outcome == "escalate"
        # xx: a session that expired or ended since the load must not come back.
        saved = await self._redis(
            "set", self._key(session_id), json.dumps(asdict(session)), ex=self.s.SESSION_TTL_SECONDS, xx=True
        )
        return session if saved else None

    async def accept_client(self, session_id: str, client_id: str) -> bool:
        """True the first time this client_id is accepted. False when it was already seen."""
        session = await self.load(session_id)
        if session is None or client_id in session.seen:
            return False
        session.seen = [*session.seen, client_id][-50:]
        saved = await self._redis(
            "set", self._key(session_id), json.dumps(asdict(session)), ex=self.s.SESSION_TTL_SECONDS, xx=True
        )
        return bool(saved)

    async def end(self, session_id: str) -> None:
        key = self._key(session_id)
        if key:
            await self._redis("delete", key)
