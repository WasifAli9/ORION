# Domain docs

How agents should use this repo's domain documents.

## Read these before exploring

- **`CONTEXT.md`** at the repo root: what ORION's words mean.
- **`docs/adr/`**: the decisions that touch the area you are about to change.

If one of these does not cover your topic yet, carry on. Do not create them upfront; add a word
or a decision when it is actually settled.

```mermaid
flowchart LR
    Q[New task] --> C[Read CONTEXT.md]
    C --> A[Read the ADRs for this area]
    A --> K[Check docs/known-issues.md<br/>and docs/implementation/]
    K --> W[Plan or start the work]
```

## Use the glossary's words

When you name a concept in a ticket title, a test name or a document, use the word from
`CONTEXT.md`. Do not invent a synonym. If the word you need is missing, either you are inventing
language the project does not use, or there is a real gap: add the word to `CONTEXT.md`.

## Say when you go against an ADR

If your change contradicts an accepted ADR, say so plainly instead of quietly overriding it:

> _Goes against ADR-0001 (two AI calls per turn), but worth reopening because…_
