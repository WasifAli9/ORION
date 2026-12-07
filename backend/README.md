# ORION backend (chat)

FastAPI + PostgreSQL + Redis + Qdrant. API contract: `../docs/api-contract.md`.

Team: Muhammad Hassam Raza and Wasif Ali. Supervisor: Mr. Muzaffar Iqbal.

## Run

```bash
cd backend
cp .env.example .env          # then fill in the empty values (Foundry key, passwords)
docker compose up -d          # postgres, redis, qdrant
uv sync
uv run alembic upgrade head   # create or update the database tables
uv run uvicorn orion.api:app --reload
uv run pytest
```

Where each module came from: `../history.md`.

Never commit `.env`. It is git-ignored; `.env.example` lists every variable.

There is one Python environment, `backend/.venv`, made by `uv sync`. Choose
`backend/.venv/bin/python` as the interpreter in your editor, and do not create another at the
repo root. Without uv, `pip install .` in `backend/` works too (through `setup.py`). Dependencies
are listed only in `pyproject.toml`.

## Scripts

Small tools for checking one part of ORION at a time. They came from our earlier prototypes and
now use ORION's own code. Run them from `backend/`, for example
`uv run python scripts/check_topics.py --stored`. The top of each file shows all its options.

| Script | What it tells you | AI calls |
|---|---|---|
| `check_chunks.py` | How many pieces a document is cut into | none |
| `check_topics.py` | Whether every topic has files, a description and stored chunks | none |
| `retrieve_only.py` | Which passages a question finds | none |
| `probe_handover.py` | Whether the right messages go to a human | up to 3, none with `--rules-only` |
| `smoke_test_foundry.py` | Whether the AI keys and models work. **Run this first when keys arrive.** | 2 or 3 |
| `probe_followups.py` | Whether "and the replacement fee?" keeps the earlier product | 5 |
| `probe_answers.py` | Whether a bad answer comes from the search or from the writing | `retrieve`: none, or 1 per question with `--classify`. `generate`: 1 or 2 per question |
| `chat_cli.py` | What happens on each turn of a chat, without the website | usually 2 per question |
| `generate_descriptions.py` | Drafts a description of each topic | 1 per topic, none with `--tree-only` |
| `generate_questions.py` | Drafts test questions in English, Urdu or Roman Urdu | 1 per topic |

```mermaid
flowchart TD
    A[ORION gave a bad answer] --> B{check_topics --stored:<br/>is the topic stored?}
    B -- no --> C[Store the documents]
    B -- yes --> D{retrieve_only:<br/>is the right passage found?}
    D -- no --> E[Fix the search or the chunks]
    D -- yes --> F[probe_answers generate:<br/>fix the instructions to the AI]
```
