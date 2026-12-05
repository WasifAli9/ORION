# ORION backend (chat)

FastAPI + PostgreSQL + Redis + Qdrant. API contract: `../docs/api-contract.md`.

## Run

```bash
cd backend
cp .env.example .env          # then fill in the empty values (Foundry key, passwords)
docker compose up -d          # postgres, redis, qdrant
uv sync
uv run uvicorn orion.api:app --reload
uv run pytest
```

Where each module came from: `../history.md`.

Never commit `.env`. It is git-ignored; `.env.example` lists every variable.
