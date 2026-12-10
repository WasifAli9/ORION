@AGENTS.md

## Before you start

- For any question or task, first read what already exists: `docs/known-issues.md`, the
  matching folder in `docs/implementation/`, `CONTEXT.md`, and the ADRs in `docs/adr/` for the
  area. Then answer or plan.
- Plan first (plan mode) when a change touches more than one module or both `backend/` and
  `frontend/`.
- State your assumptions. If a request can be read two ways, ask instead of picking one.
- After proposing a fix or a feature, offer the matching document, and only create it if the
  user agrees: bug → `/dispatch bug`, feature → `/dispatch feature`, experiment → `/dispatch spike`,
  hard-to-undo decision → `adr` skill, technical research → `tech-discovery` skill.

## Environment files

- Don't read or print `backend/.env` unless the user asks for a change to it; then change only the named setting. Use `backend/.env.example` to see which
  settings exist.
- New settings go into `.env.example` with an empty or sample value.

## Testing

- Backend: `cd backend && uv run pytest`. Frontend: `cd frontend && npm run build`.
- After changing `backend/docker-compose.yml`, check it with `docker compose config -q`.

## graphify

If `graphify-out/graph.json` exists, answer codebase questions with `graphify query "<question>"`
first (`graphify path "<A>" "<B>"` for relationships, `graphify explain "<concept>"` for one idea)
before reading files. After changing code, run `graphify update .`.
