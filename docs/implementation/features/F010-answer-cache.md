---
feature: Answer a repeated first question at once
status: review
release: "0.1"
priority: P2
component: backend
story: ""
owner: "@Hassamra800"
created: 2026-12-10
updated: 2026-12-10
depends_on: [F004-faster-replies, F007-clear-answers]
---

# Answer a repeated first question at once

## In plain terms

Every question cost the customer about 5 seconds, even when another customer had asked exactly the same
thing a minute before.

Now, when a customer's **first** question uses the same words as an earlier first question, ORION
gives the saved answer at once (0.00 s instead of about 5 to 8 s). Case, spaces and punctuation do not
matter. "Gold card fee" and "Platinum card fee" are different words, so they never share an answer.

Only answers that passed the number check and had a source are saved. Follow-up questions, and
questions with private data, are never answered from the saved list (the **answer cache**), because
their answer depends on what came before. Saved answers last one day, and storing the documents again
empties the list, so a changed fee is never repeated.

If this went wrong, a customer would see an answer to a different question, or an old fee after
the documents changed.

```mermaid
flowchart TD
    Q[First question in a chat] --> P{Private data<br/>in it?}
    P -- yes --> N[Normal answer, 2 AI calls]
    P -- no --> C{Same words<br/>answered before?}
    C -- yes --> H[Saved answer at once]
    C -- no --> N
    N --> V{Passed the number check<br/>and has a source?}
    V -- yes --> S[Save it for one day]
```

## Summary

`cache.py` keeps answers in Redis under `orion:answer:<sha256 of the words>`. `RAGPipeline.run()` looks
there after the hand-over and fixed-reply checks, and saves after a verified answer with sources.
`scripts/data_ingestion.py` clears the keys after storing documents. Same idea as Orion-3's cache, but
matched by words, not meaning (owner's choice, 2026-12-10), and in Redis instead of Neo4j.

## Acceptance Criteria

- [x] The same first question, written in another case or spacing, is answered with no AI call.
- [x] Follow-ups, questions with private data and answers that failed the check are not saved.
- [x] A greeting before the question still counts as the first question.
- [x] Storing the documents again removes every saved answer and nothing else.
- [x] Tried with the real AI and Redis: 7.81 s the first time, 0.00 s the second.

## Test Cases

`backend/tests/test_pipeline.py`: the four `cache` tests.

## Not in this ticket

| Left out | Why |
|---|---|
| Matching by meaning | Could give one card's fee for another card |
| A setting to switch it off | Nobody asked for it yet |
| Neo4j, as in Orion-3 | Owner kept Redis (2026-12-10): same speed, one service fewer to run and deploy |

## Files Affected

    backend/
      src/orion/cache.py (new)
      src/orion/pipeline.py
      scripts/data_ingestion.py
      tests/test_pipeline.py

## Estimated Effort

S
