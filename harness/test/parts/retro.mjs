#!/usr/bin/env node
// Proof for Review and retro (card `retro`, Q60): retro.mjs on a throw-away git repo with a dated
// history, a backlog that changes over the period, a run log and lessons.
//   node harness/test/parts/retro.mjs
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const made = [];
let bad = 0, ran = 0;
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const put = (d, f, v) => { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`); };
const script = (cwd, a = []) => new Promise((resolve) => {
  mkdirSync(path.join(cwd, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, 'retro.mjs'), path.join(cwd, 'harness/bin/retro.mjs'));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(cwd, 'harness/bin/backlog.mjs'));   // the door (H13)
  const p = spawn(process.execPath, ['harness/bin/retro.mjs', ...a], { cwd, env: { ...ENV, OPS_LOG: '' } });
  let out = ''; p.stdout.on('data', (b) => { out += b; }); p.stderr.on('data', (b) => { out += b; });
  p.on('close', (code) => resolve({ code, out }));
});
async function check(name, fn, expect) {
  ran++; let r;
  try { r = await fn(); } catch (e) { r = { code: 'threw', out: e.stack }; }
  const why = [];
  if (expect.code !== undefined && r.code !== expect.code) why.push(`exit ${r.code}, wanted ${expect.code}`);
  for (const m of [].concat(expect.match || [])) if (!m.test(r.out)) why.push(`output lacks ${m}`);
  for (const m of [].concat(expect.not || [])) if (m.test(r.out)) why.push(`output has ${m}`);
  if (why.length) { bad++; console.log(`RED   ${name}: ${why.join('; ')}\n${String(r.out).split('\n').map((l) => `      ${l}`).join('\n')}`); }
  else console.log(`green ${name}`);
}

// A repo whose history runs 2026-11-20 .. 2026-11-28; the period under test is 11-23 .. 11-29.
function history() {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-retro-')); made.push(d);
  const g = (when, ...a) => execFileSync('git', a, { cwd: d, stdio: 'ignore', env: { ...ENV, GIT_AUTHOR_DATE: `${when}T12:00:00`, GIT_COMMITTER_DATE: `${when}T12:00:00` } });
  g('2026-11-20', 'init', '-q'); g('2026-11-20', 'config', 'user.email', 'r@example.invalid'); g('2026-11-20', 'config', 'user.name', 'r');
  const commit = (when, msg, files) => { for (const [f, v] of Object.entries(files)) put(d, f, v); g(when, 'add', '-A'); g(when, 'commit', '-q', '-m', msg); };
  commit('2026-11-20', 'feat: the cart', { 'backlog.md': '# Backlog\n\n- [ ] Cart totals\n- [x] Login page\n', 'intent.md': '# Intent\n\n## I1. People can buy\n' });
  commit('2026-11-24', 'feat: checkout page', { 'src/checkout.js': '1' });
  commit('2026-11-25', 'fix(cart): totals round half up', { 'backlog.md': '# Backlog\n\n- [x] Cart totals\n- [x] Login page\n' });
  commit('2026-11-26', 'Revert "feat: checkout page"', { 'src/checkout.js': '' });
  commit('2026-11-27', 'chore: tidy', { 'backlog.md': '# Backlog\n\n- [x] Cart totals\n- [ ] Login page\n- [ ] Refunds\n' });
  put(d, 'harness/ops.json', { log: 'logs/ops.jsonl' });
  put(d, 'logs/ops.jsonl', [
    { time: '2026-11-19T10:00:00Z', type: 'alert', step: 'pulse' },
    { time: '2026-11-24T10:00:00Z', type: 'alert', step: 'pulse' },
    { time: '2026-11-25T10:00:00Z', type: 'alert', step: 'watchdog' },
    { time: '2026-11-26T10:00:00Z', type: 'run', event: 'end', helper: 'triage', outcome: 'stalled', why: 'tracker key missing' },
    { time: '2026-11-26T11:00:00Z', type: 'run', event: 'end', helper: 'triage', outcome: 'done', why: 'filed 2' },
  ].map((x) => JSON.stringify(x)).join('\n') + '\n');
  put(d, 'harness/LESSONS.md', '# Lessons\n\n| date | what went wrong | rule |\n|---|---|---|\n| 2026-11-10 | old one | x |\n| 2026-11-26 | a revert without a test | add the test first |\n');
  return d;
}
const P = ['--since', '2026-11-23', '--until', '2026-11-29'];

await check('retro: counts the period\'s commits by kind, and only the period\'s', async () => script(history(), P),
  { code: 0, match: [/\| Commits \| 4 \|/, /\| Features \/ fixes \/ reverts \| 1 \/ 1 \/ 1 \|/, /feat: checkout page/, /fix\(cart\): totals round half up/], not: /feat: the cart \(/ });
await check('retro: the backlog\'s diff gives opened, closed and reopened', async () => script(history(), P),
  { code: 0, match: [/opened \/ closed \/ reopened \| 1 \/ 1 \/ 1 \|/, /Closed in the backlog:\n- Cart totals/, /Reopened: Login page/, /\| Open now \| 2 \|/] });
await check('retro: alerts and helper runs from the run log, within the period', async () => script(history(), P),
  { code: 0, match: [/\| Alerts \| 2 \|/, /1 alert from pulse/, /1 alert from watchdog/, /triage ended stalled: tracker key missing/, /\| Helper runs not done \| 1 of 2 \|/] });
await check('retro: lessons dated in the period, and the goals named', async () => script(history(), P),
  { code: 0, match: [/\| Lessons added \| 1 \|/, /Goals in intent\.md: I1\. People can buy/] });
await check('retro: proposes no lesson itself', async () => script(history(), P),
  { code: 0, match: /\| # \| Lesson \| From .*\n\|---\|---\|---\|---\|---\|\n\n## Next period/ });
await check('retro: a missing source says "not measured", not zero', async () => { const d = history(); rmSync(path.join(d, 'logs'), { recursive: true }); return script(d, P); },
  { code: 0, match: [/\| Alerts \| not measured \| no run log \|/] });
await check('retro: --write saves harness/retros/<end>.md once and never overwrites it', async () => {
  const d = history(); await script(d, [...P, '--write']); put(d, 'harness/retros/2026-11-29.md', 'edited by the agent\n'); const r = await script(d, [...P, '--write']);
  return { code: r.code, out: `${r.out}\n${readFileSync(path.join(d, 'harness/retros/2026-11-29.md'), 'utf8')}` };
}, { code: 0, match: [/already exists; left as it is/, /edited by the agent/] });
await check('retro: a bad period is red', async () => script(history(), ['--since', '2026-11-30', '--until', '2026-11-01']), { code: 1, match: /give the period/ });
await check('retro: not a git repo is red', async () => { const d = mkdtempSync(path.join(tmpdir(), 'botracer-retro-')); made.push(d); return script(d); }, { code: 1, match: /not a git repository/ });

for (const d of made) rmSync(d, { recursive: true, force: true });
console.log(bad ? `retro: ${bad} of ${ran} red` : `retro: all ${ran} green`);
process.exit(bad ? 1 : 0);
