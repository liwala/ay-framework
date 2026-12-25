<p align="center">
  <img src="banner.png" alt="AY Framework - Agent Swarm for Claude Code" width="100%"/>
</p>

<p align="center">
  <strong>Multi-agent swarm framework for Claude Code.</strong><br/>
  Plan, build, review, test, ship -- with human-in-the-loop gates.
</p>

<p align="center">
  <a href="https://github.com/walidboulanouar/ay-framework/stargazers"><img src="https://img.shields.io/github/stars/walidboulanouar/ay-framework?style=flat-square&color=7c3aed" alt="Stars"/></a>
  <a href="https://github.com/walidboulanouar/ay-framework/network/members"><img src="https://img.shields.io/github/forks/walidboulanouar/ay-framework?style=flat-square&color=7c3aed" alt="Forks"/></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/walidboulanouar/ay-framework?style=flat-square&color=white" alt="MIT License"/></a>
  <a href="https://github.com/walidboulanouar/ay-framework/releases"><img src="https://img.shields.io/github/v/release/walidboulanouar/ay-framework?style=flat-square&color=06b6d4" alt="Release"/></a>
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Linux%20%7C%20Windows-white?style=flat-square" alt="Cross-platform"/>
</p>

<p align="center">
  <a href="#install"><img src="https://img.shields.io/badge/npx-ay--framework-7c3aed?style=for-the-badge&logo=npm&logoColor=white" alt="Install"/></a>
  <a href="#the-go-cycle"><img src="https://img.shields.io/badge//%2Fgo-autonomous_cycle-06b6d4?style=for-the-badge" alt="/go"/></a>
  <a href="#modes"><img src="https://img.shields.io/badge/6_modes-27_commands-7c3aed?style=for-the-badge" alt="Modes"/></a>
  <a href="#install"><img src="https://img.shields.io/badge/6_runtimes-Claude%20%7C%20Cursor%20%7C%20Windsurf%20%7C%20Codex%20%7C%20Trae%20%7C%20Kiro-06b6d4?style=for-the-badge" alt="Runtimes"/></a>
</p>

<br/>

## What is this?

AY Framework gives Claude Code a **structured brain** for building software. Instead of ad-hoc prompting, your AI agent follows a disciplined cycle: plan the work, build it, review it, test it, ship it. You approve **the plan** and review **the code**.

```
  You say: "Build a user authentication system"

  Claude:  1. Analyzes your codebase
           2. Proposes agents (api-builder, db-architect, web-builder)
           3. Creates 8 dependency-ordered tasks
           4. Asks you to approve the plan        <-- Gate 1
           5. Builds task by task, commits atomically
           6. Self-reviews for security + quality
           7. Shows you the code                  <-- Gate 2
           8. Tests, learns, moves to next task
```

Built by [AY Automate](https://ayautomate.com). Inspired by [gstack](https://github.com/garrytan/gstack).

<br/>

## Install

One command:

```bash
npx ay-framework
```

Interactive prompt asks which runtime and where to install:

```
  Which runtime?

  1) Claude Code   (~/.claude)
  2) Cursor         (~/.cursor)
  3) Windsurf       (~/.windsurf)
  4) Codex          (~/.codex)
  5) Trae           (~/.trae)
  6) Kiro           (~/.kiro)
```

Or skip prompts:

```bash
npx ay-framework --global --yes                  # Claude Code, global, no prompts
npx ay-framework --local --runtime=cursor        # Cursor, this project only
```

The installer never installs global packages on its own. It offers two optional tools
([see below](#requirements)) and defaults to no; use `--with-extras` or `--no-extras` to
answer in advance.

Or clone and run setup:

```bash
git clone https://github.com/walidboulanouar/ay-framework.git ~/.claude/skills/ay-framework
cd ~/.claude/skills/ay-framework && ./setup
```

**What happens:**

1. Interactive prompt: **global** (`~/.claude`) or **local** (`./.claude`)
2. If `CLAUDE.md` exists: **injects** AY Framework section (never overwrites your config)
3. Installs 6 modes, 27 commands, tracking layer, templates, hooks
4. Creates `.ay/` directory for framework operational state

## First run

Open Claude Code in your project and type:

```
/go
```

In a new project `/go` first looks at your code (or asks three questions if the repo is
empty) and proposes agents and tasks. After that, each `/go` takes the next ready task
from plan to tested code.

### Two ways to run it

| | Minimal | Full fleet |
|:--|:--------|:-----------|
| **What you get** | `/go` on one project, one agent at a time | Parallel agents with `/spawn`, supervised by `/operator` |
| **You do** | Approve the plan, review the code, answer permission prompts and `[human-verify]` / `[decision]` steps | The same, plus prompts the operator may not approve |
| **Needs** | Claude Code and Git | Also **cmux** and `jq`; Playwright for `/self-test` and `/review-pack` |

Start with Minimal. Nothing in Full fleet is needed to use `/go`.

<br/>

## How It Works

### The 7-Layer Architecture

```
                    CLAUDE.md
                   (the router)
                       |
          reads project state, picks mode + agent + task
                       |
         +-------------+-------------+
         |             |             |
      MODE          AGENT          TASK
   (how to         (what to       (what to
    think)          touch)         build)
         |             |             |
         +-------------+-------------+
                       |
                    SKILLS
              (domain knowledge)
                       |
                   TRACKING
            (BOARD, HANDOFFS, locks)
                       |
                     .ay/
              (state + learnings)
```

### The /go Cycle

The main command, with **two human gates**.

```
  OBSERVE ---- check for paused session, read BOARD, check locks
     |
  LOCK ------- create lock file, commit (prevents conflicts)
     |
  PLAN ------- research task, create plan folder, verify 8 dimensions
     |
  [HUMAN APPROVES PLAN]                              << Gate 1
     |
  BUILD ------ follow sequence with typed checkpoints
     |            [auto] = agent verifies itself
     |            [human-verify] = shows result to you
     |            [decision] = you pick the approach
     |
  SELF-REVIEW - fix mechanical issues, ask about hard ones
     |
  [HUMAN REVIEWS CODE]                               << Gate 2
     |
  TEST ------- verify against plan + run suite
     |
  LEARN ------ capture deviations, gotchas, skill updates
     |
  UNLOCK ----- update tracking, delete lock, commit
```

Between the gates the agent works on its own, stopping only for permission prompts, steps
that need you, or a fix that fails three times.

<br/>

### Modes

Six cognitive stances. Each mode changes **how** the agent thinks. No mixing.

| Mode | File | Cognitive Stance |
|:-----|:-----|:----------------|
| **PLAN** | `CLAUDE-PLAN.md` | Expansive thinking. Map dependencies. Find risks. No code. |
| **BUILD** | `CLAUDE-BUILD.md` | Focused execution. Follow task file. One sub-task at a time. |
| **REVIEW** | `CLAUDE-REVIEW.md` | Paranoid. Find bugs and security holes. Fix-first. |
| **QA** | `CLAUDE-QA.md` | Systematic. Diff-aware tests. Health score computation. |
| **SHIP** | `CLAUDE-SHIP.md` | Checklist execution. Deploy, verify, rollback plan. |
| **RETRO** | `CLAUDE-RETRO.md` | Data-driven. Metrics from git. Patterns. Improvements. |

### Agents

Each agent owns **specific directories** and never writes outside its scope. This prevents conflicts when multiple agents work in parallel.

```
.claude/agents/
  frontend-builder.md   -- owns apps/web/
  api-builder.md        -- owns packages/api/
  db-architect.md       -- owns packages/db/
  qa-tester.md          -- owns test files only
```

Agents are generated automatically during **First Contact** based on your project structure. Or add them manually:

```bash
ayf add agent api-builder packages/api/
ayf add agent web-builder apps/web/
```

### Commands

| Command | What it does |
|:--------|:-------------|
| **`/go`** | **Full build cycle** -- the main one |
| `/goal <objective>` | Sustained all-day work: decompose one objective into tasks, work them back-to-back |
| `/plan N` | Plan task N with full research |
| `/plan-review N` | Compound plan review: CEO-scope > design sanity > engineering, one human gate |
| `/task-start N` | Start building task N |
| `/task-done N` | Mark task N complete |
| `/task-status` | Show all tasks with progress |
| `/pipeline-view` | ASCII kanban board |
| `/pause` | Save state for session handoff |
| `/continue` | Continue from paused session |
| `/review` | Code review (fix-first) |
| `/review-pack N` | Generate an HTML review pack with screenshots + guided questions |
| `/self-test N` | Walk `tests.md` via browser automation, write findings |
| `/qa` | Run tests (diff-aware) |
| `/ship` | Deploy with checklist |
| `/learn` | Capture a learning |
| `/verify-plan N` | 8-dimension plan quality check |
| `/verify-done N` | Diff actual files vs task spec, score completeness |
| `/fix` | Investigate + fix a bug (root cause > fix > verify > prevent) |
| `/scaffold` | Generate boilerplate matching your project's patterns |
| `/audit` | Security + performance + quality audit with severity report |
| `/explain` | Explain code, architecture, or generate documentation |
| `/refactor` | Safe refactoring with tests passing before and after |
| `/spawn` | Launch a parallel agent in its own workspace (requires cmux) |
| `/operator` | Supervise running agents: approve read-only prompts, nudge stalled ones (requires cmux) |
| `/ayf-brain` | Search learnings + DECISIONS + HANDOFFS (SQLite FTS) |
| `/ayf-lint` | Warn when `CLAUDE.md` exceeds its size budget |
| `/context-router` | Detect session signals and surface the right command |

Each command is a compound workflow, not a single action.

### Tracking

All coordination is **file-based**. No external tools. Git is the sync layer.

```
.ay/
  tracking/
    BOARD.md           Pipeline kanban (BACKLOG > READY > IN PROGRESS > DONE)
    locks/             File-based mutex (task-01.lock = task is taken)
    HANDOFFS.md        Agent-to-agent async messages
    AGENTS-LOG.md      Who did what, when
    CHANGELOG.md       What shipped
    DECISIONS.md       Architecture Decision Records
    BLOCKERS.md        What is stuck
    METRICS.md         Sprint velocity
  plans/               Per-task plan folders
  retros/              Sprint retrospectives
  tasks/               Dependency-ordered task files
```

<br/>

## First Contact

When you first open Claude Code after installing, the framework detects whether your repo has code or is empty.

**Existing repo:** Claude silently analyzes your stack, structure, and git history, then proposes agents and tasks tailored to your project.

**Empty repo:** Claude asks three questions (what are you building, what tech stack, solo or team) and generates a full scaffold.

Either way, nothing is created until you approve.

<br/>

## Team Mode

For shared repos where everyone should use the framework:

```bash
# Recommended (gentle suggestion in CLAUDE.md)
./setup --team optional

# Required (blocks Claude Code if framework not installed)
./setup --team required
```

Required mode creates a `PreToolUse` hook that checks for the framework on every session. If a teammate doesn't have it installed, Claude stops and tells them how to install.

<br/>

## CLI

The `ayf` CLI manages the framework after install:

```bash
ayf init [flags]               # Install into a project (--local --global --yes --runtime=<rt>)
ayf scan                       # Scan project: stack, tools, config, suggestions
ayf status                     # Components, pipeline, agents
ayf doctor                     # Health check -- find missing files
ayf add agent <name> <scope>   # Add a new agent definition
ayf add skill <name>           # Add a new skill pack
ayf add task <N> <title>       # Add a new task file
ayf upgrade                    # Update modes + commands to latest
ayf release <bump>             # Cut a release: bump, changelog, smoke, tag, publish
ayf version                    # Show version
```

<br/>

## File Structure

After install, your project has:

```
your-project/
  CLAUDE.md                    # Router (the brain)
  Human/                       # Offline HTML documentation
    index.html                 #   Getting started + theme toggle
    onboarding.html            #   Session manager tiers + first-contact checklist
    setup-mcps.html            #   MCP server configuration
    autonomous-mode.html       #   /go cycle deep-dive
    janitor-agent.html         #   Background cleanup agent
  .ay/                         # Framework operational state
    state.json                 #   Project metadata
    tracking/                  #   BOARD, HANDOFFS, locks
    plans/                     #   Per-task plan folders
    retros/                    #   Sprint retrospectives
    tasks/                     #   Task files
    sessions/                  #   Pause/resume snapshots
    learnings.jsonl            #   Cross-session learnings
    ETHOS.md                   #   Builder philosophy
  .claude/                     # Claude Code integration
    CLAUDE-PLAN.md             #   6 cognitive modes
    CLAUDE-BUILD.md
    CLAUDE-REVIEW.md
    CLAUDE-QA.md
    CLAUDE-SHIP.md
    CLAUDE-RETRO.md
    agents/                    #   Agent definitions
    commands/                  #   27 slash commands
    skills/                    #   Domain knowledge packs
    hooks/                     #   Optimization hooks
```

<br/>

## Human Guides

After running `npx ay-framework`, a `Human/` directory is installed in your project with offline HTML documentation. Open it in any browser — no internet required.

```bash
open Human/index.html     # macOS
xdg-open Human/index.html # Linux
```

The guides cover:

| Guide | What it covers |
|:------|:---------------|
| **Onboarding** | Getting started, session manager tiers (cmux / Codex app / tmux / iTerm2) |
| **MCP Setup** | Connecting MCP servers, tool permissions |
| **Autonomous Mode** | How `/go` works, the two human gates, when to intervene |
| **Janitor Agent** | Background cleanup tasks, lock recovery, drift detection |

The index page includes a **light/dark theme toggle** and a "why you matter" section on the philosophy behind human-in-the-loop design.

All docs are self-contained HTML — no build step, no dependencies, no network calls.

<br/>

## Requirements

- **Claude Code** (any version)
- **Git** (for tracking coordination)
- **Node.js 18+** (only for the `npx` install path -- bash `./setup` works without it)

Optional dependencies:

| Tool | Used for | Install |
|:-----|:---------|:--------|
| Playwright | `/self-test` and `/review-pack` | `npm install -g playwright && playwright install chromium` |
| sheal | Session retrospectives and learning capture | `npm install -g sheal` |
| opensrc | Reading the source code of any package | `npm install -g opensrc` |

Works on **macOS**, **Linux**, and **Windows** (Git Bash / WSL).

<br/>

## Contributing

1. Fork the repo
2. Create a feature branch
3. Make your changes
4. Submit a PR

We welcome contributions to modes, commands, templates, and documentation.

## License

[MIT](LICENSE) -- AY Automate
