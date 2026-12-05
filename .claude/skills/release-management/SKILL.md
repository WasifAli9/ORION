---
name: release-management
description: Rules for release scope documents in docs/releases/, version scheme, git flow conventions, and merge rules. Auto-invokes when working on release files or discussing release planning.
---

# Release Management

## When This Applies

Any time you are reading, writing, or editing files in `docs/releases/`, or when discussing release planning, versioning, or merge workflows.

## Version Scheme

- `0.x` — pre-1.0 releases (current pre-1.0 phase). Each merge of `develop` → `main` corresponds to a release; the version is bumped per the change shape (see semver below).
- `1.0.0` — first frozen production release with a published external API contract. Follows strict semantic versioning after this.

### Semantic Versioning

- **Major** (X.0.0): Breaking changes to the public API surface — request/response shapes that external clients depend on, auth flow, error-code semantics, public webhook payloads.
- **Minor** (0.X.0): New features, non-breaking additions, new endpoints, new capabilities.
- **Patch** (0.0.X): Bug fixes, perf improvements, dependency updates, internal refactors with no external behavior change.

Current release: see `docs/releases/` for the highest-numbered file.

## Git Flow

```
main ← production. Only receives merges from develop. Never commit directly.
  └── develop ← SIT (system integration testing). Feature/fix/perf branches merge here first.
        ├── feat/<short-name>      ← from develop, merges back to develop
        ├── fix/<short-name>       ← bug fix
        ├── perf/<short-name>      ← perf improvement
        ├── refactor/<short-name>  ← non-behavior-changing refactor
        ├── chore/<short-name>     ← deps / tooling / CI
        └── spike/<short-name>     ← time-boxed experiment (see spike-implementation skill)
```

### Branch Rules

- `main`: Protected. Only receives merges from `develop`. Each merge = a release. Tagged with version.
- `develop`: SIT integration branch. Feature/fix/perf branches merge here after GitHub PR review.
- Working branches: named `<type>/<short-kebab-name>` matching the implementation/spike doc filename when applicable.

### Merge Workflow

1. Engineer creates `<type>/<name>` from `develop`.
2. Implements change. Local verification: `uv run pytest` and `uv run ruff check .` in `backend/`, `npm run build` in `frontend/`.
3. PR opened against `develop` with `gh pr create --base develop --fill`.
4. Reviewers comment in PR threads; the `pr-feedback` skill addresses each thread.
5. PR merges to `develop` → build the SIT image with the `build-image-archive` skill and deploy it to SIT.
6. Feature status in doc becomes `done` on `develop`.
7. When the release scope is met, run `/release-index` to generate/update `docs/releases/[version].md`.
8. Merge `develop` → `main`, tag with version, build the prod image with the `build-image-archive` skill and deploy it.

**Default to SIT only.** Generic phrasing ("test the deploy") means SIT. Touch prod only when prod is explicitly named.

## Release Doc Format

Release docs live in `docs/releases/` and are **auto-generated** by the `/release-index` command. They can be manually adjusted for narrative context after the final regeneration before merge.

File naming: `[version].md` (e.g., `0.1.md`, `0.2.md`, `1.0.0.md`)

```markdown
# Release [Version]

| | |
|---|---|
| **Release Date** | YYYY-MM-DD (or "Planned") |
| **Status** | planning / in-progress / released |
| **Goal** | One-sentence release goal |

## Release Goal

What this release achieves and why it matters. 2-3 sentences max.

## Features

| Feature | Component | Priority | Status | Owner |
|---------|-----------|----------|--------|-------|
| [name] | <service-name> | P0 | done | @name |

## Spikes

| Spike | Component | Disposition | Approver |
|-------|-----------|-------------|----------|
| [name] | infrastructure | Option C → ADR-NNNN | @name |

## ADRs

| # | Title |
|---|-------|
| [0001](../adr/0001-two-ai-calls-per-turn.md) | Every customer question makes two AI calls |

## Out of Scope

Features explicitly deferred to a future release (pulled from product discovery).

## Dependencies & Risks

External dependencies (third-party API stability, datastore quotas, cache sizing), known risks, mitigation plans. Cross-link to entries in `docs/known-issues.md` if any are still open.

## Success Criteria

How we know this release succeeded. Numbers where possible — throughput, p99 latency, error rate, deploy cadence.
```

## Rules

1. **Release docs are frozen after merge to main.** Once `develop` merges to `main` and the release is tagged, the release doc becomes a historical record. Do not edit it retroactively.
2. **Auto-generate before merge.** Always run `/release-index` before merging `develop` → `main`. This ensures the release doc reflects the actual state of all features and spikes.
3. **One release doc per version.** Do not combine releases. Even a minor patch (1.0.1) gets its own doc.
4. **Feature table is the source of truth.** The Features table must match the frontmatter of all feature docs for that release. If they disagree, the feature docs are authoritative.
5. **Status transitions for releases:**
   - `planning` — features being scoped, not all `ready` yet
   - `in-progress` — features are being implemented
   - `released` — merged to main, tagged, prod pipeline succeeded, the affected service(s) healthy on the new image
6. **Tag prod deploys.** When the prod pipeline succeeds, tag `main` with `v<version>` and capture the build id + revision name in the release doc's Status row.
