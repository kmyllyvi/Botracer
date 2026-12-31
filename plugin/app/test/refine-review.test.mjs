// H67, review of the first build: (1) a field the PM can't fill is named, not dropped; (2) Refine is offered only
// where a field is empty, and never ends in a Confirm with nothing to write.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-refine-review-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const FAKE = path.join(base, 'pm-fake.json');
process.env.BOTRACER_REFINE_FAKE = FAKE;
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');

const full = (extra = '') => `- **description**: the class card shows the free seats
- **design**: none needed
- **acceptance criteria**:
  1. the class card says how many seats are left
- **sprint**: 1
- **relates to**: B1
- **blocked by**: B0
- **blocks**: B1
- **who**: a session
${extra}`;
// C1 lacks its test plan and owner; C2 lacks its owner only; C3 has every field but is a nice-to-have nobody confirmed.
const BACKLOG = `# Backlog

# Build

## [x] B0. Landing page
- **who**: a session

## [ ] B1. Free seats (I1)
- **why**: I1
- **who**: a session

# Harden

## [ ] C1. Free seats on the card
${full()}
## [ ] C2. Free seats in the list
${full('- **test plan**: a unit test\n')}
## [ ] C3. Free seats in the footer
${full('- **test plan**: a unit test\n- **owner**: the team\n')}`;
writeFileSync(FAKE, JSON.stringify({ C1: { fill: { 'test plan': 'a unit test' } }, C2: { fill: {} }, C3: { fill: { owner: 'x' } } }));

const g = practiceRepo(path.join(base, 'work'), 'gym');
const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
writeFileSync(path.join(g.d, 'backlog.md'), BACKLOG);
sh('commit', '-qam', 'fixture'); sh('push', '-q', 'origin', 'main');
const head = sh('rev-parse', 'HEAD').stdout.trim();
const file = path.join(g.d, 'backlog.md');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function settled(id) {
  for (let t = 0; t < 300; t++) { const s = await W.refineGet({ path: g.d, id }); if (s.status !== 'working') return s; await sleep(50); }
  assert.fail(`${id}: the PM never finished`);
}
const cardOn = async (id) => Object.values((await W.board({ path: g.d })).columns).flat().find((x) => x.id === id);

test('a field the PM can\'t fill stays empty and is named next to the Confirm', async () => {
  assert.equal((await W.refine({ path: g.d, id: 'C1' })).ok, true);
  const s = await settled('C1');
  assert.equal(s.status, 'confirm');
  assert.deepEqual(s.proposed, { 'test plan': 'a unit test' });
  assert.deepEqual(s.left, ['owner'], 'owner, which the repo does not settle, is named');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /Still empty: \$\{esc\(s\.left\.join/, 'the open card names what stays empty');
  await W.refineDiscard({ path: g.d, id: 'C1' });
});

test('when the PM can fill nothing, there is no Confirm: the card says which fields stay empty', async () => {
  const before = readFileSync(file);
  assert.equal((await W.refine({ path: g.d, id: 'C2' })).ok, true);
  const s = await settled('C2');
  assert.equal(s.status, 'failed', 'no empty Confirm');
  assert.match(s.error, /owner/, s.error);
  assert.equal((await W.refineConfirm({ path: g.d, id: 'C2' })).ok, false, 'nothing to confirm');
  assert.ok(readFileSync(file).equals(before));
  await W.refineDiscard({ path: g.d, id: 'C2' });
});

test('a card with every field filled gets no Refine, whatever holds it in the loop', async () => {
  const c = await cardOn('C3');
  assert.ok(c, 'C3 is on the board');
  assert.ok(!c.incomplete, `C3 has every field (loop: ${(c.reasons || []).join('; ')}): no Refine`);
  const before = readFileSync(file);
  const r = await W.refine({ path: g.d, id: 'C3' });
  assert.equal(r.ok, false, 'Refine refused: nothing to fill');
  assert.ok(!r.error.includes('\n') && /filled/.test(r.error), r.error);
  assert.equal((await W.refineConfirm({ path: g.d, id: 'C3' })).ok, false);
  assert.ok(readFileSync(file).equals(before), 'backlog.md byte for byte');
  assert.equal(sh('rev-parse', 'HEAD').stdout.trim(), head, 'nothing committed');
});
