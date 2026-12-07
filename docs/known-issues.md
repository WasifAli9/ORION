# Known Issues

Running log of open and recently fixed issues. Each entry: ticket id, one-line title, what
breaks for whom, and the fix (or "nothing implemented"), linking the ticket.

_Last updated: 2026-12-07._

## Open

- **No AI calls can run yet.** The Foundry API keys copied from the prototypes are encrypted,
  so `FOUNDRY_PRIMARY_API_KEY` is empty in `backend/.env`. Everything is tested with a fake AI
  only. Fix: add working keys to `backend/.env` (never commit them).
- **F001: the Bank AL Habib prompts are in use, word for word, but not tried with a real AI.**
  The bank's text says "do not cite", so the AI may leave out the sources line. Measure it with
  `scripts/smoke_test_foundry.py` once keys exist. The assistant calls itself DigiMate, while the
  website widget says ORION. See
  [`implementation/features/F001-use-bahl-prompts-unchanged.md`](implementation/features/F001-use-bahl-prompts-unchanged.md).
- **B001: the Qdrant server is too old for its client.** The client
  prints a warning. It did not cause the empty searches: those topics have nothing stored yet
  (checked 2026-12-07 with `scripts/check_topics.py --stored`). Fix: move the
  server image to a matching version. See
  [`implementation/bugs/B001-qdrant-server-older-than-client.md`](implementation/bugs/B001-qdrant-server-older-than-client.md).
- **F002: the knowledge base is only partly ingested (paused).** 71 chunks from one chapter are
  stored; the other 14 topics are empty, so searches in them find nothing. See
  [`implementation/features/F002-ingest-bahl-knowledge-base.md`](implementation/features/F002-ingest-bahl-knowledge-base.md).

## Recently fixed

- **The number check skipped prices such as "Rs.200" or "PKR200".** A wrong price written without
  a space could reach the customer. Fixed in `verify.py`.
- **The second chapter of a question was dropped.** The first chapter filled all 8 passage places.
  Both chapters now share them (F001).
- **B002: some ways of writing a PIN, OTP or CVV were not hidden from the AI**, such as "1234 is
  my pin". Fixed in `pii.py`. See
  [`implementation/bugs/B002-some-private-data-not-hidden.md`](implementation/bugs/B002-some-private-data-not-hidden.md).
- **Pushing to GitHub was blocked.** `develop` can be pushed again (checked 2026-12-07).
- **Ingestion ran out of memory on large files.** Embedding now runs in batches of 32 chunks
  (commit `5c91e09`).
- **Earlier messages reached the AI without hiding private data.** All user messages in the
  history are now masked too (ADR-0005, commit `36341d1`).
