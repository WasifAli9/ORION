---
fix: ORION can give the fee of the wrong card
status: review
priority: P0
component: backend
story: ""
owner: "@Hassamra800"
created: 2026-12-09
updated: 2026-12-09
depends_on: [F002-ingest-bahl-knowledge-base]
---

# ORION can give the fee of the wrong card

## In plain terms

Asked for credit card fees, ORION said a Platinum card costs Rs. 8,000 a year. That is the fee for a
**supplementary** card. The normal (primary) card costs Rs. 20,000.

The fee schedule has two tables that look the same, with a bold title above each. When ORION cuts the
document into pieces, it drops those titles, so the AI cannot tell the tables apart. The number check
does not catch it, because both numbers are in the documents.

91 tables in 7 documents have such a title; 72 of them are in the schedules of charges.

```mermaid
flowchart LR
    D[Bold title above a table] --> N[While loading: make it<br/>a real heading] --> C[The cutter keeps headings] --> A[The AI knows which table it reads]
```

## Summary

**Steps to reproduce:** ask "tell me about credit cards", then "What are the annual fees of the credit
cards?" (2026-12-08).

**Expected:** 20,000 / 8,000 / 5,600 for primary cards, with supplementary cards named separately.

**Actual:** 8,000 / 3,700 / 2,400, without saying "supplementary".

## Fix

| # | Change | File |
|---|---|---|
| 1 | A bold line directly above a table becomes a heading, for that table only. The cutter and the bank's files do not change | `title_tables()` in `ingest.py` |
| 2 | A table piece is named after its own section, so the search finds it ("Credit Card > Replacement Fee") | `section_of()` in `ingest.py` |
| 3 | The AI reads 30 passages per topic, as in Orion-3 (was 5) | `config.py`, `retrieval.py` |

**Why Orion-3 was right without the titles:** its models are the same as ORION's, but its settings give
the AI 30 passages per topic. Among them is a third table that says "Primary" and "Supplementary". ORION
used 5, the default in Orion-3's code.

Six questions, five times each (2026-12-09):

| Setup | Right answers | Search and writing, P50 |
|---|---|---|
| Orion-3: 30 passages, no titles, meaning-only search | 25 of 30 | 3.5 s |
| ORION with titles, 5 passages | 19 of 30 | 2.7 s |
| ORION with titles, 10 passages | 19 of 30 | 3.4 s |
| ORION with titles, 15 passages | 22 of 30 | 3.4 s |
| **ORION with titles, 30 passages** | **24 of 30** | 3.6 s |

All card fee answers were right in every row. The Roshan Digital Account question was wrong every time,
in Orion-3 too (see `known-issues.md`). One locker answer gave the Islamic banking fees.

Later that day ORION also took over Orion-3's search (F007). Then all 40 answers to 8 fee questions were right.

**Stored again (owner approved):** the 7 documents with lost titles. Change 2 is stored only for the main
schedule of charges and the documents loaded later. The next full run of `data_ingestion.py` updates
33 more files, for a few cents.

## Test Cases

- Two tables with the same columns and different bold titles: each piece contains its own title.
- With the stored documents: the question above gives the primary fees.

## Files Affected

`backend/src/orion/` (`ingest.py`, `retrieval.py`, `config.py`), `backend/tests/` (`test_ingest.py`, `test_retrieval.py`)

## References

[F002](../features/F002-ingest-bahl-knowledge-base.md)
