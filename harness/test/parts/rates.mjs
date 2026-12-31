#!/usr/bin/env node
// Proof for the Backlog rates (card `rates`): rates.mjs on a throw-away git repo whose backlog
// file changes week by week, and on tracker exports (JSON and CSV). Real files, real git, the shipped
// copy from template/harness/bin/ run as an install would; no mocks.
//   node harness/test/parts/rates.mjs [filter]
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
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-rates-'));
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

// The backlog's history, weeks starting Monday:
//   week of 11-02: 11-02 A, B open, C already done (3 opened, 1 closed); 11-04 A done (1 closed) → 3 / 2, open 1
//   week of 11-09: 11-10 D, E, F added, B leaves the file → 3 / 1, open 3
//   week of 11-16: 11-17 G, H added, D done → 2 / 1, open 4
//   week of 11-23: 11-24 a T- heading item and I added, E done, A reopened → 3 / 1, open 6
//   week of 11-30 (to --until 2026-11-30): nothing → 0 / 0, open 6
// The last three whole weeks (11-09, 11-16, 11-23) each opened more than they closed: the flag.
function history(file = 'backlog.md', extra = {}) {
  const d = repo(extra);
  git(d, '2026-11-01', 'init', '-q'); git(d, '2026-11-01', 'config', 'user.email', 'r@example.invalid'); git(d, '2026-11-01', 'config', 'user.name', 'r');
  const commit = (when, body) => { put(d, file, `# Backlog\n\n${body}\n`); git(d, when, 'add', '-A'); git(d, when, 'commit', '-q', '-m', `backlog ${when}`); };
  commit('2026-11-02', '- [ ] A cart totals\n- [ ] B login\n- [x] C signup\n  - [ ] a sub-step, not an item');
  commit('2026-11-04', '- [x] A cart totals\n- [ ] B login\n- [x] C signup');
  commit('2026-11-10', '- [x] A cart totals\n- [x] C signup\n- [ ] D refunds\n- [ ] E   Invoices\n- [ ] **F-1: export** to csv');
  commit('2026-11-17', '- [x] A cart totals\n- [x] C signup\n- [x] D refunds\n- [ ] E invoices\n- [ ] **F-1: export** to CSV now\n- [ ] G search\n- [ ] H filters');
  commit('2026-11-24', '- [ ] A cart totals\n- [x] C signup\n- [x] D refunds\n- [x] E invoices\n- [ ] **F-1: export** to CSV now\n- [ ] G search\n- [ ] H filters\n- [ ] I tags\n\n# Harden\n\n## [ ] T-0a0a0a0a. Test fails: totals\n- **why**: failed');
  return d;
}
const U = ['--until', '2026-11-30', '--weeks', '5'];
const wk = (w, o, c, open) => new RegExp(`${w} \\|\\s+${o} \\|\\s+${c} \\| ${open}`);

await check('rates: no backlog file is red, with what to do', () => script('rates.mjs', repo()), { code: 1, match: /no backlog file .* tick Backlog, or pass --export/ });
await check('rates: a backlog with no git history is red', () => script('rates.mjs', repo({ 'backlog.md': '- [ ] a\n' })), { code: 1, match: /not a git repository|no committed history yet/ });
await check('rates: opened and closed per week from the backlog file\'s history', () => script('rates.mjs', history(), U),
  { code: 0, match: [/from the history of backlog\.md \(5 commits\)/, wk('2026-11-02', 3, 2, 1), wk('2026-11-09', 3, 1, 3), wk('2026-11-16', 2, 1, 4), wk('2026-11-23', 3, 1, 6), wk('2026-11-30', 0, 0, 6)] });
await check('rates: an item that leaves the file open counts as closed', () => script('rates.mjs', history(), U), { code: 0, match: wk('2026-11-09', 3, 1, 3) });
await check('rates: a bolded key keeps an item when its words change; spacing and case don\'t matter', () => script('rates.mjs', history(), U), { code: 0, match: wk('2026-11-16', 2, 1, 4) });
await check('rates: the open count\'s trend over the weeks shown', () => script('rates.mjs', history(), U), { code: 0, match: /open went from 1 to 6 \(\+5\)/ });
await check('rates: opened outrunning closed three whole weeks running is flagged', () => script('rates.mjs', history(), U), { code: 0, match: /FLAG: more opened than closed three weeks running \(3 vs 1, 2 vs 1, 3 vs 1\)/ });
await check('rates: no flag when one of the last three whole weeks kept up', () => script('rates.mjs', history(), ['--until', '2026-11-16', '--weeks', '4']), { code: 0, match: [/no flag/, wk('2026-10-26', 0, 0, 0)], not: /FLAG/ });
await check('rates: the backlog where choices.json says it is', () => script('rates.mjs', history('work/todo.md', { 'harness/choices.json': { modules: { intake: { backlog: { files: { backlog: 'work/todo.md' } } } } } }), U), { code: 0, match: [/the history of work\/todo\.md/, wk('2026-11-23', 3, 1, 6)] });
await check('rates: a tracker export in JSON', () => script('rates.mjs', repo({ 'issues.json': [
  { id: 1, createdAt: '2026-11-03T09:00:00Z', closedAt: '2026-11-05T09:00:00Z' }, { id: 2, createdAt: '2026-11-04T09:00:00Z', closedAt: null },
  { id: 3, createdAt: '2026-11-11T09:00:00Z' }, { id: 4, createdAt: '2026-11-12T09:00:00Z', closedAt: '2026-11-25T09:00:00Z' }] }), ['--export', 'issues.json', ...U]),
  { code: 0, match: [/the export issues\.json \(4 items\)/, wk('2026-11-02', 2, 1, 1), wk('2026-11-09', 2, 0, 3), wk('2026-11-23', 0, 1, 2)] });
await check('rates: a tracker export in CSV, quoted commas and all', () => script('rates.mjs', repo({ 'issues.csv': 'ID,Title,Created,Completed At\nX-1,"Fix ""totals"", fast",2026-11-03,2026-11-04\nX-2,"Login, again",2026-11-10,\n' }), ['--export', 'issues.csv', ...U]),
  { code: 0, match: [/\(2 items\)/, wk('2026-11-02', 1, 1, 0), wk('2026-11-09', 1, 0, 1)] });
await check('rates: an export with no created dates is red', () => script('rates.mjs', repo({ 'x.json': [{ id: 1, title: 'a' }] }), ['--export', 'x.json']), { code: 1, match: /no created dates/ });

for (const d of made) rmSync(d, { recursive: true, force: true });
console.log(bad ? `rates: ${bad} of ${ran} red` : `rates: all ${ran} green`);
process.exit(bad ? 1 : 0);
