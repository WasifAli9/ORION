---
name: build-image-archive
description: Tag the ORION backend Docker image with the current commit sha, build it, archive it as a .tar.gz, then commit and push the updated build script. Use when the user wants to build/ship/release a SIT or prod image, cut an image archive, or asks to "build the image and tar it".
---

# Build image + archive

Stamps the build script's image tag with the current commit sha, builds, saves a
gzipped image archive, then commits and pushes the tag bump.

## Resolution table

| Base branch | Environment | Build script | Tarball |
|---|---|---|---|
| `main` | prod | `build_image.sh` | `orion_prod_<sha>.tar.gz` |
| `develop` | SIT | `build_image.sh` | `orion_sit_<sha>.tar.gz` |

Feature branches inherit their parent's row: the candidate whose merge-base is fewest
commits behind HEAD (normally `develop`).

`<sha>` is `git rev-parse --short=8 HEAD` **before** the tag-bump commit. The tag
therefore names the commit whose code is actually in the image, which is the
parent of the bump commit — that is correct, not a bug. A tag can never name the
commit that contains it.

## Steps

### 1. Resolve

```bash
.claude/skills/build-image-archive/resolve.sh
```

Prints `KEY=VALUE` lines. On `ERROR=` stop and report it.

Then check the output before continuing:

- **`DIRTY_TRACKED` is not `0`** — uncommitted tracked changes mean the image
  will not match `NEW_TAG`. Stop, show `git status --short`, ask whether to
  commit them first. Do not build.
- **`MATCH_DISTANCE` above 20 on a feature branch** — parent detection is
  unsure. Show the resolved `BASE_BRANCH` and confirm before continuing.
- **`UPSTREAM` is empty** — note it now; step 5 needs `-u`.

Report the resolved plan (script, image ref, tarball) to the user in two or
three lines, then continue without waiting unless something above tripped.

### 2. Stamp the tag

Replace the old image reference with the new one. Use Edit with `IMAGE_REF` as
`old_string` and `NEW_IMAGE_REF` as `new_string` — an exact-string swap.

Skip this step if `CURRENT_TAG` already equals `NEW_TAG`; go straight to step 3.

### 3. Build

```bash
./<BUILD_SCRIPT>
```

Run it in the background — the build takes a few minutes (the image is about 1.6 GB). Wait for it to
exit and check the status. If the build fails, stop: revert the tag edit with
`git checkout -- <BUILD_SCRIPT>` and report the failure. Nothing gets committed
for an image that did not build.

### 4. Archive

```bash
docker save <NEW_IMAGE_REF> | gzip > <TARBALL>
```

Written to the repo root. `*.tar.gz` is already in `.gitignore`, so it will not
be committed. Run it in the background too — `docker save | gzip` on these
images is slow.

Confirm the result is non-empty before continuing:

```bash
ls -lh <TARBALL>
```

### 5. Commit and push

Only the build script. Never `git add -A` — that would sweep up unrelated work.

```bash
git add <BUILD_SCRIPT>
git commit -m "chore: tag <IMAGE_NAME> image <NEW_TAG>"
git push          # use: git push -u origin <BRANCH>   when UPSTREAM was empty
```

Commit trailer, per repo convention:

```
Co-Authored-By: <the Claude model in use> <noreply@anthropic.com>
```

### 6. Report

State the image ref, the tarball path with its size, and the pushed commit sha.

## Notes

- Steps 3 and 4 are the slow ones. Give the user a time estimate up front rather
  than going quiet.
- The build context is the repo root; untracked files are inside it. `resolve.sh`
  only blocks on dirty *tracked* files, so mention untracked ones if `git status`
  shows any that look like they would land in the image.
- Adding an environment means one row in `resolve.sh`'s `case "$BASE_BRANCH"` block
  and one entry in its `CANDIDATES` array.
