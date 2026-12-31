#!/usr/bin/env node
// Proof for the Evidence report (card `evidence`): evidence.mjs on a throw-away git repo with two
// months of commits, run-log lines, a backlog and a status ledger. Real files, real git, the shipped
// copy from template/harness/bin/ run as an install would; no mocks.
//   node harness/test/parts/evidence.mjs [filter]
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0;
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-evidence-'));
  made.push(d);
  for (const [f, v] of Object.entries(files)) put(d, f, v);
  return d;
}
const put = (d, f, v) => { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`); };
const script = (name, cwd, a = [], env = {}) => new Promise((resolve) => {
  mkdirSync(path.join(cwd, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, name), path.join(cwd, 'harness/bin', name));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(cwd, 'harness/bin/backlog.mjs'));   // the door (H13)
  const p = spawn(process.execPath, [path.join('harness/bin', name), ...a], { cwd, env: { ...ENV, ALERT_WEBHOOK: '', OPS_LOG: '', ...env } });
  let out = ''; p.stdout.on('data', (b) => { out += b; }); p.stderr.on('data', (b) => { out += b; });
  const t = setTimeout(() => p.kill(), 60000);
  p.on('close', (code) => { clearTimeout(t); resolve({ code, out }); });
});
async function check(name, fn, expect) {
  if (only && !name.includes(only)) return;
  let r;
  try { r = await fn(); } catch (e) { r = { code: 'threw', out: e.stack }; }
  ran++;
  const why = [];
  if (expect.code !== undefined && r.code !== expect.code) why.push(`exit ${r.code}, wanted ${expect.code}`);
  for (const m of [].concat(expect.match || [])) if (!m.test(r.out)) why.push(`output lacks ${m}`);
  for (const m of [].concat(expect.not || [])) if (m.test(r.out)) why.push(`output has ${m}`);
  if (why.length) { bad++; console.log(`RED   ${name}: ${why.join('; ')}\n${String(r.out).split('\n').map((l) => `      ${l}`).join('\n')}`); }
  else console.log(`green ${name}`);
}
const jsonl = (xs) => `${xs.map((x) => JSON.stringify(x)).join('\n')}\n`;
const git = (d, when, ...a) => execFileSync('git', a, { cwd: d, stdio: 'ignore', env: { ...ENV, GIT_AUTHOR_DATE: `${when}T12:00:00Z`, GIT_COMMITTER_DATE: `${when}T12:00:00Z` } });

// Two months: October 2026 (before) and November 2026 (after).
// Before: 2 commits, 0 fix, 0 skip ci; cost 0.50 + 1.00 = $1.50 over 2 calls; 1 error; 1 alert (delivered);
//   2 approvals, 10 + 5 = 15 min; 1 red gate; 0 T- items; 0 bypass; 0 false positive.
// After: 3 commits (1 fix, 1 "[skip ci]"); cost 1.00 + 1.25 + 1.75 = $4.00 over 3 calls; 3 errors (2 type
//   error + 1 at level error; the alert at level error is not one); 2 alerts (0 delivered); 1 approval
//   asked (20 min) and 1 skipped; regressions 2 red gates (1 more red is a false positive) + 1 T- item = 3;
//   1 bypass line + 1 bypassed gate = 2; 1 false positive.
function history(extra = {}) {
  const d = repo();
  git(d, '2026-10-01', 'init', '-q'); git(d, '2026-10-01', 'config', 'user.email', 'e@example.invalid'); git(d, '2026-10-01', 'config', 'user.name', 'e');
  const commit = (when, msg, f) => { put(d, f, `${msg}\n`); git(d, when, 'add', '-A'); git(d, when, 'commit', '-q', '-m', msg); };
  commit('2026-10-03', 'feat: the cart', 'src/cart.js');
  commit('2026-10-20', 'feat: checkout', 'src/checkout.js');
  commit('2026-11-02', 'feat: refunds', 'src/refund.js');
  commit('2026-11-10', 'fix(cart): totals round half up', 'src/cart.js');
  commit('2026-11-21', 'docs: readme [skip ci]', 'README.md');
  put(d, 'harness/ops.json', { log: 'logs/ops.jsonl' });
  put(d, 'logs/ops.jsonl', jsonl([
    { time: '2026-10-05T10:00:00Z', type: 'cost', step: 'draft', costUsd: 0.5 },
    { time: '2026-10-06T10:00:00Z', type: 'cost', step: 'draft', costUsd: 1.0 },
    { time: '2026-10-07T10:00:00Z', type: 'error', level: 'error', step: 'checkout', message: 'boom' },
    { time: '2026-10-08T10:00:00Z', type: 'alert', level: 'error', step: 'pulse', message: 'down', delivered: true },
    { time: '2026-10-09T10:00:00Z', type: 'approval', kind: 'release', run: 'r1', result: 'as-is', minutes: 10 },
    { time: '2026-10-10T10:00:00Z', type: 'approval', kind: 'release', run: 'r2', result: 'changed', minutes: 5 },
    { time: '2026-10-11T10:00:00Z', type: 'gate', gate: 'unit', ok: false, bypassed: false, falsePositive: false },
    { time: '2026-11-03T10:00:00Z', type: 'cost', step: 'draft', costUsd: 1.0 },
    { time: '2026-11-04T10:00:00Z', type: 'cost', step: 'draft', costUsd: 1.25 },
    { time: '2026-11-05T10:00:00Z', type: 'cost', step: 'review', costUsd: 1.75 },
    { time: '2026-11-06T10:00:00Z', type: 'error', level: 'error', step: 'checkout', message: 'a' },
    { time: '2026-11-07T10:00:00Z', type: 'error', level: 'error', step: 'checkout', message: 'b' },
    { time: '2026-11-07T11:00:00Z', level: 'error', step: 'mail', message: 'smtp refused' },
    { time: '2026-11-08T10:00:00Z', type: 'alert', level: 'error', step: 'pulse', message: 'down', delivered: false },
    { time: '2026-11-08T11:00:00Z', type: 'alert', level: 'error', step: 'pulse', message: 'down', delivered: false },
    { time: '2026-11-09T10:00:00Z', type: 'approval', kind: 'release', run: 'r3', result: 'as-is', minutes: 20 },
    { time: '2026-11-09T11:00:00Z', type: 'approval', kind: 'release', run: 'r4', skipped: true },
    { time: '2026-11-10T10:00:00Z', type: 'gate', gate: 'unit', ok: false },
    { time: '2026-11-11T10:00:00Z', type: 'gate', gate: 'unit', ok: false },
    { time: '2026-11-12T10:00:00Z', type: 'gate', gate: 'lint', ok: false, falsePositive: true },
    { time: '2026-11-13T10:00:00Z', type: 'gate', gate: 'unit', ok: true, bypassed: true },
    { time: '2026-11-14T10:00:00Z', type: 'bypass', gate: 'hook', why: 'hotfix' },
    { time: '2026-12-01T10:00:00Z', type: 'cost', step: 'draft', costUsd: 9 },
  ]));
  put(d, 'backlog.md', '# Backlog\n\n# Harden\n\n## [ ] T-0a1b2c3d. Test fails: totals\n- **why**: failed in cart.test.js (seen 2026-11-15, from results/a.xml)\n\n## [x] T-0e0e0e0e. Test fails: old\n- **why**: failed in x (seen 2026-09-02, from results/a.xml)\n');
  put(d, 'STATUS.md', '# Status\n\n| date (UTC) | event | gates | lessons | backlog open | backlog done |\n|---|---|---|---|---|---|\n| 2026-10-02 08:00 | start | 3 of 4 | 1 (0 gated) | 9 | 2 |\n| 2026-10-28 08:00 | oct | 4 of 4 | 2 (1 gated) | 7 | 5 |\n| 2026-11-29 08:00 | nov | 4 of 4 | 4 (3 gated) | 5 | 9 |\n');
  for (const [f, v] of Object.entries(extra)) put(d, f, v);
  return d;
}
const M = ['--month', '2026-11'];
const row = (name, b, a) => new RegExp(`\\| ${name.replace(/[()]/g, '\\$&')} \\| ${b.replace(/[$()]/g, '\\$&')} \\| ${a.replace(/[$()]/g, '\\$&')} \\|`);

await check('evidence: model spend, before and after, from the run log\'s cost lines', () => script('evidence.mjs', history(), M), { code: 0, match: [row('Model spend', '$1.50 over 2 calls', '$4.00 over 3 calls'), /# Evidence report 2026-11/, /2026-11 \(after\) against 2026-10 \(before\)/], not: /\$13/ });
await check('evidence: errors count error lines and level-error lines, not alerts', () => script('evidence.mjs', history(), M), { code: 0, match: row('Errors', '1', '3') });
await check('evidence: alerts, and how many reached a person', () => script('evidence.mjs', history(), M), { code: 0, match: row('Alerts', '1 (1 reached a person)', '2 (0 reached a person)') });
await check('evidence: manual effort is the approvals a person made, not the skipped ones', () => script('evidence.mjs', history(), M), { code: 0, match: row('Manual effort: approvals', '2 by a person, 15 min', '1 by a person, 20 min') });
await check('evidence: regressions caught are true reds plus filed test failures', () => script('evidence.mjs', history(), M), { code: 0, match: [row('Regressions caught', '1', '3'), /test failures filed \(T- items/] });
await check('evidence: bypasses and false positives from the run log', () => script('evidence.mjs', history(), M), { code: 0, match: [row('Bypasses', '0', '2'), row('False positives', '0', '1')] });
await check('evidence: changes, fixes and skipped CI from git history', () => script('evidence.mjs', history(), M), { code: 0, match: [row('Changes', '2', '3'), row('Fix commits', '0', '1'), row('Commits that skipped CI', '0', '1')] });
await check('evidence: the status ledger at each month\'s last row', () => script('evidence.mjs', history(), M), { code: 0, match: [row('Status: lessons', '2 (1 gated)', '4 (3 gated)'), row('Status: backlog done', '5', '9')] });
await check('evidence: writes harness/dashboard/evidence-YYYY-MM.md with the date it was written', async () => {
  const d = history(); const r = await script('evidence.mjs', d, M);
  const f = path.join(d, 'harness/dashboard/evidence-2026-11.md');
  return { code: r.code, out: `${r.out}\nFILE:${existsSync(f) ? readFileSync(f, 'utf8') : 'missing'}` };
}, { code: 0, match: [/FILE:# Evidence report 2026-11/, new RegExp(`Written ${new Date().toISOString().slice(0, 10)}`), /written to harness\/dashboard\/evidence-2026-11\.md/] });
await check('evidence: with no run log every run-log measure says not measured, never 0', () => script('evidence.mjs', history({ 'harness/ops.json': {} }), M),
  { code: 0, match: [/\| Model spend \| not measured \| not measured \| no run log/, /\| Errors \| not measured \| not measured \|/, /\| Bypasses \| not measured \| not measured \|/, row('Changes', '2', '3')], not: /\| Model spend \| \$0/ });
await check('evidence: a log with no bypass or false-positive lines says nothing logs them', () => script('evidence.mjs', history({ 'logs/ops.jsonl': jsonl([{ time: '2026-11-03T10:00:00Z', type: 'cost', step: 'x', costUsd: 1 }]) }), M),
  { code: 0, match: [/\| Bypasses \| not measured \| not measured \| nothing logs a check someone went past/, /\| False positives \| not measured/, /\| Errors \| not measured .*no line has a level/, row('Model spend', '$0.00 over 0 calls', '$1.00 over 1 call')] });
await check('evidence: a month with zero of a measured thing is 0, not not-measured', () => script('evidence.mjs', history(), ['--month', '2026-12']), { code: 0, match: [row('Errors', '3', '0'), row('Model spend', '$4.00 over 3 calls', '$9.00 over 1 call')] });
await check('evidence: --month that is not a month is red', () => script('evidence.mjs', history(), ['--month', 'November']), { code: 1, match: /--month wants YYYY-MM/ });
await check('evidence: --fresh with no report is red', () => script('evidence.mjs', history(), ['--fresh']), { code: 1, match: /no evidence report yet/ });
await check('evidence: --fresh right after a report says 0 days and logs the KPI', async () => {
  const d = history(); await script('evidence.mjs', d, M); const r = await script('evidence.mjs', d, ['--fresh']);
  const k = readFileSync(path.join(d, 'logs/ops.jsonl'), 'utf8').split('\n').filter((l) => l.includes('"kpi"')).pop();
  return { code: r.code, out: `${r.out}\n${k}` };
}, { code: 0, match: [/KPI evidence-fresh: the newest report \(evidence-2026-11\.md\) is 0 days old/, /"kpi":"evidence-fresh","value":0/] });
await check('evidence: --fresh with a report older than 31 days is red', () => script('evidence.mjs', history({ 'harness/dashboard/evidence-2026-09.md': '# Evidence report 2026-09\n\nWritten 2026-10-01 by harness/bin/evidence.mjs.\n' }), ['--fresh', '--days', '31']),
  { code: 1, match: [/evidence-2026-09\.md\) is \d+ days old/, /older than 31 days/] });

for (const d of made) rmSync(d, { recursive: true, force: true });
console.log(bad ? `evidence: ${bad} of ${ran} red` : `evidence: all ${ran} green`);
process.exit(bad ? 1 : 0);
