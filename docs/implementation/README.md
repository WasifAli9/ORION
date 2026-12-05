# Implementation Tickets

Granular implementation tracking — features, bugs, and spikes. Create tickets with `/dispatch`.

- `features/F###-<slug>.md` — feature tickets (TDD; test cases required before `ready`).
- `bugs/B###-<slug>.md` — defect tickets against shipped behaviour (TDD applies here too).
- `spikes/S###-<slug>.md` — experiment tickets (acceptance criteria required; human approval to reach `done`).

**All tickets open with `## In plain terms`** — a plain-language explanation of what changes,
who is affected, and what it would look like if it went wrong. This section comes before
`## Summary` (features/bugs) or `## Question` (spikes) and is required for `ready` status.

**Filenames are numbered**, sequential per directory in ticket-creation order. Pick the next
free number in the folder. The slug half never changes once the file exists (`depends_on`
references filename stems).

Each ticket carries `story:` (GitHub issue number) when one exists; a ticket with no story is
allowed in `draft`. Commits that deliver a ticket start with its id: `[F003] Add hybrid search`.
