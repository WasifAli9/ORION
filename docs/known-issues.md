# Known Issues

Running log of open and recently fixed issues. Each entry: ticket id, one-line title, what
breaks for whom, and the fix (or "nothing implemented"), linking the ticket.

_Last updated: 2026-12-07._

## Open

- **F001: the Bank AL Habib prompts are in use, word for word, but only tried on one question.**
  The bank's text says "do not cite", so the AI may leave out the sources line. It did not on the one
  question tried. Measure it on a larger set. The assistant calls itself DigiMate, while the
  website widget says ORION. See
  [`implementation/features/F001-use-bahl-prompts-unchanged.md`](implementation/features/F001-use-bahl-prompts-unchanged.md).
- **Qdrant has no key and is open to the local network** (owner's decision, 2026-12-07). Anyone on
  the same network can read, change or delete the stored documents. Add a key and bind the port to
  this computer before ORION runs on a server or a shared network.
- **F002: the knowledge base is only partly ingested (paused).** Nothing is stored since the
  Qdrant upgrade, so searches find nothing. See
  [`implementation/features/F002-ingest-bahl-knowledge-base.md`](implementation/features/F002-ingest-bahl-knowledge-base.md).

- **Each search now needs Azure.** A question makes one embedding call per chapter besides the two
  AI calls. On the one question timed, the search took 0.3 seconds and the whole answer 4.4. The
  first search after a start took 2.3 seconds. Measure it on a larger set.

## Recently fixed

- **B001: the Qdrant server was too old for its client.** It now runs the latest version.
- **No AI calls could run.** Working Azure keys are in place. The smoke test passed on 2026-12-07
  with `gpt-4.1-mini` for both AI calls.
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
