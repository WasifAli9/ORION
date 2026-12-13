# ORION Chat API Contract (v0.1, chat demo)

Agreed shapes between `frontend/` and `backend/`. Change this file first, then both sides.

| Part | State |
|---|---|
| `WS /ws/chat` | Built |
| `GET /health` | Built |
| `WS /ws/operator`, staff login, conversations, escalations, metrics, settings, knowledge search | Built |
| Document upload, inject, pause | Built |

## Customer chat: `WS /ws/chat?conversation_id=<uuid>`

Omit `conversation_id` to start a new conversation; the server replies with `session`.

### Client → server

```json
{ "type": "message", "client_id": "c-123", "text": "What is the late fee?", "locale": "en" }
{ "type": "human_request", "client_id": "c-124" }
{ "type": "resume_ai" }
{ "type": "callback", "phone": "042111000777", "preferred_time": "morning", "consent": true }
{ "type": "end" }
```

`client_id` lets the server ignore a resend after a reconnect (FR2.7 / FE-6). `text` is 1–1,000 characters (FR2.1). The server does not check the `client_id` of a `human_request` yet.

### Server → client

```json
{ "type": "session", "conversation_id": "uuid" }
{ "type": "ack", "client_id": "c-123" }
{ "type": "typing" }
{ "type": "partial", "text": "A late fee of Rs 150 is added" }
{ "type": "answer", "id": "m-456", "text": "A late fee of Rs 150 ...",
  "claimsChecked": 2, "outcome": "verified", "intent": "billing" }
{ "type": "escalated", "trigger": "explicit_request" }
{ "type": "operator_joined", "name": "Operator" }
{ "type": "operator_message", "text": "Hello, I have the summary of this chat." }
{ "type": "operator_left" }
{ "type": "wait_expired" }
{ "type": "received" }
{ "type": "resumed" }
{ "type": "callback_saved" }
{ "type": "closed" }
{ "type": "error", "message": "..." }
```

**Customers never receive sources.** They are saved with each message, for the admin panel only.
`outcome` is `verified`, `retried_verified`, `cannot_confirm` (honest abstention, FR2.8), `clarified` (ORION asked one
clarifying question, F013), `small_talk`, or `fixed`.
`partial` (F012) carries the answer so far, after each finished line that passed the number check. Each one replaces the
last; the `answer` or `escalated` event that follows replaces them all. Cached answers and fixed replies send no `partial`.
`ack` only confirms that this `client_id` was accepted, so a reconnect does not send it again. It has no sentiment. The intent is the chosen chapter and travels on `answer`, because it is known only after the first AI call. `escalated` has no `case_id`. The case is stored for staff. `received` means an operator already owns the chat and the customer's text was saved. `wait_expired` means nobody accepted before the wait limit. A callback is stored only when `consent` is true.

## Operator: `WS /ws/operator?token=<staff token>`

The token comes from `POST /api/staff/login`. A missing or bad token closes the socket.

Server → operator: `{ "type": "new_case", "case": { "id", "conversation_id", "trigger" } }`, `{ "type": "customer_message", "conversation_id", "text" }` (escalated handoff), `{ "type": "session_message", "conversation_id", "role", "text" }` (live AI or handoff turns), `{ "type": "session_upsert", "conversation_id" }`, `{ "type": "session_closed", "conversation_id" }`, `{ "type": "case_update", "case" }` (a case was resolved, handed back to ORION, ended or cancelled because the customer left; `case` has the same fields as in `GET /api/cases`)

`session_closed` is also sent when a quiet chat is closed, an operator ends a chat, or the customer ends it. After `return_to_ai` the server sends `case_update` and `session_upsert`.

Operator → server: `{ "type": "reply", "case_id", "text" }`, `{ "type": "return_to_ai", "case_id" }`, `{ "type": "end", "case_id" }`

## Staff REST

Bearer token required. Settings writes are administrator only.

| Method and path | Result |
|---|---|
| `POST /api/staff/login` | `{ token, role, email, name }` |
| `GET /api/staff` | administrator: `{ items }` of staff accounts (id, name, email, role, active) |
| `POST /api/staff` | administrator: create `{ name, email, role, password }` → `201` |
| `PATCH /api/staff/{id}` | administrator: update name, role, and/or active; cannot disable or demote the last active admin or yourself |
| `POST /api/staff/{id}/reset-password` | administrator: `{ password }` (min 8 characters) |
| `GET /api/conversations?from=&to=` | `{ items }` |
| `GET /api/conversations/{id}` | conversation, messages with sources, and the case if any |
| `GET /api/sessions/active` | open web chats within the idle TTL: channel, intent, duration, agent state, phase, preview |
| `GET /api/escalations?status=` | `{ items }` |
| `POST /api/escalations/{id}/accept` | first pending accept wins; the signed-in staff user (admin or operator) becomes owner — there is no separate operator portal |
| `POST /api/escalations/{id}/resolve` | `{ category, note }` |
| `POST /api/escalations/{id}/attempts` | `{ result }` is `completed`, `no_answer`, or `wrong_number` |
| `GET /api/metrics?from=&to=` | counts, daily totals, outcomes, intents, latency percentiles |
| `GET /api/knowledge/search?q=` | active passages from Qdrant |
| `GET /api/documents` | document list plus topic names; syncs on-disk KB files into the registry |
| `POST /api/documents` | multipart `file` + `topic` (PDF or MD, ≤ `MAX_UPLOAD_MB`) → `202` with status `Uploaded`; file saved only — not in search yet |
| `POST /api/documents/{id}/inject` | administrator → `202`, `Queued`: load into Qdrant (from `Uploaded`, `Paused`, or `Failed`) |
| `POST /api/documents/{id}/pause` | administrator → `200`, `Paused`: remove from Qdrant; file stays on disk |
| `GET /api/documents/{id}/chunks` | `{ version, items }`: chunk preview of the active version from Qdrant |
| `POST /api/documents/{id}/retry` | alias for inject (older clients) |
| `POST /api/documents/{id}/rollback` | form `version` → `202`, `Uploaded`: restores that file on disk; press Inject to load search |
| `DELETE /api/documents/{id}` | remove from Qdrant and from `KB_DIR`, mark Deleted, keep the record (`204`) |

Document `status`: `Uploaded` → Inject → `Queued` → `Processing` → `Active` or `Failed` (with `error`);
`Paused` (out of search); `Deleted`. On-disk sync still registers as `Active`. A version is
`Uploaded`, `Queued`, `Active`, `Paused`, `Archived` or `Failed`; the earlier version is archived only once
the new one is Active. Poll `GET /api/documents` to follow an inject. Inject, pause, replace-upload,
rollback (when leaving Active), and delete clear the answer cache.
| `GET /api/settings` and `POST /api/settings` | unresolved limit, wait seconds, idle minutes, unused negative streak |

After the retention period, message text and callback phone read `[removed]`, and summaries and case notes are empty.

## Not built

| Method and path | Body / result |
|---|---|
| _(none for knowledge upload)_ | Document upload and search are built |

## Health

`GET /health` returns `{ status: "ok", app: "<APP_NAME>" }`.
