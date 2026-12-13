# Context

The words ORION uses, and what each one means. Words only, no code. When you name something in
a ticket, a test or a document, use the word from this list.

## People

**Customer**: a person who visits the business website and chats with ORION. Has no account.

**Operator**: a support staff member who takes over a chat when ORION hands it to a human.

**Administrator**: staff who upload the business documents and change ORION's settings.

## The knowledge

**Business**: the one company ORION works for in a deployment. Its name and helpline number
come from the settings.

**Document**: one PDF or Markdown file the business uploads, such as a fee schedule or a
policy. ORION answers only from documents.

**Topic**: a group of documents about one subject, such as billing or packages. Choosing the
right topic is how ORION narrows its search.

**Chunk**: a short piece of a document (about one page of text) that ORION stores and searches.
A chunk remembers its document title, its section and the web page it came from.

**Passage**: a chunk that came back from a search for the current question.

**Source**: a passage the answer actually used, kept for the administrator as document and
section, with a link if there is one. Customers do not see it. Written in answers as `[Source 2]` and listed in the final `SOURCES: 2, 5` line.

## A conversation

**Turn**: one customer message and ORION's reply to it.

**Classification**: the first AI call of a turn. It decides what the question is about (one or
two topics) and rewrites it as a clear search question. Also spots requests for a person,
goodbyes and questions outside the business.

**Search**: finding the passages for a question by meaning, and by exact words when `SEARCH_MODE=hybrid`.

**Document version**: one uploaded copy of a document. Only the active version is searched; earlier ones
are kept (archived) so the administrator can roll back.

**Generation**: the second AI call of a turn. It writes the answer from the passages only.

**Check** (verification): before an answer is shown, every number in it (price, fee, date,
percentage) must appear in the passages the AI read. A number that does not is **unsupported**.

**Retry**: when the check fails, ORION writes the answer once more using only the passages.
Only one retry is allowed.

**Cannot confirm**: ORION's honest reply when the check still fails or the documents do not
contain the answer: "I can't confirm that from our documents", with an offer of a human.

**Clarifying question**: one short question ORION asks instead of answering, when the documents
give different answers for a choice the customer has not named (for example Conventional or Islamic).

**Streaming**: showing the answer line by line while it is written. Each line is shown only after
it passes the check.

**Outcome**: how a turn ended: `verified`, `retried_verified`, `cannot_confirm`, `clarified`,
`small_talk`, `fixed` (a set reply, such as goodbye) or `escalate`.

**Private data** (PII): card numbers, CNIC, OTP, PIN, account numbers and similar. Hidden
before any text reaches the AI.

## Handing over to a human

**Escalation**: passing a chat to a human operator.

**Trigger**: the reason for an escalation: the customer asked for a person (`explicit_request`),
the topic is sensitive such as fraud (`sensitive_topic`), or ORION could not confirm an answer
two turns in a row (`unresolved_turns`).

**Case**: the record of one escalation that an operator sees and works on.

**Takeover**: the operator replying in the customer's chat instead of ORION.

**Live session**: an open web chat that staff can watch as it happens on the Live Sessions screen,
whether ORION or a person is answering. A case is cancelled when its chat ends.

**Mobile app**: ORION's Android and iOS app in `Mobile/`. A customer chats in it; staff sign in and use
the same screens as the admin page. It talks to the same server.

**Answer cache**: saved answers to first questions, reused when a new chat starts with the same words.
Kept for one day, emptied when the documents are stored again.

## After a chat

**Grading job**: a note that a closed conversation is waiting to be scored. Scoring is not built yet.

**Retention period**: how long a finished chat is kept with its words: 90 days unless set otherwise.

**Anonymise**: remove the words and personal details of a chat after the retention period, and keep
the counts, outcomes and timings. It cannot be undone.

## Hosting

**Lightsail**: the Amazon cloud machine that hosts the public demo (website, API, databases).

**Deploy Action**: the GitHub Action on `main` that copies a new build to the Lightsail machine.

**Caddy**: the web server on the Lightsail machine. It serves the website, passes chat and admin
calls to the API, and gets and renews the HTTPS certificate by itself.

**Ingest**: loading the business documents into Qdrant so search can find them. Files on disk
are not enough; ingest must have been run on that host.

## Measuring

**Latency**: how long the customer waits for a reply, measured per stage of a turn.

**P50 / P90 / P95**: half, 90% and 95% of the measured turns were at least this fast.

**Question set** (golden set): a fixed list of test questions with their expected answers,
used to measure ORION the same way every time.

**Hit@K / MRR**: search measures. Hit@K is the share of questions whose right document is among the
first K passages; MRR averages 1 divided by the place of the first right passage.

**ATC** (automated test case): the SDS test case ID a test carries, such as `ATC-27`, with the
requirement it checks. Every `uv run pytest` ends with a table of them.
