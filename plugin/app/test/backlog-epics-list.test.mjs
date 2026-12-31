// H116: the list under `# Epics` as the door writes it, in the shapes a backlog file can have, for both copies of
// the door; and the epics a person left open, kept on this Mac.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as template from '../../../template/harness/bin/backlog.mjs';
import * as harness from '../../../harness/bin/backlog.mjs';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-epics-list-'));
after(() => rmSync(base, { recursive: true, force: true }));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const card = (id, t) => `## [ ] ${id}. ${t}\n- **who**: a session\n`;
const CARDS = `${card('H1', '(E1-1) one')}\n${card('H2', '(E2-1) two')}\n${card('H3', 'three')}`;
let n = 0;
function on(door, text) {
  const root = path.join(base, `r${++n}`); mkdirSync(root);
  const f = path.join(root, 'backlog.md'); writeFileSync(f, text);
  const bl = door.open(root, { backlogHome: 'file', backlog: 'backlog.md' });
  return { bl, text: () => readFileSync(f, 'utf8'), order: () => door.epicOrder(bl.list(), bl.epics()), move: (id, at) => bl.moveEpic(id, { ...at, rev: bl.rev(), shown: door.epicOrder(bl.list(), bl.epics()) }) };
}

for (const [name, door] of [['template', template], ['harness', harness]]) {
  test(`${name}: a heading with no list under it gets the list, after what it says`, () => {
    for (const [head, want] of [['# Epics\n# Build\n\n', '# Epics\n\n- E2\n- E1\n- none\n\n# Build\n\n'], ['# Epics\n\nTheir order.\n\n# Build\n\n', '# Epics\n\nTheir order.\n\n- E2\n- E1\n- none\n\n# Build\n\n']]) {
      const r = on(door, head + CARDS);
      assert.equal(r.move('E2', { before: 'E1' }).ok, true);
      assert.equal(r.text(), want + CARDS);
    }
  });
  test(`${name}: cards right under the file's title keep their part: the list goes to the end`, () => {
    const r = on(door, `# Build\n\n${CARDS}`);
    assert.equal(r.move('none', { before: 'E1' }).ok, true);
    assert.equal(r.text(), `# Build\n\n${CARDS}\n# Epics\n\n- none\n- E1\n- E2\n`);
    assert.deepEqual(r.bl.list().map((i) => i.section), ['Build', 'Build', 'Build']);
    assert.deepEqual(r.order(), ['none', 'E1', 'E2']);
  });
  test(`${name}: a listed epic moved below an unlisted one: that one is listed too, the names stay`, () => {
    const r = on(door, `# Backlog\n\n# Epics\n\n- E1 Booking\n\n# Build\n\n${CARDS}`);
    assert.equal(r.move('E1', { after: 'E2' }).ok, true);
    assert.equal(r.text(), `# Backlog\n\n# Epics\n\n- E2\n- E1 Booking\n\n# Build\n\n${CARDS}`);
    assert.deepEqual(r.order(), ['E2', 'E1', 'none']);
  });
  test(`${name}: a drop where the epic already is, and a stale reading, write nothing`, () => {
    const r = on(door, `# Epics\n\n- E1 Booking\n- E2\n\n# Build\n\n${CARDS}`), was = r.text();
    assert.deepEqual(r.move('E1', { before: 'E2' }), { ok: true, moved: false });
    assert.match(r.bl.moveEpic('E1', { after: 'E2', rev: 'older' }).error, /changed.*reload/);
    assert.equal(r.text(), was);
  });
  test(`${name}: an epic keeps its place when its first card is done, and a decision keeps the cards under it`, () => {
    const r = on(door, `# Build\n\n${card('H1', '(E1-1) one').replace('[ ]', '[x]')}\n${card('H2', '(E2-1) two')}\n${card('H3', '(E1-2) three')}`);
    assert.deepEqual(r.order(), ['E1', 'E2']);
    const d = on(door, `# Build\n\n${card('H1', 'one')}\n${card('D1', 'Decide')}\n#${card('H7', 'waits for D1')}`), was = d.text();
    assert.match(d.bl.move('D1', { before: 'H1' }).error, /H7/, 'moving D1 away would let H7 be built');
    assert.equal(d.text(), was);
  });
}

test('the epics left open are kept in the app\'s folder; never folded is null', async () => {
  const W = await import('../work.mjs');
  const repo = path.join(base, 'folds'); mkdirSync(repo);
  const file = path.join(W.workDir(repo), 'folds.json');
  assert.equal(W.saveFolds({ path: repo, open: ['E2', 'none', 'E2', '../x'] }).ok, true);
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { open: ['E2', 'none'] });
  assert.equal(W.saveFolds({ path: repo }).ok, false);
});
