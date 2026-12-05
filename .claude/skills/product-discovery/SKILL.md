---
name: product-discovery
description: Rules for writing and editing product discovery documents in docs/product_discovery/. Covers changelog format, versioning conventions, and scope definition standards for this platform's customer-facing surface (external-facing clients such as apps, portals, third-party integrators). Auto-invokes when working on product discovery files.
---

# Product Discovery Documents

## When This Applies

Any time you are reading, writing, or editing files in `docs/product_discovery/`.

## What Product Discovery Docs Are

Product discovery documents define **what** we are building and **why** for the backend's external-facing surface. They are not technical architecture or implementation docs. They cover: the contract with external-facing clients (apps, portals, third-party integrators), domain workflows, third-party integration expectations, RBAC model from the user's perspective, and the data/insights the customer relies on.

Internal-only changes (refactors, infra moves, perf fixes) generally do not need product discovery — those start at tech discovery.

## Structure Conventions

The main product discovery document (`product_discovery.md`) is a living document that evolves across releases. It always reflects the **current** product scope.

### Changelog (Required)

The product discovery doc must have a `## Changelog` section immediately after the Table of Contents. Every time scope changes, add an entry:

```markdown
## Changelog

### 0.2 — [Month YYYY]
- Added: [what was added]
- Changed: [what changed]
- Removed: [what was removed]
- Clarified: [what was ambiguous and is now pinned down]

### 0.1 — May 2026
- Initial product discovery captured during the initial datastore migration window
```

Use these prefixes: `Added`, `Changed`, `Removed`, `Clarified`.

### Version Tagging

Every section that was introduced or significantly changed in a specific release should not be individually tagged — the Changelog is the single source of truth for what changed when.

## Rules

1. **Living document.** Always update in place. Do not create version copies (e.g., `product_discovery_v2.md`). Git history captures past states.
2. **Changelog first.** Before editing content, add the changelog entry for the current release. This ensures no change goes unrecorded.
3. **Edge cases are mandatory.** Every feature section must include an edge cases table. Format: `| Scenario | Expected Behavior | Resolution |`. Examples that must show up here: duplicate records, retry collisions during an external sync, status/enum violations, upload failures, auth-mode mismatches, etc.
4. **Out-of-scope is explicit.** Features not in the current release must be listed in the "Out of Scope" section with a reason and expected release.
5. **Language is precise.** Use "must", "should", "may" deliberately. "Must" = non-negotiable for the release. "Should" = strongly recommended. "May" = optional/nice-to-have.
6. **No technical architecture.** If you find yourself writing about database schemas, API endpoints, queue topology, or code patterns, that belongs in `docs/tech_discovery/` or `docs/architecture/`, not here.
7. **Reference research docs as historical.** Vendor research or one-off market analyses are reference artifacts. They are not updated in place — they are historical references.
8. **The external-client contract belongs here.** Anything that constrains how external-facing clients (apps, portals, or third-party integrators) interact with the API (response shape, error codes a client UI relies on, status transitions a screen renders, asset-URL expectations) is in scope for product discovery — even if the immediate trigger was a backend change.

## Plain language

Write for a reader who is not technical: short sentences, everyday words, the point first,
and a Mermaid flowchart for any process or decision. See `AGENTS.md` → Documentation.
