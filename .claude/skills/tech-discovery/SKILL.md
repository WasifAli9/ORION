---
name: tech-discovery
description: Rules for writing and editing technical discovery documents in docs/tech_discovery/. Covers component-level technical exploration, spike results, and technology evaluation. Auto-invokes when working on tech discovery files.
---

# Technical Discovery Documents

## When This Applies

Any time you are reading, writing, or editing files in `docs/tech_discovery/`.

## What Tech Discovery Docs Are

Tech discovery documents capture **how** we plan to build (or evolve) a component. They are the exploration phase — investigating options, running spikes, evaluating technologies, and making recommendations. Once decisions are made, the conclusions move into `docs/architecture/` and `docs/adr/`.

Perf investigations on this repo (e.g. `docs/perf/<datastore-a>-vs-<datastore-b>-comparison.md`) are tech discovery in spirit. New tech-discovery work should land under `docs/tech_discovery/`; existing `docs/perf/*` content can stay where it is and be cross-linked.

## Structure

One file per component or evaluation:

```
docs/tech_discovery/
  <service-a>.md
  <service-b>.md
  database_provider.md          (e.g. datastore tradeoffs)
  queue_topology.md             (message-broker patterns, concurrency, retry strategy)
  infrastructure.md             (deploy/autoscale, cache sizing, storage posture)
  observability.md
```

### Document Template

```markdown
# Tech Discovery: [Component / Topic Name]

| | |
|---|---|
| **Status** | draft / in-progress / complete |
| **Release** | 0.1 |
| **Owner** | @name |
| **Last Updated** | YYYY-MM-DD |

## Problem Statement

What technical problem are we solving? What does this component need to do? Include constraints (latency targets, throughput SLOs, billing budget, deploy cadence).

## Options Evaluated

### Option A: [Name]
- Description
- Pros
- Cons
- Cost implications (infra sizing, autoscale ceiling, vendor billing)

### Option B: [Name]
- ...

## Recommendation

Which option and why. Reference the ADR if one was created.

## Open Questions

Unresolved technical questions that need spikes or further investigation. Each question should map to either:
- An entry under `docs/implementation/spikes/` (if it needs a time-boxed experiment), or
- An external doc / vendor confirmation that has not yet been done.

## Spike Results

Results from any technical spikes. Reference the spike docs by filename and link to the measurement reports under `docs/perf/` or to ADRs that came out of them.
```

## Rules

1. **One doc per component or topic.** Do not create separate docs per technology option — keep options within the same component doc so the comparison is colocated.
2. **Status tracking.** Always update the Status field: `draft` → `in-progress` → `complete`.
3. **Link to ADRs.** When a decision is made, write an ADR in `docs/adr/` and link to it from the Recommendation section.
4. **Link to architecture.** Once complete, the resulting architecture should be documented in `docs/architecture/`. Link from the tech discovery doc.
5. **Spike results are permanent.** Even if a spike leads to a rejected option, keep the results. They prevent re-investigation later.
6. **No implementation details.** If you're writing code snippets, API contracts, or test cases, that belongs in `docs/implementation/features/`, not here.
7. **Tech discovery must complete before features are created.** Implementation feature docs in `docs/implementation/features/` should not exist for a component until its tech discovery is `complete`.
8. **Cross-link existing perf reports.** When the recommendation is grounded in a perf study under `docs/perf/` or `docs/perf/`, cite the report file directly.

## Plain language

Write for a reader who is not technical: short sentences, everyday words, the point first,
and a Mermaid flowchart for any process or decision. See `AGENTS.md` → Documentation.
