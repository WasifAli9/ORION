"""FastAPI entry point: REST + WebSocket routes (plan section 7). Run: uv run uvicorn orion.api:app --reload"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from orion.config import get_settings

settings = get_settings()
app = FastAPI(title=settings.APP_NAME)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.ALLOWED_ORIGINS.split(",") if o.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "app": settings.APP_NAME}
