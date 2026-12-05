---
name: architecture
description: Rules for writing and maintaining architecture documents in docs/architecture/. Covers system diagrams, component relationships, data models, API contracts, and current system state. Auto-invokes when working on architecture files.
---

# Architecture Documents

## When This Applies

Any time you are reading, writing, or editing files in `docs/architecture/`.

## What Architecture Docs Are

Architecture documents describe **how the system works right now**. They are the living reference for the current state of the codebase. When the system changes, these docs must be updated. They answer: "If someone new joins the team today, what do they read to understand the system?"

## Relationship to Other Docs

- **Tech discovery** (`docs/tech_discovery/`) is the exploration: "we investigated X, Y, Z and chose Y." Tech discovery may become stale.
- **Architecture** is the result: "the system currently uses Y, here's how it works." Architecture must never be stale.
- **ADRs** (`docs/adr/`) are the reasoning: "we chose Y because of A, B, C." ADRs are immutable history.

## Structure

```
docs/architecture/
  system_overview.md          High-level: how all components connect (entry point)
  <service-a>.md              # one component doc per service (see root AGENTS.md)
  <service-b>.md              # one component doc per service (see root AGENTS.md)
  data_model.md               Current data model / schema overview, key entity relationships
  infrastructure.md           Cloud infra (deploy target, datastores, cache), envs
  api_contracts.md            API boundaries between components and external consumers
```

### Document Template

```markdown
# Architecture: [Component Name]

**Last verified:** YYYY-MM-DD
**Reflects release:** 0.x

## Overview

One-paragraph description of what this component does and where it fits.

## Component Diagram

[Mermaid or ASCII diagram]

## Data Flow

Step-by-step: what data enters, how it's processed, what comes out.

## Key Interfaces

APIs, message queues, events — how this component communicates with others.

## Dependencies

What this component depends on (internal services and external — datastores, object storage, message broker, cache, identity/push providers, third-party APIs, etc.).

## Current Limitations

Known constraints or technical debt. Cross-link to entries in `docs/known-issues.md` where applicable.
```

## Rules

1. **Always current.** If you implement a change that affects architecture, update the relevant architecture doc in the same PR. Architecture docs that don't match the code are worse than no docs.
2. **Last verified date.** Every architecture doc has a `Last verified` date. Update it when you confirm the doc matches reality (even with no edits).
3. **Diagrams are required.** Every component doc must have at least one diagram (Mermaid preferred for git-friendliness). Text-only architecture docs are not acceptable.
4. **system_overview.md is the entry point.** It must link to all component docs. A new team member should be able to read system_overview.md and understand how the entire system fits together.
5. **API contracts are authoritative.** If there's a conflict between code and `api_contracts.md`, the doc is wrong and must be updated. But the doc should be the reference developers check before integrating.
6. **data_model.md tracks schema changes.** Include a changelog at the bottom listing schema migrations / schema-migration events with dates and brief descriptions. The schema is the source-of-truth for each service's datastore.
7. **No aspirational content.** Architecture docs describe what IS, not what WILL BE. Future plans go in tech discovery or implementation features.
8. **Cross-link with operator docs.** When architecture relies on manually-applied infra (env vars, deploy-target config, storage tokens, cache access keys), link to the relevant entry in `docs/operator-docs/`.

## Plain language

Write for a reader who is not technical: short sentences, everyday words, the point first,
and a Mermaid flowchart for any process or decision. See `AGENTS.md` → Documentation.
