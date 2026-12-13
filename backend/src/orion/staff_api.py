"""Staff sign-in, conversation and escalation routes, and the operator socket."""

import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, Query, Request, Response, UploadFile, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from orion.auth import check_password, hash_password, issue_token, read_token
from orion.cases import (
    OPEN,
    accept_case,
    case_payload,
    current_settings,
    end_case,
    record_attempt,
    resolve_case,
    return_to_ai,
    save_settings,
)
from orion.db import Conversation, EscalationCase, KnowledgeDocument, Message, StaffUser, save_message
from orion import documents as knowledge_docs
from orion.pii import mask_pii

router = APIRouter()


class LoginBody(BaseModel):
    email: str
    password: str


class SettingsBody(BaseModel):
    unresolved_limit: int = Field(ge=2, le=5)
    wait_seconds: int = Field(ge=30, le=600)
    idle_minutes: int = Field(ge=10, le=60)
    negative_streak: int = Field(ge=2, le=5)


class ResolveBody(BaseModel):
    category: str = Field(min_length=1, max_length=64)
    note: str = Field(min_length=1, max_length=2000)


class AttemptBody(BaseModel):
    result: str


class StaffCreateBody(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=255)
    role: str
    password: str = Field(min_length=1, max_length=128)


class StaffUpdateBody(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    role: str | None = None
    active: bool | None = None


class StaffPasswordBody(BaseModel):
    password: str = Field(min_length=1, max_length=128)


STAFF_ROLES = {"operator", "administrator"}


def seed_staff(db: Session, settings) -> None:
    specs = (
        (settings.STAFF_OPERATOR_EMAIL, settings.STAFF_OPERATOR_PASSWORD, "operator", "Operator"),
        (settings.STAFF_ADMIN_EMAIL, settings.STAFF_ADMIN_PASSWORD, "administrator", "Administrator"),
    )
    for email, password, role, name in specs:
        email = (email or "").strip().lower()
        if not email or not password:
            continue
        row = db.query(StaffUser).filter_by(email=email).one_or_none()
        digest = hash_password(password, email)
        if row is None:
            db.add(StaffUser(email=email, password_hash=digest, role=role, name=name))
        else:
            row.password_hash = digest
            row.role = role
            row.active = True
    db.commit()


def _staff(request: Request, admin: bool = False) -> tuple[StaffUser, Session]:
    db = request.app.state.db_factory()
    header = request.headers.get("authorization") or ""
    secret = request.app.state.settings.STAFF_TOKEN_SECRET
    parsed = read_token(header[7:].strip(), secret) if header.lower().startswith("bearer ") else None
    staff = db.get(StaffUser, parsed[0]) if parsed else None
    if staff is None or not staff.active or staff.role != parsed[1]:
        db.close()
        raise HTTPException(status_code=401, detail="Sign in again.")
    if admin and staff.role != "administrator":
        db.close()
        raise HTTPException(status_code=403, detail="You cannot open this.")
    return staff, db


def _view(db: Session, case: EscalationCase) -> dict:
    owner = db.get(StaffUser, case.owner_id) if case.owner_id else None
    return case_payload(case, owner)


@router.post("/api/staff/login")
def login(body: LoginBody, request: Request) -> dict:
    db = request.app.state.db_factory()
    try:
        email = body.email.strip().lower()
        staff = db.query(StaffUser).filter_by(email=email, active=True).one_or_none()
        if staff is None or not check_password(body.password, staff):
            raise HTTPException(status_code=401, detail="Those details were not recognised.")
        token = issue_token(staff, request.app.state.settings.STAFF_TOKEN_SECRET)
        return {"token": token, "role": staff.role, "email": staff.email, "name": staff.name}
    finally:
        db.close()


def _staff_view(row: StaffUser) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "email": row.email,
        "role": row.role,
        "active": bool(row.active),
    }


def _active_admin_count(db: Session) -> int:
    return (
        db.query(StaffUser)
        .filter(StaffUser.role == "administrator", StaffUser.active.is_(True))
        .count()
    )


def _require_password(password: str) -> str:
    value = password.strip()
    if len(value) < 8:
        raise HTTPException(status_code=400, detail="Use at least 8 characters for the password.")
    return value


def _require_role(role: str) -> str:
    value = (role or "").strip().lower()
    if value not in STAFF_ROLES:
        raise HTTPException(status_code=400, detail="Choose operator or administrator.")
    return value


@router.get("/api/staff")
def list_staff(request: Request) -> dict:
    _admin, db = _staff(request, admin=True)
    try:
        rows = db.query(StaffUser).order_by(StaffUser.role.asc(), StaffUser.name.asc()).all()
        return {"items": [_staff_view(row) for row in rows]}
    finally:
        db.close()


@router.post("/api/staff", status_code=201)
def create_staff(body: StaffCreateBody, request: Request) -> dict:
    _admin, db = _staff(request, admin=True)
    try:
        email = body.email.strip().lower()
        name = body.name.strip()
        role = _require_role(body.role)
        password = _require_password(body.password)
        if not name or "@" not in email:
            raise HTTPException(status_code=400, detail="Enter a name and a valid email.")
        if db.query(StaffUser).filter_by(email=email).one_or_none() is not None:
            raise HTTPException(status_code=409, detail="That email already has an account.")
        row = StaffUser(
            email=email,
            password_hash=hash_password(password, email),
            role=role,
            name=name,
            active=True,
        )
        db.add(row)
        db.commit()
        db.refresh(row)
        return _staff_view(row)
    finally:
        db.close()


@router.patch("/api/staff/{staff_id}")
def update_staff(staff_id: int, body: StaffUpdateBody, request: Request) -> dict:
    actor, db = _staff(request, admin=True)
    try:
        row = db.get(StaffUser, staff_id)
        if row is None:
            raise HTTPException(status_code=404, detail="That staff account was not found.")

        if body.name is not None:
            name = body.name.strip()
            if not name:
                raise HTTPException(status_code=400, detail="Enter a name.")
            row.name = name

        if body.role is not None:
            role = _require_role(body.role)
            if row.id == actor.id and role != "administrator":
                raise HTTPException(status_code=409, detail="You cannot remove your own administrator role.")
            if (
                row.role == "administrator"
                and row.active
                and role != "administrator"
                and _active_admin_count(db) <= 1
            ):
                raise HTTPException(status_code=409, detail="Keep at least one active administrator.")
            row.role = role

        if body.active is not None:
            if row.id == actor.id and body.active is False:
                raise HTTPException(status_code=409, detail="You cannot disable your own account.")
            if (
                row.role == "administrator"
                and row.active
                and body.active is False
                and _active_admin_count(db) <= 1
            ):
                raise HTTPException(status_code=409, detail="Keep at least one active administrator.")
            row.active = body.active

        db.commit()
        db.refresh(row)
        return _staff_view(row)
    finally:
        db.close()


@router.post("/api/staff/{staff_id}/reset-password")
def reset_staff_password(staff_id: int, body: StaffPasswordBody, request: Request) -> dict:
    _admin, db = _staff(request, admin=True)
    try:
        row = db.get(StaffUser, staff_id)
        if row is None:
            raise HTTPException(status_code=404, detail="That staff account was not found.")
        password = _require_password(body.password)
        row.password_hash = hash_password(password, row.email)
        db.commit()
        return {"ok": True, "id": row.id}
    finally:
        db.close()


@router.get("/api/settings")
def read_settings(request: Request) -> dict:
    _staff_user, db = _staff(request, admin=True)
    try:
        row = current_settings(db)
        db.commit()
        return {
            "unresolved_limit": row.unresolved_limit,
            "wait_seconds": row.wait_seconds,
            "idle_minutes": row.idle_minutes,
            "negative_streak": row.negative_streak,
            "negative_streak_used": False,
        }
    finally:
        db.close()


@router.post("/api/settings")
def write_settings(body: SettingsBody, request: Request) -> dict:
    _staff_user, db = _staff(request, admin=True)
    try:
        row = save_settings(db, body.unresolved_limit, body.wait_seconds, body.idle_minutes, body.negative_streak)
        db.commit()
        return {
            "unresolved_limit": row.unresolved_limit,
            "wait_seconds": row.wait_seconds,
            "idle_minutes": row.idle_minutes,
            "negative_streak": row.negative_streak,
            "negative_streak_used": False,
        }
    finally:
        db.close()


@router.get("/api/conversations")
def list_conversations(
    request: Request,
    date_from: str | None = Query(None, alias="from"),
    date_to: str | None = Query(None, alias="to"),
) -> dict:
    _staff_user, db = _staff(request)
    try:
        query = db.query(Conversation).filter(Conversation.business_id == request.app.state.settings.BUSINESS_ID)
        if date_from:
            query = query.filter(Conversation.started_at >= _parse_day(date_from))
        if date_to:
            query = query.filter(Conversation.started_at < _parse_day(date_to) + timedelta(days=1))
        rows = query.order_by(Conversation.started_at.desc()).limit(200).all()
        return {"items": [_conversation(row) for row in rows]}
    finally:
        db.close()


@router.get("/api/conversations/{conversation_id}")
def read_conversation(conversation_id: str, request: Request) -> dict:
    _staff_user, db = _staff(request)
    try:
        row = db.get(Conversation, uuid.UUID(conversation_id))
        if row is None or row.business_id != request.app.state.settings.BUSINESS_ID:
            raise HTTPException(status_code=404, detail="That conversation was not found.")
        messages = db.query(Message).filter_by(conversation_id=row.id).order_by(Message.id).all()
        case = (
            db.query(EscalationCase)
            .filter_by(conversation_id=row.id)
            .order_by(EscalationCase.id.desc())
            .first()
        )
        return {
            "conversation": _conversation(row),
            "messages": [_message(item) for item in messages],
            "case": _view(db, case) if case else None,
        }
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="That conversation was not found.") from exc
    finally:
        db.close()


@router.get("/api/escalations")
def list_escalations(request: Request, status: str | None = None) -> dict:
    _staff_user, db = _staff(request)
    try:
        business = request.app.state.settings.BUSINESS_ID
        query = db.query(EscalationCase).join(Conversation).filter(Conversation.business_id == business)
        if status:
            query = query.filter(EscalationCase.status == status)
        rows = query.order_by(EscalationCase.created_at.desc()).limit(200).all()
        return {"items": [_view(db, row) for row in rows]}
    finally:
        db.close()


@router.post("/api/escalations/{case_id}/accept")
async def accept(case_id: int, request: Request) -> dict:
    staff, db = _staff(request)
    try:
        outcome = accept_case(db, case_id, staff.id)
        if outcome == "missing":
            raise HTTPException(status_code=404, detail="That case was not found.")
        if outcome == "taken":
            raise HTTPException(status_code=409, detail="Another operator already took this case.")
        db.commit()
        case = db.get(EscalationCase, case_id)
        await request.app.state.hub.push_customer(
            str(case.conversation_id), {"type": "operator_joined", "name": staff.name}
        )
        await request.app.state.hub.push_operators({"type": "case_update", "case": _view(db, case)})
        return _view(db, case)
    finally:
        db.close()


@router.post("/api/escalations/{case_id}/resolve")
async def resolve(case_id: int, body: ResolveBody, request: Request) -> dict:
    staff, db = _staff(request)
    try:
        case = resolve_case(db, case_id, staff.id, body.category.strip(), body.note.strip())
        if case is None:
            raise HTTPException(status_code=409, detail="You cannot resolve this case.")
        db.commit()
        view = _view(db, case)
        await request.app.state.hub.push_operators({"type": "case_update", "case": view})
        return view
    finally:
        db.close()


@router.post("/api/escalations/{case_id}/attempts")
def attempt(case_id: int, body: AttemptBody, request: Request) -> dict:
    staff, db = _staff(request)
    try:
        outcome = record_attempt(db, case_id, staff.id, body.result)
        if outcome == "denied":
            raise HTTPException(status_code=409, detail="That callback attempt was not recorded.")
        if outcome == "full":
            raise HTTPException(status_code=409, detail="This callback already has three attempts.")
        db.commit()
        return _view(db, db.get(EscalationCase, case_id))
    finally:
        db.close()


@router.get("/api/sessions/active")
def list_active_sessions(request: Request) -> dict:
    staff, db = _staff(request)
    try:
        business = request.app.state.settings.BUSINESS_ID
        idle = current_settings(db).idle_minutes
        db.commit()
        cutoff = datetime.now(UTC) - timedelta(minutes=idle)
        rows = (
            db.query(Conversation)
            .filter(
                Conversation.business_id == business,
                Conversation.status == "open",
                Conversation.last_active_at >= cutoff,
            )
            .order_by(Conversation.last_active_at.desc())
            .limit(200)
            .all()
        )
        hub = getattr(request.app.state, "hub", None)
        ids = [row.id for row in rows]
        messages = (
            db.query(Message).filter(Message.conversation_id.in_(ids)).order_by(Message.id.desc()).all() if ids else []
        )
        cases = (
            db.query(EscalationCase)
            .filter(EscalationCase.conversation_id.in_(ids), EscalationCase.status.in_(OPEN))
            .order_by(EscalationCase.id.desc())
            .all()
            if ids
            else []
        )
        latest_by_convo: dict = {}
        agent_by_convo: dict = {}
        for message in messages:
            cid = message.conversation_id
            if cid not in latest_by_convo:
                latest_by_convo[cid] = message
            if cid not in agent_by_convo and message.role == "agent":
                agent_by_convo[cid] = message
        case_by_convo: dict = {}
        for case in cases:
            if case.conversation_id not in case_by_convo:
                case_by_convo[case.conversation_id] = case
        return {
            "items": [
                _active_session(
                    row,
                    staff,
                    hub,
                    latest=latest_by_convo.get(row.id),
                    latest_agent=agent_by_convo.get(row.id),
                    case=case_by_convo.get(row.id),
                )
                for row in rows
            ],
        }
    finally:
        db.close()


@router.get("/api/metrics")
def metrics(
    request: Request,
    date_from: str | None = Query(None, alias="from"),
    date_to: str | None = Query(None, alias="to"),
) -> dict:
    _staff_user, db = _staff(request)
    try:
        start = _parse_day(date_from) if date_from else datetime.now(UTC) - timedelta(days=7)
        end = _parse_day(date_to) + timedelta(days=1) if date_to else datetime.now(UTC) + timedelta(days=1)
        business = request.app.state.settings.BUSINESS_ID
        conversations = (
            db.query(Conversation)
            .filter(Conversation.business_id == business, Conversation.started_at >= start, Conversation.started_at < end)
            .all()
        )
        ids = [row.id for row in conversations]
        cases = db.query(EscalationCase).filter(EscalationCase.conversation_id.in_(ids)).all() if ids else []
        messages = db.query(Message).filter(Message.conversation_id.in_(ids)).all() if ids else []
        idle = current_settings(db).idle_minutes
        cutoff = datetime.now(UTC) - timedelta(minutes=idle)
        open_sessions = (
            db.query(Conversation)
            .filter(Conversation.business_id == business, Conversation.status == "open", Conversation.last_active_at >= cutoff)
            .count()
        )
        return {
            "conversations": len(conversations),
            "open_sessions": open_sessions,
            "escalations": len(cases),
            "recent": [_view(db, row) for row in sorted(cases, key=lambda item: item.created_at or start, reverse=True)[:8]],
            "daily": _daily(conversations, cases, messages),
            "outcomes": _counts(messages, lambda item: item.outcome or "unknown"),
            "intents": _counts(messages, _intent),
            "latency": _latency(messages),
            "sentiment_measured": False,
        }
    finally:
        db.close()


@router.get("/api/knowledge/search")
async def search_knowledge(request: Request, q: str = "") -> dict:
    _staff(request)[1].close()
    query = q.strip()
    if len(query) < 2:
        return {"items": []}
    passages = await request.app.state.pipeline.retriever.search(query, limit=5)
    return {
        "items": [
            {"title": item.title or "", "heading": item.heading or "", "text": item.text[:500], "url": item.url}
            for item in passages
        ]
    }


@router.get("/api/documents")
def list_documents(request: Request) -> dict:
    _staff_user, db = _staff(request)
    settings = request.app.state.settings
    try:
        knowledge_docs.sync_disk_documents(db, settings)
        db.commit()
        items = (
            db.query(KnowledgeDocument)
            .filter_by(business_id=settings.BUSINESS_ID)
            .order_by(KnowledgeDocument.uploaded_at.desc())
            .all()
        )
        return {
            "items": [knowledge_docs.serialize_document(row) for row in items],
            "topics": knowledge_docs.available_topics(settings),
        }
    finally:
        db.close()


def _load_later(tasks: BackgroundTasks, request: Request, row) -> None:
    pipeline = request.app.state.pipeline
    tasks.add_task(
        knowledge_docs.load_document,
        request.app.state.db_factory,
        request.app.state.settings,
        pipeline.retriever.client,
        pipeline.retriever.embedder,
        getattr(pipeline, "redis", None),
        row.id,
    )


@router.post("/api/documents", status_code=202)
async def upload_document(
    request: Request,
    topic: str = Form(...),
    file: UploadFile = File(...),
) -> dict:
    staff, db = _staff(request, admin=True)
    settings = request.app.state.settings
    pipeline = request.app.state.pipeline
    try:
        data = await file.read()
        row, drop_search = knowledge_docs.save_upload(
            db, settings, staff, topic.strip(), file.filename or "document.md", data
        )
        if drop_search:
            await knowledge_docs.remove_from_qdrant(
                pipeline.retriever.client, row.topic, str(row.id), settings.BUSINESS_ID
            )
            await knowledge_docs.forget_answers(getattr(pipeline, "redis", None))
        db.commit()
        db.refresh(row)
        return knowledge_docs.serialize_document(row)
    except FileExistsError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    finally:
        db.close()


@router.get("/api/documents/{document_id}/chunks")
async def document_chunks(document_id: str, request: Request) -> dict:
    _staff_user, db = _staff(request)
    settings = request.app.state.settings
    try:
        row = knowledge_docs.get_document(db, settings, document_id)
        if row is None:
            raise HTTPException(status_code=404, detail="That document was not found.")
        items = await knowledge_docs.chunks_for(
            request.app.state.pipeline.retriever.client,
            row.topic,
            str(row.id),
        )
        return {"version": row.version, "items": items}
    finally:
        db.close()


@router.post("/api/documents/{document_id}/inject", status_code=202)
async def inject_document(document_id: str, request: Request, tasks: BackgroundTasks) -> dict:
    _staff_user, db = _staff(request, admin=True)
    settings = request.app.state.settings
    try:
        row = knowledge_docs.get_document(db, settings, document_id)
        if row is None or row.status == "Deleted":
            raise HTTPException(status_code=404, detail="That document was not found.")
        row = knowledge_docs.queue_inject(db, settings, row)
        db.commit()
        db.refresh(row)
        _load_later(tasks, request, row)
        return knowledge_docs.serialize_document(row)
    except FileNotFoundError as exc:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    finally:
        db.close()


@router.post("/api/documents/{document_id}/retry", status_code=202)
async def retry_document(document_id: str, request: Request, tasks: BackgroundTasks) -> dict:
    """Alias for inject — older clients used Retry after a failed load."""
    return await inject_document(document_id, request, tasks)


@router.post("/api/documents/{document_id}/pause")
async def pause_document(document_id: str, request: Request) -> dict:
    _staff_user, db = _staff(request, admin=True)
    settings = request.app.state.settings
    pipeline = request.app.state.pipeline
    try:
        row = knowledge_docs.get_document(db, settings, document_id)
        if row is None or row.status == "Deleted":
            raise HTTPException(status_code=404, detail="That document was not found.")
        row = await knowledge_docs.pause_document(
            db, settings, pipeline.retriever.client, getattr(pipeline, "redis", None), row
        )
        db.commit()
        db.refresh(row)
        return knowledge_docs.serialize_document(row)
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    finally:
        db.close()


@router.post("/api/documents/{document_id}/rollback", status_code=202)
async def rollback_document(document_id: str, request: Request, version: int = Form(...)) -> dict:
    _staff_user, db = _staff(request, admin=True)
    settings = request.app.state.settings
    pipeline = request.app.state.pipeline
    try:
        row = knowledge_docs.get_document(db, settings, document_id)
        if row is None or row.status == "Deleted":
            raise HTTPException(status_code=404, detail="That document was not found.")
        row, drop_search = knowledge_docs.queue_rollback(db, settings, row, version)
        if drop_search:
            await knowledge_docs.remove_from_qdrant(
                pipeline.retriever.client, row.topic, str(row.id), settings.BUSINESS_ID
            )
            await knowledge_docs.forget_answers(getattr(pipeline, "redis", None))
        db.commit()
        db.refresh(row)
        return knowledge_docs.serialize_document(row)
    except FileExistsError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except (ValueError, FileNotFoundError) as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    finally:
        db.close()


@router.delete("/api/documents/{document_id}")
async def delete_document(document_id: str, request: Request) -> Response:
    _staff_user, db = _staff(request, admin=True)
    settings = request.app.state.settings
    pipeline = request.app.state.pipeline
    try:
        row = knowledge_docs.get_document(db, settings, document_id)
        if row is None:
            raise HTTPException(status_code=404, detail="That document was not found.")
        await knowledge_docs.delete_document(
            db, settings, pipeline.retriever.client, getattr(pipeline, "redis", None), row
        )
        db.commit()
        return Response(status_code=204)
    finally:
        db.close()


@router.websocket("/ws/operator")
async def operator_socket(websocket: WebSocket, token: str = "") -> None:
    settings = websocket.app.state.settings
    parsed = read_token(token, settings.STAFF_TOKEN_SECRET)
    db = websocket.app.state.db_factory()
    staff = db.get(StaffUser, parsed[0]) if parsed else None
    if staff is None or not staff.active or staff.role != parsed[1]:
        db.close()
        await websocket.close(code=1008)
        return
    await websocket.accept()
    hub = websocket.app.state.hub
    hub.operators.add(websocket)
    try:
        while True:
            incoming = await websocket.receive_json()
            await _operator_event(websocket, incoming, staff.id, staff.name)
    except WebSocketDisconnect:
        return
    finally:
        hub.operators.discard(websocket)
        db.close()


async def _operator_event(websocket: WebSocket, incoming: dict, staff_id: int, staff_name: str) -> None:
    kind = incoming.get("type") if isinstance(incoming, dict) else None
    db = websocket.app.state.db_factory()
    hub = websocket.app.state.hub
    sessions = websocket.app.state.sessions
    try:
        case_id = int(incoming.get("case_id") or 0)
        case = db.get(EscalationCase, case_id)
        if case is None or case.owner_id != staff_id:
            await websocket.send_json({"type": "error", "message": "You do not own this case."})
            return
        if kind == "reply":
            text = str(incoming.get("text") or "").strip()
            if not text or len(text) > 1000:
                await websocket.send_json({"type": "error", "message": "Write a reply under 1,000 characters."})
                return
            conversation = db.get(Conversation, case.conversation_id)
            save_message(db, conversation, "operator", text)
            if case.status == "accepted":
                case.status = "in_progress"
            db.commit()
            await sessions.remember_line(str(case.conversation_id), "assistant", text)
            await hub.push_customer(str(case.conversation_id), {"type": "operator_message", "text": text, "name": staff_name})
            await websocket.send_json({"type": "ok", "action": "reply", "text": text})
            return
        if kind == "return_to_ai":
            returned = return_to_ai(db, case.id, staff_id)
            if returned is None:
                await websocket.send_json({"type": "error", "message": "This case is not with you."})
                return
            db.commit()
            conversation_id = str(case.conversation_id)
            await sessions.set_escalated(conversation_id, False)
            await hub.push_customer(conversation_id, {"type": "operator_left"})
            await hub.push_operators({"type": "case_update", "case": _view(db, returned)})
            await hub.push_operators({"type": "session_upsert", "conversation_id": conversation_id})
            await websocket.send_json({"type": "ok", "action": "return_to_ai"})
            return
        if kind == "end":
            ended = end_case(db, case.id, staff_id)
            if ended is None:
                await websocket.send_json({"type": "error", "message": "This case is not with you."})
                return
            conversation = db.get(Conversation, case.conversation_id)
            if conversation is not None and conversation.status == "open":
                from orion.db import close_conversation

                close_conversation(conversation, "operator_ended")
            db.commit()
            conversation_id = str(case.conversation_id)
            await sessions.end(conversation_id)
            await hub.push_customer(conversation_id, {"type": "operator_left"})
            await hub.push_customer(conversation_id, {"type": "closed"})
            await hub.push_operators({"type": "case_update", "case": _view(db, ended)})
            await hub.push_operators({"type": "session_closed", "conversation_id": conversation_id})
            await websocket.send_json({"type": "ok", "action": "end"})
            return
        await websocket.send_json({"type": "error", "message": "ORION did not understand that message."})
    finally:
        db.close()


def _parse_day(value: str) -> datetime:
    return datetime.fromisoformat(value).replace(tzinfo=UTC)


def _conversation(row: Conversation) -> dict:
    return {
        "id": str(row.id),
        "channel": row.channel,
        "status": row.status,
        "outcome": row.outcome,
        "summary": row.summary or "",
        "started_at": row.started_at.isoformat() if row.started_at else "",
        "last_active_at": row.last_active_at.isoformat() if row.last_active_at else "",
    }


def _session_phase(case: EscalationCase | None) -> str:
    if case is None or case.phase == "ai":
        return "ai"
    if case.phase == "operator":
        return "operator"
    return "queued"


def _active_session(
    row: Conversation,
    staff: StaffUser,
    hub,
    *,
    latest: Message | None,
    latest_agent: Message | None,
    case: EscalationCase | None,
) -> dict:
    now = datetime.now(UTC)
    started = row.started_at or now
    if started.tzinfo is None:
        started = started.replace(tzinfo=UTC)
    duration = max(0, int((now - started).total_seconds()))
    preview = (latest.text if latest else "")[:240]
    owns_case = case is not None and case.owner_id == staff.id
    if staff.role != "administrator" and not owns_case:
        preview = mask_pii(preview)
    cid = str(row.id)
    processing = bool(hub and hub.is_processing(cid))
    return {
        "id": cid,
        "channel": row.channel,
        "status": row.status,
        "started_at": row.started_at.isoformat() if row.started_at else "",
        "last_active_at": row.last_active_at.isoformat() if row.last_active_at else "",
        "duration_seconds": duration,
        "intent": _intent(latest_agent) if latest_agent else "",
        "sentiment": None,
        "agent_state": "processing" if processing else "idle",
        "phase": _session_phase(case),
        "case_id": case.id if case else None,
        "preview": preview,
    }


def _message(row: Message) -> dict:
    topics = row.topics if isinstance(row.topics, dict) else {}
    return {
        "id": row.id,
        "role": row.role,
        "text": row.text,
        "outcome": row.outcome,
        "topics": topics,
        "sources": row.sources or [],
        "verification": row.verification or {},
        "created_at": row.created_at.isoformat() if row.created_at else "",
    }


def _intent(message: Message) -> str:
    if isinstance(message.topics, dict) and message.topics:
        return next(iter(message.topics))
    return ""


def _counts(messages: list[Message], key) -> list[dict]:
    totals: dict[str, int] = {}
    for message in messages:
        name = key(message)
        if not name:
            continue
        totals[name] = totals.get(name, 0) + 1
    return [{"key": name, "count": count} for name, count in sorted(totals.items(), key=lambda item: -item[1])]


def _daily(
    conversations: list[Conversation],
    cases: list[EscalationCase],
    messages: list[Message],
) -> list[dict]:
    conversations_by_day: dict[str, int] = {}
    for row in conversations:
        if row.started_at is None:
            continue
        day = row.started_at.date().isoformat()
        conversations_by_day[day] = conversations_by_day.get(day, 0) + 1

    escalations_by_day: dict[str, int] = {}
    for case in cases:
        if case.created_at is None:
            continue
        day = case.created_at.date().isoformat()
        escalations_by_day[day] = escalations_by_day.get(day, 0) + 1

    verified_by_day: dict[str, int] = {}
    for message in messages:
        if message.role not in {"assistant", "agent"} or (message.outcome or "") not in {"verified", "fixed"}:
            continue
        stamp = message.created_at
        if stamp is None:
            continue
        day = stamp.date().isoformat()
        verified_by_day[day] = verified_by_day.get(day, 0) + 1

    days = sorted(set(conversations_by_day) | set(escalations_by_day) | set(verified_by_day))
    return [
        {
            "day": day,
            "count": conversations_by_day.get(day, 0),
            "conversations": conversations_by_day.get(day, 0),
            "verified": verified_by_day.get(day, 0),
            "escalations": escalations_by_day.get(day, 0),
        }
        for day in days
    ]


def _latency(messages: list[Message]) -> dict:
    totals = [item.timings.get("TotalTime") for item in messages if isinstance(item.timings, dict) and item.timings.get("TotalTime")]
    values = sorted(float(item) * 1000 for item in totals)
    stages: dict[str, list[float]] = {}
    for message in messages:
        if not isinstance(message.timings, dict):
            continue
        for name, seconds in message.timings.items():
            if name == "TotalTime" or not isinstance(seconds, (int, float)):
                continue
            stages.setdefault(name, []).append(float(seconds) * 1000)
    return {
        "n": len(values),
        "p50": _percentile(values, 0.5),
        "p90": _percentile(values, 0.9),
        "p95": _percentile(values, 0.95),
        "stages": [{"key": name, "ms": round(sum(items) / len(items))} for name, items in stages.items() if items],
    }


def _percentile(values: list[float], fraction: float) -> int | None:
    if not values:
        return None
    index = min(len(values) - 1, max(0, round(fraction * (len(values) - 1))))
    return round(values[index])
