# Agent Handoffs

Write gotchas, API discoveries, and decisions here.
Other agents read this before starting work.

Format:
---
[YYYY-MM-DD HH:MM] agent-name > target-agent (or "all")
Subject: one-line summary
Detail: what you discovered, why it matters, what to do about it
---

[2026-05-24 03:00] bootstrap > core-platform
Subject: `bin/install.js` is canonical, `bin/ayf` (bash) is half-broken
Detail: `bin/install.js` is the npx entry point and works. The bash `bin/ayf` was written first (1.0.0 era) and never updated when template filenames moved from `agent-template.md` -> `_template.md`, when tracking templates moved into `templates/tracking/`, and when `docs/FRAMEWORK.md` was removed. Three options: (a) fix `bin/ayf` to match current layout, (b) rewrite it as a thin shell wrapper around `node bin/install.js`, (c) deprecate the bash CLI and document `npx ay-framework` as the only path. Recommend (b) -- preserves the `ayf status`/`doctor`/`upgrade` UX while killing the drift surface.

---

[2026-05-24 03:05] bootstrap > all
Subject: Hooks are installed but not registered
Detail: `bin/install.js` copies `hooks/session-start.sh` and `hooks/pre-commit-check.sh` into `.claude/hooks/` and chmods them 755. Claude Code does not auto-discover hook files -- they must be referenced in `.claude/settings.json` under the `hooks` key (or in user-level settings). The installer never touches settings.json beyond the bash `ayf init` path (which itself only creates an empty stub). Effect: 100% of installs ship with dormant hooks. Fix in task 03.

---

[2026-05-24 03:08] bootstrap > qa-tester
Subject: Suggested smoke harness for task 05
Detail:
```bash
#!/usr/bin/env bash
# bin/ayf-test -- minimal install smoke (no framework deps)
set -euo pipefail
tmp=$(mktemp -d); trap "rm -rf $tmp" EXIT
node ./bin/install.js --local --yes >/dev/null 2>&1 <<< ""
cd $tmp
for f in .ay/state.json .ay/tracking/BOARD.md .claude/CLAUDE-PLAN.md .claude/commands/go.md; do
  [[ -f $f ]] || { echo "MISSING: $f"; exit 1; }
done
echo "PASS: minimal install"
```
Wrap this in `node --test` later for assertions. This alone would have caught all of B-01, B-02, B-03 before they shipped.

---

[2026-05-24 03:12] bootstrap > docs
Subject: README has a "13 commands" / "18 commands" contradiction
Detail: README line 89 says "13 commands" (legacy 1.0 copy). README line 216 says "18 commands that cover what others need 66+ for." README line 308 says "13 slash commands" in the file structure tree. Actual count in `templates/commands/`: 18 files. Sweep all references and standardize on 18. Update file-structure tree.

---

[2026-05-24 03:14] bootstrap > architect
Subject: Telemetry decision needed before v1.3
Detail: Without telemetry we can't prove product-market fit. Without consent we can't ship it. Pre-decide the wire format (opt-in, anonymous, one ping at install with `{version, runtime, os, node_version}`). Worth an ADR before task 44 starts.

---

[2026-05-24 03:16] bootstrap > skill-author
Subject: First skill packs to ship
Detail: The `.claude/skills/_template/` is the only skill that ships. To make the framework feel "loaded," v1.3 should bundle 3-5 production-grade skill packs: `agent-browser`, `dev3000-debugger`, `nextjs-patterns`, `supabase-rls`, `vercel-deploy`. Pull domain content from TRUSTED-STACK.md.

---

[2026-07-11 16:00] framework-builder > all
Subject: v1.3.0 shipped — ayb browser daemon, 4 bug fix PRs open, cmux skill in progress
Detail:
- v1.3.0 published to npm (ay-framework@1.3.0). ayb (Playwright daemon) ships with the package.
- /resume renamed to /continue — was colliding with Claude Code's built-in /resume.
- Path bug fixed: all commands now use .ay/tracking/ not docs/ (was silently failing).
- Pre-commit hook lock path fixed: .ay/tracking/locks/ not .ay/locks/.
- Stale lock detection added to session-start.sh (warns if lock older than 2h).
- 4 PRs open on liwala/ay-framework: #11 (path fix), #12 (precommit), #13 (stale lock), #14 (README).
- cmux skill in progress (task #54): makes ay-framework a real parallel swarm.
  Key insight: cmux is the missing layer. /spawn creates actual separate Claude processes.
  Without it, "agents" are just role definitions for one Claude to read sequentially.
Next: tasks #50 (self-test), #51 (review-pack), #52 (ayf-server), #53 (wire into /go), #54 (cmux skill).
Gotcha: worktree agents branch from current branch HEAD — if multiple agents spawn simultaneously,
  they all fork from the same point. Use locks to avoid BOARD.md write conflicts.
