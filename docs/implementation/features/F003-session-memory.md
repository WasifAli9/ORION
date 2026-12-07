---
feature: Remember active chats and save conversations
status: in-progress
release: "0.1"
priority: P0
component: backend
story: ""
owner: "@Hassamra800"
created: 2026-12-07
updated: 2026-12-07
depends_on: []
---

# Remember active chats and save conversations

## In plain terms

Today ORION forgets everything: no chat is remembered or saved. This ticket gives it two kinds
of memory.

- **Short-term memory** (Redis, a fast temporary store) holds the last few messages of a chat
  that is still going. It is deleted after 30 minutes without a message.
- **The permanent record** (PostgreSQL, the database) holds every message with its sources,
  its number check and how long each step took.

```mermaid
flowchart LR
    M[Customer message<br/>and ORION's reply] --> H[Hide private data]
    H --> R[(Redis<br/>last 6 turns, 30 minutes)]
    H --> P[(PostgreSQL<br/>permanent record)]
    R --> N[Used for the next question]
    P --> D[Used later by the dashboard]
```

Customers and staff see no change yet. The live chat, the operator takeover and the dashboard
are built on top of this. If it goes wrong, ORION forgets what was just said, or a chat is
missing from the record. The worst case is one customer seeing another's chat, so an unknown or
expired chat always starts empty.

## Summary

First part of SRS Module 9. `sessions.py` stores the active session in Redis (FR19.1, FR19.2,
FR19.4). `db.py` stores conversations and messages in PostgreSQL through SQLAlchemy (part of
FR19.3), with an Alembic migration.

## Acceptance Criteria

- [x] A session has a random UUID and expires after `SESSION_TTL_SECONDS` without activity.
- [x] An unknown, expired or invalid id, or an id of another business, loads nothing.
- [x] Only the last `CHAT_HISTORY_TURNS` turns are kept in the session.
- [x] A Redis outage raises `SessionStoreUnavailableError`.
- [x] Customer text is masked before it is stored in Redis or PostgreSQL.
- [x] Open conversations with no activity can be closed as `inactive`.
- [x] `alembic upgrade head` creates the same tables as the models.
- [x] The migration and the session store work on the real PostgreSQL and Redis.

## Technical Approach

- The database code is synchronous. Async callers use `asyncio.to_thread`.
- `SessionStore.add_turn` and `save_message` mask customer text themselves, so no caller can
  forget (ADR-0005).
- The Redis key contains the business id and the session UUID.

## Data Model Changes

The backend owns the migration: `cd backend && uv run alembic upgrade head`. No existing rows.

| Table | Columns |
|---|---|
| `conversations` | id, business_id, channel, status (open / closed), outcome, started_at, last_active_at, ended_at |
| `messages` | id, conversation_id, role, text, outcome, topics, sources, verification, timings, created_at |

## Not in this ticket

Calling this code from the live chat, and running the inactive check on a timer (both come with
the WebSocket); escalation cases (Module 10); chat summaries, grading jobs, the retention job
(FR19.5) and evaluation run links.

## Dependencies

None.

## Test Cases

### Unit Tests

- Test: a new session loads back empty, and its expiry is `SESSION_TTL_SECONDS`.
- Test: adding a turn masks the customer text, resets the expiry and keeps the last 6 turns.
- Test: `cannot_confirm` raises the unresolved count; any other outcome sets it to 0.
- Test: a saved message keeps its sources, check and timings, and customer text is masked.

### Integration Tests

- Test: run the migration on an empty database. Assert: no difference from the models.

### Edge Cases

- Test: an unknown id, an invalid id and another business's session all load nothing.
- Test: adding a turn to an expired session does not bring it back.
- Test: Redis is down. Expected: `SessionStoreUnavailableError`.
- Test: closing inactive chats leaves recent and already closed chats alone.

## Files Affected

    backend/
      src/orion/sessions.py (new)
      src/orion/db.py
      alembic.ini, alembic/ (new)
      tests/test_sessions.py, tests/test_db.py (new)
      README.md

## Estimated Effort

S
