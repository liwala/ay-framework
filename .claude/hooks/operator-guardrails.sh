#!/usr/bin/env bash
# AY Framework — PreToolUse:Bash operator guardrail hook
# Blocks outbound/destructive operations that only a human should run.
# Returns hookSpecificOutput JSON so the model gets a clear reason and self-corrects.
# Non-blocking on read-only commands (fast exit 0 with no output).

set -uo pipefail

INPUT=$(cat 2>/dev/null || true)
[ -n "$INPUT" ] || exit 0

CMD=""
if command -v jq >/dev/null 2>&1; then
  CMD=$(printf '%s' "$INPUT" | jq -r '.tool_input.command // empty' 2>/dev/null || true)
fi
[ -n "$CMD" ] || exit 0

# Only enforce guardrails when THIS session owns a task lock.
# Operator/human sessions never hold locks — they can push freely.
AYF_DIR=$(git rev-parse --show-toplevel 2>/dev/null)/.ay
SESSION_ID=$(printf '%s' "$INPUT" | jq -r '.session_id // empty' 2>/dev/null || true)
SESSION_ID="${SESSION_ID:-${CLAUDE_CODE_SESSION_ID:-}}"
if [ -n "$SESSION_ID" ]; then
  LOCK_DIR="${AYF_DIR}/tracking/locks"
  OWNS_LOCK=0
  if [ -d "$LOCK_DIR" ]; then
    for lf in "$LOCK_DIR"/*.lock; do
      [ -f "$lf" ] || continue
      grep -q "$SESSION_ID" "$lf" 2>/dev/null && { OWNS_LOCK=1; break; }
    done
  fi
  [ "$OWNS_LOCK" -eq 1 ] || exit 0
fi

# Strip quoted strings so commit messages / -m flags don't trigger pattern matches
STRIPPED=$(printf '%s' "$CMD" | sed "s/'[^']*'//g; s/\"[^\"]*\"//g")

deny() {
  printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"%s"}}\n' "$1"
  exit 0
}

# Outbound — humans only
echo "$STRIPPED" | grep -qE '(^|\s)git\s+push(\s|$)' \
  && deny "git push is a human action. Commit your work locally. The human will push and review."

echo "$STRIPPED" | grep -qE '(^|\s)gh\s+pr\s+(create|merge)' \
  && deny "Opening/merging PRs is a human action. Write your work to disk and report done."

echo "$STRIPPED" | grep -qE '(^|\s)npm\s+publish' \
  && deny "npm publish is a human action. The human releases after review."

echo "$STRIPPED" | grep -qE 'npx\s+[^@]+@latest' \
  && deny "Unpinned npx @latest is blocked by supply-chain policy. Use a pinned version."

# Destructive git ops
echo "$STRIPPED" | grep -qE '(^|\s)git\s+commit\s+.*--amend' \
  && deny "git commit --amend rewrites history. Make a new commit instead."

echo "$STRIPPED" | grep -qE '(^|\s)git\s+reset\s+--hard' \
  && deny "git reset --hard discards work. Stash or commit first, then ask human."

echo "$STRIPPED" | grep -qE '(^|\s)git\s+clean\s+-[a-z]*f' \
  && deny "git clean -f deletes untracked files. Confirm with human first."

echo "$STRIPPED" | grep -qE '(^|\s)git\s+add\s+(-A|--all|\.(\s|$))' \
  && deny "git add -A / git add . stages everything including .env files. Stage specific files instead."

# Pass through — no block
exit 0

# NOTE: Guards only fire when an agent task lock is active.
# If no lock exists this is an operator/human session — all commands allowed.
