# ORION Chat API Contract (v0.1, chat demo)

Agreed shapes between `frontend/` and `backend/`. Change this file first, then both sides.

| Part | State |
|---|---|
| `WS /ws/chat` | Built (F005), except `operator_message` |
| `GET /health` | Built |
| `WS /ws/operator` and everything under `/api/` | Planned |

## Customer chat: `WS /ws/chat?conversation_id=<uuid>`

Omit `conversation_id` to start a new conversation; the server replies with `session`.

### Client → server

```json
{ "type": "message", "client_id": "c-123", "text": "What is the late fee?", "locale": "en" }
{ "type": "human_request", "client_id": "c-124" }
{ "type": "end" }
```

`client_id` lets the server ignore a resend after a reconnect (FR2.7 / FE-6). `text` is 1–1,000 characters (FR2.1). The server does not check the `client_id` of a `human_request` yet.

### Server → client

```json
{ "type": "session", "conversation_id": "uuid" }
{ "type": "ack", "client_id": "c-123" }
{ "type": "typing" }
{ "type": "answer", "id": "m-456", "text": "A late fee of Rs 150 ...",
  "claimsChecked": 2, "outcome": "verified", "intent": "billing" }
{ "type": "escalated", "trigger": "explicit_request" }
{ "type": "operator_message", "text": "Hello, I have the summary of this chat." }
{ "type": "closed" }
{ "type": "error", "message": "..." }
```

**Customers never receive sources.** They are saved with each message, for the admin panel only.
`outcome` is `verified`, `retried_verified`, `cannot_confirm` (honest abstention, FR2.8), `small_talk`, or `fixed`.
`ack` only confirms that this `client_id` was accepted, so a reconnect does not send it again. It has no sentiment. The intent is the chosen chapter and travels on `answer`, because it is known only after the first AI call. `escalated` has no `case_id` until a person can take the chat.

## Operator: `WS /ws/operator` (planned, admin password required)

Server → operator: `{ "type": "new_case", "case": {...} }`, `{ "type": "customer_message", "conversation_id": "...", "text": "..." }`
Operator → server: `{ "type": "reply", "conversation_id": "...", "text": "..." }`

## REST

| Method and path | Body / result |
|---|---|
| `POST /api/documents` | multipart `file` (PDF or MD, ≤ 20 MB) → `{ id, status: "Processing" }` |
| `GET /api/documents` | `[{ id, title, file_type, size_bytes, status, chunk_count, uploaded_at, error }]` |
| `DELETE /api/documents/{id}` | `204` |
| `GET /api/conversations?from=&to=&status=` | list |
| `GET /api/conversations/{id}` | admin only: conversation + messages with `sources` (`title`, `section`, `url`; the last two can be `null`), `verification`, `timings` |
| `GET /api/escalations?status=` | list |
| `POST /api/escalations/{id}/accept` | `{ operator_name }` |
| `POST /api/escalations/{id}/resolve` | `{ resolution_note }` |
| `GET /health` | `{ status: "ok", app: "<APP_NAME>" }` |
