---
feature: Faster replies, and sources only for the admin
status: review
release: "0.1"
priority: P0
component: cross-service
story: ""
owner: "@Hassamra800"
created: 2026-12-07
updated: 2026-12-07
depends_on: [F001-use-bahl-prompts-unchanged, F002-ingest-bahl-knowledge-base]
---

# Faster replies, and sources only for the admin

## In plain terms

Two changes the owner asked for on 2026-12-07.

**Faster replies.** A customer waited about 8 seconds for a typical answer. Now it is about 5. ORION
used to hang up on Azure (the AI service) after 5 quiet seconds and call again for every question.
Now it stays on the line for 3 minutes. If Azure is silent for a few seconds, ORION also asks a
second Azure address (the backup) and uses whichever answers first.

**Sources only for the admin.** Customers no longer see which document an answer came from. ORION
still works it out for each answer, so the administrator can check it later in the admin panel.

```mermaid
flowchart LR
    Q[Customer question] --> M[Ask the main Azure address]
    M --> W{Reply within<br/>a few seconds?}
    W -- yes --> A[Use the reply]
    W -- no --> B[Ask the backup too]
    B --> F[Use the first reply]
    A --> C[Customer sees<br/>the answer only]
    F --> C
    A --> D[Admin can see<br/>the sources]
    F --> D
```

If this goes wrong, customers wait too long again, the Azure bill grows because the backup is asked
too often, or customers see document names.

## Summary

`azure_client()` in `llm.py` keeps connections alive for 180 seconds and limits a connection attempt
to 5 seconds. `first_success()` starts the backup call after an error or after a silent period.
`RAGPipeline.warm_up()` opens the connections before the first question. The widget and the API
contract no longer contain sources for customers.

## Acceptance Criteria

- [x] The same questions are measured before and after: P50 8.0 to 5.1 seconds, P90 10.7 to 6.9
      ([report](../../testing/2026-12-07-first-real-questions.md)).
- [x] A silent main address does not hold up the answer; a wrong key is still reported as an error.
- [x] Loading documents asks the backup only after an error, so nothing is paid for twice.
- [x] The widget and the landing page show no sources.
- [x] The API contract sends sources only to the admin.
- [ ] The server calls `warm_up()` when it starts. Comes with the live chat (WebSocket).
- [ ] The admin panel shows the sources. Comes with the admin panel.

## Technical Approach

| Call | Backup is asked after |
|---|---|
| Search (embeddings) | 2 seconds |
| Choosing the chapters (AI call 1) | 4 seconds |
| Writing the answer (AI call 2) | 7 seconds |

Prompts and models did not change. A backup call is a repeat of the same call, not a third step, so
ADR-0001 still holds.

**Difference from the SRS:** FR2.4 says the customer sees the document title and section under an
answer. The owner decided against it, so the SRS needs an update.

## Dependencies

F001 and F002.

## Test Cases

### Unit Tests

- Test: the main address is quick. Expected: the backup is never asked.
- Test: the main address hangs. Expected: the backup's reply is used.
- Test: the main address replies after the backup was asked. Expected: its reply still counts.
- Test: the warm-up runs while Azure is down. Expected: no error.

### Edge Cases

- Test: both addresses fail. Expected: the error is raised.
- Test: the key is wrong. Expected: an error at once, not hidden by the backup.

### Latency

- Scenario: the 11 questions in `backend/eval/first_real_questions.txt`, twice, with 7-second pauses.
- Expected: P50 and P90 lower than before.

## Files Affected

    backend/
      src/orion/llm.py, embeddings.py, pipeline.py
      scripts/chat_cli.py, data_ingestion.py
      tests/test_llm.py (new), tests/test_pipeline.py
    frontend/
      src/components/ChatWidget.jsx, HostPage.jsx, Icons.jsx
      src/demoEngine.js
    docs/
      api-contract.md

## Estimated Effort

S
