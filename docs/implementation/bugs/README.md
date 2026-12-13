# Bug / Fix Tickets

`B###-<slug>.md` — defect tickets against shipped behaviour. Same structured format as
feature tickets, including frontmatter, the mandatory `## In plain terms` section, and
TDD (a fix ticket needs a test that fails before the fix and passes after).

Trivial same-PR fixes don't need a bug ticket; use
[`../../known-issues.md`](../../known-issues.md) for the lightweight running log.

## File naming

`B<NNN>-<slug>.md`, zero-padded to 3 digits (e.g. `B001-bot-disabled-missing-conversation.md`).
Number is sequential within this directory — find the highest existing B-number and increment
by one. The slug half never changes once the file exists.

## Frontmatter (Required)

```yaml
---
fix: Short description of the defect
status: draft | ready | in-progress | review | done
priority: P0 | P1 | P2
component: <service-name or cross-service>
story: ""
owner: @engineer-name
created: YYYY-MM-DD
updated: YYYY-MM-DD
depends_on: []
---
```

| Field | Required | Description |
|-------|----------|-------------|
| `fix` | Yes | Human-readable description of the defect |
| `status` | Yes | `draft`, `ready`, `in-progress`, `review`, or `done` |
| `priority` | Yes | `P0` (blocks users), `P1` (important), `P2` (minor) |
| `component` | Yes | Service folder name or `cross-service` |
| `story` | Yes | GitHub issue number, or `""` if none yet |
| `owner` | Yes | Engineer responsible |
| `created` | Yes | Date created |
| `updated` | Yes | Date last updated |
| `depends_on` | Yes | List of ticket file names this depends on (empty list if none) |

## Status lifecycle

Same as feature tickets:

```
On develop branch:    draft → ready ─────────────────────────────────→ done (after merge)
On fix branch:               ready → in-progress → review → done (then merge)
```

## Required sections

`# [Title]` → **`## In plain terms`** → `## Summary` (steps to reproduce, expected, actual) →
`## Fix` (the change) → `## Test Cases` (the test that fails before the fix and passes after) →
`## Files Affected` → `## References` (work items, parent features, PRs).

### `## In plain terms`

Every bug ticket must open with `## In plain terms` — the same rule as feature tickets.
Describe what is broken in terms a non-engineer can understand. Name what the user
sees (or doesn't see), not the internal mechanism. Then name the technical identifiers
alongside the plain words so the reader can cross to the technical body.

### `## Summary`

- **Steps to reproduce:** concrete, numbered steps
- **Expected:** what should happen
- **Actual:** what happens instead

### `## Fix`

What changes and why. Name the root cause and the fix, with file paths and line numbers.

### `## Test Cases`

TDD applies to bug fixes. At minimum:
- A test that **fails** with the current (broken) code
- The same test **passes** after the fix

### `## Files Affected`

Files created or modified, grouped by service.

### `## References`

Links to GitHub issues, parent features, related PRs.

## Index

| Bug | Title | Status | Priority |
|-----|-------|--------|----------|
| [B001](B001-qdrant-server-older-than-client.md) | The Qdrant server version is too old for the client | done | P1 |
| [B002](B002-some-private-data-not-hidden.md) | Some ways of writing a PIN, OTP or CVV are not hidden from the AI | done | P0 |
| [B003](B003-live-chat-hangs.md) | The website chat can stop responding or lose messages | review | P0 |
| [B004](B004-table-titles-lost.md) | ORION can give the fee of the wrong card | review | P0 |
| [B005](B005-chats-fail-at-200-users.md) | Chats fail when about 200 customers chat at the same time | draft | P1 |
