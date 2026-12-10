"""ORION settings, read from backend/.env (see .env.example for every name)."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Found from this file, so ORION works from any working directory.
BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    # Application
    APP_NAME: str = "ORION"
    BUSINESS_ID: str = "orion"
    BUSINESS_NAME: str = "ORION"
    BUSINESS_PHONE: str = "042 111 000 777"
    ALLOWED_ORIGINS: str = "http://localhost:5173"
    STAFF_OPERATOR_EMAIL: str = ""
    STAFF_OPERATOR_PASSWORD: str = ""
    STAFF_ADMIN_EMAIL: str = ""
    STAFF_ADMIN_PASSWORD: str = ""
    STAFF_TOKEN_SECRET: str = "change-me"
    PASSAGES_PER_TOPIC: int = 30  # as in the BAHL prototype (Orion-3)
    # "hybrid" adds search by exact words (BM25, rank fusion); "dense" is meaning only, as chosen in F007.
    SEARCH_MODE: Literal["dense", "hybrid"] = "dense"
    CHAT_HISTORY_TURNS: int = 6
    SESSION_TTL_SECONDS: int = 1800
    RETENTION_DAYS: int = Field(90, ge=7, le=365)  # BR-13: then transcripts are anonymised

    FOUNDRY_PRIMARY_ENDPOINT: str = ""
    FOUNDRY_PRIMARY_API_KEY: str = ""
    FOUNDRY_SECONDARY_BACKUP_ENDPOINT_1: str = ""
    FOUNDRY_SECONDARY_BACKUP_API_KEY_1: str = ""
    FOUNDRY_CLASSIFICATION_DEPLOYMENT_NAME: str = "DeepSeek-V4-Flash"
    FOUNDRY_CLASSIFICATION_API_VERSION: str = "2024-10-21"
    FOUNDRY_CLASSIFICATION_IS_REASONING: bool = False
    FOUNDRY_CLASSIFICATION_MAX_TOKENS: int = 512
    FOUNDRY_GENERATION_DEPLOYMENT_NAME: str = "gpt-5-nano"
    FOUNDRY_GENERATION_API_VERSION: str = "2024-10-21"
    FOUNDRY_GENERATION_IS_REASONING: bool = True
    FOUNDRY_GENERATION_REASONING_EFFORT: str = "low"
    FOUNDRY_GENERATION_MAX_TOKENS: int = 512

    # Logs
    LOG_LEVEL: str = "INFO"
    LOG_DIR: str = str(BACKEND_DIR / "logs")

    # Embeddings: by meaning on Azure, by words locally (fastembed)
    AZURE_OPENAI_EMBEDDINGS_MODEL: str = "text-embedding-3-large"
    AZURE_OPENAI_EMBEDDINGS_MODEL_API_VERSION: str = "2025-01-01-preview"
    EMBEDDING_SPARSE_MODEL: str = "Qdrant/bm25"

    # Knowledge base
    KB_DIR: str = str(BACKEND_DIR / "data/bahl_kb")
    MAX_UPLOAD_MB: int = 20
    QUERY_ENGINE_FILE: str = str(BACKEND_DIR / "data/bahl_query_engine.json")

    # Chunking
    CHUNK_TOKENS: int = 512
    CHUNK_OVERLAP_TOKENS: int = 20

    # PostgreSQL
    POSTGRES_HOST: str = "localhost"
    POSTGRES_PORT: int = 5440
    POSTGRES_DB: str = "orion"
    POSTGRES_USER: str = "orion"
    POSTGRES_PASSWORD: str = ""

    # Redis
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6390
    REDIS_DB: int = 0
    REDIS_PASSWORD: str = ""

    # Qdrant
    QDRANT_HOST: str = "localhost"
    QDRANT_PORT: int = 6340
    QDRANT_API_KEY: str = ""

    @field_validator("KB_DIR", "QUERY_ENGINE_FILE", "LOG_DIR", mode="after")
    @classmethod
    def _from_backend(cls, value: str) -> str:
        return str(BACKEND_DIR / value)

    @property
    def database_url(self) -> str:
        return (
            f"postgresql+psycopg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
            f"@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
