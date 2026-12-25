#!/usr/bin/env node

// AY Framework Installer
// Zero external dependencies. Works with npx on Mac, Windows, Linux.

const fs = require("fs");
const path = require("path");
const readline = require("readline");
const os = require("os");

const VERSION = require('../package.json').version;
const TEMPLATES_DIR = path.join(__dirname, "..", "templates");
const HOOKS_SRC = path.join(__dirname, "..", "hooks");
const ETHOS_SRC = path.join(__dirname, "..", "ETHOS.md");
const HUMAN_SRC  = path.join(__dirname, "..", "Human");
const LIFECYCLE_SRC       = path.join(__dirname, "..", "lifecycle-demo.html");
const ORCHESTRATION_SRC   = path.join(__dirname, "..", "orchestration-demo.html");

// ── Helpers ──

function print(msg) {
  process.stdout.write(msg + "\n");
}

function printHeader() {
  print("");
  print("  AY Framework v" + VERSION + " -- Agent swarm for Claude Code");
  print("  ─────────────────────────────────────────────────────");
  print("");
}

function ask(rl, question) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => resolve(answer.trim()));
  });
}

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function copyFile(src, dest) {
  if (!fs.existsSync(src)) return false;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  return true;
}

// Register a single hook command under settings.hooks[event] without clobbering
// existing entries. Idempotent: if the command is already present anywhere in
// the event, it is not added again. Groups are keyed by matcher (an empty
// matcher, e.g. for UserPromptSubmit, matches an existing matcher-less group).
// Returns true if the settings object was modified.
function addHookEntry(settings, event, matcher, command) {
  settings.hooks = (settings.hooks && typeof settings.hooks === "object") ? settings.hooks : {};
  let list = Array.isArray(settings.hooks[event]) ? settings.hooks[event] : [];
  settings.hooks[event] = list;

  // Older installs registered some hooks under a matcher that can never match a tool
  // name, such as "Bash(git commit*)". Drop those entries so they are added correctly.
  for (const g of list) {
    if (g && Array.isArray(g.hooks) && /^Bash\(/.test(g.matcher || "")) {
      g.hooks = g.hooks.filter(h => !(h && h.command === command));
    }
  }
  settings.hooks[event] = list.filter(g => !(g && Array.isArray(g.hooks) && g.hooks.length === 0));
  list = settings.hooks[event];

  const alreadyRegistered = list.some(g =>
    g && Array.isArray(g.hooks) && g.hooks.some(h => h && h.command === command));
  if (alreadyRegistered) return false;

  let group = list.find(g => g && (g.matcher || "") === (matcher || ""));
  if (!group) {
    group = matcher ? { matcher, hooks: [] } : { hooks: [] };
    list.push(group);
  }
  if (!Array.isArray(group.hooks)) group.hooks = [];
  group.hooks.push({ type: "command", command });
  return true;
}

function fileExists(p) {
  try {
    return fs.existsSync(p);
  } catch {
    return false;
  }
}

// Optional companions. Never installed without an explicit yes (prompt or --with-extras).
const OPTIONAL_TOOLS = [
  { name: "sheal", purpose: "session retrospectives and learning capture" },
  { name: "opensrc", purpose: "read the source code of any package" },
];

function commandExists(name) {
  const { spawnSync } = require("child_process");
  const finder = process.platform === "win32" ? "where" : "which";
  return spawnSync(finder, [name], { stdio: "ignore" }).status === 0;
}

function hasPlaywright(targetRoot) {
  if (commandExists("playwright")) return true;
  try {
    require.resolve("playwright/package.json", { paths: [targetRoot, __dirname] });
    return true;
  } catch {
    return false;
  }
}

function readFileOr(p, fallback) {
  try {
    return fs.readFileSync(p, "utf-8");
  } catch {
    return fallback;
  }
}

// ── CLAUDE.md injection ──

const AYF_SECTION_MARKER = "## AY Framework";

function buildAyfSection() {
  return [
    "",
    "## AY Framework",
    "",
    "This project uses the AY Framework for agent-swarm orchestration.",
    "",
    "### Tracking Files",
    "",
    "Before starting any task, read these files:",
    "- `.ay/tracking/BOARD.md` -- pipeline of all tasks and their status",
    "- `.ay/tracking/HANDOFFS.md` -- messages from other agents",
    "- `.ay/tracking/BLOCKERS.md` -- active blockers",
    "- `.ay/tracking/AGENTS-LOG.md` -- log of all agent actions",
    "- `.ay/tracking/CHANGELOG.md` -- project changelog",
    "- `.ay/tracking/DECISIONS.md` -- architecture decision records",
    "- `.ay/tracking/METRICS.md` -- sprint metrics",
    "",
    "### Agent Protocol",
    "",
    "1. Read BOARD.md to find your assigned task",
    "2. Read HANDOFFS.md for messages addressed to you",
    "3. Check BLOCKERS.md for anything blocking your task",
    "4. Read your task file in `tasks/`",
    "5. Update BOARD.md status to IN PROGRESS",
    "6. Work within your scoped directories only",
    "7. When done: update BOARD.md to DONE, write HANDOFF entry, log in AGENTS-LOG.md",
    "",
    "### Task Lock",
    "",
    "Before committing, claim your task by creating `.ay/locks/{task-name}.lock`.",
    "The pre-commit hook will deny commits without an active task lock.",
    "",
  ].join("\n");
}

function injectClaudeMd(claudeMdPath) {
  let content = readFileOr(claudeMdPath, "");
  if (content.includes(AYF_SECTION_MARKER)) {
    return "exists";
  }
  const section = buildAyfSection();
  if (content.length === 0) {
    fs.writeFileSync(claudeMdPath, "# CLAUDE.md\n" + section, "utf-8");
  } else {
    fs.appendFileSync(claudeMdPath, "\n" + section, "utf-8");
  }
  return "injected";
}

// ── Runtime config ──

const RUNTIMES = {
  claude:   { dir: ".claude", configName: "CLAUDE.md", label: "Claude Code" },
  cursor:   { dir: ".cursor", configName: "CURSOR.md", label: "Cursor" },
  windsurf: { dir: ".windsurf", configName: "WINDSURF.md", label: "Windsurf" },
  codex:    { dir: ".codex", configName: "CODEX.md", label: "Codex" },
  trae:     { dir: ".trae", configName: "TRAE.md", label: "Trae" },
  kiro:     { dir: ".kiro", configName: "KIRO.md", label: "Kiro" },
};

function getRuntimeDir(runtime) {
  return (RUNTIMES[runtime] || RUNTIMES.claude).dir;
}

function getRuntimeLabel(runtime) {
  return (RUNTIMES[runtime] || RUNTIMES.claude).label;
}

// ── Main Install Logic ──

function install(targetRoot, runtime, installHooks) {
  const rtDir = getRuntimeDir(runtime);
  const agentDir = path.join(targetRoot, rtDir);
  const ayDir = path.join(targetRoot, ".ay");

  const actions = [];

  // 1. Create runtime directory
  fs.mkdirSync(path.join(agentDir, "agents"), { recursive: true });
  fs.mkdirSync(path.join(agentDir, "commands"), { recursive: true });
  fs.mkdirSync(path.join(agentDir, "skills"), { recursive: true });
  fs.mkdirSync(path.join(agentDir, "hooks"), { recursive: true });

  // 2. Copy mode files
  const modesDir = path.join(TEMPLATES_DIR, "modes");
  if (fs.existsSync(modesDir)) {
    let modeCount = 0;
    for (const f of fs.readdirSync(modesDir)) {
      if (f.endsWith(".md")) {
        fs.copyFileSync(path.join(modesDir, f), path.join(agentDir, f));
        modeCount++;
      }
    }
    actions.push(modeCount + " mode files (PLAN, BUILD, REVIEW, QA, SHIP, RETRO)");
  }

  // 3. Copy command files
  const cmdsDir = path.join(TEMPLATES_DIR, "commands");
  if (fs.existsSync(cmdsDir)) {
    let cmdCount = 0;
    for (const f of fs.readdirSync(cmdsDir)) {
      if (f.endsWith(".md")) {
        fs.copyFileSync(path.join(cmdsDir, f), path.join(agentDir, "commands", f));
        cmdCount++;
      }
    }
    actions.push(cmdCount + " commands (/go, /plan, /fix, /scaffold, /audit, ...)");
  }

  // 4. Create .ay/ directory structure
  fs.mkdirSync(path.join(ayDir, "tracking", "locks"), { recursive: true });
  fs.mkdirSync(path.join(ayDir, "plans"), { recursive: true });
  fs.mkdirSync(path.join(ayDir, "retros"), { recursive: true });
  fs.mkdirSync(path.join(ayDir, "tasks"), { recursive: true });
  fs.mkdirSync(path.join(ayDir, "sessions"), { recursive: true });

  // 5. Copy tracking files
  const trackingSrc = path.join(TEMPLATES_DIR, "tracking");
  if (fs.existsSync(trackingSrc)) {
    const trackDest = path.join(ayDir, "tracking");
    for (const f of fs.readdirSync(trackingSrc)) {
      const dest = path.join(trackDest, f);
      if (!fileExists(dest)) {
        fs.copyFileSync(path.join(trackingSrc, f), dest);
      }
    }
    actions.push("Tracking layer (BOARD, HANDOFFS, locks, ...)");
  }

  // 5b. Ensure the BOARD.jsonl event log exists (append-only, machine-readable
  //     source of truth for task status). Normally provided by the tracking
  //     templates above; this is a fallback if that template is missing.
  const boardJsonl = path.join(ayDir, "tracking", "BOARD.jsonl");
  if (!fileExists(boardJsonl)) {
    const header =
      "// BOARD.jsonl -- append-only event log (machine-readable source of truth for task status).\n" +
      "// One JSON object per line; consumers must ignore lines not starting with '{'.\n" +
      "// Schema: {ts:ISO-8601, task_id:string, title?:string, agent?:string, status:'ready|in_progress|done|blocked', commit?:string, blocker?:string}\n";
    fs.writeFileSync(boardJsonl, header, "utf-8");
    actions.push("BOARD.jsonl event log");
  }

  // 6. Copy templates
  const agentTpl = path.join(TEMPLATES_DIR, "agents", "_template.md");
  if (copyFile(agentTpl, path.join(agentDir, "agents", "_template.md")))
    actions.push("Agent template");

  // Copy every skill pack (each is a folder with SKILL.md + optional assets),
  // not just the template — e.g. browse, cmux. New skills are picked up
  // automatically without editing the installer.
  const skillsSrc = path.join(TEMPLATES_DIR, "skills");
  if (fs.existsSync(skillsSrc)) {
    let skillCount = 0;
    for (const entry of fs.readdirSync(skillsSrc, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      copyDirRecursive(
        path.join(skillsSrc, entry.name),
        path.join(agentDir, "skills", entry.name)
      );
      skillCount++;
    }
    if (skillCount) actions.push(skillCount + " skill packs (browse, cmux, template, ...)");
  }

  const taskTpl = path.join(TEMPLATES_DIR, "tasks", "_template.md");
  if (copyFile(taskTpl, path.join(ayDir, "tasks", "_template.md")))
    actions.push("Task template");

  // 7. Initialize state
  const stateFile = path.join(ayDir, "state.json");
  if (!fileExists(stateFile)) {
    const state = {
      version: VERSION,
      runtime: runtime,
      installed_at: new Date().toISOString(),
      project: path.basename(targetRoot),
    };
    fs.writeFileSync(stateFile, JSON.stringify(state, null, 2), "utf-8");
    actions.push(".ay/state.json initialized");
  }

  // 8. Copy ETHOS
  if (copyFile(ETHOS_SRC, path.join(ayDir, "ETHOS.md")))
    actions.push("ETHOS.md (builder philosophy)");

  // 9a. Copy Human guides (offline HTML docs — open any file in browser, no server needed)
  if (fs.existsSync(HUMAN_SRC)) {
    const humanDest = path.join(targetRoot, "Human");
    if (!fileExists(humanDest)) {
      copyDirRecursive(HUMAN_SRC, humanDest);
      actions.push("Human/ — offline guides (onboarding, MCPs, autonomous mode, ...)");
    }
  }
  if (copyFile(LIFECYCLE_SRC, path.join(targetRoot, "lifecycle-demo.html")))
    actions.push("lifecycle-demo.html — agent orchestration visual");
  if (copyFile(ORCHESTRATION_SRC, path.join(targetRoot, "orchestration-demo.html")))
    actions.push("orchestration-demo.html — parallel build demo");

  // 9. Inject into CLAUDE.md (or runtime equivalent)
  const claudeMdPath = path.join(targetRoot, "CLAUDE.md");
  const result = injectClaudeMd(claudeMdPath);
  if (result === "injected") {
    actions.push("CLAUDE.md -- AY Framework section injected");
  } else {
    actions.push("CLAUDE.md -- already has AY Framework (skipped)");
  }

  // 10. Copy hooks
  if (installHooks && fs.existsSync(HOOKS_SRC)) {
    const hooksDestDir = path.join(agentDir, "hooks");
    copyDirRecursive(HOOKS_SRC, hooksDestDir);
    try {
      for (const hf of fs.readdirSync(hooksDestDir)) {
        fs.chmodSync(path.join(hooksDestDir, hf), 0o755);
      }
    } catch { /* chmod may fail on Windows */ }
    actions.push("Hooks (session-start + pre-commit)");
  }

  // 10b. Register the copied hooks in settings.json so they actually fire.
  //      Claude Code (and compatible runtimes) discover hooks only via the
  //      settings.json "hooks" key — copying the scripts is not enough.
  //      Deep-merges into an existing settings.json; never clobbers it.
  if (installHooks && fs.existsSync(HOOKS_SRC)) {
    const settingsPath = path.join(agentDir, "settings.json");
    let settings = {};
    let usable = true;
    if (fileExists(settingsPath)) {
      try {
        settings = JSON.parse(fs.readFileSync(settingsPath, "utf-8")) || {};
        if (typeof settings !== "object" || Array.isArray(settings)) settings = {};
      } catch {
        // Existing file is not valid JSON -- do NOT overwrite it (never clobber).
        usable = false;
        actions.push(rtDir + "/settings.json is not valid JSON — skipped hook wiring (add the \"hooks\" block manually)");
      }
    }
    if (usable) {
      const preCmd = rtDir + "/hooks/pre-commit-check.sh";
      const sessCmd = rtDir + "/hooks/session-start.sh";
      let changed = false;
      // Pre-commit guard: Claude Code has no native "PreCommit" event, so git
      // commits (which run through the Bash tool) are intercepted with a PreToolUse
      // hook. A matcher selects tool names only, so "Bash(git commit*)" would never
      // fire; the script itself exits at once for anything but `git commit`.
      changed = addHookEntry(settings, "PreToolUse", "Bash", preCmd) || changed;
      // Session-start hook: register under the real SessionStart event so it runs
      // once when a session begins (its documented purpose), rather than on every
      // prompt.
      changed = addHookEntry(settings, "SessionStart", "", sessCmd) || changed;
      // Fleet heartbeat: refreshes last_seen in .ay/fleet.json after tool calls.
      changed = addHookEntry(settings, "PostToolUse", "", rtDir + "/hooks/fleet-heartbeat.sh") || changed;
      if (changed) {
        fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n", "utf-8");
        actions.push("Registered hooks in " + rtDir + "/settings.json");
      }
    }
  }

  // 11. Install git post-checkout hook — keeps .ay/ as single source of truth
  // across all worktrees. Symlinks .ay/ in linked worktrees and marks
  // .ay/tracking files with skip-worktree so old branches can't overwrite live state.
  try {
    const gitDir = path.join(targetRoot, ".git");
    if (fs.existsSync(gitDir)) {
      const gitHooksDir = path.join(gitDir, "hooks");
      fs.mkdirSync(gitHooksDir, { recursive: true });
      const postCheckout = path.join(gitHooksDir, "post-checkout");
      fs.writeFileSync(postCheckout, `#!/usr/bin/env bash
# ay-framework: keep .ay/ as single shared source of truth across worktrees
GIT_COMMON="$(git rev-parse --git-common-dir 2>/dev/null)" || exit 0
GIT_DIR="$(git rev-parse --git-dir 2>/dev/null)" || exit 0
WORKTREE_ROOT="$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
MAIN_ROOT="$(dirname "$GIT_COMMON")"
if [ "$GIT_COMMON" != "$GIT_DIR" ] && [ -d "$MAIN_ROOT/.ay" ]; then
  [ -d "$WORKTREE_ROOT/.ay" ] && [ ! -L "$WORKTREE_ROOT/.ay" ] && rm -rf "$WORKTREE_ROOT/.ay"
  [ ! -e "$WORKTREE_ROOT/.ay" ] && ln -sfn "$MAIN_ROOT/.ay" "$WORKTREE_ROOT/.ay"
fi
for f in ".ay/tracking/BOARD.md" ".ay/tracking/HANDOFFS.md"; do
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && git update-index --skip-worktree "$f" 2>/dev/null || true
done
`);
      fs.chmodSync(postCheckout, 0o755);
      actions.push("git post-checkout hook (.ay/ worktree sync)");
    }
  } catch { /* non-fatal — git repo may not exist yet */ }

  // 12. Keep ay-framework operational state out of git.
  //     Append to an existing .gitignore (only the missing lines) or create one.
  const gitignorePath = path.join(targetRoot, ".gitignore");
  const AYF_IGNORE_HEADER = "# ay-framework";
  const ayfIgnorePaths = [".ay/locks/", ".ay/sessions/", ".ay/fleet.json"];
  if (fileExists(gitignorePath)) {
    const existing = readFileOr(gitignorePath, "");
    const lines = existing.split(/\r?\n/);
    const missing = ayfIgnorePaths.filter((e) => !lines.includes(e));
    if (missing.length > 0) {
      const block = [];
      if (!lines.includes(AYF_IGNORE_HEADER)) block.push(AYF_IGNORE_HEADER);
      block.push(...missing);
      const prefix = existing.length > 0 && !existing.endsWith("\n") ? "\n" : "";
      fs.appendFileSync(gitignorePath, prefix + "\n" + block.join("\n") + "\n", "utf-8");
      actions.push(".gitignore updated (ay-framework entries added)");
    } else {
      actions.push(".gitignore already has ay-framework entries (skipped)");
    }
  } else {
    fs.writeFileSync(gitignorePath, [AYF_IGNORE_HEADER, ...ayfIgnorePaths].join("\n") + "\n", "utf-8");
    actions.push(".gitignore updated (ay-framework entries added)");
  }

  return actions;
}

// ── CLI Entry Point ──

async function main() {
  const args = process.argv.slice(2);
  const flagGlobal = args.includes("--global");
  const flagLocal = args.includes("--local");
  const flagYes = args.includes("--yes") || args.includes("-y");
  // true/false once decided; null means nobody was asked yet. --no-extras wins.
  let extras = null;
  if (args.includes("--with-extras")) extras = true;
  if (args.includes("--no-extras")) extras = false;

  printHeader();

  const flagRuntime = args.find(a => a.startsWith("--runtime="));
  let targetRoot;
  let installHooks = true;
  let runtime = "claude";

  if (flagRuntime) {
    runtime = flagRuntime.split("=")[1] || "claude";
  }

  if (flagGlobal) {
    targetRoot = os.homedir();
    print("  Mode: Global (~/)");
  } else if (flagLocal) {
    targetRoot = process.cwd();
    print("  Mode: Local (" + targetRoot + ")");
  } else if (flagYes) {
    targetRoot = process.cwd();
    print("  Mode: Local (auto)");
  } else {
    // Interactive mode
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    // Runtime selection
    print("  Which runtime?");
    print("");
    print("  1) Claude Code   (~/.claude)");
    print("  2) Cursor         (~/.cursor)");
    print("  3) Windsurf       (~/.windsurf)");
    print("  4) Codex          (~/.codex)");
    print("  5) Trae           (~/.trae)");
    print("  6) Kiro           (~/.kiro)");
    print("");

    const rtChoice = await ask(rl, "  Choice [1]: ");
    const rtMap = { "1": "claude", "2": "cursor", "3": "windsurf", "4": "codex", "5": "trae", "6": "kiro" };
    runtime = rtMap[rtChoice] || "claude";
    print("");
    print("  Runtime: " + getRuntimeLabel(runtime));

    // Location
    print("");
    print("  Where to install?");
    print("  1) Global  (~/ -- available in all projects)");
    print("  2) Local   (./ -- this project only)");
    print("");

    const choice = await ask(rl, "  Choice [1]: ");
    targetRoot = choice === "2" ? process.cwd() : os.homedir();
    print("");

    // Hooks
    const hooksAnswer = await ask(rl, "  Install hooks? [Y/n]: ");
    if (hooksAnswer.toLowerCase() === "n") installHooks = false;

    const missingTools = OPTIONAL_TOOLS.filter((t) => !commandExists(t.name));
    if (extras === null && missingTools.length > 0) {
      print("");
      print("  ay-framework works best with these optional tools (global npm packages):");
      for (const t of missingTools) print("    - " + t.name.padEnd(8) + " " + t.purpose);
      const extrasAnswer = await ask(rl, "  Install them now? [y/N]: ");
      extras = /^y(es)?$/i.test(extrasAnswer);
    }

    rl.close();
  }

  print("");
  print("  Installing for " + getRuntimeLabel(runtime) + "...");
  print("");

  // Run install
  const actions = install(targetRoot, runtime, installHooks);

  // Optional global tools: only ever installed with explicit consent.
  if (extras === null) extras = false; // non-interactive without a flag
  for (const tool of OPTIONAL_TOOLS) {
    if (commandExists(tool.name)) {
      actions.push(tool.name + " -- already installed");
    } else if (extras) {
      print("  Installing " + tool.name + " (" + tool.purpose + ")...");
      try {
        require("child_process").execSync("npm install -g " + tool.name, { stdio: "pipe" });
        actions.push(tool.name + " -- installed globally");
      } catch {
        actions.push(tool.name + " -- install failed, run: npm install -g " + tool.name);
      }
    } else {
      actions.push(tool.name + " -- optional, not installed (npm install -g " + tool.name + ")");
    }
  }

  // Print summary
  print("  ─────────────────────────────────────────────────────");
  print("  Installed:");
  print("");
  for (const action of actions) {
    print("    + " + action);
  }
  print("");
  if (!hasPlaywright(targetRoot)) {
    print("  ! Playwright not found -- /self-test and /review-pack need it.");
    print("    Run: npm install -g playwright && playwright install chromium");
    print("");
  }
  print("  ─────────────────────────────────────────────────────");
  print("  How it works:");
  print("");
  print("  Claude Code auto-loads .claude/CLAUDE.md at every session start.");
  print("  That file tells agents:");
  print("    • How to find .ay/ from any worktree or branch");
  print("    • What each subfolder is for (BOARD, HANDOFFS, locks, tasks...)");
  print("    • The lock protocol (claim → build → release)");
  print("    • The drift checklist (run before every commit)");
  print("");
  print("  At any moment, agents can check live state with:");
  print("");
  print("    AY=$(dirname $(git rev-parse --git-common-dir))/.ay");
  print("    cat $AY/tracking/BOARD.md      # task pipeline");
  print("    cat $AY/tracking/HANDOFFS.md   # messages from other agents");
  print("    ls  $AY/tracking/locks/        # who is working right now");
  print("");
  const rtDir = getRuntimeDir(runtime);
  const humanIndex = path.join(targetRoot, "Human", "index.html");
  const humanOnboarding = path.join(targetRoot, "Human", "onboarding.html");

  print("  ─────────────────────────────────────────────────────");
  print("  Getting started:");
  print("");
  print("  Open this file first:");
  print("    " + humanIndex);
  print("");
  print("  Your first command:");
  print("    /go");
  print("");
  print("  Files installed:");
  print("    " + (rtDir + "/").padEnd(12) + "agent config — CLAUDE.md router, commands, skills, hooks");
  print("    " + ".ay/".padEnd(12) + "operational state — BOARD, HANDOFFS, tasks, plans, locks, sessions");
  print("    " + "Human/".padEnd(12) + "offline guides — onboarding, MCPs, autonomous mode (open in a browser)");
  print("");
  print("  ─────────────────────────────────────────────────────");
  print("  Start here:");
  print("");
  print("    1. Read the onboarding guide → " + humanOnboarding);
  print("    2. Pick your session manager (cmux, tmux, or iTerm2) — see the onboarding guide");
  print("    3. Run /go to start the autonomous build cycle");
  print("");
  print("  Docs: https://github.com/walidboulanouar/ay-framework");
  print("");
}

main().catch((err) => {
  console.error("Install failed:", err.message);
  process.exit(1);
});
