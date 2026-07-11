---
name: ayf:review-pack
description: |
  Generate an HTML review pack from agent-findings.json.
  Opens in browser for human review. Human submits feedback.
  Agent reads feedback and fixes failures.
allowed-tools:
  - Read
  - Write
  - Edit
  - Bash
  - Glob
  - Grep
---

# /review-pack N -- Generate Human Review Pack

Reads .ay/reviews/task-N/agent-findings.json and .ay/plans/task-N/tests.md.
Generates a self-contained HTML review pack, starts ayf-server, opens in browser.

## Step 1: Read inputs

1. Read .ay/plans/task-{N}/tests.md
2. Read .ay/reviews/task-{N}/agent-findings.json
3. List .ay/reviews/task-{N}/evidence/ for screenshot paths

If agent-findings.json does not exist, suggest running /self-test {N} first.

## Step 2: Base64-encode evidence images

For each evidence PNG:
  base64 -i .ay/reviews/task-{N}/evidence/UC-1-before.png

## Step 3: Generate review-pack.html

Write .ay/reviews/task-{N}/review-pack.html using templates/review-pack/template.html.
Replace template variables:
- {{TASK_NUMBER}} -- task number
- {{TASK_TITLE}} -- task title from tests.md
- {{GENERATED_AT}} -- ISO timestamp
- {{ROUND_NUMBER}} -- 1 for first run, increment on re-runs
- {{USE_CASES_JSON}} -- JSON array (see schema below)

Use case JSON schema:
[{"id":"UC-1","description":"...","expected":"...","agent_result":"PASS","agent_notes":"...","evidence_before":"base64string_or_null","evidence_after":"base64string_or_null","questions":["Does this look correct?"]}]

## Step 4: Start ayf-server if available

  python3 bin/ayf-server.py --task {N} --port 3847 &
  sleep 1

If not available, note "copy prompt mode" at the HTML footer.

## Step 5: Open in browser

  open http://localhost:3847/task-{N}   # macOS
  xdg-open http://localhost:3847/task-{N}   # Linux fallback

## Step 6: Notify and wait

Print: Review pack ready: Task #{N} -- http://localhost:3847/task-{N}

Wait for human to paste feedback or poll .ay/reviews/task-{N}/human-review-round-1.json.

When feedback arrives:
- All PASS or human wrote "approved": proceed to TEST phase
- Any FAIL: fix, re-run /self-test {N}, re-run /review-pack {N} (round 2)
- Max 3 rounds, then ask human how to proceed
