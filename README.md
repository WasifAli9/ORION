# ORION

**An AI customer care agent that answers from a business's own documents, and says so when it
cannot confirm an answer.**

ORION is a Final Year Project at COMSATS University Islamabad (BS Software Engineering,
2023–2027). Customers will reach it in two ways: a chat box on the business website, and an
ordinary phone call. The web chat is being built first.

> **Current phase: Development, web chat stage** (as of 13 December 2026, after the chat demo).
> The website chat is connected to the server, so customers' questions go to the real answer
> engine. It was tested in a browser in English, Urdu and Roman Urdu, and by 25 automatic browser
> tests. Staff can watch every open chat live, take one over, and manage staff accounts. A public demo also runs on
> Amazon Lightsail (`https://3-110-215-59.sslip.io`, also `http://3.110.215.59`). Phone calls come after the chat demo. See
> [Where the project is now](#where-the-project-is-now) and
> [Infrastructure and deployment](docs/architecture/infrastructure.md) ·
> [Lightsail deploy guide](docs/architecture/ORION_Lightsail_Deploy_Guide.md).

## The team

| Member | Main responsibilities |
|---|---|
| **Muhammad Hassam Raza** | AI agent core, document search and knowledge base, voice activation, speech analysis |
| **Wasif Ali** | Phone channel, speech-to-text and text-to-speech, sentiment analysis, understanding customer intent |
| **Both** | Chat widget, sessions and memory, handover to a person, admin dashboard, testing and documentation |

**Supervisor:** Mr. Muzaffar Iqbal, COMSATS University Islamabad

## Why we are building it

Most businesses in Pakistan handle customer questions through call centers. These are expensive
to grow, their hours are limited, and each agent can help only one customer at a time.

Chatbots are cheaper, but they have their own problem: an AI can state a wrong fee as
confidently as a right one. For a customer asking what a bank card costs, a wrong number is
worse than no answer.

ORION's purpose is to give customers help at any hour while reducing that risk:

- **Answers come from the business's documents**, such as fee schedules and policies.
- **Numbers are checked before the customer sees them.** Every price, fee, date and percentage
  must appear in the documents the answer used.
- **ORION admits what it does not know.** If it cannot confirm an answer, it says so and offers
  a person.
- **Private data is hidden.** Details such as card numbers, CNIC and OTP codes are masked before
  any text goes to the AI.
- **It is made for Pakistan.** Customers should be able to ask in English, Urdu or Roman Urdu.

ORION serves one business at a time. The first version is being set up for Bank AL Habib's
products and services.

## Who uses it

| Person | What they do with ORION |
|---|---|
| **Customer** | Asks a question on the website, and later by phone. Needs no account. |
| **Operator** | Support staff who take over a chat when ORION hands it to a person. |
| **Administrator** | Uploads the business documents and changes ORION's settings. |

## How it answers a question

Suppose a customer asks, "What is the yearly fee for this card?"

1. ORION hides any private data in the message.
2. If the customer asked for a person, ORION saves a case. An operator signs in, takes the chat and
   replies in it, then ends it or gives it back to ORION.
3. If a new chat starts with the same words as an earlier first question, ORION gives the saved,
   already checked answer at once.
4. Otherwise, a first AI call works out the topic and rewrites the message as a clear search
   question.
5. ORION searches the documents by meaning.
6. A second AI call writes an answer using only the passages that were found. If the documents
   give different answers for a choice the customer has not named (Conventional or Islamic, for
   example), ORION asks one short clarifying question instead.
7. ORION checks every number in the answer, line by line, and shows each line as soon as it passes.
   If a number is not in the documents, it stops, writes the answer once more, and replaces what was
   shown. If the check fails again, the chat goes to a person.

```mermaid
flowchart TD
    A[Customer asks a question] --> B[Hide private data]
    B --> C{Asked for a person?}
    C -- yes --> H[Save a case; an operator<br/>takes over the chat]
    C -- no --> K{Same first question<br/>answered before?}
    K -- yes --> I
    K -- no --> D[Understand the question<br/>AI call 1]
    D --> E[Search the business documents]
    E --> F[Write the answer<br/>AI call 2]
    F -- choice not named --> CQ[Ask one<br/>clarifying question]
    F --> G{Every number found<br/>in the documents?}
    G -- yes --> I[Show it line by line; keep<br/>its sources for the admin]
    G -- no, first time --> R[Rewrite once, using<br/>only the passages]
    R --> G
    G -- no, second time --> H
```

ORION also hands the chat over for sensitive topics such as fraud, or when it fails to confirm
an answer twice in a row. When the documents do not hold the answer, it says it cannot confirm it.

After a chat ends, ORION writes a short summary for staff and puts the chat on the list for grading.
90 days later it removes the chat's words and keeps only the numbers.

## How the parts fit together

Solid lines are built. Dotted lines are planned.

```mermaid
flowchart LR
    C([Customer]) --> W[Chat widget<br/>React]
    C -.-> T[Phone channel]
    W --> S[Server<br/>Python, FastAPI]
    T -.-> S
    O([Operator and<br/>administrator]) --> AD[Admin page<br/>part real data]
    AD --> S
    S --> P[Answer engine]
    P --> Q[(Qdrant<br/>document search)]
    P --> AI[AI models<br/>Azure Foundry]
    S --> R[(Redis<br/>active chats)]
    S --> D[(PostgreSQL<br/>saved conversations)]
```

## Where the project is now

The project plan has six phases. We are in the fourth: the web chat, staff tools, and a live
Lightsail demo. Details of the host and the GitHub Action are in
[docs/architecture/infrastructure.md](docs/architecture/infrastructure.md).

```mermaid
flowchart LR
    P1[1. Planning] --> P2[2. Requirements]
    P2 --> P3[3. Design]
    P3 --> P4[4. Development<br/>WE ARE HERE]
    P4 --> P5[5. Testing]
    P5 --> P6[6. Completion]
    style P4 fill:#0f766e,color:#ffffff
```

| Part | State |
|---|---|
| Answer engine: search, sources, number check, one retry | Works with the real AI; half the answers take 4.75 s or less, 9 in 10 take 8.5 s or less ([report](docs/perf/2026-12-10-saved-chats-and-answer-cache.md)) |
| Answer cache | A repeated first question is answered at once ([F010](docs/implementation/features/F010-answer-cache.md)) |
| Answer shown line by line | Built; each line is checked first. Saves 0.27 s (P50), up to 3 s on long answers ([F012](docs/implementation/features/F012-stream-the-answer.md), [report](docs/perf/2026-12-10-streaming-and-clarifying.md)) |
| Clarifying question | Built; asked on broad questions such as "I want to open an account", not yet on every ambiguous fee ([F013](docs/implementation/features/F013-clarifying-question.md)) |
| Search quality | Right document first for 84 in 100 FAQ questions (88 with search by words), always within 30 passages ([benchmark](docs/perf/2026-12-11-retrieval-and-number-check-benchmarks.md)) |
| Number check quality | Catches 84 in 100 changed fees and percentages; stops 1 in 100 correct sentences (same benchmark) |
| Hiding private data | Built and tested |
| Rules for handing over to a person | Built and tested, including a decision table for each rule (BR-05) |
| Landing page and chat widget | Built ([F006](docs/implementation/features/F006-frontend-polish-sea-background.md)) |
| Storing the bank documents for search | Done: all 15 chapters, 157 documents |
| Bank AL Habib instructions for the AI | In use, word for word except the name ORION ([F001](docs/implementation/features/F001-use-bahl-prompts-unchanged.md)) |
| Remembering and saving conversations | Built; old chats are anonymised after 90 days, with a short summary of each finished chat for staff ([F008](docs/implementation/features/F008-chat-summaries.md)) |
| Daily logs, without customers' messages | Built |
| Live connection between widget and server | Built ([F005](docs/implementation/features/F005-live-chat-websocket.md)) and tested in a browser |
| Admin page | Real staff logins; 9 of 13 screens show real data, 4 show sample data (telephony, evaluation, scorecards, confidence) |
| Live Sessions | Built: every open chat as it happens, with topic, duration and who is answering |
| Staff accounts (Team page) | Built: create, change role, disable, reset password |
| Uploading the business's documents | Built: upload, Inject, Pause, background loading, versions, rollback and delete; the page follows a load ([F011](docs/implementation/features/F011-admin-knowledge-upload.md), [F014](docs/implementation/features/F014-knowledge-versions-and-word-search.md)) |
| Search by exact words | Built, switched off until the owner decides ([comparison](docs/perf/2026-12-10-word-search.md)) |
| Operator takeover | Built: an operator takes the chat and replies; works on the live host; one browser test, no API tests yet |
| Automatic tests | 287 pass, 122 linked to SDS test case IDs; 25 Selenium browser tests pass ([report](docs/testing/selenium/ORION_SELENIUM_TEST_REPORT.md)) |
| Public Lightsail demo | Live at `https://3-110-215-59.sslip.io` (HTTPS through Caddy) and `http://3.110.215.59` for the mobile app; deploy Action on `main` ([guide](docs/architecture/infrastructure.md)) |
| Speed and quality measurements | [40 fee answers all right, and faster than Orion-3](docs/testing/2026-12-09-answer-length-and-speed.md); search and number-check benchmarks built; a benchmark of whole answers is not |
| Phone calls | Starts after the chat demo |

**What stands between us and real use:** the staff login secret on the live server, new Azure keys,
and the HTTPS address in the deploy secret (`ORION_ENV`). Details are in
[`docs/known-issues.md`](docs/known-issues.md) and
[`docs/architecture/current-state.md`](docs/architecture/current-state.md).

### Module progress

About 45% of all modules together (13 December 2026; 41% on 10 December). These are estimates of how many SRS features work today.
[Details per module](docs/architecture/current-state.md#srs-modules).

| Module | Done | Change since 10 Dec |
|---|---|---|
| 1. Web chat widget | 70% | +5: HTTPS on the live host, browser tests committed |
| 2. Phone channel | 0% | |
| 3. Voice activation | 0% | |
| 4. Speech (STT and TTS) | 0% | |
| 5. Sentiment | 0% | |
| 6. Semantic analysis | 30% | |
| 7. AI orchestrator | 75% | number check measured |
| 8. Documents and search | 70% | +5: retrieval benchmark, Knowledge page follows a load |
| 9. Sessions and memory | 95% | |
| 10. Escalation | 75% | +10: Live Sessions, cases closed with the chat, rule tests |
| 11. Admin dashboard | 75% | +15: Team page, Live Sessions, filter bar, staff API tests |

### What comes next

1. **Now:** set the staff login secret on the live server; rotate the Azure keys; add the HTTPS address to `ALLOWED_ORIGINS` in the `ORION_ENV` secret.
2. **Tests:** accepting and resolving cases, metrics and the operator socket.
3. **Owner decisions:** switch on search by words (better on every benchmark measure); update the SRS on sources (FR2.4).
4. **Module 11:** grading and the evaluation, scorecard and confidence screens.
5. **Modules 7 and 8:** check each number against its own product, a local model for presentations ([options compared](docs/tech_discovery/local-language-model.md): Orion-3's vLLM setup on a GPU machine; a GPU machine must be found first), prompt-injection tests, fix the wrong-product answer.
6. **Modules 5, 4, 2 and 3:** detecting upset customers, speech, the phone channel and voice activation. The
   phone will use the same answer engine, with a speech model trained on Pakistani speech.

Start now, because they take weeks: Urdu speech recordings and choosing a phone (SIP) provider.

## Run it on your computer

You need Docker, [uv](https://docs.astral.sh/uv/) (installs the Python packages) and Node.js.

From the repo folder, after the first-time setup below:

```bash
./run.sh
```

That starts PostgreSQL, Redis, Qdrant, the API at http://localhost:8000, and the website at http://localhost:5173. The website opens after the API health check, so the chat is not left offline. The chat uses `ws://localhost:8000/ws/chat`. Press Ctrl+C to stop the website and the API. The containers keep running. All other commands are in [`commands.txt`](commands.txt). On Windows, use `npm run dev`, which does not start PostgreSQL.

**Server**

```bash
cd backend
cp .env.example .env        # then fill in the empty values
docker compose up -d        # PostgreSQL, Redis and Qdrant
uv sync
uv run alembic upgrade head            # create the database tables
uv run python scripts/data_ingestion.py # store the documents; uses Azure and costs money
```

Health is at `http://localhost:8000/health`. You do not need to start `uvicorn` yourself when you use `./run.sh`.

**Website and admin page** (once, from the repo folder)

```bash
cd frontend
npm install
```

Open `http://localhost:5173` for the website, and `/login` for the admin page.

**Tests** (from the repo folder)

```bash
cd backend && uv run pytest
```

Never commit `backend/.env`. It holds passwords and keys.

## Find your way around

| Place | What is there |
|---|---|
| [`frontend/`](frontend/) | The landing page, chat widget and admin page |
| [`Mobile/`](Mobile/) | The mobile app (Expo): customer chat and the staff screens |
| [`backend/`](backend/) | The server and answer engine |
| [`CONTEXT.md`](CONTEXT.md) | What each ORION word means |
| [`docs/adr/`](docs/adr/) | Important decisions and the reasons for them |
| [`docs/implementation/`](docs/implementation/) | Tickets for features, bugs and experiments |
| [`AGENTS.md`](AGENTS.md) | How we work: branches, commits and rules. Read it before changing anything. |
