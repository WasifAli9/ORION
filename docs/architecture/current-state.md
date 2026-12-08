# Current state of ORION

_Last updated: 2026-12-08. F001 to F003 are merged into `develop`; F004 and F006 are in review. Chat demo due
2026-12-10; voice comes after it (ADR-0004)._

## In plain words

ORION answers real questions from the bank's documents, in English, Urdu and Roman Urdu, but only
in a terminal. The chat widget on the website still shows sample answers, because it is not
connected to the server. A typical answer takes about 5 seconds. Sources are kept for the admin
panel; customers do not see them.

The admin page has all its screens, in English and Urdu, but they show sample data and use sample
logins. Nothing in the browser talks to the server yet.

```mermaid
flowchart LR
    W[Chat widget<br/>sample answers] -.NEXT: connect.-> API[Server<br/>health check only]
    AD[Admin page<br/>sample data] -.later.-> API
    API -.-> P[Answer engine<br/>works]
    API -.-> M[Sessions and saved chats<br/>built, not used yet]
    P --> S[(Qdrant<br/>15 chapters stored)]
    P --> AI[Azure AI<br/>works]
    P --> V[Number check<br/>works]
```

## What to work on next

| Order | Work | Why |
|---|---|---|
| 1 | **Connect the widget to the server** (WebSocket), with sessions and saved chats | Without it there is no demo |
| 2 | **Simple handover**: a case in a list when a customer asks for a person | Part of the demo |
| 3 | Fix the wrong-product answer and confusing document titles | Quality |
| 4 | Rehearse the demo, and lock Qdrant before using a shared network | Safety |

After the demo: operator takeover, connecting the admin page, real staff logins, benchmark, sentiment, then voice.

## SRS modules

| Module | State |
|---|---|
| 1. Web chat widget | Screens built, with sample answers |
| 6. Semantic analysis | Started: chapter choice and question rewriting |
| 7. AI orchestrator | Core flow works with the real AI |
| 8. RAG and knowledge base | Works: loading, search, sources, number check. No document versions |
| 9. Session and memory | About half: built and tested, not connected |
| 10. Escalation engine | Rules only; the operator screens show sample data |
| 11. Dashboard | Screens built, with sample data |
| 2, 3, 4, 5. Phone, voice activation, speech, sentiment | Not started. The phone screen in the admin page shows sample data |

## What is built

| Part | State | Where |
|---|---|---|
| Landing page, with a sea video behind it (F006) | Built; not yet tested on a real phone or in Firefox | `frontend/src/components/HostPage.jsx` |
| Chat widget (React) | Sample answers; sources are not shown to customers | `frontend/src/components/ChatWidget.jsx` |
| Admin page: login and 11 screens | Sample data and sample logins | `frontend/src/admin/` |
| One question from start to finish | Works with the real AI | `backend/src/orion/pipeline.py` |
| Bank AL Habib prompts, word for word (F001) | In use | `backend/src/orion/bahl_prompts.py` |
| Hiding private data (CNIC, card, OTP…) | Built, tested | `backend/src/orion/pii.py` |
| Hand-over-to-human rules | Built, tested | `backend/src/orion/escalation.py` |
| Sources, for the admin panel | Work, but missing on some answers; the admin page does not show real ones yet | `backend/src/orion/citations.py` |
| Number check before showing an answer | Works | `backend/src/orion/verify.py` |
| Search by meaning (Azure) and by words | Works on the full data | `backend/src/orion/retrieval.py` |
| Storing documents (F002) | Done: 157 documents, 4,268 chunks, 15 chapters | `backend/scripts/data_ingestion.py` |
| Remembering active chats and saving conversations (F003) | Built; the live chat does not use it yet | `backend/src/orion/sessions.py`, `backend/src/orion/db.py` |
| Faster replies: open connections, backup address, warm-up (F004) | Built; a typical answer takes about 5 seconds | `backend/src/orion/llm.py` |
| Daily logs, without customers' messages | Built | `backend/src/orion/logs.py` |
| Docker image | Not rebuilt since 2026-12-05, so it is out of date | `backend/Dockerfile` |
| Check scripts | Built | `backend/scripts/`, listed in `backend/README.md` |

## Tests

`cd backend && uv run pytest`: all 161 pass. First real questions:
[`../testing/2026-12-07-first-real-questions.md`](../testing/2026-12-07-first-real-questions.md).

## Open issues

See [`../known-issues.md`](../known-issues.md).
