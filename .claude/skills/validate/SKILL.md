---
name: validate
description: Audit repository health and feature readiness. Checks feature docs for completeness, validates frontmatter, ensures test cases exist, and verifies cross-document consistency. Run /validate before starting work or before merging.
disable-model-invocation: true
---

# /validate — Repository Health Check

## What This Does

Audits the repository for consistency, completeness, and readiness. Behavior adapts based on context: validating a single feature, the full release, or pre-merge readiness.

## Execution Modes

### Mode 1: Single Item Validation

**When:** An argument is provided (e.g., `/validate example-feature` or `/validate example-spike`)

Locate the file in `docs/implementation/features/` or `docs/implementation/spikes/`. Validate that specific doc.

**For a feature:**

- [ ] Frontmatter is valid YAML with all required fields
- [ ] `status` is a valid value (`draft`, `ready`, `in-progress`, `review`, `done`)
- [ ] `release` matches a known release version
- [ ] `component` is a valid component name (a service folder name (see the root AGENTS.md Services table), or `infrastructure` / `cross-service`)
- [ ] `priority` is P0, P1, or P2
- [ ] `depends_on` references existing feature/spike doc filenames
- [ ] All dependencies have status `done` or `ready` (warn if `draft`)
- [ ] Acceptance criteria section is non-empty
- [ ] Technical approach section is non-empty
- [ ] Test cases section exists with at least:
  - 1 unit test
  - 1 edge case test
- [ ] If feature is cross-service, at least one Integration Test exercises the inter-service boundary (message-broker topic / HTTP call / shared datastore)
- [ ] Files Affected section is non-empty
- [ ] If `Data Model Changes` is non-empty, names which service owns the migration and runs it (its ORM/migration command)
- [ ] `owner` is set
- [ ] If `status` is `ready`, ALL of the above must pass. If any fail, the feature is not actually ready.

**For a spike:**

- [ ] Frontmatter is valid YAML with all required fields including `timebox`
- [ ] `status` is a valid value
- [ ] `component` is valid
- [ ] `depends_on` references exist
- [ ] Question section contains a single specific question
- [ ] Acceptance Criteria section is non-empty (gates `draft → ready`)
- [ ] Disposition Options lists at least two options
- [ ] Method section is non-empty
- [ ] Files Affected non-empty
- [ ] If spike measures latency or quality: Method names the question set, sample size and the reproducing command
- [ ] If `status` is `done`: Approval section is filled by a human approver
- [ ] If `status` is `review`: Findings and Disposition sections are filled

### Mode 2: Release Validation

**When:** No argument provided, running on `develop` branch

Validate all features and spikes for the current release:

- [ ] Run Mode 1 validation on every feature doc where `release` matches current version
- [ ] Run Mode 1 validation on every spike doc where `release` matches current version
- [ ] Check for circular dependencies between features/spikes
- [ ] Verify no feature is `in-progress` on `develop` (should only appear on a working branch)
- [ ] Verify no spike is `in-progress` on `develop` (should only appear on a `spike/*` branch)
- [ ] Count features and spikes by status and report
- [ ] Check that product discovery doc changelog has an entry for this release (if product discovery exists)
- [ ] Check that tech discovery docs for relevant components are `complete`
- [ ] Flag any `draft` features as blockers
- [ ] Flag any spikes stuck in `review` (awaiting human approval) as blockers

### Mode 3: Pre-Merge Validation (develop → main)

**When:** Explicitly invoked as `/validate --pre-merge`

Everything in Mode 2, plus:

- [ ] ALL features for this release must be `done`
- [ ] ALL spikes for this release must be `done` (human-approved) or explicitly deferred to a future release in their frontmatter
- [ ] Release doc in `docs/releases/[version].md` exists and is up to date (re-run `/release-index` first if in doubt)
- [ ] Architecture docs have `Last verified` dates within the last 30 days
- [ ] No TODO/FIXME/HACK comments in feature docs
- [ ] Product discovery changelog has the current release entry
- [ ] `docs/known-issues.md` has been reviewed; no `Open` items are P0 for this release
- [ ] The affected service(s) healthy on the new image on dev (Tier-1 deploy verification)

## Output Format

```
## Validation Report

**Mode:** [single/release/pre-merge]
**Release:** [version]
**Date:** [current date]

### Summary

| Check | Status |
|-------|--------|
| Feature frontmatter | [PASS/FAIL (n issues)] |
| Spike frontmatter | [PASS/FAIL (n issues)] |
| Test cases defined | [PASS/FAIL (n missing)] |
| Spike approvals signed | [PASS/FAIL (n unapproved)] |
| Dependencies resolved | [PASS/FAIL (n blocked)] |
| Changelog current | [PASS/FAIL] |
| Architecture docs current | [PASS/FAIL/SKIP] |
| Known issues reviewed | [PASS/FAIL] |

### Issues Found

1. **[FAIL]** `F001-example-feature.md`: Missing test cases section
2. **[WARN]** `S001-example-spike.md`: Spike is in `review` — awaiting human approval; cannot ship release until signed
3. ...

### Blocking Issues (must fix before proceeding)

- [list of FAIL items]

### Warnings (should fix but not blocking)

- [list of WARN items]

### Result: [PASS / FAIL]
```

## Rules

1. **FAIL is blocking.** If validation returns FAIL, do not proceed with implementation (`/discover`) or merging. Fix the issues first.
2. **WARN is advisory.** Warnings should be addressed but don't block progress.
3. **Be specific.** Every issue must reference the exact file and the exact problem. Never output vague messages like "some features have issues."
4. **Validate before work.** The `/discover` command runs feature/spike validation (Mode 1) internally before presenting an item. But `/validate` can be run independently at any time.
5. **Pre-merge is strict.** Mode 3 has zero tolerance — everything must pass. This is the final gate before code reaches main and the prod pipeline runs.
6. **Spike approval is hard-gated.** A spike in `review` blocks the release until a human approver signs the Approval table. Claude cannot self-approve. Surface this in every Mode 2/3 run.
