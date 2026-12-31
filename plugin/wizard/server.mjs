#!/usr/bin/env node
// The install wizard's walk step (IN-7, docs/WIZARD.md → Walk; Q37: no AI in the page).
//   node plugin/wizard/server.mjs --target <repo> [--port 4317]
// Claude Code, in the terminal, has already read the repo and written two files into it:
//   <repo>/harness/assessment.json  what it found (stage 1) and which level-table rows fire
//   <repo>/harness/choices.json     its pre-ticks (stage 2), choices.json version 2
// This server shows them as stages 3–4 (the board and Confirm) and, on Install, writes back only
// <repo>/harness/choices.json, after `harness/bin/modules.mjs --choices` passes on it. Nothing else in
// the repo is written. Then the owner goes back to the terminal, where Claude Code installs from the file.
// Listens on 127.0.0.1 only. No dependencies.
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const TARGET = opt('--target', null) && path.resolve(opt('--target'));
const PORT = Number(opt('--port', 4317));
if (!TARGET || !existsSync(TARGET)) { console.error('usage: server.mjs --target <repo> [--port 4317]'); process.exit(2); }

const HARNESS = path.join(TARGET, 'harness');
const CHOICES = path.join(HARNESS, 'choices.json');
const ASSESS = path.join(HARNESS, 'assessment.json');
const MODULES = path.join(ROOT, 'plugin', 'modules');

function manifests() {
  return readdirSync(MODULES).sort()
    .filter((d) => existsSync(path.join(MODULES, d, 'module.json')))
    .map((d) => JSON.parse(readFileSync(path.join(MODULES, d, 'module.json'), 'utf8')));
}
const readJson = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null);

// The same check the terminal picker's file goes through (IN-2). Run on a temp copy first, so a
// file that fails never replaces the one on disk.
function check(choices) {
  const dir = mkdtempSync(path.join(tmpdir(), 'wizard-'));
  const f = path.join(dir, 'choices.json');
  writeFileSync(f, JSON.stringify(choices, null, 2) + '\n');
  const r = spawnSync(process.execPath, [path.join(ROOT, 'harness/bin/modules.mjs'), '--choices', f], { encoding: 'utf8' });
  rmSync(dir, { recursive: true, force: true });
  return { ok: r.status === 0, out: (r.stdout + r.stderr).trim() };
}

function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}

const server = createServer((req, res) => {
  // Same-origin only: a page on another site can't post here (no CORS headers are sent, and a
  // cross-site form post is refused by the Origin check).
  const origin = req.headers.origin;
  if (origin && origin !== `http://127.0.0.1:${server.address().port}`) return send(res, 403, { error: 'other origin' });
  try {
    if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
      return send(res, 200, readFileSync(path.join(HERE, 'index.html'), 'utf8'), 'text/html; charset=utf-8');
    }
    if (req.method === 'GET' && req.url === '/api/state') {
      return send(res, 200, {
        target: TARGET.replace(process.env.HOME || '\0', '~'),
        today: new Date().toISOString().slice(0, 10),
        modules: manifests(),
        assessment: readJson(ASSESS),
        choices: readJson(CHOICES),
      });
    }
    if (req.method === 'POST' && req.url === '/api/choices') {
      let body = '';
      req.on('data', (d) => { body += d; if (body.length > 256e3) req.destroy(); });
      req.on('end', () => {
        let ch;
        try { ch = JSON.parse(body); } catch { return send(res, 400, { ok: false, out: 'not JSON' }); }
        if (ch?.version !== 2) return send(res, 400, { ok: false, out: 'only choices.json version 2 is written' });
        const r = check(ch);
        if (!r.ok) return send(res, 422, r);
        if (!existsSync(HARNESS)) return send(res, 409, { ok: false, out: `no ${HARNESS}: Claude Code writes it first` });
        const tmp = CHOICES + '.tmp';
        writeFileSync(tmp, JSON.stringify(ch, null, 2) + '\n');
        renameSync(tmp, CHOICES);
        return send(res, 200, { ok: true, out: r.out, file: 'harness/choices.json' });
      });
      return;
    }
    send(res, 404, { error: 'not found' });
  } catch (e) {
    send(res, 500, { error: e.message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  // The first line is read by the check (test/run.mjs) to find the port.
  console.log(`wizard: http://127.0.0.1:${server.address().port}/  target ${TARGET}`);
});
