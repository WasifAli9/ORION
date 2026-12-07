# ORION Chat API Contract (v0.1, chat demo)

Agreed shapes between `frontend/` and `backend/`. Change this file first, then both sides.
The answer shape matches what `frontend/src/demoEngine.js` returns today, so replacing
`previewReply()` with the WebSocket client needs no widget changes.

## Customer chat: `WS /ws/chat?conversation_id=<uuid>`

Omit `conversation_id` to start a new conversation; the server replies with `session`.

### Client → server

```json
{ "type": "message", "client_id": "c-123", "text": "What is the late fee?", "locale": "en" }
{ "type": "human_request" }
{ "type": "end" }
```

`client_id` lets the server ignore a resend after a reconnect (FR2.7 / FE-6). `text` is 1–1,000 characters (FR2.1).

### Server → client

```json
{ "type": "session", "conversation_id": "uuid" }
{ "type": "ack", "client_id": "c-123", "intent": "billing", "sentiment": "neutral" }
{ "type": "typing" }
{ "type": "answer", "id": "m-456", "text": "A late fee of Rs 150 ...",
  "sources": [{ "title": "Fee Schedule 2026", "section": "Billing > Late payment", "page": 4, "url": null }],
  "claimsChecked": 2, "outcome": "verified" }
{ "type": "escalated", "trigger": "explicit_request", "case_id": "uuid" }
{ "type": "operator_message", "text": "Hello, I have the summary of this chat." }
{ "type": "closed" }
{ "type": "error", "message": "..." }
```

`section`, `page` and `url` (the web page the document came from) can be `null`.
`outcome` is `verified`, `retried_verified`, `cannot_confirm` (honest abstention, FR2.8) or `small_talk`.
`ack` carries the intent and sentiment of the customer's own message (FR2.12).

## Operator: `WS /ws/operator` (admin password required)

Server → operator: `{ "type": "new_case", "case": {...} }`, `{ "type": "customer_message", "conversation_id": "...", "text": "..." }`
Operator → server: `{ "type": "reply", "conversation_id": "...", "text": "..." }`

## REST

| Method and path | Body / result |
|---|---|
| `POST /api/documents` | multipart `file` (PDF or MD, ≤ 20 MB) → `{ id, status: "Processing" }` |
| `GET /api/documents` | `[{ id, title, file_type, size_bytes, status, chunk_count, uploaded_at, error }]` |
| `DELETE /api/documents/{id}` | `204` |
| `GET /api/conversations?from=&to=&status=` | list |
| `GET /api/conversations/{id}` | conversation + messages with `sources`, `verification`, `timings` |
| `GET /api/escalations?status=` | list |
| `POST /api/escalations/{id}/accept` | `{ operator_name }` |
| `POST /api/escalations/{id}/resolve` | `{ resolution_note }` |
| `GET /health` | `{ status: "ok" }` |
