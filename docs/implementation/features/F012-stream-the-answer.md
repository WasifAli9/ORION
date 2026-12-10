---
feature: Show the answer line by line
status: in-progress
release: "0.1"
priority: P1
component: backend, frontend
story: ""
owner: "@Hassamra800"
created: 2026-12-10
updated: 2026-12-10
depends_on: [F005-live-chat-websocket, F007-clear-answers]
---

# Show the answer line by line

## In plain terms

Today the customer sees only three dots until the whole answer is ready, about 5 seconds for half
the questions and up to 9.7 seconds for the slowest 5%.

Now ORION shows each line of the answer as soon as the AI has written it and the line has passed the
number check. The full answer takes as long as before. Measured on 15 questions, the first line arrives
0.27 s earlier for half of them and up to 3 s earlier on long answers. Short answers are often a single line.

A line with a number that is not in the documents is **never shown**. ORION stops showing lines,
rewrites the answer once (as before, ADR-0003), and the checked answer replaces what was on screen.

If this went wrong, a customer would see a wrong fee for a moment, or the same answer twice.

```mermaid
flowchart TD
    W[AI writes the answer] --> L{A line is finished}
    L --> C{Every number in the line<br/>found in the documents?}
    C -- yes --> S[Show the answer so far]
    S --> W
    C -- no --> H[Stop showing lines]
    H --> R[Rewrite once, then check again]
    W -- done --> F[Final answer replaces the lines shown]
    R --> F
```

## Summary

`FoundryLLM.stream()` (`llm.py`) asks Azure for the reply in pieces; the backup address is asked when no
first piece arrives in 4 s. `RAGPipeline._stream()` (`pipeline.py`) checks each finished line with
`verify_answer` and calls `on_text` with the answer so far. `chat.py` sends it as a `partial` event. The
widget shows one changing message and replaces it with the final `answer` (or hand-over). Only the first
draft streams; the retry, cached answers and fixed replies do not. A new step `FirstLineTime` is timed.
The code comes from the earlier attempt kept in the git stash "streaming and answer cache" (its cache part is not used; F010 replaced it).

## Acceptance Criteria

- [x] Checked lines reach the customer before the answer is finished.
- [x] A line with a number not in the documents is never shown; the rewritten answer is final.
- [x] The chat sends `ack, typing, partial, answer` in that order.
- [x] A customer who leaves mid-answer does not stop the answer from being saved.
- [ ] Tried in the browser with the real AI: lines appear one by one, no answer shown twice.
- [x] Time to the first line measured on 15 new questions: `docs/perf/2026-12-10-streaming-and-clarifying.md`.

## Test Cases

`backend/tests/test_pipeline.py`: `test_checked_lines_are_shown_before_the_answer_is_finished`,
`test_a_line_with_a_wrong_number_is_never_shown`.
`backend/tests/test_chat.py`: `test_the_answer_so_far_is_sent_before_the_answer`.

## Not in this ticket

| Left out | Why |
|---|---|
| Streaming the rewritten answer | Rare (1 in 72 replies); the customer already sees the checked lines |
| Word-by-word display | A line is the smallest piece whose numbers can be checked |

## Files Affected

    backend/
      src/orion/llm.py
      src/orion/pipeline.py
      src/orion/chat.py
      tests/test_pipeline.py
      tests/test_chat.py
    frontend/
      src/components/ChatWidget.jsx
    docs/api-contract.md

## Estimated Effort

S
