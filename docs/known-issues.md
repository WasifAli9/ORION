# Known Issues

Running log of open and recently fixed issues. Each entry: ticket id, one-line title, what
breaks for whom, and the fix (or "nothing implemented"), linking the ticket.

## Open

- **Qdrant server too old for the client.** `backend/docker-compose.yml` pins `qdrant/qdrant:v1.12.4`, but the installed `qdrant-client` is 1.20, and their versions must be at most one minor apart. Topic searches returned no results in the first test. Fix: move the server image to a version that matches the client (or pin the client to the server), then re-test search.
- **The knowledge base is only partly ingested.** A first run indexed 71 chunks (`about_us` only) before it ran out of memory on a 549 KB branch-list file. Embedding now runs in batches of 32, which keeps memory flat. Ingestion is paused until we pick it up again; delete the `orion_kb` collection and re-run `ingest_directory` then.

## Recently fixed

_none yet_
