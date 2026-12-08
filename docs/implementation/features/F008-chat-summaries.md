---
feature: A short summary of each finished chat
status: review
release: "0.1"
priority: P1
component: backend
story: ""
owner: "@Hassamra800"
created: 2026-12-09
updated: 2026-12-09
depends_on: [F003-session-memory, F005-live-chat-websocket]
---

# A short summary of each finished chat

## In plain terms

When a chat ends, or a customer asks for a person, ORION writes a summary of at most three sentences:
what the customer wanted, what ORION answered, and what is still open. Staff will read it instead of
the whole chat. ORION also saves which AI model wrote each answer.

```mermaid
flowchart LR
    T[Every minute] --> C{Chat closed, or<br/>waiting for a person?}
    C -- yes, and it has new messages --> A[AI writes a summary]
    A --> D[(PostgreSQL)]
    C -- no --> N[Nothing to do]
```

The customer never waits for this. If the AI is down, ORION tries again a minute later. The admin page
does not show summaries yet (Module 11).

## Summary

Part of SRS Module 9: the summary in FR19.3 and the model name in FE-5. `summarize_chats()` in
`summary.py` runs on the one-minute timer in `api.py`, for at most 20 chats a round. It reads the saved
messages, where private data is already hidden.

## Data Model Changes

Migration `0002`: `conversations.summary`, `conversations.summarized_at`, `messages.model`.

## Acceptance Criteria

- [x] Closed chats and chats waiting for a person get a summary; other open chats do not.
- [x] A new message in such a chat leads to a new summary. Without one, no AI call is made.
- [x] An AI or database failure does not stop the timer.
- [x] Tried with the real AI and the real database.

## Not in this ticket

| Remaining in Module 9 | Needed first |
|---|---|
| Grading queue (FR19.3) | Scoring rules, and the grading itself (Module 11) |
| Daily clean-up of old chats (FR19.5) | The owner decides how long chats are kept |

## Test Cases

`backend/tests/test_summary.py`, and `test_chat.py` for the model name.

## Estimated Effort

S
