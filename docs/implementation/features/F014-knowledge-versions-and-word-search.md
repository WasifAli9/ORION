---
feature: Finish knowledge upload (background loading, real versions) and add search by words
status: in-progress
release: "0.2"
priority: P1
component: backend
story: ""
owner: "@Hassamra800"
created: 2026-12-10
updated: 2026-12-10
depends_on: [F011-admin-knowledge-upload, F007-clear-answers]
---

# Finish knowledge upload and add search by words

## In plain terms

F011 gave the administrator an upload page for the bank's documents. Checking it found five problems:

| Problem | What a person would see |
|---|---|
| A setting it needs had been removed | Every upload failed |
| A new version overwrote the old file | "Roll back" brought back the **new** text, not the old one |
| A deleted document stayed in the folder | Loading the documents again brought it back into answers |
| Loading ran while the page waited | A big PDF kept the page waiting for minutes, never showing "Queued" |
| Saved answers were not cleared | Customers could get the **old fee** for up to a day after a change |

Now an upload returns at once as **Queued**, then becomes **Processing** and **Active** (or **Failed**, with a
Retry button). Every version keeps its own copy, so rollback really restores the old text. Delete takes the
document out of answers and out of the folder at once, and keeps the record. Every change clears the saved
answers. If the server restarts while a document is loading, it is marked Failed so staff can press Retry.

ORION can also search **by exact words** as well as by meaning (SRS FE-9), for names like "Fibre 50" that
mean almost the same as "Fibre 100". It is switched **off** (`SEARCH_MODE=dense`), because the owner chose
meaning-only search in F007. A first measurement found it not worse, and better on two questions
([report](../../perf/2026-12-10-word-search.md)).

```mermaid
flowchart TD
    U[Administrator uploads a file] --> Q[Queued: file and a copy<br/>of this version saved]
    Q --> P[Processing: cut into pieces,<br/>stored for search]
    P -- works --> A[Active; older version archived;<br/>saved answers cleared]
    P -- fails --> F[Failed, with the reason] --> R[Retry] --> Q
    A --> RB[Roll back to version N] --> Q
    A --> D[Delete: out of search and folder;<br/>record and copies kept]
```

## Summary

- `config.py`: `MAX_UPLOAD_MB` back (20), `SEARCH_MODE` (`dense` | `hybrid`).
- `documents.py`: `save_upload` stores the file and a copy at `data/document_versions/<id>/v<N>.<ext>` and
  queues it; `load_document` (FastAPI background task) loads it, archives the earlier version only once the
  new one is Active (FR7.5) and clears the answer cache; `queue_retry`, `queue_rollback` (copies the chosen
  version back), `delete_document` (removes the file from `KB_DIR`), `fail_unfinished` (at start-up).
- `staff_api.py`: upload, retry and rollback answer `202` with status Queued. Chunk preview also returns
  the active version number.
- `retrieval.py`: with `SEARCH_MODE=hybrid`, one Qdrant query per topic merges the meaning list and the BM25
  word list by rank fusion (RRF). The word vectors were already stored, so nothing is loaded again.

## Acceptance Criteria

- [x] Upload returns Queued at once and ends Active; a failed load shows the reason and can be retried.
- [x] Version 2 then rollback to version 1: the search store holds version 1's text again.
- [x] Delete removes the document from search and from `KB_DIR`; its record stays.
- [x] Upload, rollback and delete clear saved answers, and nothing else in Redis.
- [x] A load cut off by a restart is marked Failed at start-up.
- [x] With words switched on, "Fibre 50" comes first where meaning-only search puts "Fibre 100" first.
- [x] Compared on the real documents ([report](../../perf/2026-12-10-word-search.md)).
- [ ] Tried through the admin page with the real AI (needs the frontend to show Queued and refresh).
- [ ] Owner decides whether `SEARCH_MODE=hybrid` becomes the default.

## Test Cases

`backend/tests/test_documents.py`: `test_rollback_brings_back_the_old_content`,
`test_a_deleted_document_leaves_the_folder_but_keeps_its_record`,
`test_changing_documents_empties_the_answer_cache`, `test_a_failed_load_can_be_retried`,
`test_loads_cut_off_by_a_restart_are_marked_failed`; the F011 tests now expect `202`.
`backend/tests/test_retrieval.py`: `test_word_search_puts_the_exact_name_first`.

## Not in this ticket

| Left out | Why |
|---|---|
| Frontend: show Queued/Processing and refresh until done | Backend only, as asked |
| A job queue that survives restarts | Uploads are rare; a restart marks the load Failed and Retry fixes it |
| A reranking model (as in Orion-1/2) | Not needed to compare; would add time to every search |

## Files Affected

    backend/
      src/orion/config.py
      src/orion/documents.py
      src/orion/staff_api.py
      src/orion/retrieval.py
      src/orion/api.py
      .env.example
      scripts/compare_search.py (new)
      tests/test_documents.py
      tests/test_retrieval.py

## Estimated Effort

M
