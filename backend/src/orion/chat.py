"""One website chat, from the open socket to the saved turn."""

import asyncio
import logging
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import WebSocket, WebSocketDisconnect, WebSocketException
from sqlalchemy.exc import SQLAlchemyError

from orion.config import Settings
from orion.db import Conversation, close_conversation, close_inactive, save_message, start_conversation
from orion.sessions import SessionStore, SessionStoreUnavailableError

logger = logging.getLogger(__name__)

MESSAGE_MAX = 1000
MEMORY_DOWN = {"type": "error", "message": "ORION cannot reach its memory just now. Please try again."}
TURN_FAILED = {"type": "error", "message": "ORION could not answer just now. Please try again."}
_locks: dict[str, asyncio.Lock] = {}


def close_quiet(db_factory, settings: Settings) -> int:
    """Close chats with no message for the session lifetime. Returns how many."""
    cutoff = datetime.now(UTC) - timedelta(seconds=settings.SESSION_TTL_SECONDS)
    try:
        with db_factory() as db:
            count = close_inactive(db, settings.BUSINESS_ID, cutoff)
            db.commit()
            return count
    except SQLAlchemyError as e:
        logger.error("Could not close quiet chats: %s", type(e).__name__)
        return 0


def _allowed(origin: str | None, settings: Settings) -> bool:
    if not origin:
        return True
    allowed = {item.strip() for item in settings.ALLOWED_ORIGINS.split(",") if item.strip()}
    return origin in allowed


def _record(db_factory, settings: Settings, session_id: str, role: str, text: str, **trace) -> int:
    with db_factory() as db:
        conversation = db.get(Conversation, uuid.UUID(session_id))
        if conversation is None:
            conversation = start_conversation(db, settings.BUSINESS_ID, session_id)
        message = save_message(db, conversation, role, text, **trace)
        db.commit()
        return message.id


def _finish(db_factory, session_id: str, outcome: str) -> None:
    with db_factory() as db:
        conversation = db.get(Conversation, uuid.UUID(session_id))
        if conversation is not None and conversation.status == "open":
            close_conversation(conversation, outcome)
            db.commit()


async def serve_chat(
    websocket: WebSocket,
    conversation_id: str | None,
    pipeline,
    sessions: SessionStore,
    db_factory,
    settings: Settings,
) -> None:
    if not _allowed(websocket.headers.get("origin"), settings):
        raise WebSocketException(code=1008, reason="This website is not allowed to connect.")
    await websocket.accept()
    try:
        session_id = await _open_session(websocket, conversation_id, sessions)
    except SessionStoreUnavailableError:
        await websocket.send_json(MEMORY_DOWN)
        await websocket.close()
        return
    if session_id is None:
        return

    try:
        while True:
            incoming = await websocket.receive_json()
            try:
                async with _locks.setdefault(session_id, asyncio.Lock()):
                    ending = isinstance(incoming, dict) and incoming.get("type") == "end"
                    if not ending and await sessions.load(session_id) is None:
                        session_id = await _open_session(websocket, None, sessions)
                    await _handle(websocket, incoming, session_id, pipeline, sessions, db_factory, settings)
            except WebSocketDisconnect:
                return
            except SessionStoreUnavailableError:
                await websocket.send_json(MEMORY_DOWN)
            except Exception as e:
                # Only the type: a database error can contain the customer's text.
                logger.error("Chat turn failed: %s", type(e).__name__)
                await websocket.send_json(TURN_FAILED)
    except Exception:
        return


async def _open_session(websocket, conversation_id, sessions: SessionStore) -> str | None:
    loaded = await sessions.load(conversation_id) if conversation_id else None
    session_id = conversation_id if loaded is not None else await sessions.create()
    await websocket.send_json({"type": "session", "conversation_id": session_id})
    return session_id


async def _handle(websocket, incoming, session_id, pipeline, sessions, db_factory, settings) -> None:
    kind = incoming.get("type") if isinstance(incoming, dict) else None
    if kind == "end":
        await sessions.end(session_id)
        await asyncio.to_thread(_finish, db_factory, session_id, "customer_ended")
        await websocket.send_json({"type": "closed"})
        return
    if kind == "human_request":
        await _escalate(
            websocket, session_id, "I want to talk to a person", "explicit_request", sessions, db_factory, settings
        )
        return
    if kind != "message":
        await websocket.send_json({"type": "error", "message": "ORION did not understand that message."})
        return

    text = str(incoming.get("text") or "").strip()
    client_id = str(incoming.get("client_id") or "")
    if not text:
        await websocket.send_json({"type": "error", "message": "Please type a question."})
        return
    if len(text) > MESSAGE_MAX:
        await websocket.send_json(
            {"type": "error", "message": "That message is too long. Please keep it under 1,000 characters."}
        )
        return
    if not await sessions.accept_client(session_id, client_id):
        return

    await websocket.send_json({"type": "ack", "client_id": client_id})
    await websocket.send_json({"type": "typing"})
    session = await sessions.load(session_id)
    if session is None:
        await websocket.send_json({"type": "error", "message": "This chat has ended. Please start a new one."})
        return
    if session.escalated:
        await asyncio.to_thread(_record, db_factory, settings, session_id, "customer", text)
        await websocket.send_json({"type": "escalated", "trigger": "explicit_request"})
        return

    last = session.history[-1]["content"] if session.history else None
    result = await pipeline.run(text, session_id, session.history, last, session.unresolved_count)

    if result.outcome == "escalate":
        await _escalate(
            websocket,
            session_id,
            text,
            result.escalation_trigger or "explicit_request",
            sessions,
            db_factory,
            settings,
            trace=_trace(result, settings),
        )
        return

    await asyncio.to_thread(_record, db_factory, settings, session_id, "customer", text)
    message_id = await asyncio.to_thread(
        _record, db_factory, settings, session_id, "agent", result.answer, **_trace(result, settings)
    )
    await sessions.add_turn(session_id, text, result.answer, result.outcome)
    intent = next(iter(result.chapters), "")
    await websocket.send_json(
        {
            "type": "answer",
            "id": str(message_id),
            "text": result.answer,
            "claimsChecked": result.claims_checked,
            "outcome": result.outcome,
            "intent": intent,
        }
    )


def _trace(result, settings: Settings) -> dict:
    return {
        "outcome": result.outcome,
        "topics": result.chapters,
        "sources": result.sources,
        "verification": result.verification,
        "timings": result.timings,
        "model": None if result.outcome in ("fixed", "escalate") else settings.FOUNDRY_GENERATION_DEPLOYMENT_NAME,
    }


async def _escalate(websocket, session_id, text, trigger, sessions, db_factory, settings, trace=None) -> None:
    await asyncio.to_thread(_record, db_factory, settings, session_id, "customer", text)
    await asyncio.to_thread(
        _record,
        db_factory,
        settings,
        session_id,
        "agent",
        "Waiting for a person.",
        **(trace or {"outcome": "escalate"}),
    )
    await sessions.add_turn(session_id, text, "Waiting for a person.", "escalate")
    await websocket.send_json({"type": "escalated", "trigger": trigger})
