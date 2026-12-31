#!/usr/bin/env node
// Miss rate per gate (Insight module, card `miss-rate`). Next to bypasses: what each gate lets
// through. Every escaped defect (a bug fixed later, found by escaped.mjs) is put in the category of
// the gate that should have caught it, by the files it touched, and counted against how many changes
// that gate saw. Shipped to installs as it is; Node only.
//   node harness/bin/missrate.mjs [--since "180 days ago"]   per gate: changes, escapes, miss rate
// Settings: harness/ops.json → missRate:
//   gates: [{ name, files: "<regex over a changed file's path>" }]   each gate and the code it guards
//   since: "180 days ago"                                             the window (git's words or a date)
// Escaped defects: the "Escaped:" rows escaped.mjs --write put in harness/LESSONS.md, and the ones it
// would add now (harness/bin/escaped.mjs, run as a dry run when it is there), by the fix's date.
// Changes a gate saw: its "gate" lines in the run log (OPS_LOG, else ops.json → log; { type: "gate",
// gate: <name> }) when it logs them, else the commits in the window that touched its files.
// The KPI gate-miss-rate (all escapes over all changes the gates saw) is printed and logged to the run
// log as type "kpi". No settings, or no gates, is red: an unmeasured gate isn't a perfect one.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const say = (s) => console.log(`miss-rate: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const ops = readJson('harness/ops.json') || {};
const cfg = ops.missRate;
if (!cfg) die('no missRate settings: add "missRate": { "gates": [{ "name", "files" }] } to harness/ops.json');
const gates = (cfg.gates || []).filter((g) => g && g.name);
if (!gates.length) die('missRate.gates in harness/ops.json lists no gate: name each gate and the files it guards');
for (const g of gates) { try { g.re = new RegExp(g.files || '.'); } catch { die(`gate "${g.name}": files is not a valid pattern (${g.files})`); } }
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : ops.log ? path.resolve(ROOT, ops.log) : null;
const runLog = LOG && existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : [];
const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });

const since = opt('--since', cfg.since || '180 days ago');
const log = git('log', `--since=${since}`, '--no-merges', '--name-only', '--format=@@%h%x09%ad', '--date=short');
if (log.status !== 0) die('not a git repository with history: no changes to count');
const commits = [];
for (const line of log.stdout.split('\n')) {
  if (line.startsWith('@@')) { const [hash, date] = line.slice(2).split('\t'); commits.push({ hash, date, files: [] }); } else if (line.trim() && commits.length) commits.at(-1).files.push(line.trim());
}
// The window's first day: the date given, else the oldest commit git put in the window.
const startDay = /^\d{4}-\d{2}-\d{2}$/.test(since) ? since : (commits.at(-1)?.date || new Date().toISOString().slice(0, 10));

// ── Escaped defects ────────────────────────────────────────────────────────────
const escapes = new Map();
const lessons = existsSync(path.join(ROOT, 'harness/LESSONS.md')) ? readFileSync(path.join(ROOT, 'harness/LESSONS.md'), 'utf8') : '';
for (const m of lessons.matchAll(/^\|\s*(\d{4}-\d{2}-\d{2})\s*\|\s*Escaped: "(.*?)" \(fix ([0-9a-f]+)\) fixed code that came in with [0-9a-f]+ ".*?" in (.+?), past the checks/gm)) {
  escapes.set(m[3], { date: m[1], subject: m[2], sha: m[3], files: m[4].split(', ').map((f) => f.trim()), from: 'lessons' });
}
const ESC = path.join(ROOT, 'harness/bin/escaped.mjs');
if (existsSync(ESC)) {
  const r = spawnSync(process.execPath, [ESC, '--since', since, '--max', '1000'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
  for (const m of (r.stdout || '').matchAll(/^ {2}([0-9a-f]+) (\d{4}-\d{2}-\d{2}) "(.*)" fixes code from [0-9a-f]+ ".*" \((.+)\); /gm)) {
    if (!escapes.has(m[1])) escapes.set(m[1], { date: m[2], subject: m[3], sha: m[1], files: m[4].split(', '), from: 'script' });
  }
}
const inWindow = [...escapes.values()].filter((e) => e.date >= startDay);

// ── Per gate ───────────────────────────────────────────────────────────────────
const rows = gates.map((g) => {
  const logged = runLog.filter((e) => e.type === 'gate' && e.gate === g.name && String(e.time || '').slice(0, 10) >= startDay);
  const changes = logged.length || commits.filter((c) => c.files.some((f) => g.re.test(f))).length;
  return { name: g.name, re: g.re, changes, source: logged.length ? 'its gate runs in the run log' : 'commits that touched its files', escapes: [] };
});
const uncovered = [];
for (const e of inWindow) {
  const g = rows.find((r) => e.files.some((f) => r.re.test(f)));
  (g ? g.escapes : uncovered).push(e);
}
const pct = (a, b) => (b ? `${(a / b * 100).toFixed(1)}%` : 'n/a');
say(`since ${startDay}: ${inWindow.length} escaped defect${inWindow.length === 1 ? '' : 's'} (${inWindow.filter((e) => e.from === 'lessons').length} from harness/LESSONS.md, ${inWindow.filter((e) => e.from === 'script').length} found now), ${commits.length} commits`);
console.log('  gate | changes | escapes | miss rate | changes counted from');
for (const r of rows) {
  console.log(`  ${r.name} | ${r.changes} | ${r.escapes.length} | ${r.changes ? pct(r.escapes.length, r.changes) : 'saw no changes'} | ${r.source}`);
  for (const e of r.escapes) console.log(`      let through: ${e.sha} ${e.date} "${e.subject}" (${e.files.join(', ')})`);
}
if (uncovered.length) {
  console.log(`  no gate covers ${uncovered.length}:`);
  for (const e of uncovered) console.log(`      ${e.sha} ${e.date} "${e.subject}" (${e.files.join(', ')}): give it a gate, or widen a gate's files`);
}
const seen = rows.reduce((a, r) => a + r.changes, 0), missed = rows.reduce((a, r) => a + r.escapes.length, 0);
const now = seen ? `${missed} let through in ${seen} changes (${pct(missed, seen)})` : 'the gates saw no changes';
say(`KPI gate-miss-rate: ${now}`);
if (LOG) { mkdirSync(path.dirname(LOG), { recursive: true }); appendFileSync(LOG, `${JSON.stringify({ time: new Date().toISOString(), type: 'kpi', kpi: 'gate-miss-rate', value: seen ? Number((missed / seen * 100).toFixed(1)) : null, now })}\n`); }
