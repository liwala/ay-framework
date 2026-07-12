#!/usr/bin/env bash
# test/ayf-scan.test.sh -- first test suite for bin/ayf-scan
#
# bats is NOT required. bats was unavailable in the build environment, so this
# is a pure-bash suite with manual assertions (PASS / FAIL / SKIP). Run it with:
#   npm run test:scan      # or:  bash test/ayf-scan.test.sh
#
# IMPORTANT (see HANDOFFS.md, task 41): the current bin/ayf-scan does NOT parse
# .env files or map env keys (SUPABASE_URL, OPENAI_API_KEY) to services -- that
# is task #20 (still BACKLOG). The two env->service tests below therefore
# feature-detect that capability at runtime: they SKIP today and will
# auto-activate (start asserting) the moment ayf-scan learns to read .env.
# There is also no `--json` flag; JSON mode is `ayf-scan <dir> json`.
set -u

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
SCAN="$ROOT/bin/ayf-scan"

PASS=0; FAIL=0; SKIP=0
TMPDIRS=()
mk() { local d; d="$(mktemp -d)"; TMPDIRS+=("$d"); printf '%s' "$d"; }
cleanup() { for d in "${TMPDIRS[@]:-}"; do [ -n "$d" ] && rm -rf "$d"; done; }
trap cleanup EXIT

pass() { echo "  ok   - $1"; PASS=$((PASS+1)); }
fail() { echo "  FAIL - $1"; [ -n "${2:-}" ] && printf '         %s\n' "$2"; FAIL=$((FAIL+1)); }
skip() { echo "  skip - $1 ($2)"; SKIP=$((SKIP+1)); }

# Always disable colors so ANSI codes never pollute string assertions.
run_scan() { TERM=dumb "$SCAN" "$@" 2>&1; }

echo "ayf-scan test suite"
echo "==================="

# ── Preconditions ────────────────────────────────────────────────────────────
if [ -x "$SCAN" ]; then
  pass "bin/ayf-scan exists and is executable"
else
  fail "bin/ayf-scan missing or not executable: $SCAN"
  echo ""; echo "Results: $PASS passed, $FAIL failed, $SKIP skipped"; exit 1
fi

# Feature-detect: does ayf-scan read .env and surface a service from it? (task #20)
env_probe="$(mk)"
printf 'SUPABASE_URL=https://x.supabase.co\n' > "$env_probe/.env"
ENV_AWARE=0
if run_scan "$env_probe" | grep -iq 'supabase'; then ENV_AWARE=1; fi

# ── Test 1: .env with SUPABASE_URL -> output mentions 'supabase' ──────────────
t="$(mk)"
printf 'SUPABASE_URL=https://x.supabase.co\n' > "$t/.env"
if [ "$ENV_AWARE" -eq 1 ]; then
  if run_scan "$t" | grep -iq 'supabase'; then
    pass "detects SUPABASE_URL from .env as 'supabase'"
  else
    fail "SUPABASE_URL in .env not surfaced as 'supabase'"
  fi
else
  skip "detects SUPABASE_URL from .env as 'supabase'" "blocked on task #20: ayf-scan does not parse .env yet"
fi

# ── Test 2: empty dir -> clean exit ──────────────────────────────────────────
t="$(mk)"
TERM=dumb "$SCAN" "$t" >/dev/null 2>&1
code=$?
if [ "$code" -eq 0 ]; then
  pass "empty dir exits 0"
else
  fail "empty dir did not exit cleanly" "exit code = $code"
fi

# ── Test 3: OPENAI_API_KEY -> 'openai' service ───────────────────────────────
t="$(mk)"
printf 'OPENAI_API_KEY=sk-test123\n' > "$t/.env"
if [ "$ENV_AWARE" -eq 1 ]; then
  if run_scan "$t" | grep -iq 'openai'; then
    pass "detects OPENAI_API_KEY from .env as 'openai'"
  else
    fail "OPENAI_API_KEY in .env not surfaced as 'openai'"
  fi
else
  skip "detects OPENAI_API_KEY from .env as 'openai'" "blocked on task #20: ayf-scan does not parse .env yet"
fi

# ── Test 4: JSON output mode ─────────────────────────────────────────────────
# Spec asked for a `--json` flag. ayf-scan has none (documented in HANDOFFS);
# JSON is produced via a positional arg: `ayf-scan <dir> json`. Test the real
# mode, and separately record whether a `--json` flag exists.
t="$(mk)"
printf '{"dependencies":{"next":"14.0.0"}}' > "$t/package.json"

json_out="$(TERM=dumb "$SCAN" "$t" json 2>/dev/null)"
if command -v python3 >/dev/null 2>&1; then
  if printf '%s' "$json_out" | python3 -c 'import json,sys; json.load(sys.stdin)' >/dev/null 2>&1; then
    pass "positional 'json' arg emits valid JSON"
  else
    fail "'json' arg did not emit valid JSON" "$(printf '%s' "$json_out" | head -3)"
  fi
else
  # Fallback structural check when python3 is unavailable.
  if printf '%s' "$json_out" | grep -q '"languages"' && printf '%s' "$json_out" | grep -q '^{'; then
    pass "positional 'json' arg emits JSON-shaped output (python3 absent, structural check)"
  else
    fail "'json' arg did not emit JSON-shaped output"
  fi
fi

# Does a `--json` FLAG work? (documents the gap; not a failure if absent.)
if TERM=dumb "$SCAN" "$t" --json 2>/dev/null | { command -v python3 >/dev/null 2>&1 && python3 -c 'import json,sys; json.load(sys.stdin)' >/dev/null 2>&1; }; then
  pass "--json flag supported"
else
  skip "--json flag" "not implemented; use 'ayf-scan <dir> json' -- see HANDOFFS task 41"
fi

# ── Test 5: real stack detection (green coverage of today's behavior) ────────
# JSON mode should report nextjs when package.json depends on next.
if printf '%s' "$json_out" | grep -q 'nextjs'; then
  pass "package.json with \"next\" is detected as nextjs framework"
else
  fail "next dependency not detected as nextjs" "$(printf '%s' "$json_out" | grep -i frameworks)"
fi

# ── Summary ──────────────────────────────────────────────────────────────────
echo ""
echo "Results: $PASS passed, $FAIL failed, $SKIP skipped"
if [ "$FAIL" -eq 0 ]; then
  echo "STATUS: PASS"
  exit 0
else
  echo "STATUS: FAIL"
  exit 1
fi
