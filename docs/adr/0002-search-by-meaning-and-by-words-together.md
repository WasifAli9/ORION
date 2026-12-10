---
status: accepted
---

# Search looks for meaning and for exact words together

ORION finds passages in two ways at the same time and merges the results:

- **by meaning**: a small local model turns text into numbers so that "late fee" also finds
  "charges for paying after the due date";
- **by exact words**: a keyword score (BM25) that rewards rare words such as "Fibre 50".

All documents live in one Qdrant collection. Each chunk is labelled with its topic, and the
search is limited to the topics the classification picked. A final step moves passages that
contain the question's rare words to the top.

```mermaid
flowchart LR
    Q[Search question] --> M[Search by meaning]
    Q --> W[Search by exact words]
    M --> F[Merge the two lists]
    W --> F
    F --> R[Move passages with the<br/>question's rare words up]
    R --> P[Top passages]
```

> **Changed on 2026-12-07 by the owner.** ORION now follows the Bank AL Habib prototype: **one Qdrant
> collection per topic**, and search by meaning uses Azure (`text-embedding-3-large`) instead of a
> local model. Searching by meaning and by words together has not changed. The Azure model reads
> whole chunks; the local one read only the first 256 tokens, which cut off 37% of them. The cost: each
> search needs the internet, and took 2.1 to 10.1 seconds on the first real questions. The text
> about one collection and local models describes the earlier choice.

## Why this is not obvious

Search by meaning alone is the usual choice and works well for ordinary questions. It is weak
on exact names and numbers: "Fibre 50" and "Fibre 100" mean almost the same thing to it, but a
customer asking for one must not get the price of the other. Our earlier prototypes ran into
exactly this with fee schedules and added extra code to fix it afterwards.

## Considered options

**Meaning only.** Simple. Rejected: mixes up products whose names differ by a word or a number.

**One collection per topic** (as in the prototypes). Rejected: harder to manage, and one search
cannot look across topics.

**Meaning and words together, one collection, topic as a label.** Chosen.

## Consequences

Both search models run locally, so search is free and fast (about 10 ms per search in our first
test). Keyword search is weaker for Urdu script than for English; meaning search still covers
Urdu. We must compare "meaning only" with "meaning and words" on the same test questions and
report the result.

## Amended by ticket F007 (2026-12-09)

The owner decided to search like Orion-3: **by meaning only**, 30 passages per topic, without sorting them
again by matching words. The comparison this ADR asked for, with the same stored documents and the AI
reading 60 passages:

| Question | Meaning only | Meaning and words |
|---|---|---|
| "How many debit cards": cards named, of 10 (8 tries) | 9.0 | 2.9 |
| Annual locker fee right (5 tries) | 5 | 4 |

Card fee answers were right with both. The word vectors are still stored, so this can be undone without
storing the documents again.

## Amended by ticket F014 (2026-12-10)

Search by words is back as an option, `SEARCH_MODE=hybrid`, and **off by default** (`dense`), so the F007
choice stands until the owner decides. It merges the two lists differently from F007: instead of sorting the
meaning results again by matching words, Qdrant merges the two ranked lists (rank fusion, RRF). On the same
two questions, with 3 tries each: debit cards named 6, 3, 7 of 9 with words against 0, 4, 6 without; the
locker fee right in 2 of 3 against 0 of 3. Search alone tied, 8 of 10. See
[the report](../perf/2026-12-10-word-search.md). None of the earlier prototypes searched by words: their
"hybrid retriever" (Orion-1, 2, 4) is meaning search with year and file-name filters.
