---
name: release-index
description: Generate or update the release scope document by scanning all feature and spike doc frontmatter. Run /release-index before merging develop to main. Produces docs/releases/[version].md.
disable-model-invocation: true
---

# /release-index — Generate Release Scope Document

## What This Does

Scans all feature docs in `docs/implementation/features/` and spike docs in `docs/implementation/spikes/`, reads their frontmatter, and generates (or updates) the release scope document in `docs/releases/[version].md`. Also indexes ADRs created during the release window.

## Execution Steps

### Step 1: Determine Release Version

Read `CLAUDE.md` (and any `@AGENTS.md` import) for the current release version. This determines which release doc to generate. If `CLAUDE.md` does not yet pin a version, ask the engineer once.

### Step 2: Scan All Implementation Docs

Read every `.md` file in:

- `docs/implementation/features/`
- `docs/implementation/spikes/`

Parse the YAML frontmatter. Collect all features and spikes where `release` matches the current version.

### Step 3: Build Tables

**Features** — group by `component` (a service folder name, or `infrastructure` / `cross-service`). For each feature, record:
- Feature name
- Component
- Priority
- Status
- Owner

Sort within each component by priority (P0 first), then by name.

**Spikes** — separate table. For each spike, record:
- Spike name
- Component
- Status
- Disposition (if reached `review`/`done`)
- Approver (if reached `done`)

### Step 4: Index ADRs Created in This Release Window

List ADRs whose acceptance date falls within this release's start → end. Source: `docs/adr/*.md` files where the Status line includes `Accepted — YYYY-MM-DD`. Build a small table:

| # | Title | Status |
|---|-------|--------|
| 0001 | Example decision | Accepted (YYYY-MM-DD) |

### Step 5: Calculate Summary Stats

For features:
- Total features for this release
- Features `done`
- Features `ready` (not started)
- Features `in-progress` (on a working branch — check if branch exists)
- Features still in `draft` (blocking the release)

For spikes:
- Total spikes
- Spikes `done` (with human approval)
- Spikes `review` (waiting on approval)
- Spikes still `draft`/`ready`/`in-progress`

### Step 6: Pull Out-of-Scope from Product Discovery

Read the product discovery doc under `docs/product_discovery/` if one exists. Extract the "Out of Scope" section. Include it in the release doc. If the product discovery file doesn't exist yet (not all releases will have one), skip this step and note in the report.

### Step 7: Generate Release Doc

Write to `docs/releases/[version].md` using this format:

```markdown
# Release [Version]

| | |
|---|---|
| **Release Date** | [date or "Planned"] |
| **Status** | [planning/in-progress/released] |
| **Goal** | [one sentence from product discovery, or engineer-provided] |

**Generated:** [current date and time]

## Release Goal

[2-3 sentences on what this release achieves]

## Progress Summary

### Features

| Status | Count |
|--------|-------|
| Done | [n] |
| In Progress | [n] |
| Ready | [n] |
| Draft | [n] |
| **Total** | [n] |

### Spikes

| Status | Count |
|--------|-------|
| Done | [n] |
| Review (awaiting approval) | [n] |
| In Progress | [n] |
| Ready | [n] |
| Draft | [n] |
| **Total** | [n] |

## Features by Component

<!-- one section per service (see root AGENTS.md Services table) -->

### <service-a>

| Feature | Priority | Status | Owner |
|---------|----------|--------|-------|
| [name] | P0 | done | @name |

### <service-b>

| Feature | Priority | Status | Owner |
|---------|----------|--------|-------|

### infrastructure

| Feature | Priority | Status | Owner |
|---------|----------|--------|-------|

### cross-service

| Feature | Priority | Status | Owner |
|---------|----------|--------|-------|

## Spikes

| Spike | Component | Status | Disposition | Approver |
|-------|-----------|--------|-------------|----------|

## ADRs Accepted in This Release

| # | Title | Date |
|---|-------|------|

## Out of Scope

[from product discovery]

## Blocking Issues

[any `draft` features that need to become `ready`, unresolved dependencies, spikes stuck in `review` waiting on approval, etc.]
```

### Step 8: Report

Output a summary:
- Release version
- Total features / done / remaining
- Total spikes / done / awaiting approval
- ADRs accepted
- Any blocking issues
- Path to the generated file

## Rules

1. **Always overwrite.** The release doc is regenerated fresh each time. Manual narrative additions (release goal, narrative summaries) should be re-added after the final regeneration before merge — keep them in a scratch file in the meantime.
2. **Feature docs are authoritative.** If the release doc and a feature doc disagree, the feature doc wins.
3. **Flag draft features.** If any feature for this release is still `draft`, it appears in the Blocking Issues section. The release cannot ship with `draft` features.
4. **Flag review-stuck spikes.** Spikes in `review` waiting on human approval are blockers — they cannot move to `done` autonomously. Surface them.
5. **Run before every merge to main.** This is not optional. The release doc must be current before `develop` merges to `main`.
6. **The release doc is not a roadmap.** It reflects committed work for *this* version. Future intent goes in product discovery.
