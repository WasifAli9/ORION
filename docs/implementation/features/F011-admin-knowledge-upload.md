---
feature: Admin knowledge upload into Qdrant
status: review
release: "0.2"
priority: P0
component: cross-service
story: ""
owner: "@Wasif Ali"
created: 2026-12-10
updated: 2026-12-10
depends_on: [F002-ingest-bahl-knowledge-base]
---

# Admin knowledge upload into Qdrant

## In plain terms

The Knowledge page in the admin site looked finished, but it was only a preview. Uploading a
file changed the screen for a moment and never reached the search store (`Qdrant`). Chat kept
using whatever was loaded earlier with a script. Staff could not trust the list, the chunk
preview, or the delete button.

This work makes that page real. An administrator chooses a topic (a chapter folder such as
`deposit`), uploads a PDF or Markdown file (up to 20 MB), and the server cuts it into chunks,
embeds them, and stores them in Qdrant — the same path chat already uses to find answers. The
list shows files already on disk as well as new uploads. Staff can search the store, open a
chunk preview, retry a failed ingest, roll back to an older version, or delete a document so it
leaves search at once.

```mermaid
flowchart LR
    A[Administrator drops<br/>PDF or Markdown] --> B[Save under topic folder<br/>in the knowledge directory]
    B --> C[Ingest: chunk, embed,<br/>write to Qdrant]
    C --> D[Document list and<br/>chunk preview update]
    E[Staff search box] --> F[GET knowledge search]
    F --> G[Same Qdrant passages<br/>the chat pipeline uses]
```

Who is affected: administrators (upload, delete, retry, rollback) and operators (list, search,
chunk preview). Customers never see this screen; they only feel better or worse answers when
documents change.

If this went wrong: a file could show as Active while Qdrant had nothing, or delete could leave
old passages searchable. Tests cover upload → search → delete, duplicate checksum rejection, and
operator-only limits.

## Summary

Replace the sample-only Knowledge admin screen with staff APIs that register documents in
PostgreSQL, write files under `KB_DIR`, call `orion.ingest.ingest_file`, and expose list, upload,
chunks, retry, rollback, and delete. The existing `GET /api/knowledge/search` stays the search
path. The React Knowledge page is redesigned to match the other admin ops screens and talks to
these endpoints instead of `sampleData`.

## Acceptance Criteria

- [x] Administrator can upload PDF or Markdown (≤ 20 MB) with a topic; ingest runs on the server into Qdrant.
  - **Superseded (manual inject/pause):** upload now leaves status `Uploaded`; staff press **Inject** to load Qdrant and **Pause** to remove points while keeping the file. See `POST /api/documents/{id}/inject` and `.../pause` in `docs/api-contract.md`.
- [x] Same checksum as an active document is rejected (`409`).
- [x] `GET /api/documents` lists registry rows and syncs on-disk KB files into the registry.
- [x] Chunk preview, retry, rollback, and delete remove or restore search as described.
- [x] Operators can list/search/preview but cannot upload or delete (`403`).
- [x] Admin Knowledge UI uses live APIs (no `DOCUMENTS` sample list for the main flow).
- [x] Automated tests cover upload → chunks → search → delete and the main rejection paths.

## Technical Approach

- **Registry:** `KnowledgeDocument` and `KnowledgeDocumentVersion` in PostgreSQL (Alembic `0005`).
- **Stable ids:** `uuid5(NAMESPACE_URL, "{BUSINESS_ID}/{relpath}")` so disk sync and ingest share one document id.
- **Ingest:** reuse `ingest_file` with the live pipeline retriever’s Qdrant client and embedder.
- **Sync:** on list, register files found by `kb_files(KB_DIR)` that are not yet in the registry (`managed=false`, uploader “On disk”).
- **Delete:** soft-delete in Postgres; delete Qdrant points filtered by `document_id` + `business_id`.
- **Frontend:** multipart upload via `staffUpload` (no forced JSON `Content-Type`); `204` handled in `staffFetch`.

## API Contract

| Method and path | Notes |
|---|---|
| `GET /api/documents` | `{ items, topics }` — staff auth |
| `POST /api/documents` | multipart `file` + `topic` — administrator only |
| `GET /api/documents/{id}/chunks` | `{ items: [{ section, text }] }` from Qdrant |
| `POST /api/documents/{id}/retry` | administrator — re-ingest |
| `POST /api/documents/{id}/rollback` | form `version` — administrator |
| `DELETE /api/documents/{id}` | `204` — remove from Qdrant, mark Deleted |
| `GET /api/knowledge/search?q=` | unchanged — active passages |

Errors: `400` bad type/size/topic, `401`/`403` auth, `404` missing, `409` duplicate checksum.

Documented in `docs/api-contract.md`.

## Data Model Changes

New tables (owned by backend, migration `0005_knowledge_documents`):

- `knowledge_documents` — id, business_id, title, filename, topic, file_type, size_bytes, checksum, status, version, uploader, uploaded_at, chunk_count, error, storage_relpath, managed
- `knowledge_document_versions` — per-version checksum, status, path, chunk_count

Apply with: `cd backend && uv run alembic upgrade head`.

## Dependencies

- [F002](F002-ingest-bahl-knowledge-base.md) — ingest into Qdrant already works from the script and folder layout.
- Azure embeddings and a running Qdrant (same as chat) for a successful Active upload.

## Test Cases

### Integration Tests (`backend/tests/test_documents.py`)

- Test: list includes disk files after sync  
  - Setup: KB folder with a Markdown file under a topic  
  - Action: `GET /api/documents` as admin  
  - Assert: item present; `topics` non-empty  

- Test: admin upload, chunks, search, delete  
  - Setup: memory Qdrant + fake embedder  
  - Action: `POST /api/documents` → chunks → search → `DELETE`  
  - Assert: status Active, chunks non-empty, search hits, then Deleted  

- Test: duplicate checksum rejected  
  - Action: upload same bytes under a new name  
  - Assert: `409`  

- Test: operator cannot upload  
  - Assert: `403`  

- Test: bad file type rejected  
  - Assert: `400`  

### Edge Cases

- Failed ingest marks status Failed and stores a short error (UI can retry).
- Delete keeps the row as an audit record; Active version rows become Archived.

## Files Affected

```
backend/
  src/orion/db.py
  src/orion/documents.py                    (new)
  src/orion/staff_api.py
  alembic/versions/0005_knowledge_documents.py  (new)
  schema.sql
  tests/test_documents.py                   (new)
frontend/
  src/admin/screens/KnowledgeBase.jsx
  src/admin/api.js
  src/admin/copy.js
  src/index.css
docs/
  api-contract.md
  implementation/features/F011-admin-knowledge-upload.md  (new)
```

## Estimated Effort

M

## Result

Implemented 2026-12-10. `uv run pytest tests/test_documents.py` and `npm run build` (frontend) passed.
Pending commit/merge to `develop` before status becomes `done`.

**Follow-up (F014, 2026-12-10):** uploads failed until `MAX_UPLOAD_MB` was restored; rollback re-loaded the newest
file and delete left the file in `KB_DIR`. Both are fixed, loading now runs in the background (`202`, Queued), and
every change clears the answer cache. See [F014](F014-knowledge-versions-and-word-search.md).
