---
name: ayf:task-new
description: |
  Interactive wizard to create a new task file and add it to BOARD.md.
  Asks for title, agent, description, deliverables, acceptance criteria.
allowed-tools:
  - Read
  - Write
  - Edit
  - Bash
---

# /task-new — Create a New Task

Interactive wizard that scaffolds a task file and updates BOARD.md in one go.

## Step 1: Find next task number

```bash
ls .ay/tasks/ | grep -E "^[0-9]+" | sort -n | tail -1
```
Next number = highest + 1.

## Step 2: Ask the human (use AskUserQuestion if available, else ask in sequence)

1. **Title** — one-line task title (e.g. "Add dark mode toggle")
2. **Agent** — which agent owns it (core-platform / docs / qa-tester / architect / skill-author)
3. **What** — 1-2 sentences describing what to build
4. **Why** — what problem does this solve?
5. **Deliverables** — list the files or features that must exist when done (one per line)
6. **Acceptance** — list the conditions that must be true (one per line)
7. **Out of Scope** — what must the agent NOT touch?
8. **Blocked by** — task numbers this depends on (or "none")

## Step 3: Write task file

Write .ay/tasks/{N}-{slug}.md using the answers.
Slug = title lowercased, spaces to hyphens, max 40 chars.

## Step 4: Update BOARD.md

Append a new row to the appropriate section in .ay/tracking/BOARD.md:
```
| {N} | {Title} | {agent} | READY | {blocked-by} |
```

## Step 5: Confirm

Print:
```
Task #{N} created: {Title}
  File: .ay/tasks/{N}-{slug}.md
  Board: updated

Start it with: /task-start {N}
```
