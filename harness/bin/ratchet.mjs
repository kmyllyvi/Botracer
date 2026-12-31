#!/usr/bin/env node
// Ratchet (INSTALL.md Step 2, item 2; row I). Today's findings are known debt; only new ones block.
//   node harness/bin/ratchet.mjs           compare against harness/ratchet-baseline.json
//   node harness/bin/ratchet.mjs --freeze  write today's findings as the baseline
// Lists findings with shellcheck (the shell scripts) and `node --check` (the Node scripts, pass/fail
// only). Python has no linter on this machine: not covered, said in RUNBOOK.md. Fails closed.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASELINE = path.join(ROOT, 'harness/ratchet-baseline.json');
const SKIP = new Set(['.git', 'node_modules', 'private', '.venv', '__pycache__', '.playwright-mcp', 'preview', 'component-map', '.worktrees']);

function walk(dir, re, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, re, out);
    else if (re.test(name)) out.push(path.relative(ROOT, p));
  }
  return out;
}

// Findings keyed by file and rule, counted: line numbers move, counts don't.
function findings() {
  const counts = {};
  const add = (key) => { counts[key] = (counts[key] ?? 0) + 1; };
  const sh = walk(ROOT, /\.sh$/);
  if (sh.length) {
    const r = spawnSync('shellcheck', ['-f', 'json', ...sh], { cwd: ROOT, encoding: 'utf8' });
    if (r.error) { console.error(`ratchet: shellcheck not runnable (${r.error.code}): refusing to pass`); process.exit(1); }
    for (const f of JSON.parse(r.stdout || '[]')) add(`${f.file} SC${f.code}`);
  }
  for (const f of walk(ROOT, /\.mjs$/)) {
    const r = spawnSync(process.execPath, ['--check', f], { cwd: ROOT, encoding: 'utf8' });
    if (r.status !== 0) add(`${f} node-check`);
  }
  return counts;
}

const now = findings();
if (process.argv.includes('--freeze')) {
  writeFileSync(BASELINE, `${JSON.stringify({ frozenOn: new Date().toISOString().slice(0, 10), findings: now }, null, 2)}\n`);
  const total = Object.values(now).reduce((a, b) => a + b, 0);
  console.log(`ratchet: frozen ${total} findings as known debt`);
  process.exit(0);
}
if (!existsSync(BASELINE)) { console.error('ratchet: no baseline: run with --freeze first'); process.exit(1); }
const base = JSON.parse(readFileSync(BASELINE, 'utf8')).findings;
const worse = Object.entries(now).filter(([k, n]) => n > (base[k] ?? 0));
for (const [k, n] of worse) console.log(`RED   new finding: ${k} (${n}, known ${base[k] ?? 0})`);
const fixed = Object.entries(base).filter(([k, n]) => (now[k] ?? 0) < n).length;
console.log(`ratchet: ${worse.length ? `${worse.length} new` : 'no new findings'}${fixed ? `, ${fixed} known fixed (refreeze to lock in)` : ''}`);
process.exit(worse.length ? 1 : 0);
