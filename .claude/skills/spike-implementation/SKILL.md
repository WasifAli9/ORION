---
name: spike-implementation
description: Rules for creating, editing, and managing spike documents in docs/implementation/spikes/. Spikes are time-boxed experimental tasks. Covers the mandatory "In plain terms" section, frontmatter (incl. story: for GitHub issue linking), acceptance criteria gating, human approval requirement, disposition options, and branch-status rules. TDD does NOT apply to spikes. Auto-invokes when working on spike files.
---

# Spike Documents

## When This Applies

Any time you are reading, writing, or editing files in `docs/implementation/spikes/`.

## What Spikes Are

A spike is a **time-boxed experiment** to answer a specific technical question or validate an approach before committing to a production implementation. The output is **knowledge**, not a shipping deliverable. Spike code is exploratory — it may inform a feature implementation, an ADR, or be discarded entirely.

Measurement investigations (latency per stage, retrieval quality, answer accuracy) are a common shape of spike on this platform. They follow the measurement rules in `AGENTS.md`; the spike doc is the planning + findings artifact.

Spikes are NOT features and do NOT follow TDD. They have their own gating rules.

## When To Use a Spike

- Tech discovery surfaced an open question that requires running real code or measurement to answer (e.g., "what's the actual end-to-end throughput of `<endpoint>` after the change?").
- A feature implementation depends on a fact we don't know yet (e.g., "does the datastore's per-statement parameter limit cap our bulk-create batch size?").
- An architectural choice has trade-offs that real measurement can resolve (e.g., "is one revision per service worth the cold-start cost vs. always-warm replicas?").

If the question can be answered by reading docs or vendor specs, it is not a spike — it is tech discovery.

## Prerequisites

Spike docs should only be created **after** tech discovery has identified the open question. The lifecycle is:

```
Tech Discovery (open question identified) → Spike doc created → Spike run → Findings → Human approval → Decision
```

## Frontmatter (Required)

Every spike doc must start with YAML frontmatter:

```yaml
---
spike: Example Spike
status: draft
release: "0.1"
priority: P0
component: <service-name>
story: ""
owner: @engineer-name
created: YYYY-MM-DD
updated: YYYY-MM-DD
timebox: "1 day"
depends_on: []
---
```

### Field Definitions

| Field | Required | Description |
|-------|----------|-------------|
| `spike` | Yes | Human-readable spike name |
| `status` | Yes | `draft`, `ready`, `in-progress`, `review`, or `done` |
| `release` | Yes | Target release version (e.g., "0.1") |
| `priority` | Yes | `P0` (blocks other work), `P1` (informs planned work), `P2` (nice to know) |
| `component` | Yes | Parent component: a service folder name (see the root AGENTS.md Services table), or `infrastructure` / `cross-service` |
| `story` | Yes | GitHub issue number that this spike serves, or `""` if none yet. A spike with no story is allowed in `draft` but should gain one before `ready` |
| `owner` | Yes | Engineer running the spike |
| `created` | Yes | Date created |
| `updated` | Yes | Date last updated |
| `timebox` | Yes | Hard maximum effort (e.g., "1 day", "3 days", "1 week") |
| `depends_on` | Yes | List of feature/spike file names (e.g. `F001-example-feature`, `S001-example-spike`) this depends on (empty list if none) |

## Filename Convention

**Spike docs are named `S###-<kebab-slug>.md`** under `docs/implementation/spikes/`. The number is assigned sequentially (zero-padded to 3 digits) at creation time — find the highest existing S-number across `docs/implementation/spikes/` and increment by one. Numbers do not reset across releases.

The `<kebab-slug>` portion is descriptive. When referencing this spike elsewhere, use the full `S###-<slug>` form in `depends_on` entries and markdown links.

In chat / PR titles, the short `S###` reference (e.g., "S001 blocks F001") is fine — the descriptive slug is in the filename for discoverability.

**Once a ticket file exists, its filename is permanent.** Retitling the work changes the `spike:` frontmatter field, **never the filename.**

## Status Lifecycle & Branch Rules

```
On develop branch:    draft → ready ─────────────────────────────────→ done
On spike branch:             ready → in-progress → review → done
```

Spike branches are named `spike/<slug>` where `<slug>` is the doc filename **without the `S###-` prefix** — e.g., `spike/example-spike` corresponds to `docs/implementation/spikes/S001-example-spike.md`.

**Critical rules:**

- `draft`: plan is being written. Acceptance criteria incomplete. **Cannot be picked up for execution.**
- `ready`: **acceptance criteria are defined.** Disposition options listed. Method described. Timebox set. **This is the only status from which spike work can begin.**
- `in-progress`: **only exists on a `spike/*` branch.** The moment an engineer creates `spike/[name]` and starts work, status flips to `in-progress`. Must never appear on `develop` or `main`.
- `review`: spike code is written, the Findings and Disposition sections are filled. **Only exists on a `spike/*` branch.**
- `done`: **human approver has signed off on the spike result in the Approval section.** Only then is the spike considered completed. Claude cannot self-approve.

## `## In plain terms` — required, and it comes FIRST

Every ticket must be readable by someone who does not know the codebase.

**Two obligations, both load-bearing:**

1. **BEFORE writing the ticket, explain the change to the owner in plain language and get their go-ahead.** Not a summary of what you already wrote — an explanation *first*, in the conversation, in the terms a non-engineer would use.
2. **The ticket itself opens with `## In plain terms`**, immediately after the H1 and before `## Question`.

**What goes in the section:**

- **What we don't know today**, described by its effect — "we don't know whether the database can handle the batch size the feature needs" not "the per-statement parameter limit is unknown".
- **Why it matters now** — what blocks if we don't run this spike.
- **What each named thing IS**, the first time it appears. One clause is enough — never assume the name explains itself.
- **Who is affected** if the spike's answer changes the plan.
- **What it would look like if we skipped this spike and guessed wrong**, in observable terms.

**Rules for the section:**

- **Plain language ADDS, it never REPLACES.** The technical body stays exactly as rigorous as before.
- **Analogy is allowed; vagueness is not.** Every claim must still be true and checkable.
- **Name the real identifiers alongside the plain words** — *"the batch insert limit (`max_parameters`)"* — to teach the vocabulary, not avoid it.
- **Length: a few short paragraphs.** If it runs longer than the Question, the spike is probably two spikes.

**A spike without `## In plain terms` is not `ready`** regardless of its acceptance criteria.

## Document Template

```markdown
---
spike: [Name]
status: draft
release: "0.1"
priority: P0
component: [component]
story: ""
owner: @name
created: YYYY-MM-DD
updated: YYYY-MM-DD
timebox: "1 day"
depends_on: []
---

# [Spike Name]

## In plain terms

What we don't know today, described by its effect. Why it matters now — what blocks.
What each named thing IS the first time it appears. Who is affected if the answer
changes the plan. What it would look like if we skipped this and guessed wrong.

## Question

The single, specific technical question this spike answers. One sentence.

## Why This Spike

Which tech discovery doc, ADR, or feature surfaced this question? What blocks if we do not run it? What does the answer unblock?

## Prerequisites

Concrete checklist of everything the operator must have in hand **before** the spike can start. The goal: when this section is read, the operator knows exactly what to gather (LLM keys, local stack, documents, question set) so they aren't blocked mid-spike. Each item should answer "where do I get this" or "who provisions it."

Common categories for this platform:
- **LLM access** — Foundry endpoint, key and deployment names filled in `backend/.env`
- **Local stack** — `docker compose up -d` in `backend/` (Postgres, Redis, Qdrant) and the API running
- **Knowledge base** — the demo documents ingested into Qdrant, and which ones
- **Question set** — the labeled questions from `backend/eval/` the spike runs against
- **Speech assets** (voice spikes) — authorized recordings and their human transcripts
- **Estimated total prep time** — single number so the operator knows whether to start now or wait

## Acceptance Criteria

What does "we have learned enough" look like? Concrete and measurable. **Required before status can move from `draft` to `ready`.**

- [ ] Measured X under conditions Y, with at least N samples and a run duration of at least 5 minutes (per project minimum)
- [ ] Documented failure mode Z if it occurs
- [ ] Compared against baseline W (cite the baseline report path)

## Disposition Options

The set of outcomes this spike could lead to. The Disposition section will pick one (or propose a new one).

1. **Option A**: continue with the original plan; record measurements as the new baseline.
2. **Option B**: revise approach (specify what changes).
3. **Option C**: write a new ADR superseding the existing decision (specify which ADR).
4. **Option D**: scrap the approach; no production code from this spike.

## Method

How the spike will be run. Tools, environment (dev only by default), sample data, what we will measure, what we will NOT measure (out of scope).

If the spike measures latency or quality: state the question set, the sample size and the exact command that reproduces the numbers, and report P50/P90/P95 (never a mean alone).

## Code Location

- **Branch:** `spike/[name]`
- **Path:** where the experimental code lives in the repo
- **Merge intent:** explicitly state whether the branch is intended to merge or be discarded

## Findings

*Filled in during the spike. Empty in `draft`/`ready`.*

- What we measured / built / observed
- Surprises and gotchas
- Numbers (latency, cost, failure rate, etc.) — as distributions with the sample size
- Links to logs, screenshots, raw data, the measurement report under `docs/perf/`

## Disposition

*Filled in during `review`. Picks one of the Disposition Options (or proposes a new one).*

**Selected option:** [A/B/C/D/new]

**Reasoning:** why this option, given the findings.

**Follow-up actions:**

- [ ] Action 1 (e.g., "open feature doc XYZ")
- [ ] Action 2 (e.g., "supersede ADR-NNNN with ADR-MMMM")

## Approval

**Required before moving to `done`. A human approver must sign off here.**

| Approver | Date | Notes |
|---|---|---|
| @name | YYYY-MM-DD | Brief comment on the disposition |

## Files Affected

Spike code paths and any docs/ADRs the disposition will trigger edits to.

## Estimated Effort

Must match `timebox` in frontmatter. If exceeded, stop and escalate.
```

## Rules

1. **Every spike opens with `## In plain terms` — no exceptions.** A spike without it is not `ready` regardless of its acceptance criteria. See the section above for what it must contain.
2. **Explain before you write.** Before writing a spike, explain it to the owner in plain language in conversation. If the explanation is hard to write, the question is not settled and the spike is premature.
3. **Acceptance criteria are required for a spike to be marked `ready` for execution.** Without explicit, measurable criteria, a spike stays in `draft`. This is the gating rule for `draft → ready`.
4. **Human approval is required on the spike result for it to be considered completed.** The Approval section must be filled by a human approver before status moves from `review` to `done`. This is the gating rule for `review → done`. Claude cannot self-approve a spike.
5. **TDD does not apply to spikes.** Tests are not required. The spike's acceptance criteria are the gating contract instead.
6. **Spikes are time-boxed.** The `timebox` field is a hard maximum. If exceeded without an answer, stop, document "inconclusive" in Findings, and escalate. Extending the timebox requires updating the field and recording the reason in the doc.
7. **Spike code lives on `spike/*` branches, never on `feat/*` / `fix/*`.** The branch name distinguishes spikes from features at the git level.
8. **Spike code may be discarded.** A spike that lands on Disposition Option D produces no merged code. The spike doc itself is the durable artifact.
9. **Findings inform decisions, not vice versa.** A spike's outcome can produce a new ADR, an update to a feature plan, or a scrap decision — but the spike doc itself does not modify ADRs or features. Those edits are separate PRs that cite the spike.
10. **Measurement discipline.** Spikes that measure follow the measurement rules in `AGENTS.md`: same question set and knowledge-base snapshot for every configuration compared, P50/P90/P95 with sample size, the reproducing command, and negative results reported.
11. **Update the `updated` date on every edit.**
12. **Granularity matters.** One spike = one question. If a spike is answering more than one question, split it.
13. **The slug never changes.** Once a spike file exists, its filename is permanent. Retitling the work changes the `spike:` frontmatter field, not the filename.

## Plain language

Write for a reader who is not technical: short sentences, everyday words, the point first,
and a Mermaid flowchart for any process or decision. See `AGENTS.md` → Documentation.
