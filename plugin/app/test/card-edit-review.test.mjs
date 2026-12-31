// H66, the Reviewer's two findings (2026-12-16):
//   1. relates to already naming an epic, a question or a goal (E11, Q43, G9) is no reason to refuse an edit
//      that adds a real card; only the ids the person added must be cards.
//   2. saving a field keeps its backticks: the open card shows the value as written, and an edit that adds a
//      word writes back every other character as it was.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-card-edit-review-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');

const BACKLOG = `# Backlog

# Build

## [ ] B1. Show free seats in a class (I1)
- **why**: I1
- **who**: a session

## [ ] B2. Show free seats on the class card (I1)
- **description**: edit \`backlog.md\` through the door
- **acceptance criteria**:
  1. \`freeSeats(12, 5)\` is 7
  2. a full class says \`full\`
- **relates to**: E11, Q43
- **who**: a session

## [ ] B3. Seat map
- **who**: a session
`;

let n = 0;
function gym() {
  const g = practiceRepo(path.join(base, 'work'), `gym${++n}`);
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  writeFileSync(path.join(g.d, 'backlog.md'), BACKLOG);
  sh('commit', '-qam', 'fixture'); sh('push', '-q', 'origin', 'main');
  return { ...g, sh, text: () => readFileSync(path.join(g.d, 'backlog.md'), 'utf8') };
}
const shown = async (d, id, field) => {
  const b = await W.board({ path: d });
  assert.equal(b.ok, true, b.error);
  const c = Object.values(b.columns).flat().find((x) => x.id === id);
  return (c.fields || []).find(([k]) => k === field)?.[1] ?? '';
};

test('relates to that already names an epic and a question takes one more card', async () => {
  const g = gym();
  const was = await shown(g.d, 'B2', 'relates to');
  assert.equal(was, 'E11, Q43');
  const r = await W.editCard({ path: g.d, id: 'B2', field: 'relates to', value: 'E11, Q43, B1', was });
  assert.equal(r.ok, true, r.error);
  assert.match(g.text(), /- \*\*relates to\*\*: E11, Q43, B1\n/);
  // a name the person added that is no card is still refused, the file untouched
  const before = g.text();
  const r2 = await W.editCard({ path: g.d, id: 'B2', field: 'relates to', value: 'E11, Q43, B1, B9', was: 'E11, Q43, B1' });
  assert.equal(r2.ok, false);
  assert.match(r2.error, /No card B9\b/);
  assert.doesNotMatch(r2.error, /E11|Q43/);
  assert.equal(g.text(), before);
});

test('a field saved with one word added keeps its backticks', async () => {
  const g = gym();
  const was = await shown(g.d, 'B2', 'description');
  assert.equal(was, 'edit `backlog.md` through the door', 'the open card shows the value as written');
  const r = await W.editCard({ path: g.d, id: 'B2', field: 'description', value: `${was} now`, was });
  assert.equal(r.ok, true, r.error);
  assert.match(g.text(), /- \*\*description\*\*: edit `backlog\.md` through the door now\n/);

  const ac = await shown(g.d, 'B2', 'acceptance criteria');
  assert.equal(ac, '1. `freeSeats(12, 5)` is 7\n2. a full class says `full`');
  const r2 = await W.editCard({ path: g.d, id: 'B2', field: 'acceptance criteria', value: `${ac}\n3. the map shows it`, was: ac });
  assert.equal(r2.ok, true, r2.error);
  assert.ok(g.text().includes('  1. `freeSeats(12, 5)` is 7\n  2. a full class says `full`\n  3. the map shows it\n'), g.text());
});
