# Known Issues

Running log of open and recently fixed issues. Each entry: ticket id, one-line title, what
breaks for whom, and the fix (or "nothing implemented"), linking the ticket.

_Last updated: 2026-12-09._

## Open

- **A feature can be given to the wrong card.** In a long answer, ORION gave the Signature card's purchase
  protection to the Platinum card. The check covers numbers only.
- **The bank's documents disagree on the Woman debit card.** Its page says supplementary cards have no extra
  cost; the fee table says PKR 2,700 a year.
- **The SRS promises search by meaning and by words (Module 8, FE-9).** ORION now searches by meaning only
  (ADR-0002). Update the SRS, or explain the comparison in the evaluation.
- **Lists of products can miss an item.** Asked which debit cards exist, ORION names about 9 of 10.
- **The chat does not work through an ngrok link** unless `VITE_ORION_WS` is set. The chat box connects
  to `localhost:8000`, which is the visitor's own computer. The server needs a public address, and the
  ngrok website must be in `ALLOWED_ORIGINS`.
- **A person cannot join the website chat yet.** The chat box now sends questions to the server.
  If the customer asks for a person, ORION says they are waiting. No operator reply is sent.
- **The admin page is not protected.** Its logins are samples, with the passwords in the website code,
  so anyone who can open the site can sign in. It shows only sample data today. Add real staff logins
  on the server before it shows real chats.
- **F006: the sea video is not tested on a real phone or in Firefox.** It stalled on a phone before.
  The likely causes are fixed, but only checked in Chromium. See
  [`implementation/features/F006-frontend-polish-sea-background.md`](implementation/features/F006-frontend-polish-sea-background.md).
- **React Router 6 has known security warnings** (`npm audit`: 1 high, 1 moderate). The risk is low,
  because ORION does not use the affected parts, except that a very long link could freeze the
  visitor's own tab. Move to version 7 before going live. Do not use `npm audit fix --force`.
- **Wrong product.** Asked about a Roshan Digital Account, ORION answered for the Business account.
  Still wrong in all tries on 2026-12-09, also with Orion-3's setup. Do not ask this in the demo.
- **A confusing source title.** The general debit card page is shown as "Freelancer fcy debit card",
  because that is its file name.
- **The SRS says customers see sources (FR2.4).** The owner decided they do not (F004). Update the SRS
  before the evaluation. FR18.2 also still mentions page labels, which were removed.
- **Qdrant has no key and is open to the local network** (owner's decision, 2026-12-07). Anyone on
  the same network can read, change or delete the stored documents. Add a key and bind the port to
  this computer before ORION runs on a server or a shared network, including demo day.

## Recently fixed

- **B004: ORION gave the fee of the wrong card.** Table titles are kept now, and the AI reads 30 passages
  per topic, as in Orion-3.
- **F007: raw marks such as `###` in answers.**
- **F001, F007: some answers had no source for the admin.** All 22 bank answers in the last test and all
  6 in a longer browser chat had one. Watch this in later tests.
- **B003: the website chat could stop responding or lose messages.** It now answers or shows an error,
  and saves what customers type while waiting for a person. See
  [`implementation/bugs/B003-live-chat-hangs.md`](implementation/bugs/B003-live-chat-hangs.md).
- **F005: the website chat showed sample answers.** It now sends questions to the server
  (commit `53a39f3`), and was tested in a browser with the real AI.
- **F006: customers could have seen sources again.** The dashboard commit (`2d7e8b8`) put back the
  source list that F004 removed from the chat box. It is removed again.
- **F006: admin screens were broken on phones.** The closed Urdu menu covered the page, and several
  screens scrolled sideways.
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
