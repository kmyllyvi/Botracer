// Bug (Kimmo, 2026-12-23, screenshot on H41): Refine proposed a sprint that wasn't a number, so Confirm said
// "A sprint is its number, such as 11." and the proposal could never be written. Refine now proposes only what
// Confirm can write; a value it would refuse leaves the field empty and listed as such.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-refine-writable-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const FAKE = path.join(base, 'pm-fake.json');
process.env.BOTRACER_REFINE_FAKE = FAKE;
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');

const BACKLOG = `# Backlog

# Build

## [ ] B1. Show free seats (I1)
- **why**: I1
- **who**: a session
`;
writeFileSync(FAKE, JSON.stringify({
  B1: { ms: 50, fill: { sprint: 'Sprint 11 (E11)', 'relates to': 'B9', 'test plan': 'a unit test of freeSeats' } },
  // Seen on H41 (2026-12-23): the sprint asked as buttons in words; the pick became the value and Confirm refused it.
  B2: { ms: 50, fill: { 'test plan': 'a screen check' },
    ask: [{ field: 'sprint', question: 'Which sprint?', choices: ['Current sprint', 'Next sprint', 'Not in a sprint yet'] },
      { field: 'owner', question: 'Who owns it?', choices: ['The team', 'Ops'] }] },
}));
test('a sprint question offers only open sprints, plus Backlog; Backlog leaves the sprint empty', async () => {
  writeFileSync(FAKE, JSON.stringify({ ...JSON.parse(readFileSync(FAKE, 'utf8')), B3: { ms: 50, fill: { 'test plan': 'a check' },
    ask: [{ field: 'sprint', question: 'Which sprint?', choices: ['1', '11', '12', '13'] }] } }));
  const g = practiceRepo(path.join(base, 'work'), 'gym3');
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  for (const [n, retro] of [[1, false], [11, true], [12, false]]) {
    const d = path.join(g.d, 'loop/sprints', String(n)); mkdirSync(d, { recursive: true });
    writeFileSync(path.join(d, 'plan.md'), '# plan\n'); if (retro) writeFileSync(path.join(d, 'retro.md'), '# retro\n');
  }
  writeFileSync(path.join(g.d, 'backlog.md'), `${BACKLOG}\n## [ ] B3. Three (I1)\n- **why**: I1\n- **who**: a session\n`);
  sh('add', '-A'); sh('commit', '-qm', 'fixture'); sh('push', '-q', 'origin', 'main');
  assert.equal((await W.refine({ path: g.d, id: 'B3' })).ok, true);
  let s; const t = Date.now();
  while (Date.now() - t < 15000) { s = await W.refineGet({ path: g.d, id: 'B3' }); if (!['working', 'none'].includes(s.status)) break; await new Promise((r) => setTimeout(r, 50)); }
  assert.equal(s.status, 'ask', JSON.stringify(s));
  assert.deepEqual(s.question.options, ['12', 'Backlog (no sprint)'], 'old 1 (no retro), closed 11 and missing 13 are not offered');
  assert.equal((await W.refineAnswer({ path: g.d, id: 'B3', answer: 'Backlog (no sprint)' })).ok, true);
  s = await W.refineGet({ path: g.d, id: 'B3' });
  assert.equal(s.status, 'confirm');
  assert.ok(!('sprint' in s.proposed) && s.left.includes('sprint'));
});
const BACKLOG2 = `${BACKLOG}
## [ ] B2. Show free seats on the card (I1)
- **why**: I1
- **who**: a session
`;
test('a question whose choices Confirm would refuse is not asked; the field stays empty and Confirm writes the rest', async () => {
  const g = practiceRepo(path.join(base, 'work'), 'gym2');
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  writeFileSync(path.join(g.d, 'backlog.md'), BACKLOG2);
  sh('commit', '-qam', 'fixture'); sh('push', '-q', 'origin', 'main');
  assert.equal((await W.refine({ path: g.d, id: 'B2' })).ok, true);
  let s; const t = Date.now();
  while (Date.now() - t < 15000) { s = await W.refineGet({ path: g.d, id: 'B2' }); if (!['working', 'none'].includes(s.status)) break; await new Promise((r) => setTimeout(r, 50)); }
  assert.equal(s.status, 'ask', JSON.stringify(s));
  assert.equal(s.question.field, 'owner', 'the sprint question in words is not asked');
  assert.equal((await W.refineAnswer({ path: g.d, id: 'B2', answer: 'The team' })).ok, true);
  s = await W.refineGet({ path: g.d, id: 'B2' });
  assert.equal(s.status, 'confirm', JSON.stringify(s));
  assert.ok(!('sprint' in s.proposed) && s.left.includes('sprint'), 'the sprint is listed as still empty');
  const c = await W.refineConfirm({ path: g.d, id: 'B2' });
  assert.equal(c.ok, true, c.error);
});

test('a sprint that is not a number and an unknown card id are not proposed; the rest is, and Confirm writes it', async () => {
  const g = practiceRepo(path.join(base, 'work'), 'gym1');
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  writeFileSync(path.join(g.d, 'backlog.md'), BACKLOG);
  sh('commit', '-qam', 'fixture'); sh('push', '-q', 'origin', 'main');
  assert.equal((await W.refine({ path: g.d, id: 'B1' })).ok, true);
  let s; const t = Date.now();
  while (Date.now() - t < 15000) { s = await W.refineGet({ path: g.d, id: 'B1' }); if (!['working', 'none'].includes(s.status)) break; await new Promise((r) => setTimeout(r, 50)); }
  assert.equal(s.status, 'confirm', JSON.stringify(s));
  assert.deepEqual(s.proposed, { 'test plan': 'a unit test of freeSeats' });
  assert.ok(s.left.includes('sprint'), 'the sprint is listed as still empty');
  assert.ok(s.left.includes('relates to'), 'the unknown card id is listed as still empty');
  const c = await W.refineConfirm({ path: g.d, id: 'B1' });
  assert.equal(c.ok, true, c.error);
  assert.match(readFileSync(path.join(g.d, 'backlog.md'), 'utf8'), /\*\*test plan\*\*: a unit test of freeSeats/);
});
