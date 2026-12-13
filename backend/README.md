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

Or run `./run.sh` from the repo folder: it starts the containers, the server and the website.

`schema.sql` creates the same tables as Alembic, for an empty database. Use one or the other.

The website chat connects to `/ws/chat`. `api.py` starts the parts it needs, and `chat.py` handles
each message. Only websites listed in `ALLOWED_ORIGINS` can connect from a browser.

Once a minute the server also closes quiet chats, summarises finished ones, queues them for grading
and, `RETENTION_DAYS` days after a chat ends (90 by default), anonymises it. That cannot be undone.

A first question with the same words as an earlier one is answered from the answer cache in Redis
(`cache.py`). `data_ingestion.py` empties it after storing documents.

Search works as in Orion-3: by meaning, with `PASSAGES_PER_TOPIC` passages (30) read for each topic.

Never commit `.env`. It is git-ignored; `.env.example` lists every variable.

There is one Python environment, `backend/.venv`, made by `uv sync`. Choose
`backend/.venv/bin/python` as the interpreter in your editor, and do not create another at the
repo root. Without uv, `pip install .` in `backend/` works too (through `setup.py`). Dependencies
are listed only in `pyproject.toml`.

## Logs

The server and the scripts write to `logs/orion.log`, with one file per day kept for 10 days. Each
turn logs its outcome, topics and timings, never what the customer wrote. Change `LOG_LEVEL` or
`LOG_DIR` in the settings file if needed.

## Scripts

Small tools for checking one part of ORION at a time. They came from our earlier prototypes and
now use ORION's own code. Run them from `backend/`, for example
`uv run python scripts/check_topics.py --stored`. The top of each file shows all its options.

| Script | What it tells you | AI calls |
|---|---|---|
| `check_chunks.py` | How many pieces a document is cut into | none |
| `check_topics.py` | Whether every topic has files, a description and stored chunks | none |
| `data_ingestion.py` | Nothing: it **stores the documents** in the search database, one topic or all | embeds every new or changed chunk |
| `retrieve_only.py` | Which passages a question finds | 1 small embedding call |
| `probe_handover.py` | Whether the right messages go to a human | up to 3, none with `--rules-only` |
| `smoke_test_foundry.py` | Whether the AI keys and models work. **Run this first when keys arrive.** | 2 or 3 |
| `retrieval_benchmark.py` | Hit@K, MRR and Precision@5 of search, meaning only against meaning and words ([report](../docs/perf/2026-12-11-retrieval-and-number-check-benchmarks.md)) | 1 embedding call per question and mode |
| `verify_benchmark.py` | How many changed numbers the number check catches | none |
| `probe_followups.py` | Whether "and the replacement fee?" keeps the earlier product | 5 |
| `probe_answers.py` | Whether a bad answer comes from the search or from the writing | `retrieve`: none, or 1 per question with `--classify`. `generate`: 1 or 2 per question |
| `latency_report.py` | P50, P90 and P95 of every step for all saved replies | none |
| `probe_streaming.py` | When the first checked line would reach the customer (F012) | 2 per question |
| `compare_search.py` | Meaning-only search against meaning and words, on the same questions (F014) | 1 per search question, then 12 answers with 2 calls each |
| `chat_cli.py` | What happens on each turn of a chat, without the website: a debug block per reply (search, topics, passages, sources, seconds) and a CSV log in `logs/`. Options: `--separate`, `--conversation-id`, `--log-dir`, `--no-log` | usually 2 per question |
| `generate_descriptions.py` | Drafts a description of each topic | 1 per topic, none with `--tree-only` |
| `generate_questions.py` | Drafts test questions in English, Urdu or Roman Urdu | 1 per topic |

```mermaid
flowchart TD
    A[ORION gave a bad answer] --> B{check_topics --stored:<br/>is the topic stored?}
    B -- no --> C[data_ingestion:<br/>store the documents]
    B -- yes --> D{retrieve_only:<br/>is the right passage found?}
    D -- no --> E[Fix the search or the chunks]
    D -- yes --> F[probe_answers generate:<br/>fix the instructions to the AI]
```
