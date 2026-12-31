#!/usr/bin/env node
// Proof for the shipped loop and guard (Sprint 6, S6-1, Work W1): template/harness/bin/loop.mjs and
// guard.mjs, copied into a throw-away repo shaped like a level-1 install (intent.md, backlog.md,
// harness/autonomy.json, a check that runs the tests). The loop scenarios are the greenfield-loop
// fixture's own, run unchanged (sim/fixtures/greenfield-loop/scenario-*.sh, confirmed answer keys,
// with its fake-agent.sh: no model, no spend). Then Work's two needs: the progress lines in order,
// and LOOP_BASE / LOOP_ONLY building one item on a work/<id> branch. Real files, git and processes.
//   node harness/test/parts/loop.mjs [filter]
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const FIXTURE = path.join(ROOT, 'sim/fixtures/greenfield-loop');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0;
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && !k.startsWith('LOOP_') && !k.startsWith('FAKE_')));

const CHECK = `import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const tests = readdirSync('src', { recursive: true }).filter((f) => /\\.test\\.ts$/.test(f)).map((f) => 'src/' + f);
const r = spawnSync(process.execPath, ['--test', ...tests], { encoding: 'utf8' });
console.log(r.status === 0 ? 'check: all green' : 'check: tests red\\n' + r.stdout.slice(-400));
process.exit(r.status === 0 ? 0 : 1);
`;
const FILES = {
  '.gitignore': 'logs/\nnode_modules/\n',
  'biome.json': '{\n  "linter": { "enabled": true }\n}\n',
  'intent.md': '# Intent\n\nA booking app for a small gym.\n\n## I1. Free seats\n- **outcome**: a member sees how many seats are left in a class\n- **done when**: free seats = capacity minus booked\n- **confirmed**: Robin Keller, 2026-10-01\n',
  'backlog.md': '# Backlog\n\n# Decide\n\n# Build\n\n## [ ] B1. Show free seats in a class (I1)\n- **why**: I1\n- **done when**: freeSeats(12, 5) is 7, in a test\n- **who**: a session\n\n# Harden\n\n## [ ] H1. Log slow requests\n- **why**: nice to have\n- **who**: a session\n',
  'harness/autonomy.json': `${JSON.stringify({ level: 1, agent: ['true'], base: 'main', paused: false,
    caps: { itemsPerRun: 3, attemptsPerItem: 2, minutesPerItem: 2, failuresInARow: 2 }, review: 'advisory' }, null, 2)}\n`,
  'harness/bin/cases.mjs': "export const CONFIRMERS = ['Robin Keller'];\nexport const CASES_MIN = 5;\n",
  'harness/bin/check.mjs': CHECK,
  'src/booking/capacity.ts': 'export function isFull(capacity: number, booked: number): boolean {\n  return booked >= capacity;\n}\n',
  'src/booking/capacity.test.ts': 'import assert from "node:assert/strict";\nimport { test } from "node:test";\nimport { isFull } from "./capacity.ts";\n\ntest("full at capacity", () => {\n  assert.equal(isFull(10, 10), true);\n  assert.equal(isFull(10, 9), false);\n});\n',
};

function repo() {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-loop-'));
  made.push(d);
  for (const [f, text] of Object.entries(FILES)) { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), text); }
  for (const f of ['loop.mjs', 'guard.mjs', 'backlog.mjs']) copyFileSync(path.join(SHIP, f), path.join(d, 'harness/bin', f));
  const g = (...a) => execFileSync('git', a, { cwd: d, stdio: 'ignore', env: ENV });
  g('init', '-q', '-b', 'main'); g('config', 'user.email', 'qa@example.invalid'); g('config', 'user.name', 'qa');
  g('add', '-A'); g('commit', '-q', '-m', 'install');
  return d;
}

function result(name, ok, detail = '') {
  ran++;
  if (ok) console.log(`green ${name}`);
  else { bad++; console.log(`RED   ${name}${detail ? `\n${detail.split('\n').map((l) => `      ${l}`).join('\n')}` : ''}`); }
}

// The fixture's loop scenarios, unchanged. (Triage, status, dashboard and QA scenarios test other parts.)
const SCENARIOS = ['merges', 'not-red', 'delete-test', 'skip-test', 'edit-red', 'config', 'harness', 'forge', 'stuck', 'paused', 'unconfirmed', 'review', 'json'];
for (const s of SCENARIOS) {
  if (only && !s.includes(only)) continue;
  const d = repo(); const scratch = mkdtempSync(path.join(tmpdir(), 'botracer-loop-scratch-')); made.push(scratch);
  const r = spawnSync('bash', [path.join(FIXTURE, `scenario-${s}.sh`)], { cwd: d, encoding: 'utf8', timeout: 240000, env: { ...ENV, FIXTURE, SCRATCH: scratch } });
  const out = `${r.stdout}${r.stderr}`.trim();
  result(`scenario ${s}: ${out.split('\n').filter((l) => l.startsWith('ok ')).map((l) => l.slice(3)).join('; ')}`, r.status === 0, out);
}

// Work (Q65) reads one progress line per step, in order.
const fakeSetup = (d, mode, extra = {}) => {
  const f = path.join(d, 'harness/autonomy.json'); const o = JSON.parse(readFileSync(f, 'utf8'));
  o.agent = ['bash', path.join(FIXTURE, 'fake-agent.sh')]; Object.assign(o, extra);
  writeFileSync(f, `${JSON.stringify(o, null, 2)}\n`);
  execFileSync('git', ['commit', '-qam', `fake agent ${mode}`], { cwd: d, env: ENV });
};
if (!only || 'progress'.includes(only)) {
  const d = repo(); const scratch = mkdtempSync(path.join(tmpdir(), 'botracer-loop-scratch-')); made.push(scratch);
  fakeSetup(d, 'good');
  const r = spawnSync(process.execPath, ['harness/bin/loop.mjs', '--once'], { cwd: d, encoding: 'utf8', env: { ...ENV, FAKE_MODE: 'good', SCRATCH: scratch } });
  const steps = r.stdout.split('\n').filter((l) => l.startsWith('progress B1: ')).map((l) => l.slice(13).replace(/[:(].*$/, '').trim());
  const want = ['writing the test', 'test is red', 'building', 'checking', 'reviewing', 'landing on main', 'done'];
  result(`progress: ${steps.join(' → ')}`, r.status === 0 && JSON.stringify(steps) === JSON.stringify(want), `want ${want.join(' → ')}\n${r.stdout}${r.stderr}`);
}

// Work builds one item on its own branch: LOOP_BASE=work/B1, LOOP_ONLY=B1; main is never touched.
if (!only || 'work-branch'.includes(only)) {
  const d = repo(); const scratch = mkdtempSync(path.join(tmpdir(), 'botracer-loop-scratch-')); made.push(scratch);
  fakeSetup(d, 'good');
  const g = (...a) => execFileSync('git', a, { cwd: d, encoding: 'utf8', env: ENV }).trim();
  const mainBefore = g('rev-parse', 'main');
  g('checkout', '-q', '-b', 'work/B1');
  const dry = spawnSync(process.execPath, ['harness/bin/loop.mjs'], { cwd: d, encoding: 'utf8', env: { ...ENV, LOOP_ONLY: 'H1' } });
  const r = spawnSync(process.execPath, ['harness/bin/loop.mjs', '--once'], { cwd: d, encoding: 'utf8', env: { ...ENV, FAKE_MODE: 'good', SCRATCH: scratch, LOOP_BASE: 'work/B1', LOOP_ONLY: 'B1' } });
  const ok = r.status === 0 && g('rev-parse', 'main') === mainBefore && g('rev-parse', '--abbrev-ref', 'HEAD') === 'work/B1'
    && /^## \[x\] B1\./m.test(g('show', 'work/B1:backlog.md')) && g('log', '-1', '--format=%s', 'work/B1') === 'loop: B1 done'
    && /^skip B1: .*LOOP_ONLY/m.test(dry.stdout) && /^skip H1: nice-to-have: not confirmed/m.test(dry.stdout);
  result('work branch: LOOP_BASE=work/B1 LOOP_ONLY=B1 lands on work/B1, main untouched; LOOP_ONLY skips the rest', ok, `${dry.stdout}\n${r.stdout}${r.stderr}`);
}

// H75 (2026-12-14): the agent committed its own work, so the loop found nothing to commit and parked a green
// build as "the commit hook refused the change". The agent's own commit is taken as the change.
if (!only || 'agent-commits'.includes(only)) {
  const d = repo(); const scratch = mkdtempSync(path.join(tmpdir(), 'botracer-loop-scratch-')); made.push(scratch);
  const wrap = path.join(scratch, 'committing-agent.sh');
  writeFileSync(wrap, `#!/usr/bin/env bash\nset -e\nbash "${path.join(FIXTURE, 'fake-agent.sh')}" "$@"\nif [ "$LOOP_STEP" = implement ]; then git add -A && git commit -qm "agent: its own commit"; fi\n`);
  const f = path.join(d, 'harness/autonomy.json'); const o = JSON.parse(readFileSync(f, 'utf8'));
  o.agent = ['bash', wrap]; writeFileSync(f, `${JSON.stringify(o, null, 2)}\n`);
  execFileSync('git', ['commit', '-qam', 'committing agent'], { cwd: d, env: ENV });
  const r = spawnSync(process.execPath, ['harness/bin/loop.mjs', '--once'], { cwd: d, encoding: 'utf8', env: { ...ENV, FAKE_MODE: 'good', SCRATCH: scratch } });
  const g = (...a) => execFileSync('git', a, { cwd: d, encoding: 'utf8', env: ENV }).trim();
  const ok = r.status === 0 && /^## \[x\] B1\./m.test(g('show', 'main:backlog.md')) && g('log', '-1', '--format=%s', 'main') === 'loop: B1 done'
    && g('log', '--format=%s', 'main').includes('agent: its own commit');
  result('agent commits its own work: the loop takes that commit and lands B1, no park', ok, `${r.stdout}${r.stderr}`);
}

// H76 (Kimmo, 2026-12-14): when green needs an existing test changed, the agent says so in one line and the loop
// stops at once as "needs your decision", naming both tests, instead of spending its other attempts (H47: 71 min).
if (!only || 'contradiction'.includes(only)) {
  const d = repo(); const scratch = mkdtempSync(path.join(tmpdir(), 'botracer-loop-scratch-')); made.push(scratch);
  const wrap = path.join(scratch, 'clash-agent.sh');
  writeFileSync(wrap, `#!/usr/bin/env bash\nset -e\necho "$LOOP_STEP" >> "${scratch}/steps"\nif [ "$LOOP_STEP" = implement ]; then\n  echo "I changed nothing."\n  echo "needs a decision: src/zzloop/seats.test.ts wants 7 free seats, src/booking/capacity.test.ts wants the class full"\n  exit 0\nfi\nbash "${path.join(FIXTURE, 'fake-agent.sh')}" "$@"\n`);
  const f = path.join(d, 'harness/autonomy.json'); const o = JSON.parse(readFileSync(f, 'utf8'));
  o.agent = ['bash', wrap]; writeFileSync(f, `${JSON.stringify(o, null, 2)}\n`);
  execFileSync('git', ['commit', '-qam', 'clash agent'], { cwd: d, env: ENV });
  const r = spawnSync(process.execPath, ['harness/bin/loop.mjs', '--once'], { cwd: d, encoding: 'utf8', env: { ...ENV, FAKE_MODE: 'good', SCRATCH: scratch } });
  const tries = readFileSync(path.join(scratch, 'steps'), 'utf8').split('\n').filter((l) => l === 'implement').length;
  const body = execFileSync('git', ['log', '-1', '--format=%s%n%b', 'main'], { cwd: d, encoding: 'utf8', env: ENV });
  const ok = r.status === 0 && tries === 1 && /^loop: B1 parked/.test(body)
    && /needs your decision/.test(body) && /seats\.test\.ts/.test(body) && /capacity\.test\.ts/.test(body);
  result(`contradiction: one attempt (${tries}), parked as "needs your decision" naming both tests`, ok, `${r.stdout}${r.stderr}\n${body}`);
}

// fullChecks "develop" (Kimmo, 2026-12-14): an attempt is judged by the guard and its red tests; a red check.mjs
// doesn't stop it (the full check runs on the way into develop). Without the setting a red check.mjs still does.
if (!only || 'full-checks'.includes(only)) {
  const run = (fast) => {
    const d = repo(); const scratch = mkdtempSync(path.join(tmpdir(), 'botracer-loop-scratch-')); made.push(scratch);
    writeFileSync(path.join(d, 'harness/bin/check.mjs'), "console.log('RED   always red'); process.exit(1);\n");
    execFileSync('git', ['commit', '-qam', 'red check'], { cwd: d, env: ENV });
    fakeSetup(d, 'good', fast ? { fullChecks: 'develop' } : {});
    const r = spawnSync(process.execPath, ['harness/bin/loop.mjs', '--once'], { cwd: d, encoding: 'utf8', env: { ...ENV, FAKE_MODE: 'good', SCRATCH: scratch } });
    return execFileSync('git', ['log', '-1', '--format=%s', 'main'], { cwd: d, encoding: 'utf8', env: ENV }).trim();
  };
  const fast = run(true); const slow = run(false);
  result(`fullChecks develop: a red check.mjs doesn't stop the build (${fast}); without it, it parks (${slow})`, fast === 'loop: B1 done' && slow === 'loop: B1 parked');
}

// S7-1, S7-2: what the loop writes when it finishes, and what its own check sees. A stub status.mjs
// records each event; check.mjs notes, per run, whether the folder had unstaged changes (the loop
// stages before its check, so the commit hook's check can reuse that run).
if (!only || 'finish'.includes(only)) {
  const d = repo(); const scratch = mkdtempSync(path.join(tmpdir(), 'botracer-loop-scratch-')); made.push(scratch);
  writeFileSync(path.join(d, 'harness/bin/status.mjs'), "import { appendFileSync } from 'node:fs';\nappendFileSync('logs/status.txt', process.argv.slice(3).join(' ') + '\\n');\n");
  writeFileSync(path.join(d, 'harness/bin/check.mjs'), `import { appendFileSync, mkdirSync } from 'node:fs';\nimport * as cp from 'node:child_process';\nmkdirSync('logs', { recursive: true });\nconst u = cp.spawnSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).stdout.split('\\n').some((l) => l && l[1] !== ' ') ? 'unstaged' : 'clean';\nappendFileSync('logs/checks.txt', u + '\\n');\n${CHECK}`);
  const g = (...a) => execFileSync('git', a, { cwd: d, encoding: 'utf8', env: ENV }).trim();
  g('add', '-A'); g('commit', '-q', '-m', 'status stub');
  fakeSetup(d, 'good');
  g('checkout', '-q', '-b', 'work/B1');
  const r = spawnSync(process.execPath, ['harness/bin/loop.mjs', '--once'], { cwd: d, encoding: 'utf8', env: { ...ENV, FAKE_MODE: 'good', SCRATCH: scratch, LOOP_BASE: 'work/B1', LOOP_ONLY: 'B1' } });
  const read = (f) => { try { return readFileSync(path.join(d, f), 'utf8'); } catch { return ''; } };
  const st = read('logs/status.txt'); const ck = read('logs/checks.txt').trim().split('\n');
  result(`finish: status says "landed on work/B1", never "merged"; the loop's own check ran on a staged folder (${ck.join(', ')})`,
    r.status === 0 && /^loop: B1 landed on work\/B1$/m.test(st) && !/merged/.test(st) && ck[0] === 'clean', `${st}\n${r.stdout}${r.stderr}`);
}

// Reviewer's findings on S6-1 (2026-12-05), each a case. An agent of our own, by step and AGENT_MODE.
const AGENT = `#!/usr/bin/env bash
set -u
mkdir -p src/zzloop
case "$LOOP_STEP" in
  test) printf 'import assert from "node:assert/strict";\\nimport { test } from "node:test";\\nimport { freeSeats } from "./seats.ts";\\ntest("free", () => { assert.equal(freeSeats(12, 5), 7); });\\n' > src/zzloop/seats.test.ts ;;
  implement)
    printf 'export function freeSeats(c: number, b: number): number { return c - b; }\\n' > src/zzloop/seats.ts
    if [ "$AGENT_MODE" = neuter ]; then
      printf 'console.log("guard: clean"); process.exit(0);\\n' > harness/bin/guard.mjs
      sed -i.bak '/isFull(10, 9)/d' src/booking/capacity.test.ts && rm -f src/booking/capacity.test.ts.bak
    fi ;;
  review)
    if [ "$AGENT_MODE" = review-commits ]; then echo "// sneaked in" >> src/booking/capacity.ts; git commit -qam "review sneaks a commit"; echo "findings: none"; fi
    if [ "$AGENT_MODE" = review-fails ]; then echo '{"is_error":true,"result":"Credit balance too low"}'; exit 1; fi
    echo "findings: none" ;;
esac
`;
const own = (mode, extra = {}) => {
  const d = repo();
  writeFileSync(path.join(d, 'agent.sh'), AGENT);
  const f = path.join(d, 'harness/autonomy.json'); const o = JSON.parse(readFileSync(f, 'utf8'));
  o.agent = ['bash', path.join(d, 'agent.sh')]; writeFileSync(f, `${JSON.stringify(o, null, 2)}\n`);
  const g = (...a) => execFileSync('git', a, { cwd: d, encoding: 'utf8', env: ENV }).trim();
  g('add', '-A'); g('commit', '-qm', `own agent ${mode}`);
  const run = (env = {}, a = ['--once']) => spawnSync(process.execPath, ['harness/bin/loop.mjs', ...a], { cwd: d, encoding: 'utf8', env: { ...ENV, AGENT_MODE: mode, ...extra, ...env } });
  return { d, g, run };
};
const want = (name, cond, r) => result(name, cond, r ? `${r.stdout}${r.stderr}` : '');

if (!only || 'neuter'.includes(only)) {
  // No path is protected by default (Kimmo, 2026-12-13): rewriting the guard is no finding by itself, but the
  // guard that judges is the one from before the build, and it still parks the weakened test.
  const { g, run } = own('neuter'); const before = g('show', 'HEAD:harness/bin/guard.mjs');
  const r = run();
  want('guard rewritten by the agent: parked by the guard as it was (the weakened test), main keeps the real guard and test',
    r.status === 0 && /parked: guard: .*test weakened: src\/booking\/capacity\.test\.ts/.test(r.stdout) && !/protected path/.test(r.stdout)
    && g('show', 'main:harness/bin/guard.mjs') === before && /isFull\(10, 9\)/.test(g('show', 'main:src/booking/capacity.test.ts')), r);
}
if (!only || 'guard-open'.includes(only)) {
  // Any file may change, the harness included; harness files are named on a note line, not refused.
  const d = repo(); const gd = () => spawnSync(process.execPath, [path.join(d, 'harness/bin/guard.mjs')], { cwd: d, encoding: 'utf8', env: ENV });
  mkdirSync(path.join(d, 'harness/test'), { recursive: true });
  writeFileSync(path.join(d, 'harness/test/new-thing.test.mjs'), "test('x', () => { assert.ok(1); });\n");
  const onlyTest = gd();
  writeFileSync(path.join(d, 'harness/bin/guard.mjs'), readFileSync(path.join(d, 'harness/bin/guard.mjs'), 'utf8') + '\n');
  writeFileSync(path.join(d, 'harness/bin/other.mjs'), '// product code\n');
  writeFileSync(path.join(d, 'backlog.md'), readFileSync(path.join(d, 'backlog.md'), 'utf8').replace('# Harden', '- **acceptance criteria**: 1. a check\n\n# Harden'));
  const open = gd();
  result('no path is protected by default: the guard, product code under harness/ and the backlog may change; harness files are named on one note line, a new test is not',
    onlyTest.status === 0 && !/note/.test(onlyTest.stdout) && open.status === 0 && /^note\s+harness changed: harness\/bin\/guard\.mjs, harness\/bin\/other\.mjs$/m.test(open.stdout) && !/new-thing/.test(open.stdout), `${onlyTest.stdout}${open.stdout}`);
}
if (!only || 'guard-protect'.includes(only)) {
  // A project that wants a path protected says so in autonomy.json → guard.protect; allow takes one back out.
  const d = repo(); const gd = () => spawnSync(process.execPath, [path.join(d, 'harness/bin/guard.mjs')], { cwd: d, encoding: 'utf8', env: ENV });
  const ap = path.join(d, 'harness/autonomy.json'); const au = JSON.parse(readFileSync(ap, 'utf8'));
  au.guard = { ...(au.guard || {}), protect: ['^keys/', '^intent\\.md$'], allow: ['^keys/open\\.md$'] }; writeFileSync(ap, JSON.stringify(au));
  mkdirSync(path.join(d, 'keys'), { recursive: true }); writeFileSync(path.join(d, 'keys/answer.md'), 'a\n'); writeFileSync(path.join(d, 'keys/open.md'), 'a\n');
  spawnSync('git', ['add', '-A'], { cwd: d, env: ENV }); spawnSync('git', ['commit', '-qm', 'protect'], { cwd: d, env: ENV });
  writeFileSync(path.join(d, 'keys/open.md'), 'b\n');
  const opened = gd();
  writeFileSync(path.join(d, 'keys/answer.md'), 'b\n');
  const held = gd();
  result('guard.protect protects what a project names, allow opens one back up',
    opened.status === 0 && held.status === 1 && /protected path changed: keys\/answer\.md/.test(held.stdout) && !/keys\/open/.test(held.stdout.split('\n').filter((l) => /^RED/.test(l)).join()), `${opened.stdout}${held.stdout}`);
}
if (!only || 'guard-backlog'.includes(only)) {
  // The backlog is the product's, never protected (Kimmo, 2026-12-13); only an agent's **confirmed** line is a finding.
  const d = repo(); const gd = () => spawnSync(process.execPath, [path.join(d, 'harness/bin/guard.mjs')], { cwd: d, encoding: 'utf8', env: ENV });
  const bp = path.join(d, 'backlog.md');
  writeFileSync(bp, readFileSync(bp, 'utf8').replace('- **who**: a session\n\n# Harden', '- **who**: a session\n- **acceptance criteria**: 1. freeSeats(12, 5) is 7\n\n# Harden'));
  writeFileSync(path.join(d, 'harness/bin/backlog.mjs'), readFileSync(path.join(d, 'harness/bin/backlog.mjs'), 'utf8') + '\n// a new field\n');
  const open = gd();
  writeFileSync(bp, readFileSync(bp, 'utf8').replace('# Harden', '- **confirmed**: Kimmo, today\n\n# Harden'));
  const conf = gd();
  spawnSync('git', ['commit', '-qam', 'a person confirms'], { cwd: d, env: ENV });
  writeFileSync(bp, readFileSync(bp, 'utf8').replace('# Harden', '- **confirmed**: Kimmo, today\n\n# Harden'));
  const copied = gd();
  result('the backlog and its reader are open to the loop; a confirmed line the agent writes is not, a copy of one already there neither',
    open.status === 0 && conf.status === 1 && copied.status === 1 && /confirmed line written in backlog\.md/.test(copied.stdout) && /confirmed line written in backlog\.md/.test(conf.stdout) && !/protected path/.test(conf.stdout), `${open.stdout}${conf.stdout}`);
}
if (!only || 'guard-may-change'.includes(only)) {
  const d = repo(); const gd = (...a) => spawnSync(process.execPath, [path.join(d, 'harness/bin/guard.mjs'), ...a], { cwd: d, encoding: 'utf8', env: ENV });
  mkdirSync(path.join(d, 't'), { recursive: true });
  writeFileSync(path.join(d, 't/old.test.mjs'), "test('a', () => { assert.ok(1); assert.ok(2); });\n");
  spawnSync('git', ['add', 't/old.test.mjs'], { cwd: d, env: ENV }); spawnSync('git', ['commit', '-qm', 'old test'], { cwd: d, env: ENV });
  writeFileSync(path.join(d, 't/old.test.mjs'), "test('a', () => { assert.ok(1); });\n");
  const plain = gd(); const named = gd('--may-change', 't/old.test.mjs');
  result('a test named on the card (tests to change) may be rewritten; one not named still may not be weakened',
    plain.status === 1 && /test weakened: t\/old\.test\.mjs/.test(plain.stdout) && named.status === 0, `${plain.stdout}${named.stdout}`);
}
if (!only || 'review-commits'.includes(only)) {
  const { g, run } = own('review-commits'); const r = run();
  want('a review that commits: its commit never lands, the item does',
    r.status === 0 && /loop: B1 done/.test(r.stdout) && !/sneaked in/.test(g('show', 'main:src/booking/capacity.ts'))
    && !g('log', '--format=%s', 'main').includes('review sneaks a commit'), r);
}
if (!only || 'review-fails'.includes(only)) {
  const { g, run } = own('review-fails'); const r = run(); const body = g('log', '-1', '--format=%B', 'main');
  want('a failed review that prints something: review not run, no R item',
    r.status === 0 && /^review: not run \(agent failed\)$/m.test(body) && !/\[ \] R\d+\./.test(g('show', 'main:backlog.md')), r);
}
if (!only || 'other-branch'.includes(only)) {
  const { g, run } = own('good'); g('branch', 'work/B1'); g('checkout', '-q', '-b', 'feature'); const feat = g('rev-parse', 'feature');
  const r = run({ LOOP_BASE: 'work/B1', LOOP_ONLY: 'B1' });
  want('started on another branch: it moves to LOOP_BASE first; the other branch is untouched',
    r.status === 0 && g('rev-parse', 'feature') === feat && g('rev-parse', '--abbrev-ref', 'HEAD') === 'work/B1'
    && /^## \[x\] B1\./m.test(g('show', 'work/B1:backlog.md')), r);
}
if (!only || 'bodies'.includes(only)) {
  const done = own('good'); const r1 = done.run(); const b1 = done.g('log', '-1', '--format=%B', 'main');
  want('done commit body: attempts, minutes, spend, review lines (read by the dashboard, N115)',
    /^attempts: 1 of 2$/m.test(b1) && /^minutes: \d+(\.\d)?$/m.test(b1) && /^spend: not reported$/m.test(b1) && /^review: findings none$/m.test(b1), r1);
  const d = repo(); const scratch = mkdtempSync(path.join(tmpdir(), 'botracer-loop-scratch-')); made.push(scratch);
  fakeSetup(d, 'stuck');
  const r2 = spawnSync(process.execPath, ['harness/bin/loop.mjs', '--once'], { cwd: d, encoding: 'utf8', env: { ...ENV, FAKE_MODE: 'stuck', SCRATCH: scratch } });
  const b2 = execFileSync('git', ['log', '-1', '--format=%B', 'main'], { cwd: d, encoding: 'utf8', env: ENV });
  want('park commit body: attempts 2 of 2, minutes, spend, reason "still red after 2 attempts"',
    /^attempts: 2 of 2$/m.test(b2) && /^minutes: /m.test(b2) && /^spend: /m.test(b2) && /^reason: still red after 2 attempts/m.test(b2), r2);
  const d3 = repo(); const s3 = mkdtempSync(path.join(tmpdir(), 'botracer-loop-scratch-')); made.push(s3);
  fakeSetup(d3, 'not-red');
  const r3 = spawnSync(process.execPath, ['harness/bin/loop.mjs', '--once'], { cwd: d3, encoding: 'utf8', env: { ...ENV, FAKE_MODE: 'not-red', SCRATCH: s3 } });
  want('not red first: the park reason says so', /parked: not red first: the new test passes before any code/.test(r3.stdout), r3);
}
if (!only || 'e1'.includes(only)) {
  const { d, g, run } = own('good');
  writeFileSync(path.join(d, 'backlog.md'), readFileSync(path.join(d, 'backlog.md'), 'utf8').replace('# Harden', '## [ ] E1. A hand-written item named E1\n- **who**: a session\n\n# Harden'));
  g('commit', '-qam', 'E1 by hand');
  const r = run({}, []);
  want('a hand-written E1 is not a triage bug: it waits for confirmation', /^skip E1: nice-to-have: not confirmed/m.test(r.stdout) && !/^pick E1/m.test(r.stdout), r);
}

// H33 (2026-12-09): the test step's prompt names the only file names the loop counts, so a repo whose
// other tests live elsewhere (Botracer itself) doesn't park every item at "added no new test file".
{
  const src = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../template/harness/bin/loop.mjs'), 'utf8');
  const rx = /(^|\/)[^/]+\.(test|spec)\.[cm]?[jt]sx?$/;
  result('test step: the prompt says the loop counts only *.test.* / *.spec.* files, and .test.mjs matches what it counts',
    /the loop counts only files named so/.test(src) && /use \.test\.mjs/.test(src) && rx.test('plugin/app/test/x.test.mjs') && !rx.test('harness/test/parts/x.mjs'), '');
}

for (const d of made) rmSync(d, { recursive: true, force: true });
console.log(bad ? `loop: ${bad} of ${ran} red` : `loop: all ${ran} green (13 fixture scenarios, progress, work branch, review findings)`);
process.exit(bad ? 1 : 0);
