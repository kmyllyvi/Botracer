// H66 (E11): the open card's fields can be changed, and each change is saved to git. Design accepted by Kimmo
// 2026-12-12 (Doop canvas 2Wn5inu0zd, "Work · One card everywhere … every field editable" and "Work · Open card
// states: refused edit, locked while building, old card with gaps"). This half is the write, without a browser;
// the open card in real Chrome is card-edit-browser.test.mjs.
//
// The contract this test holds the build to:
//   backlog door (H13, template/harness/bin/backlog.mjs):
//     open(root).edit(id, field, value, { was }) → { ok: true } | { ok: false, error }
//       field: a key of the card's shape, lower case as written in backlog.md ('title', 'acceptance criteria', …)
//       was:   the value the person saw (the door's own reading of it; '' for a field the card doesn't have)
//              a `was` that no longer matches the file is refused ("the backlog changed"), nothing written
//   the app (plugin/app/work.mjs), its route POST /api/work/edit in server.mjs:
//     editCard({ path, id, field, value, was }) → the same answer; writes through the door, at once, in the
//     repo's checkout (no Claude). Refused with a plain line, the file untouched: a card with a build running,
//     a done card, a field the app derives (state, branch, pull request), a card id that doesn't exist.
//   After a write, board() shows the new value.
// Real harness scripts (loop, ready, guard, backlog) on the practice repo; the agent is a script; no model, no network.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-card-edit-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');
const { open } = await import('../../../template/harness/bin/backlog.mjs');

// The practice backlog, with B2 written in H36's shape and a done card B0. B1 and H1 are old-shape cards
// (why, done when, who only).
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
- **acceptance criteria**:
  1. the class card says how many seats are left
  2. a full class says full
- **test plan**: a unit test of freeSeats
- **relates to**: B1
- **who**: a session

# Harden

## [ ] H1. Log slow requests
- **why**: nice to have
- **who**: a session
`;

let n = 0;
function gym() {
  const g = practiceRepo(path.join(base, 'work'), `gym${++n}`);
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  writeFileSync(path.join(g.d, 'backlog.md'), BACKLOG);
  sh('commit', '-qam', 'H66 fixture'); sh('push', '-q', 'origin', 'main');
  const head = sh('rev-parse', 'HEAD').stdout.trim();
  const file = path.join(g.d, 'backlog.md');
  return {
    ...g, sh, file,
    text: () => readFileSync(file, 'utf8'),
    // what changed in backlog.md since the fixture: committed or not, either way it is in git's view
    diff: () => sh('diff', head, '--', 'backlog.md').stdout,
    numstat: () => { const [a, d] = (sh('diff', '--numstat', head, '--', 'backlog.md').stdout.trim().split('\t')); return { added: Number(a || 0), deleted: Number(d || 0) }; },
    block: (id) => { const t = readFileSync(file, 'utf8'); const at = t.indexOf(`] ${id}. `); const end = t.indexOf('\n## ', at); return t.slice(t.lastIndexOf('\n', at), end < 0 ? undefined : end); },
  };
}
const valueOf = (d, id, field) => {
  const it = open(d).read(id);
  if (field === 'title') return it.title;
  if (field === 'acceptance criteria') return it.acceptance;
  if (field === 'test plan') return it.testPlan;
  return it.fields[field] ?? '';
};
const boardField = async (d, id, field) => {
  const b = await W.board({ path: d });
  assert.equal(b.ok, true, b.error);
  const c = Object.values(b.columns).flat().find((x) => x.id === id);
  assert.ok(c, `${id} is on the board`);
  if (field === 'title') return c.title;
  return (c.fields || []).find(([k]) => k === field)?.[1] ?? '';
};

// The shape (H36) and a value of the right form for each field.
const SHAPE = [
  ['title', 'Log requests slower than 2 s'],
  ['description', 'a request over 2 s is written to the slow log'],
  ['design', 'none needed'],
  ['acceptance criteria', '1. a 3 s request is in the slow log\n2. a 1 s request is not'],
  ['test plan', 'a unit test with a fake clock'],
  ['sprint', '1'],
  ['relates to', 'B2'],
  ['blocked by', 'B1'],
  ['blocks', 'B2'],
  ['who', 'a person'],
  ['owner', 'the team'],
];

test('the door has an edit, and it refuses a stale value', () => {
  const g = gym();
  const bl = open(g.d);
  assert.equal(typeof bl.edit, 'function', 'the backlog door (H13) has edit(id, field, value, { was })');
  const r = bl.edit('B2', 'test plan', 'a unit test and a screen check', { was: 'a unit test of freeSeats' });
  assert.equal(r.ok, true, r.error);
  assert.equal(open(g.d).read('B2').testPlan, 'a unit test and a screen check');
  const before = g.text();
  const stale = bl.edit('B2', 'test plan', 'something else', { was: 'a unit test of freeSeats' });
  assert.equal(stale.ok, false, 'a value read before the file changed is refused');
  assert.match(stale.error, /changed/i, 'the refusal says the backlog changed');
  assert.equal(g.text(), before, 'nothing is written on a refusal');
});

test('every field of the shape can be changed, and each change is in git and on the board', async () => {
  const g = gym();
  const others = ['B0', 'B1', 'B2'].map((id) => [id, g.block(id)]);
  for (const [field, value] of SHAPE) {
    const r = await W.editCard({ path: g.d, id: 'H1', field, value, was: valueOf(g.d, 'H1', field) });
    assert.equal(r.ok, true, `${field}: ${r.error}`);
    assert.equal(valueOf(g.d, 'H1', field), value, `${field} reads back from backlog.md as written`);
  }
  const diff = g.diff();
  for (const [field, value] of SHAPE) for (const line of value.split('\n')) assert.ok(diff.includes(line.replace(/^\d+\.\s*/, '')), `git diff shows the new ${field} (${line})`);
  for (const [id, text] of others) assert.equal(g.block(id), text, `${id}, not edited, is byte for byte as it was`);
  // the board, read again, shows what git now says
  for (const [field, value] of [['title', SHAPE[0][1]], ['test plan', 'a unit test with a fake clock'], ['owner', 'the team']]) {
    assert.equal(await boardField(g.d, 'H1', field), value, `the board shows the new ${field} after a re-read`);
  }
});

test('changing one line of a card changes that line only; a new field on an old card only adds', async () => {
  const g = gym();
  const r = await W.editCard({ path: g.d, id: 'B2', field: 'description', value: 'the class card shows free seats in bold', was: 'the class card shows the free seats' });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(g.numstat(), { added: 1, deleted: 1 }, 'one field line changed, nothing else');
  const g2 = gym();
  const old = g2.block('B1');
  const r2 = await W.editCard({ path: g2.d, id: 'B1', field: 'test plan', value: 'a unit test of freeSeats', was: '' });
  assert.equal(r2.ok, true, r2.error);
  assert.equal(g2.numstat().deleted, 0, 'the old-shape card loses no line');
  const now = g2.block('B1').split('\n');
  let at = 0;
  for (const l of old.split('\n')) { at = now.indexOf(l, at); assert.ok(at >= 0, `B1's line ${JSON.stringify(l)} is still there, in order`); at++; }
  assert.equal(valueOf(g2.d, 'B1', 'test plan'), 'a unit test of freeSeats');
  assert.equal(valueOf(g2.d, 'B1', 'done when'), 'freeSeats(12, 5) is 7, in a test', 'its other fields read as before');
});

test('a write that can\'t be made is refused with a plain line, and the file is unchanged', async () => {
  const g = gym();
  const before = g.text();
  const refused = async (args, re, why) => {
    const r = await W.editCard({ path: g.d, ...args });
    assert.equal(r.ok, false, `${why}: refused`);
    assert.equal(typeof r.error, 'string', `${why}: a line saying why`);
    assert.ok(r.error.length > 0 && !r.error.includes('\n') && !/at .*\.mjs:\d+/.test(r.error), `${why}: one plain line, not a stack (${r.error})`);
    assert.match(r.error, re, `${why}: ${r.error}`);
    assert.equal(g.text(), before, `${why}: backlog.md is unchanged`);
  };
  await refused({ id: 'H1', field: 'blocked by', value: 'Z99', was: '' }, /Z99/, 'a card id that does not exist');
  await refused({ id: 'H1', field: 'relates to', value: 'B1, Z98', was: '' }, /Z98/, 'one of the ids does not exist');
  await refused({ id: 'B0', field: 'description', value: 'more', was: '' }, /done/i, 'a done card');
  await refused({ id: 'H1', field: 'branch', value: 'work/H1', was: '' }, /./, 'a field the app derives');
  await refused({ id: 'Z1', field: 'title', value: 'x', was: '' }, /Z1/, 'a card that is not in the backlog');
  // the file changed underneath: another session wrote the field after the board was read
  writeFileSync(g.file, before.replace('- **test plan**: a unit test of freeSeats', '- **test plan**: written elsewhere'));
  const underneath = g.text();
  const r = await W.editCard({ path: g.d, id: 'B2', field: 'test plan', value: 'mine', was: 'a unit test of freeSeats' });
  assert.equal(r.ok, false, 'a change made on a stale reading is refused');
  assert.match(r.error, /changed/i, `it says the backlog changed (${r.error})`);
  assert.equal(g.text(), underneath, 'the other session\'s write stands, nothing merged');
});

test('other unsaved edits in the backlog are not swept into the card\'s commit', async () => {
  const g = gym();
  writeFileSync(g.file, g.text() + '\n<!-- an unsaved note -->\n');
  const r = await W.editCard({ path: g.d, id: 'B2', field: 'description', value: 'the class card shows free seats in bold', was: 'the class card shows the free seats' });
  assert.equal(r.ok, true, r.error);
  assert.match(r.note || '', /not committed/);
  assert.match(g.sh('show', 'HEAD:backlog.md').stdout, /the free seats/);
  assert.doesNotMatch(g.sh('show', 'HEAD:backlog.md').stdout, /unsaved note|in bold/, 'nothing of the edit or the note was committed');
  assert.match(g.text(), /in bold/); assert.match(g.text(), /unsaved note/);
});

test('a card with a build running is read-only', { timeout: 120000 }, async () => {
  const g = gym();
  g.mode('sleep');
  const s = await W.start({ path: g.d, id: 'B1' });
  assert.equal(s.ok ?? true, true, s.error);
  try {
    for (let t = 0; t < 300 && W.get({ path: g.d, id: 'B1' }).status !== 'running'; t++) await new Promise((r) => setTimeout(r, 100));
    assert.equal(W.get({ path: g.d, id: 'B1' }).status, 'running', 'B1 is building');
    const before = g.text();
    const r = await W.editCard({ path: g.d, id: 'B1', field: 'test plan', value: 'a unit test', was: '' });
    assert.equal(r.ok, false, 'an edit on a card being built is refused');
    assert.match(r.error, /build/i, `the reason names the build (${r.error})`);
    assert.equal(g.text(), before, 'backlog.md is unchanged');
  } finally {
    W.stop({ path: g.d, id: 'B1' });
  }
});

test('the page reaches it: POST /api/work/edit', () => {
  const server = readFileSync(new URL('../server.mjs', import.meta.url), 'utf8');
  assert.ok(/'POST \/api\/work\/edit':[^\n]*editCard\(/.test(server),'server.mjs routes POST /api/work/edit to work.mjs editCard');
});
