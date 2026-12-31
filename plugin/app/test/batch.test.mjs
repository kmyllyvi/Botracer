// H35 (Kimmo, 2026-12-09 and 2026-12-11): one press of Build builds the next N ready cards in the Backlog's
// order, one after another (never together). N is harness/autonomy.json caps.itemsPerRun. A card that fails
// is parked with its reason and the batch goes on; it stops early after caps.failuresInARow parks in a row.
// Real harness scripts (loop, ready, guard) and the fake agent on a practice repo; no model, no network.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-batch-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');

const card = (id) => `## [ ] ${id}. Card ${id} (I1)\n- **why**: I1\n- **done when**: freeSeats(12, 5) is 7, in a test\n- **who**: a session\n\n`;
// Five ready cards B3..B7 (A..E) in this order; B1 and B2 of the practice repo are ticked so they don't take part.
function gym(name, { n = 3, stopAfter = 2, fail = [] } = {}) {
  const g = practiceRepo(path.join(base, 'work'), name);
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  const bl = path.join(g.d, 'backlog.md');
  writeFileSync(bl, readFileSync(bl, 'utf8').replace('## [ ] B1.', '## [x] B1.').replace('## [ ] B2.', '## [x] B2.').replace('# Build\n', `# Build\n\n${['B3', 'B4', 'B5', 'B6', 'B7'].map(card).join('')}`));
  const au = path.join(g.d, 'harness/autonomy.json');
  const a = JSON.parse(readFileSync(au, 'utf8')); a.caps.itemsPerRun = n; a.caps.failuresInARow = stopAfter; writeFileSync(au, `${JSON.stringify(a, null, 2)}\n`);
  sh('commit', '-qam', 'five cards'); sh('push', '-q', 'origin', 'main');
  // The fake agent writes a test that is already green for the cards in `fail`: the loop parks them.
  const agent = path.join(g.scratch, 'agent.sh');
  writeFileSync(agent, readFileSync(agent, 'utf8').replace('mode="$(cat', `case " ${fail.join(' ')} " in *" $LOOP_ITEM "*) echo not-red > "${g.scratch}/mode.$LOOP_ITEM";; esac\nmode="$(cat "${g.scratch}/mode.$LOOP_ITEM" 2>/dev/null || cat`));
  return g;
}
async function finish(repo) {
  for (let t = 0; t < 600; t++) { const b = W.batchGet({ path: repo }); if (b.run && b.run.status !== 'running') return b.run; await new Promise((r) => setTimeout(r, 200)); }
  throw new Error('the batch did not end in 120 s');
}

test('the plan is the top N ready cards in the Backlog order, N read from itemsPerRun', async () => {
  const g = gym('plan', { n: 3 });
  const p = await W.batchPlan({ path: g.d });
  assert.equal(p.ok, true);
  assert.deepEqual(p.ids, ['B3', 'B4', 'B5']);   // 5 ready - 3 = 2 left (XD, XE)
  assert.equal(p.n, 3);
  const g2 = gym('plan2', { n: 2 });
  assert.deepEqual((await W.batchPlan({ path: g2.d })).ids, ['B3', 'B4']);
});

test('the current sprint\'s ready cards go first, then the Backlog fills the rest (Kimmo, 2026-12-12)', async () => {
  const g = gym('sprint-first', { n: 3 });
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  const { mkdirSync } = await import('node:fs');
  mkdirSync(path.join(g.d, 'loop/sprints/01'), { recursive: true });
  writeFileSync(path.join(g.d, 'loop/sprints/01/plan.md'), '# Sprint 1 plan\n\nconfirmedBy: owner\n\n## Sprint goal\n\n**Two cards.**\n\n| Id | Card | Item |\n|---|---|---|\n| S1-1 | B6 | **six** | must |\n| S1-2 | B5 | **five** | must |\n');
  sh('add', 'loop/sprints/01/plan.md'); sh('commit', '-qm', 'sprint 1'); sh('push', '-q', 'origin', 'main');
  const p = await W.batchPlan({ path: g.d });
  // sprint cards in the Backlog's order (B5 before B6), then the first Backlog card (B3), which joins the sprint
  assert.deepEqual(p.ids, ['B5', 'B6', 'B3']);
  assert.deepEqual(p.fromBacklog, ['B3']);
});

test('one press builds A, B, C one after another; D and E are untouched', async () => {
  const g = gym('three');
  const s = await W.batchStart({ path: g.d });
  assert.equal(s.ok, true, s.error);
  const run = await finish(g.d);
  assert.deepEqual(run.results.map((x) => [x.id, x.state]), [['B3', 'green'], ['B4', 'green'], ['B5', 'green']], JSON.stringify(run.results));
  // never together: each card started only after the one before had ended
  for (let i = 1; i < run.results.length; i++) assert.ok(run.results[i].started >= run.results[i - 1].ended, `${run.results[i].id} started before ${run.results[i - 1].id} ended`);
  assert.ok(g.onRemote('work/B3') && g.onRemote('work/B4') && g.onRemote('work/B5'));
  assert.ok(!g.onRemote('work/B6') && !g.onRemote('work/B7'));
  assert.equal(W.get({ path: g.d, id: 'B6' }).status, 'gone');
});

test('a failing card is parked with its reason and the batch goes on to 3 attempts', async () => {
  const g = gym('one-fails', { fail: ['B4'] });
  await W.batchStart({ path: g.d });
  const run = await finish(g.d);
  assert.deepEqual(run.results.map((x) => [x.id, x.state]), [['B3', 'green'], ['B4', 'answer'], ['B5', 'green']]);
  assert.ok(run.results[1].reason, 'the parked card says why');
  assert.equal(run.stoppedEarly, '');
});

test('two parks in a row stop the batch early (failuresInARow)', async () => {
  const g = gym('two-fail', { fail: ['B3', 'B4'] });
  await W.batchStart({ path: g.d });
  const run = await finish(g.d);
  assert.deepEqual(run.results.map((x) => x.id), ['B3', 'B4']);
  assert.match(run.stoppedEarly, /2 parked in a row/);
  assert.equal(W.get({ path: g.d, id: 'B5' }).status, 'gone');
});

test('a second press while a batch runs starts nothing new', async () => {
  const g = gym('twice', { n: 1 });
  const a = await W.batchStart({ path: g.d });
  const b = await W.batchStart({ path: g.d });
  assert.equal(a.ok, true);
  assert.equal(b.already, true);
  await finish(g.d);
});
