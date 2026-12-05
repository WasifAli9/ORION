---
name: feature-implementation
description: Rules for creating, editing, and managing feature implementation documents in docs/implementation/features/. Covers frontmatter format (incl. story: for GitHub issue linking), the mandatory "In plain terms" section, status lifecycle, TDD requirement, test case standards, and branch-status rules. Auto-invokes when working on feature files.
---

# Feature Implementation Documents

## When This Applies

Any time you are reading, writing, or editing files in `docs/implementation/features/`.

## What Feature Docs Are

Feature docs are granular, engineer-written implementation plans. Each doc covers one specific deliverable — small enough for one or two engineers to complete in a sprint. They are the handoff artifact between planning and coding. A feature doc should be detailed enough that Claude (or any engineer) can pick it up and implement it without ambiguity.

A ticket is not only a work order for an engineer — it is also the document that teaches an operator **what this part of the system does and which piece does what**. Tickets that are pure jargon make the user flow impossible to follow.

## Prerequisites

Feature docs should only be created **after** the relevant tech discovery is complete. The lifecycle is:

```
Product Discovery (complete) → Tech Discovery (complete) → Feature docs created
```

For pure bug fixes, security patches, or refactors that do not require a new feature doc, work directly from the issue / known-issue entry — feature docs are for net-new behavior or significant changes.

## Frontmatter (Required)

Every feature doc must start with YAML frontmatter:

```yaml
---
feature: Example Feature
status: draft
release: "0.2"
priority: P0
component: <service-name>
story: ""
owner: @engineer-name
created: YYYY-MM-DD
updated: YYYY-MM-DD
depends_on: []
---
```

### Field Definitions

| Field | Required | Description |
|-------|----------|-------------|
| `feature` | Yes | Human-readable feature name |
| `status` | Yes | `draft`, `ready`, `in-progress`, `review`, or `done` |
| `release` | Yes | Target release version (e.g., "0.2") |
| `priority` | Yes | `P0` (must-have), `P1` (should-have), `P2` (nice-to-have) |
| `component` | Yes | Parent component: a service folder name (see the root AGENTS.md Services table), or `infrastructure` / `cross-service` |
| `story` | Yes | GitHub issue number that this feature serves (the "what/why"), or `""` if none yet. A feature with no story is allowed in `draft` but should gain one before `ready` |
| `owner` | Yes | Engineer responsible |
| `created` | Yes | Date created |
| `updated` | Yes | Date last updated |
| `depends_on` | Yes | List of feature/spike file names (e.g. `F001-example-feature`) this depends on (empty list if none) |

## Filename Convention

**Feature docs are named `F###-<kebab-slug>.md`** under `docs/implementation/features/`. The number is assigned sequentially (zero-padded to 3 digits) at creation time — find the highest existing F-number across `docs/implementation/features/` and increment by one. Numbers do not reset across releases; they monotonically grow across the project's lifetime.

The `<kebab-slug>` portion is descriptive (e.g., `F001-example-feature`). When referencing this feature elsewhere, use the full `F###-<slug>` form in `depends_on` entries and markdown links so `cat docs/implementation/features/<depends_on>.md` resolves the file directly.

In chat / PR titles, the short `F###` reference (e.g., "F015 unblocks F020") is fine — the descriptive slug is in the filename for discoverability.

**Once a ticket file exists, its filename is permanent.** Retitling the work changes the `feature:` frontmatter field, **never the filename.** `depends_on` entries reference filename stems — rename a file and every dependent silently dangles.

## Status Lifecycle & Branch Rules

```
On develop branch:    draft → ready ─────────────────────────────────→ done (after merge)
On feature branch:           ready → in-progress → review → done (then merge)
```

Feature branches are named per the project's commit-prefix convention (`feat/`, `fix/`, `perf/`, `refactor/`, `chore/`). Use the doc's slug **without the `F###-` prefix** in the branch name to keep branches short — e.g., `chore/example-feature` corresponds to `docs/implementation/features/F001-example-feature.md`.

**Critical rules:**

- `draft`: Plan is being written. Missing test cases, incomplete details. **Cannot be picked up for implementation.**
- `ready`: Plan is complete. Test cases are defined. API contracts specified. Dependencies listed. **This is the only status from which work can begin.**
- `in-progress`: **Only exists on a feature branch.** The moment an engineer creates the branch and starts work, status flips to `in-progress`. This status must never appear on `develop` or `main`.
- `review`: Code is written, tests pass, PR is open on GitHub. **Only exists on a feature branch.**
- `done`: Merged to `develop`. Feature is complete.

## `## In plain terms` — required, and it comes FIRST

Every ticket must be readable by someone who does not know the codebase. A ticket that is pure jargon makes the user flow impossible to follow, and the reader ends up trusting the ticket instead of understanding it.

**Two obligations, both load-bearing:**

1. **BEFORE writing the ticket, explain the change to the owner in plain language and get their go-ahead.** Not a summary of what you already wrote — an explanation *first*, in the conversation, in the terms a non-engineer would use. If the explanation is hard to write, the design is not settled and the ticket is premature.
2. **The ticket itself opens with `## In plain terms`**, immediately after the H1 and before `## Summary`.

**What goes in the section:**

- **What is broken or missing today**, described by its effect, not its mechanism — "the report shows no data for audio messages" not "`message_mapping` doesn't include an `attachment` key".
- **What changes**, in the order a person experiences it: who does what, on which screen, and what they see.
- **What each named thing IS**, the first time it appears. `cluster_id` is *"the identifier of the bot cluster this conversation belongs to"*. `token_usage` is *"the breakdown of how many AI tokens each step of a bot response consumed"*. One clause is enough — but never assume the name explains itself.
- **Who is affected** — admin, customer, operator, nobody-visible (internal only).
- **What it would look like if this went wrong**, in observable terms.

**Rules for the section:**

- **Plain language ADDS, it never REPLACES.** The technical body stays exactly as rigorous as before: file paths, line numbers, field names. Do not soften the rest of the ticket to match.
- **Analogy is allowed; vagueness is not.** Every claim in this section must still be true and checkable.
- **Name the real identifiers alongside the plain words**, so the reader can cross to the technical body — *"the working-day start time (`production_day_start`)"* — because the point is to teach the vocabulary, not to avoid it.
- **Length: a few short paragraphs.** If it runs longer than the Summary, the ticket is probably two tickets.

**A ticket without `## In plain terms` is not `ready`** regardless of its test cases.

## Document Template

```markdown
---
feature: [Name]
status: draft
release: "0.2"
priority: P0
component: [component]
story: ""
owner: @name
created: YYYY-MM-DD
updated: YYYY-MM-DD
depends_on: []
---

# [Feature Name]

## In plain terms

What is broken or missing today, described by its effect. What changes, in the order
a person experiences it. Who is affected. What it would look like if this went wrong.
Name each technical thing the first time it appears — "the cluster settings
(`ClusterSettings`)" — so the reader learns the vocabulary.

## Summary

One paragraph: what this feature does and why (technical).

## Acceptance Criteria

- [ ] Criterion 1
- [ ] Criterion 2
- [ ] Criterion 3

## Technical Approach

How this will be implemented. Include:
- Key design decisions
- Data flow
- Integration points with other components (the inter-service boundary (message-broker topic / HTTP call / shared datastore), an external third-party API, datastores, object storage, identity/push providers, etc.)

## API Contract (if applicable)

Endpoints, request/response schemas (request validation, e.g. Zod / Pydantic), error codes. Link to any new route files in `<service>/src/...`.

## Data Model Changes (if applicable)

New tables, columns, relations in the affected service's data model. Document the affected service's schema-migration step (its ORM/migration command) and name which service owns the migration and runs it.

## Dependencies

What must be complete before this can start (other features, spikes, ADRs, infra work).

## Test Cases

### Unit Tests

- Test: [description]
  - Input: [input]
  - Expected: [expected output]

### Integration Tests

- Test: [description]
  - Setup: [preconditions — fixtures, inter-service boundary state, mocked external-API responses, etc.]
  - Action: [what happens]
  - Assert: [expected result]

### Edge Cases

- Test: [description]
  - Scenario: [edge case — duplicate record, retry collision, invalid enum, network timeout, etc.]
  - Expected: [behavior]

### Latency / Quality (if applicable)

- Scenario: [question set and size, e.g., 40 questions from `backend/eval/questions.json`]
- Expected: [what is measured, reported as P50/P90/P95 per stage]

## Files Affected

List of files that will be created or modified, grouped by service. Example:

    <service-name>/
      src/... (new)
      src/...
      src/...
    <other-service-name>/
      src/...
    backend/eval/
      questions.json (labeled questions)

## Estimated Effort

T-shirt size: S / M / L / XL
```

## Rules

1. **Every ticket opens with `## In plain terms` — no exceptions.** A ticket without it is not `ready` regardless of its test cases. See the section above for what it must contain.
2. **No feature is `ready` without test cases.** This is the core TDD gate. The Test Cases section must be fully defined before status can move from `draft` to `ready`. Tests are written before implementation code.
3. **Explain before you write.** Before writing a ticket, explain the change to the owner in plain language in conversation. If the explanation is hard to write, the design is not settled and the ticket is premature.
4. **Granularity matters.** If a feature doc covers more than one sprint of work, break it into smaller features. Each doc = one deliverable.
5. **Acceptance criteria are checkboxes.** Use `- [ ]` format so progress can be tracked.
6. **Files Affected is required.** The engineer (or Claude) must list which files will be created or modified, grouped by service. This enables impact analysis and helps reviewers anticipate scope.
7. **Dependencies must reference file names.** `depends_on` uses the feature/spike doc filename (without `.md`), not a prose description.
8. **Update the `updated` date.** Every edit to the feature doc must update this field.
9. **API contracts are binding.** Once a feature is `ready`, the API contract in the doc is the contract. Changes require updating the doc and notifying dependent features.
10. **Cross-service work needs cross-service tests.** If the feature touches more than one service, the Integration Tests section must include at least one test that exercises the inter-service boundary (message-broker topic / HTTP call / shared datastore) (e.g., produce from one service, assert the consumer's side effect).
11. **Schema changes name an owning service.** When `Data Model Changes` is non-empty, the doc must name which service owns the migration and runs it (its ORM/migration command), and any follow-up steps.
12. **Data-model / index changes are explicit.** A ticket that changes stored shape must name what else has to move with it: migrations, indexes, and any backfill of existing rows. MongoDB is schema-less but indexes and aggregation pipelines still need coordinating.
13. **The slug never changes.** Once a ticket file exists, its filename is permanent. Retitling the work changes the `feature:` frontmatter field, not the filename.

## Plain language

Write for a reader who is not technical: short sentences, everyday words, the point first,
and a Mermaid flowchart for any process or decision. See `AGENTS.md` → Documentation.
