---
status: accepted
---

# Every customer question makes two AI calls

For each question ORION calls the AI twice. The first call (**classification**) works out what
the question is about and rewrites it as a clear search question. The second call
(**generation**) writes the answer from the passages the search found. This is how all of our
earlier chatbot prototypes worked, and we keep it.

```mermaid
flowchart LR
    Q[Question] --> C1[AI call 1: classification<br/>fast model, short answer in JSON]
    C1 --> S[Search the documents]
    S --> C2[AI call 2: generation<br/>writes the answer]
    C2 --> A[Answer]
```

> **Update, 2026-12-07:** both calls now use `gpt-4.1-mini`, the model on the owner's Azure account.
> The search also makes one small embedding call per topic (see ADR-0002). If Azure is silent for a
> few seconds, the same call is also sent to a backup address (F004); it is not a third step.

> **Update, 2026-12-09:** a finished chat also gets one AI call for its summary (F008). It runs in the
> background, per chat and not per question, so it adds no waiting time for the customer.

> **Update, 2026-12-10:** the answer is now shown line by line while the second call writes it (F012), and
> the second call may ask one clarifying question instead of answering (F013). Neither adds an AI call.

## Why this is not obvious

Every AI call adds waiting time for the customer. Our earlier prototypes measured the
classification call at about 2.5 to 4 seconds. One call that searches and answers in one go
would be faster.

But the first call earns its time. It turns a follow-up like "what about its fee?" into "Fibre
50 package: monthly fee", which finds much better passages. It also spots "I want a person",
goodbyes and off-topic requests, so those never reach the search or the answer step. And it
gives the intent the chat widget shows.

## Considered options

**One call, search on the raw question.** Faster. Rejected: follow-up questions search badly,
and we lose the intent and the early exits.

**Two calls, as in the prototypes.** Chosen. The first call uses a fast model (DeepSeek-V4-Flash)
with a short prompt and a short reply, to keep its cost low.

## Consequences

The first call must stay small: a short prompt, only the last two turns of history, and a JSON
reply of at most 512 tokens. Both calls are timed separately in every turn
(`ClassificationTime`, `GenerationTime`), so we can see exactly what each one costs. Adding a
third AI call needs its own ADR and a measurement.
