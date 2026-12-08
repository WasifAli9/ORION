---
feature: Clear answers from ORION
status: review
release: "0.1"
priority: P0
component: cross-service
story: ""
owner: "@Hassamra800"
created: 2026-12-09
updated: 2026-12-09
depends_on: [F005-live-chat-websocket]
---

# Clear answers from ORION

## In plain terms

The owner asked for four things on 2026-12-08. The assistant is called ORION everywhere. The chat opens
with a new greeting. Answers look clean, without marks such as `###`. Replies come faster.

```mermaid
flowchart TD
    Q[Customer message] --> G{Only a greeting, or<br/>asks ORION's name?}
    G -- yes --> F[Instant fixed reply, no AI]
    G -- no --> A[Two AI calls and the number check]
    A --> S[Complete answer of normal length,<br/>with bullets and tables]
    S --> W[Chat box shows headings, lists,<br/>tables and links properly]
```

If this goes wrong, customers see raw marks, or an answer leaves out something they needed.

## Summary

| Part | Change | File |
|---|---|---|
| Name | The only change to the bank's prompt file (F001) | `bahl_prompts.py` |
| Greeting | "Hello! I am ORION. How can I assist you with your Bank AL Habib needs today?", also in Urdu | `i18n.js` |
| Look | `react-markdown` and `remark-gfm` replace the home-made reader, which did not know headings, inner lists, numbered lists or links. Raw HTML and images are not shown | `chatText.jsx`, `index.css` |
| Format | The bank's own prompt, as in Orion-3. ORION's extra format rule was removed (owner, 2026-12-09), because it made answers worse | `prompts.py` |
| Speed | Instant replies; the backup Azure address is asked after 2 seconds (was 4) and 4 seconds (was 7) | `prompts.py`, `pipeline.py`, `llm.py` |
| Like Orion-3 | Search by meaning only (ADR-0002). Temperature 0.7 for writing. Numbers are checked against all passages the AI read (ADR-0003) | `pipeline.py` |
| Sources for the admin | A reminder after the question. Earlier answers in a chat have no `SOURCES:` line, and the AI copied that | `prompts.py`, `pipeline.py` |

## Acceptance Criteria

- [x] The old name is gone from the code and documents.
- [x] No raw Markdown marks in the browser, in English and Urdu, light and dark, desktop and phone width.
- [x] A greeting and "What is your name?" are answered without an AI call.
- [x] Speed measured before and after ([report](../../testing/2026-12-09-answer-length-and-speed.md)).
- [x] Every bank answer in a longer browser chat has its sources (6 of 6, and 40 of 40 fee answers later).
- [ ] The owner likes the new answers.

## Test Cases

`test_pipeline.py` and `test_prompts.py`: instant replies make no AI call; a greeting with a question
still does; the sources reminder reaches the AI; the bank's prompt file has the
expected hash.

## Known limits

- Answers need `FOUNDRY_GENERATION_MAX_TOKENS=1024` in the settings file, or long ones are cut off.
- Lists of products can miss an item, and a feature can be given to the wrong product.
- A normal question still takes about 5 seconds, because it needs two AI calls.
- The backup address was asked 14 times in the measurement, against 2 before. Each one is a paid call.

## Estimated Effort

M
