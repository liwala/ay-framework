// First test suite for bin/install.js (task 40).
// Runs the real installer into throwaway temp dirs and asserts the produced
// files. Uses only the Node standard library — no test-runner dependency.
//
//   node --test test/
//
// Notes:
// - The installer is invoked as `install.js --local --yes`, which targets the
//   child process's cwd. Each test gets a fresh mkdtemp dir.
// - Global npm packages are optional: a plain `--yes` run must never install one
//   (see the "optional tools" tests, which put a recording npm first on PATH).
// - CORE_FILES come from sources that are committed to git (templates/, hooks/),
//   so they always install. BUNDLED_ASSETS (Human/, lifecycle-demo.html) are
//   copied only when their sources exist in the repo under test; see the
//   "bundled docs assets" test for why that guard matters.

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const REPO_ROOT = path.resolve(__dirname, "..");
const INSTALL_JS = path.join(REPO_ROOT, "bin", "install.js");

// Files produced from committed sources — always expected after a fresh install.
const CORE_FILES = [
  ".ay/tracking/BOARD.md",
  ".ay/tracking/HANDOFFS.md",
  ".ay/state.json",
  ".claude/commands/go.md",
  ".claude/hooks/session-start.sh",
  ".gitignore",
];

// Bundled docs assets: installed → source path in the repo they are copied from.
const BUNDLED_ASSETS = [
  ["Human/index.html", "Human"],
  ["lifecycle-demo.html", "lifecycle-demo.html"],
];

/** Run `install.js --local --yes` in `dir`; returns combined stdout. */
function runInstall(dir) {
  return execFileSync("node", [INSTALL_JS, "--local", "--yes"], {
    cwd: dir,
    encoding: "utf-8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function mkTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "ayf-install-"));
}

// ── Fresh install ──────────────────────────────────────────────────────────

test("fresh install creates all core files", () => {
  const dir = mkTempDir();
  try {
    runInstall(dir);
    for (const rel of CORE_FILES) {
      assert.ok(
        fs.existsSync(path.join(dir, rel)),
        `expected installed file to exist: ${rel}`
      );
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("install copies bundled docs assets when the repo ships them", (t) => {
  // Human/ and lifecycle-demo.html are declared in package.json "files" but are
  // NOT committed to git (task 40 finding). Where the repo under test lacks the
  // source (a git checkout / CI), skip with a reason instead of a false failure;
  // where it ships them (the npm tarball / a complete checkout), assert for real.
  const missingSources = BUNDLED_ASSETS.filter(
    ([, src]) => !fs.existsSync(path.join(REPO_ROOT, src))
  );
  if (missingSources.length > 0) {
    t.skip(
      "bundled asset source(s) absent from this checkout: " +
        missingSources.map(([, s]) => s).join(", ") +
        " — commit them to git so installs from a clone include them"
    );
    return;
  }
  const dir = mkTempDir();
  try {
    runInstall(dir);
    for (const [rel] of BUNDLED_ASSETS) {
      assert.ok(
        fs.existsSync(path.join(dir, rel)),
        `expected bundled asset to be installed: ${rel}`
      );
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test(".gitignore contains ay-framework operational-state entries", () => {
  const dir = mkTempDir();
  try {
    runInstall(dir);
    const gitignore = fs.readFileSync(path.join(dir, ".gitignore"), "utf-8");
    assert.ok(gitignore.includes(".ay/locks/"), ".gitignore must ignore .ay/locks/");
    assert.ok(gitignore.includes(".ay/sessions/"), ".gitignore must ignore .ay/sessions/");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test(".ay/state.json is valid JSON carrying a non-empty version", () => {
  const dir = mkTempDir();
  try {
    runInstall(dir);
    const state = JSON.parse(fs.readFileSync(path.join(dir, ".ay/state.json"), "utf-8"));
    assert.strictEqual(typeof state.version, "string");
    assert.ok(state.version.length > 0, "state.version must be non-empty");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ── Idempotency ────────────────────────────────────────────────────────────

test("second install is idempotent: no crash, no clobber of tracking state", () => {
  const dir = mkTempDir();
  try {
    runInstall(dir);

    // Simulate accumulated project state the installer must NOT overwrite.
    const board = path.join(dir, ".ay/tracking/BOARD.md");
    const sentinel = "\n<!-- sentinel: task-40 idempotency probe -->\n";
    fs.appendFileSync(board, sentinel, "utf-8");
    const stateBefore = fs.readFileSync(path.join(dir, ".ay/state.json"), "utf-8");

    // Re-running must not throw.
    assert.doesNotThrow(() => runInstall(dir), "second install should not crash");

    // Existing tracking file kept (installer only copies tracking when absent).
    const boardAfter = fs.readFileSync(board, "utf-8");
    assert.ok(
      boardAfter.includes(sentinel.trim()),
      "existing BOARD.md must be preserved on re-install"
    );

    // state.json is written only when absent, so it must be byte-identical.
    const stateAfter = fs.readFileSync(path.join(dir, ".ay/state.json"), "utf-8");
    assert.strictEqual(stateAfter, stateBefore, ".ay/state.json must not be clobbered");

    // All core files still present after the second run.
    for (const rel of CORE_FILES) {
      assert.ok(
        fs.existsSync(path.join(dir, rel)),
        `file must still exist after re-install: ${rel}`
      );
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test(".gitignore is not duplicated on re-install", () => {
  const dir = mkTempDir();
  try {
    runInstall(dir);
    runInstall(dir);
    const gitignore = fs.readFileSync(path.join(dir, ".gitignore"), "utf-8");
    const occurrences = gitignore.split(".ay/locks/").length - 1;
    assert.strictEqual(occurrences, 1, ".ay/locks/ should appear exactly once");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ── Optional tools need consent (issue #50) ────────────────────────────────

/** Run the installer with a fake npm that records its arguments. */
function runWithFakeNpm(flags) {
  const dir = mkTempDir();
  const bin = mkTempDir();
  const log = path.join(bin, "npm.log");
  try {
    fs.writeFileSync(path.join(bin, "npm"), `#!/bin/sh\necho "$@" >> "${log}"\n`, { mode: 0o755 });
    // Only node, the fake npm and the system tools: no sheal/opensrc from the host.
    fs.symlinkSync(process.execPath, path.join(bin, "node"));
    const out = execFileSync(process.execPath, [INSTALL_JS, "--local", "--yes", ...flags], {
      cwd: dir,
      encoding: "utf-8",
      env: { ...process.env, PATH: `${bin}:/usr/bin:/bin` },
    });
    return { out, npm: fs.existsSync(log) ? fs.readFileSync(log, "utf-8") : "" };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(bin, { recursive: true, force: true });
  }
}

test("optional tools are not installed without consent", () => {
  for (const flags of [[], ["--no-extras"], ["--with-extras", "--no-extras"]]) {
    const { out, npm } = runWithFakeNpm(flags);
    assert.strictEqual(npm, "", `npm must not run with flags: ${flags.join(" ") || "(none)"}`);
    assert.match(out, /sheal -- optional, not installed/);
  }
});

test("--with-extras installs the optional tools", () => {
  const { npm } = runWithFakeNpm(["--with-extras"]);
  assert.match(npm, /install -g sheal/);
  assert.match(npm, /install -g opensrc/);
});

test("installer warns when Playwright is missing", () => {
  assert.match(runWithFakeNpm([]).out, /Playwright not found/);
});

// ── Hook registration ──────────────────────────────────────────────────────

test("pre-commit hook is registered under a matcher that can fire", () => {
  const dir = mkTempDir();
  const settingsPath = path.join(dir, ".claude/settings.json");
  const command = ".claude/hooks/pre-commit-check.sh";
  try {
    // An older install used "Bash(git commit*)", which matches no tool name.
    fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
    fs.writeFileSync(settingsPath, JSON.stringify({
      hooks: { PreToolUse: [
        { matcher: "Bash(git commit*)", hooks: [{ type: "command", command }] },
        { matcher: "Edit", hooks: [{ type: "command", command: "mine.sh" }] },
      ] },
    }));
    runInstall(dir);
    const groups = JSON.parse(fs.readFileSync(settingsPath, "utf-8")).hooks.PreToolUse;
    const matchers = groups.filter((g) => g.hooks.some((h) => h.command === command)).map((g) => g.matcher);
    assert.deepStrictEqual(matchers, ["Bash"]);
    assert.ok(groups.some((g) => g.matcher === "Edit"), "user hooks must be kept");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ── Known gap (documented, not yet enforced) ────────────────────────────────
//
// The task brief expects `.claude/settings.json` to exist with the installed
// hooks registered. The current bin/install.js copies hook files into
// .claude/hooks/ but never writes settings.json, so Claude Code never loads the
// hooks. Board tasks 03/74 own wiring this into the installer. This is a `todo`
// so the suite stays green today and flips to a real assertion once install.js
// writes settings.json (just remove the todo flag).

test(
  ".claude/settings.json exists with hooks registered",
  { todo: "install.js does not yet write .claude/settings.json — see tasks 03/74" },
  () => {
    const dir = mkTempDir();
    try {
      runInstall(dir);
      const settingsPath = path.join(dir, ".claude/settings.json");
      assert.ok(fs.existsSync(settingsPath), ".claude/settings.json should exist");
      const settings = JSON.parse(fs.readFileSync(settingsPath, "utf-8"));
      assert.ok(settings.hooks, "settings.json should register hooks");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
);
