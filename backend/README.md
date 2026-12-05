# ORION backend (chat)

FastAPI + PostgreSQL + Redis + Qdrant. Plan: `../ORION_Chat_Plan_Dec10.md`. API contract: `../docs/api-contract.md`.

## Run

```bash
cd backend
cp .env.example .env          # then fill in the empty values (Foundry key, passwords)
docker compose up -d          # postgres, redis, qdrant
uv sync
uv run uvicorn orion.api:app --reload
uv run pytest
```

## Modules (`src/orion/`)

| File | Status | Origin |
|---|---|---|
| `pii.py` | ported, tested | Orion-2 PII masking |
| `citations.py` | ported, tested | Orion-1 sources |
| `chunker.py` | ported, tested | Orion-3 CustomChunker |
| `timing.py` | ported | Orion-1 latency timeline |
| `escalation.py` | ported + generalised, tested | Orion-2 handover rules |
| `config.py`, `api.py` | new | |
| `db.py`, `ingest.py`, `llm.py`, `retrieval.py`, `verify.py`, `chat.py` | to build (see docstrings for plan day) | |

Never commit `.env`. It is git-ignored; `.env.example` lists every variable.
