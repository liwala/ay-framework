# Changelog

All notable changes to **ay-framework** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- v1.5 "Agent Compliance & Trust" sprint (landing on task branches): `/verify-done N`
  completion scoring, `/ayf-brain` search across learnings/DECISIONS/HANDOFFS,
  `/context-router` proactive command suggestions, `/plan-review` multi-specialist gate.

## [1.8.0-alpha] - 2026-07-12

### Added — Operator & Fleet Governance (v1.8)
- `hooks/operator-guardrails.sh` — guardrail hook enforcing operator policy before agent actions (#80)
- `fleet.json` — fleet registry tracking active agents and their sessions (#81)
- `permission-rules.json` — declarative permission rules for operator-gated actions (#82)
- Heartbeat protocol — agents emit periodic liveness signals for fleet health monitoring (#83)
- `/operator` command — operator console for fleet oversight and control (#84)
- Fleet `manifest.yaml` — declarative fleet composition manifest (#85)
- `operator-log.jsonl` — append-only audit log of operator actions (#86)
- Spawn manifest recording — `/spawn` now records launched agents into the fleet manifest (#87)
- Ghost-op scan in `/go` — detects orphaned/untracked operations at cycle start (#88)

## [1.5.0] - 2026-07-12

### Added
- **Offline `Human/` guides** installed into every project — `index.html`,
  `onboarding.html` (session-manager tiers, first-contact checklist), and
  `agent-registry.html`. Light/dark theme toggle; works in any browser, no internet.
- **Plan drift detector** `bin/ayf-drift-check` — diffs a task's declared files
  against filesystem/git reality (`MATCHED`/`MISSING`/`EXTRA`, `--json`, `--base`).
- **HANDOFF schema gate** `bin/ayf-validate-handoff.sh` — enforces required
  fields before an entry reaches `HANDOFFS.md`; wired into `/task-done` and `/go`.
- **Atomic task locks** — mkdir-based acquisition + session-id ownership check in
  the pre-commit hook, plus a warn-only scope fence (staged files vs declared scope).
- **Test suites & CI** — `bin/ayf-test` install smoke harness, `test/ayf-scan.test.sh`,
  and GitHub Actions (shellcheck + smoke + version check on ubuntu & macOS) with a
  tag-driven npm-publish workflow.
- **Installer UX** — post-install output now shows the exact first file to open,
  the first command (`/go`), and a file inventory; auto-adds `.ay/locks/` and
  `.ay/sessions/` to `.gitignore`.

### Changed
- `/fix` command upgraded with an Iron Law (no deleting passing tests, widening
  handlers, or touching unrelated code), an investigation-phase freeze, and
  proactive error-signal triggers.
- README file-structure diagram now lists `Human/` as a top-level install artifact.

### Fixed
- pre-commit hook: removed an invalid redirection inside the lock-scan `for` loop
  that broke `bash -n` (the hook failed to parse).

## [1.4.0] - 2026-07-11

### Added
- `/self-test N` — agent walks `tests.md` via the `ayb` browser daemon and writes findings.
- `/review-pack N` — generates an HTML review pack with inline screenshots and guided questions.
- `ayf-server` — Python-stdlib local feedback server bridging the review HTML and the agent.
- Human ↔ agent review loop wired into `/go`.
- `bin/release.sh` — version bump + git tag + npm publish (with `--dry-run`).

### Changed
- Version source of truth unified: `package.json` is canonical; `VERSION` is kept in lockstep.

### Fixed
- `bin/ayf-test`: arithmetic increment under `set -e` (`PASS++` → `PASS+=1`).
- `release.sh`: dry-run now exits before any file writes; adds npm `whoami` pre-flight.

## [1.3.0] - 2026-07-11

### Added
- **AY Browse (`ayb`)** — persistent Playwright browser daemon with stealth mode:
  navigate, screenshot, click, fill, type, snapshot, links, forms, scroll, wait;
  multi-tab; headless↔headed handoff for CAPTCHAs; per-hostname domain skills;
  CDP escape hatch behind a deny-default allowlist.
- `templates/skills/browse/SKILL.md` and `templates/skills/cmux/SKILL.md`.
- `/spawn` — launch sub-agents in isolated cmux workspaces.

### Changed
- `/resume` renamed to `/continue` to avoid colliding with Claude Code's built-in.

### Fixed
- All command files use `.ay/tracking/` (was `docs/`, which silently failed).
- pre-commit hook: corrected lock path to `.ay/tracking/locks/`.
- session-start hook: stale-lock detection (warns if a lock is older than 2h).

## [1.2.1] - 2026-05-24

### Fixed
- Stabilization hotfix over 1.2.0: consolidated the version source of truth and
  packaging so installs report a consistent version. (The 1.2.0 version bump was
  never published; 1.2.1 is the shippable hotfix.)

## [1.2.0] - 2026-05-24

### Added
- opensrc integration (auto-installed during setup).
- Human-first behavioral rules baked into `ETHOS.md` and the cognitive modes.

## [1.1.0] - 2026-05-09

### Added
- Project scanner (`bin/ayf-scan`) — first-contact protocol.
- sheal bundling at install time.
- 5 compound commands: `/fix`, `/scaffold`, `/audit`, `/explain`, `/refactor`.
- 6 runtimes supported: Claude, Cursor, Windsurf, Codex, Trae, Kiro.

## [1.0.0] - 2026-05-09

### Added
- Initial framework release.
- 18 slash commands and 6 cognitive modes (PLAN, BUILD, REVIEW, QA, SHIP, RETRO).
- Scoped-agent system and file-based coordination layer (BOARD, HANDOFFS, locks,
  AGENTS-LOG, CHANGELOG, DECISIONS, BLOCKERS, METRICS).
- Inject-only `CLAUDE.md` install (never overwrites) and `ETHOS.md` builder philosophy.

[Unreleased]: https://github.com/walidboulanouar/ay-framework/compare/v1.5.0...HEAD
[1.5.0]: https://github.com/walidboulanouar/ay-framework/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/walidboulanouar/ay-framework/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/walidboulanouar/ay-framework/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/walidboulanouar/ay-framework/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/walidboulanouar/ay-framework/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/walidboulanouar/ay-framework/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/walidboulanouar/ay-framework/releases/tag/v1.0.0
