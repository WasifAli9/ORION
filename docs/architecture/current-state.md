# Current state of ORION

_Last updated: 2026-12-11. F001 to F003 are done; F004 to F014, B003 and B004 are on `develop` and in
review (F012 to F014 merged and pushed on 2026-12-10, commit `9461434`). Chat demo due 2026-12-10; voice comes after it (ADR-0004). Live demo also
on Amazon Lightsail (`http://3.110.215.59`); deploy guides in [infrastructure.md](infrastructure.md) and
[ORION_Lightsail_Deploy_Guide.md](ORION_Lightsail_Deploy_Guide.md)._

## In plain words

The chat widget on the website is connected to the server. Questions go to the answer engine, which
answers from the bank's documents in English, Urdu and Roman Urdu. The chat is remembered and saved.
Half of the answers take 4.75 seconds or less, and 9 in 10 take 8.5 seconds or less
([speed report](../perf/2026-12-10-saved-chats-and-answer-cache.md)). A repeated first question is
answered at once from the answer cache. The answer appears line by line, each line checked first
([F012](../implementation/features/F012-stream-the-answer.md)), and a broad question such as "I want to open
an account" gets one clarifying question ([F013](../implementation/features/F013-clarifying-question.md)), while
"tell me about the debit cards" gets an overview of each card. ORION searches and answers like the live Orion-3, but faster
([report](../testing/2026-12-09-answer-length-and-speed.md)). Sources are kept for the admin panel; customers do not see them.

If a customer asks for a person, ORION saves a case. Staff (administrator or operator) use the **same**
admin site — there is no separate operator portal. Accepting a case makes **that signed-in person** the
owner. They reply in **Live chat**, can hand the chat back to ORION, or end it. Another staff member does
not see that live thread in their Live chat list, but Escalations still lists the case as “With staff”.

Staff UI for handoff (2026-12-11): sidebar badges for waiting cases and owned live chats; Dashboard
**Action required** defaults to **Needs accept**, falls back to **All open** when none are waiting, and
scrolls after about four rows; Escalations and Live chat screens show clearer cards and a split live
workspace (Accept → reply → Resolve).

The admin page has real staff logins. Dashboard, Analytics, Conversation Log, Escalations, Operator Chat,
Settings and Knowledge Base show real data. On Knowledge Base the administrator uploads a PDF or Markdown
file, then presses Inject to load it into search; Pause removes it from Qdrant without deleting the file.
Every version is kept, so a wrong upload can be rolled back (then Inject again), and a deleted document
leaves the answers at once (F011, F014). Telephony, Evaluation, Confidence Report,
Scorecard Review still shows sample data. Staff accounts are real on the Team page (`/admin/team`).

ORION can also search by exact words as well as by meaning, but this is switched off until the owner decides
([comparison](../perf/2026-12-10-word-search.md)).

The public demo runs on one Lightsail machine in Mumbai. Pushing to `main` can update that machine
through GitHub Actions once the repository secrets are set.

```mermaid
flowchart LR
    W[Chat widget] <-- WebSocket --> API[Server]
    AD[Admin page<br/>part real, part sample] <--> API
    API --> P[Answer engine]
    API --> R[(Redis<br/>active chats)]
    API --> D[(PostgreSQL<br/>saved chats)]
    P --> S[(Qdrant<br/>15 chapters stored)]
    P --> AI[Azure AI<br/>works]
    P --> V[Number check<br/>works]
```

## How a question is answered

```mermaid
flowchart TD
    Q[Customer message] --> M[Hide private data]
    M --> E{Asks for a person,<br/>or a sensitive topic?}
    E -- yes --> CASE[Save a case;<br/>an operator can take the chat]
    E -- no --> F{Greeting or<br/>goodbye?}
    F -- yes --> FIX[Set reply]
    F -- no --> CA{First question, same words<br/>as a saved answer?}
    CA -- yes --> HIT[Saved answer, 0 s]
    CA -- no --> C1[AI call 1: pick the topic<br/>P50 1.5 s]
    C1 --> S[Search 30 passages per topic<br/>P50 0.7 s]
    S --> C2[AI call 2: write the answer<br/>P50 2.4 s]
    C2 -- choice not named --> CQ[One clarifying question]
    C2 --> V{Every number in each line<br/>in the passages?}
    V -- yes --> OK[Show line by line; keep sources for staff;<br/>save first answers in the cache]
    V -- no, once --> C2
    V -- no, twice --> CASE
```

After the chat, once a minute: quiet chats are closed, finished chats get a summary and a grading job,
and 90 days after a chat ends its words are removed.

## Speed

| Measure | Value | Report |
|---|---|---|
| Whole reply, P50 / P90 / P95 | 4.75 / 8.53 / 9.67 s (53 answers) | [2026-12-10](../perf/2026-12-10-saved-chats-and-answer-cache.md) |
| Number check | 0.02 s at most | same |
| Retry after a failed check | 1 in 72 replies, 2.8 s | same |
| Repeated first question (cache) | 0.00 s instead of 7.81 s (1 question) | same |
| First line on screen before the full answer (streaming) | 0.27 s P50, 1.58 s P90, 3.05 s max (15 questions) | [2026-12-10](../perf/2026-12-10-streaming-and-clarifying.md) |
| Against the live Orion-3 | P50 5.1 s against 8.4 s | [2026-12-09](../testing/2026-12-09-answer-length-and-speed.md) |

## What to work on next

| Order | Work | Why |
|---|---|---|
| 1 | **Set `STAFF_TOKEN_SECRET` on the live server** | The built-in default would let anyone forge an admin login |
| 2 | **Rehearse the demo**, including the operator takeover, and lock Qdrant before using a shared network | The demo is on 10 December |
| 2b | **Add HTTPS** (or a fixed domain) on Lightsail | Browsers mark plain HTTP as not secure |
| 3 | Tests for the staff routes | Nothing tests staff login, cases, metrics or the operator socket |
| 3b | Knowledge page: Upload stays Uploaded; Inject then poll until Active or Failed; Pause takes Active offline | Manual inject/pause on Knowledge page |
| 4 | **Module 11**: grading, evaluation screens, staff accounts | Four screens still show sample data |
| 5 | Modules 7 and 8: local model (Ollama), prompt-injection tests, an ADR on LangChain and tools, the clarifying question for fees, the wrong-product answer, the benchmark | Presentations without paid keys, security, quality |
| 6 | Modules 5, 4, 2 and 3: sentiment, speech, phone, voice activation | Voice comes after the chat (ADR-0004) |

Start early for Urdu speech recordings (Module 4) and a SIP provider (Module 2).

## SRS modules

About 41% of all modules together. The percentages are estimates: how many of the module's features in the
SRS work today. Screens with sample data count for little.

| Module | Done | Works | Missing |
|---|---|---|---|
| 1. Web chat widget | 65% | Live chat, reconnecting, saved after a refresh, operator messages | One-line embed script, brand settings |
| 2. Phone channel | 0% | Only a screen with sample data | Everything |
| 3. Voice activation | 0% | | Everything |
| 4. Speech (STT and TTS) | 0% | | Everything, including the Urdu recordings |
| 5. Sentiment | 0% | | Everything |
| 6. Semantic analysis | 30% | Choosing the topic, rewriting the question | Entities, intent tests |
| 7. AI orchestrator | 75% | Two AI calls, number check, one retry, handover, answer cache, answer shown line by line (F012), one clarifying question (F013) | Local model (Ollama), prompt-injection tests, LangChain/tools decision (ADR) |
| 8. RAG and knowledge base | 65% | Loading, search, sources, number check; upload then Inject, Pause, versions, rollback, delete, chunk preview (F011, F014); search by words built, off by default (F014) | Search scores kept per answer, checking more than numbers, retrieval benchmark, local embedding model |
| 9. Session and memory | 95% | Active and saved chats, summaries, grading queue, anonymising old chats | Linking records to evaluation runs (FE-6), which needs the evaluation runs of Module 11 |
| 10. Escalation engine | 70% | Rules, cases, alerts, operator takeover, callbacks; staff badges, Action required queue, Escalations and Live chat UI | Sentiment trigger, reject/dismiss without accept, tests for the staff routes |
| 11. Admin dashboard | 65% | Real logins; real data on 7 screens, including document upload, versions and rollback; clearer escalation and live-chat screens | Grading, evaluation, confidence report, scorecards, staff accounts, retention setting |

## What is built

| Part | State | Where |
|---|---|---|
| Landing page, with a sea video behind it (F006) | Built; not yet tested on a real phone or in Firefox | `frontend/src/components/HostPage.jsx` |
| Chat widget (React) | Connected to the server; sources are not shown to customers | `frontend/src/components/ChatWidget.jsx`, `frontend/src/chatSocket.js` |
| Live chat on the server (F005) | Built, and tested in a browser with the real AI; operator path works on the live host | `backend/src/orion/api.py`, `backend/src/orion/chat.py` |
| One command to start everything | Built: `./run.sh` / `npm run dev` | `run.sh`, `scripts/dev.mjs` |
| Admin page: login and 11 screens | Real logins; 7 screens use real data, 4 use sample data | `frontend/src/admin/` |
| Document upload, inject, pause, versions, rollback, delete, chunk preview (F011, F014) | Built and tested with an in-memory store; Inject loads in the background; Pause drops Qdrant points | `backend/src/orion/documents.py` |
| Staff sign-in, cases and operator socket | Built; only the document routes have automatic tests | `backend/src/orion/staff_api.py`, `backend/src/orion/cases.py` |
| Staff escalation and live-chat UI | Built on `develop`: badges, Action required, Escalations cards, Live chat workspace | `frontend/src/admin/` (`Escalations.jsx`, `OperatorChat.jsx`, `Dashboard.jsx`, `useEscalationAlerts.js`) |
| Lightsail deploy | Live demo host; Action on `main` | [infrastructure.md](infrastructure.md), [ORION_Lightsail_Deploy_Guide.md](ORION_Lightsail_Deploy_Guide.md) |
| Answer cache: a repeated first question is answered at once (F010) | Built, tested with the real AI | `backend/src/orion/cache.py` |
| Grading queue and 90-day anonymising (F009) | Built, tested; nothing grades the queued chats yet | `backend/src/orion/retention.py` |
| One question from start to finish | Works with the real AI | `backend/src/orion/pipeline.py` |
| Bank AL Habib prompts, word for word except the name ORION (F001) | In use | `backend/src/orion/bahl_prompts.py` |
| Hiding private data (CNIC, card, OTP…) | Built, tested | `backend/src/orion/pii.py` |
| Hand-over-to-human rules | Built, tested | `backend/src/orion/escalation.py` |
| Sources, for the admin panel | Saved with each answer and returned to the admin page | `backend/src/orion/citations.py` |
| Number check before showing an answer | Works | `backend/src/orion/verify.py` |
| Search by meaning (Azure), as in Orion-3 | Works on the full data | `backend/src/orion/retrieval.py` |
| Search by exact words too (F014) | Built, off by default (`SEARCH_MODE=dense`) | `backend/src/orion/retrieval.py` |
| Answer shown line by line (F012) and one clarifying question (F013) | Built, tried with the real AI; not yet in a browser | `backend/src/orion/pipeline.py`, `prompts.py` |
| Storing documents (F002) | Done locally and on the live host (15 chapters) | `backend/scripts/data_ingestion.py` |
| Remembering active chats and saving conversations (F003) | Built, and used by the live chat | `backend/src/orion/sessions.py`, `backend/src/orion/db.py` |
| Faster replies: open connections, backup address, warm-up (F004) | Built; half the answers take 4.75 s or less | `backend/src/orion/llm.py` |
| Chat summaries for staff (F008) | Built | `backend/src/orion/summary.py` |
| Daily logs, without customers' messages | Built | `backend/src/orion/logs.py` |
| Docker image | Not rebuilt since 2026-12-05, so it is out of date | `backend/Dockerfile` |
| Check scripts | Built | `backend/scripts/`, listed in `backend/README.md` |

## Tests

`cd backend && uv run python scripts/latency_report.py` prints the speed of all saved replies.

`cd backend && uv run pytest`: all 230 pass (2026-12-10). First real questions:
[`../testing/2026-12-07-first-real-questions.md`](../testing/2026-12-07-first-real-questions.md).
Treat local pytest results as the source of truth for code changes; do not invent live-host latency
or accuracy numbers.

## Open issues

See [`../known-issues.md`](../known-issues.md).
