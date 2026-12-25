#!/usr/bin/env bash
# AY Framework -- keeps .ay/fleet.json current (issues #48, #65).
#
# As a PostToolUse hook (no arguments, hook JSON on stdin): refreshes `last_seen`
# for the agent that made the tool call. The agent is found by its session id, or by
# the task lock it owns. Sessions that are neither registered nor hold a lock (the
# human, the operator) are ignored.
#
# As a command:
#   fleet-heartbeat.sh register <surface_id> <task_id> [workspace] [surface] [session_id]
#   fleet-heartbeat.sh status <IDLE|PLANNING|BUILDING|STALLED|BLOCKED|DONE> <task_id>
#
# Hook mode prints nothing and always exits 0, so it can never disturb a tool call.
# Needs jq. Works on Mac, Linux, Windows (Git Bash).
set -uo pipefail

MODE="${1:-hook}"
MIN_INTERVAL=20   # seconds between two writes for the same agent in hook mode

die() {
  [ "$MODE" = hook ] && exit 0
  echo "fleet-heartbeat: $1" >&2
  exit "${2:-1}"
}

command -v jq >/dev/null 2>&1 || die "jq is required"

find_ay_dir() {
  local dir="$PWD"
  while [ -n "$dir" ] && [ "$dir" != "/" ]; do
    [ -d "$dir/.ay" ] && { printf '%s\n' "$dir/.ay"; return 0; }
    dir="$(dirname "$dir")"
  done
  return 1
}
AY_DIR="$(find_ay_dir)" || die "no .ay directory found"
FLEET="$AY_DIR/fleet.json"
LOCK="$AY_DIR/sessions/.fleet.lock"

# Task id of the lock owned by session $1 ("task: 81" or "task: task-81" -> 81).
task_of_session() {
  local f
  for f in "$AY_DIR"/tracking/locks/*.lock "$AY_DIR"/locks/*.lock; do
    [ -f "$f" ] || continue
    if grep -qF -- "$1" "$f" 2>/dev/null; then
      sed -n 's/^[[:space:]]*task[[:space:]]*:[[:space:]]*//p' "$f" | head -1 | tr -d '\r' | sed 's/^task-//; s/[[:space:]]*$//'
      return 0
    fi
  done
}

# Agents write concurrently: serialize on a lock directory, replace the file atomically.
# Usage: update_fleet <jq args...> <filter>. The filter sees the whole document.
update_fleet() {
  local tries=0 tmp="$AY_DIR/sessions/.fleet.$$.json" rc=1 current='{"version":1,"agents":[]}'
  mkdir -p "$AY_DIR/sessions" 2>/dev/null
  until mkdir "$LOCK" 2>/dev/null; do
    tries=$((tries + 1))
    # A lock this old belongs to a process that died.
    [ -n "$(find "$LOCK" -maxdepth 0 -mmin +1 2>/dev/null)" ] && rmdir "$LOCK" 2>/dev/null
    [ "$tries" -ge 60 ] && return 1
    sleep 0.05
  done
  [ -s "$FLEET" ] && current="$(cat "$FLEET")"
  # An unreadable file is left alone: jq fails and nothing is replaced.
  if printf '%s' "$current" | jq "$@" > "$tmp" 2>/dev/null && [ -s "$tmp" ]; then
    mv "$tmp" "$FLEET" && rc=0
  fi
  rm -f "$tmp"
  rmdir "$LOCK" 2>/dev/null
  return "$rc"
}

NOW="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

case "$MODE" in
  hook)
    SID="$(jq -r '.session_id // empty' 2>/dev/null)"
    SID="${SID:-${CLAUDE_CODE_SESSION_ID:-}}"
    [ -n "$SID" ] || exit 0
    TASK="$(task_of_session "$SID")"
    if [ -s "$FLEET" ]; then
      STATE="$(jq -r --arg sid "$SID" --arg task "$TASK" --argjson gap "$MIN_INTERVAL" '
        [.agents[]? | select(.session_id == $sid or ($task != "" and .task_id == $task and ((.session_id // "") == "")))][0]
        | if . == null then "unknown"
          elif .session_id == $sid and (.last_seen // "") > (now - $gap | todate) then "fresh"
          else "due" end' "$FLEET" 2>/dev/null)"
    else
      STATE=unknown
    fi
    case "$STATE" in
      due) ;;
      unknown) [ -n "$TASK" ] || exit 0 ;;
      *) exit 0 ;;
    esac
    update_fleet --arg sid "$SID" --arg task "$TASK" --arg now "$NOW" '
      def mine: .session_id == $sid or ($task != "" and .task_id == $task and ((.session_id // "") == ""));
      .updated_at = $now
      | if any(.agents[]?; mine)
        then .agents |= map(if mine then .last_seen = $now | .session_id = $sid else . end)
        else .agents = (.agents // []) + [{surface_id: ("task-" + $task), task_id: $task,
               session_id: $sid, status: "BUILDING", last_seen: $now}]
        end'
    exit 0 ;;

  register)
    [ "$#" -ge 3 ] || die "usage: register <surface_id> <task_id> [workspace] [surface] [session_id]" 64
    update_fleet --arg id "$2" --arg task "${3#task-}" --arg ws "${4:-}" --arg surface "${5:-}" \
      --arg sid "${6:-}" --arg now "$NOW" '
      .updated_at = $now
      | .agents = [.agents[]? | select(.surface_id != $id)]
          + [{surface_id: $id, task_id: $task, workspace: $ws, surface: $surface,
              session_id: $sid, status: "PLANNING", last_seen: $now}
             | with_entries(select(.value != ""))]' || die "could not update $FLEET" ;;

  status)
    [ "$#" -eq 3 ] || die "usage: status <STATUS> <task_id>" 64
    case "$2" in
      IDLE|PLANNING|BUILDING|STALLED|BLOCKED|DONE) ;;
      *) die "unknown status: $2" 64 ;;
    esac
    update_fleet --arg status "$2" --arg task "${3#task-}" --arg now "$NOW" '
      .updated_at = $now
      | if any(.agents[]?; .task_id == $task)
        then .agents |= map(if .task_id == $task then .status = $status | .last_seen = $now else . end)
        else .agents = (.agents // []) + [{surface_id: ("task-" + $task), task_id: $task,
               status: $status, last_seen: $now}]
        end' || die "could not update $FLEET" ;;

  *) die "unknown command: $MODE" 64 ;;
esac
