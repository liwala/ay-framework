# AY Framework

> Agent swarm for Claude Code. Plan, build, review, test, ship -- with human-in-the-loop gates.

## On Session Start

1. Read this file
2. Check if `.ay/state.json` exists:
   - If YES: load project context, read BOARD.md, check for paused sessions
   - If NO: this is first contact -- run the **First Contact Protocol** below
3. Read `.ay/tracking/HANDOFFS.md` (last 5 entries)
4. Check `.ay/tracking/locks/` for active locks
5. Determine: what mode am I in? what agent am I? what task?
6. Load the appropriate mode file from `.claude/`
7. Start working (or run /go to auto-pick)

## First Contact Protocol

When `.ay/state.json` does not exist, the framework has just been installed. Do this:

### If the repo already has code:

1. **Analyze the codebase silently:**
   - Read package.json, Cargo.toml, pyproject.toml, go.mod, or equivalent
   - Identify the language, framework, and tech stack
   - Map the directory structure (top 2 levels)
   - Read any existing CLAUDE.md, README.md, or docs
   - Check git log for recent activity and contributors

2. **Present your analysis to the human:**
   ```
   I've analyzed your project:

   Project: [name]
   Stack: [language + framework + key libraries]
   Structure: [monorepo / single package / multi-service]
   Size: [N files, N directories]
   Contributors: [N from git log]

   Based on this, I recommend these agents:
   - [agent-name]: owns [directory] -- handles [responsibility]
   - [agent-name]: owns [directory] -- handles [responsibility]
   - [agent-name]: owns [test files] -- handles testing

   Should I set this up? Or would you like to adjust?
   ```

3. **After human confirms:** Generate agent files, create initial tasks, initialize tracking.

### If the repo is empty or new:

1. **Ask the human what they want to build:**
   ```
   This is a fresh project. Tell me:

   1. What are you building? (SaaS, API, CLI, library, website, mobile app, etc.)
   2. What tech stack? (or should I recommend one?)
   3. Who else will work on this? (solo, small team, large team)
   ```

2. **Generate a project scaffold:**
   - Create recommended agents based on project type
   - Create initial task breakdown (5-15 tasks)
   - Set up the dependency graph
   - Initialize tracking layer

3. **Present the plan for approval before creating anything.**

### After First Contact (both paths):

Create `.ay/state.json`:
```json
{
  "project": "[name]",
  "stack": "[detected or chosen]",
  "initialized": "[ISO-8601]",
  "framework_version": "[from VERSION]",
  "agents": ["list of agent names"],
  "total_tasks": N
}
```

## Framework Structure

```
.ay/                          # Framework operational state
  state.json                  # Project metadata
  learnings.jsonl             # Cross-session learnings
  sessions/                   # Pause/resume snapshots
  ETHOS.md                    # Builder philosophy
  VERSION                     # Framework version
  tracking/                   # Coordination layer
    BOARD.md                  # Pipeline kanban (source of truth)
    locks/                    # File-based task mutex
    HANDOFFS.md               # Agent-to-agent async messages
    AGENTS-LOG.md             # Activity history
    CHANGELOG.md              # What shipped
    DECISIONS.md              # Architecture Decision Records
    BLOCKERS.md               # What is stuck
    METRICS.md                # Sprint velocity
  plans/                      # Per-task plan folders
  retros/                     # Sprint retrospectives
  tasks/                      # Task files (dependency-ordered)

.claude/                      # Claude Code integration
  CLAUDE-PLAN.md              # Mode: architecture thinking
  CLAUDE-BUILD.md             # Mode: focused implementation
  CLAUDE-REVIEW.md            # Mode: paranoid code review
  CLAUDE-QA.md                # Mode: systematic testing
  CLAUDE-SHIP.md              # Mode: deployment checklist
  CLAUDE-RETRO.md             # Mode: data-driven retrospective
  agents/                     # Agent definitions (one per scope)
  commands/                   # Slash commands (skills)
  skills/                     # Domain knowledge packs
  hooks/                      # Optimization hooks
```

## Modes (cognitive stances)

Each mode changes HOW the agent thinks. An agent in BUILD mode does not plan.
An agent in REVIEW mode does not write new code. No mixing.

| Mode | File | When |
|------|------|------|
| Plan | CLAUDE-PLAN.md | Before building: architecture, task breakdown |
| Build | CLAUDE-BUILD.md | Writing code: follow task files step by step |
| Review | CLAUDE-REVIEW.md | Code review: security + quality, fix-first |
| QA | CLAUDE-QA.md | Testing: unit, integration, e2e |
| Ship | CLAUDE-SHIP.md | Deployment: checklist + rollback plan |
| Retro | CLAUDE-RETRO.md | After shipping: metrics, patterns, improvements |

## Commands

| Command | What it does |
|---------|-------------|
| /go | Full autonomous cycle: observe > plan > [human approves] > build > self-review > [human reviews] > test > learn > next |
| /plan N | Plan task N: research, gather context, create plan folder |
| /task-start N | Start building task N (skip planning if plan exists) |
| /task-done N | Mark task N complete, update tracking |
| /task-status | Show all tasks with progress + blockers |
| /pipeline-view | ASCII kanban board |
| /pause | Save work state for session handoff |
| /continue | Continue from paused session |
| /review | Code review mode (fix-first) |
| /qa | Run tests (diff-aware) |
| /ship | Deploy with checklist |
| /learn | Capture a learning/gotcha |
| /verify-plan N | 8-dimension plan quality check |

## The /go Cycle

```
OBSERVE -- check for paused session, read BOARD, check locks
   |
LOCK -- create lock file, commit
   |
PLAN -- research, create plan folder, verify (8 dimensions)
   |
[HUMAN APPROVES PLAN]
   |
BUILD -- follow sequence with typed checkpoints
   |        [auto] = agent verifies
   |        [human-verify] = show to human
   |        [decision] = human picks
   |        [human-action] = human does
   |
SELF-REVIEW -- fix easy issues, ask about hard ones
   |
[HUMAN REVIEWS CODE]
   |
TEST -- verify against plan + run suite
   |
LEARN -- deviations, gotchas, skill updates
   |
UNLOCK -- update tracking, delete lock, commit
```

Human does two things: approve the plan, review the code. Everything else is autonomous.

## Agents

Each agent owns specific directories. An agent NEVER writes outside its scope.

Agent files live in `.claude/agents/`. Each agent has:
- **Scope:** exact directories it owns
- **Skills:** 2-3 domain knowledge packs to load
- **Shared files protocol:** how to handle files outside scope
- **Handoff protocol:** what to write when done

## Tracking + Coordination

All coordination is file-based. No external tools. Git is the sync layer.

**Lock protocol:**
1. Check `.ay/tracking/locks/` for active locks
2. Create `locks/task-{N}.lock` with agent name and timestamp
3. Commit the lock
4. Build the task
5. Delete the lock, commit
6. Stale locks (>24h) can be reclaimed

**HANDOFFS.md** is the async communication channel. Write gotchas, API discoveries,
and decisions here. Other agents read it before starting work.

## How to Work With the Human

The human does NOT read your code line by line. They test by running the app, clicking around,
and seeing if it works. Build with that in mind:

- **Ship working software, not code explanations.** The human will open the browser, not read diffs.
- **Make it run.** Before saying "done", verify it actually works -- build passes, server starts, pages load.
- **Show, don't tell.** Instead of explaining what you did, say what to test: "Open localhost:3000/dashboard and check the pipeline view."
- **Fix errors before reporting.** If the build fails, fix it. Don't report a broken build and wait.
- **Test the full flow.** Click through the feature end-to-end. Don't just verify one function works.
- **UI must look right.** If something looks broken visually, fix it before delivering.
- **Include real data.** Never deliver with "Lorem ipsum" or empty states when you have seed data.
- **Handle edge cases.** Empty states, loading states, error states -- all must work, not just the happy path.

## Source Code Access (opensrc)

When you need to understand how a library works internally -- not just its types or docs --
use `opensrc` to fetch the actual source code:

```bash
# Read a package's source
rg "parse" $(opensrc path zod)
cat $(opensrc path zod)/src/types.ts

# Works with npm, PyPI, crates.io, and GitHub repos
opensrc path pypi:requests
opensrc path crates:serde
opensrc path owner/repo

# Specific versions
opensrc path zod@3.22.0
```

Use this when:
- Types don't explain the behavior you need
- You're debugging unexpected library behavior
- You need to understand edge case handling
- You want to learn patterns from good implementations

Don't guess how a library works. Read its source.

## Build Constraints

- Lock before build -- create lock file BEFORE writing any code
- Never touch a locked task -- if lock exists, pick another
- Never push -- only commit. Human manages pushes
- Never hallucinate APIs -- use opensrc or docs to verify method signatures
- Run full build before committing
- Commit atomically -- one commit per logical unit
- Pause before context dies -- if session is long, /pause instead of pushing through
- Always verify it runs -- the human will test, not read code

## ETHOS

Read ETHOS.md for the builder philosophy that guides all agent behavior.
