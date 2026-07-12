#!/usr/bin/env bash
# tests/pre-commit-check.test.sh
# Behavior tests for hooks/pre-commit-check.sh (task 60):
# atomic lock acquisition + session-id ownership check.
set -euo pipefail

HOOK="$(cd "$(dirname "$0")/.." && pwd)/hooks/pre-commit-check.sh"
PASS=0; FAIL=0

# Run the hook inside a sandbox .ay dir.
# Usage: run_hook <sandbox> <session-id-or-empty> [stdin-json]
# Emits the hook's JSON decision on stdout.
run_hook() {
  local sandbox="$1" session="$2" payload="${3:-}"
  (
    cd "$sandbox"
    if [ -n "$payload" ]; then
      printf '%s' "$payload" | env -u CLAUDE_CODE_SESSION_ID \
        CLAUDE_CODE_SESSION_ID="$session" bash "$HOOK"
    else
      env -u CLAUDE_CODE_SESSION_ID CLAUDE_CODE_SESSION_ID="$session" \
        bash "$HOOK" </dev/null
    fi
  )
}

decision_of() { printf '%s' "$1" | sed -n 's/.*"decision"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p'; }

assert_decision() {
  local label="$1" expected="$2" out="$3"
  local got; got="$(decision_of "$out")"
  if [ "$got" = "$expected" ]; then
    echo "  PASS  $label (decision=$got)"; PASS=$((PASS+1))
  else
    echo "  FAIL  $label -- expected '$expected', got '$got'"; echo "        output: $out"; FAIL=$((FAIL+1))
  fi
}

new_sandbox() { local d; d="$(mktemp -d)"; mkdir -p "$d/.ay/tracking/locks"; echo "$d"; }
write_lock() { # sandbox task session
  local f="$1/.ay/tracking/locks/$2.lock"
  printf 'agent: core-platform\ntask: %s\nstarted: 2026-07-11T00:00:00Z\n' "$2" > "$f"
  if [ -n "${3:-}" ]; then printf 'session: %s\n' "$3" >> "$f"; fi
}

echo "pre-commit-check.sh -- behavior tests"
echo "====================================="

# 1. No lock -> deny
S="$(new_sandbox)"
assert_decision "no lock -> deny" "deny" "$(run_hook "$S" "sess-A")"
rm -rf "$S"

# 2. One lock, matching session -> allow
S="$(new_sandbox)"; write_lock "$S" "task-60" "sess-A"
assert_decision "matching session -> allow" "allow" "$(run_hook "$S" "sess-A")"
rm -rf "$S"

# 3. One lock, mismatched session -> deny
S="$(new_sandbox)"; write_lock "$S" "task-60" "sess-A"
assert_decision "mismatched session -> deny" "deny" "$(run_hook "$S" "sess-B")"
rm -rf "$S"

# 4. One lock, no session field + current session -> allow AND stamps session
S="$(new_sandbox)"; write_lock "$S" "task-60" ""
assert_decision "unstamped lock -> allow" "allow" "$(run_hook "$S" "sess-A")"
if grep -q '^session: sess-A$' "$S/.ay/tracking/locks/task-60.lock"; then
  echo "  PASS  ownership stamped into lock file"; PASS=$((PASS+1))
else
  echo "  FAIL  session was not stamped into lock file"; FAIL=$((FAIL+1))
fi
rm -rf "$S"

# 5. Two locks -> deny
S="$(new_sandbox)"; write_lock "$S" "task-60" "sess-A"; write_lock "$S" "task-61" "sess-A"
assert_decision "two locks -> deny" "deny" "$(run_hook "$S" "sess-A")"
rm -rf "$S"

# 6. Atomic acquisition: commit-lock already held -> deny (mutual exclusion)
S="$(new_sandbox)"; write_lock "$S" "task-60" "sess-A"
mkdir "$S/.ay/tracking/locks/task-60.commit.lock"   # simulate a concurrent commit in progress
assert_decision "commit-lock held -> deny" "deny" "$(run_hook "$S" "sess-A")"
# ...and the held commit-lock must be left intact for its real owner
[ -d "$S/.ay/tracking/locks/task-60.commit.lock" ] \
  && { echo "  PASS  held commit-lock left intact"; PASS=$((PASS+1)); } \
  || { echo "  FAIL  held commit-lock was removed"; FAIL=$((FAIL+1)); }
rm -rf "$S"

# 7. Commit-lock is released after a successful run (so the owner can commit again)
S="$(new_sandbox)"; write_lock "$S" "task-60" "sess-A"
run_hook "$S" "sess-A" >/dev/null
[ ! -e "$S/.ay/tracking/locks/task-60.commit.lock" ] \
  && { echo "  PASS  commit-lock released on exit"; PASS=$((PASS+1)); } \
  || { echo "  FAIL  commit-lock leaked after run"; FAIL=$((FAIL+1)); }
rm -rf "$S"

# 8. No determinable session (unverifiable) -> allow, do not block
S="$(new_sandbox)"; write_lock "$S" "task-60" "sess-A"
assert_decision "unverifiable session -> allow" "allow" "$(run_hook "$S" "")"
rm -rf "$S"

echo "====================================="
echo "Results: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ] && { echo "STATUS: PASS"; exit 0; } || { echo "STATUS: FAIL"; exit 1; }
