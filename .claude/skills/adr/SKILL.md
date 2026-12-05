---
name: adr
description: Rules for writing Architecture Decision Records in docs/adr/. Covers ADR format, numbering, immutability rules, and when to create new ADRs. Auto-invokes when working on ADR files.
---

# Architecture Decision Records (ADRs)

## When This Applies

Any time you are reading, writing, or editing files in `docs/adr/`.

## What ADRs Are

ADRs capture **why** a significant technical decision was made. They record the context, options considered, and rationale. They are the historical trail that prevents the team from relitigating past decisions without new information.

## Format

File naming: `NNNN-the-decision-as-a-sentence.md` (e.g., `0001-two-llm-calls-per-turn.md`). Sequence is global across the repo, zero-padded to four digits. The title states the decision itself, not the topic.

```markdown
---
status: proposed | accepted | superseded by ADR-NNNN | deprecated
---

# <The decision, as a sentence>

<One or two paragraphs: what is decided and how it works, in plain words.>

## Why this is not obvious

<The tension: what a reasonable engineer would do instead, and why that is wrong here.
Include reproducible numbers where the decision is performance-related.>

## Considered options

**<Option>.** <What it is.> Rejected / Chosen: <why>.

**<Option>.** ...

## Consequences

<What follows from the decision: what it costs, what it rules out, what it makes easy.>
```

When a later ticket changes how an accepted decision is applied without reversing it, append a section `## Amended by ticket <id>: <what changed>` with **What changed**, **Nothing in the reasoning above is retracted** (or what is), and **Why**. Reversing the decision itself needs a new ADR.

## Rules

1. **ADRs are immutable.** Once an ADR has status `accepted`, its body is never rewritten. A change in how it is applied is an appended `## Amended by ticket` section; a reversal is a new ADR that supersedes it, and the old ADR's status becomes `superseded by ADR-NNNN`.
2. **Sequential numbering.** ADRs are numbered sequentially (`0001`, `0002`, `0003`...). Never reuse a number, even if an ADR is deprecated. Sequence is global across the repo.
3. **One decision per ADR.** Do not bundle multiple decisions into a single ADR. If a tech discovery results in three decisions, write three ADRs.
4. **Link from tech discovery.** When you write an ADR based on a tech discovery, add a link to the ADR in the tech discovery doc's Recommendation section.
5. **Link from architecture.** Architecture docs should reference relevant ADRs so readers can understand the reasoning behind the current design.
6. **Link from the README index.** Update `docs/adr/README.md`'s Index table with the new ADR row.
7. **Not every decision needs an ADR.** Write ADRs for decisions that are: hard to reverse, affect multiple components, involve significant tradeoffs, or will be questioned later. Routine choices (library version bump, config tweak, single-file refactor) do not need ADRs.
8. **Keep them short.** An ADR that takes more than 5 minutes to read is doing too much; split it.
9. **Status transitions:**
   - `Proposed` → written but not yet agreed on by the team
   - `Accepted` → agreed and being implemented; date the acceptance
   - `Deprecated` → no longer relevant (e.g., the component was removed)
   - `Superseded by ADR-NNNN` → a new decision replaced this one

## Plain language

Write for a reader who is not technical: short sentences, everyday words, the point first,
and a Mermaid flowchart for any process or decision. See `AGENTS.md` → Documentation.
