---
feature: Ingest the Bank AL Habib knowledge base
status: draft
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
`schedule_of_charges` or `deposit`. This is called ingestion. Paused by the owner for now.

```mermaid
flowchart LR
    D[157 documents in<br/>backend/data/bahl_kb] --> C[Cut into chunks<br/>512 tokens]
    C --> E[Turn into search vectors<br/>meaning + keywords]
    E --> Q[Store in Qdrant<br/>labelled by chapter]
```

If this goes wrong, searches find nothing or the wrong chapter, and every answer becomes
"I can't confirm that".

## Summary

`ingest_directory()` in `backend/src/orion/ingest.py` is built and tested. A first run stored
71 chunks (`about_us` only), then ran out of memory on a 549 KB branch-list file; embedding
now runs in batches of 32. Searches in the other 14 chapters return
nothing because nothing is stored for them; B001 is not the cause. Check progress with
`uv run python scripts/check_topics.py --stored`.

## Acceptance Criteria

- [ ] B001 fixed first. It is easiest while almost nothing is stored.
- [ ] Old partial collection `orion_kb` deleted, then all 15 chapters ingested.
- [ ] A test search in each chapter returns passages from that chapter.

## Test Cases

- Test: search "debit card annual fee" in `schedule_of_charges` returns the fee table chunk.
