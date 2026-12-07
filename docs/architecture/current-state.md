# Current state of ORION

_Last updated: 2026-12-07. Branch `develop`. Chat demo due 2026-12-10; voice comes after it
(ADR-0004)._

## In plain words

ORION's answering engine is built and tested, but it has not answered a real customer question
yet: it needs working AI keys (blocked) and the bank documents stored in the search database
(paused). The chat widget the customer sees exists, but still shows sample answers.

```mermaid
flowchart LR
    W[Chat widget<br/>built, sample answers] -.not connected yet.-> API[Server API<br/>health check only]
    API -.-> P[Answer engine<br/>built and tested]
    P --> S[Search<br/>built, data paused]
    P --> AI[AI calls<br/>keys missing]
    P --> V[Answer check<br/>built and tested]
```

## What is built

| Part | State | Where |
|---|---|---|
| Chat widget (React) | Built by the team; uses sample answers | `frontend/` |
| One question from start to finish (two AI calls, search, sources, number check, retry) | Built, tested with a fake AI | `backend/src/orion/pipeline.py` |
| Hiding private data (CNIC, card, OTP…) | Built, tested | `backend/src/orion/pii.py` |
| Hand-over-to-human rules | Built, tested | `backend/src/orion/escalation.py` |
| Source labels under answers | Built, tested | `backend/src/orion/citations.py` |
| Number check before showing an answer | Built, tested | `backend/src/orion/verify.py` |
| Search by meaning and by words | Built; tested on a sample; full data paused | `backend/src/orion/retrieval.py` |
| Storing documents (ingestion) | Built, tested on a sample; full run paused (F002) | `backend/src/orion/ingest.py` |
| Remembering active chats and saving conversations (F003) | Built, tested on the real databases; the live chat does not use it yet | `backend/src/orion/sessions.py`, `backend/src/orion/db.py` |
| Chapter list from the query-engine file | Built, tested | `backend/src/orion/topics.py` |
| Docker image, local database, Redis, Qdrant | Built; image not rebuilt since the root guard was added | `backend/Dockerfile`, `backend/docker-compose.yml` |
| Check scripts (chunks, topics, search, AI keys, terminal chat) | Built; the AI ones tested with a fake AI only | `backend/scripts/`, listed in `backend/README.md` |

## What is not built yet

The chat connection between widget and server (WebSocket), the operator takeover, the admin page, and the speed and quality benchmark. See the
plan in the team's chat plan document.

## Tests

`cd backend && uv run pytest`: all 141 pass.

## Open issues

See [`../known-issues.md`](../known-issues.md).
