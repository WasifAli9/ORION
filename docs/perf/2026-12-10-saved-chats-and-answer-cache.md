# Speed of saved chats, the number check and the answer cache

_Measured 2026-12-10. All figures are in seconds._

## In plain terms

Half of the answered questions took **4.75 seconds or less**; 9 in 10 took 8.5 seconds or less. Most of
the wait is the two AI calls. The number check costs almost nothing (0.02 s at most). It made ORION
write an answer again only once in 72 replies, which cost 2.8 s. The new answer cache answers a repeated
first question in 0.00 s instead of 7.8 s.

```mermaid
flowchart LR
    A[Question] --> C[Pick topic<br/>AI call 1<br/>P50 1.5 s]
    C --> R[Search<br/>P50 0.7 s]
    R --> G[Write answer<br/>AI call 2<br/>P50 2.4 s]
    G --> V[Number check<br/>0.0 s]
    V --> D[Reply<br/>total P50 4.75 s]
```

## 1. Replies saved from real chats

72 replies from 38 chats in the browser and test scripts, 8 to 10 December 2026, on the developer's
laptop. Spread for the 53 answered questions (verified, retried or cannot confirm):

| Step | n | P50 | P90 | P95 | Slowest |
|---|---|---|---|---|---|
| **Whole reply** | 53 | **4.75** | **8.53** | **9.67** | 14.2 |
| Pick the topic (AI call 1) | 49 | 1.54 | 2.11 | 2.92 | 4.24 |
| Search | 49 | 0.73 | 1.52 | 2.81 | 6.17 |
| Write the answer (AI call 2) | 49 | 2.36 | 4.26 | 4.91 | 6.18 |
| Number check | 49 | 0.00 | 0.02 | 0.02 | 0.02 |
| Second try after a failed check | 1 | 2.80 | | | |

| Outcome | Replies |
|---|---|
| Verified | 50 |
| Verified after a retry | 1 |
| Cannot confirm | 2 |
| Small talk | 10 |
| Fixed reply (goodbye and similar) | 5 |
| Handed to a person | 4 |

All 51 verified answers had a source for the admin.

**Conditions, and what makes these numbers less exact:**
- 47 replies used `gpt-4.1-mini`, 8 used `deepseek-v4.1-flash` from an earlier setting, and 17 needed no AI.
- 12 replies come from an earlier cache experiment that was later removed (its `Cache*` timings).
- Azure's speed changes from minute to minute, and the slowest replies used the backup address.
- The questions were not a fixed set, so compare later runs with the question set in `backend/eval/`.

## 2. Answer cache (F010)

One question, "What is the annual fee of the Visa Platinum debit card?", asked twice with the real AI and
Redis, each time as a new chat:

| Try | Time | Outcome | Sources |
|---|---|---|---|
| First | 7.81 | verified | 5 |
| Second, from the cache | 0.00 | verified | 5 |

The first try was slow because the main Azure address did not answer within 2 seconds. One question is
only a check that it works, not a measurement of how often the cache helps. That depends on how often
customers start a chat with the same words.

## Run it again

```bash
cd backend
uv run python scripts/latency_report.py     # section 1, no AI calls
```

Section 2 used a throwaway script: two calls of `RAGPipeline.run()` with the same question, then
`clear_answers()`.

## Earlier measurements

| Date | Result | Report |
|---|---|---|
| 2026-12-07 | Typical answer 8.0 s before F004, 5.1 s after | [first real questions](../testing/2026-12-07-first-real-questions.md) |
| 2026-12-09 | ORION P50 5.1 s against 8.4 s for the live Orion-3; 40 of 40 fee answers right | [answer length and speed](../testing/2026-12-09-answer-length-and-speed.md) |
| 2026-12-09 | 30 passages per topic instead of 5: 24 of 30 right instead of 19, 0.3 s slower | [B004](../implementation/bugs/B004-table-titles-lost.md) |
