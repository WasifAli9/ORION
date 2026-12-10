# Streaming and clarifying questions, first measurement (2026-12-10)

## The point

- **Streaming (F012) works, but saves less time than expected.** The first checked line reaches the
  customer only 0.27 s (P50) before the full answer. It helps long answers most: up to 3.05 s on a
  long card answer. Short answers are often one line, so the first line *is* the answer.
- **Clarifying questions (F013) work for broad questions.** With the firmer rule (taken from Orion-4),
  2 of 4 broad questions got one clarifying question; all 3 questions that named a product were
  answered directly. With the first, softer rule (from Orion-2), 0 of 9 questions got one.

## Conditions

- 15 questions, asked once each, from `backend/` on 2026-12-10, with the real AI (`gpt-4.1-mini` on Azure,
  `PASSAGES_PER_TOPIC=30`). No answer cache, so every question made both AI calls.
- "First line" = time from the question to the first `partial` the customer would see.
- Classification sometimes waited 2 s and asked the backup address too (the log shows "No reply after 2s").
- Command: `uv run python scripts/probe_streaming.py "<question>" ...`

## Speed (15 questions)

| | P50 | P90 | max |
|---|---|---|---|
| First line on screen | 4.92 s | 5.46 s | 6.68 s |
| Full answer | 5.14 s | 6.60 s | 8.43 s |
| Time saved by streaming | 0.27 s | 1.58 s | 3.05 s |
| Generation: start to first finished line | 2.15 s | 2.97 s | 4.19 s |

The first line takes about 2 s even after the AI starts. Most of it is the wait before Azure sends its first
word: it reads the prompt with up to 60 passages first. Classification and search take the other ~2.5 s.

## Clarifying questions

| Question | Softer rule (Orion-2) | Firmer rule (Orion-4) |
|---|---|---|
| What is the profit rate? | listed several products | **asked which product** |
| I want to open an account | listed account types | **asked Conventional or Islamic** |
| Tell me about the credit card | described all three cards | described all three cards |
| What is the account maintenance fee? | gave the Signature Account fee only | gave the Signature Account fee, then offered other types |
| Annual fee, AL Habib Mastercard Gold debit card | answered | answered |
| Profit rate, AL Habib Islamic savings account | answered | answered |

The firmer rule is in use. "Account maintenance fee" still picks one account without asking. That is the
case the rule is meant for, so more tuning is needed (see `docs/known-issues.md`).
