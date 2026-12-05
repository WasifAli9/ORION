#!/usr/bin/env bash
# Resolves the current branch into: base branch, client prefix, build script,
# image name, current tag, new tag (short HEAD sha), and tarball filename.
#
# Prints KEY=VALUE lines on stdout. On failure prints ERROR=<reason> and exits 1.
# Read-only: touches nothing on disk.

set -uo pipefail

ROOT=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "ERROR=not inside a git repository"; exit 1; }
cd "$ROOT" || exit 1

BRANCH=$(git rev-parse --abbrev-ref HEAD)
[ "$BRANCH" = "HEAD" ] && { echo "ERROR=detached HEAD; checkout a branch first"; exit 1; }

# ---------------------------------------------------------------------------
# Base branch. A feature branch's parent is the candidate whose merge-base is
# fewest commits behind HEAD (normally develop).
# ---------------------------------------------------------------------------
CANDIDATES=(develop main)
BASE_BRANCH=""
MATCH_DISTANCE=0

case "$BRANCH" in
    develop | main) BASE_BRANCH="$BRANCH" ;;
esac

if [ -z "$BASE_BRANCH" ]; then
    best=-1
    for p in "${CANDIDATES[@]}"; do
        git rev-parse --verify --quiet "$p" >/dev/null 2>&1 || continue
        mb=$(git merge-base HEAD "$p" 2>/dev/null) || continue
        [ -n "$mb" ] || continue
        n=$(git rev-list --count "$mb"..HEAD 2>/dev/null) || continue
        if [ "$best" -lt 0 ] || [ "$n" -lt "$best" ]; then
            best="$n"
            BASE_BRANCH="$p"
        fi
    done
    MATCH_DISTANCE="$best"
fi

# ---------------------------------------------------------------------------
# Branch -> tarball prefix (main = prod, develop = SIT)
# ---------------------------------------------------------------------------
case "$BASE_BRANCH" in
    main)
        CLIENT_PREFIX="orion_prod"
        ;;
    develop)
        CLIENT_PREFIX="orion_sit"
        ;;
    *)
        echo "ERROR=cannot map branch '$BRANCH' to main or develop"
        exit 1
        ;;
esac
BUILD_SCRIPT="build_image.sh"

[ -f "$BUILD_SCRIPT" ] || { echo "ERROR=build script '$BUILD_SCRIPT' not found on branch '$BRANCH'"; exit 1; }

# ---------------------------------------------------------------------------
# Parse the image reference out of the docker build line
# ---------------------------------------------------------------------------
IMAGE_REF=$(grep -oE '(^|[[:space:]])(-t|--tag)[[:space:]]+[^[:space:]]+' "$BUILD_SCRIPT" \
    | head -1 | awk '{print $NF}')
[ -n "$IMAGE_REF" ] || { echo "ERROR=no '-t <image>' found in $BUILD_SCRIPT"; exit 1; }

if [[ "$IMAGE_REF" == *:* ]]; then
    IMAGE_NAME="${IMAGE_REF%%:*}"
    CURRENT_TAG="${IMAGE_REF#*:}"
else
    IMAGE_NAME="$IMAGE_REF"
    CURRENT_TAG=""
fi

# ---------------------------------------------------------------------------
# New tag = short sha of HEAD *before* the tag-bump commit, i.e. the code that
# actually goes into the image.
# ---------------------------------------------------------------------------
NEW_TAG=$(git rev-parse --short=8 HEAD)
TARBALL="${CLIENT_PREFIX}_${NEW_TAG}.tar.gz"

DIRTY_TRACKED=$(git status --porcelain --untracked-files=no | grep -cv "^$" || true)
UPSTREAM=$(git rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null || echo "")

cat <<EOF
BRANCH=$BRANCH
BASE_BRANCH=$BASE_BRANCH
MATCH_DISTANCE=$MATCH_DISTANCE
CLIENT_PREFIX=$CLIENT_PREFIX
BUILD_SCRIPT=$BUILD_SCRIPT
IMAGE_NAME=$IMAGE_NAME
CURRENT_TAG=$CURRENT_TAG
IMAGE_REF=$IMAGE_REF
NEW_TAG=$NEW_TAG
NEW_IMAGE_REF=$IMAGE_NAME:$NEW_TAG
TARBALL=$TARBALL
REPO_ROOT=$ROOT
DIRTY_TRACKED=$DIRTY_TRACKED
UPSTREAM=$UPSTREAM
EOF
