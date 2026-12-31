#!/usr/bin/env node
// Proof for the check-run log (CONSOLE-1, Sprint 5 S5-1): every run of check.mjs appends one line to
// harness/dashboard/checks.jsonl, and "green first time" counts staged trees whose first run was green.
// A throw-away git repo gets the shipped copy (template/harness/bin/checklog.mjs) and a small
// check.mjs that calls it the way an install's check does. Real files, real git, real processes.
//   node harness/test/parts/checklog.mjs [filter]
import { execFileSync, spawnSync } from 'node:child_process';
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

// An install's check: one gate ("tests") that is red when FLAKY=1, then the run is logged.
const CHECK = `import { logRun } from './checklog.mjs';
const gates = [{ id: 'tests', result: process.env.FLAKY === '1' ? 'red' : 'green', ms: Number(process.env.GATE_MS || 0) || undefined }];
const red = gates.filter((g) => g.result === 'red').length;
logRun(process.cwd(), gates);
console.log(red ? 'check: 1 red' : 'check: all green');
process.exit(red ? 1 : 0);
`;

function repo() {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-checklog-'));
  made.push(d);
  const g = (...a) => execFileSync('git', a, { cwd: d, stdio: 'ignore', env: ENV });
  mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, 'checklog.mjs'), path.join(d, 'harness/bin/checklog.mjs'));
  writeFileSync(path.join(d, 'harness/bin/check.mjs'), CHECK);
  writeFileSync(path.join(d, 'a.txt'), 'one\n');
  g('init', '-q', '-b', 'sprint/01'); g('config', 'user.email', 'qa@example.invalid'); g('config', 'user.name', 'qa');
  g('add', 'a.txt', 'harness/bin/check.mjs', 'harness/bin/checklog.mjs'); g('commit', '-q', '-m', 'start');
  return d;
}
const run = (d, file, a = [], env = {}) => {
  const r = spawnSync(process.execPath, [path.join('harness/bin', file), ...a], { cwd: d, encoding: 'utf8', env: { ...ENV, ...env }, timeout: 60000 });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};
const lines = (d) => {
  const f = path.join(d, 'harness/dashboard/checks.jsonl');
  return existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
};
function check(name, fn, expect) {
  if (only && !name.includes(only)) return;
  ran++;
  let r;
  try { r = fn(); } catch (e) { r = { code: 'threw', out: e.stack }; }
  const why = [];
  if (expect.code !== undefined && r.code !== expect.code) why.push(`exit ${r.code}, wanted ${expect.code}`);
  for (const m of [].concat(expect.match || [])) if (!m.test(r.out)) why.push(`output lacks ${m}`);
  if (why.length) { bad++; console.log(`RED   ${name}: ${why.join('; ')}\n${r.out.split('\n').map((l) => `      ${l}`).join('\n')}`); }
  else console.log(`green ${name}`);
}

// The done-when: red, green on the same tree, green on a new tree → 3 lines, 1 of 2 trees green first time.
check('checklog: three runs, two trees, 1 of 2 green first time', () => {
  const d = repo();
  const a = run(d, 'check.mjs', [], { FLAKY: '1' });       // tree 1, first run: red
  const b = run(d, 'check.mjs');                           // tree 1 again: green (not first time)
  writeFileSync(path.join(d, 'a.txt'), 'two\n');
  execFileSync('git', ['add', 'a.txt'], { cwd: d, env: ENV });
  const c = run(d, 'check.mjs');                           // tree 2, first run: green
  const L = lines(d);
  const s = run(d, 'checklog.mjs');
  const fields = L.every((l) => l.time && /^[0-9a-f]{40}$/.test(l.commit) && l.branch === 'sprint/01' && /^[0-9a-f]{40}$/.test(l.tree) && Array.isArray(l.gates) && l.gates[0]?.id === 'tests');
  const trees = new Set(L.map((l) => l.tree)).size;
  return { code: s.code, out: `exits=${a.code},${b.code},${c.code} lines=${L.length} results=${L.map((l) => l.result).join(',')} trees=${trees} fields=${fields}\n${s.out}` };
}, { code: 0, match: [/exits=1,0,0/, /lines=3/, /results=red,green,green/, /trees=2/, /fields=true/, /3 runs, 1 of 2 trees green first time/] });

// The staged tree is what counts, not the working tree: an unstaged edit keeps the same tree.
check('checklog: an unstaged edit is the same tree', () => {
  const d = repo();
  run(d, 'check.mjs', [], { FLAKY: '1' });
  writeFileSync(path.join(d, 'a.txt'), 'unstaged\n');
  run(d, 'check.mjs');
  const s = run(d, 'checklog.mjs');
  return { code: s.code, out: `trees=${new Set(lines(d).map((l) => l.tree)).size}\n${s.out}` };
}, { code: 0, match: [/trees=1/, /2 runs, 0 of 1 trees green first time/] });

// No log yet: the reader says so, it doesn't make up a figure.
check('checklog: no log reads "not measured yet"', () => run(repo(), 'checklog.mjs'), { code: 0, match: /not measured yet/ });

// --json gives the dashboard the same figures.
check('checklog: --json', () => {
  const d = repo();
  run(d, 'check.mjs');
  const s = run(d, 'checklog.mjs', ['--json']);
  const j = JSON.parse(s.out);
  return { code: s.code, out: `runs=${j.runs} trees=${j.trees} greenFirst=${j.greenFirst}` };
}, { code: 0, match: /runs=1 trees=1 greenFirst=1/ });

// Each gate's time is kept (harness overhead): checklog names the slowest gates by their total time.
check('checklog: gate times kept, slowest gate named', () => {
  const d = repo();
  run(d, 'check.mjs', [], { GATE_MS: '2000' });
  run(d, 'check.mjs', [], { GATE_MS: '4000' });
  const s = run(d, 'checklog.mjs');
  const j = JSON.parse(run(d, 'checklog.mjs', ['--json']).out);
  return { code: s.code, out: `ms=${lines(d).map((l) => l.gates[0].ms).join(',')} json=${JSON.stringify(j.gateTimes)}\n${s.out}` };
}, { code: 0, match: [/ms=2000,4000/, /json=\[\{"id":"tests","runs":2,"avgMs":3000,"totalMs":6000\}\]/, /slowest gates: tests 3 s avg \(2 runs, 0\.1 min\)/] });

// Runs logged before gate times were kept say so, not a made-up time.
check('checklog: no gate times reads "not measured yet"', () => {
  const d = repo();
  run(d, 'check.mjs');
  return run(d, 'checklog.mjs');
}, { code: 0, match: /gate times: not measured yet/ });

// A linked worktree writes to the main checkout's log: one log per repo, every run seen.
check('checklog: a worktree run lands in the main log', () => {
  const d = repo();
  const w = `${d}-wt`; made.push(w);
  execFileSync('git', ['worktree', 'add', '-q', '-b', 'side', w], { cwd: d, env: ENV });
  run(d, 'check.mjs');
  run(w, 'check.mjs');
  const s = run(d, 'checklog.mjs');
  return { code: s.code, out: `main=${lines(d).length} wt=${existsSync(path.join(w, 'harness/dashboard/checks.jsonl'))} branches=${lines(d).map((l) => l.branch).join(',')}\n${s.out}` };
}, { code: 0, match: [/main=2 wt=false branches=sprint\/01,side/, /2 runs/] });

// The stub above stands in for an install's check; this keeps Botracer's own check.mjs wired the
// same way: every gate it prints goes through mark(), the run is logged at the end, and a run that
// throws is logged as red.
check('checklog: Botracer check.mjs logs every gate', () => {
  const src = readFileSync(path.join(ROOT, 'harness/bin/check.mjs'), 'utf8');
  const why = [];
  if (/\bred\+\+/.test(src.replace(/const mark = [^\n]*/, ''))) why.push('a gate counts red outside mark()');
  if (!/logRun\(ROOT, gates\); logged = true;/.test(src)) why.push('no logRun(ROOT, gates) at the end');
  if (!/process\.on\('exit'[^\n]*logRun/.test(src)) why.push('a crashed run is not logged');
  if (!/const mark = [^\n]*ms:/.test(src)) why.push('mark() keeps no gate time');
  const printed = new Set([...src.matchAll(/(?:green|RED  ) (names|shipped|qa|watch|parts|app|briefing|plan|tests):/g)].map((m) => m[1]));
  const marked = new Set([...src.matchAll(/mark\('([a-z]+)'/g)].map((m) => m[1]));
  for (const id of printed) if (!marked.has(id)) why.push(`gate ${id} not marked`);
  return { code: why.length ? 1 : 0, out: why.join('; ') || `${printed.size} named gates marked` };
}, { code: 0 });

// S7-2: the same code already checked green isn't checked again. CHECK2 does what Botracer's
// check.mjs does first: ask seenGreen(), and log a reused run with the time of the run it reuses.
const CHECK2 = `import { logRun, seenGreen } from './checklog.mjs';
const root = process.cwd();
if (process.env.CHECK_FRESH !== '1') { const seen = seenGreen(root); if (seen) { logRun(root, [{ id: 'reused', result: 'green' }], { checkedAt: seen.checkedAt }); console.log('reused ' + seen.checkedAt); process.exit(0); } }
const gates = [{ id: 'tests', result: process.env.FLAKY === '1' ? 'red' : 'green' }];
logRun(root, gates);
console.log(gates[0].result === 'red' ? 'ran: red' : 'ran: green');
process.exit(gates[0].result === 'red' ? 1 : 0);
`;
function repo2() {
  const d = repo();
  const g = (...a) => execFileSync('git', a, { cwd: d, stdio: 'ignore', env: ENV });
  writeFileSync(path.join(d, 'harness/bin/check.mjs'), CHECK2);
  writeFileSync(path.join(d, 'harness/ready.json'), JSON.stringify({ carry: ['local.env'] }));
  writeFileSync(path.join(d, '.gitignore'), 'local.env\nharness/dashboard/\n');
  writeFileSync(path.join(d, 'local.env'), 'KEY=1\n');
  g('add', '-A'); g('commit', '-q', '-m', 'reuse');
  return d;
}
const reuse = (name, change, expect, env = {}) => check(`checklog reuse: ${name}`, () => {
  const d = repo2();
  const first = run(d, 'check.mjs', [], change === 'red' ? { FLAKY: '1' } : {});
  if (typeof change === 'function') change(d);
  const second = run(d, 'check.mjs', [], env);
  const L = lines(d);
  return { code: 0, out: `first=${first.out.trim()} second=${second.out.trim()} last=${JSON.stringify(L[L.length - 1])}` };
}, { code: 0, match: expect });
const stage = (d, f, t) => { writeFileSync(path.join(d, f), t); execFileSync('git', ['add', f], { cwd: d, env: ENV }); };
reuse('same code, clean folder → reused, logged with the first run\'s time', null, [/first=ran: green second=reused /, /"gates":\[\{"id":"reused","result":"green"\}\],"clean":"[0-9a-f]{16}","checkedAt":/]);
reuse('a staged change → runs', (d) => stage(d, 'a.txt', 'changed\n'), /second=ran: green/);
reuse('an unstaged change → runs, and that run is never reused', (d) => writeFileSync(path.join(d, 'a.txt'), 'unstaged\n'), [/second=ran: green/, /"clean":null/]);
reuse('an untracked file → runs', (d) => writeFileSync(path.join(d, 'new.txt'), 'x\n'), /second=ran: green/);
reuse('a carried file changed → runs', (d) => writeFileSync(path.join(d, 'local.env'), 'KEY=2\n'), /second=ran: green/);
reuse('the last run was red → runs', 'red', /first=ran: red second=ran: green/);
reuse('another branch, not a sprint (a build copy) → reused', (d) => execFileSync('git', ['checkout', '-q', '-b', 'work/H1'], { cwd: d, env: ENV }), /second=reused /);
reuse('another sprint branch → runs (its plan gate depends on the branch)', (d) => execFileSync('git', ['checkout', '-q', '-b', 'sprint/02'], { cwd: d, env: ENV }), /second=ran: green/);
reuse('CHECK_FRESH=1 → runs', null, /second=ran: green/, { CHECK_FRESH: '1' });
reuse('older than 12 hours → runs', (d) => {
  const f = path.join(d, 'harness/dashboard/checks.jsonl');
  const old = new Date(Date.now() - 13 * 3600e3).toISOString();
  writeFileSync(f, readFileSync(f, 'utf8').replace(/"time":"[^"]+"/, `"time":"${old}"`));
}, /second=ran: green/);
// A reused run doesn't stretch the 12 hours: its age is the first real run's.
check('checklog reuse: a reuse of a reuse still dates from the real run', () => {
  const d = repo2();
  run(d, 'check.mjs'); run(d, 'check.mjs');
  const f = path.join(d, 'harness/dashboard/checks.jsonl');
  const old = new Date(Date.now() - 13 * 3600e3).toISOString();
  const L = lines(d); L[0].time = old; L[1].checkedAt = old;
  writeFileSync(f, L.map((l) => JSON.stringify(l)).join('\n') + '\n');
  return { code: 0, out: run(d, 'check.mjs').out };
}, { code: 0, match: /ran: green/ });

for (const d of made) rmSync(d, { recursive: true, force: true });
console.log(bad ? `checklog: ${bad} of ${ran} red` : `checklog: all ${ran} green`);
process.exit(bad ? 1 : 0);
