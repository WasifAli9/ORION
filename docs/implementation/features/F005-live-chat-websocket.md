---
feature: Connect the website chat to the server
status: in-progress
release: "0.1"
priority: P0
component: cross-service
story: ""
owner: "@Hassamra800"
created: 2026-12-07
updated: 2026-12-08
depends_on: [F001-use-bahl-prompts-unchanged, F002-ingest-bahl-knowledge-base, F003-session-memory, F004-faster-replies]
---

# Connect the website chat to the server

## In plain terms

ORION can answer real questions, but only in a terminal. The chat box on the website shows sample
answers. This ticket connects the two with a **WebSocket**: a line between the chat box and the
server that stays open, so messages can go both ways at any time.

After this, a customer types a question on the website and gets a real answer from the bank's
documents. ORION remembers the conversation, also after a page refresh, and saves it with private
data hidden. If the customer asks for a person, ORION says they are waiting for one. Operators who
reply come later (Module 10).

```mermaid
flowchart LR
    W[Chat box] -- question --> S[Server]
    S --> R[(Redis<br/>load this chat)]
    R --> P[Answer engine]
    P --> R2[(Redis<br/>remember the turn)]
    P --> D[(PostgreSQL<br/>save with sources)]
    P -- answer, without sources --> W
```

If this goes wrong, the customer sees no answer, the same answer twice, or, worst of all, part of
another customer's chat.

## Summary

Add `WS /ws/chat` to the FastAPI server, following `docs/api-contract.md`. It uses `SessionStore`,
`db.py` and one shared `RAGPipeline`. The widget gets a WebSocket client in place of
`demoEngine.js`. Covers FR2.1, FR2.6 to FR2.8 and FR2.10, and puts FR19.1 to FR19.4 into use.

## Acceptance Criteria

- [ ] A question typed in the browser gets a real answer, in English, Urdu and Roman Urdu.
- [ ] A follow-up such as "and the replacement fee?" keeps the earlier product.
- [ ] Refreshing the page keeps the chat. An expired chat starts empty.
- [ ] Every message is saved in PostgreSQL, with private data hidden and the sources kept.
- [ ] No message to the customer contains sources.
- [ ] "I want to talk to a person" shows the waiting message. No pretend operator joins.
- [ ] The customer sees a clear message when Redis or Azure is down.
- [ ] Only the websites in `ALLOWED_ORIGINS` can connect.
- [ ] Quiet chats are closed as `inactive` after 30 minutes.
- [ ] `uv run pytest` and `npm run build` pass.

## Technical Approach

**Server**

| # | Work | File |
|---|---|---|
| 1 | At start-up: one `RAGPipeline`, `publish_topics()`, `warm_up()` | `api.py` |
| 2 | `/ws/chat`: check the `Origin` header (the CORS setting does not cover WebSockets), then start or resume a session | `api.py`, `chat.py` |
| 3 | One message: check the length (1 to 1,000 characters), send `typing`, load the history, run the pipeline with `last_agent_message` and `unresolved_count`, send `answer` | `chat.py` |
| 4 | Save the turn with `add_turn()` and `save_message()` (through `asyncio.to_thread`) | `chat.py` |
| 5 | Outcome `escalate`, or `human_request`: send `escalated` | `chat.py` |
| 6 | Errors: send `error` with plain words; ignore a repeated `client_id` | `chat.py` |
| 7 | `end` closes the chat; a timer calls `close_inactive()` | `api.py`, `chat.py` |

**Chat box**

| # | Work | File |
|---|---|---|
| 8 | WebSocket client: at most 5 reconnects with growing pauses, and no resend of an acknowledged message | `chatSocket.js` (new) |
| 9 | Use it instead of the sample answers; remove the pretend operator | `ChatWidget.jsx`, `demoEngine.js` |
| 10 | Show Markdown (tables, bold, lists) safely, because the bank's prompt writes it | `ChatWidget.jsx` |

One chat handles its messages one at a time.

## API Contract

`docs/api-contract.md`, with these changes, made there first:

- `ack` carries no sentiment until Module 5 exists, and the intent is the chosen chapter. It can
  only be known after AI call 1, so it moves to `answer`.
- `escalated` has no `case_id` until Module 10 creates cases.

## Data Model Changes

None. The tables from F003 are enough.

## Not in this ticket

Operator replies and the case list (Module 10), the admin panel, voice, sentiment, and saving the
satisfaction rating.

## Open question

- **For Hassam to decide: which name does the customer see?** The AI calls itself DigiMate; the chat box says ORION.
  Suggestion: DigiMate in the chat box. This does not block the start.

## Dependencies

F001 to F004. PostgreSQL, Redis and Qdrant must be running.

## Test Cases

### Unit Tests (fake pipeline, fake Redis, SQLite)

- Test: a new connection. Expected: `session` with a UUID.
- Test: a question. Expected: `ack`, `typing`, then `answer` without a `sources` field.
- Test: two questions. Expected: the second pipeline call gets the first turn as history.
- Test: reconnect with the same id. Expected: the history is still there.
- Test: a question with a CNIC. Expected: PostgreSQL and Redis hold `[CNIC]`, and the answer's
  sources are saved.
- Test: "I want to talk to a person". Expected: `escalated`.

### Edge Cases

- Test: an empty message, or 1,001 characters. Expected: `error`, and no AI call.
- Test: the same `client_id` twice. Expected: one answer.
- Test: an unknown, expired or invalid `conversation_id`. Expected: a new, empty session.
- Test: an unknown website as `Origin`. Expected: the connection is refused.
- Test: Redis is down. Expected: `error`, and no other chat's history is used.
- Test: the pipeline fails. Expected: `error`, and the next question still works.

### By hand, in the browser

- One question in each language, one follow-up, one refresh, one request for a person.

### Latency

- Scenario: the questions in `backend/eval/first_real_questions.txt`, asked in the browser.
- Expected: P50 close to the 5.1 seconds measured in F004.

## Files Affected

    backend/
      src/orion/api.py, chat.py
      tests/test_chat.py (new)
    frontend/
      src/chatSocket.js (new)
      src/components/ChatWidget.jsx
      src/demoEngine.js, config.js, i18n.js
    docs/
      api-contract.md

## Estimated Effort

M
