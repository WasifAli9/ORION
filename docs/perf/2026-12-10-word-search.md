# Search by meaning only, or by meaning and words together (2026-12-10)

## The point

- **Search alone: a tie.** On 10 questions that name a product, the right document was in the top 5 for
  8 of 10 in both modes.
- **Full answers: word search was not worse, and better on the two F007 questions.** The debit-card list named
  6, 3 and 7 of 9 cards with words, against 0, 4 and 6 with meaning only. The locker fee was quoted correctly
  (PKR 7,500 small, PKR 9,500 medium) in 2 of 3 tries with words, 0 of 3 with meaning only.
- **The sample is small (3 tries each), so this is a hint, not proof.** `SEARCH_MODE` stays `dense` until the
  owner decides.

This uses a different way of combining the two lists than F007 did. F007 sorted the meaning results again by
matching words, which dropped the card list to 2.9 of 10. Now Qdrant merges the two ranked lists (rank fusion,
"RRF"): a passage near the top of either list moves up.

## Conditions

- 2026-12-10, from `backend/`, real stored documents (157 files, 15 topics), Azure `text-embedding-3-large`
  for meaning and the stored BM25 vectors for words. 30 passages per topic.
- Part 2 uses the real AI (`gpt-4.1-mini`), no answer cache, 3 tries per question per mode.
- **Caveat:** the clarifying-question rule (F013) was on. "Tell me about the debit cards" is a broad question,
  so some tries in both modes may have asked a question instead of listing cards (the 0). Counting is by card
  name words: freelancer, signature, platinum, gold, silver, unionpay, woman, remit, classic.
- Command: `uv run python scripts/compare_search.py`

## Part 1: search only (10 questions)

| | Meaning only | Meaning and words |
|---|---|---|
| Right document in the top 5 | 8 of 10 | 8 of 10 |
| Rank of the first right passage | 1, 1, 1, 2, 1, –, 1, 1, 1, – | 1, 1, 1, 1, 1, –, 1, 1, 2, – |

"–": not found in 30 passages in either mode (Roshan Digital Account under `digital`, Raast under `banking`).
The topic given in the script is probably wrong for these two, not the search.

## Part 2: full answers (3 tries each)

| Question | Meaning only | Meaning and words |
|---|---|---|
| "tell me about the debit cards": cards named, of 9 | 0, 4, 6 | 6, 3, 7 |
| "What is the annual locker fee?": correct fee quoted | 0 of 3 | 2 of 3 |
