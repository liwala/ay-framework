#!/usr/bin/env node

// AY Framework Installer
// Zero external dependencies. Works with npx on Mac, Windows, Linux.

const fs = require("fs");
const path = require("path");
const readline = require("readline");
const os = require("os");

const VERSION = "1.0.0";
const TEMPLATES_DIR = path.join(__dirname, "..", "templates");
const HOOKS_SRC = path.join(__dirname, "..", "hooks");
const ETHOS_SRC = path.join(__dirname, "..", "ETHOS.md");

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

function fileExists(p) {
  try {
    return fs.existsSync(p);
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

// ── Main Install Logic ──

function install(targetRoot, installHooks) {
  const claudeDir = path.join(targetRoot, ".claude");
  const docsTracking = path.join(targetRoot, "docs", "tracking");
  const ayDir = path.join(targetRoot, ".ay");
  const tasksDir = path.join(targetRoot, "tasks");

  const actions = [];

  // 1. Create .claude directory
  fs.mkdirSync(claudeDir, { recursive: true });

  // 2. Copy tracking files to .ay/tracking/
  const trackingSrc = path.join(TEMPLATES_DIR, "tracking");
  if (fs.existsSync(trackingSrc)) {
    copyDirRecursive(trackingSrc, docsTracking);
    actions.push(".ay/tracking/ -- 7 tracking files");
  }

  // 3. Copy agent template
  const agentTemplateSrc = path.join(TEMPLATES_DIR, "agents", "_template.md");
  const agentTemplateDest = path.join(claudeDir, "agents", "_template.md");
  if (copyFile(agentTemplateSrc, agentTemplateDest)) {
    actions.push(".claude/agents/_template.md -- agent definition template");
  }

  // 4. Copy skill template
  const skillTemplateSrc = path.join(TEMPLATES_DIR, "skills", "_template", "SKILL.md");
  const skillTemplateDest = path.join(claudeDir, "skills", "_template", "SKILL.md");
  if (copyFile(skillTemplateSrc, skillTemplateDest)) {
    actions.push(".claude/skills/_template/SKILL.md -- skill template");
  }

  // 5. Copy task template
  const taskTemplateSrc = path.join(TEMPLATES_DIR, "tasks", "_template.md");
  const taskTemplateDest = path.join(tasksDir, "_template.md");
  if (copyFile(taskTemplateSrc, taskTemplateDest)) {
    actions.push("tasks/_template.md -- task file template");
  }

  // 6. Create .ay/ directory with empty state
  fs.mkdirSync(ayDir, { recursive: true });
  fs.mkdirSync(path.join(ayDir, "locks"), { recursive: true });
  const stateFile = path.join(ayDir, "state.json");
  if (!fileExists(stateFile)) {
    const state = {
      version: VERSION,
      installed_at: new Date().toISOString(),
      last_update_check: 0,
      mode: targetRoot === path.join(os.homedir(), ".claude") ? "global" : "local",
    };
    fs.writeFileSync(stateFile, JSON.stringify(state, null, 2), "utf-8");
  }
  actions.push(".ay/ -- framework state directory");

  // 7. Copy ETHOS.md
  const ethosDest = path.join(ayDir, "ETHOS.md");
  if (copyFile(ETHOS_SRC, ethosDest)) {
    actions.push(".ay/ETHOS.md -- framework principles");
  }

  // 8. Inject into CLAUDE.md
  const claudeMdPath = path.join(targetRoot, "CLAUDE.md");
  const result = injectClaudeMd(claudeMdPath);
  if (result === "injected") {
    actions.push("CLAUDE.md -- injected AY Framework section");
  } else {
    actions.push("CLAUDE.md -- AY Framework section already present (skipped)");
  }

  // 9. Copy hooks (if confirmed)
  if (installHooks) {
    const hooksDestDir = path.join(claudeDir, "hooks");
    if (fs.existsSync(HOOKS_SRC)) {
      copyDirRecursive(HOOKS_SRC, hooksDestDir);
      // Make hooks executable
      try {
        const hookFiles = fs.readdirSync(hooksDestDir);
        for (const hf of hookFiles) {
          const hp = path.join(hooksDestDir, hf);
          fs.chmodSync(hp, 0o755);
        }
      } catch {
        // chmod may not work on Windows, that's fine
      }
      actions.push(".claude/hooks/ -- session-start + pre-commit hooks");
    }
  }

  return actions;
}

// ── CLI Entry Point ──

async function main() {
  const args = process.argv.slice(2);
  const flagGlobal = args.includes("--global");
  const flagLocal = args.includes("--local");
  const flagYes = args.includes("--yes") || args.includes("-y");

  printHeader();

  let targetRoot;
  let installHooks = true;

  if (flagGlobal) {
    targetRoot = path.join(os.homedir());
    print("  Mode: Global (~/)");
  } else if (flagLocal) {
    targetRoot = process.cwd();
    print("  Mode: Local (" + targetRoot + ")");
  } else if (flagYes) {
    targetRoot = process.cwd();
    print("  Mode: Local (auto, " + targetRoot + ")");
  } else {
    // Interactive mode
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    print("  Where to install?");
    print("  1) Global  (~/ -- available in all projects)");
    print("  2) Local   (./ -- this project only)");
    print("");

    const choice = await ask(rl, "  Choice [1/2]: ");

    if (choice === "1") {
      targetRoot = path.join(os.homedir());
      print("");
      print("  Installing globally...");
    } else {
      targetRoot = process.cwd();
      print("");
      print("  Installing locally...");
    }

    // Ask about hooks
    const hooksAnswer = await ask(rl, "  Install Claude Code hooks? [Y/n]: ");
    if (hooksAnswer.toLowerCase() === "n" || hooksAnswer.toLowerCase() === "no") {
      installHooks = false;
    }

    // Check for existing CLAUDE.md with AYF section
    const claudeMdPath = path.join(targetRoot, "CLAUDE.md");
    if (fileExists(claudeMdPath)) {
      const content = readFileOr(claudeMdPath, "");
      if (content.includes(AYF_SECTION_MARKER)) {
        const updateAnswer = await ask(
          rl,
          "  CLAUDE.md already has AY Framework section. Update it? [y/N]: "
        );
        if (updateAnswer.toLowerCase() === "y" || updateAnswer.toLowerCase() === "yes") {
          // Remove existing section and re-inject
          const lines = content.split("\n");
          const startIdx = lines.findIndex((l) => l.startsWith(AYF_SECTION_MARKER));
          if (startIdx !== -1) {
            // Find end of section (next ## or EOF)
            let endIdx = lines.length;
            for (let i = startIdx + 1; i < lines.length; i++) {
              if (lines[i].match(/^## /) && !lines[i].startsWith(AYF_SECTION_MARKER)) {
                endIdx = i;
                break;
              }
            }
            lines.splice(startIdx, endIdx - startIdx);
            fs.writeFileSync(claudeMdPath, lines.join("\n"), "utf-8");
          }
        }
      }
    }

    rl.close();
  }

  print("");

  // Run install
  const actions = install(targetRoot, installHooks);

  // Print summary
  print("  ─────────────────────────────────────────────────────");
  print("  Installed:");
  print("");
  for (const action of actions) {
    print("    + " + action);
  }
  print("");
  print("  ─────────────────────────────────────────────────────");
  print("  Next steps:");
  print("");
  print("  1. Create your first agent:  cp .claude/agents/_template.md .claude/agents/my-agent.md");
  print("  2. Create your first task:   cp tasks/_template.md tasks/001-my-task.md");
  print("  3. Update the board:         edit .ay/tracking/BOARD.md");
  print("  4. Start a Claude session -- the framework loads automatically");
  print("");
  print("  Docs: https://github.com/AY-Automate/ay-framework");
  print("");
}

main().catch((err) => {
  console.error("Install failed:", err.message);
  process.exit(1);
});
