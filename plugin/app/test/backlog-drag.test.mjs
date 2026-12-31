// H34 (E11), changed by H116: the person puts the tickets of the Backlog in the order they want, by drag or keys.
// This half is the write and the board, without a browser; the drag and the keys in real Chrome are
// backlog-drag-browser.test.mjs. The cards here name no epic, so they are one group; moves between and of epics
// are backlog-epics.test.mjs.
//
// The contract this test holds the build to:
//   the board (plugin/app/work.mjs board()):
//     - each open card in the Backlog has grip: true, ready, waiting or blocking (H116; before it only Ready cards
//       and buildable blockers); a card in Doing, Review or Done has none
//     - board().rev: a string naming the backlog file in the checkout as the board read it (its hash, say);
//       a move made with a rev that no longer matches the file is refused
//     - after a move the Backlog shows the new order (read from the checkout, as H66 reads a card's words)
//   the app, its route POST /api/work/move in server.mjs:
//     moveCard({ path, id, before | after | by, rev }) → { ok: true } | { ok: false, error }
//       before: <id> / after: <id>   a drop above / below that card (the drag)
//       by: -1 / +1                  one place up / down inside the epic (Alt+Up / Alt+Down)
//     The write moves the card's block in backlog.md (its ## line down to the line before the next heading)
//     and changes no other line. Refused with one plain line and nothing written: a card or a target that isn't
//     open in the Backlog, a key move past either end, a stale rev ("the backlog changed, reload").
//   the backlog door (H13, template/harness/bin/backlog.mjs): open(root).move exists, so the app's write goes
//     through the one door (an Issues or Linear home answers it or hides the grip).
//   the loop (harness/bin/loop.mjs, the dry run): its picks come in the board's order, so after a move the two agree.
// Real harness scripts (loop, ready, guard, backlog) on the practice repo; no model, no network.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-backlog-drag-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');
const { open } = await import('../../../template/harness/bin/backlog.mjs');

// A card H5 waits on (H1), three more ready cards (H2, B3, H4), a card that waits (H5) and a waiting card (H6, a person's), and a done card (H0).
const C = 'Robin Keller, 2026-12-01';
const BLOCKS = {
  H0: `## [x] H0. Landing page\n- **why**: fixture\n- **who**: a session\n- **confirmed**: ${C}\n\n`,
  H1: `## [ ] H1. The blocker: H5 waits on it\n- **why**: fixture\n- **who**: a session\n- **confirmed**: ${C}\n\n`,
  H2: `## [ ] H2. First Ready card\n- **why**: fixture\n- **who**: a session\n- **confirmed**: ${C}\n\n`,
  B3: `## [ ] B3. Second Ready card (I1)\n- **why**: I1\n- **acceptance criteria**:\n  1. one\n  2. two\n- **who**: a session\n\n`,
  H4: `## [ ] H4. Third Ready card\n- **why**: fixture\n- **who**: a session\n- **confirmed**: ${C}\n\n`,
  H5: `## [ ] H5. Waits on the blocker\n- **why**: fixture\n- **after**: H1\n- **blocked by**: H1\n- **who**: a session\n- **confirmed**: ${C}\n\n`,
  H6: `## [ ] H6. Waits on a person\n- **why**: fixture\n- **who**: a person\n- **confirmed**: ${C}\n`,
};
const HEAD = '# Backlog\n\n# Build\n\n';
const backlogOf = (order) => HEAD + order.map((id) => BLOCKS[id]).join('');
const FILE_ORDER = ['H0', 'H1', 'H2', 'B3', 'H4', 'H5', 'H6'];
const BACKLOG = backlogOf(FILE_ORDER);

let n = 0;
function gym() {
  const g = practiceRepo(path.join(base, 'work'), `gym${++n}`);
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  writeFileSync(path.join(g.d, 'backlog.md'), BACKLOG);
  sh('commit', '-qam', 'H34 fixture'); sh('push', '-q', 'origin', 'main');
  const head = sh('rev-parse', 'HEAD').stdout.trim();
  const file = path.join(g.d, 'backlog.md');
  return {
    ...g, sh, file,
    text: () => readFileSync(file, 'utf8'),
    diff: () => sh('diff', head, '--', 'backlog.md').stdout,
    numstat: () => { const [a, d] = sh('diff', '--numstat', head, '--', 'backlog.md').stdout.trim().split('\t'); return { added: Number(a || 0), deleted: Number(d || 0) }; },
    dry: () => spawnSync(process.execPath, ['harness/bin/loop.mjs'], { cwd: g.d, encoding: 'utf8', env: { ...process.env, LOOP_ONLY: '', NODE_TEST_CONTEXT: '' } }).stdout,
  };
}
const read = async (g) => { const b = await W.board({ path: g.d }); assert.equal(b.ok, true, b.error); return b; };
const ids = (b) => b.columns.backlog.map((c) => c.id);
const picksOf = (out) => out.split('\n').map((l) => l.match(/^pick ([\w-]+):/)?.[1]).filter(Boolean);
const plain = (r, why) => {
  assert.equal(r.ok, false, `${why}: refused`);
  assert.equal(typeof r.error, 'string', `${why}: a line saying why`);
  assert.ok(r.error.length > 0 && !r.error.includes('\n') && !/at .*\.mjs:\d+/.test(r.error), `${why}: one plain line, not a stack (${r.error})`);
};

test('the board: every open card has a grip, a done one does not; it names the file it read', async () => {
  const g = gym();
  const b = await read(g);
  assert.deepEqual(ids(b), ['H1', 'H2', 'B3', 'H4', 'H5', 'H6'], 'file order');
  for (const c of b.columns.backlog) assert.equal(c.grip, true, `${c.id} has a grip`);
  for (const c of [...b.columns.done, ...b.columns.doing, ...b.columns.review]) assert.ok(!c.grip, `${c.id}, not in the Backlog, has no grip`);
  assert.equal(typeof b.rev, 'string', 'board().rev names the backlog as read');
  assert.ok(b.rev.length > 0, 'board().rev is not empty');
});

test('the door has a move', () => {
  const g = gym();
  assert.equal(typeof open(g.d).move, 'function', 'the backlog door (H13) has move(), so the app writes through it');
});

test('a drop between two cards moves the card\'s block there and changes no other line', async () => {
  const g = gym();
  const b = await read(g);
  // H2 dropped below B3: between B3 and H4
  const r = await W.moveCard({ path: g.d, id: 'H2', after: 'B3', rev: b.rev });
  assert.equal(r.ok, true, r.error);
  assert.equal(g.text(), backlogOf(['H0', 'H1', 'B3', 'H2', 'H4', 'H5', 'H6']), 'backlog.md is the fixture with H2\'s block moved below B3\'s, byte for byte');
  const lines = BLOCKS.H2.split('\n').length - 1;
  assert.deepEqual(g.numstat(), { added: lines, deleted: lines }, `git diff shows H2's ${lines} lines moved, nothing else`);
  for (const l of g.diff().split('\n').filter((x) => /^[+-][^+-]/.test(x) || /^[+-]$/.test(x))) {
    assert.ok(BLOCKS.H2.split('\n').includes(l.slice(1)), `every changed line is one of H2's (${JSON.stringify(l)})`);
  }
  assert.deepEqual(ids(await read(g)), ['H1', 'B3', 'H2', 'H4', 'H5', 'H6'], 'the board shows the new order');
});

test('a drop above a card, and back', async () => {
  const g = gym();
  let b = await read(g);
  let r = await W.moveCard({ path: g.d, id: 'H4', before: 'H2', rev: b.rev });
  assert.equal(r.ok, true, r.error);
  assert.equal(g.text(), backlogOf(['H0', 'H1', 'H4', 'H2', 'B3', 'H5', 'H6']), 'H4 is above H2');
  b = await read(g);
  assert.deepEqual(ids(b), ['H1', 'H4', 'H2', 'B3', 'H5', 'H6']);
  r = await W.moveCard({ path: g.d, id: 'H4', after: 'B3', rev: b.rev });
  assert.equal(r.ok, true, r.error);
  assert.equal(g.text(), BACKLOG, 'moved back below B3, the file is the fixture again');
});

test('a card that waits, or that another waits on, moves like any other', async () => {
  const g = gym();
  let r = await W.moveCard({ path: g.d, id: 'H1', after: 'H2', rev: (await read(g)).rev });
  assert.equal(r.ok, true, r.error);
  assert.equal(g.text(), backlogOf(['H0', 'H2', 'H1', 'B3', 'H4', 'H5', 'H6']), 'H1, which H5 waits on, below H2');
  r = await W.moveCard({ path: g.d, id: 'H5', before: 'H2', rev: (await read(g)).rev });
  assert.equal(r.ok, true, r.error);
  assert.equal(g.text(), backlogOf(['H0', 'H5', 'H2', 'H1', 'B3', 'H4', 'H6']), 'H5, blocked, on top');
  assert.deepEqual(picksOf(g.dry()), ['H2', 'H1', 'B3', 'H4'], 'and the loop still passes H5 over');
});

test('a move of or beside a card that is not open in the Backlog is refused and writes nothing', async () => {
  const g = gym();
  const b = await read(g);
  const before = g.text();
  const refused = async (args, re, why) => {
    const r = await W.moveCard({ path: g.d, rev: b.rev, ...args });
    plain(r, why);
    if (re) assert.match(r.error, re, `${why}: ${r.error}`);
    assert.equal(g.text(), before, `${why}: backlog.md is unchanged`);
  };
  await refused({ id: 'H2', after: 'H0' }, /H0 is done/, 'a drop below a done card');
  await refused({ id: 'H0', before: 'H2' }, null, 'a done card');
  await refused({ id: 'Z9', before: 'H2' }, /Z9/, 'a card that is not in the backlog');
  await refused({ id: 'H2', before: 'Z9' }, /Z9/, 'a target that is not in the backlog');
  await refused({ id: 'H2' }, null, 'no place named');
  assert.equal(g.numstat().added + g.numstat().deleted, 0, 'git shows no change to backlog.md');
});

test('Alt+Up and Alt+Down: one place, the same write; not past either end', async () => {
  const g = gym();
  let b = await read(g);
  let r = await W.moveCard({ path: g.d, id: 'H2', by: 1, rev: b.rev });
  assert.equal(r.ok, true, r.error);
  assert.equal(g.text(), backlogOf(['H0', 'H1', 'B3', 'H2', 'H4', 'H5', 'H6']), 'Alt+Down on H2 writes what the drop below B3 writes');
  b = await read(g);
  r = await W.moveCard({ path: g.d, id: 'H4', by: -1, rev: b.rev });
  assert.equal(r.ok, true, r.error);
  assert.equal(g.text(), backlogOf(['H0', 'H1', 'B3', 'H4', 'H2', 'H5', 'H6']), 'Alt+Up on H4 moves it above H2');
  b = await read(g);
  assert.deepEqual(ids(b), ['H1', 'B3', 'H4', 'H2', 'H5', 'H6']);
  const before = g.text();
  r = await W.moveCard({ path: g.d, id: 'H1', by: -1, rev: b.rev });
  plain(r, 'Alt+Up on the first card');
  assert.equal(g.text(), before, 'nothing written');
  r = await W.moveCard({ path: g.d, id: 'H6', by: 1, rev: b.rev });
  plain(r, 'Alt+Down on the last card');
  assert.equal(g.text(), before, 'nothing written');
});

test('a move made after the file changed on disk is refused: "the backlog changed, reload", never merged', async () => {
  const g = gym();
  const b = await read(g);
  // another session writes the backlog after the board was read (a card the move doesn't touch)
  writeFileSync(g.file, g.text().replace('- **who**: a person', '- **who**: a person, asked twice'));
  const underneath = g.text();
  const r = await W.moveCard({ path: g.d, id: 'H2', after: 'B3', rev: b.rev });
  plain(r, 'a move on a stale reading');
  assert.match(r.error, /changed/i, `it says the backlog changed (${r.error})`);
  assert.match(r.error, /reload|refresh/i, `it says to reload (${r.error})`);
  assert.equal(g.text(), underneath, 'the other session\'s write stands, nothing moved or merged');
  // a fresh read lets the move through
  const r2 = await W.moveCard({ path: g.d, id: 'H2', after: 'B3', rev: (await read(g)).rev });
  assert.equal(r2.ok, true, r2.error);
});

test('the move is in git: the backlog file alone is committed on the checked-out branch', async () => {
  const g = gym();
  writeFileSync(path.join(g.d, 'notes.txt'), 'not mine\n');
  const r = await W.moveCard({ path: g.d, id: 'H2', after: 'B3', rev: (await read(g)).rev });
  assert.equal(r.ok, true, r.error);
  assert.equal(g.sh('show', 'HEAD:backlog.md').stdout, backlogOf(['H0', 'H1', 'B3', 'H2', 'H4', 'H5', 'H6']), 'HEAD has the moved block');
  assert.deepEqual(g.sh('show', '--name-only', '--format=', 'HEAD').stdout.trim().split('\n'), ['backlog.md'], 'the commit holds backlog.md only');
  assert.match(g.sh('status', '--porcelain').stdout, /\?\? notes\.txt/, 'an unrelated file is left alone');
});

test('after a move the loop\'s dry run and the board show the same order', async () => {
  const g = gym();
  const same = async (what) => {
    const b = await read(g);
    const boardPicks = b.columns.backlog.filter((c) => c.pick).map((c) => c.id);
    assert.deepEqual(picksOf(g.dry()), boardPicks, `${what}: the loop's picks, in order, are the board's`);
    return b;
  };
  let b = await same('before any move');
  assert.deepEqual(b.columns.backlog.filter((c) => c.pick).map((c) => c.id), ['H1', 'H2', 'B3', 'H4'], '(setup) the picks');
  let r = await W.moveCard({ path: g.d, id: 'H4', before: 'H2', rev: b.rev });
  assert.equal(r.ok, true, r.error);
  b = await same('after H4 is dropped above H2');
  assert.deepEqual(ids(b), ['H1', 'H4', 'H2', 'B3', 'H5', 'H6']);
  r = await W.moveCard({ path: g.d, id: 'B3', by: -1, rev: b.rev });
  assert.equal(r.ok, true, r.error);
  b = await same('after Alt+Up on B3');
  assert.deepEqual(ids(b), ['H1', 'H4', 'B3', 'H2', 'H5', 'H6']);
});

test('the page reaches it: POST /api/work/move', () => {
  const server = readFileSync(new URL('../server.mjs', import.meta.url), 'utf8');
  assert.ok(/'POST \/api\/work\/move':[^\n]*moveCard\(/.test(server), 'server.mjs routes POST /api/work/move to work.mjs moveCard');
});

// H116: a `needs` line waits like an `after` line. H24 only ranked the needed card first; the order is the person's
// now, so the loop passes the card over until what it needs is done.
test('a card that needs an open one is passed over, wherever it stands', async () => {
  const g = gym();
  writeFileSync(g.file, HEAD + BLOCKS.H2.replace('- **who**', '- **needs**: H4\n- **who**') + BLOCKS.H4);
  const out = g.dry();
  assert.deepEqual(picksOf(out), ['H4']);
  assert.match(out, /^skip H2: waits on H4$/m);
});
