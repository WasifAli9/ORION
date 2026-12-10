---
feature: Ask one clarifying question when the answer depends on it
status: review
release: "0.1"
priority: P1
component: backend
story: ""
owner: "@Hassamra800"
created: 2026-12-10
updated: 2026-12-10
depends_on: [F001-use-bahl-prompts-unchanged]
---

# Ask one clarifying question when the answer depends on it

## In plain terms

Some questions have two right answers. "What is the account maintenance fee?" has one figure for a
Conventional account and another for an Islamic one. Until now ORION picked one without saying so.

Now, when the documents give different answers for a choice the customer has not named, and the
difference changes the answer, ORION asks **one** short question that names the options: "Do you mean
the Conventional or the Islamic account?" When the customer has named it, ORION answers directly.
It never asks twice about the same thing. When the customer wants to learn about a whole family of
products ("tell me about the debit cards"), ORION does not ask: it gives a short overview of each one.

This works the way the earlier prototypes did it (Orion-2 for Bank Alfalah, Orion-4 for UBL): one rule
in the answer prompt. It adds **no AI call and no waiting time**. The admin page counts these replies
as "Asked to clarify".

If this went wrong, ORION would ask questions it does not need to, or keep guessing between two fees.

```mermaid
flowchart TD
    Q[Question] --> D{Documents give different answers<br/>for a choice the customer did not name?}
    D -- no --> A[Answer directly]
    D -- yes --> C[Ask one question naming the options]
    C --> R[Customer picks one] --> A
```

## Summary

`CLARIFY_RULE` (`prompts.py`) is added after the bank's prompt and `SOURCES_RULE`; the bank file stays word
for word (F001). It overrides the bank rule "do NOT ask for clarification" for broad questions and products
with several variants. The first, softer wording (Orion-2) made the AI ask on 0 of 9 questions; the firmer
wording from Orion-4's "Broad or Ambiguous Queries (CRITICAL)" made it ask on 2 of 4 broad ones. The AI ends a clarifying reply with `SOURCES: clarify`; `citations.py` removes that line and
`pipeline.py` sets the outcome `clarified`. A clarification does not count as an unresolved turn, and it is
never saved in the answer cache (it has no source). SRS: Module 7 FE-2 and FE-6, FR16.1, FR2.8.

## Acceptance Criteria

- [x] The answer prompt contains the rule; the bank's prompt file is unchanged.
- [x] A reply ending `SOURCES: clarify` has outcome `clarified`, no sources, and the line is removed.
- [x] The admin outcome counts show "Asked to clarify" (English and Urdu).
- [x] Tried with the real AI: "I want to open an account" and "What is the profit rate?" get one clarifying
      question; questions that name the product are answered directly.
- [x] A question about a whole product family ("tell me about the debit cards") gets an overview per
      product, not a clarifying question (rule changed on 2026-12-10, no example question in the prompt).
- [ ] "What is the account maintenance fee?" still gets one account's fee without asking (known issue).
- [ ] After an overview, "what is the annual fee?" gets a table for every product, not "which one?"
      (known issue).

## Test Cases

`backend/tests/test_pipeline.py`: `test_a_clarifying_question_is_marked_and_has_no_sources`.
`backend/tests/test_prompts.py`: `test_the_answer_prompt_allows_one_clarifying_question`.

## Not in this ticket

| Left out | Why |
|---|---|
| A separate AI call or tool to decide when to ask | Would add a third AI call (ADR-0001) |
| A clarification button in the widget | The question is plain text; the customer types the answer |

## Files Affected

    backend/
      src/orion/prompts.py
      src/orion/citations.py
      src/orion/pipeline.py
      tests/test_pipeline.py
      tests/test_prompts.py
    frontend/
      src/admin/copy.js

## Estimated Effort

S
