# First real questions, 2026-12-07

## In plain terms

This was the first time ORION answered questions from the bank's real documents with a real AI.
The answers mostly work, but they are **too slow**, and **some answers show no source**.

## Results

11 questions: 9 about the bank, one the documents cannot answer, and one greeting.

| What we checked | Result |
|---|---|
| Bank questions answered with a source | 7 of 9 |
| Bank questions answered **without** a source | 2 of 9 (one Roman Urdu, one Urdu) |
| Question the documents cannot answer | ORION said it does not know |
| Greeting | Correct |
| Answers that failed the number check | 0 |

Nobody has checked the answers by hand against the bank's documents yet. The number check only
proves that each number appears in the passages used.

**Known wrong answer:** for a Roshan Digital Account, ORION listed the documents for the Roshan
Digital *Business* Account.

## Speed

| | Seconds |
|---|---|
| Fastest | 7.6 |
| P50 (half were faster) | 19.8 |
| Slowest | 97.6 |

There are too few questions for a useful P90 or P95. Choosing the chapters (AI call 1) took between
2.3 and 91.8 seconds, the search 2.1 to 10.1, and writing the answer 1.2 to 15.2. One call could
not connect to the main Azure endpoint and used the backup. The cause of the delays is not known:
it can be the internet connection or the Azure account.

## Speed after the fix, same evening

The same 11 questions, asked twice (22 answers), with a 7-second pause before each one, like a
customer who reads and types. The network was better than in the first run above, so compare only
the columns here.

| Seconds | Before | After |
|---|---|---|
| P50 (half were faster) | 8.0 | **5.1** |
| P90 | 10.7 | **6.9** |
| Slowest | 11.7 | **7.1** |
| Choosing the chapters, P50 | 3.3 | 1.6 |
| Searching, P50 | 2.0 | 0.9 |
| Writing the answer, P50 | 2.2 | 2.6 |

What changed: connections to Azure stay open for 3 minutes instead of 5 seconds; a warm-up opens
them before the first question; and if Azure is silent for 2 seconds (search), 4 (choosing) or 7
(writing), the backup endpoint is asked too and the first reply wins. A backup call is paid for as
well. Models and prompts did not change.

## Conditions of the first run

One run on the developer's laptop, one question at a time, each as a new chat. Model
`gpt-4.1-mini` for both AI calls, `text-embedding-3-large` for search, 5 passages per chapter,
4,268 chunks stored in 15 chapters. Each question opened new connections to Azure, which adds some
time.

## Run it again

```bash
cd backend
docker compose up -d
uv run python scripts/chat_cli.py --separate < eval/first_real_questions.txt
```

The original run used a throwaway script with the same questions and the same pipeline.
