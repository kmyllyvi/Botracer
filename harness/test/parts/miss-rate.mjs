#!/usr/bin/env node
// Proof for the Miss rate per gate (card `miss-rate`): missrate.mjs on a throw-away git repo with fix
// commits that escaped, draft lessons and gate lines in the run log. Real files, real git, the shipped
// copy from template/harness/bin/ run as an install would; no mocks.
//   node harness/test/parts/miss-rate.mjs [filter]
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
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-missrate-'));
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
const lines = (n, tag) => Array.from({ length: n }, (_, i) => `export const ${tag}${i} = ${i};`).join('\n') + '\n';

// History, window from 2026-08-01:
//   api gate (^src/api/): commits 09-01, 09-03, 09-05 touch it → 3 changes (no gate lines: from git);
//     the fix on 09-05 changes a line 09-01 brought in → 1 escape, found by escaped.mjs now.
//   ui gate (^src/ui/): 5 "ui tests" gate lines in the window (1 more before it) → 5 changes, from the
//     run log; 1 escape from a draft lesson dated 09-06 → 20.0%.
//   scripts/deploy.js: fix 09-08 of 09-07's line → an escape no gate covers.
//   A lesson dated 2026-07-01 in src/api/ is before the window: not counted.
// KPI: (1 + 1) escapes in (3 + 5) changes = 25.0%.
const LESSON = (date, sha, file) => `| ${date} | Escaped: "fix: wrong total" (fix ${sha}) fixed code that came in with 1234567 "feat: x" in ${file}, past the checks of the time. | *draft* | *no gate yet* |`;
function history({ settings, lessons, withEscaped = true } = {}) {
  const d = repo();
  git(d, '2026-08-02', 'init', '-q'); git(d, '2026-08-02', 'config', 'user.email', 'm@example.invalid'); git(d, '2026-08-02', 'config', 'user.name', 'm');
  const commit = (when, msg, files) => { for (const [f, v] of Object.entries(files)) put(d, f, v); git(d, when, 'add', '-A'); git(d, when, 'commit', '-q', '-m', msg); };
  commit('2026-09-01', 'feat: api price', { 'src/api/price.js': lines(4, 'p') });
  commit('2026-09-02', 'feat: ui cart', { 'src/ui/cart.js': lines(3, 'c') });
  commit('2026-09-03', 'feat: api tax', { 'src/api/tax.js': lines(2, 't') });
  commit('2026-09-04', 'feat: ui page', { 'src/ui/page.js': lines(2, 'g') });
  commit('2026-09-05', 'fix: price rounding', { 'src/api/price.js': lines(4, 'p').replace('p2 = 2', 'p2 = 2.5') });
  commit('2026-09-06', 'feat: ui more', { 'src/ui/cart.js': lines(4, 'c') });
  commit('2026-09-07', 'chore: deploy script', { 'scripts/deploy.js': lines(3, 'd') });
  commit('2026-09-08', 'fix: deploy path', { 'scripts/deploy.js': lines(3, 'd').replace('d1 = 1', "d1 = '/srv'") });
  put(d, 'harness/ops.json', settings === undefined ? { log: 'logs/ops.jsonl', missRate: { since: '2026-08-01', gates: [{ name: 'api tests', files: '^src/api/' }, { name: 'ui tests', files: '^src/ui/' }] } } : settings);
  put(d, 'logs/ops.jsonl', jsonl([
    { time: '2026-07-20T10:00:00Z', type: 'gate', gate: 'ui tests', ok: true },
    ...['09-02', '09-04', '09-06', '09-10', '09-11'].map((x) => ({ time: `2026-${x}T10:00:00Z`, type: 'gate', gate: 'ui tests', ok: true })),
  ]));
  put(d, 'harness/LESSONS.md', `# Lessons\n\n| date | what went wrong | the rule | gate |\n|---|---|---|---|\n${(lessons || [LESSON('2026-09-06', 'abcdef1', 'src/ui/cart.js'), LESSON('2026-07-01', 'abcdef2', 'src/api/tax.js')]).join('\n')}\n`);
  if (withEscaped) { mkdirSync(path.join(d, 'harness/bin'), { recursive: true }); copyFileSync(path.join(SHIP, 'escaped.mjs'), path.join(d, 'harness/bin/escaped.mjs')); }
  return d;
}

await check('miss-rate: no missRate settings is red, not a perfect score', () => script('missrate.mjs', repo({ 'harness/ops.json': { log: 'logs/ops.jsonl' } })), { code: 1, match: /no missRate settings/ });
await check('miss-rate: settings with no gate are red', () => script('missrate.mjs', repo({ 'harness/ops.json': { missRate: { gates: [] } } })), { code: 1, match: /lists no gate/ });
await check('miss-rate: a gate whose files pattern is broken is red', () => script('missrate.mjs', repo({ 'harness/ops.json': { missRate: { gates: [{ name: 'x', files: '(' }] } } })), { code: 1, match: /gate "x": files is not a valid pattern/ });
await check('miss-rate: not a git repository is red', () => script('missrate.mjs', repo({ 'harness/ops.json': { missRate: { gates: [{ name: 'x', files: '.' }] } } })), { code: 1, match: /not a git repository/ });
await check('miss-rate: a gate with no gate lines counts the commits that touched its files', () => script('missrate.mjs', history()), { code: 0, match: /api tests \| 3 \| 1 \| 33\.3% \| commits that touched its files/ });
await check('miss-rate: an escape escaped.mjs finds now is counted against its gate', () => script('missrate.mjs', history()), { code: 0, match: [/let through: [0-9a-f]{7} 2026-09-05 "fix: price rounding" \(src\/api\/price\.js\)/, /1 from harness\/LESSONS\.md, 2 found now/] });
await check('miss-rate: a gate that logs its runs counts those, in the window only', () => script('missrate.mjs', history()), { code: 0, match: [/ui tests \| 5 \| 1 \| 20\.0% \| its gate runs in the run log/, /let through: abcdef1 2026-09-06 "fix: wrong total" \(src\/ui\/cart\.js\)/] });
await check('miss-rate: an escape no gate covers is listed, not dropped', () => script('missrate.mjs', history()), { code: 0, match: [/no gate covers 1:/, /fix: deploy path" \(scripts\/deploy\.js\): give it a gate/] });
await check('miss-rate: an escape before the window is not counted', () => script('missrate.mjs', history()), { code: 0, not: /abcdef2/ });
await check('miss-rate: the KPI is all escapes over all changes, printed and logged', async () => {
  const d = history(); const r = await script('missrate.mjs', d);
  const k = readFileSync(path.join(d, 'logs/ops.jsonl'), 'utf8').split('\n').filter((l) => l.includes('"kpi"')).pop();
  return { code: r.code, out: `${r.out}\n${k}` };
}, { code: 0, match: [/KPI gate-miss-rate: 2 let through in 8 changes \(25\.0%\)/, /"kpi":"gate-miss-rate","value":25/] });
await check('miss-rate: the rows escaped.mjs --write puts in LESSONS.md are read back, not counted twice', async () => {
  const d = history(); const w = await script('escaped.mjs', d, ['--since', '2026-08-01', '--write']); const r = await script('missrate.mjs', d);
  return { code: w.code || r.code, out: `${w.out}${r.out}` };
}, { code: 0, match: [/added 2 draft lessons/, /3 escaped defects \(3 from harness\/LESSONS\.md, 0 found now\)/, /api tests \| 3 \| 1 \| 33\.3%/, /2 let through in 8 changes/] });
await check('miss-rate: without escaped.mjs only the lessons count', () => script('missrate.mjs', history({ withEscaped: false })), { code: 0, match: [/api tests \| 3 \| 0 \| 0\.0%/, /0 found now/, /1 let through in 8 changes \(12\.5%\)/] });
await check('miss-rate: a gate that guards nothing changed says so', () => script('missrate.mjs', history({ settings: { missRate: { since: '2026-08-01', gates: [{ name: 'migrations', files: '^db/' }] } } })), { code: 0, match: /migrations \| 0 \| 0 \| saw no changes/ });

for (const d of made) rmSync(d, { recursive: true, force: true });
console.log(bad ? `miss-rate: ${bad} of ${ran} red` : `miss-rate: all ${ran} green`);
process.exit(bad ? 1 : 0);
