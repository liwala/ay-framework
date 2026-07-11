#!/usr/bin/env bash
# bin/release.sh — bump VERSION + tag + npm publish
# Usage:
#   ./bin/release.sh patch            # 1.3.0 -> 1.3.1
#   ./bin/release.sh minor            # 1.3.0 -> 1.4.0
#   ./bin/release.sh major            # 1.3.0 -> 2.0.0
#   ./bin/release.sh 1.5.0            # explicit version
#   ./bin/release.sh patch --dry-run  # preview only, no changes
#   DRY_RUN=1 ./bin/release.sh patch  # same via env var
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION_FILE="$REPO_ROOT/VERSION"
PACKAGE_JSON="$REPO_ROOT/package.json"

# ── helpers ──────────────────────────────────────────────────────────────────

die()  { echo "ERROR: $*" >&2; exit 1; }
info() { echo "  $*"; }

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "$1 is required but not found in PATH"
}

semver_bump() {
  local current="$1" bump="$2"
  local major minor patch
  IFS='.' read -r major minor patch <<< "$current"
  case "$bump" in
    major) major=$((major + 1)); minor=0; patch=0 ;;
    minor) minor=$((minor + 1)); patch=0 ;;
    patch) patch=$((patch + 1)) ;;
    *)     die "Unknown bump type: $bump (use major | minor | patch | <version>)" ;;
  esac
  echo "$major.$minor.$patch"
}

# ── pre-flight ────────────────────────────────────────────────────────────────

require_cmd git
require_cmd node
require_cmd npm

BUMP="${1:-}"
[[ -z "$BUMP" ]] && die "Usage: $0 <major|minor|patch|x.y.z> [--dry-run]"

# Support --dry-run flag in addition to DRY_RUN=1 env var
[[ "${2:-}" == "--dry-run" ]] && DRY_RUN=1

# Pre-flight: verify npm auth before touching anything
if [[ "${DRY_RUN:-}" != "1" ]]; then
  npm whoami >/dev/null 2>&1 || die "Not logged in to npm. Run: npm login"
fi

# Must be on main (or explicitly forced)
CURRENT_BRANCH="$(git -C "$REPO_ROOT" rev-parse --abbrev-ref HEAD)"
if [[ "$CURRENT_BRANCH" != "main" && "${FORCE:-}" != "1" ]]; then
  die "Releases must be cut from 'main' (on '$CURRENT_BRANCH'). Set FORCE=1 to override."
fi

# Working tree must be clean
if ! git -C "$REPO_ROOT" diff --quiet HEAD; then
  die "Working tree is dirty. Commit or stash changes first."
fi

# ── resolve new version ───────────────────────────────────────────────────────

CURRENT_VERSION="$(cat "$VERSION_FILE" | tr -d '[:space:]')"
info "Current version : $CURRENT_VERSION"

if [[ "$BUMP" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  NEW_VERSION="$BUMP"
else
  NEW_VERSION="$(semver_bump "$CURRENT_VERSION" "$BUMP")"
fi

info "New version     : $NEW_VERSION"

TAG="v$NEW_VERSION"

# ── dry-run exit (no file changes made) ──────────────────────────────────────

if [[ "${DRY_RUN:-}" == "1" ]]; then
  echo ""
  echo "[DRY RUN] Would execute:"
  echo "  printf '$NEW_VERSION' > VERSION"
  echo "  node -e '...bump package.json to $NEW_VERSION...'"
  echo "  git add VERSION package.json && git commit -m 'chore: release v$NEW_VERSION'"
  echo "  git tag -a $TAG -m 'Release $TAG'"
  echo "  git push origin $CURRENT_BRANCH && git push origin $TAG"
  echo "  npm publish --access public"
  echo ""
  echo "No changes made."
  exit 0
fi

# Confirm unless CI / non-interactive
if [[ -t 0 && "${CI:-}" != "true" ]]; then
  read -r -p "  Proceed? [y/N] " CONFIRM
  [[ "$CONFIRM" =~ ^[Yy]$ ]] || { echo "Aborted."; exit 0; }
fi

# ── bump files ────────────────────────────────────────────────────────────────

info "Bumping VERSION file..."
printf '%s\n' "$NEW_VERSION" > "$VERSION_FILE"

info "Bumping package.json..."
node -e "
const fs = require('fs');
const pkg = JSON.parse(fs.readFileSync('$PACKAGE_JSON', 'utf8'));
pkg.version = '$NEW_VERSION';
fs.writeFileSync('$PACKAGE_JSON', JSON.stringify(pkg, null, 2) + '\n');
"

# ── commit + tag ──────────────────────────────────────────────────────────────

info "Committing release..."
git -C "$REPO_ROOT" add "$VERSION_FILE" "$PACKAGE_JSON"
git -C "$REPO_ROOT" commit -m "chore: release v$NEW_VERSION"

info "Tagging $TAG..."
git -C "$REPO_ROOT" tag -a "$TAG" -m "Release $TAG"

info "Pushing commit + tag to origin..."
git -C "$REPO_ROOT" push origin "$CURRENT_BRANCH"
git -C "$REPO_ROOT" push origin "$TAG"

# ── npm publish ───────────────────────────────────────────────────────────────

info "Publishing to npm..."
cd "$REPO_ROOT"
npm publish --access public

echo ""
echo "Released ay-framework@$NEW_VERSION"
echo "  git tag : $TAG"
echo "  npm     : https://www.npmjs.com/package/ay-framework"
