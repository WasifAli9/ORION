---
fix: The website chat can stop responding or lose messages
status: review
priority: P0
component: cross-service
story: ""
owner: "@Hassamra800"
created: 2026-12-08
updated: 2026-12-08
depends_on: [F005-live-chat-websocket]
---

# The website chat can stop responding or lose messages

## In plain terms

Sometimes a customer sends a question and the chat box waits forever. This happens when the chat was
quiet for 30 minutes, or when the internet drops for a moment. Refreshing the page is the only way
out. Also, what a customer types while waiting for a person is not saved, so an operator could not
read it later.

After the fix, every message gets an answer or a clear error, and every accepted message is saved.

```mermaid
flowchart TD
    A[Customer sends a message] --> B{Connection works?}
    B -- no --> E[Show: please try again]
    B -- yes --> C{Chat expired?}
    C -- yes --> D[Start a new chat] --> F
    C -- no --> F{Already waiting<br/>for a person?}
    F -- yes --> G[Save the message,<br/>show the waiting text]
    F -- no --> H[Answer and save]
    H -- Redis, PostgreSQL or Azure fails --> E
```

## Summary

| # | Steps to reproduce | Expected | Actual |
|---|---|---|---|
| 1 | Leave the chat open for 30 quiet minutes, then ask a question | An answer | No reply; the chat box waits forever |
| 2 | Lose the connection before the answer arrives | "Please try again" | The chat box waits forever |
| 3 | Ask for a person, then type more | The message is saved | It is not saved |
| 4 | Open the chat while Redis is down | "Offline" | The chat box switches between ready and reconnecting |
| 5 | Ask a question while PostgreSQL is down | "Please try again" | The connection closes; quiet chats are no longer closed until a restart |
| 6 | Ask something the documents cannot answer | Buttons to talk to a person, or not | No buttons |

## Fix

| # | Change | File |
|---|---|---|
| 1 | An expired chat gets a new session, and the question is answered in it. ORION no longer remembers the earlier messages | `chat.py` |
| 2 | When the connection closes, waiting questions end with an error | `chatSocket.js` |
| 3 | Save the customer's message when the chat is already waiting for a person | `chat.py` |
| 4 | The chat box is "ready" only after the server sends `session`, not when the line opens | `chatSocket.js` |
| 5 | Any failure in a turn sends `error` and keeps the connection; the clean-up of quiet chats survives a database error. Logs name the kind of error only, because a database error can contain the customer's text | `chat.py` |
| 6 | Show the buttons when the outcome is `cannot_confirm` | `ChatWidget.jsx` |

If PostgreSQL is down, the customer gets an error and not the answer, so no answer is given without
being saved.

## Test Cases

In `backend/tests/test_chat.py`. Each must fail before the fix:

- An expired chat with an open connection: a new `session`, then an answer.
- A message while waiting for a person is saved, with private data hidden.
- The database fails during a turn: `error`, and the next question works.
- The clean-up of quiet chats does not raise when the database is down.

All four failed before the fix and pass after it (178 tests in total).

The frontend has no automatic tests, so it was checked in Chromium with the real server, on
2026-12-08, by stopping PostgreSQL, Redis and the server during a chat:

| # | Result |
|---|---|
| 1, 2, 3, 5 | Work as expected |
| 4 | The attempts now count up to 5 of 5, and the chat recovers by itself. The "Offline" text after that was not seen |
| 6 | Not seen: the test question got a set reply, not "I can't confirm that" |

## Files Affected

    backend/
      src/orion/chat.py
      tests/test_chat.py
    frontend/
      src/chatSocket.js
      src/components/ChatWidget.jsx

## References

[F005](../features/F005-live-chat-websocket.md)
