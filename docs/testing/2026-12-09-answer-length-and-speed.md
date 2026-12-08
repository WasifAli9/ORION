# Shorter answers and speed, 2026-12-09

## In plain terms

Very slow replies became rarer, and greetings are instant. A normal question still takes about
5 seconds. Every bank answer in this test now has its sources saved for the admin.

## Results

14 questions, each asked twice (28 replies): the 11 in `backend/eval/first_real_questions.txt`, plus
"hlo", "tell me about the debit cards" and "tell me about credit cards".

| | Before | After |
|---|---|---|
| P50 (half were faster) | 5.4 s | **5.0 s** |
| P90 | 8.1 s | **6.2 s** |
| Slowest | 9.6 s | **6.4 s** |
| "hlo" | 3.2 and 4.7 s | **0.0 s** |
| "tell me about the debit cards" | 9.6 and 8.1 s | **5.2 and 4.7 s** |
| Bank answers with a source | 17 of 22 | **22 of 22** |
| Calls to the backup address | 2 | 14 |

In a longer chat in the browser, bank questions took between 4.7 and 8.1 seconds. Azure's speed changes
from minute to minute, so small differences mean little.

**Later the same day: 30 passages per topic instead of 5 (B004).** Same 14 questions, twice: P50 5.3 s,
P90 6.4 s, slowest 7.9 s. Answers are more often right, and replies are about 0.3 seconds slower.

**Last run of the day: ORION with Orion-3's search, against the live Orion-3.** Five questions, three times
each, both on the same laptop. ORION was called directly, Orion-3 through its API.

| | Orion-3 | ORION |
|---|---|---|
| P50 | 8.4 s | **5.1 s** |
| P90 | 10.8 s | **6.7 s** |
| Slowest | 13.2 s | **10.8 s** |

With the same setup, 8 questions about card, locker and cheque book fees were asked 5 times each, in English,
Urdu and Roman Urdu. All 40 answers were right and had a source.

Nobody checked every answer by hand. One wrong fee was found in the browser and fixed
([B004](../implementation/bugs/B004-table-titles-lost.md)).

## Conditions

One run before and one after, on the developer's laptop, each question as a new chat with a 7-second
pause. `gpt-4.1-mini` for both AI calls. The bullet rule was tightened, and the sources reminder and
name replies were added, after the "after" run.

## Run it again

`cd backend && uv run python scripts/chat_cli.py --separate < eval/first_real_questions.txt`

The measurement used a throwaway script with the same pipeline, which added the pauses.
