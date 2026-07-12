#!/usr/bin/env bash
# AY Framework -- UserPromptSubmit hook: context-pressure warning (task 31)
#
# Estimates how full the context window is and warns the human BEFORE the next
# turn so they can /compact while there is still headroom:
#   >= 60%  yellow  "⚠ Context at X% — consider /compact before the next phase"
#   >= 85%  red     "🔴 Context critical — run /compact now or risk losing work"
#
# ADVISORY ONLY: prints to stderr and always exits 0. It never blocks a prompt and
# never writes to stdout (stdout on UserPromptSubmit is injected into the model's
# context — the opposite of what we want when context is already tight). If it can't
# determine usage, it stays silent.
#
# Token source (first that works wins):
#   1. $CLAUDE_CONTEXT_TOKENS               — explicit override / testing
#   2. .transcript_path from the hook's stdin JSON  — the live session transcript
#   3. ~/.claude/projects/**/$CLAUDE_CODE_SESSION_ID.jsonl  — fallback lookup
# The window size defaults to 200000 and can be overridden with
# $CLAUDE_CONTEXT_WINDOW (set it to 1000000 on a 1M-context model).
#
# Works on Mac, Linux, Windows (Git Bash). No non-portable tools (no `tac`).

set -uo pipefail

WINDOW="${CLAUDE_CONTEXT_WINDOW:-${CLAUDE_CONTEXT_LIMIT:-200000}}"
[ "$WINDOW" -gt 0 ] 2>/dev/null || WINDOW=200000

# --- read the hook event JSON from stdin (UserPromptSubmit passes transcript_path)
INPUT="$(cat 2>/dev/null || true)"

# --- helper: pull a string field out of the stdin JSON (jq, then python3, then sed)
json_field() {
  local key="$1"
  if [ -z "$INPUT" ]; then return 1; fi
  if command -v jq >/dev/null 2>&1; then
    printf '%s' "$INPUT" | jq -r --arg k "$key" '.[$k] // empty' 2>/dev/null && return 0
  fi
  if command -v python3 >/dev/null 2>&1; then
    printf '%s' "$INPUT" | python3 -c 'import sys,json
try:
    print(json.load(sys.stdin).get(sys.argv[1],"") or "")
except Exception:
    pass' "$key" 2>/dev/null && return 0
  fi
  printf '%s' "$INPUT" | sed -nE "s/.*\"$key\"[[:space:]]*:[[:space:]]*\"([^\"]*)\".*/\1/p" | head -1
}

# --- helper: sum the last usage entry (input + cache_creation + cache_read) --------
usage_total() {
  local f="$1"
  [ -f "$f" ] || return 1
  if command -v jq >/dev/null 2>&1; then
    jq -rn '[inputs
             | select(.message.usage != null) | .message.usage
             | (.input_tokens // 0) + (.cache_creation_input_tokens // 0) + (.cache_read_input_tokens // 0)]
            | last // empty' "$f" 2>/dev/null
    return 0
  fi
  # Pure-grep fallback: take the last usage object and add the three token counts.
  local last it cc cr
  last="$(grep -o '"usage":{[^{]*"cache_read_input_tokens":[0-9]*' "$f" 2>/dev/null | tail -1)"
  [ -n "$last" ] || return 1
  it="$(printf '%s' "$last" | grep -oE '"input_tokens":[0-9]+' | grep -oE '[0-9]+' | head -1)"
  cc="$(printf '%s' "$last" | grep -oE '"cache_creation_input_tokens":[0-9]+' | grep -oE '[0-9]+' | head -1)"
  cr="$(printf '%s' "$last" | grep -oE '"cache_read_input_tokens":[0-9]+' | grep -oE '[0-9]+' | head -1)"
  echo $(( ${it:-0} + ${cc:-0} + ${cr:-0} ))
}

# --- resolve the current token count ----------------------------------------------
TOKENS=""
if [ -n "${CLAUDE_CONTEXT_TOKENS:-}" ]; then
  TOKENS="$CLAUDE_CONTEXT_TOKENS"
else
  TRANSCRIPT="$(json_field transcript_path)"
  if [ -z "$TRANSCRIPT" ] || [ ! -f "$TRANSCRIPT" ]; then
    # Fallback: locate the transcript by session id under ~/.claude/projects/
    SID="${CLAUDE_CODE_SESSION_ID:-}"
    if [ -n "$SID" ] && [ -d "$HOME/.claude/projects" ]; then
      TRANSCRIPT="$(find "$HOME/.claude/projects" -name "${SID}.jsonl" 2>/dev/null | head -1)"
    fi
  fi
  [ -n "$TRANSCRIPT" ] && TOKENS="$(usage_total "$TRANSCRIPT" 2>/dev/null || true)"
fi

# Can't determine usage → stay silent, never block.
[ -n "$TOKENS" ] || exit 0
case "$TOKENS" in ''|*[!0-9]*) exit 0 ;; esac

# --- compute percentage and warn --------------------------------------------------
PCT=$(( TOKENS * 100 / WINDOW ))

# Color only when stderr is a terminal; otherwise emit plain text.
if [ -t 2 ]; then
  YELLOW=$'\033[33m'; RED=$'\033[31m'; RESET=$'\033[0m'
else
  YELLOW=''; RED=''; RESET=''
fi

if [ "$PCT" -ge 85 ]; then
  printf '%s🔴 Context critical (%d%% — %d/%d tokens) — run /compact now or risk losing work%s\n' \
    "$RED" "$PCT" "$TOKENS" "$WINDOW" "$RESET" >&2
elif [ "$PCT" -ge 60 ]; then
  printf '%s⚠ Context at %d%% (%d/%d tokens) — consider /compact before the next phase%s\n' \
    "$YELLOW" "$PCT" "$TOKENS" "$WINDOW" "$RESET" >&2
fi

exit 0
