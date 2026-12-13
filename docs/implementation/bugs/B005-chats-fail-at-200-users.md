---
fix: Chats fail when about 200 customers chat at the same time
status: draft
priority: P1
component: backend (api.py, Redis connection)
story: ""
owner: @Hassamra800
created: 2026-12-13
updated: 2026-12-13
depends_on: []
---

# Chats fail when about 200 customers chat at the same time

## In plain terms

ORION keeps each chat's short-term memory in Redis (a fast in-memory store). The server can open
at most 100 connections to Redis at once. When more than 100 chats need Redis at the same moment,
the extra ones do not wait their turn. They fail straight away, and the customer sees
"ORION cannot reach its memory just now. Please try again." Some chats are closed.

With 100 customers chatting at once, nothing failed. With 200, about 1 reply in 10 failed and
72 of 200 customers were disconnected.

```mermaid
flowchart LR
    A[Customer question] --> B{Free Redis connection?<br/>at most 100}
    B -- yes --> C[Chat continues]
    B -- no --> D[Fails at once:<br/>'cannot reach its memory']
```

## Summary

**Steps to reproduce:**

1. Start PostgreSQL, Redis and Qdrant: `cd backend && docker compose up -d`.
2. Start the API with fake AI (no Azure calls): `uv run python scripts/mock_load_test.py serve`.
3. In a second terminal: `uv run python scripts/mock_load_test.py run --users 200 --turns 3`.

**Expected:** All 600 questions get an answer. Under load, replies get slower but none fail.

**Actual:** 384 replies arrived out of 600; 59 were the "cannot reach its memory" error; 72 users
were disconnected. The log shows `MaxConnectionsError: Too many connections`.

**What we found:** the Redis client is created in `backend/src/orion/api.py:35` without a pool
size. The installed `redis` library (8.2) defaults to 100 connections and raises
`MaxConnectionsError` when they are all busy instead of waiting. The Redis server itself allows
10,000 clients, so the limit is on ORION's side.

## Fix

<!-- Root cause and the change, with file paths. -->

## Test Cases

<!-- A test that fails before the fix and passes after. -->

## Files Affected

<!-- Files created or modified, grouped by service. -->

## References

- Load test report: `/home/hassam/Desktop/FYP/testing dataset/2026-12-13-mock-load-test.md`
- Load test script: `backend/scripts/mock_load_test.py`
