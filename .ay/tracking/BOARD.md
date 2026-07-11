# Pipeline Board

Sprint: **sprint-01-stabilize-and-self-host** -- ship v1.2.1 hotfix, then dogfood the framework to deliver v1.3 (Agent Autonomy).

Status values: BACKLOG, READY, IN PROGRESS, DONE, BLOCKED

## Critical-Path (v1.2.1 hotfix)

| #  | Title                                              | Agent          | Status   | Blocked By |
|----|----------------------------------------------------|----------------|----------|------------|
| 01 | Unify version source-of-truth (package.json wins)  | core-platform  | READY    | -          |
| 02 | Fix broken `bin/ayf` bash CLI (path + filename refs)| core-platform | READY    | -          |
| 03 | Wire installed hooks into `.claude/settings.json`  | core-platform  | READY    | 01         |
| 04 | Reconcile README ("13 commands" -> 18) + screenshots| docs          | READY    | -          |
| 05 | Add `bin/ayf-test` smoke harness                   | qa-tester      | READY    | -          |
| 06 | GitHub Actions: shellcheck + node test, smoke install (macOS+ubuntu) | ci-engineer | READY | 05 |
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
| 20 | `ayf scan` reads .env, maps keys to known services | scanner        | BACKLOG  | -          |
| 21 | `ayf api add <openapi-url>` -> CLI + MCP codegen   | scanner        | BACKLOG  | 20         |
| 22 | Auto-generate `.claude/settings.json` MCP block    | core-platform  | BACKLOG  | 20         |

## v1.5 Token Optimization

| #  | Title                                              | Agent          | Status   | Blocked By |
|----|----------------------------------------------------|----------------|----------|------------|
| 30 | `ayf lint` warns when CLAUDE.md > 200 lines        | core-platform  | BACKLOG  | -          |
| 31 | Context-pressure hook (>60% warn, suggest /compact)| core-platform  | BACKLOG  | -          |
| 32 | Auto-compact between /go phases (plan/build/review)| core-platform  | BACKLOG  | 31         |
| 33 | Slim default CLAUDE.md template (under 150 lines)  | docs           | BACKLOG  | -          |

## Quality / Infra debt (cross-cutting)

| #  | Title                                              | Agent          | Status   | Blocked By |
|----|----------------------------------------------------|----------------|----------|------------|
| 40 | First test suite for `bin/install.js` (node --test)| qa-tester      | BACKLOG  | 05         |
| 41 | First test suite for `bin/ayf-scan` (bats)         | qa-tester      | BACKLOG  | 05         |
| 42 | Release script: bump VERSION + tag + npm publish   | core-platform  | BACKLOG  | 01         |
| 43 | Add CHANGELOG.md (keep-a-changelog) at repo root   | docs           | BACKLOG  | -          |
| 44 | Telemetry opt-in (count installs by runtime)       | architect      | BACKLOG  | -          |
| 45 | Populate `examples/` with three reference repos    | docs           | BACKLOG  | 07         |

## v1.3 Agent Autonomy — NEW TASKS (2026-07-11)

| #  | Title                                              | Agent          | Status   | Blocked By | GitHub |
|----|----------------------------------------------------|----------------|----------|------------|--------|
| 50 | /self-test N — ayb walks tests.md, writes agent-findings.json | framework-builder | READY | — | #3 |
| 51 | /review-pack N — HTML review pack with screenshots + guided questions | framework-builder | READY | #50 | #4 |
| 52 | ayf-server — Python stdlib feedback server (HTML ↔ agent) | framework-builder | READY | #51 | #5 |
| 53 | Wire review loop into /go + PushNotification | framework-builder | READY | #50 #51 #52 | #6 |
| 54 | cmux SKILL.md — real parallel agent spawning | framework-builder | IN PROGRESS | — | — |
| 55 | /spawn command — launch sub-agents in cmux workspaces | framework-builder | BACKLOG | #54 | — |
| 56 | /monitor command — fleet-scan loop for ay-framework agents | framework-builder | BACKLOG | #54 | — |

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
