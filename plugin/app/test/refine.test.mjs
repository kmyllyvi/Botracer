// H67 (E11): Refine fills an incomplete card, ending in one Confirm. Design accepted by Kimmo 2026-12-12 (Doop
// canvas 2Wn5inu0zd, "Work · Refine: button, PM working, one Confirm, or chat options"). This half is the app's
// side without a browser; the open card in real Chrome is refine-browser.test.mjs.
//
// The contract this test holds the build to (plugin/app/work.mjs, each routed in server.mjs):
//   board()                          a Backlog card carries incomplete: true when a field of H36's shape is
//                                    empty or the loop won't take it; a done card is never incomplete
//   refine({ path, id })             → { ok: true } at once; the PM works on the card in the background.
//                                    Refused with one plain line (file untouched): a done card, a card being
//                                    built, a card id that isn't in the backlog.     POST /api/work/refine
//   refineGet({ path, id })          → { status, proposed, question, error }      POST /api/work/refineget
//       status 'none'    no Refine on this card
//              'working' the PM is filling the blanks
//              'ask'     an open point the repo doesn't settle: question = { field, question, options (2-4 plain
//                        choices) }; one at a time
//              'confirm' proposed = { field: value } for the fields the PM filled; waits for Confirm
//              'failed'  error = one plain line
//   refineAnswer({ path, id, answer })   the person's pick; the PM finishes from it (next question or confirm)
//                                                                                 POST /api/work/refineanswer
//   refineConfirm({ path, id, values })  writes the proposal (values: the person's own edits to it first, which
//                                    win) like any edit (H66: through the backlog door, refused if the file
//                                    changed underneath); after it, status is 'none'.  POST /api/work/refineconfirm
//   refineDiscard({ path, id })      drops the proposal; nothing written; status 'none'.
//                                                                                 POST /api/work/refinediscard
//   Nothing is written to the backlog before Confirm.
//
// The PM, faked: BOTRACER_REFINE_FAKE names a JSON file, read when Refine is pressed, keyed by card id:
//   { "<id>": { "ms": <how long it works>, "fill": { field: value }, "ask": [{ field, question, choices }] } }
// Each ask is put to the person in turn; the picked choice becomes that field's proposed value. No model, no
// network; the real PM (the pm playbook, reading the repo and the docs) is what the app runs without it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-refine-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const FAKE = path.join(base, 'pm-fake.json');
process.env.BOTRACER_REFINE_FAKE = FAKE;
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');
const { open } = await import('../../../template/harness/bin/backlog.mjs');

// B2 lacks only its test plan; H1 is an old-shape card that lacks a product choice (who reads the slow log).
const BACKLOG = `# Backlog

# Build

## [x] B0. Landing page
- **why**: I1
- **who**: a session

## [ ] B1. Show free seats in a class (I1)
- **why**: I1
- **done when**: freeSeats(12, 5) is 7, in a test
- **who**: a session

## [ ] B2. Show free seats on the class card (I1)
- **why**: I1
- **description**: the class card shows the free seats
- **design**: none needed
- **acceptance criteria**:
  1. the class card says how many seats are left
  2. a full class says full
- **sprint**: 1
- **relates to**: B1
- **blocked by**: B0
- **blocks**: H1
- **who**: a session
- **owner**: the team

# Harden

## [ ] H1. Log slow requests
- **why**: nice to have
- **who**: a session
`;
const PM = {
  B2: { ms: 400, fill: { 'test plan': 'a unit test of freeSeats and a screen check of the class card' } },
  H1: { ms: 200, fill: { description: 'a request slower than 2 s is written to the slow log', 'test plan': 'a unit test with a fake clock' },
    ask: [{ field: 'owner', question: 'Who reads the slow log?', choices: ['The team', 'Ops on call', 'Nobody yet'] }] },
};
writeFileSync(FAKE, JSON.stringify(PM));

let n = 0;
function gym() {
  const g = practiceRepo(path.join(base, 'work'), `gym${++n}`);
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  writeFileSync(path.join(g.d, 'backlog.md'), BACKLOG);
  sh('commit', '-qam', 'H67 fixture'); sh('push', '-q', 'origin', 'main');
  const head = sh('rev-parse', 'HEAD').stdout.trim();
  const file = path.join(g.d, 'backlog.md');
  return { ...g, sh, file, head, text: () => readFileSync(file, 'utf8'), diff: () => sh('diff', head, '--', 'backlog.md').stdout };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(g, id, want, ms = 15000) {
  const t = Date.now();
  let s;
  while (Date.now() - t < ms) {
    s = await W.refineGet({ path: g.d, id });
    if (s.status === want) return s;
    if (s.status === 'failed') assert.fail(`${id}: Refine failed: ${s.error}`);
    await sleep(50);
  }
  assert.fail(`${id}: Refine never reached ${want} (last: ${JSON.stringify(s)})`);
}
const cardOn = async (g, id) => {
  const b = await W.board({ path: g.d });
  assert.equal(b.ok, true, b.error);
  return Object.values(b.columns).flat().find((x) => x.id === id);
};

test('the app has Refine, and the page reaches it', () => {
  for (const f of ['refine', 'refineGet', 'refineAnswer', 'refineConfirm', 'refineDiscard']) assert.equal(typeof W[f], 'function', `work.mjs exports ${f}`);
  const server = readFileSync(new URL('../server.mjs', import.meta.url), 'utf8');
  for (const [route, fn] of [['refine', 'refine'], ['refineget', 'refineGet'], ['refineanswer', 'refineAnswer'], ['refineconfirm', 'refineConfirm'], ['refinediscard', 'refineDiscard']]) {
    assert.ok(new RegExp(`'POST /api/work/${route}':[^\\n]*${fn}\\(`).test(server), `server.mjs routes POST /api/work/${route} to work.mjs ${fn}`);
  }
});

test('an incomplete card is marked so on the board; a done card is not', async () => {
  const g = gym();
  assert.equal((await cardOn(g, 'B2'))?.incomplete, true, 'B2, with no test plan, is incomplete');
  assert.equal((await cardOn(g, 'H1'))?.incomplete, true, 'H1, an old-shape card, is incomplete');
  assert.ok(!(await cardOn(g, 'B0'))?.incomplete, 'B0 is done: no Refine');
});

test('a card missing only its test plan: the PM works in the background, then one Confirm writes it', async () => {
  const g = gym();
  const before = g.text();
  assert.equal((await W.refineGet({ path: g.d, id: 'B2' })).status, 'none', 'before Refine there is nothing to confirm');
  const t0 = Date.now();
  const r = await W.refine({ path: g.d, id: 'B2' });
  assert.equal(r.ok, true, r.error);
  assert.ok(Date.now() - t0 < PM.B2.ms, 'Refine answers at once; the PM works in the background');
  assert.equal((await W.refineGet({ path: g.d, id: 'B2' })).status, 'working', 'the card shows the PM working');
  assert.equal(g.text(), before, 'nothing is written while the PM works');
  const s = await until(g, 'B2', 'confirm');
  assert.equal(s.question ?? null, null, 'nothing to ask: the repo settles it');
  assert.deepEqual(s.proposed, PM.B2.fill, 'the proposal is the test plan, and only the field that was empty');
  assert.equal(g.text(), before, 'the file is unchanged until Confirm is pressed');
  assert.equal(g.sh('rev-parse', 'HEAD').stdout.trim(), g.head, 'nothing committed before Confirm');
  const c = await W.refineConfirm({ path: g.d, id: 'B2' });
  assert.equal(c.ok, true, c.error);
  assert.equal(open(g.d).read('B2').testPlan, PM.B2.fill['test plan'], 'Confirm writes the test plan to backlog.md');
  assert.match(g.diff(), /^\+.*\*\*test plan\*\*.*screen check of the class card/m, 'git diff shows it');
  assert.match(g.sh('show', 'HEAD:backlog.md').stdout, /screen check of the class card/, 'committed like any edit (H66)');
  assert.equal(g.sh('diff', '--numstat', g.head, '--', 'backlog.md').stdout.trim().split('\t')[1], '0', 'no line of the card is lost');
  assert.equal((await W.refineGet({ path: g.d, id: 'B2' })).status, 'none', 'after Confirm the proposal is gone');
});

test('the person can change a proposed value before Confirm, and theirs is what is written', async () => {
  const g = gym();
  await W.refine({ path: g.d, id: 'B2' });
  await until(g, 'B2', 'confirm');
  const c = await W.refineConfirm({ path: g.d, id: 'B2', values: { 'test plan': 'my own test plan' } });
  assert.equal(c.ok, true, c.error);
  assert.equal(open(g.d).read('B2').testPlan, 'my own test plan');
});

test('a card missing a product choice asks it as buttons first, then ends in the same one Confirm', async () => {
  const g = gym();
  const before = g.text();
  const r = await W.refine({ path: g.d, id: 'H1' });
  assert.equal(r.ok, true, r.error);
  const a = await until(g, 'H1', 'ask');
  assert.equal(a.question?.field, 'owner', 'the open point names the field it settles');
  assert.equal(a.question?.question, 'Who reads the slow log?');
  assert.deepEqual(a.question?.options, PM.H1.ask[0].choices, 'the choices are plain buttons, two to four');
  assert.equal(g.text(), before, 'nothing is written while the question is open');
  const ans = await W.refineAnswer({ path: g.d, id: 'H1', answer: 'Ops on call' });
  assert.equal(ans.ok ?? true, true, ans.error);
  const s = await until(g, 'H1', 'confirm');
  assert.deepEqual(s.proposed, { ...PM.H1.fill, owner: 'Ops on call' }, 'the PM finishes the card from the answer');
  assert.equal(g.text(), before, 'still nothing written before Confirm');
  const c = await W.refineConfirm({ path: g.d, id: 'H1' });
  assert.equal(c.ok, true, c.error);
  const it = open(g.d).read('H1');
  assert.equal(it.fields.owner, 'Ops on call');
  assert.equal(it.fields.description, PM.H1.fill.description);
  assert.equal(it.testPlan, PM.H1.fill['test plan']);
  assert.equal(it.fields.why, 'nice to have', 'the old card\'s own lines stay');
  for (const f of ['design', 'sprint', 'blocked by']) assert.equal(it.fields[f] ?? '', '', `${f}, which the PM did not fill, stays empty: nothing invented`);
});

test('Discard drops the proposal and leaves the file byte for byte', async () => {
  const g = gym();
  const before = readFileSync(g.file);
  await W.refine({ path: g.d, id: 'B2' });
  await until(g, 'B2', 'confirm');
  const d = await W.refineDiscard({ path: g.d, id: 'B2' });
  assert.equal(d.ok ?? true, true, d.error);
  assert.equal((await W.refineGet({ path: g.d, id: 'B2' })).status, 'none', 'the proposal is gone');
  assert.ok(readFileSync(g.file).equals(before), 'backlog.md is byte for byte as it was');
  assert.equal(g.sh('rev-parse', 'HEAD').stdout.trim(), g.head, 'nothing committed');
  assert.equal((await W.refineConfirm({ path: g.d, id: 'B2' })).ok, false, 'a Confirm after Discard writes nothing');
  assert.ok(readFileSync(g.file).equals(before), 'still byte for byte');
  // Discard while a question is open drops it too
  await W.refine({ path: g.d, id: 'H1' });
  await until(g, 'H1', 'ask');
  await W.refineDiscard({ path: g.d, id: 'H1' });
  assert.equal((await W.refineGet({ path: g.d, id: 'H1' })).status, 'none');
  assert.ok(readFileSync(g.file).equals(before), 'byte for byte after discarding an open question');
});

test('Confirm writes like any edit: a field changed underneath is refused and the other write stands', async () => {
  const g = gym();
  await W.refine({ path: g.d, id: 'B2' });
  await until(g, 'B2', 'confirm');
  writeFileSync(g.file, g.text().replace('- **owner**: the team', '- **owner**: the team\n- **test plan**: written elsewhere'));
  const underneath = g.text();
  const c = await W.refineConfirm({ path: g.d, id: 'B2' });
  assert.equal(c.ok, false, 'a proposal made on a stale reading is refused');
  assert.ok(typeof c.error === 'string' && !c.error.includes('\n'), 'one plain line');
  assert.match(c.error, /changed/i, `it says the backlog changed (${c.error})`);
  assert.equal(g.text(), underneath, 'the other session\'s write stands, nothing merged');
});

test('Refine is refused for a done card and a card id that does not exist, with the file untouched', async () => {
  const g = gym();
  const before = g.text();
  for (const [id, re] of [['B0', /done/i], ['Z9', /Z9/]]) {
    const r = await W.refine({ path: g.d, id });
    assert.equal(r.ok, false, `${id}: refused`);
    assert.ok(typeof r.error === 'string' && r.error && !r.error.includes('\n'), `${id}: one plain line`);
    assert.match(r.error, re, `${id}: ${r.error}`);
  }
  assert.equal(g.text(), before);
});

test('a card with a build running can\'t be refined', { timeout: 120000 }, async () => {
  const g = gym();
  g.mode('sleep');
  const s = await W.start({ path: g.d, id: 'B1' });
  assert.equal(s.ok ?? true, true, s.error);
  try {
    for (let t = 0; t < 300 && W.get({ path: g.d, id: 'B1' }).status !== 'running'; t++) await sleep(100);
    assert.equal(W.get({ path: g.d, id: 'B1' }).status, 'running', 'B1 is building');
    const before = g.text();
    const r = await W.refine({ path: g.d, id: 'B1' });
    assert.equal(r.ok, false, 'Refine on a card being built is refused');
    assert.match(r.error, /build/i, `the reason names the build (${r.error})`);
    assert.equal(g.text(), before);
  } finally {
    W.stop({ path: g.d, id: 'B1' });
  }
});
