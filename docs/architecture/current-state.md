# Current state of ORION

_Last updated: 2026-12-09. F001 to F003 are merged into `develop`; F004 to F008, B003 and B004 are in
review. Chat demo due 2026-12-10; voice comes after it (ADR-0004)._

## In plain words

The chat widget on the website is connected to the server. Questions go to the answer engine, which
answers from the bank's documents in English, Urdu and Roman Urdu. The chat is remembered and saved.
A typical answer takes about 5 seconds, and a long one up to 11. ORION searches and answers like the
live Orion-3, but faster ([report](../testing/2026-12-09-answer-length-and-speed.md)). Sources are kept for the admin panel; customers do not see them.

If a customer asks for a person, ORION says they are waiting, but no operator can reply yet.

The admin page has all its screens, in English and Urdu, but they show sample data and use sample
logins. They are not connected to the server.

```mermaid
flowchart LR
    W[Chat widget] <-- WebSocket --> API[Server]
    AD[Admin page<br/>sample data] -.later.-> API
    API --> P[Answer engine]
    API --> R[(Redis<br/>active chats)]
    API --> D[(PostgreSQL<br/>saved chats)]
    P --> S[(Qdrant<br/>15 chapters stored)]
    P --> AI[Azure AI<br/>works]
    P --> V[Number check<br/>works]
```

## What to work on next

| Order | Work | Why |
|---|---|---|
| 1 | **Rehearse the demo**, and lock Qdrant before using a shared network | The demo is on 10 December |
| 2 | **Module 10, simple version**: save a case when a customer asks for a person, and show staff the list | Nobody sees these customers today |
| 3 | **Module 11**: real staff logins first, then real chats, sources and cases | The admin page is not protected |
| 4 | **Module 10, full version**: an operator replies in the chat | Needs the logins |
| 5 | Modules 7 and 8: fix the wrong-product answer, show answers line by line, build the benchmark | Quality and speed |
| 6 | Modules 5, 4, 2 and 3: sentiment, speech, phone, voice activation | Voice comes after the chat (ADR-0004) |

Start now, because they take long: Urdu speech recordings (Module 4) and a SIP provider (Module 2).

## SRS modules

About 30% of all modules together. The percentages are estimates: how many of the module's features in the
SRS work today. Screens with sample data count for little.

| Module | Done | Works | Missing |
|---|---|---|---|
| 1. Web chat widget | 55% | Live chat, reconnecting, saved after a refresh | One-line embed script, brand settings, operator messages |
| 2. Phone channel | 0% | Only a screen with sample data | Everything |
| 3. Voice activation | 0% | | Everything |
| 4. Speech (STT and TTS) | 0% | | Everything, including the Urdu recordings |
| 5. Sentiment | 0% | | Everything |
| 6. Semantic analysis | 30% | Choosing the topic, rewriting the question | Entities, intent tests |
| 7. AI orchestrator | 60% | Two AI calls, number check, one retry, handover | Local model (Ollama), clarifying questions |
| 8. RAG and knowledge base | 50% | Loading, search, sources, number check | Document versions, upload, retrieval benchmark |
| 9. Session and memory | 80% | Active chats, saved chats, summaries (F008) | Grading queue, daily clean-up |
| 10. Escalation engine | 25% | Rules, waiting message, summary | Cases, alerts, operator takeover |
| 11. Admin dashboard | 15% | Screens with sample data | Real logins and real data |

## What is built

| Part | State | Where |
|---|---|---|
| Landing page, with a sea video behind it (F006) | Built; not yet tested on a real phone or in Firefox | `frontend/src/components/HostPage.jsx` |
| Chat widget (React) | Connected to the server; sources are not shown to customers | `frontend/src/components/ChatWidget.jsx`, `frontend/src/chatSocket.js` |
| Live chat on the server (F005) | Built, and tested in a browser with the real AI | `backend/src/orion/api.py`, `backend/src/orion/chat.py` |
| One command to start everything | Built: `./run.sh` | `run.sh`, `scripts/dev.mjs` |
| Admin page: login and 11 screens | Sample data and sample logins | `frontend/src/admin/` |
| One question from start to finish | Works with the real AI | `backend/src/orion/pipeline.py` |
| Bank AL Habib prompts, word for word except the name ORION (F001) | In use | `backend/src/orion/bahl_prompts.py` |
| Hiding private data (CNIC, card, OTP…) | Built, tested | `backend/src/orion/pii.py` |
| Hand-over-to-human rules | Built, tested | `backend/src/orion/escalation.py` |
| Sources, for the admin panel | Work; the admin page does not show real ones yet | `backend/src/orion/citations.py` |
| Number check before showing an answer | Works | `backend/src/orion/verify.py` |
| Search by meaning (Azure), as in Orion-3 | Works on the full data | `backend/src/orion/retrieval.py` |
| Storing documents (F002) | Done: 157 documents, 4,271 chunks, 15 chapters | `backend/scripts/data_ingestion.py` |
| Remembering active chats and saving conversations (F003) | Built, and used by the live chat | `backend/src/orion/sessions.py`, `backend/src/orion/db.py` |
| Faster replies: open connections, backup address, warm-up (F004) | Built; a typical answer takes about 5 seconds | `backend/src/orion/llm.py` |
| Chat summaries for staff (F008) | Built; the admin page does not show them yet | `backend/src/orion/summary.py` |
| Daily logs, without customers' messages | Built | `backend/src/orion/logs.py` |
| Docker image | Not rebuilt since 2026-12-05, so it is out of date | `backend/Dockerfile` |
| Check scripts | Built | `backend/scripts/`, listed in `backend/README.md` |

## Tests

`cd backend && uv run pytest`: all 199 pass (2026-12-09). First real questions:
[`../testing/2026-12-07-first-real-questions.md`](../testing/2026-12-07-first-real-questions.md).

## Open issues

See [`../known-issues.md`](../known-issues.md).
