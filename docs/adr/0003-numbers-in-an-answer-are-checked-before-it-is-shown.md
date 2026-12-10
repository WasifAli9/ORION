---
status: accepted
---

# Numbers in an answer are checked before the customer sees it

Before ORION shows an answer, it checks every number in it (price, fee, date, percentage,
limit) against the passages the answer cites. If a number is not there, ORION rewrites the
answer once using only those passages. If it still fails, ORION does not guess: it says it
cannot confirm the answer and offers a human.

```mermaid
flowchart TD
    D[Draft answer] --> C{All numbers found<br/>in the cited passages?}
    C -- yes --> S[Show the answer with its sources]
    C -- no --> R[Rewrite once, using only the passages]
    R --> C2{All numbers found now?}
    C2 -- yes --> S
    C2 -- no --> N[Say: I can't confirm that.<br/>Offer a human.]
```

## Why this is not obvious

AI models write fluent answers, and a wrong fee looks just as convincing as a right one. A
customer who is told the wrong price is worse off than one who is told "I can't confirm that".
Most chatbots only ask the model to "use the documents" and trust it. Our prototypes did the
same, and their test runs found wrong numbers that way.

Numbers are the claims that hurt most when wrong and the easiest to check exactly, so we start
there.

## Considered options

**Trust the model.** What the prototypes did. Rejected: nothing catches a wrong number.

**Ask a second AI to judge every claim.** Catches more than numbers, but adds another AI call and
its delay to every answer. Kept for later, for claims that are not numbers.

**Check numbers in code, retry once, then say "can't confirm".** Chosen. The check takes
milliseconds.

## Consequences

Numbers are compared after removing commas, currency words and Urdu digits, so "Rs. 5,500",
"5500" and "۵۵۰۰" match. A correct answer whose number is written differently from the document
(for example "five thousand") may be refused; we accept that and will measure how often it
happens. Every answer stores which numbers were checked and which failed, so staff can see why.

## Amended by ticket F007 (2026-12-09)

The numbers are now checked against **all passages the AI read**, not only the ones it cites. Since B004 the
AI reads up to 60 passages and often leaves some out of its sources, so correct answers were refused
("PKR 50", "24/7"). An invented number is still refused. The price: a real number used for the wrong product
is caught less often.

## Amended by ticket F012 (2026-12-10)

The answer is now shown line by line while it is written. Each line is checked before it is shown. A line
with a number not in the passages is never shown: ORION stops showing lines, rewrites the answer once, and
the checked answer replaces what was on screen.
