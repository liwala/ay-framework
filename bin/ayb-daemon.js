#!/usr/bin/env node
'use strict';

/**
 * ayb-daemon — AY Browse persistent browser daemon
 * Architecture: HTTP server wrapping a Playwright browser instance.
 * Stealth-first: uses playwright-extra + stealth plugin if available, falls back to vanilla Playwright.
 * Auto-shuts down after 30 min idle. State file written to .ay/browser-state.json.
 */

const http = require('http');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { URL } = require('url');

// ── Browser init (stealth-first) ─────────────────────────────────────────────

let chromium = null;

async function initChromium() {
  if (chromium) return chromium;
  try {
    const { chromium: extra } = require('playwright-extra');
    const stealth = require('puppeteer-extra-plugin-stealth');
    extra.use(stealth());
    chromium = extra;
    console.error('[ayb] stealth mode active');
  } catch {
    ({ chromium } = require('playwright'));
    console.error('[ayb] stealth unavailable — using vanilla Playwright');
  }
  return chromium;
}

// ── Config ───────────────────────────────────────────────────────────────────

const STATE_FILE = process.env.AYB_STATE
  || path.join(process.cwd(), '.ay', 'browser-state.json');

const TOKEN = process.env.AYB_TOKEN || crypto.randomBytes(32).toString('hex');
const IDLE_MS = 30 * 60 * 1000;

// ── State ────────────────────────────────────────────────────────────────────

let browser = null;
let pages = new Map();   // tabId → Playwright Page
let activeTab = 'main';
let headed = false;
let idleTimer = null;

// ── Helpers ──────────────────────────────────────────────────────────────────

async function cleanup() {
  try { await fs.promises.unlink(STATE_FILE); } catch {}
  if (browser) { try { await browser.close(); } catch {} browser = null; }
}

function resetIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(async () => {
    console.error('[ayb] idle timeout — shutting down');
    await cleanup();
    process.exit(0);
  }, IDLE_MS);
}

async function getBrowser() {
  const ch = await initChromium();
  if (!browser || !browser.isConnected()) {
    browser = await ch.launch({
      headless: !headed,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled',
        '--disable-infobars',
      ],
    });
    pages.clear();
  }
  return browser;
}

async function getPage(tab) {
  const t = tab || activeTab;
  const b = await getBrowser();
  if (!pages.has(t) || pages.get(t).isClosed()) {
    const p = await b.newPage();
    await p.setViewportSize({ width: 1280, height: 800 });
    // Mask automation fingerprint
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    });
    pages.set(t, p);
  }
  return pages.get(t);
}

// ── Domain skills ────────────────────────────────────────────────────────────

const DS_DIR = path.join(path.dirname(STATE_FILE), 'domain-skills');

async function dsRead(hostname) {
  try {
    return JSON.parse(await fs.promises.readFile(path.join(DS_DIR, `${hostname}.json`), 'utf8'));
  } catch { return null; }
}

async function dsWrite(hostname, data) {
  await fs.promises.mkdir(DS_DIR, { recursive: true });
  await fs.promises.writeFile(
    path.join(DS_DIR, `${hostname}.json`),
    JSON.stringify(data, null, 2)
  );
}

async function dsApply(url) {
  try {
    const hostname = new URL(url).hostname;
    const skill = await dsRead(hostname);
    if (!skill) return null;
    skill.uses = (skill.uses || 0) + 1;
    // Quarantined → active after 3 successful uses
    if (skill.status === 'quarantined' && skill.uses >= 3) skill.status = 'active';
    await dsWrite(hostname, skill);
    return skill.status === 'active' ? skill.note : null;
  } catch { return null; }
}

// ── CDP allowlist ────────────────────────────────────────────────────────────

const CDP_ALLOWLIST_FILE = path.join(__dirname, 'cdp-allowlist.json');
let cdpAllowlist = null;

async function getAllowlist() {
  if (cdpAllowlist) return cdpAllowlist;
  try {
    cdpAllowlist = JSON.parse(await fs.promises.readFile(CDP_ALLOWLIST_FILE, 'utf8'));
  } catch { cdpAllowlist = {}; }
  return cdpAllowlist;
}

// ── Commands ─────────────────────────────────────────────────────────────────

const cmd = {

  async navigate({ url, tab, waitUntil = 'domcontentloaded' }) {
    if (!url) return { error: 'url required' };
    const p = await getPage(tab);
    await p.goto(url, { waitUntil, timeout: 30000 });
    const applied = await dsApply(p.url());
    return {
      url: p.url(),
      title: await p.title(),
      ...(applied && { domainSkill: applied }),
    };
  },

  async screenshot({ out, fullPage = false, tab }) {
    const p = await getPage(tab);
    const outPath = out || path.join(os.tmpdir(), `ayb-${Date.now()}.png`);
    await fs.promises.mkdir(path.dirname(outPath), { recursive: true });
    await p.screenshot({ path: outPath, fullPage: !!fullPage });
    return { path: outPath };
  },

  async click({ selector, tab }) {
    if (!selector) return { error: 'selector required' };
    const p = await getPage(tab);
    await p.click(selector, { timeout: 10000 });
    return { clicked: selector };
  },

  async fill({ selector, value, tab }) {
    if (!selector) return { error: 'selector required' };
    const p = await getPage(tab);
    await p.fill(selector, String(value ?? ''));
    return { filled: selector };
  },

  async type({ selector, text, delay = 50, tab }) {
    if (!selector) return { error: 'selector required' };
    const p = await getPage(tab);
    await p.locator(selector).type(String(text ?? ''), { delay });
    return { typed: String(text) };
  },

  async press({ selector, key, tab }) {
    const p = await getPage(tab);
    if (selector) await p.press(selector, key);
    else await p.keyboard.press(key);
    return { pressed: key };
  },

  async text({ selector, tab } = {}) {
    const p = await getPage(tab);
    if (selector) return { text: await p.textContent(selector) };
    return { text: await p.evaluate(() => document.body.innerText) };
  },

  async html({ selector, tab } = {}) {
    const p = await getPage(tab);
    if (selector) return { html: await p.innerHTML(selector) };
    return { html: await p.content() };
  },

  async snapshot({ tab } = {}) {
    const p = await getPage(tab);
    const snap = await p.accessibility.snapshot();
    return { snapshot: snap };
  },

  async links({ tab } = {}) {
    const p = await getPage(tab);
    const links = await p.evaluate(() =>
      [...document.querySelectorAll('a[href]')].map(a => ({
        text: a.innerText.trim().slice(0, 100),
        href: a.href,
      })).filter(l => l.text)
    );
    return { links };
  },

  async forms({ tab } = {}) {
    const p = await getPage(tab);
    const forms = await p.evaluate(() =>
      [...document.querySelectorAll('form')].map(f => ({
        id: f.id || null,
        action: f.action,
        fields: [...f.elements].map(el => ({
          name: el.name, type: el.type,
          placeholder: el.placeholder || null,
        })).filter(el => el.name),
      }))
    );
    return { forms };
  },

  async scroll({ direction = 'down', amount = 500, tab }) {
    const p = await getPage(tab);
    const delta = direction === 'up' ? -Number(amount) : Number(amount);
    await p.evaluate(d => window.scrollBy(0, d), delta);
    return { scrolled: direction, amount };
  },

  async wait({ ms = 1000 }) {
    await new Promise(r => setTimeout(r, Number(ms)));
    return { waited: ms };
  },

  async wait_for({ selector, state = 'visible', tab, timeout = 10000 }) {
    const p = await getPage(tab);
    await p.waitForSelector(selector, { state, timeout });
    return { ready: selector };
  },

  async url({ tab } = {}) {
    const p = await getPage(tab);
    return { url: p.url() };
  },

  async title({ tab } = {}) {
    const p = await getPage(tab);
    return { title: await p.title() };
  },

  async evaluate({ script, tab }) {
    const p = await getPage(tab);
    const result = await p.evaluate(script);
    return { result };
  },

  async cdp({ method, params = {}, tab }) {
    const allowlist = await getAllowlist();
    if (!allowlist[method]) {
      return {
        error: `CDP method '${method}' not in allowlist.`,
        hint: `Add to bin/cdp-allowlist.json: { "${method}": "justification" }`,
        allowed: Object.keys(allowlist),
      };
    }
    const p = await getPage(tab);
    const client = await p.context().newCDPSession(p);
    try {
      const result = await client.send(method, params);
      return { result };
    } finally {
      await client.detach().catch(() => {});
    }
  },

  // ── Tabs ──────────────────────────────────────────────────────────────────

  async new_tab({ name } = {}) {
    const tabName = name || `tab-${Date.now()}`;
    activeTab = tabName;
    await getPage(tabName);
    return { tab: tabName, active: true };
  },

  async switch_tab({ name }) {
    if (!name) return { error: 'name required' };
    activeTab = name;
    const p = await getPage(name);
    return { tab: name, url: p.url() };
  },

  async close_tab({ name } = {}) {
    const t = name || activeTab;
    if (pages.has(t)) {
      try { await pages.get(t).close(); } catch {}
      pages.delete(t);
    }
    if (activeTab === t) activeTab = [...pages.keys()][0] || 'main';
    return { closed: t };
  },

  async tabs() {
    const list = [];
    for (const [name, p] of pages) {
      list.push({ name, url: p.isClosed() ? null : p.url(), active: name === activeTab });
    }
    return { tabs: list };
  },

  // ── Handoff / resume ──────────────────────────────────────────────────────

  async handoff({ tab } = {}) {
    const currentUrl = pages.has(tab || activeTab)
      ? pages.get(tab || activeTab).url() : null;
    if (browser) { await browser.close(); browser = null; pages.clear(); }
    headed = true;
    await getBrowser();
    const p = await getPage();
    if (currentUrl && currentUrl !== 'about:blank') {
      await p.goto(currentUrl, { waitUntil: 'domcontentloaded' }).catch(() => {});
    }
    return {
      mode: 'headed',
      url: currentUrl,
      message: 'Browser is now visible. Complete the manual step, then run: ayb resume',
    };
  },

  async resume({ tab } = {}) {
    headed = false;
    const p = await getPage(tab);
    return {
      mode: 'headless',
      url: p.url(),
      title: await p.title(),
      message: 'Headless control resumed.',
    };
  },

  // ── Domain skills ─────────────────────────────────────────────────────────

  async domain_skill({ action, note, hostname: h, tab } = {}) {
    if (action === 'save') {
      const p = pages.get(tab || activeTab);
      let hostname = h;
      if (!hostname && p && !p.isClosed()) {
        try { hostname = new URL(p.url()).hostname; } catch {}
      }
      if (!hostname) return { error: 'No active page or hostname provided' };
      const existing = await dsRead(hostname) || { hostname, uses: 0 };
      const skill = { ...existing, note, status: 'quarantined', updated: new Date().toISOString() };
      await dsWrite(hostname, skill);
      return { saved: hostname, status: 'quarantined', note };
    }
    if (action === 'promote') {
      if (!h) return { error: 'hostname required' };
      const skill = await dsRead(h);
      if (!skill) return { error: `No domain skill for ${h}` };
      skill.status = 'active';
      await dsWrite(h, skill);
      return { promoted: h, status: 'active' };
    }
    if (action === 'list') {
      try {
        const files = await fs.promises.readdir(DS_DIR);
        const skills = await Promise.all(
          files.filter(f => f.endsWith('.json')).map(async f => {
            const d = JSON.parse(await fs.promises.readFile(path.join(DS_DIR, f), 'utf8'));
            return { hostname: d.hostname, status: d.status, uses: d.uses || 0, note: d.note };
          })
        );
        return { skills };
      } catch { return { skills: [] }; }
    }
    return { error: `Unknown action: ${action}. Use: save | promote | list` };
  },

  // ── Status / lifecycle ────────────────────────────────────────────────────

  async status() {
    return {
      running: true,
      headed,
      pid: process.pid,
      activeTab,
      tabs: [...pages.entries()].map(([name, p]) => ({
        name, url: p.isClosed() ? null : p.url(), active: name === activeTab,
      })),
      stealth: chromium?.constructor?.name !== 'Playwright',
    };
  },

  async stop() {
    await cleanup();
    setImmediate(() => process.exit(0));
    return { stopped: true };
  },
};

// ── HTTP Server ──────────────────────────────────────────────────────────────

async function start() {
  const server = http.createServer(async (req, res) => {
    resetIdle();

    if (req.headers['authorization'] !== `Bearer ${TOKEN}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized' }));
      return;
    }

    if (req.method !== 'POST') {
      res.writeHead(405, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'POST only' }));
      return;
    }

    let body = '';
    req.on('data', c => body += c);
    req.on('end', async () => {
      let parsed;
      try { parsed = JSON.parse(body || '{}'); }
      catch { res.writeHead(400); res.end(JSON.stringify({ error: 'Invalid JSON' })); return; }

      const { command, args = {} } = parsed;
      const handler = cmd[command];

      if (!handler) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          error: `Unknown command: ${command}`,
          available: Object.keys(cmd),
        }));
        return;
      }

      try {
        const result = await handler.call(cmd, args);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result ?? {}));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const state = { port, token: TOKEN, pid: process.pid, started: new Date().toISOString() };
  await fs.promises.mkdir(path.dirname(STATE_FILE), { recursive: true });
  await fs.promises.writeFile(STATE_FILE, JSON.stringify(state, null, 2));

  console.error(`[ayb] daemon ready → port ${port}  pid ${process.pid}`);

  resetIdle();

  process.on('SIGTERM', async () => { await cleanup(); process.exit(0); });
  process.on('SIGINT',  async () => { await cleanup(); process.exit(0); });
  process.on('exit', () => { try { fs.unlinkSync(STATE_FILE); } catch {} });
}

start().catch(err => {
  console.error('[ayb] startup failed:', err.message);
  process.exit(1);
});
