---
name: ayf:self-test
description: |
  Agent self-tests a task using ayb browser automation.
  Walks every use case from .ay/plans/task-N/tests.md, captures screenshots,
  writes .ay/reviews/task-N/agent-findings.json.
allowed-tools:
  - Read
  - Write
  - Edit
  - Bash
  - Glob
  - Grep
---

# /self-test N -- Agent Self-Test

Walk every use case in .ay/plans/task-N/tests.md using ayb browser automation.
Capture screenshots as evidence. Write .ay/reviews/task-N/agent-findings.json.

## Step 1: Check prerequisites

Run: ayb status
Daemon auto-starts if not running. Read .ay/plans/task-{N}/tests.md.
If tests.md does not exist, tell the human and stop.

## Step 2: Start the dev server

Read .claude/CLAUDE-SHIP.md for the dev server command.

  npm run dev &
  sleep 3
  ayb navigate http://localhost:3000
  ayb title

If port 3000 fails, try 3001, 8080, 8000.

## Step 3: Create evidence directory

  mkdir -p .ay/reviews/task-{N}/evidence

## Step 4: Walk each use case

For each use case in tests.md:
1. ayb navigate <url>
2. ayb screenshot --out .ay/reviews/task-{N}/evidence/{UC-ID}-before.png
3. Perform the interaction steps described
4. ayb screenshot --out .ay/reviews/task-{N}/evidence/{UC-ID}-after.png
5. Verify expected outcome using ayb text or ayb snapshot
6. Record PASS or FAIL with notes

## Step 5: Write agent-findings.json

Write to .ay/reviews/task-{N}/agent-findings.json:
{
  "task": N,
  "tested_at": "ISO-8601 timestamp",
  "dev_server": "http://localhost:PORT",
  "use_cases": [
    {
      "id": "UC-1",
      "description": "...",
      "result": "PASS",
      "evidence": [".ay/reviews/task-N/evidence/UC-1-before.png"],
      "notes": ""
    }
  ],
  "overall": "PASS",
  "pass_count": 1,
  "fail_count": 0,
  "skip_count": 0
}

overall values: "PASS" | "PARTIAL" | "FAIL"

## Step 6: Report

Print: Self-test complete: task #{N} -- PASS: X/Y, FAIL: Z/Y
Run /review-pack {N} to generate the human review HTML.

## Ayb reference

  ayb navigate <url>
  ayb screenshot --out path.png [--full]
  ayb click "selector"
  ayb fill "#input" "value"
  ayb text ".selector"
  ayb snapshot
  ayb scroll down 500
  ayb wait 1000
  ayb wait_for ".spinner" --state hidden
  ayb handoff
  ayb resume
  ayb stop
