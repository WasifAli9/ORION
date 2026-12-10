---
feature: Queue finished chats for grading, and anonymise old ones
status: review
release: "0.1"
priority: P1
component: backend
story: ""
owner: "@Hassamra800"
created: 2026-12-10
updated: 2026-12-10
depends_on: [F003-session-memory, F008-chat-summaries]
---

# Queue finished chats for grading, and anonymise old ones

## In plain terms

ORION saved every chat for ever, and had no list of the chats still waiting to be scored.

Now every finished chat is put on a waiting list for scoring (a **grading job**). And 90 days after a
chat ends, ORION removes its words and the customer's callback number. This is called
**anonymising**. The counts, results and reply times stay, so the dashboard still works.

Customers see no change. Staff see `[removed]` when they open an old chat. If this went wrong, a
recent chat would read `[removed]`, and its words could not be brought back.

```mermaid
flowchart TD
    T[Every minute] --> C{Chat closed?}
    C -- no --> N[Leave it]
    C -- yes --> Q{Already on the<br/>grading list?}
    Q -- no --> A[Add a pending grading job]
    C -- yes --> O{Ended more than<br/>90 days ago?}
    O -- no --> N
    O -- yes --> R[Remove the words,<br/>keep the numbers]
```

## Summary

The rest of SRS Module 9 that does not need the evaluation tools: the grading job in FR19.3, and
FR19.5 with business rule BR-13. `retention.py` runs on the one-minute timer in `api.py`.

## Acceptance Criteria

- [x] Each closed chat of this business gets exactly one pending grading job. Open chats get none.
- [x] A chat that ended more than `RETENTION_DAYS` ago loses its message text, rewritten questions,
      claim checks, summary, case notes and callback number.
- [x] Outcomes, topic names, timings and models stay.
- [x] No new summary is written for an anonymised chat.
- [x] `RETENTION_DAYS` is 90 unless set, and must be from 7 to 365.
- [ ] Tried on the real database.

## Technical Approach

`queue_grading()` finds closed chats with no row in `grading_jobs`, so every way of closing a chat is
covered in one place. `anonymize_expired()` marks each chat with `anonymized_at` so it is done once.
The timer runs more often than the daily job the SRS asks for. A database error is logged by its
type only and tried again on the next round.

## Data Model Changes

Migration `0004`, owned by the backend: new column `conversations.anonymized_at` and new table
`grading_jobs`. Run `cd backend && uv run alembic upgrade head`. `schema.sql` has the same change.

## Settings tidy-up (same commit)

Unused names were removed from `.env.example` and `config.py`. The search settings the server already
used are now listed in `.env.example`. Behaviour did not change.

## Dependencies

F003 (saved chats) and F008 (summaries).

## Test Cases

`backend/tests/test_retention.py`:

| Test | Expected |
|---|---|
| Closed, open and another business's chat | One job, for the closed chat; a second run adds none |
| Chat ended 91 days ago | Words and callback number removed, numbers kept |
| Chat ended 89 days ago, open chat, other business | Nothing removed |
| `RETENTION_DAYS` of 6 or 366 | Refused |

## Not in this ticket

| Left out | Needed first |
|---|---|
| Scoring the queued chats (FR20.1) | Module 11 |
| Linking records to evaluation runs (Module 9, FE-6) | Evaluation runs (Module 11) |
| Changing the period on the admin page (FR11.6) | Module 11 |
| Deleting call recordings | There are no recordings yet |

## Files Affected

    backend/
      src/orion/retention.py (new)
      src/orion/db.py, config.py, api.py
      alembic/versions/0004_retention_and_grading_queue.py (new)
      schema.sql, .env.example
      tests/test_retention.py (new)

## Estimated Effort

S
