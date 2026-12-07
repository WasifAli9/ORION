---
fix: The Qdrant server version is too old for the Qdrant client
status: done
priority: P1
component: backend
story: ""
owner: "@Hassamra800"
created: 2026-12-05
updated: 2026-12-07
depends_on: []
---

# The Qdrant server version is too old for the Qdrant client

## In plain terms

ORION's search database (Qdrant) runs as a server in Docker, and ORION talks to it through a
client library. The two are too far apart in version, and the client prints a warning. Searches
still work today, but mixed versions are not supported and could break later.

## Summary

- **Steps to reproduce:** start `docker compose up -d qdrant`, run any `Retriever.search()`.
- **Expected:** passages come back.
- **Actual:** the client warns "Qdrant client version 1.20.0 is incompatible with server
  version 1.12.4". Passages do come back.
- **Correction (2026-12-07):** this ticket first blamed the versions for empty topic searches.
  Only `about_us` is stored (71 chunks), and a search limited to `about_us` works. The empty
  searches were in topics with nothing stored.

## Fix

Change the image in `backend/docker-compose.yml` from `qdrant/qdrant:v1.12.4` to a server
version within one minor version of the installed client (or pin `qdrant-client` to match
the server), then rerun the search check.

**Done 2026-12-07:** the image is `qdrant/qdrant:latest` (1.20.3 today), on a new empty volume. The
version warning is gone. The old volume `backend_qdrant_data` (71 chunks) is kept as a backup.

## Test Cases

- A search after ingesting one file returns at least one passage, and no version warning.

## Files Affected

`backend/docker-compose.yml` (and possibly `backend/pyproject.toml`).

## References

F002-ingest-bahl-knowledge-base.
