---
name: discover
description: Find the next ready feature OR spike to work on. Scans implementation/features/ and implementation/spikes/ for the highest-priority ready item, validates completeness, and presents the plan. Use /discover to invoke.
disable-model-invocation: true
---

# /discover — Find Next Feature or Spike to Work On

## What This Does

Scans `docs/implementation/features/` and `docs/implementation/spikes/` for the next item to work on, validates it, and presents the plan for approval before starting.

Features and spikes are different in lifecycle (TDD vs time-boxed experiment), branch naming (`feat/*` / `fix/*` / `perf/*` vs `spike/*`), and required-content rules. This skill handles both. The validation and start-of-work steps branch on item type.

## Execution Steps

### Step 1: Identify Current Release

Read `CLAUDE.md` (and any imports it includes — e.g., `AGENTS.md`) to determine the current release version. Only consider items targeting this release.

### Step 2: Scan Items

Read all files in:

- `docs/implementation/features/` — type `feature`
- `docs/implementation/spikes/` — type `spike`

Parse the YAML frontmatter of each file. Tag each parsed item with its type. Filter to:

- `release` matches current release
- `status` is `ready`

### Step 3: Priority Sort

Sort matching items by:

1. `priority`: P0 first, then P1, then P2
2. Dependencies: items with no unmet dependencies come first
3. `created` date: older items first (FIFO within same priority)

Type (feature vs spike) is **not** used as a sort key. A `ready` P0 spike and a `ready` P0 feature compete on dependencies + created date. If the project's planning approach favors spike-first within a priority, capture that by giving spikes earlier `created` dates than dependent features.

### Step 4: Check Dependencies

For the top item, verify all entries in `depends_on` (which may reference either feature or spike filenames) have `status: done`. If any dependency is not `done`, skip this item and try the next. Report blocked items with their dependency chains.

### Step 5: Validate Completeness

Validation rules differ by item type.

**For a feature** (per `feature-implementation` skill):

- [ ] `owner` field is set
- [ ] Acceptance Criteria section is non-empty
- [ ] Technical Approach section is non-empty
- [ ] Test Cases section contains at least one unit test and at least one edge case test
- [ ] Files Affected section is non-empty
- [ ] If the feature touches both services, Integration Tests includes at least one cross-service test (queue boundary)
- [ ] If `Data Model Changes` is non-empty, the doc names which service owns the migration and the affected service's schema-migration command

**For a spike** (per `spike-implementation` skill):

- [ ] `owner` field is set
- [ ] `timebox` field is set (frontmatter)
- [ ] Question section is non-empty (single specific question)
- [ ] Acceptance Criteria section is non-empty (gating rule for `ready`)
- [ ] Method section is non-empty
- [ ] Disposition Options section lists at least two options
- [ ] Files Affected section is non-empty
- [ ] If the spike measures latency or quality: Method names the question set, sample size and the reproducing command
- [ ] Test cases are **not** required (TDD does not apply to spikes)

**If validation fails, report exactly what's missing and do NOT proceed.** The item is not actually ready for work despite its status.

### Step 6: Present the Plan

Adapt the output to the item type.

**For a feature:**

```
## Next Feature: [name]

**Type:** feature
**Priority:** [P0/P1/P2]
**Component:** [<service-name> / infrastructure / cross-service]  (a service folder — see root AGENTS.md)
**Owner:** [owner]
**Estimated Effort:** [size]
**Branch type:** [feat / fix / perf / refactor / chore]

### Summary
[from the doc]

### Acceptance Criteria
[from the doc]

### Test Strategy
[N] unit tests, [N] integration tests, [N] edge case tests
Tests will be written FIRST before implementation (TDD).

### Files Affected
[from the doc, grouped by service]

### Dependencies
[list with status of each]

### Implementation Approach
[brief summary from the doc]
```

**For a spike:**

```
## Next Spike: [name]

**Type:** spike
**Priority:** [P0/P1/P2]
**Component:** [component]
**Owner:** [owner]
**Timebox:** [timebox]

### Question
[from the doc]

### Why This Spike
[brief from the doc]

### Acceptance Criteria
[from the doc]

### Method
[brief from the doc]

### Disposition Options
[from the doc]

### Files Affected
[from the doc]

### Dependencies
[list with status of each]
```

### Step 7: Wait for Approval

For a feature, ask:

> "Shall I create the `<type>/<name>` branch from `develop` and start implementation? I will write the tests first, then implement the feature."

For a spike, ask:

> "Shall I create the `spike/[name]` branch from `develop` and start the experiment? I will run the method, capture findings against the acceptance criteria, and fill the Disposition section. Note: TDD does not apply — no tests will be written. The spike cannot move to `done` without human approval on the result."

**Do not proceed until the engineer confirms.**

If the spike includes a stress test, **also confirm the run duration via `AskUserQuestion`** (project minimum: 5 min) before kicking off, per project memory `feedback_stress_test_duration.md`.

### Step 8: Start Work (after approval)

Branch and workflow are type-specific.

**For a feature:**

1. `git checkout develop && git pull --ff-only`
2. `git checkout -b <type>/[slug]` where `[slug]` is the doc filename **with the `F###-` prefix stripped** (e.g., doc `F015-key-vault-secret-migration-dev.md` → branch `chore/key-vault-secret-migration-dev`)
3. Update the feature doc's `status` to `in-progress` and `updated` date
4. Write the test files first (TDD)
5. Implement the feature
6. Run `uv run pytest` and `uv run ruff check .` in `backend/` (and `npm run build` in `frontend/` when it changed) to verify
7. Stage explicit files (never `git add -A` — avoids `.DS_Store`, `.env`, ad-hoc reports at repo root)
8. Commit with `[F###] <imperative summary>` (ticket id in brackets, see `AGENTS.md`) and the `Co-Authored-By` trailer
9. `git push -u origin <branch>`
10. Open the PR with `gh pr create --base develop --fill`
11. Update feature doc `status` to `review`

**For a spike:**

1. `git checkout develop && git pull --ff-only`
2. `git checkout -b spike/[slug]` where `[slug]` is the doc filename **with the `S###-` prefix stripped** (e.g., doc `S001-example-spike.md` → branch `spike/example-spike`)
3. Update the spike doc's `status` to `in-progress` and `updated` date
4. Run the experiment per the Method section (use the benchmark in `backend/eval/` if applicable)
5. Fill the Findings section with measurements, surprises, and links to logs / data / `docs/perf/`
6. Fill the Disposition section (pick one of the Disposition Options or propose a new one) with reasoning and follow-up actions
7. Update spike doc `status` to `review`
8. **Stop.** A human approver must sign the Approval table before the spike can move to `done`. Claude cannot self-approve.

## Edge Cases

- **No `ready` items found in either directory:** Report "No features or spikes are ready for work in release [X]. Here is the current state: [feature list with statuses] / [spike list with statuses]"
- **All `ready` items are blocked by dependencies:** Report the dependency chain and what needs to complete first.
- **Frontmatter is malformed:** Report the parsing error and skip the file.
- **A `ready` item fails Step 5 validation:** Report what's missing; do not start work; suggest the doc's owner update the doc and re-run `/discover`.
- **Top item is a spike but the engineer wants a feature next (or vice versa):** Re-running `/discover` won't help — the engineer can either pick a specific item to work on by name, or temporarily mark the unwanted item as `draft` to deprioritize it. This skill does not take a type filter today; if that becomes a frequent need, a `--type=feature|spike` argument can be added.
- **In-flight uncommitted work on develop:** When the user asks for a new PR on top of in-flight uncommitted work, just `git checkout -b` from current state — don't stash + rebase to clean.
