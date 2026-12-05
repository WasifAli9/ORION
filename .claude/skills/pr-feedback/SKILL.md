---
name: pr-feedback
description: Read unresolved review threads on a GitHub pull request and address each one — by replying with explanations (for questions) or by making code changes + replying (for change requests). Use /pr-feedback to invoke. Optional argument is the PR number; if omitted, the PR is inferred from the current branch.
disable-model-invocation: true
---

# /pr-feedback — Address PR Comments and Change Requests

## What This Does

Walks every **unresolved** review thread (and new general comments) on a GitHub pull request and addresses it:

- **Question** → write a thorough, educational answer and post it as a reply on the same thread.
- **Change request** → make the code change first, commit it on the PR's source branch, push, then post a reply that summarises what was done and references the new commit.
- **Suggestion / discussion** → if the right answer is obvious and low-blast-radius, implement it. Otherwise pause and ask the operator before deciding.
- **Approval / non-actionable** → skip without replying (unless an acknowledgement is clearly expected).

The skill never resolves threads itself — that decision stays with the operator.

## Why a marker-based loop guard (read this once)

On GitHub, comments posted through `gh` appear under the **operator's account** — there is no separate "bot" or "assistant" account. The `author.login` on a Claude reply is identical to the operator's login. We therefore cannot use authorship to distinguish "Claude's prior reply" from "operator's new comment."

The skill solves this by appending a fixed marker to every reply it posts, and by scanning incoming comments for that marker to decide whether a thread already has a Claude response. Treat the marker string as a contract — do not change it without updating the scanner in lockstep, or in-flight PRs will get duplicate replies.

```
PR_FEEDBACK_MARKER = "<!-- claude:/pr-feedback -->"
```

Wrap it in an HTML comment so it is invisible in the rendered Markdown but always present in the raw comment `body` returned by `gh`.

Every reply this skill posts must end with a single blank line followed by the marker on its own line.

## Inputs

- `$1` (optional): PR number. If omitted, infer it with `gh pr view` on the current branch.
- `$2` (optional): `--all` to include resolved threads too. Default behaviour considers only unresolved threads.

## Required Tools

The GitHub CLI (`gh`), authenticated with an account that can write to the repo. Owner and
repo come from `gh repo view --json owner,name`.

- Find the PR: `gh pr view [<N>] --json number,title,headRefName,state,url`
- Review threads (file/line comments):

  ```bash
  gh api graphql -F owner=<OWNER> -F repo=<REPO> -F n=<N> -f query='
    query($owner:String!,$repo:String!,$n:Int!){repository(owner:$owner,name:$repo){pullRequest(number:$n){
      reviewThreads(first:100){nodes{id isResolved isOutdated path line
        comments(first:100){nodes{body createdAt author{login}}}}}}}}'
  ```

- General PR comments: `gh pr view <N> --json comments`
- Reply on a review thread:

  ```bash
  gh api graphql -F t=<THREAD_ID> -f b="<REPLY>" -f query='
    mutation($t:ID!,$b:String!){addPullRequestReviewThreadReply(input:{pullRequestReviewThreadId:$t,body:$b}){comment{id}}}'
  ```

- Reply to a general comment: `gh pr comment <N> --body "<REPLY>"`

## Execution Steps

### Step 1: Identify the PR

1. If the user passed a PR number (`$1`), run `gh pr view <N>` to confirm it exists and is open.
2. Otherwise run `gh pr view` on the current branch.
   - **No PR** → report "no open PR for branch `<branch>`. Open one with `gh pr create --base develop` or pass a PR number." and exit.
   - **Several candidates** → list them with numbers and titles, ask the operator to pick, then proceed.

### Step 2: List threads

Fetch review threads with the GraphQL query above and keep those with `isResolved: false` (all of them with `--all`). Also fetch general comments. For each, capture:

- the thread id
- `path` and `line`, if any (file/line-anchored comments)
- the full comment list, in order

If there is nothing to address, report "no unresolved threads on PR #N — nothing to address." and exit cleanly.

### Step 3: Triage each thread (marker-aware)

For each thread, in the order returned:

1. Sort the thread's comments by `createdAt` ascending.
2. Take the **latest comment**.
3. **Loop guard:** if the latest comment's `body` contains `PR_FEEDBACK_MARKER`, skip the thread — Claude already replied and the operator has not followed up. Record as "already addressed" in the summary.
4. Otherwise, treat the latest comment as the operator's request even if earlier comments in the thread were also from Claude. The latest comment is the live request.
5. Read the full thread (all prior replies) so context is complete. A late comment may be a follow-up that changes the request.
6. Classify the latest comment:
   - **Question** ("how does X work?", "why did we...", "is this safe?")
   - **Change request** ("rename this", "extract a helper", "use Y instead of X", "this should be in a separate file")
   - **Suggestion / discussion** ("we could maybe...", "thoughts on...?")
   - **Acknowledgement / approval** ("LGTM", "👍", "merged")
   - **Unclear / ambiguous** — flag and skip; do not guess.

### Step 4a: Replying to a question

- Read the relevant code (`path` + `line` from the thread) so the answer is grounded in the actual implementation, not memory of what was written.
- Write a thorough explanation: lead with the direct answer, then explain *why* and *what alternatives exist if the constraint changes*. Include code references in `path:line` form.
- Post with the review-thread reply mutation (or `gh pr comment` for a general comment).
- **End the reply with a blank line then `PR_FEEDBACK_MARKER`.** No exceptions — the loop guard depends on it.

### Step 4b: Acting on a change request

- Make the code change. Follow standard project rules:
  - Read each file before editing it.
  - For features: TDD applies — update tests first if behaviour changes.
  - For pure refactors / renames: still run `uv run pytest` and `uv run ruff check .` in `backend/` (and `npm run build` in `frontend/` when it changed).
  - Group changes that address the same comment into a single coherent commit.
- Commit message format:

  ```
  [<ticket id of the branch>] Address PR #<N>: <short summary of the change>

  Resolves review thread <thread-id>.

  Co-Authored-By: <the Claude model in use> <noreply@anthropic.com>
  ```

- Stage explicit files only — never `git add -A` (avoids `.DS_Store`, `.env`, ad-hoc `.docx` / `.html` reports at repo root).
- Reply on the thread with: what changed, the commit SHA, and any caveats. Example:

  > Centralized the `<Something>` enum at `<service>/src/.../<file>` and routed `<endpoint>` through request validation (e.g. Zod / Pydantic). Typecheck clean. Pushed as `<sha>`.
  >
  > `<!-- claude:/pr-feedback -->`

- The reply must end with the marker.

### Step 4c: Suggestion / discussion threads

If the suggestion is concrete and low-risk, implement it as in Step 4b and explain in the reply.

If the suggestion is open-ended or its blast radius is unclear, **do not implement**. Reply with a short take that names the trade-off and asks the operator to decide. Mark the thread in the final summary as "needs operator decision." The reply still ends with the marker.

### Step 4d: Acknowledgement / off-topic

Skip silently in most cases. If the operator asked a direct yes/no follow-up ("does this also handle X?"), reply briefly even if conversational — and end with the marker.

### Step 5: Push code changes

If any commits were made during Step 4b:

1. Run `git push origin <current-branch>` once at the end (one push, not per commit). The PR picks up new commits automatically.
2. Re-run the test suite that gates the touched code (`uv run pytest` and `uv run ruff check .` in `backend/`, `npm run build` in `frontend/`) to confirm the branch is still green after all changes. Surface any failure in the summary rather than papering over it.

### Step 6: Summary

Print a compact report. Example:

```
## PR #583 — feedback addressed

| Thread | File:Line | Action | Commit |
|---|---|---|---|
| #421 | <service-a>/src/.../<file>.ts:12 | replied | — |
| #422 | (general) | replied | — |
| #423 | <service-b>/src/.../<file>.ts:8 | code + replied | abc1234 |

Skipped:
- #424 — needs operator decision: "should REDIS_TLS default to true?"
- #425 — already addressed (latest comment is a prior /pr-feedback reply, no new operator follow-up)

Tests: ran the affected service's typecheck/lint (or tests) → clean. Branch pushed.
```

## Edge Cases

- **PR doesn't exist or is closed:** report and exit. Do not implicitly reopen.
- **Branch has multiple open PRs:** list them and prompt; do not auto-pick.
- **Thread is outdated (`isOutdated: true`) or the PR is locked:** skip with a short note.
- **Comment is on a deleted file or removed line:** include the operator's literal comment in the summary so they can re-anchor.
- **Operator commented multiple times in a row without a Claude reply between them:** treat the latest one as authoritative; if it contradicts an earlier one, follow the latest and note the conflict in the reply.
- **Code change requested that conflicts with the project's rules** (e.g. "skip the tests", "delete the .gitignore entry for .env", "force-push", "amend the previous commit"): do not implement. Reply explaining the rule and link the relevant `AGENTS.md` line. Mark "needs operator decision" in the summary.
- **Tool failure (`gh` error, permission denied):** report which thread couldn't be reached and proceed with the rest. Do not silently drop work.
- **Marker present in operator-authored text** (extremely unlikely — would require the operator to literally type the HTML comment): the skill will treat the thread as already addressed and skip. If the operator believes a thread was wrongly skipped, they can re-comment without the marker and re-run.
- **Existing PRs whose Claude replies pre-date this skill** (no marker): the skill will treat those replies as operator comments and may post duplicate responses. Resolve threads manually before re-running on such PRs, or pass `$2 = --all` only when you actually want every thread re-evaluated.
- **Force-push is never appropriate** as a result of this skill. If a comment seems to require rewriting history, surface that to the operator and stop.
- **Measurement follow-ups in PR comments:** if a reviewer asks for fresh latency or quality numbers, rerun the benchmark in `backend/eval/` on the same question set and report P50/P90/P95 with the sample size, per the measurement rules in `AGENTS.md`.
