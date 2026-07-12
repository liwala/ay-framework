#!/usr/bin/env bash
# AY Framework — UserPromptSubmit hook: operator watchdog (task 89)
#
# Fires on every prompt. If an OPERATOR / SUPERVISOR lock has gone silent — its
# lock file hasn't been touched in more than 15 minutes — it notifies the human
# via cmux so the swarm isn't left leaderless. Lightweight: it only checks and
# notifies; it never blocks and never mutates state (beyond a throttle marker).
#
# ADVISORY ONLY: writes to stderr and always exits 0. It never writes to stdout
# (stdout on UserPromptSubmit is injected into the model's context). It stays
# silent when there is no stale operator lock or when it can't locate .ay/.
#
# Tunables (env): AYF_OPERATOR_STALE_MINUTES (default 15).
# Works on macOS + Linux (find -mmin, stat -f/-c fallbacks; no non-portable tools).
set -uo pipefail

STALE_MINUTES="${AYF_OPERATOR_STALE_MINUTES:-15}"
case "$STALE_MINUTES" in ''|*[!0-9]*) STALE_MINUTES=15 ;; esac

# Consume the hook event JSON from stdin so it isn't left dangling. We don't need it.
cat >/dev/null 2>&1 || true

# --- locate .ay/ (walk up from cwd, then $HOME) ------------------------------
find_ay_dir() {
  local dir="$PWD"
  while [ -n "$dir" ] && [ "$dir" != "/" ]; do
    [ -d "$dir/.ay" ] && { printf '%s\n' "$dir/.ay"; return 0; }
    dir="$(dirname "$dir")"
  done
  [ -d "${HOME:-}/.ay" ] && { printf '%s\n' "$HOME/.ay"; return 0; }
  return 1
}
AY_DIR="$(find_ay_dir || true)"
[ -n "$AY_DIR" ] || exit 0

# --- resolve cmux (PATH first, then the macOS app bundle) --------------------
CMUX=""
if command -v cmux >/dev/null 2>&1; then
  CMUX="cmux"
elif [ -x "/Applications/cmux.app/Contents/Resources/bin/cmux" ]; then
  CMUX="/Applications/cmux.app/Contents/Resources/bin/cmux"
fi

notify() {
  local title="$1" body="$2"
  # Always surface on stderr so the human sees it even without cmux.
  printf '🔔 %s — %s\n' "$title" "$body" >&2
  [ -n "$CMUX" ] && "$CMUX" notify --title "$title" --body "$body" >/dev/null 2>&1 || true
}

now_epoch="$(date +%s 2>/dev/null || echo 0)"

# --- scan lock dirs for stale operator/supervisor locks ----------------------
for LOCK_DIR in "$AY_DIR/tracking/locks" "$AY_DIR/locks"; do
  [ -d "$LOCK_DIR" ] || continue
  for lf in "$LOCK_DIR"/*.lock; do
    [ -f "$lf" ] || continue

    # Only operator/supervisor locks: an agent/tag/role/surface field whose value
    # is (or starts with) operator or supervisor. Precise — won't match a lock
    # that merely mentions the word in a reason/description.
    grep -qiE '^[[:space:]]*(agent|tag|role|surface)[[:space:]]*:[[:space:]]*(operator|supervisor)' "$lf" 2>/dev/null || continue

    # Silent = not modified within the last STALE_MINUTES minutes.
    find "$lf" -mmin "+${STALE_MINUTES}" 2>/dev/null | grep -q . || continue

    lock_name="$(basename "$lf" .lock)"

    # Throttle: notify at most once per stale window per lock, so we don't alert
    # on every single prompt while the operator stays silent.
    marker="$LOCK_DIR/.watchdog-${lock_name}"
    if [ -f "$marker" ]; then
      last="$(cat "$marker" 2>/dev/null || echo 0)"
      case "$last" in ''|*[!0-9]*) last=0 ;; esac
      if [ "$now_epoch" -gt 0 ] && [ "$last" -gt 0 ] \
         && [ $(( now_epoch - last )) -lt $(( STALE_MINUTES * 60 )) ]; then
        continue
      fi
    fi

    # Best-effort age in minutes for the message.
    age_min=""
    mtime="$(stat -f %m "$lf" 2>/dev/null || stat -c %Y "$lf" 2>/dev/null || echo '')"
    if [ -n "$mtime" ] && [ "$now_epoch" -gt 0 ]; then
      age_min=$(( (now_epoch - mtime) / 60 ))
    fi

    notify "Operator watchdog" \
      "Operator lock '${lock_name}' has gone silent${age_min:+ for ${age_min}m} (no heartbeat > ${STALE_MINUTES}m). The swarm may be leaderless — check in."

    [ "$now_epoch" -gt 0 ] && printf '%s\n' "$now_epoch" > "$marker" 2>/dev/null || true
  done
done

exit 0
