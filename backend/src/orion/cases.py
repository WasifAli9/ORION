"""Persistence for one escalation case per live handoff."""

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import case as sql_case
from sqlalchemy import update
from sqlalchemy.orm import Session

from orion.db import (
    CallbackAttempt,
    CallbackRequest,
    EscalationCase,
    SettingVersion,
    StaffUser,
)

OPEN = {"pending", "accepted", "in_progress", "callback_scheduled"}
CLOSED = {"resolved", "cancelled", "unreachable"}


def _now() -> datetime:
    return datetime.now(UTC)


def current_settings(db: Session) -> SettingVersion:
    row = db.query(SettingVersion).order_by(SettingVersion.id.desc()).first()
    if row is None:
        row = SettingVersion(created_at=_now())
        db.add(row)
        db.flush()
    return row


def save_settings(db: Session, unresolved_limit: int, wait_seconds: int, idle_minutes: int, negative_streak: int) -> SettingVersion:
    row = SettingVersion(
        unresolved_limit=unresolved_limit,
        wait_seconds=wait_seconds,
        idle_minutes=idle_minutes,
        negative_streak=negative_streak,
        created_at=_now(),
    )
    db.add(row)
    db.flush()
    return row


def priority_for(trigger: str) -> str:
    if trigger == "explicit_request":
        return "high"
    if trigger == "verification_failed":
        return "medium"
    return "normal"


def open_case(db: Session, conversation_id: str, trigger: str, summary: str | None = None) -> EscalationCase:
    """Return the open case for this conversation, reopening one that was handed back to the AI."""
    cid = uuid.UUID(conversation_id)
    existing = (
        db.query(EscalationCase)
        .filter(EscalationCase.conversation_id == cid, EscalationCase.status.in_(OPEN))
        .order_by(EscalationCase.id.desc())
        .first()
    )
    if existing and existing.phase != "ai":
        return existing
    settings = current_settings(db)
    if existing and existing.phase == "ai":
        existing.status = "pending"
        existing.phase = "waiting"
        existing.owner_id = None
        existing.trigger = trigger
        existing.priority = priority_for(trigger)
        existing.wait_deadline = _now() + timedelta(seconds=settings.wait_seconds)
        existing.wait_notified = False
        if summary:
            existing.summary = summary
        db.flush()
        return existing
    case = EscalationCase(
        conversation_id=cid,
        trigger=trigger,
        priority=priority_for(trigger),
        summary=summary,
        wait_deadline=_now() + timedelta(seconds=settings.wait_seconds),
        created_at=_now(),
    )
    db.add(case)
    db.flush()
    return case


def resume_notice(db: Session, conversation_id: str) -> dict | None:
    """What a customer should hear when their socket connects to an open case."""
    case = active_case(db, conversation_id)
    if case is None:
        return None
    if case.phase == "operator":
        owner = db.get(StaffUser, case.owner_id) if case.owner_id else None
        return {"type": "operator_joined", "name": owner.name if owner else "Operator"}
    if case.status == "pending" and case.wait_notified:
        return {"type": "wait_expired"}
    return None


def active_case(db: Session, conversation_id: str) -> EscalationCase | None:
    cid = uuid.UUID(conversation_id)
    return (
        db.query(EscalationCase)
        .filter(EscalationCase.conversation_id == cid, EscalationCase.status.in_(OPEN))
        .order_by(EscalationCase.id.desc())
        .first()
    )


def accept_case(db: Session, case_id: int, staff_id: int) -> str:
    """ok when this staff owns the case. taken when someone else already does. missing when there is no case."""
    now = _now()
    result = db.execute(
        update(EscalationCase)
        .where(
            EscalationCase.id == case_id,
            EscalationCase.owner_id.is_(None),
            EscalationCase.status.in_(("pending", "callback_scheduled")),
        )
        .values(
            status=sql_case((EscalationCase.status == "callback_scheduled", "callback_scheduled"), else_="accepted"),
            phase="operator",
            owner_id=staff_id,
            accepted_at=now,
        )
    )
    db.flush()
    if result.rowcount == 1:
        return "ok"
    case = db.get(EscalationCase, case_id)
    if case is None:
        return "missing"
    if case.owner_id == staff_id:
        return "ok"
    return "taken"


def resolve_case(db: Session, case_id: int, staff_id: int, category: str, note: str) -> EscalationCase | None:
    case = db.get(EscalationCase, case_id)
    if case is None or case.owner_id != staff_id or case.status in CLOSED:
        return None
    case.status = "resolved"
    case.phase = "ai"
    case.resolution_category = category
    case.resolution_note = note
    case.resolved_at = _now()
    db.flush()
    return case


def return_to_ai(db: Session, case_id: int, staff_id: int) -> EscalationCase | None:
    case = db.get(EscalationCase, case_id)
    if case is None or case.owner_id != staff_id or case.status not in {"accepted", "in_progress", "callback_scheduled"}:
        return None
    case.phase = "ai"
    db.flush()
    return case


def end_case(db: Session, case_id: int, staff_id: int) -> EscalationCase | None:
    case = db.get(EscalationCase, case_id)
    if case is None or case.owner_id != staff_id or case.status in CLOSED:
        return None
    case.status = "resolved"
    case.phase = "ai"
    case.resolution_category = case.resolution_category or "ended"
    case.resolved_at = _now()
    db.flush()
    return case


def save_callback(db: Session, conversation_id: str, phone: str, preferred_time: str | None) -> CallbackRequest | None:
    case = active_case(db, conversation_id)
    if case is None:
        return None
    row = CallbackRequest(case_id=case.id, phone=phone, preferred_time=preferred_time, created_at=_now())
    case.status = "callback_scheduled"
    db.add(row)
    db.flush()
    return row


def record_attempt(db: Session, case_id: int, staff_id: int, result: str) -> str:
    """ok, closed, full, or denied."""
    if result not in {"completed", "no_answer", "wrong_number"}:
        return "denied"
    case = db.get(EscalationCase, case_id)
    if case is None or case.owner_id != staff_id:
        return "denied"
    callback = db.query(CallbackRequest).filter_by(case_id=case.id).order_by(CallbackRequest.id.desc()).first()
    if callback is None:
        return "denied"
    existing = db.query(CallbackAttempt).filter_by(callback_id=callback.id).count()
    if existing >= 3:
        return "full"
    db.add(CallbackAttempt(callback_id=callback.id, result=result, created_at=_now()))
    db.flush()
    failed = db.query(CallbackAttempt).filter(CallbackAttempt.callback_id == callback.id, CallbackAttempt.result != "completed").count()
    if result == "completed":
        case.status = "resolved"
        case.phase = "ai"
        case.resolved_at = _now()
        case.resolution_category = "callback_completed"
        return "ok"
    if failed >= 3:
        case.status = "unreachable"
        case.phase = "ai"
        case.resolved_at = _now()
        case.resolution_category = "unreachable"
        return "closed"
    return "ok"


def mark_continued(db: Session, conversation_id: str) -> None:
    case = active_case(db, conversation_id)
    if case is None:
        return
    case.status = "cancelled"
    case.phase = "ai"
    case.resolution_category = "continued_with_ai"
    case.resolved_at = _now()
    db.flush()


def cancel_open_cases_for_conversation(
    db: Session, conversation_id: uuid.UUID | str, reason: str = "chat_ended"
) -> int:
    """Close staff handoff cases when the customer chat itself has ended."""
    cid = conversation_id if isinstance(conversation_id, uuid.UUID) else uuid.UUID(str(conversation_id))
    rows = (
        db.query(EscalationCase)
        .filter(EscalationCase.conversation_id == cid, EscalationCase.status.in_(OPEN))
        .all()
    )
    now = _now()
    for case in rows:
        case.status = "cancelled"
        case.phase = "ai"
        case.resolution_category = reason
        case.resolved_at = now
    if rows:
        db.flush()
    return len(rows)


def due_timeouts(db: Session) -> list[str]:
    now = _now()
    rows = (
        db.query(EscalationCase)
        .filter(
            EscalationCase.status == "pending",
            EscalationCase.wait_notified.is_(False),
            EscalationCase.wait_deadline.is_not(None),
            EscalationCase.wait_deadline <= now,
        )
        .all()
    )
    ids = []
    for row in rows:
        row.wait_notified = True
        ids.append(str(row.conversation_id))
    db.flush()
    return ids


def case_payload(case: EscalationCase, owner: StaffUser | None = None) -> dict:
    callback = case.callbacks[-1] if case.callbacks else None
    attempts = len(callback.attempts) if callback else 0
    return {
        "id": case.id,
        "conversation_id": str(case.conversation_id),
        "channel": case.channel,
        "trigger": case.trigger,
        "priority": case.priority,
        "status": case.status,
        "phase": case.phase,
        "summary": case.summary or "",
        "owner_email": owner.email if owner else None,
        "created_at": case.created_at.isoformat() if case.created_at else "",
        "attempts": attempts,
        "phone": callback.phone if callback else None,
        "preferred_time": callback.preferred_time if callback else None,
    }
