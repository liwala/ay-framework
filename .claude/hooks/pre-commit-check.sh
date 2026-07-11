#!/usr/bin/env bash
# AY Framework -- PreToolUse hook for Bash(git commit)
# Verifies that a lock file exists for the active task before allowing commits,
# that the lock is owned by the current session, and that only one commit runs
# at a time (atomic acquisition).
# Outputs JSON: {"decision":"allow"} or {"decision":"deny","message":"..."}
# Works on Mac, Linux, Windows (Git Bash).

set -euo pipefail

# --- Determine the current session id -------------------------------------
# Claude Code delivers the hook payload as JSON on stdin, which includes
# "session_id". Fall back to the CLAUDE_CODE_SESSION_ID env var. If neither is
# available (e.g. hook invoked outside Claude Code), ownership is left
# unverified rather than blocking the commit.
HOOK_PAYLOAD=""
if [ ! -t 0 ]; then
  HOOK_PAYLOAD="$(cat 2>/dev/null || true)"
fi

CURRENT_SESSION="$(printf '%s' "$HOOK_PAYLOAD" \
  | sed -n 's/.*"session_id"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' \
  | head -1)"
CURRENT_SESSION="${CURRENT_SESSION:-${CLAUDE_CODE_SESSION_ID:-}}"

# --- Find .ay directory (walk up from cwd) --------------------------------
find_ay_dir() {
  local dir="$PWD"
  while [ "$dir" != "/" ]; do
    if [ -d "$dir/.ay" ]; then
      echo "$dir/.ay"
      return 0
    fi
    dir="$(dirname "$dir")"
  done
  return 1
}

AYF_DIR=$(find_ay_dir 2>/dev/null || echo "")

# If framework not installed, allow (don't block non-framework projects)
if [ -z "$AYF_DIR" ]; then
  echo '{"decision":"allow"}'
  exit 0
fi

# Prefer the tracking/locks path (v1.3+); fall back to legacy .ay/locks.
if [ -d "$AYF_DIR/tracking/locks" ]; then
  LOCK_DIR="$AYF_DIR/tracking/locks"
elif [ -d "$AYF_DIR/locks" ]; then
  LOCK_DIR="$AYF_DIR/locks"
else
  # framework installed but no task system active
  echo '{"decision":"allow"}'
  exit 0
fi

# --- Check for exactly one active lock file (*.lock) ----------------------
LOCK_COUNT=0
ACTIVE_TASK=""
LOCKFILE=""

for candidate in "$LOCK_DIR"/*.lock; do
  [ -f "$candidate" ] || continue
  LOCK_COUNT=$((LOCK_COUNT + 1))
  ACTIVE_TASK=$(basename "$candidate" .lock)
  LOCKFILE="$candidate"
done

if [ "$LOCK_COUNT" -eq 0 ]; then
  echo '{"decision":"deny","message":"No active task lock found. Claim a task before committing: create a lock file in .ay/tracking/locks/{task-name}.lock"}'
  exit 0
fi

if [ "$LOCK_COUNT" -gt 1 ]; then
  echo '{"decision":"deny","message":"Multiple task locks found. Only one task should be active at a time. Clean up .ay/tracking/locks/ first."}'
  exit 0
fi

# --- Atomic acquisition ---------------------------------------------------
# mkdir is atomic on POSIX filesystems: if two commit hooks run concurrently
# for the same task, exactly one wins the directory and the other is denied.
ACQUIRE_DIR="$LOCK_DIR/$ACTIVE_TASK.commit.lock"
if ! mkdir "$ACQUIRE_DIR" 2>/dev/null; then
  echo '{"decision":"deny","message":"Another commit is already in progress for task '"$ACTIVE_TASK"' (atomic commit-lock held). Retry once it completes."}'
  exit 0
fi
# Always release the commit-lock when this hook exits.
trap 'rmdir "$ACQUIRE_DIR" 2>/dev/null || true' EXIT

# --- Session-id ownership check -------------------------------------------
# Read the session recorded in the lock file (tolerate CRLF from Windows).
LOCK_SESSION="$(sed -n 's/^session:[[:space:]]*//p' "$LOCKFILE" \
  | head -1 | tr -d '\r' | sed 's/[[:space:]]*$//')"

if [ -n "$CURRENT_SESSION" ]; then
  if [ -z "$LOCK_SESSION" ]; then
    # First acquisition by a session-aware agent: stamp ownership into the lock.
    printf 'session: %s\n' "$CURRENT_SESSION" >> "$LOCKFILE"
  elif [ "$LOCK_SESSION" != "$CURRENT_SESSION" ]; then
    echo '{"decision":"deny","message":"Task lock for '"$ACTIVE_TASK"' is owned by session '"$LOCK_SESSION"', not the current session '"$CURRENT_SESSION"'. Another agent holds this task."}'
    exit 0
  fi
fi

# Exactly one lock, owned by us (or unverifiable), commit-lock held -- allow.
echo '{"decision":"allow"}'
