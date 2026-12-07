---
feature: Use the Bank AL Habib prompts unchanged
status: draft
release: "0.1"
priority: P0
component: backend
story: ""
owner: "@Hassamra800"
created: 2026-12-05
updated: 2026-12-07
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
from the bank's documents, with the sources shown under each answer.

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

## Still open

- **The assistant's name.** The BAHL file calls the assistant DigiMate. Used unchanged, ORION
  introduces itself as DigiMate.
- **The no-answer reply.** The BAHL file gives the helpline when it has no answer. ORION's
  hand-over rules look for ORION's own "can't confirm" wording, so the pipeline must recognise
  the BAHL reply too.

## Acceptance Criteria

- [ ] The BAHL prompt file in ORION is byte-for-byte identical to the Orion-3 original.
- [ ] Classification returns two chapters from the 15 in `bahl_query_engine.json`.
- [ ] Answers end with a `SOURCES:` line that `citations.py` can read.
- [ ] `uv run pytest` and `uvx ruff check .` pass.

## Technical Approach

Restore the uncommitted prompt rewrite (`prompts.py`, `pipeline.py`, `config.py`,
`.env.example`) to the last commit, add the original file, provide what its imports need,
then rewire the pipeline. The exports used: `BASE_SYSTEM_PROMPT`, `CONTEXT_INSTRUCTIONS`,
`build_classification_prompt()`, `HARDCODED_RESPONSES`, `CONTENT_FILTER_RESPONSE`.

## Dependencies

Foundry API keys for a live test (see `docs/known-issues.md`).

## Test Cases

### Unit Tests

- Test: the copied file matches the original
  - Expected: identical bytes (hash compare)
- Test: the classification prompt lists the 15 chapters and the three routing chapters
- Test: the answer prompt plus the sources rule makes the pipeline cite and check numbers
  (fake LLM, as in `tests/test_pipeline.py`)

## Plain language

See `AGENTS.md` → Documentation.
