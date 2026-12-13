"""FastAPI application."""

import asyncio
from contextlib import asynccontextmanager

import redis.asyncio as redis
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from orion.cases import due_timeouts
from orion.chat import close_quiet, serve_chat
from orion.config import get_settings
from orion.db import get_engine
from orion.documents import fail_unfinished
from orion.live import LiveHub
from orion.llm import FoundryLLM
from orion.logs import setup_logging
from orion.pipeline import RAGPipeline
from orion.prompts import build_classification_prompt
from orion.retention import anonymize_expired, queue_grading
from orion.retrieval import Retriever
from orion.sessions import SessionStore
from orion.staff_api import router as staff_router
from orion.staff_api import seed_staff
from orion.summary import summarize_chats
from orion.topics import publish_topics

settings = get_settings()
setup_logging(settings=settings)


@asynccontextmanager
async def lifespan(app: FastAPI):
    client = redis.Redis(
        host=settings.REDIS_HOST,
        port=settings.REDIS_PORT,
        db=settings.REDIS_DB,
        password=settings.REDIS_PASSWORD or None,
        decode_responses=True,
    )
    publish_topics(settings)
    pipeline = RAGPipeline(
        FoundryLLM(settings),
        Retriever(settings=settings),
        build_classification_prompt,
        redis=client,
        settings=settings,
    )
    await pipeline.warm_up()
    app.state.pipeline = pipeline
    app.state.sessions = SessionStore(client, settings)
    app.state.db_factory = lambda: Session(get_engine())
    app.state.settings = settings
    app.state.hub = LiveHub()
    seed_db = app.state.db_factory()
    try:
        seed_staff(seed_db, settings)
        fail_unfinished(seed_db, settings)
        seed_db.commit()
    finally:
        seed_db.close()

    async def sweep():
        while True:
            try:
                await asyncio.sleep(60)
            except asyncio.CancelledError:
                return
            closed_ids = await asyncio.to_thread(close_quiet, app.state.db_factory, settings)
            for conversation_id in closed_ids:
                await app.state.hub.push_operators(
                    {"type": "session_closed", "conversation_id": conversation_id}
                )
            expired = await asyncio.to_thread(_expired_waits, app.state.db_factory)
            for conversation_id in expired:
                await app.state.hub.push_customer(conversation_id, {"type": "wait_expired"})
            await summarize_chats(pipeline.llm, app.state.db_factory, settings)
            await asyncio.to_thread(queue_grading, app.state.db_factory, settings)
            await asyncio.to_thread(anonymize_expired, app.state.db_factory, settings)

    task = asyncio.create_task(sweep())
    try:
        yield
    finally:
        task.cancel()
        await client.aclose()


def _expired_waits(db_factory) -> list[str]:
    db = db_factory()
    try:
        ids = due_timeouts(db)
        db.commit()
        return ids
    except Exception:
        db.rollback()
        return []
    finally:
        db.close()


app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)
app.include_router(staff_router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.ALLOWED_ORIGINS.split(",") if origin.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "app": settings.APP_NAME}


@app.websocket("/ws/chat")
async def ws_chat(websocket: WebSocket, conversation_id: str | None = None) -> None:
    await serve_chat(
        websocket,
        conversation_id,
        app.state.pipeline,
        app.state.sessions,
        app.state.db_factory,
        settings,
        app.state.hub,
    )
