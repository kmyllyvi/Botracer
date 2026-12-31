// H117 (Kimmo, 2026-12-28: "let's make build 60min cap", then "180min for whole ticket then"): in harness/autonomy.json
// caps.minutesPerItem limits the whole ticket and caps.minutesPerStep { implement, default } each agent step.
// Run for real: the loop and autofix.mjs in throw-away installs, with limits of a few seconds (0.1 minutes is 6 s) and
// a stand-in agent (no model, no spend) that does what its script says and writes a heartbeat, so how long each step
// was let run is read from the outside, however the loop stops it.
import assert from 'node:assert/strict';
import { after, describe, test } from 'node:test';
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|LOOP_|FAKE_|NODE_TEST_CONTEXT$)/.test(k)));
const made = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });

// ── the stand-in agent ─────────────────────────────────────────────────────────
// script.json: { <step>: [{ write, sleep, say, sayFirst }, …] }, one entry per call of that step (the last one repeats).
// Every call reports $0.10, at its end, so a call that is cut off reports nothing (sayFirst reports before it sleeps).
const AGENT = `import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const here = path.dirname(process.argv[1]); const step = process.env.LOOP_STEP;
const beats = path.join(here, 'beats');
const n = new Set((existsSync(beats) ? readFileSync(beats, 'utf8') : '').split('\\n').filter((l) => l.startsWith(step + ' ')).map((l) => l.split(' ')[1])).size;
const beat = () => appendFileSync(beats, step + ' ' + n + ' ' + Date.now() + '\\n');
beat(); setInterval(beat, 100).unref();
const list = JSON.parse(readFileSync(path.join(here, 'script.json'), 'utf8'))[step] || [{}];
const s = list[Math.min(n, list.length - 1)];
const print = () => process.stdout.write(JSON.stringify({ result: s.say || step + ' finished', total_cost_usd: 0.1 }) + '\\n');
for (const [f, t] of Object.entries(s.write || {})) { mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, t); }
if (s.sayFirst) print();
await new Promise((r) => setTimeout(r, s.sleep || 0));
beat();
if (!s.sayFirst) print();
`;
const HANG = 30000;   // longer than every limit under test
const RED_TEST = { 'src/seats.test.mjs': "import assert from 'node:assert/strict';\nimport { test } from 'node:test';\nimport { freeSeats } from './seats.mjs';\n\ntest('free seats', () => { assert.equal(freeSeats(12, 5), 7); });\n" };
const GOOD = { 'src/seats.mjs': 'export const freeSeats = (capacity, booked) => capacity - booked;\n' };
const WRONG = { 'src/seats.mjs': 'export const freeSeats = () => 0; // half done\n' };
const NONE = { say: 'Read it all.\nfindings: none' };
const ONE = { say: '## Findings\n1. A full class is not covered.\n\nfindings: 1' };

const ITEM = (id) => `## [ ] ${id}. Show free seats in a class (I1)\n- **why**: I1\n- **done when**: freeSeats(12, 5) is 7, in a test\n- **who**: a session\n`;
function install({ caps, script, id = 'B1', files = {} }) {
  const top = mkdtempSync(path.join(tmpdir(), 'h117-')); made.push(top);
  const d = path.join(top, 'repo'); const side = path.join(top, 'agent'); mkdirSync(side);
  writeFileSync(path.join(side, 'agent.mjs'), AGENT);
  writeFileSync(path.join(side, 'script.json'), JSON.stringify(script || {}));
  const all = {
    '.gitignore': 'logs/\nnode_modules/\n',
    'intent.md': '# Intent\n\nA booking app for a small gym.\n\n## I1. Free seats\n- **outcome**: a member sees how many seats are left\n- **confirmed**: Robin Keller, 2026-10-01\n',
    'backlog.md': `# Backlog\n\n# Build\n\n${ITEM(id)}`,
    'harness/bin/cases.mjs': "export const CONFIRMERS = ['Robin Keller'];\n",
    'harness/bin/check.mjs': "console.log('check: all green');\n",
    'harness/autonomy.json': `${JSON.stringify({ level: 1, agent: [process.execPath, path.join(side, 'agent.mjs')], base: 'main', paused: false, caps: { itemsPerRun: 1, attemptsPerItem: 3, failuresInARow: 1, reviewRounds: 2, ...caps }, review: 'gate' }, null, 2)}\n`,
    ...files,
  };
  for (const [f, t] of Object.entries(all)) { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), t); }
  for (const f of ['loop.mjs', 'guard.mjs', 'backlog.mjs', 'autofix.mjs']) if (!files[`harness/bin/${f}`]) copyFileSync(path.join(ROOT, 'harness/bin', f), path.join(d, 'harness/bin', f));
  const git = (...a) => execFileSync('git', a, { cwd: d, encoding: 'utf8', env: ENV, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  git('init', '-q', '-b', 'main'); git('config', 'user.email', 'qa@example.invalid'); git('config', 'user.name', 'qa');
  git('add', '-A'); git('commit', '-q', '-m', 'install');
  return { top, d, side, git };
}
const run = (t, args, env = {}) => new Promise((res) => {
  const c = spawn(process.execPath, args, { cwd: t.d, env: { ...ENV, ...env }, timeout: 150000 });
  let out = ''; c.stdout.on('data', (x) => { out += x; }); c.stderr.on('data', (x) => { out += x; });
  c.on('close', (code) => res({ code, out }));
});
// Each agent call: its step, and how many seconds it was alive.
function callsOf(t) {
  const f = path.join(t.side, 'beats'); const m = new Map();
  for (const l of (existsSync(f) ? readFileSync(f, 'utf8') : '').split('\n').filter(Boolean)) {
    const [step, n, at] = l.split(' '); const key = `${step} ${n}`;
    const c = m.get(key) || { step, from: Number(at), to: 0 }; c.to = Math.max(c.to, Number(at)); m.set(key, c);
  }
  return [...m.values()].map((c) => ({ step: c.step, secs: (c.to - c.from) / 1000 }));
}
async function build(o, env = {}, args = []) {
  const t = install(o);
  const r = await run(t, ['harness/bin/loop.mjs', '--once', ...args], env);
  const calls = callsOf(t); const of = (step) => calls.filter((c) => c.step === step);
  const body = t.git('log', '-1', '--format=%B', 'main');
  const line = (k) => (body.match(new RegExp(`^${k}: .*$`, 'm')) || [''])[0];
  const show = (ref) => { try { return t.git('show', ref); } catch { return null; } };
  const parked = (readFileSync(path.join(t.d, 'backlog.md'), 'utf8').match(/^- \*\*parked\*\*: .*$/m) || [''])[0];
  return { ...t, ...r, calls, of, body, line, show, parked, total: calls.reduce((a, c) => a + c.secs, 0), seen: `${JSON.stringify(calls)}\n${r.out}\n${body}` };
}
const isDone = (b, id = 'B1') => assert.match(b.body, new RegExp(`^loop: ${id} done`), b.seen);
const isParked = (b, id = 'B1') => { assert.equal(b.code, 0, b.seen); assert.match(b.body, new RegExp(`^loop: ${id} parked`), b.seen); assert.ok(b.parked, b.seen); };
// Nothing in the done commit may read as the Reviewer's approval: the app and merge.mjs go by these lines.
const notApproved = (b) => { assert.ok(b.line('review'), `the result has a review line\n${b.seen}`); assert.doesNotMatch(b.body, /^\s*(review:\s*)?findings:?\s*none\b/im, b.seen); };
const SLACK = 2.5;   // seconds a stop may come late on a busy machine

describe('the loop\'s limits', { concurrency: 5 }, () => {
  test('1: building gets its own limit, every other step the default one', async () => {
    const b = await build({ caps: { minutesPerItem: 2, minutesPerStep: { implement: 0.25, default: 0.1 } },
      script: { test: [{ write: RED_TEST }], implement: [{ write: GOOD, sleep: 8000 }], review: [{ ...NONE, sleep: HANG }] } });
    isDone(b);
    assert.equal(b.of('implement').length, 1, b.seen);
    assert.ok(b.of('implement')[0].secs >= 7.5, `building ran on past the default 6 s\n${b.seen}`);
    assert.doesNotMatch(b.body, /building was cut off/i, `building was not cut off\n${b.seen}`);
    assert.ok(b.of('review')[0].secs <= 6 + SLACK, `the review was stopped at 6 s\n${b.seen}`);
    notApproved(b);
  });

  test('1: a test step that is cut off parks, naming the limit of the step, not the ticket\'s', async () => {
    const b = await build({ caps: { minutesPerItem: 2, minutesPerStep: { implement: 1, default: 0.05 } }, script: { test: [{ write: RED_TEST, sleep: HANG }] } });
    isParked(b);
    assert.ok(b.of('test')[0].secs <= 3 + SLACK, b.seen);
    assert.match(b.parked, /\b0\.05\b/, b.seen);
    assert.equal(b.of('implement').length, 0, b.seen);
  });

  test('1, 2: the ticket\'s minutes run out while building: no more tries, parked with the limit and each step\'s minutes, the work kept', async () => {
    const b = await build({ caps: { minutesPerItem: 0.25, minutesPerStep: { implement: 1, default: 1 } },
      script: { test: [{ write: RED_TEST, sleep: 3000 }], implement: [{ write: WRONG }, { sleep: HANG }] } });
    isParked(b);
    assert.equal(b.of('implement').length, 2, `the try that used the minutes up was the last\n${b.seen}`);
    assert.ok(b.total <= 15 + SLACK, `the steps together stayed inside the ticket's 15 s: ${b.total}\n${b.seen}`);
    const l = b.parked.replace(/\d{4}-\d{2}-\d{2}/, '').replace(/ Partial work kept on.*$/, '');
    assert.match(l, /\b0\.25\b/, `the line names the limit: ${l}`);
    const rest = l.replace(/\b0\.25\b/, '');
    assert.match(rest, /\btest\b\D{0,30}\d|\d[^,;]{0,20}\btest\b/i, `the line gives the test step's minutes: ${l}`);
    assert.match(rest, /\b(build|implement)\w*\D{0,30}\d|\d[^,;]{0,20}\b(build|implement)/i, `the line gives the building minutes: ${l}`);
    assert.equal(b.show('parked/B1:src/seats.mjs'), WRONG['src/seats.mjs'].trim(), 'the work so far is on parked/B1');
    assert.equal(b.show('main:src/seats.mjs'), null, 'and not on the base');
  });

  test('3: they run out while building, but the tests are green: the work is kept, no review starts, nothing reads as approved', async () => {
    const b = await build({ caps: { minutesPerItem: 0.1, minutesPerStep: { implement: 1, default: 1 } },
      script: { test: [{ write: RED_TEST }], implement: [{ write: GOOD, sleep: HANG }], review: [NONE] } });
    isDone(b);
    assert.equal(b.of('review').length, 0, b.seen);
    assert.ok(b.total <= 6 + SLACK, b.seen);
    assert.equal(b.show('main:src/seats.mjs'), GOOD['src/seats.mjs'].trim());
    assert.match(b.body, /cut off at [\d.]+ min/i, b.seen);
    notApproved(b);
  });

  test('3: they run out during the review: the green commit is kept, no further step, and what a cut-off review had printed is no approval', async () => {
    const b = await build({ caps: { minutesPerItem: 0.2, minutesPerStep: { implement: 1, default: 1 } },
      script: { test: [{ write: RED_TEST, sleep: 4000 }], implement: [{ write: GOOD }], review: [{ ...NONE, sayFirst: true, sleep: HANG }] } });
    isDone(b);
    assert.deepEqual(b.calls.map((c) => c.step), ['test', 'implement', 'review'], b.seen);
    assert.ok(b.total <= 12 + SLACK, `inside the ticket's 12 s: ${b.total}\n${b.seen}`);
    assert.equal(b.show('main:src/seats.mjs'), GOOD['src/seats.mjs'].trim());
    notApproved(b);
  });

  test('3: they run out during a fix: the half-done fix is dropped, the last green commit is kept, no further step', async () => {
    const b = await build({ caps: { minutesPerItem: 0.2, minutesPerStep: { implement: 1, default: 1 } },
      script: { test: [{ write: RED_TEST, sleep: 4000 }], implement: [{ write: GOOD }], review: [ONE, NONE], fix: [{ write: WRONG, sleep: HANG }] } });
    isDone(b);
    assert.deepEqual(b.calls.map((c) => c.step), ['test', 'implement', 'review', 'fix'], b.seen);
    assert.ok(b.total <= 12 + SLACK, `inside the ticket's 12 s: ${b.total}\n${b.seen}`);
    assert.equal(b.show('main:src/seats.mjs'), GOOD['src/seats.mjs'].trim());
    notApproved(b);
  });

  test('3: they run out in the second review: the fix, whose tests were green, is kept, and is not approved', async () => {
    const b = await build({ caps: { minutesPerItem: 0.2, minutesPerStep: { implement: 1, default: 1 } },
      script: { test: [{ write: RED_TEST, sleep: 3000 }], implement: [{ write: GOOD }], review: [ONE, { ...NONE, sleep: HANG }], fix: [{ write: { 'src/full.mjs': 'export const full = true;\n' }, sleep: 2000 }] } });
    isDone(b);
    assert.deepEqual(b.calls.map((c) => c.step), ['test', 'implement', 'review', 'fix', 'review'], b.seen);
    assert.ok(b.total <= 12 + SLACK, `inside the ticket's 12 s: ${b.total}\n${b.seen}`);
    assert.equal(b.show('main:src/full.mjs'), 'export const full = true;');
    notApproved(b);
  });

  test('4: building cut off with green tests is named in the result, and its cost is said to be unknown', async () => {
    const b = await build({ caps: { minutesPerItem: 2, minutesPerStep: { implement: 0.1, default: 1 } },
      script: { test: [{ write: RED_TEST }], implement: [{ write: GOOD, sleep: HANG }], review: [NONE] } });
    isDone(b);
    assert.match(b.body, /building was cut off at 0\.1 min\b.*tests are green/i, b.seen);
    assert.match(b.line('review'), /findings none/, `there was time left, so it was reviewed\n${b.seen}`);
    assert.match(b.line('spend'), /^spend: \$0\.20\b.*(unknown|not known)/i, `test and review cost $0.10 each, building is unknown\n${b.seen}`);
  });

  test('4: building cut off with red tests: parked, named as cut off, its cost unknown', async () => {
    const b = await build({ caps: { attemptsPerItem: 1, minutesPerItem: 2, minutesPerStep: { implement: 0.1, default: 1 } },
      script: { test: [{ write: RED_TEST }], implement: [{ write: WRONG, sleep: HANG }] } });
    isParked(b);
    assert.match(b.body, /cut off at 0\.1 min\b/i, b.seen);
    assert.doesNotMatch(b.body, /tests are green/i, b.seen);
    assert.match(b.line('spend'), /^spend: \$0\.10\b.*(unknown|not known)/i, b.seen);
    assert.equal(b.show('parked/B1:src/seats.mjs'), WRONG['src/seats.mjs'].trim());
  });

  test('6: only the old minutesPerItem: it limits each step, building too, and the ticket has no limit', async () => {
    const b = await build({ caps: { minutesPerItem: 0.1 },
      script: { test: [{ write: RED_TEST, sleep: 3000 }], implement: [{ write: GOOD, sleep: HANG }], review: [{ ...NONE, sleep: 3000 }] } });
    isDone(b);
    assert.ok(b.of('implement')[0].secs <= 6 + SLACK, b.seen);
    assert.ok(b.total > 6 + SLACK, `more than one step's limit in all\n${b.seen}`);
    assert.match(b.line('review'), /findings none/, b.seen);
  });
});

// ── the automatic error fix ────────────────────────────────────────────────────
const E = 'E-d4e5f6';
const AUTOFIX = { base: 'main', remote: 'origin', backlog: 'backlog.md', triage: '', loop: 'node harness/bin/loop.mjs --once', pr: 'none' };
// A stand-in loop that writes down what autofix.mjs started it with.
const ASKED = `import { writeFileSync } from 'node:fs';
writeFileSync(process.env.ASKED_FILE, JSON.stringify({ args: process.argv.slice(2), env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('LOOP_'))) }));
process.exit(1);
`;
const withRemote = (t) => { const r = path.join(t.top, 'remote.git'); t.git('init', '-q', '--bare', '-b', 'main', r); t.git('remote', 'add', 'origin', r); t.git('push', '-q', 'origin', 'main'); return t; };
// The ticket limit autofix.mjs gave the loop: a LOOP_ variable or an argument, in minutes, that holds 90.
async function asked(caps) {
  const t = withRemote(install({ caps, id: E, files: { 'harness/autofix.json': JSON.stringify(AUTOFIX), 'harness/bin/loop.mjs': ASKED } }));
  const f = path.join(t.top, 'asked.json');
  const r = await run(t, ['harness/bin/autofix.mjs', '--run'], { ASKED_FILE: f });
  assert.ok(existsSync(f), `autofix.mjs started the loop\n${r.out}`);
  const a = JSON.parse(readFileSync(f, 'utf8'));
  const key = Object.keys(a.env).find((k) => Number(a.env[k]) === 90);
  const args = a.args.filter((x) => x !== '--once'); const byArg = args.some((x) => /(^|=)90$/.test(x));
  assert.ok(key || byArg, `the loop is given a ticket limit of 90 minutes (a LOOP_ variable or an argument); it got ${JSON.stringify(a)}`);
  return { limit: 90, as: (min) => (key ? { env: { [key]: String(min) }, args: [] } : { env: {}, args: args.map((x) => x.replace(/(^|=)90$/, `$1${min}`)) }) };
}

describe('the automatic error fix', { concurrency: 3 }, () => {
  test('7: it gives the loop 90 minutes for the ticket, and its CI job is allowed longer than that', async () => {
    const { limit } = await asked({ minutesPerItem: 180, minutesPerStep: { implement: 60, default: 30 } });
    const yml = readFileSync(path.join(ROOT, 'template/.github/workflows/autofix.yml'), 'utf8');
    const job = Number((yml.match(/^\s*timeout-minutes:\s*(\d+)/m) || [])[1]);
    assert.ok(job > limit, `the job stops at ${job} minutes, the ticket at ${limit}`);
  });

  test('6, 7: an install with only the old key gets the 90 too, not its limit per step, and the loop keeps to what it is given', async () => {
    const { as } = await asked({ minutesPerItem: 30 });
    const { env, args } = as(0.15);   // the same way in, with 9 s
    const b = await build({ caps: { minutesPerItem: 1 }, script: { test: [{ write: RED_TEST }], implement: [{ write: WRONG, sleep: HANG }] } }, env, args);
    isParked(b);
    assert.ok(b.total <= 9 + SLACK, `inside the 9 s it was given: ${b.total}\n${b.seen}`);
    assert.match(b.parked, /\b0\.15\b/, b.seen);
  });

  test('7: the repo\'s own ticket limit stands when it is lower than 90, and a long fix parks by it', async () => {
    const t = withRemote(install({ id: E, caps: { minutesPerItem: 0.15, minutesPerStep: { implement: 1, default: 1 } }, files: { 'harness/autofix.json': JSON.stringify(AUTOFIX) },
      script: { test: [{ write: RED_TEST }], implement: [{ write: WRONG, sleep: HANG }] } }));
    const r = await run(t, ['harness/bin/autofix.mjs', '--run']);
    const total = callsOf(t).reduce((a, c) => a + c.secs, 0);
    assert.equal(r.code, 0, r.out);
    assert.equal(t.git('log', '-1', '--format=%s', `origin/fix/${E}`), `loop: ${E} parked`, r.out);
    assert.ok(total <= 9 + SLACK, `inside the repo's own 9 s: ${total}\n${r.out}`);
    assert.match(t.git('log', '-1', '--format=%B', `origin/fix/${E}`), /\b0\.15\b/);
  });
});

// ── what is committed ──────────────────────────────────────────────────────────
test('the settings: 180 minutes for the ticket, 60 for building, 30 for every other step', () => {
  const { caps } = JSON.parse(readFileSync(path.join(ROOT, 'harness/autonomy.json'), 'utf8'));
  assert.equal(caps.minutesPerItem, 180);
  assert.deepEqual(caps.minutesPerStep, { implement: 60, default: 30 });
});

test('what installs get: the same loop and autofix, and INSTALL.md writes both limits; loop-minutes stays at 15', () => {
  for (const f of ['loop.mjs', 'autofix.mjs']) assert.equal(readFileSync(path.join(ROOT, 'template/harness/bin', f), 'utf8'), readFileSync(path.join(ROOT, 'harness/bin', f), 'utf8'), f);
  const md = readFileSync(path.join(ROOT, 'plugin/v0/INSTALL.md'), 'utf8');
  const caps = (md.match(/^ {2}- `caps`:[\s\S]*?(?=\n {2}- `)/m) || [''])[0];
  assert.match(caps, /`minutesPerItem` 180/); assert.match(caps, /minutesPerStep/);
  const row = md.split('\n').find((l) => l.includes('| `loop-minutes` |')) || '';
  assert.match(row, /<= 15 min/); assert.doesNotMatch(row, /half the default `minutesPerItem`/);
});
