# Retrieval and number-check benchmarks (2026-12-11)

## In plain terms

Two tests of quality that run automatically, with no person grading the answers:

1. **Does search find the right document?** We took 76 questions from the FAQ sections of the bank's
   documents. Each question appears in exactly one document, so that document is the right answer.
   Search by meaning puts the right document first for 84 in 100 questions. Search by meaning and
   words together does so for 88 in 100. Both find it somewhere in the 30 passages every time.
2. **Does the number check catch a wrong number?** We took 2,000 sentences with numbers from the
   documents, and changed one number in each. The check never stops a correct sentence by mistake in
   99 of 100 cases, but it lets about 1 in 3 changed numbers through. For money and percentages it
   catches 84 in 100.

## Search: right document found

76 FAQ questions from 29 documents (at most 3 per document), seed 3. Search runs inside the
document's own topic, as after AI call 1. 30 passages per search, as in a chat turn.

| Measure | Meaning only (`dense`, in use) | Meaning and words (`hybrid`, off) |
|---|---|---|
| Right document first (Hit@1) | 0.842 | **0.882** |
| In the first 3 (Hit@3) | 0.947 | **0.961** |
| In the first 5 (Hit@5) | 0.961 | **0.987** |
| In all 30 (Hit@30) | 1.000 | 1.000 |
| MRR@30 | 0.891 | **0.924** |
| Precision@5 (share of the first 5 from the right document) | 0.676 | **0.692** |
| Search time P50 / P95 | 0.58 / 1.03 s | 0.64 / 0.96 s |

Search by words adds about 0.06 s at P50 and is better on every measure. This supports switching
`SEARCH_MODE` to `hybrid` (see [2026-12-10 word search](2026-12-10-word-search.md)); the owner decides.

Limits: FAQ questions use the documents' own words, which favours search by words. Real customers'
questions are shorter and in Roman Urdu or Urdu too. Measured with the Azure embedding model against
the local Qdrant.

```bash
cd backend && uv run python scripts/retrieval_benchmark.py 100 3   # 76 questions qualify; writes eval/retrieval_results.json
```

## Number check: wrong numbers caught

2,000 sentences with numbers, seed 11. Each is checked against 30 passages of its topic (the real
passage plus 29 others): once as written (must pass) and once with one number changed (must be
caught). No AI calls.

| | Caught | Passed |
|---|---|---|
| Number changed | 1,345 | 638 |
| Sentence unchanged | 17 | 1,983 |

| Measure | Value |
|---|---|
| Precision (a stopped sentence really was wrong) | 0.988 |
| Recall (wrong numbers caught) | 0.678 |
| F1 | 0.804 |
| Accuracy | 0.836 |
| Recall on money and percentages (144 sentences) | **0.84** |

Most misses are addresses and codes such as plot or shop numbers ("PLOT#42BLOCK CCA, PHASE VI-C"):
the changed number happens to appear somewhere else in the 30 passages. This is the same weakness
as the open issue "a number passes if it appears in any retrieved passage" in
[known-issues](../known-issues.md). For fees, the number that matters, 16 in 100 changes still pass.

```bash
cd backend && uv run python scripts/verify_benchmark.py 2000   # seed 11; writes eval/verify_results.json
```
