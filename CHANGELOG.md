# Changelog

All notable changes to ay-framework are documented here.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)
Versioning: [Semantic Versioning](https://semver.org/spec/v2.0.0.html)

## [Unreleased]

### Added
- /self-test N command -- agent walks tests.md via ayb browser automation
- /review-pack N command -- HTML review pack with guided questions + inline screenshots
- ayf-server -- Python stdlib local feedback server
- Human-agent review loop wired into /go
- bin/ayf-test -- smoke harness for install verification
- bin/release.sh -- automated version bump + npm publish

## [1.3.0] - 2026-07-11

### Added
- AY Browse (ayb): persistent Playwright browser daemon with stealth mode
  - Commands: navigate, screenshot, click, fill, type, snapshot, links, forms, scroll, wait
  - Multi-tab support
  - Handoff/resume: headless to headed mode for CAPTCHAs
  - Domain skills: per-hostname notes, quarantine until 3 uses
  - CDP escape hatch with deny-default allowlist
- templates/skills/browse/SKILL.md -- full ayb reference
- templates/skills/cmux/SKILL.md -- real parallel agent spawning
- /spawn command -- launch sub-agents in isolated cmux workspaces
- /continue command (renamed from /resume)

### Fixed
- All command files: standardised tracking paths from docs/ to .ay/tracking/
- pre-commit hook: corrected lock path to .ay/tracking/locks/
- session-start hook: stale lock detection (warns if lock older than 2h)

### Changed
- /resume renamed to /continue (avoids Claude Code built-in collision)

## [1.2.0] - 2026-05-24

### Added
- opensrc integration
- Human-first behavioral rules (ETHOS.md)

## [1.1.0] - 2026-05-09

### Added
- Project scanner -- first-contact protocol
- sheal bundling
- 5 compound commands
- 6 runtime support: claude, cursor, windsurf, codex, trae, kiro

## [1.0.0] - 2026-05-09

### Added
- Initial framework release
- 18 slash commands
- 6 cognitive modes
- Agent scope system
- File-based coordination layer
- ETHOS.md builder philosophy

[Unreleased]: https://github.com/walidboulanouar/ay-framework/compare/v1.3.0...HEAD
[1.3.0]: https://github.com/walidboulanouar/ay-framework/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/walidboulanouar/ay-framework/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/walidboulanouar/ay-framework/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/walidboulanouar/ay-framework/releases/tag/v1.0.0
