#!/usr/bin/env node
// The smoke gate (QA module, card `smoke`; docs/QA-MODULE.md). The only release gate: a short set
// of checks that must pass. Everything else warns. Shipped to installs as it is (INSTALL.md G13).
//   node harness/bin/smoke.mjs            run the smoke command; red if it fails or runs too long
//   node harness/bin/smoke.mjs --full     then the whole suite too: its reds only warn
// Settings: harness/qa.json → "smoke": { command, suite, limitSeconds, parked: [{test, by, fixBy, why}] }.
// A parked test was taken out of the smoke set by a person; past its fixBy date the gate is red
// until it is back in the set or parked again with a new date. No smoke command yet: runs the
// suite as the gate and says so (the install's first Harden item picks the smoke tests).
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const qaFile = path.join(ROOT, 'harness/qa.json');
const out = (s) => console.log(s);
const die = (s) => { out(`smoke: RED: ${s}`); process.exit(1); };

if (!existsSync(qaFile)) die('no harness/qa.json. To fix: add a "smoke" entry (docs/QA-MODULE.md), or untick the Smoke gate');
let cfg;
try { cfg = JSON.parse(readFileSync(qaFile, 'utf8')).smoke; } catch (e) { die(`harness/qa.json isn't readable JSON (${e.message})`); }
if (!cfg) die('harness/qa.json has no "smoke" entry');

const today = new Date().toISOString().slice(0, 10);
const parked = Array.isArray(cfg.parked) ? cfg.parked : [];
const bad = parked.filter((p) => !p.test || !p.by || !/^\d{4}-\d{2}-\d{2}$/.test(p.fixBy || '') || !p.why);
if (bad.length) die(`a parked entry needs test, by, why and fixBy (YYYY-MM-DD): ${JSON.stringify(bad[0])}`);
const late = parked.filter((p) => p.fixBy < today);
if (late.length) die(`parked past its fix-by date: ${late.map((p) => `"${p.test}" (${p.by}, fix by ${p.fixBy})`).join('; ')}. To fix: put it back in the smoke set, or park it again with a new date and reason`);

const limit = Number(cfg.limitSeconds) > 0 ? Number(cfg.limitSeconds) : 120;
const gate = cfg.command || cfg.suite;
if (!gate) die('harness/qa.json "smoke" has neither "command" nor "suite"');
if (!cfg.command) out('smoke: note: no smoke set yet, so the whole suite is the gate. To fix: pick the smoke tests and set "command"');

function run(cmd, seconds) {
  const t0 = Date.now();
  const r = spawnSync(cmd, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: seconds ? seconds * 1000 : undefined, killSignal: 'SIGKILL' });
  return { code: r.status, timedOut: r.error?.code === 'ETIMEDOUT' || (r.status === null && r.signal === 'SIGKILL'), secs: (Date.now() - t0) / 1000, tail: `${r.stdout || ''}${r.stderr || ''}`.trim().split('\n').slice(-8).join('\n') };
}

const s = run(gate, limit);
if (s.timedOut) die(`"${gate}" ran past ${limit}s; the smoke set must stay short. To fix: move slow tests out of it`);
if (s.code !== 0) { out(s.tail); die(`"${gate}" failed (exit ${s.code}) in ${s.secs.toFixed(1)}s`); }
out(`smoke: green in ${s.secs.toFixed(1)}s ("${gate}")${parked.length ? `; ${parked.length} parked, next fix-by ${parked.map((p) => p.fixBy).sort()[0]}` : ''}`);

if (args.includes('--full') && cfg.command && cfg.suite) {
  const f = run(cfg.suite, 0);
  if (f.code !== 0) { out(f.tail); out(`smoke: warn: the full suite ("${cfg.suite}") has reds; they don't block. Test-failure triage files them`); }
  else out(`smoke: full suite green in ${f.secs.toFixed(1)}s`);
}
