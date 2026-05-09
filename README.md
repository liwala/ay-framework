<p align="center">
  <img src="banner.png" alt="AY Framework - Agent Swarm for Claude Code" width="100%"/>
</p>

<p align="center">
  <strong>Multi-agent swarm framework for Claude Code.</strong><br/>
  Plan, build, review, test, ship -- with human-in-the-loop gates.
</p>

<p align="center">
  <a href="#install"><img src="https://img.shields.io/badge/install-npx_ay--framework-06b6d4?style=flat-square" alt="Install"/></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-white?style=flat-square" alt="MIT License"/></a>
  <a href="#commands"><img src="https://img.shields.io/badge/commands-13-06b6d4?style=flat-square" alt="13 Commands"/></a>
  <a href="#modes"><img src="https://img.shields.io/badge/modes-6-06b6d4?style=flat-square" alt="6 Modes"/></a>
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Linux%20%7C%20Windows-white?style=flat-square" alt="Cross-platform"/>
</p>

<br/>

## What is this?

AY Framework gives Claude Code a **structured brain** for building software. Instead of ad-hoc prompting, your AI agent follows a disciplined cycle: plan the work, build it, review it, test it, ship it -- with you approving only two things: **the plan** and **the code**.

Everything else is autonomous.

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

Or clone and run setup:

```bash
git clone https://github.com/AYAutomate/ay-framework.git ~/.claude/skills/ay-framework
cd ~/.claude/skills/ay-framework && ./setup
```

**What happens:**

1. Interactive prompt: **global** (`~/.claude`) or **local** (`./.claude`)
2. If `CLAUDE.md` exists: **injects** AY Framework section (never overwrites your config)
3. Installs 6 modes, 13 commands, tracking layer, templates, hooks
4. Creates `.ay/` directory for framework operational state

**After install**, open Claude Code and say:

> "I want to build [describe your project]"

Claude analyzes your codebase (or asks questions if empty), generates agents and tasks, and the `/go` cycle begins.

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

The main command. Fully autonomous except for **two human gates**.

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

**Human does two things: approve the plan, review the code.** Everything else is autonomous.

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
| **`/go`** | **Full autonomous cycle** -- the main one |
| `/plan N` | Plan task N with full research |
| `/task-start N` | Start building task N |
| `/task-done N` | Mark task N complete |
| `/task-status` | Show all tasks with progress |
| `/pipeline-view` | ASCII kanban board |
| `/pause` | Save state for session handoff |
| `/resume` | Continue from paused session |
| `/review` | Code review (fix-first) |
| `/qa` | Run tests (diff-aware) |
| `/ship` | Deploy with checklist |
| `/learn` | Capture a learning |
| `/verify-plan N` | 8-dimension plan quality check |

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
ayf status                     # Components, pipeline, agents
ayf doctor                     # Health check -- find missing files
ayf add agent <name> <scope>   # Add a new agent definition
ayf add skill <name>           # Add a new skill pack
ayf add task <N> <title>       # Add a new task file
ayf upgrade                    # Update modes + commands to latest
```

<br/>

## File Structure

After install, your project has:

```
your-project/
  CLAUDE.md                    # Router (the brain)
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
    commands/                  #   13 slash commands
    skills/                    #   Domain knowledge packs
    hooks/                     #   Optimization hooks
```

<br/>

## vs. gstack

| | gstack | ay-framework |
|:---|:-------|:-------------|
| **Focus** | Code review + QA + shipping | Full project lifecycle (plan to deploy) |
| **Agent model** | Single agent, different skills | Multi-agent swarm with scoped ownership |
| **Coordination** | None (one agent at a time) | File-based locks, HANDOFFS, BOARD |
| **Task system** | None | Dependency-ordered task files |
| **Human gates** | None | Plan approval + code review |
| **First contact** | Lists available skills | Analyzes codebase, generates full setup |
| **Learning** | Learnings file | Diff-from-plan + retro + learnings |

Both are great. gstack excels at single-agent quality workflows. AY Framework adds multi-agent coordination, task management, and a structured build lifecycle.

<br/>

## Requirements

- **Claude Code** (any version)
- **Git** (for tracking coordination)
- **Node.js 18+** (only for the `npx` install path -- bash `./setup` works without it)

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
