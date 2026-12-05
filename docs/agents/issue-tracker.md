# Issue tracker

**ORION's tickets are Markdown files in this repo**, in `docs/implementation/`:

| Folder | Ticket kind | Id |
|---|---|---|
| `features/` | something new | `F001`, `F002`, … |
| `bugs/` | something broken | `B001`, … |
| `spikes/` | a time-boxed experiment | `S001`, … |

Each folder's `README.md` has an index of its tickets. Create tickets with `/dispatch`, pick the
next one with `/discover`, check them with `/validate`.

GitHub issues on `WasifAli9/ORION` are optional. When a ticket has one, put its number in the
ticket's `story:` field.

## When a skill says "publish to the issue tracker"

Create a ticket file with `/dispatch`.

## When a skill says "fetch the relevant ticket"

Read the ticket file in `docs/implementation/`.

## Pull requests

Pull requests go to `develop` on GitHub (`gh pr create --base develop --fill`). Address review
comments with `/pr-feedback`.
