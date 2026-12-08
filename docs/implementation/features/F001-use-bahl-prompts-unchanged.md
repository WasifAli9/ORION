---
feature: Use the Bank AL Habib prompts unchanged
status: in-progress
release: "0.1"
priority: P0
component: backend
story: ""
owner: "@Hassamra800"
created: 2026-12-05
updated: 2026-12-08
depends_on: []
---

# Use the Bank AL Habib prompts unchanged

## In plain terms

ORION needs instructions (prompts) that tell the AI how to understand a customer's question
and how to answer it. Bank AL Habib's chatbot already has well-tested prompts, written for
exactly the documents we answer from (`bahl_kb`). We will use that prompt file **word for word,
without changing it**, because ORION will serve Bank AL Habib. Later we will improve it for our
product.

What the customer sees: answers in the right language (English, Roman Urdu or Urdu), only
from the bank's documents. The sources are kept for the admin (F004).

If this goes wrong, the AI either answers from guesswork, ignores the bank's rules (for example
fees must come from the schedule of charges), or shows no sources.

```mermaid
flowchart LR
    Q[Customer question] --> C[AI call 1 uses the BAHL<br/>classification prompt]
    C --> S[Search the bank documents]
    S --> A[AI call 2 uses the BAHL<br/>answer prompt]
    A --> R[Sources rule added by ORION,<br/>outside the BAHL file]
    R --> V[Answer check, then reply]
```

## Summary

Copy `Orion-prototype/Orion-3/src/projects/bank_al_habib/config/prompts.py` into ORION as is,
and connect it to `backend/src/orion/pipeline.py`. The pipeline supplies what the file
expects (settings, chapter summaries) and adds ORION's sources rule after the file's text.

## Decisions (answered by the owner, 2026-12-07)

| Question | Answer |
|---|---|
| Where do the chapter summaries come from? | The same way as the prototypes: Redis, key `query_engine:bahl`. ORION has no bot builder, so it must write `backend/data/bahl_query_engine.json` to that key itself. |
| The BAHL file says "do not cite". May ORION add its sources rule after it? | Yes, sources are part of the product. Measure how often the `SOURCES:` line goes missing once AI keys exist. |
| May the file be committed to the public repository? | Yes. ORION is for Bank AL Habib, so its name and products may appear. This does not cover the bank's documents. |
| What does the assistant call itself? | ORION (owner, 2026-12-08). This is the only change to the bank's prompt file (F007). |

## Acceptance Criteria

- [x] The BAHL prompt file in ORION is identical to the Orion-3 original, except for the assistant's name.
- [x] The classification prompt lists the 15 chapters, read from Redis. Missing chapters stop the
      turn with an error instead of being hidden.
- [x] The bank's "I do not have that" reply counts as `cannot_confirm`, and "yes" after it hands
      the chat to a person.
- [x] Passages from both chosen chapters reach the answer.
- [x] `uv run pytest` and `uvx ruff check .` pass.
- [x] With real AI keys: classification returns two of the 15 chapters.
- [ ] With real AI keys: every answer from the documents has its sources, for the admin (F004).
      Measured 2026-12-07: 7 of 9 in the first run, 16 of 18 in the second, and 22 of 22 on 2026-12-09 after F007 ([first report](../../testing/2026-12-07-first-real-questions.md)).

## Technical Approach

`backend/src/orion/bahl_prompts.py` is the original file. `prompts.py` supplies the two modules
it imports and adds ORION's rules after its text. The AI ends each reply with a hidden line:
`SOURCES: 1, 3`, `SOURCES: none` (greeting) or `SOURCES: unavailable` (no answer), so ORION
recognises the bank's no-answer reply in any language. The helpline number in the bank's prompt
is allowed by the number check.

## Dependencies

None.

## Test Cases

### Unit Tests

- Test: the copied file matches the original
  - Expected: identical bytes (hash compare)
- Test: the classification prompt lists the 15 chapters and the three routing chapters
- Test: the answer prompt plus the sources rule makes the pipeline cite and check numbers
  (fake LLM, as in `tests/test_pipeline.py`)

## Plain language

See `AGENTS.md` → Documentation.
