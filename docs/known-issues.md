# Known Issues

Running log of open and recently fixed issues. Each entry: ticket id, one-line title, what
breaks for whom, and the fix (or "nothing implemented"), linking the ticket.

_Last updated: 2026-12-07._

## Open

- **The website chat is not connected to the server.** Customers would see only sample answers.
  Nothing implemented yet. This is the next piece of work.
- **F001: some answers have no source.** In the last run, 2 of 18 bank answers had none and were
  saved as small talk. Customers no longer see sources, so this affects only the admin panel. The
  likely cause is the bank's "do not cite" rule. See
  [`implementation/features/F001-use-bahl-prompts-unchanged.md`](implementation/features/F001-use-bahl-prompts-unchanged.md).
- **Wrong product.** Asked about a Roshan Digital Account, ORION answered for the Business account.
- **A confusing source title.** The general debit card page is shown as "Freelancer fcy debit card",
  because that is its file name.
- **The SRS says customers see sources (FR2.4).** The owner decided they do not (F004). Update the SRS
  before the evaluation. FR18.2 also still mentions page labels, which were removed.
- **Two names.** The assistant calls itself DigiMate (the bank's prompt); the widget says ORION.
- **Qdrant has no key and is open to the local network** (owner's decision, 2026-12-07). Anyone on
  the same network can read, change or delete the stored documents. Add a key and bind the port to
  this computer before ORION runs on a server or a shared network, including demo day.

## Recently fixed

- **F004: answers were too slow.** A typical answer took 8.0 seconds and now takes 5.1, on the same
  questions. ORION keeps its Azure connections open and asks the backup endpoint when the main one
  is silent. See the [test report](testing/2026-12-07-first-real-questions.md).
- **F002: the knowledge base was not stored.** All 15 chapters are stored (4,268 chunks, 0 failed
  files).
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
