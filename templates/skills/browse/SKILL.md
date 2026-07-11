---
name: ayf:browse
description: |
  AY Browse — persistent browser automation via Playwright daemon.
  Use for self-testing features, capturing evidence for review packs, navigating web apps.
tags: [browser, testing, automation, playwright, review]
---

# AY Browse — Browser Automation Skill

`ayb` controls a persistent Playwright browser daemon. Stealth mode activates automatically if `playwright-extra` is installed (handles anti-bot pages). The daemon auto-starts on first call and shuts down after 30 minutes idle.

## Setup (first time)

```bash
npm install -D playwright playwright-extra puppeteer-extra-plugin-stealth
npx playwright install chromium --with-deps
```

## Core Pattern: Self-Test a Feature

When testing a task's use cases from `tests.md`:

```bash
# 1. Start the dev server first (project-specific)
npm run dev &

# 2. Navigate to the feature
ayb navigate http://localhost:3000/dashboard

# 3. Screenshot the baseline state
ayb screenshot --out .ay/reviews/task-5/evidence/01-initial.png

# 4. Interact per use case
ayb click "button[data-testid='submit']"
ayb wait 500

# 5. Screenshot the result
ayb screenshot --out .ay/reviews/task-5/evidence/02-after-submit.png

# 6. Verify text content
ayb text ".success-message"

# 7. Stop
ayb stop
```

## Command Reference

### Navigation
```bash
ayb navigate <url>                        # Load URL (waits for domcontentloaded)
ayb navigate <url> --wait networkidle     # Wait for all network requests to settle
ayb url                                   # Get current URL
ayb title                                 # Get page title
```

### Reading
```bash
ayb text                                  # Full page text
ayb text ".selector"                      # Text of specific element
ayb html                                  # Full page HTML
ayb html "#main"                          # Inner HTML of element
ayb links                                 # All links on page
ayb forms                                 # All forms + their fields
ayb snapshot                              # Accessibility tree (structured, ref-based)
```

### Screenshots
```bash
ayb screenshot                            # Screenshot to /tmp/ayb-*.png
ayb screenshot --out path/to/file.png     # Save to specific path
ayb screenshot --out path.png --full      # Full-page screenshot
```

### Interaction
```bash
ayb click "selector"                      # Click element
ayb fill "#email" "user@example.com"      # Clear + fill input
ayb type "#search" "query"               # Type character by character (triggers events)
ayb press "Enter"                         # Key press (global)
ayb press "Tab" --selector "#field"       # Key press on element
ayb scroll down 500                       # Scroll by pixels
ayb scroll up 300
ayb wait 1000                             # Wait ms
ayb wait_for ".loading" --state hidden    # Wait for element state (visible/hidden/attached/detached)
```

### Tabs
```bash
ayb new_tab --name checkout               # Open new tab
ayb switch_tab checkout                   # Switch active tab
ayb tabs                                  # List all open tabs
ayb close_tab checkout                    # Close tab
# All commands accept --tab <name> to target a specific tab
```

### Handoff (when automation gets stuck)
```bash
ayb handoff       # Switch to visible Chrome — solve CAPTCHA, MFA, auth
# ... human does the manual step ...
ayb resume        # Return to headless, agent takes back control
```

### Domain Skills (per-site memory)
```bash
# Save a note about how this site works
ayb domain_skill save "The Apply button on LinkedIn is inside an iframe[name=applicant-container]"

# List all saved skills
ayb domain_skill list

# Promote from quarantined → active (auto-promotes after 3 uses)
ayb domain_skill promote linkedin.com
```

Domain skills auto-fire when you navigate to a matching hostname (after 3 confirmed uses). The note appears in the navigate response as `domainSkill`.

### CDP (raw Chrome DevTools Protocol)
```bash
ayb cdp "Network.enable" '{}'
ayb cdp "Page.getLayoutMetrics" '{}'
```

Only methods in `bin/cdp-allowlist.json` are allowed. Add new ones with a justification.

### Lifecycle
```bash
ayb status        # Daemon health + active tabs
ayb stop          # Shut down daemon
```

## Evaluating JS
```bash
ayb evaluate "document.querySelectorAll('.item').length"
ayb evaluate "window.localStorage.getItem('user')"
```

## Self-Test Checklist Pattern

When walking `tests.md` use cases:

1. Read `tests.md` to get the list of use cases
2. For each use case:
   - `ayb navigate <url-for-use-case>`
   - `ayb screenshot --out .ay/reviews/task-N/evidence/{NN}-{use-case}-before.png`
   - Perform the interaction steps
   - `ayb screenshot --out .ay/reviews/task-N/evidence/{NN}-{use-case}-after.png`
   - `ayb text <result-selector>` to verify expected output
   - Record PASS or FAIL in `agent-findings.json`
3. Call `/review-pack N` to generate the HTML with evidence embedded

## agent-findings.json format

Write to `.ay/reviews/task-N/agent-findings.json`:

```json
{
  "task": 5,
  "tested_at": "2026-07-11T...",
  "use_cases": [
    {
      "id": "UC-1",
      "description": "User submits the form with valid data",
      "result": "PASS",
      "evidence": [
        ".ay/reviews/task-5/evidence/01-before.png",
        ".ay/reviews/task-5/evidence/02-after.png"
      ],
      "notes": "Success message appeared within 500ms"
    },
    {
      "id": "UC-2",
      "description": "Error shown for invalid email",
      "result": "FAIL",
      "evidence": [".ay/reviews/task-5/evidence/03-error-state.png"],
      "notes": "Error message did not appear — form submitted without validation"
    }
  ],
  "overall": "PARTIAL"
}
```

## Tips

- Use `ayb snapshot` to get a ref-based accessibility tree when CSS selectors are unstable
- Use `ayb wait_for` instead of `ayb wait` whenever possible — faster and more reliable
- If a click fails, try `ayb scroll down 300` first (element may be off-screen)
- Use `--tab` to run multi-tab tests without losing state
- `ayb handoff` is not a failure — use it whenever a site requires real auth
