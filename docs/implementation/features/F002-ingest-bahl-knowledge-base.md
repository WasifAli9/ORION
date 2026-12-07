---
feature: Ingest the Bank AL Habib knowledge base
status: review
release: "0.1"
priority: P0
component: backend
story: ""
owner: "@Hassamra800"
created: 2026-12-05
updated: 2026-12-07
depends_on: [B001-qdrant-server-older-than-client]
---

# Ingest the Bank AL Habib knowledge base

## In plain terms

Before ORION can answer, the bank's 157 documents must be cut into short pieces (chunks) and
stored in the search database (Qdrant), each labelled with its chapter, such as
`schedule_of_charges` or `deposit`. This is called ingestion. Done on 2026-12-07.

```mermaid
flowchart LR
    D[157 documents in<br/>backend/data/bahl_kb] --> C[Cut into chunks<br/>512 tokens]
    C --> E[Turn into search vectors<br/>meaning + keywords]
    E --> Q[Store in Qdrant<br/>one collection per chapter]
```

If this goes wrong, searches find nothing or the wrong chapter, and every answer becomes
"I can't confirm that".

## Summary

`backend/scripts/data_ingestion.py` follows the Bank AL Habib prototype (Orion-3): one Qdrant
collection per chapter (`bahl__schedule-of-charges`), chunks of 512 tokens with a 20-token overlap,
and Azure embeddings (`text-embedding-3-large`). Changes from the prototype:

- Running it again skips unchanged files and replaces changed ones, instead of leaving old chunks.
- It also stores keyword vectors (ADR-0002) and the source: title, section and web page.
- Small batches and retries, because the prototype hit the Azure rate limit on the fee schedule.

**Result, 2026-12-07:** 157 documents, 4,268 chunks, 15 chapters, 0 failed files, 429 seconds.

## Acceptance Criteria

- [x] B001 fixed first.
- [x] All 15 chapters ingested.
- [ ] A test search in each chapter returns passages from that chapter.

## Test Cases

- Test: search "debit card annual fee" in `schedule_of_charges` returns the fee table chunk.
