# ORION: guide for everyone working on this repo

This file is for people and for AI coding agents. Read it before you change anything.

## What ORION is

ORION is a customer support assistant for one business. A customer asks a question in a chat
box on the business website. ORION finds the answer in the business's own documents, checks
that the answer really comes from those documents, and replies. When it cannot confirm an
answer, it says so honestly and offers a human. A human operator can then take over the chat.

Phone calls come later. Right now we are building the web chat.

```mermaid
flowchart LR
    A[Customer types a question] --> B[Hide private data<br/>card numbers, CNIC, OTP]
    B --> C{Asked for a person?}
    C -- yes --> H[Save a case; an operator<br/>takes over the chat]
    C -- no --> K{Same first question<br/>answered before?}
    K -- yes --> I
    K -- no --> D[Understand the question<br/>AI call 1]
    D --> E[Search the business documents]
    E --> F[Write the answer<br/>AI call 2]
    F -- choice not named --> Q[Ask one clarifying question]
    F --> G{Every number in each line<br/>found in the documents?}
    G -- yes --> I[Show it line by line, keep<br/>its sources for the admin]
    G -- no, after one retry --> H
```

## Where things are

| Folder or file | What is in it |
|---|---|
| `frontend/` | The landing page and chat widget the customer sees, and the admin page (React) |
| `Mobile/` | The mobile app for customers and staff (Expo, React Native); see `Mobile/README.md` |
| `backend/` | The server: chat, search, AI calls, checks (Python, FastAPI) |
| `backend/src/orion/pipeline.py` | One customer question from start to finish (the flowchart above) |
| `backend/tests/` | Automatic tests |
| `backend/eval/` | Test questions used to measure quality and speed |
| `docs/` | All documentation (see "Documentation" below) |
| `CONTEXT.md` | The meaning of every ORION word (glossary) |
| `.claude/skills/` | Step-by-step workflows for agents (tickets, ADRs, releases, image builds) |

## Commands

```bash
cd backend
docker compose up -d                       # start the database, Redis and Qdrant
uv sync                                    # install Python packages
uv run uvicorn orion.api:app --reload      # start the server
uv run pytest                              # run the tests
uv run ruff check .                        # check code style
cd .. && ./build_image.sh                  # build the Docker image
uvx pre-commit install                     # once per clone: run the checks before every commit
```

The frontend, once: `cd frontend && npm install`. The mobile app: `cd Mobile && npm install && npm start`, check it with `npx tsc --noEmit`.

`./run.sh` from the repo folder starts everything, including PostgreSQL. All commands are in `commands.txt`.
`npm run dev` starts Redis, Qdrant, the API, and the website. The website opens after the API health check.

## How we work

Work in small parts. Finish one part, test it, commit it, push it. Then start the next part.

```mermaid
flowchart LR
    T[Ticket written<br/>/dispatch] --> R[Ticket ready]
    R --> B[Branch from develop]
    B --> W[Write the test first,<br/>then the code]
    W --> V{Tests pass?}
    V -- no --> W
    V -- yes --> C[Commit and push]
    C --> P[Pull request to develop]
    P --> S[develop is tested on SIT]
    S --> M[Release: develop merged to main = production]
```

### Branches

| Branch | What it is |
|---|---|
| `main` | Production. Only `develop` is merged into it. Never commit to it directly. |
| `develop` | SIT, where everything is tested together. Pull requests go here. |
| `feat/…`, `fix/…`, `spike/…`, `chore/…` | One piece of work, made from `develop`. Name it after its ticket. |

### Commits

Start every commit subject with the ticket it delivers, in brackets:

```
[F003] Add hybrid search
[B001] Keep page numbers when a PDF has empty pages
[--] Update the pre-commit hooks
```

Use `[--]` for work with no ticket (tooling, a quick fix). Stage the files you changed by name;
never `git add -A`. Run the tests before every commit.

### Tickets

Tickets are Markdown files in `docs/implementation/` (`features/`, `bugs/`, `spikes/`).
Create one with `/dispatch`, find the next one to work on with `/discover`, check the repo with
`/validate`. Every ticket starts with a section called **In plain terms**.

## Rules for code

- **Keep it simple.** Write the least code that does the job. No extra options, layers or
  features nobody asked for. If 200 lines could be 50, write 50.
- **Change only what the task needs.** Do not tidy up unrelated code.
- **No notes-to-self in code.** Do not use code comments as a scratchpad or as messages to
  future agents. A comment explains *why* something non-obvious is done, nothing else.
- **Test first** for features and bug fixes: a test that fails, then the code that makes it pass.
- **Never commit secrets.** Real settings live in `backend/.env`, which git ignores. Add new
  settings to `backend/.env.example` with an empty or sample value.
- **Never commit a real bank's or customer's data.** Use ORION's own sample documents.
- **Private data never reaches the AI.** Customer text goes through `pii.py` before any AI call.
- **Speed matters.** Each customer question makes two AI calls (see ADR-0001). Do not add a
  third without measuring the cost in seconds.

## Documentation

**Write so that a non-technical person can understand it.** Your reader may be a supervisor, a
business owner or a new teammate.

- Use short sentences and everyday words. Explain a technical term the first time you use it,
  or use the word from `CONTEXT.md`.
- Start with the point: what it is, why it matters, what changes for the user.
- **Add a flowchart for every process** (a request, a workflow, a decision). Write it in
  Mermaid inside the Markdown file so GitHub draws it.
- Use tables for comparisons and numbers.
- Every ticket opens with **In plain terms**.

| Kind of document | Where | Skill |
|---|---|---|
| Feature, bug, spike tickets | `docs/implementation/` | `/dispatch`, `feature-implementation`, `spike-implementation` |
| Decisions that are hard to undo | `docs/adr/` | `adr` |
| How the system is built today | `docs/architecture/` | `architecture` |
| Live host and deploy | `docs/architecture/infrastructure.md` | `architecture` |
| Technical research | `docs/tech_discovery/` | `tech-discovery` |
| What customers and staff get | `docs/product_discovery/` | `product-discovery` |
| Speed and quality measurements | `docs/perf/` | see "Measurement" |
| Test results on question sets | `docs/testing/` | see "Measurement" |
| Open problems | `docs/known-issues.md` | |
| Releases | `docs/releases/` | `/release-index`, `release-management` |

### Measurement

Numbers about speed or quality are only useful if someone else can get them again.

- Report the spread, not just the average: **P50** (half the questions were faster), **P90** and
  **P95** (all but the slowest 10% / 5%).
- Always say how many questions were measured and under what conditions.
- Write down the exact command that produces the numbers.
- Compare settings on the same questions and the same documents.
- Report bad results too.

## Domain words and decisions

Before you explore the code, read `CONTEXT.md` (what ORION's words mean) and the ADRs in
`docs/adr/` that touch your area. See `docs/agents/domain.md`. Where tickets live:
`docs/agents/issue-tracker.md`.
