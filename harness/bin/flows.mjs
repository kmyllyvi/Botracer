#!/usr/bin/env node
// Scripted flows (QA module, card `flows`; docs/QA-MODULE.md). Runs the fixed end-to-end flows
// (tests/flows/, Playwright) against a running app, after a deploy and on a schedule, and hands
// each red to test-failure triage. Shipped to installs as it is (INSTALL.md G13).
//   node harness/bin/flows.mjs           run the flows; reds are shown, nothing is filed (dry run)
//   node harness/bin/flows.mjs --file    the same, then each red is filed by testtriage.mjs --write
// Settings: harness/qa.json → "flows": { baseUrl, command, results, limitSeconds }.
//   baseUrl   where the app runs (passed to the flows as FLOWS_BASE_URL); required
//   command   default "npx playwright test -c tests/flows"
//   results   the JUnit file the run writes; default test-results/flows/junit.xml
// Only results written by this run are read, so a stale file never passes for a fresh run.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const file = process.argv.includes('--file');
const say = (s) => console.log(`flows: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };

let cfg;
try { cfg = JSON.parse(readFileSync(path.join(ROOT, 'harness/qa.json'), 'utf8')).flows; } catch { die('no readable harness/qa.json. To fix: add a "flows" entry (docs/QA-MODULE.md), or untick Scripted flows'); }
if (!cfg) die('harness/qa.json has no "flows" entry');
const base = process.env.FLOWS_BASE_URL || cfg.baseUrl;
if (!base) die('no "baseUrl" in harness/qa.json → flows: the flows need a running app to test. To fix: set it to where the app runs after a deploy');
const command = cfg.command || 'npx playwright test -c tests/flows';
const results = cfg.results || 'test-results/flows/junit.xml';
const limit = Number(cfg.limitSeconds) > 0 ? Number(cfg.limitSeconds) : 600;

const t0 = Date.now();
const r = spawnSync(command, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: limit * 1000, killSignal: 'SIGKILL', env: { ...process.env, FLOWS_BASE_URL: base } });
const secs = ((Date.now() - t0) / 1000).toFixed(1);
const tail = `${r.stdout || ''}${r.stderr || ''}`.trim().split('\n').slice(-12).join('\n');
const abs = path.join(ROOT, results);
const fresh = existsSync(abs) && statSync(abs).mtimeMs >= t0 - 1000;

if (r.status === 0 && fresh) { say(`green in ${secs}s against ${base}`); process.exit(0); }
if (tail) console.log(tail);
if (r.status === null) say(`ran past ${limit}s and was stopped`);
if (!fresh) die(`the run wrote no results at ${results}${r.status === 0 ? '' : ` (exit ${r.status})`}: the flows didn't run. Is the app up at ${base}, and is Playwright installed (npm i -D @playwright/test; npx playwright install chromium)?`);

// Red with results: hand them to test-failure triage.
const triage = path.join(ROOT, 'harness/bin/testtriage.mjs');
if (!existsSync(triage)) die(`red in ${secs}s; test-failure triage isn't installed, so the reds stay here`);
const t = spawnSync(process.execPath, [triage, results, ...(file ? ['--write'] : [])], { cwd: ROOT, encoding: 'utf8' });
console.log(`${t.stdout || ''}${t.stderr || ''}`.trim());
die(`red in ${secs}s against ${base}; ${file ? 'new reds filed for triage' : 'dry run, nothing filed (--file files them)'}`);
