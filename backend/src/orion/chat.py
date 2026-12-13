"""One website chat, from the open socket to the saved turn."""

import asyncio
import logging
import uuid
from contextlib import suppress
from datetime import UTC, datetime, timedelta

from fastapi import WebSocket, WebSocketDisconnect, WebSocketException
from sqlalchemy.exc import SQLAlchemyError

from orion.cases import active_case, current_settings, mark_continued, open_case, resume_notice, save_callback
from orion.config import Settings
from orion.db import Conversation, close_conversation, close_inactive, save_message, start_conversation
from orion.sessions import SessionStore, SessionStoreUnavailableError

logger = logging.getLogger(__name__)

MESSAGE_MAX = 1000
MEMORY_DOWN = {"type": "error", "message": "ORION cannot reach its memory just now. Please try again."}
TURN_FAILED = {"type": "error", "message": "ORION could not answer just now. Please try again."}
_locks: dict[str, asyncio.Lock] = {}


def close_quiet(db_factory, settings: Settings) -> list[str]:
    """Close chats with no message for the session lifetime. Returns closed conversation ids."""
    try:
        with db_factory() as db:
            minutes = current_settings(db).idle_minutes
            cutoff = datetime.now(UTC) - timedelta(minutes=minutes)
            closed = close_inactive(db, settings.BUSINESS_ID, cutoff)
            db.commit()
            return [str(cid) for cid in closed]
    except SQLAlchemyError as e:
        logger.error("Could not close quiet chats: %s", type(e).__name__)
        return []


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


def _finish(db_factory, session_id: str, outcome: str) -> list[dict]:
    """Close the chat and return cancelled handoff case payloads for operator push."""
    from orion.cases import OPEN, case_payload
    from orion.db import EscalationCase, StaffUser

    with db_factory() as db:
        conversation = db.get(Conversation, uuid.UUID(session_id))
        if conversation is None or conversation.status != "open":
            return []
        open_cases = (
            db.query(EscalationCase)
            .filter(EscalationCase.conversation_id == conversation.id, EscalationCase.status.in_(OPEN))
            .all()
        )
        close_conversation(conversation, outcome)
        views = []
        for case in open_cases:
            owner = db.get(StaffUser, case.owner_id) if case.owner_id else None
            views.append(case_payload(case, owner))
        db.commit()
        return views


async def serve_chat(
    websocket: WebSocket,
    conversation_id: str | None,
    pipeline,
    sessions: SessionStore,
    db_factory,
    settings: Settings,
    hub=None,
) -> None:
    if not _allowed(websocket.headers.get("origin"), settings):
        raise WebSocketException(code=1008, reason="This website is not allowed to connect.")
    await websocket.accept()
    session_id = None
    try:
        session_id = await _open_session(websocket, conversation_id, sessions)
    except SessionStoreUnavailableError:
        await websocket.send_json(MEMORY_DOWN)
        await websocket.close()
        return
    except WebSocketDisconnect:
        return
    if session_id is None:
        return
    if hub is not None:
        hub.attach_customer(session_id, websocket)
        await _announce(websocket, db_factory, session_id)

    try:
        while True:
            incoming = await websocket.receive_json()
            try:
                async with _locks.setdefault(session_id, asyncio.Lock()):
                    ending = isinstance(incoming, dict) and incoming.get("type") == "end"
                    if not ending and await sessions.load(session_id) is None:
                        if hub is not None:
                            hub.detach_customer(session_id, websocket)
                        session_id = await _open_session(websocket, None, sessions)
                        if hub is not None and session_id:
                            hub.attach_customer(session_id, websocket)
                            await _announce(websocket, db_factory, session_id)
                    await _handle(websocket, incoming, session_id, pipeline, sessions, db_factory, settings, hub)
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
    finally:
        if hub is not None and session_id:
            hub.detach_customer(session_id, websocket)


def _resume_notice(db_factory, session_id) -> dict | None:
    with db_factory() as db:
        return resume_notice(db, session_id)


async def _announce(websocket, db_factory, session_id) -> None:
    notice = await asyncio.to_thread(_resume_notice, db_factory, session_id)
    if notice:
        await websocket.send_json(notice)


async def _open_session(websocket, conversation_id, sessions: SessionStore) -> str | None:
    loaded = await sessions.load(conversation_id) if conversation_id else None
    session_id = conversation_id if loaded is not None else await sessions.create()
    await websocket.send_json({"type": "session", "conversation_id": session_id})
    return session_id


def _limits(db_factory):
    with db_factory() as db:
        row = current_settings(db)
        values = (row.unresolved_limit, row.idle_minutes)
        db.commit()
        return values


def _open_case(db_factory, settings, session_id, text, trigger) -> int:
    with db_factory() as db:
        conversation = db.get(Conversation, uuid.UUID(session_id))
        summary = conversation.summary if conversation is not None else None
        case = open_case(db, session_id, trigger, summary)
        db.commit()
        return case.id


def _case_phase(db_factory, session_id) -> str | None:
    with db_factory() as db:
        case = active_case(db, session_id)
        return case.phase if case else None


def _save_callback(db_factory, session_id, phone, preferred) -> bool:
    with db_factory() as db:
        row = save_callback(db, session_id, phone, preferred)
        if row is None:
            return False
        db.commit()
        return True


def _continue_ai(db_factory, session_id) -> None:
    with db_factory() as db:
        mark_continued(db, session_id)
        db.commit()


async def _notify_operators(hub, payload: dict) -> None:
    if hub is None:
        return
    await hub.push_operators(payload)


async def _handle(websocket, incoming, session_id, pipeline, sessions, db_factory, settings, hub=None) -> None:
    kind = incoming.get("type") if isinstance(incoming, dict) else None
    if kind == "end":
        await sessions.end(session_id)
        case_views = await asyncio.to_thread(_finish, db_factory, session_id, "customer_ended")
        await websocket.send_json({"type": "closed"})
        for view in case_views:
            await _notify_operators(hub, {"type": "case_update", "case": view})
        await _notify_operators(hub, {"type": "session_closed", "conversation_id": session_id})
        _locks.pop(session_id, None)
        return
    if kind == "human_request":
        await _escalate(
            websocket, session_id, "I want to talk to a person", "explicit_request", sessions, db_factory, settings, hub=hub
        )
        return
    if kind == "resume_ai":
        await sessions.set_escalated(session_id, False)
        await asyncio.to_thread(_continue_ai, db_factory, session_id)
        await websocket.send_json({"type": "resumed"})
        return
    if kind == "callback":
        if not incoming.get("consent"):
            await websocket.send_json({"type": "error", "message": "A callback number is saved only with your consent."})
            return
        phone = "".join(ch for ch in str(incoming.get("phone") or "") if ch.isdigit())
        if len(phone) < 7 or len(phone) > 15:
            await websocket.send_json({"type": "error", "message": "Enter a phone number so the business can call you back."})
            return
        saved = await asyncio.to_thread(
            _save_callback, db_factory, session_id, phone, str(incoming.get("preferred_time") or "")[:80] or None
        )
        if not saved:
            await websocket.send_json({"type": "error", "message": "There is no open case for this chat."})
            return
        await websocket.send_json({"type": "callback_saved"})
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
        phase = await asyncio.to_thread(_case_phase, db_factory, session_id)
        await asyncio.to_thread(_record, db_factory, settings, session_id, "customer", text)
        if phase == "operator" and hub is not None:
            await sessions.remember_line(session_id, "user", text)
            await hub.push_operators({"type": "customer_message", "conversation_id": session_id, "text": text})
            await hub.push_operators(
                {"type": "session_message", "conversation_id": session_id, "role": "customer", "text": text}
            )
            await websocket.send_json({"type": "received"})
            return
        await websocket.send_json({"type": "escalated", "trigger": "explicit_request"})
        return

    last = session.history[-1]["content"] if session.history else None
    unresolved_limit, idle = await asyncio.to_thread(_limits, db_factory)
    sessions.ttl_seconds = idle * 60

    async def show(so_far: str) -> None:
        # A customer who has gone must not stop the answer from being finished and saved.
        with suppress(Exception):
            await websocket.send_json({"type": "partial", "text": so_far})

    if hub is not None:
        hub.set_processing(session_id, True)
        await _notify_operators(hub, {"type": "session_upsert", "conversation_id": session_id})
    try:
        result = await pipeline.run(
            text, session_id, session.history, last, session.unresolved_count, unresolved_limit, on_text=show
        )
    finally:
        if hub is not None:
            hub.set_processing(session_id, False)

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
            hub=hub,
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
    await _notify_operators(
        hub,
        {"type": "session_message", "conversation_id": session_id, "role": "customer", "text": text},
    )
    await _notify_operators(
        hub,
        {
            "type": "session_message",
            "conversation_id": session_id,
            "role": "agent",
            "text": result.answer,
            "outcome": result.outcome,
            "intent": intent,
            "id": str(message_id),
        },
    )
    await _notify_operators(hub, {"type": "session_upsert", "conversation_id": session_id})


def _trace(result, settings: Settings) -> dict:
    return {
        "outcome": result.outcome,
        "topics": result.chapters,
        "sources": result.sources,
        "verification": result.verification,
        "timings": result.timings,
        "model": None if result.outcome in ("fixed", "escalate") else settings.FOUNDRY_GENERATION_DEPLOYMENT_NAME,
    }


async def _escalate(websocket, session_id, text, trigger, sessions, db_factory, settings, trace=None, hub=None) -> None:
    _, idle = await asyncio.to_thread(_limits, db_factory)
    sessions.ttl_seconds = idle * 60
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
    case_id = await asyncio.to_thread(_open_case, db_factory, settings, session_id, text, trigger)
    await sessions.add_turn(session_id, text, "Waiting for a person.", "escalate")
    await websocket.send_json({"type": "escalated", "trigger": trigger})
    if hub is not None:
        await hub.push_operators(
            {"type": "session_message", "conversation_id": session_id, "role": "customer", "text": text}
        )
        await hub.push_operators(
            {
                "type": "session_message",
                "conversation_id": session_id,
                "role": "agent",
                "text": "Waiting for a person.",
                "outcome": "escalate",
            }
        )
        await hub.push_operators(
            {"type": "new_case", "case": {"id": case_id, "conversation_id": session_id, "trigger": trigger}}
        )
        await hub.push_operators({"type": "session_upsert", "conversation_id": session_id})
