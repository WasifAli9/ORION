# Known Issues

Running log of open and recently fixed issues. Each entry: ticket id, one-line title, what
breaks for whom, and the fix (or "nothing implemented"), linking the ticket.

_Last updated: 2026-12-05._

## Open

- **Pushing to GitHub is blocked.** Commits on `develop` are only on the developer's machine.
  The SSH key's GitHub account (`hassamra100`) has no write access to `WasifAli9/ORION`, and the
  `gh` login (`Hassamra800`) uses a token that is refused (HTTP 403). Fix: the repository owner
  gives write access, or `gh auth login` with a token that can write to the repository.
- **No AI calls can run yet.** The Foundry API keys copied from the prototypes are encrypted,
  so `FOUNDRY_PRIMARY_API_KEY` is empty in `backend/.env`. Everything is tested with a fake AI
  only. Fix: add working keys to `backend/.env` (never commit them).
- **F001: the prompts are being switched to the Bank AL Habib originals.** The change is not
  committed yet, and 4 tests fail on the uncommitted work (45 pass). Three decisions are open
  in the ticket. See [`implementation/features/F001-use-bahl-prompts-unchanged.md`](implementation/features/F001-use-bahl-prompts-unchanged.md).
- **B001: the Qdrant server is too old for its client.** Searches came back empty in the first
  test. Fix: move the server image to a matching version. See
  [`implementation/bugs/B001-qdrant-server-older-than-client.md`](implementation/bugs/B001-qdrant-server-older-than-client.md).
- **F002: the knowledge base is only partly ingested (paused).** 71 chunks from one chapter are
  stored; the rest waits for B001. See
  [`implementation/features/F002-ingest-bahl-knowledge-base.md`](implementation/features/F002-ingest-bahl-knowledge-base.md).

## Recently fixed

- **Ingestion ran out of memory on large files.** Embedding now runs in batches of 32 chunks
  (commit `5c91e09`).
- **Earlier messages reached the AI without hiding private data.** All user messages in the
  history are now masked too (ADR-0005, commit `36341d1`).
