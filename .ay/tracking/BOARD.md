# Pipeline Board

Sprint: **sprint-01-stabilize-and-self-host** -- ship v1.2.1 hotfix, then dogfood the framework to deliver v1.3 (Agent Autonomy).

Status values: BACKLOG, READY, IN PROGRESS, DONE, BLOCKED

## Critical-Path (v1.2.1 hotfix)

| #  | Title                                              | Agent          | Status   | Blocked By |
|----|----------------------------------------------------|----------------|----------|------------|
| 01 | Unify version source-of-truth (package.json wins)  | core-platform  | DONE (2026-07-12) | -          |
| 02 | Fix broken `bin/ayf` bash CLI (path + filename refs)| core-platform | DONE     | -          |
| 03 | Wire installed hooks into `.claude/settings.json`  | core-platform  | DONE (2026-07-12) | 01 |
| 04 | Reconcile README ("13 commands" -> 18) + screenshots| docs          | DONE (2026-07-12)    | -          |
| 05 | Add `bin/ayf-test` smoke harness                   | qa-tester      | DONE (2026-07-12) | -          |
| 06 | GitHub Actions: shellcheck + node test, smoke install (macOS+ubuntu) | ci-engineer | DONE (2026-07-12) | 05 |
| 07 | Ship `examples/` (3 walkthroughs: Next.js, monorepo, empty) | docs    | BACKLOG  | -          |

## v1.3 Agent Autonomy

| #  | Title                                              | Agent          | Status   | Blocked By |
|----|----------------------------------------------------|----------------|----------|------------|
| 10 | Skill pack: `browser-agent` (agent-browser refs)   | skill-author   | BACKLOG  | 06         |
| 11 | Skill pack: `dev3000-debugger`                     | skill-author   | BACKLOG  | 10         |
| 12 | Self-verify loop in `/go` (screenshot -> evaluate -> fix, max 3) | core-platform | BACKLOG | 10 |
| 13 | `ayf test` auto-detect (vitest/jest/pytest/cargo)  | core-platform  | BACKLOG  | -          |
| 14 | Sandbox spike: pick between just-bash / E2B / Vercel Sandbox | architect | BACKLOG | - |
| 15 | `ayf worktree` (create / list / merge / cleanup)   | core-platform  | BACKLOG  | -          |

## v1.4 API-First (env -> MCP/CLI auto-wiring)

| #  | Title                                              | Agent          | Status   | Blocked By |
|----|----------------------------------------------------|----------------|----------|------------|
| 20 | `ayf scan` reads .env, maps keys to known services | scanner        | DONE (2026-07-12)  | -          |
| 21 | `ayf api add <openapi-url>` -> CLI + MCP codegen   | scanner        | BACKLOG  | 20         |
| 22 | Auto-generate `.claude/settings.json` MCP block    | core-platform  | BACKLOG  | 20         |

## v1.5 Token Optimization

| #  | Title                                              | Agent          | Status   | Blocked By |
|----|----------------------------------------------------|----------------|----------|------------|
| 30 | `ayf lint` warns when CLAUDE.md > 200 lines        | core-platform  | DONE (2026-07-12) | -          |
| 31 | Context-pressure hook (>60% warn, suggest /compact)| context-pressure | DONE (2026-07-12) | -        |
| 32 | Auto-compact between /go phases (plan/build/review)| core-platform  | BACKLOG  | 31         |
| 33 | Slim default CLAUDE.md template (under 150 lines)  | docs           | DONE (2026-07-12)  | -          |

## Quality / Infra debt (cross-cutting)

| #  | Title                                              | Agent          | Status   | Blocked By |
|----|----------------------------------------------------|----------------|----------|------------|
| 40 | First test suite for `bin/install.js` (node --test)| qa-tester      | DONE (2026-07-12) | 05         |
| 41 | First test suite for `bin/ayf-scan` (bats)         | scanner        | DONE (2026-07-12) | 05         |
| 42 | Release script: bump VERSION + tag + npm publish   | core-platform  | DONE (2026-07-12)  | 01         |
| 43 | Add CHANGELOG.md (keep-a-changelog) at repo root   | docs           | DONE (2026-07-12) | -          |
| 44 | Telemetry opt-in (count installs by runtime)       | architect      | BACKLOG  | -          |
| 45 | Populate `examples/` with three reference repos    | docs           | BACKLOG  | 07         |

## v1.3 Agent Autonomy — NEW TASKS (2026-07-11)

| #  | Title                                              | Agent          | Status   | Blocked By | GitHub |
|----|----------------------------------------------------|----------------|----------|------------|--------|
| 50 | /self-test N — ayb walks tests.md, writes agent-findings.json | framework-builder | DONE (2026-07-12) | — | #3 |
| 51 | /review-pack N — HTML review pack with screenshots + guided questions | framework-builder | DONE (2026-07-12) | #50 | #4 |
| 52 | ayf-server — Python stdlib feedback server (HTML ↔ agent) | framework-builder | DONE (2026-07-12) | #51 | #5 |
| 53 | Wire review loop into /go + PushNotification | framework-builder | DONE (2026-07-12) | #50 #51 #52 | #6 |
| 54 | cmux SKILL.md — real parallel agent spawning | framework-builder | DONE (2026-07-12) | — | — |
| 55 | /spawn command — launch sub-agents in cmux workspaces | framework-builder | BACKLOG | #54 | — |
| 56 | /monitor command — fleet-scan loop for ay-framework agents | framework-builder | BACKLOG | #54 | — |

## v1.5 Agent Compliance + Trust

### Compliance — Critical

| #  | Title                                                                 | Agent          | Status   | Blocked By |
|----|-----------------------------------------------------------------------|----------------|----------|------------|
| 60 | Atomic lock acquisition + session-id ownership check in pre-commit hook | core-platform | DONE    | -          |
| 61 | Scope fence: pre-commit diff check against agent declared directories | core-platform  | DONE     | 60         |

### Compliance — High

| #  | Title                                                                 | Agent          | Status   | Blocked By |
|----|-----------------------------------------------------------------------|----------------|----------|------------|
| 62 | Post-build plan drift detector: auto-diff actual files vs files.md   | core-platform  | DONE     | -          |
| 63 | HANDOFF schema validation gate in /task-done and /go Phase 11        | core-platform  | DONE (2026-07-11) | -          |
| 64 | BOARD.jsonl event log as machine-readable source of truth for task status | core-platform | DONE (2026-07-12) | -       |
| 65 | Context-pressure auto-pause hook: snapshot state before window exhaustion | core-platform | DONE (2026-07-12) | 31         |
| 66 | BUILD fix-loop cap: escalate to human after 3 failed attempts per checkpoint | core-platform | DONE (2026-07-12) | -       |
| 67 | Bash tool-abuse lint: warn on file-op patterns in PostToolUse hook   | hooks-lint     | DONE (2026-07-12) | 60      |

### GStack Parity — High

| #  | Title                                                                 | Agent          | Status   | Blocked By |
|----|-----------------------------------------------------------------------|----------------|----------|------------|
| 68 | Add /ayf-brain command: SQLite FTS index over learnings + DECISIONS + HANDOFFS with optional gbrain MCP fallback | skill-author | DONE (2026-07-12) | - |
| 69 | Add proactive-suggest hook in CLAUDE.md router: detect session context signals and surface the right command | core-platform | DONE (2026-07-12) | - |
| 70 | Add /plan-review compound command: CEO-scope check -> design sanity -> engineering, chained output files, single human gate | skill-author | DONE (2026-07-12) | - |
| 71 | Upgrade /fix command: Iron Law header, investigation phases, directory freeze, proactive trigger on error patterns | new-commands | DONE (2026-07-12) | - |
| 72 | Design ayb as long-lived daemon with Bearer token, random port, /pair-agent compatible setup-key exchange | architect | BACKLOG  | 10         |

### UX — High

| #  | Title                                                                 | Agent          | Status   | Blocked By |
|----|-----------------------------------------------------------------------|----------------|----------|------------|
| 73 | Improve post-install next-steps output with file inventory and exact first-command guidance | install-ux | DONE (2026-07-12) | - |
| 74 | Wire hooks into settings.json during install so pre-commit and session-start actually run | core-platform | DONE | 03 |
| 75 | Auto-append ay-framework entries to target project .gitignore during install | install-ux | DONE (2026-07-12) | - |
| 76 | Make /go auto-trigger First Contact when BOARD is empty instead of stopping | core-platform | DONE (2026-07-12) | - |
| 77 | Build interactive `ayf add task` wizard that scaffolds task files and updates BOARD.md | core-platform | DONE (2026-07-12) | 02 |
| 78 | Fix First Contact trigger: pre-created state.json bypasses the auto-detection in CLAUDE.md | core-platform | DONE (2026-07-12) | - |

### Verify-Done Infrastructure

| #  | Title                                                                 | Agent          | Status   | Blocked By |
|----|-----------------------------------------------------------------------|----------------|----------|------------|
| 79 | /verify-done N command: auto-diff actual files vs task spec, score COMPLETE/PARTIAL/DRIFTED/INCOMPLETE | new-commands | DONE (2026-07-12) | 62 63 |

## DONE

| #  | Title                                              | Notes |
|----|----------------------------------------------------|-------|
| -  | v1.0.0 ship (initial framework)                    | commit 0b2bc23 |
| -  | v1.1.0 ship (scanner, sheal bundling, 5 commands, 6 runtimes) | commit 03eb0e2 |
| -  | v1.2.0 ship (opensrc integration, human-first rules) | commit bbd9924 |
| -  | v1.3.0 ship (ayb browser daemon, /continue rename, browse skill) | commit 9850475, npm ay-framework@1.3.0 |
| 08 | Fix path inconsistency docs/ vs .ay/tracking/ | PR #11 open |
| 09 | Fix pre-commit hook lock path | PR #12 open |
| 10 | Stale lock detection in session-start | PR #13 open |
| -  | README update for v1.3.0 | PR #14 open |

## Agent Autonomy — Sustained Work Loops
| #  | Title                                              | Agent          | Status   | Blocked By |
| 57 | /goal command — persistent objective + auto /loop | framework-builder | DONE (2026-07-12)  | -          |
| 58 | Agent awareness: /goal + /loop in CLAUDE.md template | docs        | DONE (2026-07-12)    | 57         |

## v1.8 Autonomous Operator — Never-Stop Fleet Management

| #  | Title                                                                 | Agent          | Status   | Blocked By |
|----|-----------------------------------------------------------------------|----------------|----------|------------|
| 80 | operator-guardrails.sh hook: block git push/merge/publish/add-A at hook layer | core-platform | DONE (2026-07-12) | - |
| 81 | fleet.json: machine-readable agent state (IDLE/PLANNING/BUILDING/STALLED/DONE) | core-platform | DONE (2026-07-12) | - |
| 82 | permission-rules.json: static operator decision cache (auto-approve reads, deny outbound) | core-platform | DONE (2026-07-12) | - |
| 83 | Heartbeat protocol: workers touch lock file every phase boundary | core-platform | DONE (2026-07-12) | 81 |
| 84 | /operator command: never-stop tick loop reading fleet.json + manifest | framework-builder | DONE (2026-07-12) | 81 82 83 |
| 85 | fleet/manifest.yaml: per-surface dispatch config (permissions + on_state handlers) | framework-builder | DONE (2026-07-12) | 81 |
| 86 | operator-log.jsonl: append-only action log, jq-queryable by human | core-platform | DONE (2026-07-12) | 84 |
| 87 | /spawn upgrade: write manifest entry before dispatching task to surface | framework-builder | DONE (2026-07-12) | 85 |
| 88 | Ghost-op scan in /go Phase 4 VERIFY: reject plans containing git push/merge | core-platform | DONE (2026-07-12) | - |
| 89 | operator-watchdog.sh: launchd script that alerts when operator itself goes silent | core-platform | DONE (2026-07-12) | 84 |
