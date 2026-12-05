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
