---
name: dispatch
description: "Create a new implementation ticket (feature, bug, or spike). Assigns the next sequential number, scaffolds the file from the correct template, and appends it to the folder's README index."
---

# Dispatch a Ticket

Create a new implementation ticket and register it in the index.

## Usage

```
/dispatch <type> <title>
```

- `<type>` — `feature`, `bug`, or `spike`
- `<title>` — short human-readable name for the ticket

If the user omits type or title, ask for them before proceeding.

## Procedure

### 1. Determine the next number

| Type | Directory | Prefix | Example |
|------|-----------|--------|---------|
| feature | `docs/implementation/features/` | `F` | `F021` |
| bug | `docs/implementation/bugs/` | `B` | `B012` |
| spike | `docs/implementation/spikes/` | `S` | `S001` |

List existing files in the directory, find the highest `###` number, and increment
by one. Zero-pad to 3 digits.

### 2. Build the filename

`<PREFIX><NNN>-<kebab-slug>.md`

Derive `<kebab-slug>` from the title: lowercase, spaces → hyphens, strip
non-alphanumeric characters except hyphens. Keep it short (3–5 words).

### 3. Scaffold the file

Use the template that matches the type — load the corresponding skill to get the
canonical template:

| Type | Skill to load | Frontmatter key |
|------|---------------|-----------------|
| feature | `feature-implementation` | `feature:` |
| bug | (see bugs README template) | `fix:` |
| spike | `spike-implementation` | `spike:` |

Set today's date for `created` and `updated`. Set `status: draft`. Set `owner:`
to the current user (`git config user.name` unless the user specifies someone else). Leave
`story: ""`, `depends_on: []`, and placeholder sections for the user to fill in.

#### Bug template (inline — bugs don't have a separate skill)

```markdown
---
fix: <title>
status: draft
priority: P1
component: TBD
story: ""
owner: @<git user>
created: <today>
updated: <today>
depends_on: []
---

# <title>

## In plain terms

<!-- What is broken, in terms a non-engineer can understand. -->

## Summary

**Steps to reproduce:**

1. ...

**Expected:** ...

**Actual:** ...

## Fix

<!-- Root cause and the change, with file paths. -->

## Test Cases

<!-- A test that fails before the fix and passes after. -->

## Files Affected

<!-- Files created or modified, grouped by service. -->

## References

<!-- GitHub issues, parent features, related PRs. -->
```

### 4. Update the README index

Append a new row to the `## Index` table in the folder's `README.md`:

| Type | Table format |
|------|-------------|
| feature | `\| [F###](filename) \| Title \| draft \|` |
| bug | `\| [B###](filename) \| Title \| draft \|` |
| spike | `\| [S###](filename) \| Title \| draft \|` |

If the README has a placeholder row (`_none yet_`), replace it with the new entry.

### 5. Report

Print:
- The ticket number and filename
- The path to the new file
- A reminder: "Fill in the sections, then move to `ready` when complete."

## Rules

- **Never reuse a number.** Even if a prior ticket was deleted, the number is spent.
- **Do not fill in technical sections.** The dispatch creates the scaffold — the
  engineer (or a follow-up conversation) fills in the details.
- **Explain before you write.** Per project rules, before writing a ticket the change
  must be explained in plain language to the owner. If the user has not yet described
  the work, ask them to before dispatching.
- **One ticket per dispatch.** If the user describes work that spans multiple tickets,
  say so and dispatch them one at a time.

## Plain language

Write for a reader who is not technical: short sentences, everyday words, the point first,
and a Mermaid flowchart for any process or decision. See `AGENTS.md` → Documentation.
