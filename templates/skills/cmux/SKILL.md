---
name: ayf:cmux
description: |
  Real parallel agent spawning via cmux terminal orchestration.
  Use to launch multiple Claude agents simultaneously in isolated workspaces,
  monitor their state, and coordinate their work from a conductor session.
tags: [multi-agent, parallel, orchestration, cmux, swarm]
requires: cmux >= 0.64
---

# AY Framework × cmux — Real Parallel Agents

cmux turns ay-framework's "one Claude wearing hats" into a real multi-agent swarm. Each agent runs as a separate Claude process in its own workspace. This skill teaches the conductor (you) how to spawn, monitor, and coordinate them.

## Check if cmux is available

```bash
cmux ping   # → OK if running
cmux tree   # full workspace hierarchy
```

If `cmux ping` fails, cmux.app is not running — open it first.

## Spawn an agent for a task

```bash
# Spawn an agent for task #5 in its own workspace
WS=$(cmux --json new-workspace | python3 -c "import json,sys; print(json.load(sys.stdin)['id'])")
cmux rename-workspace --workspace "$WS" "task-5-review-pack"
cmux workspace-action --action set-color --color Green --workspace "$WS"

# Launch Claude in that workspace
cmux send --workspace "$WS" "cd $(pwd) && claude"
cmux send-key --workspace "$WS" "enter"

# Poll until ready (don't blind-sleep)
for i in 1 2 3 4 5 6; do
  sleep 2
  cmux read-screen --workspace "$WS" --lines 5 | grep -qE "What do you want|❯" && break
done

# Dispatch the task
cmux send --workspace "$WS" "/task-start 5"
sleep 0.3
cmux send-key --workspace "$WS" "enter"

# Verify it accepted the prompt (spinner should appear)
sleep 3
cmux read-screen --workspace "$WS" --lines 10
```

## Color conventions for ay-framework agents

| Color | Meaning |
|---|---|
| Green | Agent working (IN PROGRESS) |
| Amber | Agent waiting for human input |
| Red | Agent blocked / error |
| Blue | Agent idle / research |
| Charcoal | Task done, workspace archived |
| Purple | Conductor (the orchestrating session) |

## Spawn multiple agents in parallel

```bash
# Spawn agents for tasks that have no dependencies (can run simultaneously)
spawn_task_agent() {
  local task_num=$1
  local task_name=$2
  local color="${3:-Green}"

  WS=$(cmux --json new-workspace | python3 -c "import json,sys; print(json.load(sys.stdin)['id'])")
  cmux rename-workspace --workspace "$WS" "task-${task_num}-${task_name}"
  cmux workspace-action --action set-color --color "$color" --workspace "$WS"

  cmux send --workspace "$WS" "cd $(pwd) && claude"
  cmux send-key --workspace "$WS" "enter"

  # Poll for ready
  for i in 1 2 3 4 5 6; do
    sleep 2
    cmux read-screen --workspace "$WS" --lines 5 | grep -qE "What do you want|❯" && break
  done

  cmux send --workspace "$WS" "/task-start ${task_num}"
  sleep 0.3
  cmux send-key --workspace "$WS" "enter"

  # Flash + notify
  cmux trigger-flash --workspace "$WS"
  cmux notify --workspace "$WS" --title "Agent started" --body "Task #${task_num}: ${task_name}"

  echo "$WS"
}

# Launch independent tasks in parallel
WS_50=$(spawn_task_agent 50 "self-test" "Green")
WS_54=$(spawn_task_agent 54 "cmux-skill" "Blue")
```

## Monitor all running agents (the fleet)

```bash
# Check what every agent is doing right now
# Read each workspace's screen tail
for ws in workspace:2 workspace:3 workspace:4; do
  echo "=== $ws ==="
  cmux read-screen --workspace "$ws" --lines 5
  echo ""
done
```

## Read agent state

An agent is in one of these states based on screen output:

| Screen shows | State | Action |
|---|---|---|
| `✻ Working…` or `✶ Thinking…` + elapsed time | WORKING | Do nothing |
| `Do you want to proceed?` + `1. Yes / 2. No` | BLOCKED — permission | Send `"1"` as text |
| `Do you want to make this edit` + `2. Yes, allow all` | BLOCKED — edit | Send `"2"` |
| Empty `❯` after final output | DONE | Read result, send next step |
| Dimmed text in `❯`, no spinner | GHOST SUGGESTION | Send real text yourself |

**CRITICAL — answer permission prompts with `send`, not `send-key`:**
```bash
# CORRECT — digits must be sent as text
cmux send --workspace "$WS" "2"
# WRONG — send-key rejects digits
cmux send-key --workspace "$WS" "2"   # → "Unknown key" error
```

## Send a followup to a finished agent

```bash
# Only send when agent is DONE (idle ❯, no spinner)
cmux send --workspace "$WS" "the build is failing on line 42 of ayb-daemon.js — fix it"
sleep 0.3
cmux send-key --workspace "$WS" "enter"
sleep 3
cmux read-screen --workspace "$WS" --lines 10   # verify spinner started
```

## Notify human when review is ready

```bash
cmux notify \
  --title "Review ready: Task #51" \
  --body "Open http://localhost:3847/task-51 in browser" \
  --workspace "$WS"
```

Combined with `PushNotification` (Claude Code built-in) for when cmux is unavailable.

## Stale surfaces — recovery

If `read-screen` returns a frozen buffer (clock stopped advancing):

```bash
cmux surface-health --workspace "$WS"   # look for in_window=false
CUR=$(cmux current-workspace)
cmux select-workspace --workspace "$WS"   # reattach
# ... do work ...
cmux select-workspace --workspace "$CUR"  # restore human's view
```

## Collect results from all agents

When agents write to `.ay/tracking/HANDOFFS.md` per the agent protocol, the conductor just reads it:

```bash
cat .ay/tracking/HANDOFFS.md   # all agent outputs in one place
```

Or read a specific agent's task output from `.ay/plans/task-N/`.

## Cleanup finished workspaces

```bash
cmux workspace-action --action set-color --color Charcoal --workspace "$WS"
cmux workspace-action --action set-description --description "done: task-51 shipped" --workspace "$WS"
# Or close entirely:
cmux close-workspace --workspace "$WS"
```

## The conductor pattern

The conductor is the main session running `/go`. It:
1. Reads BOARD.md to find all READY tasks with no dependencies
2. Spawns one agent per independent task via cmux
3. Monitors the fleet periodically (read-screen on each workspace)
4. Answers permission prompts when agents get blocked
5. Collects results from HANDOFFS.md when agents finish
6. Dispatches dependent tasks once their blockers are DONE
7. Runs `/review-pack` and notifies the human when everything is ready

This is how ay-framework becomes a real parallel swarm.
