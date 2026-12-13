# Known Issues

Running log of open and recently fixed issues. Each entry: ticket id, one-line title, what
breaks for whom, and the fix (or "nothing implemented"), linking the ticket.

_Last updated: 2026-12-13._

## Open

- **Nine in ten answers take up to 8.5 seconds, the slowest 14.2.** Most of it is the two AI calls; the
  slowest used the backup address. Streaming (F012) shows the first line only 0.27 s earlier for half the
  questions (up to 3 s on long answers): Azure takes about 2 s to start writing. See the
  [speed report](perf/2026-12-10-saved-chats-and-answer-cache.md) and the
  [streaming report](perf/2026-12-10-streaming-and-clarifying.md).
- **ORION does not always ask a clarifying question when it should (F013).** "What is the account
  maintenance fee?" still gets the Signature Account fee instead of "which account?". Broad questions such
  as "I want to open an account" do get one. After an overview of several products, a follow-up such as
  "what is the annual fee?" gets a table for all of them, not "which one?".
- **The grading queue fills only after the server restarts with the F009 code.** 20 closed chats are
  waiting; `grading_jobs` is empty until then.
- **Azure keys and database passwords were pasted into an AI chat on 2026-12-10.** Rotate the Azure keys.
- **A feature can be given to the wrong card.** In a long answer, ORION gave the Signature card's purchase
  protection to the Platinum card. The check covers numbers only: a number passes if it appears in any
  retrieved passage, even one about another card.
- **The bank's documents disagree on the Woman debit card.** Its page says supplementary cards have no extra
  cost; the fee table says PKR 2,700 a year.
- **Search by words is built but switched off (F014, SRS FE-9).** `SEARCH_MODE=dense` keeps the F007 choice.
  A first comparison found it not worse and better on two questions, but with 3 tries each
  ([report](perf/2026-12-10-word-search.md)). The benchmark of 76 FAQ questions puts the right document
  first 88 times in 100 with words, 84 without, for 0.06 s more
  ([benchmark](perf/2026-12-11-retrieval-and-number-check-benchmarks.md)). The owner decides whether to switch it on.
- **Lists of products can miss an item.** "Tell me about the debit cards" lists 5 to 7 of the 11 cards
  (4 runs on 2026-12-10, `scripts/chat_cli.py`). Signature, Freelancer FCY, UnionPay and PayPak are never
  among the 60 passages search returns, and about 27 of those 60 come from unrelated `digital` pages
  (Ways to Bank, SMS alerts, app FAQs). No document has a clean list of all cards: the list on the debit
  card page was a picture slider and is unreadable. Next step to try: keep at most a few passages per
  section, and compare it on the question set before switching it on.
- **The chat does not work through an ngrok link** unless `VITE_ORION_WS` is set. The chat box connects
  to `localhost:8000`, which is the visitor's own computer. The server needs a public address, and the
  ngrok website must be in `ALLOWED_ORIGINS`. The live Lightsail URL works when its origin is listed.
  See [architecture/infrastructure.md](architecture/infrastructure.md).
- **The HTTPS address is not in the deploy secret yet.** The server's `.env` lists `https://3-110-215-59.sslip.io`
  in `ALLOWED_ORIGINS`, but the `ORION_ENV` GitHub secret does not. The next deploy from GitHub would
  remove it and the chat on the HTTPS address would show Offline. Add it to the secret.
- **HTTPS uses a `sslip.io` name, not a real domain.** Set the `ORION_DOMAIN` secret once a domain points at the server.
- **The example settings name other AI models than the tested ones.** `.env.example` and the code
  defaults say `DeepSeek-V4-Flash` and `gpt-5-nano`; the Orion-3 comparison used `gpt-4.1-mini` for both
  calls. On a new computer, set both deployment names to `gpt-4.1-mini` and both `IS_REASONING` to `false`.
- **Speed tests must avoid the answer cache (F010).** A repeated first question takes 0 s and would make
  P50/P90 look better than they are. Use new questions, or run `scripts/data_ingestion.py` (which empties it) first.
- **The staff login secret has a public default.** `STAFF_TOKEN_SECRET` is `change-me` unless set. On a
  server without its own value, anyone can forge an admin login. Set it in the live server's `.env`.
- **Some staff routes have no automatic tests.** Login, tokens, roles, settings limits, the Team page and
  Live Sessions are tested now. Accepting and resolving a case, metrics and the operator socket are not;
  only one browser test (`e2e/`) opens a case.
- **The number check lets about 1 in 3 changed numbers through** (16 in 100 for money and percentages).
  A changed number passes when it appears anywhere in the 30 passages. 1 in 100 correct sentences is
  stopped by mistake ([benchmark](perf/2026-12-11-retrieval-and-number-check-benchmarks.md)).
- **New tests and benchmarks are not committed yet.** `tests/test_staff_api.py`, `tests/test_business_rules.py`,
  `tests/conftest.py` (ATC test IDs), the two benchmark scripts, their results in `backend/eval/` and the
  Playwright tests in `e2e/` exist only on one computer.
- **No local model yet (SRS FE-4), and this laptop cannot run a useful one.** A presentation without a
  paid key needs one. The recommended Orion-3 vLLM setup (Qwen3.6-35B-A3B) needs an NVIDIA card with about
  24 GB; this laptop has none and about 2 GB of free RAM, so only a 3B model with a short context runs here.
  No prototype measured the quality of any local model. See
  [tech discovery](tech_discovery/local-language-model.md).
- **The mobile app has no automatic tests.** `Mobile/` type-checks (`npx tsc --noEmit`), but no screen
  has been tested on a device except the keyboard fix. Voice is a disabled screen. The app folder still holds
  the default `LICENSE` from the Expo template. Its audit, progress and test notes are in [`mobile/`](mobile/).
- **`main` is behind `develop`.** The mobile keyboard fix (`9ef6fa9`) is not released.
- **The embed code on the Settings page is a sample.** There is no one-line script that puts the chat
  widget on another website yet.
- **Queued chats are not graded.** Closed chats wait in `grading_jobs` until grading is built (Module 11).
- **`npm run dev` does not update the database.** After pulling a new migration, run
  `cd backend && uv run alembic upgrade head`. `./run.sh` does this itself.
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
- **Local Docker Qdrant has no API key.** On the Lightsail host the ports are bound to `127.0.0.1`.
  On a laptop, keep Qdrant off shared networks or add a key before demo day on a café Wi‑Fi.

## Recently fixed

- **The public demo was HTTP only.** Caddy now serves HTTPS with a free Let's Encrypt certificate at
  `https://3-110-215-59.sslip.io` (13 December 2026). Plain HTTP on the IP stays open for the mobile app.

- **The phone keyboard covered the message box on Android** (mobile app). Login, customer chat and Live chat
  now move the screen up on Android as well as iOS (`9ef6fa9`).
- **Staff screens went stale after a case changed.** Resolving, handing back to ORION, ending a chat and
  closing a quiet chat now reach every staff screen at once, and a case handed back to ORION no longer
  shows as Action required (`29ed416`).
- **The admin Knowledge page did not follow a load.** It now refreshes the list every 2 seconds while a
  document is Queued or Processing.
- **Staff accounts were sample data.** The Team page (`/admin/team`) creates staff, changes roles, disables
  accounts and resets passwords in PostgreSQL. The last active administrator cannot be disabled or demoted.
- **A case stayed open after the customer's chat ended.** Waiting or accepted cases are now cancelled
  when the chat closes, so they leave the Escalations queue.
- **The folder indexes for spikes, product discovery, releases and tech discovery were missing** (deleted in
  `0cd3ad3`). Restored from `f59322f` on 2026-12-10, so `/dispatch spike` and the release and discovery skills
  can add their lines again.
- **Claude Code could print `backend/.env` without asking.** `.claude/settings.json` allowed every shell
  command that mentions `.env`. That rule is gone; reading or changing `backend/.env` and `.env_orion` now
  asks first, and `CLAUDE.md` says to open `backend/.env` only when the user asks for a change to it.
- **FAQ answers were filed under the wrong card.** In FAQ pages the questions are bold "Q …?" lines, so
  every answer was filed under the heading above them all ("…Signature Debit Card?"). Silver's and
  Platinum's fees reached the AI labelled as Signature, and Platinum's POS limit was given as 750,000
  instead of 1,000,000. `question_headings()` in `ingest.py` now turns those lines into headings; the
  documents were loaded again on 2026-12-10.
- **"Tell me about …" got a vague answer.** The F013 clarifying rule forbade listing products for any
  broad question. Now a question about a whole product family gets an overview per product; a question
  for one value or one action still gets "which one?".
- **F014: every upload failed.** `MAX_UPLOAD_MB` had been removed from the settings, so `develop` failed 3 tests.
- **F014: rollback brought back the new text.** Each version now keeps its own copy.
- **F014: a deleted document came back** when the documents were loaded again. Delete now removes the file
  from the knowledge folder; the record stays.
- **F014: a big upload kept the page waiting.** Loading now runs in the background (Queued, Processing).
- **F014: after a document changed, saved answers could still quote the old one.** Every change clears them.

- **A person could not join the website chat.** An operator can now take the chat and reply (F005).
- **The admin page used sample logins.** Staff now sign in on the server.
- **Old chats were kept for ever.** Chats are now anonymised 90 days after they end (FR19.5).
- **Live chat stayed offline on Lightsail (WebSocket 403).** `ALLOWED_ORIGINS` had only localhost.
  The public IP was added and the API restarted.
- **Blank dark page on the public HTTP site.** `crypto.randomUUID` is unavailable off HTTPS; chat
  ids now use `frontend/src/id.js`.
- **Live host had documents on disk but empty Qdrant.** Ingest completed for all 15 topics on the
  server (2026-12-09).
- **Staff could not use Lightsail until an inline `lightsail:*` policy was attached to ORION_User.**
- **Operator takeover and real staff login.** Cases, accept/reply/return/end, and JWT staff sessions
  work on the live host (F005 follow-on).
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
