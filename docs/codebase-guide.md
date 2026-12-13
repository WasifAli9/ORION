# ORION, explained from the ground up

_Written 2026-12-13 for anyone who wants to understand how ORION is built, including people who
do not write code. Read it from top to bottom the first time; later, use the "Where to look"
table at the end._

---

## 1. What ORION is, in one minute

ORION is a **customer support assistant** for one business (in our demo, a bank).

A customer opens the business website and types a question into a small chat box, for example
_"What is the annual fee of the Gold debit card?"_. ORION:

1. reads the question,
2. looks up the answer in the **business's own documents** (fee schedules, policies, FAQs),
3. writes a short reply,
4. **checks that every number in the reply really appears in those documents**,
5. and only then shows the reply.

If ORION cannot confirm an answer, it does not guess. It says _"I can't confirm that from our
documents"_ and offers a human. A support staff member (an **operator**) can then take over the
chat from an admin page.

> **A helpful picture.** Think of ORION as a new bank clerk who is only allowed to answer from the
> official rulebook. Before saying a price out loud, the clerk puts a finger on the line in the
> rulebook where that price is written. If they cannot find the line, they call a senior colleague
> instead of making a number up.

```mermaid
flowchart LR
    C["👤 Customer<br/>types a question"] --> O["ORION<br/>finds, writes, checks"]
    D["📄 Business documents"] --> O
    O -- "answer it can prove" --> C
    O -- "can't prove it" --> H["🧑‍💼 Human operator"]
    H --> C
```

---

## 2. A few words you need first

Software people use many words. These are the only ones you need for this guide.

| Word | What it means in plain language | Everyday comparison |
|---|---|---|
| **Frontend** | The part people see and click: web pages, buttons, the chat box | The shop floor |
| **Backend** / **server** | A program running on a computer somewhere that does the real work and answers requests | The kitchen behind the shop |
| **API** | The fixed list of requests the frontend may send to the backend ("give me the list of chats", "log me in") | The menu you order from |
| **WebSocket** | A connection that stays open, so both sides can send messages at any moment. Used for live chat | A phone call, instead of sending letters |
| **Database** | A program that stores information safely and lets you search it | A filing cabinet |
| **AI model** (LLM) | A program that reads text and writes text. ORION rents these from Microsoft Azure | A very fast writer who must be told exactly what to do |
| **Prompt** | The instructions given to the AI model before the customer's question | The briefing you give the writer |
| **Embedding** | A list of numbers that represents the *meaning* of a piece of text. Texts with similar meaning get similar numbers | A map coordinate for an idea: close ideas sit close together |
| **Docker** | A tool that runs ready-made programs (like a database) in a sealed box, the same way on every computer | A shipping container |
| **Test** | A small program that checks another program still works | A smoke alarm |

---

## 3. The big picture: the pieces and how they connect

ORION has **three screens** for people, **one server**, **three storage places** and **one
outside AI service**.

```mermaid
flowchart TB
    subgraph People["What people use"]
        W["Website + chat widget<br/>frontend/"]
        A["Admin page for staff<br/>frontend/src/admin/"]
        M["Mobile app<br/>Mobile/"]
    end

    subgraph Server["The ORION server  backend/"]
        API["Front door<br/>api.py, staff_api.py"]
        CH["Chat handler<br/>chat.py"]
        P["Answer engine<br/>pipeline.py"]
    end

    subgraph Storage["Where things are kept"]
        R[("Redis<br/>short-term memory")]
        PG[("PostgreSQL<br/>long-term records")]
        Q[("Qdrant<br/>searchable documents")]
    end

    AZ["Microsoft Azure AI<br/>writes and understands text"]

    W <-- "WebSocket: live chat" --> API
    M <-- "WebSocket + API" --> API
    A <-- "API + operator WebSocket" --> API
    API --> CH --> P
    P --> Q
    P --> AZ
    CH --> R
    CH --> PG
```

### The three storage places, compared

New readers often ask why there are three. Each one is good at a different job.

| Storage | What ORION keeps there | How long | Comparison |
|---|---|---|---|
| **Redis** | The chat that is happening *right now* (last few messages), saved answers for repeated questions, the topic list | Minutes to one day | Sticky notes on the desk |
| **PostgreSQL** | Every finished chat, every message, staff accounts, escalation cases, settings, document versions | 90 days for chat words, forever for counts | The filing cabinet |
| **Qdrant** | The business documents, cut into small pieces, each with its "meaning numbers" (embedding) | Until the documents change | A library with a very good librarian |

---

## 4. A tour of the folders

Open the project folder and you will see this. You can ignore everything not listed.

```mermaid
flowchart LR
    ROOT["ORION/"] --> FE["frontend/<br/>website, chat box,<br/>admin page"]
    ROOT --> BE["backend/<br/>the server"]
    ROOT --> MO["Mobile/<br/>phone app"]
    ROOT --> DO["docs/<br/>all documentation"]
    ROOT --> E2["e2e/<br/>browser tests"]
    BE --> SRC["src/orion/<br/>the server's code"]
    BE --> TS["tests/<br/>automatic checks"]
    BE --> SC["scripts/<br/>helper tools"]
    BE --> EV["eval/<br/>test question sets"]
    BE --> DA["data/<br/>the bank's documents"]
    BE --> AL["alembic/<br/>database changes"]
```

| Folder or file | What is in it |
|---|---|
| `frontend/` | The landing page, the chat widget and the admin page. Written in **React** (a popular way to build web pages) |
| `backend/src/orion/` | The server, written in **Python** with **FastAPI** (a toolkit for building APIs). About 5,400 lines in 28 files |
| `backend/tests/` | About 290 automatic tests. Run them with `cd backend && uv run pytest` |
| `backend/data/bahl_kb/` | The sample bank documents ORION answers from |
| `backend/alembic/` | Step-by-step instructions that create and update the database tables |
| `backend/scripts/` | Tools a developer runs by hand: load documents, measure speed, try questions |
| `backend/eval/` | Fixed lists of test questions, so quality can be measured the same way every time |
| `Mobile/` | The Android and iOS app (built with **Expo / React Native**) |
| `docs/` | Decisions (`adr/`), how it is built (`architecture/`), tickets (`implementation/`), speed reports (`perf/`) |
| `CONTEXT.md` | The glossary: the meaning of every ORION word |
| `AGENTS.md` | The rules for everyone who works on the code |
| `run.sh` | One command that starts everything on your computer |

### The server files, grouped by job

Each Python file in `backend/src/orion/` does one job. Here they are grouped so you can see the
shape of the server.

```mermaid
flowchart TB
    subgraph Door["1. Front door"]
        api["api.py<br/>starts the server"]
        staff["staff_api.py<br/>everything staff can ask for"]
        auth["auth.py<br/>passwords and logins"]
    end
    subgraph Chat["2. One live chat"]
        chat["chat.py<br/>receives and sends chat messages"]
        sessions["sessions.py<br/>remembers the open chat"]
        live["live.py<br/>connects customers to operators"]
    end
    subgraph Engine["3. Answer engine"]
        pipeline["pipeline.py<br/>one question, start to finish"]
        pii["pii.py<br/>hides private data"]
        esc["escalation.py<br/>when to call a human"]
        cache["cache.py<br/>reuses saved answers"]
        prompts["prompts.py + bahl_prompts.py<br/>instructions for the AI"]
        llm["llm.py<br/>talks to Azure AI"]
        retrieval["retrieval.py + embeddings.py<br/>searches documents"]
        verify["verify.py<br/>checks the numbers"]
        cit["citations.py<br/>keeps the sources"]
        topics["topics.py<br/>list of topics"]
    end
    subgraph Know["4. Documents"]
        ingest["ingest.py + chunker.py<br/>cut and store documents"]
        docs["documents.py<br/>upload, versions, rollback"]
    end
    subgraph Keep["5. Records and housekeeping"]
        db["db.py<br/>database tables"]
        cases["cases.py<br/>escalation cases"]
        summary["summary.py<br/>chat summaries"]
        retention["retention.py<br/>delete old chat words"]
        logs["logs.py + timing.py<br/>logs and speed"]
        config["config.py<br/>reads settings"]
    end
```

---

## 5. The most important part: the journey of one question

This is the heart of ORION. Everything else exists to support it. The whole journey lives in one
file: `backend/src/orion/pipeline.py`, in a function called `run`.

### 5.1 The whole journey at a glance

```mermaid
flowchart TD
    Q["Customer message arrives"] --> M["Step 1: hide private data<br/>pii.py"]
    M --> E{"Step 2: should a human<br/>take this? escalation.py"}
    E -- yes --> CASE["Open a case for an operator"]
    E -- no --> F{"Step 3: hello or goodbye?"}
    F -- yes --> FIX["Set reply, no AI needed"]
    F -- no --> CA{"Step 4: same first question<br/>answered before? cache.py"}
    CA -- yes --> HIT["Reuse saved answer, instant"]
    CA -- no --> C1["Step 5: AI call 1<br/>what is this about?"]
    C1 --> S["Step 6: search the documents<br/>retrieval.py"]
    S --> C2["Step 7: AI call 2<br/>write the answer"]
    C2 --> V{"Step 8: every number<br/>found in the documents?<br/>verify.py"}
    V -- yes --> OK["Step 9: send it, save it"]
    V -- "no, first time" --> RT["Write it once more,<br/>stricter instructions"]
    RT --> V2{"Check again"}
    V2 -- yes --> OK
    V2 -- no --> CASE
```

The same journey as a conversation between the parts, in time order:

```mermaid
sequenceDiagram
    actor C as Customer
    participant W as Chat widget
    participant S as Server chat.py
    participant P as Answer engine
    participant AI as Azure AI
    participant Q as Qdrant
    participant DB as PostgreSQL

    C->>W: "Gold card annual fee?"
    W->>S: message over WebSocket
    S-->>W: "ack" and "typing"
    S->>P: run the question
    P->>P: hide private data, check rules
    P->>AI: call 1 - which topic?
    AI-->>P: "Debit Cards"
    P->>Q: find passages about it
    Q-->>P: up to 30 passages
    P->>AI: call 2 - write answer from these passages
    AI-->>P: answer, line by line
    P->>P: check numbers in each line
    P-->>W: "partial" lines as they pass
    P-->>S: final answer + sources
    S->>DB: save question and answer
    S-->>W: "answer"
    W-->>C: reply on screen
```

Now each step in detail.

### Step 1: hide private data (`pii.py`)

Before **anything** goes to the AI, ORION replaces private details with placeholders. Card
numbers, CNIC (national ID) numbers, one-time passwords (OTP), PINs, account numbers and similar
are hidden.

It even catches numbers that were **spoken as words** ("four two one zero …"), in English, Roman
Urdu ("ek, do, teen") and Urdu script, because the phone channel will produce text like that later.

> **Why?** The AI is an outside service. A customer's card number must never leave the business.
> This is a firm rule, written down in decision record ADR-0005.

| Customer typed | What the AI sees |
|---|---|
| My card 4111 1111 1111 1111 is blocked | My card [CARD_NUMBER] is blocked |
| OTP is 482910 | OTP is [OTP] |

Other placeholders include `[CNIC]`, `[ACCOUNT_NUMBER]`, `[IBAN]` and `[PASSPORT_NUMBER]` (all in `pii.py`).

### Step 2: does a human need to take over? (`escalation.py`)

ORION looks for three kinds of reasons (**triggers**) to pass the chat to a person:

| Trigger | When it fires | Example |
|---|---|---|
| `explicit_request` | The customer asks for a person, or says "yes" after ORION offered one | "I want to talk to an agent", "insaan se baat karni hai" |
| `sensitive_topic` | Fraud, scams, stolen cards, legal matters | "Someone stole money from my account" |
| `unresolved_turns` | ORION could not confirm an answer two times in a row | Two "can't confirm" replies |

These are simple word patterns, not AI, so they are instant and predictable.

### Step 3: greetings and goodbyes

"Hi", "thanks", "bye" get a fixed reply straight away. No AI call is spent on them.

### Step 4: the answer cache (`cache.py`)

Many customers open a chat with the same question. If the **very first** question of a chat has
exactly the same words as one answered in the last 24 hours, ORION reuses the saved answer. It
takes about 0 seconds instead of about 8.

Two safety rules:
- Only first questions are cached. A follow-up such as "and for Platinum?" depends on what came
  before, so it is never reused.
- A question with private data in it is never cached.
- When documents are re-loaded, the cache is emptied, so an old price can never come back.

### Step 5: AI call 1, "classification" (what is this about?)

The bank's documents are grouped into **topics** (debit cards, loans, accounts, …). ORION asks
the AI: _"Which one or two topics is this question about, and how would you rewrite it as a clear
search question?"_

The AI answers in a strict format (JSON), for example:

```json
{ "Debit Cards": "annual fee of the Gold debit card" }
```

This call also spots special cases: a request for a person, a goodbye, or a question that has
nothing to do with the business ("who won the cricket match?").

ORION remembers the topic for 15 minutes, so that a follow-up like "what about the Platinum one?"
stays in the same topic.

### Step 6: search the documents (`retrieval.py`)

ORION now searches **Qdrant** for the pieces of documents (**passages**) most likely to contain
the answer, up to 30 per topic.

It searches **by meaning**: the question is turned into an embedding (meaning numbers), and Qdrant
returns the passages whose meaning numbers are closest. This finds "yearly charge" even when the
document says "annual fee".

```mermaid
flowchart LR
    Q["'Gold card yearly charge'"] --> E["Turn into<br/>meaning numbers"]
    E --> QD[("Qdrant")]
    QD --> P1["Passage: Gold Debit Card<br/>annual fee Rs. 2,500"]
    QD --> P2["Passage: Debit card<br/>replacement fee"]
    QD --> P3["..."]
```

There is also a second way, **search by exact words** (called *hybrid* search), already built.
It is switched off until the owner decides (`SEARCH_MODE=dense` in the settings). On 76 test
questions it put the right document first 88 times in 100, against 84 without it.

### Step 7: AI call 2, "generation" (write the answer)

ORION gives the AI:
- the instructions (in `prompts.py` and `bahl_prompts.py`): be short, answer only from the
  passages, reply in the customer's language, mark which passage you used,
- the passages, numbered `[Source 1]`, `[Source 2]`, …,
- the last few messages of the chat,
- the customer's question.

The AI writes the answer and ends with a line like `SOURCES: 2, 5`, saying which passages it used.
ORION removes that line before the customer sees the answer, but **keeps the sources** so staff
can see where an answer came from. Customers never see sources.

The AI can also end with special markers:

| Marker | Meaning | What ORION does |
|---|---|---|
| `SOURCES: unavailable` | The documents do not contain the answer | Says it cannot confirm, offers a human |
| `SOURCES: clarify` | The answer depends on a choice the customer did not name (e.g. Conventional or Islamic account) | Asks **one** short clarifying question |

**Streaming.** The answer appears on the customer's screen **line by line** while it is being
written, so the first line shows up after about a quarter of a second. Each line is checked
(step 8) **before** it is shown. If one line fails, nothing after it is shown, because the whole
answer is about to be rewritten.

### Step 8: the number check (`verify.py`)

This is ORION's main promise. The check is deliberately simple:

1. Pull every number out of the answer (prices, fees, percentages, dates). Urdu digits are
   converted to normal digits first.
2. Pull every number out of the passages the AI was given.
3. Every number in the answer must be in the passages. A number that is not is **unsupported**.

```mermaid
flowchart LR
    A["Answer:<br/>'Annual fee is Rs. 2,500<br/>and 3% on ATM abroad'"] --> N1["Numbers: 2500, 3"]
    P["Passages"] --> N2["Numbers: 2500, 3, 500, ..."]
    N1 --> C{"All of 2500, 3<br/>found?"}
    N2 --> C
    C -- yes --> OK["✅ Show it"]
    C -- no --> RT["🔁 Rewrite once"]
```

The bank's helpline number is allowed even though it is not in the passages, because it is in the
instructions.

The check takes 0.02 seconds or less. If it fails, ORION asks the AI to write the answer **once
more** with stricter instructions (the **retry**). If the second answer also fails, ORION does not
show it at all and hands the chat to a human. Only one retry is allowed, to keep replies fast.

> **Known limit.** The check asks "is this number *somewhere* in the passages?", not "is it the
> number for *this* product?". So if the AI gives the Platinum fee for the Gold card, and both are in
> the passages, the check passes. On a benchmark it caught 84 in 100 changed fees and
> percentages. Fixing this is on the "next" list.

### Step 9: send and save

The final answer goes to the chat widget. The question and the answer are saved in PostgreSQL
together with a **trace**: the outcome, topics, sources, check result and how long each step took.
Staff see all of this on the admin page.

Every turn ends with one **outcome**:

| Outcome | Meaning |
|---|---|
| `verified` | Answered, every number checked |
| `retried_verified` | Answered after one rewrite |
| `cannot_confirm` | The documents don't say; ORION offered a human |
| `clarified` | ORION asked one clarifying question |
| `small_talk` | A reply with no facts in it |
| `fixed` | A set reply (greeting, goodbye, off-topic) |
| `escalate` | Handed to a human |

### Why only two AI calls?

Each AI call costs 1.5 to 2.5 seconds. ORION makes **two** per question (understand, then write),
and the number check is plain code, not a third AI call. This choice is written down in ADR-0001.
Anyone who wants to add a third call must first measure how many seconds it adds.

| Step | Typical time (half of questions are faster) |
|---|---|
| AI call 1, classification | 1.5 s |
| Search | 0.7 s |
| AI call 2, writing | 2.4 s |
| Number check | 0.02 s |
| **Whole reply** | **4.75 s** (9 in 10 within 8.5 s) |
| Repeated first question (cache) | 0 s |

### Talking to the AI safely (`llm.py`)

ORION can use two Azure addresses: a main one and a backup. If the main one fails, or stays
silent for too long, ORION asks the backup too and takes whichever replies first. When the server
starts, it sends a tiny "reply with ok" message so the connections are already open when the first
customer arrives (the **warm-up**).

---

## 6. How the documents get into ORION

ORION can only answer from what has been loaded into Qdrant. Loading is called **ingest**.

### 6.1 What ingest does

```mermaid
flowchart LR
    F["📄 PDF or Markdown file"] --> R["Read the text<br/>ingest.py"]
    R --> C["Cut into chunks<br/>about one page each<br/>chunker.py"]
    C --> T["Note title, section,<br/>web link for each chunk"]
    T --> E["Turn each chunk into<br/>meaning numbers<br/>Azure embeddings"]
    E --> Q[("Store in Qdrant,<br/>one collection per topic")]
```

**Why cut documents into chunks?** The AI can only read a limited amount at once, and a smaller
piece gives a sharper search result. Chunks are about 512 **tokens** long (a token is roughly
three quarters of a word), and neighbouring chunks overlap a little so a sentence is not cut in
half. Tables are cut row by row and every piece keeps the table's header, so "Rs. 2,500" never
loses the words "Gold Debit Card" above it.

### 6.2 Uploading from the admin page (`documents.py`)

An administrator can manage documents without touching any code, on the **Knowledge Base**
screen. Every document goes through these states:

```mermaid
stateDiagram-v2
    [*] --> Uploaded: administrator uploads a file
    Uploaded --> Queued: presses Inject
    Queued --> Processing: server starts loading
    Processing --> Active: loaded, now searchable
    Processing --> Failed: something went wrong
    Failed --> Queued: Retry
    Active --> Paused: Pause, removed from search
    Paused --> Queued: Inject again
    Active --> Archived: a newer version becomes Active
    Archived --> Uploaded: Rollback to this version
    Active --> [*]: Delete
```

- **Versions.** Every upload is kept. A wrong upload can be rolled back to an earlier version.
- **Pause** removes a document from search without deleting the file.
- **Delete** removes it from answers at once.
- Loading again empties the answer cache, so customers never get an old answer.

---

## 7. One live chat, from the server's side (`chat.py`)

The chat widget and the server keep a **WebSocket** open (the "phone call"). Both sides send small
messages, each with a `type`.

### 7.1 Messages the customer's screen sends

| Type | Meaning |
|---|---|
| `message` | A question (max 1,000 characters) |
| `human_request` | The "talk to a person" button |
| `resume_ai` | "Go back to ORION" |
| `callback` | Leave a phone number to be called back (only with consent) |
| `end` | The customer closed the chat |

### 7.2 Messages the server sends back

| Type | Meaning |
|---|---|
| `ack` | "Got your message" |
| `typing` | Show the three dots |
| `partial` | The answer so far, line by line |
| `answer` | The final answer |
| `escalated` | Passed to a human |
| `operator_joined` / `operator_left` | A human operator came into or left the chat |
| `operator_message` | A message written by the operator |
| `received` | The operator has your message (during a takeover) |
| `wait_expired` | No operator accepted in time; a callback is offered |
| `resumed` | ORION is answering again |
| `callback_saved` | Your phone number was saved |
| `closed` | The chat has ended |
| `error` | Something went wrong, with a friendly sentence |

### 7.3 Remembering the chat (`sessions.py`)

While the chat is open, its recent messages live in **Redis**, so ORION can understand
follow-up questions. If the customer refreshes the page, the chat continues, because the widget
remembers the chat's ID. A chat with no messages for 30 minutes (a setting) is closed.

Each question gets a `client_id`. If the network hiccups and the same message arrives twice,
the server notices and answers only once.

---

## 8. Handing a chat to a human

When step 2 or step 8 says "a human should take this", ORION opens a **case**. Staff see it on
the admin page and in the mobile app straight away.

### 8.1 The life of a case (`cases.py`)

```mermaid
stateDiagram-v2
    [*] --> pending: ORION opens a case
    pending --> accepted: a staff member presses Accept
    accepted --> resolved: staff resolves it
    accepted --> accepted: chat handed back to ORION, case stays open
    pending --> callback_scheduled: customer left a phone number
    callback_scheduled --> resolved: call went well
    callback_scheduled --> unreachable: nobody answered
    pending --> cancelled: customer left the chat
    accepted --> cancelled: chat ended
    resolved --> [*]
    cancelled --> [*]
    unreachable --> [*]
```

Whoever presses **Accept** becomes the owner. Other staff still see the case listed as "With
staff", but only the owner chats with the customer.

If nobody accepts in time (a setting), the customer is told and offered a callback.

### 8.2 How the operator's words reach the customer (`live.py`)

The server keeps a small in-memory "switchboard" called the **LiveHub**. It knows which customer
is on which chat, and which staff members have the admin page open.

```mermaid
sequenceDiagram
    actor C as Customer
    participant Hub as LiveHub, live.py
    actor O as Operator, admin page

    C->>Hub: "Someone stole my card!"
    Hub->>O: new case: sensitive_topic
    O->>Hub: Accept
    Hub->>C: "An operator has joined"
    O->>Hub: "I've blocked the card. Anything else?"
    Hub->>C: operator message
    C->>Hub: "No, thanks"
    Hub->>O: customer message
    O->>Hub: Resolve
    Hub->>O: every staff screen updates
```

Staff screens use their own WebSocket, `/ws/operator`. Every change (a case resolved, a chat
ended, a chat handed back to ORION) is pushed to **every** signed-in staff member at once, so
nobody has to press refresh.

---

## 9. The website and chat widget (`frontend/`)

```mermaid
flowchart TB
    APP["App.jsx<br/>decides which page to show"] --> PUB["Public site"]
    APP --> LOGIN["/login<br/>StaffLogin.jsx"]
    APP --> ADMIN["/admin/...<br/>AdminShell.jsx"]
    PUB --> HOST["HostPage.jsx<br/>landing page, sea video"]
    PUB --> WIDGET["ChatWidget.jsx<br/>the chat box"]
    WIDGET --> SOCK["chatSocket.js<br/>keeps the WebSocket alive,<br/>reconnects"]
    ADMIN --> SCREENS["13 screens<br/>admin/screens/"]
```

- **Landing page** (`HostPage.jsx` and `components/landing/`): a demo business website with a
  video background. It stands in for the real business's site.
- **Chat widget** (`ChatWidget.jsx`): the chat box. Shows the answer line by line, the
  "talk to a person" button, the callback form, and a notice that the customer is talking to an AI.
  Works in English and Urdu (`i18n.js`) and in light or dark mode (`theme.js`).
- **chatSocket.js**: keeps the connection open and quietly reconnects if the network drops.

The website is built with **Vite** (a tool that turns the React code into files a browser can
load) and styled with **Tailwind** (a way of styling with short class names).

---

## 10. The admin page

Staff log in at `/login` with an email and password. The server gives back a signed **token** (a
digital pass, valid 12 hours). Every later request shows that pass. There are two **roles**:

| Role | Can do |
|---|---|
| **Operator** | Handle escalations and live chats, read conversations |
| **Administrator** | Everything an operator can, plus documents, settings and staff accounts |

### The 13 screens

| Screen | What it shows | Real data? |
|---|---|---|
| Dashboard | Today's numbers, cases that need action | ✅ |
| Escalations | All cases, with their state | ✅ |
| Live chat (OperatorChat) | Chat with a customer after accepting a case | ✅ |
| Live Sessions | Every open chat right now: topic, duration, ORION or a person answering | ✅ |
| Conversation Log | Every past chat, with outcomes and sources | ✅ |
| Knowledge Base | Upload, inject, pause, roll back, delete documents | ✅ |
| Analytics | Charts: outcomes, topics, speed | ✅ |
| Team | Create staff accounts, change roles, reset passwords | ✅ |
| Settings | Limits: unresolved turns, wait time, idle time | ✅ |
| Telephony | Phone channel | ❌ sample data |
| Evaluation | Quality scoring runs | ❌ sample data |
| Confidence Report | How sure answers are | ❌ sample data |
| Scorecard Review | Grading of chats | ❌ sample data |

The four sample-data screens belong to features not built yet (phone calls and grading).

The admin page talks to the server through the API routes in `staff_api.py`, for example
`POST /api/staff/login`, `GET /api/conversations`, `POST /api/escalations/{id}/accept`,
`POST /api/documents`.

---

## 11. The mobile app (`Mobile/`)

One app for both customers and staff, for Android and iOS. A customer can chat with ORION; staff
sign in and get the same screens as the admin page. It talks to the **same server** in the same
way, so nothing on the server had to be duplicated.

```mermaid
flowchart LR
    APP["Mobile app"] --> G["Guest: Chat, About"]
    APP --> L["Staff login"]
    L --> T["Staff tabs: Dashboard, Escalations,<br/>Live chat, Sessions, Conversations,<br/>Knowledge, Team, Analytics, Settings"]
    G --> S["Same ORION server"]
    T --> S
```

The Android app file (APK) is built with **EAS** (Expo's build service), and small changes reach
installed phones as over-the-air updates. The Voice screen is a placeholder. Details in
`Mobile/README.md`.

---

## 12. Things that happen on their own, every minute

When the server starts (`api.py`), it also starts a background loop, the **sweep**, that runs once
a minute:

```mermaid
flowchart TD
    T["⏱ Every 60 seconds"] --> A["Close chats that have gone quiet"]
    A --> B["Tell customers whose wait for an operator ran out"]
    B --> C["Write a short summary of finished chats<br/>summary.py, for staff"]
    C --> D["Put finished chats in the grading queue<br/>retention.py"]
    D --> E["After 90 days, remove the words of old chats,<br/>keep the counts and timings"]
    E --> T
```

Removing old words is called **anonymising**. It protects customers' privacy while keeping the
numbers needed for reports. It cannot be undone.

What happens once, when the server starts:

```mermaid
flowchart LR
    S["Server starts"] --> R["Connect to Redis"]
    R --> TP["Publish the topic list"]
    TP --> W["Warm up the AI connections"]
    W --> ST["Create the first staff accounts<br/>from the settings, if missing"]
    ST --> F["Mark half-finished document loads<br/>as Failed"]
    F --> L["Start the every-minute sweep"]
    L --> READY["Ready for customers"]
```

---

## 13. Settings (`backend/.env`)

Secrets and settings are **not** written in the code. They live in a file called `backend/.env`,
which is never uploaded to GitHub. `backend/.env.example` lists every setting with an empty or
sample value. `config.py` reads them.

| Group | Examples | What they control |
|---|---|---|
| Business | `BUSINESS_NAME`, `BUSINESS_PHONE` | The name and helpline ORION mentions |
| AI | `FOUNDRY_...` | Which Azure AI models to use (classification: DeepSeek-V4-Flash, writing: gpt-5-nano) and their keys |
| Embeddings | `AZURE_OPENAI_EMBEDDINGS_MODEL` | The model that makes meaning numbers (text-embedding-3-large) |
| Search | `PASSAGES_PER_TOPIC=30`, `SEARCH_MODE=dense` | How many passages, meaning-only or meaning-and-words |
| Chat | `CHAT_HISTORY_TURNS=6`, `SESSION_TTL_SECONDS=1800` | How much history the AI sees, when a quiet chat closes |
| Privacy | `RETENTION_DAYS=90` | When old chat words are removed |
| Documents | `KB_DIR`, `CHUNK_TOKENS=512`, `MAX_UPLOAD_MB=20` | Where documents live, chunk size, upload limit |
| Staff | `STAFF_ADMIN_EMAIL`, `STAFF_TOKEN_SECRET` | First accounts, and the secret that signs logins |
| Storage | `POSTGRES_...`, `REDIS_...`, `QDRANT_...` | How to reach the three storage places |

Some settings can also be changed by an administrator on the Settings screen (unresolved-turn
limit, wait time, idle time). Those are saved in the database, with a history of changes.

---

## 14. Running ORION

### 14.1 On your own computer

```mermaid
flowchart LR
    RUN["./run.sh"] --> DK["docker compose up<br/>PostgreSQL, Redis, Qdrant"]
    DK --> WAIT["Wait for PostgreSQL"]
    WAIT --> MIG["alembic upgrade head<br/>create or update tables"]
    MIG --> DEV["npm run dev<br/>start the server on :8000<br/>and the website on :5173"]
```

The first time, the documents must also be loaded into Qdrant:
`cd backend && uv run python scripts/data_ingestion.py`. Without this, ORION has nothing to search.

| Command | What it does |
|---|---|
| `./run.sh` | Start everything |
| `cd backend && uv run pytest` | Run the automatic tests |
| `cd backend && uv run ruff check .` | Check code style |
| `cd frontend && npm run build` | Check the website builds |
| `cd Mobile && npx tsc --noEmit` | Check the mobile app's code |
| `./build_image.sh` | Build the server's Docker image |

All commands are in `commands.txt`.

### 14.2 The public demo

The demo runs on one **Amazon Lightsail** machine (a rented computer in the cloud, in Mumbai).
When code is merged into the `main` branch, a **GitHub Action** (an automatic job on GitHub) builds
the website and copies everything to that machine.

```mermaid
flowchart LR
    DEV["Developer"] -- "pull request" --> D["develop branch<br/>tested together"]
    D -- "release" --> M["main branch<br/>production"]
    M -- "GitHub Action" --> LS["Lightsail machine<br/>public demo"]
```

Details: `docs/architecture/infrastructure.md`.

---

## 15. How quality is checked

| Kind of check | Where | What it proves |
|---|---|---|
| **Unit tests** (about 290) | `backend/tests/` | Each part does its job: hiding private data, escalation rules, number check, chat handling, staff routes |
| **Browser tests** | `backend/tests/e2e/` (Selenium, 25), `e2e/` (Playwright) | A robot clicks through the website and admin page like a person |
| **Question sets** | `backend/eval/` | The same fixed questions, asked every time, to compare versions fairly |
| **Benchmarks** | `backend/scripts/retrieval_benchmark.py`, `verify_benchmark.py` | How often search finds the right document; how often the number check catches a wrong number |
| **Speed reports** | `docs/perf/` | P50, P90, P95 reply times, with the command that produced them |

Many tests carry an **ATC** label (automated test case ID from the design document, the SDS), and
every test run ends with a table of them, so a supervisor can match tests to requirements.

Most tests use **fake** AI and fake storage, so they run in about 18 seconds without internet or
paid keys.

---

## 16. How the team works

```mermaid
flowchart LR
    T["Write a ticket<br/>/dispatch"] --> B["Branch from develop<br/>feat/... or fix/..."]
    B --> W["Write the test first,<br/>then the code"]
    W --> V{"Tests pass?"}
    V -- no --> W
    V -- yes --> C["Commit: [F012] Stream the answer"]
    C --> P["Pull request to develop"]
    P --> M["Release to main"]
```

- **Tickets** are Markdown files in `docs/implementation/`: features (`F…`), bugs (`B…`),
  experiments (spikes). Each starts with an "In plain terms" section.
- **Decisions that are hard to undo** are written as ADRs in `docs/adr/`:

| ADR | Decision |
|---|---|
| 0001 | Two AI calls per question, no more |
| 0002 | Search by meaning and by words together (built, switched off for now) |
| 0003 | Numbers in an answer are checked before it is shown |
| 0004 | The web chat comes before the phone channel |
| 0005 | Private data is hidden before any AI call |

---

## 17. What is not built yet

| Area | State |
|---|---|
| Phone calls, speech-to-text, text-to-speech, voice activation | Not started (comes after the chat, ADR-0004) |
| Sentiment (noticing an angry customer) | Not started |
| Grading chats, evaluation, confidence report, scorecards | Screens show sample data; the grading queue fills but nothing scores it |
| Running the AI on our own machine instead of Azure | Researched (`docs/tech_discovery/local-language-model.md`), not built |
| Number check per product | Planned |
| One-line code to add the widget to any website | Planned |

The full list of open problems is in `docs/known-issues.md`, and the up-to-date status is in
`docs/architecture/current-state.md`.

---

## 18. Where to look when …

| You want to … | Look in |
|---|---|
| understand what a word means | `CONTEXT.md` |
| follow one question from start to finish | `backend/src/orion/pipeline.py`, function `run` |
| change what ORION says or how it behaves | `backend/src/orion/prompts.py`, `bahl_prompts.py` |
| change when a chat goes to a human | `backend/src/orion/escalation.py`, and the Settings screen |
| change what counts as private data | `backend/src/orion/pii.py` |
| change the number check | `backend/src/orion/verify.py` |
| change how documents are cut up | `backend/src/orion/chunker.py`, `ingest.py` |
| see how a chat message is handled | `backend/src/orion/chat.py`, function `_handle` |
| add a staff feature to the server | `backend/src/orion/staff_api.py` |
| add a database table or column | `backend/src/orion/db.py`, then a new file in `backend/alembic/versions/` |
| change the chat box | `frontend/src/components/ChatWidget.jsx` |
| change an admin screen | `frontend/src/admin/screens/` |
| change the phone app | `Mobile/src/screens/` |
| change a setting | `backend/.env` (and add new ones to `backend/.env.example`) |
| see why something was decided | `docs/adr/` |
| see how fast ORION is | `docs/perf/` |

---

## 19. The whole story in one diagram

```mermaid
flowchart TB
    subgraph Before["Before any customer arrives"]
        DOC["Administrator uploads documents"] --> ING["Cut into chunks,<br/>meaning numbers"] --> QD[("Qdrant")]
    end

    subgraph During["During a chat"]
        CU["Customer asks"] --> PII["Hide private data"]
        PII --> RULE{"Needs a human?"}
        RULE -- no --> AI1["AI 1: topic"]
        AI1 --> SR["Search"]
        QD --> SR
        SR --> AI2["AI 2: write"]
        AI2 --> CHK{"Numbers check out?"}
        CHK -- yes --> ANS["Answer line by line"]
        CHK -- "no, twice" --> CASE
        RULE -- yes --> CASE["Case for an operator"]
        CASE --> OP["Operator takes over"]
    end

    subgraph After["After the chat"]
        ANS --> SAVE[("PostgreSQL:<br/>chat, sources, timings")]
        OP --> SAVE
        SAVE --> SUM["Summary for staff"]
        SAVE --> ANON["Words removed after 90 days"]
        SAVE --> DASH["Admin dashboard and reports"]
    end
```
