// H24 (S10-5), changed by H116: the Work view's Backlog is in one order, epic by epic, and inside an epic in the
// file's order, ready or not. Nothing is ranked up for blocking another card any more (H24 put blockers first, then
// ready, then the rest): the loop passes over a card that waits. These cards name no epic, so they are one group,
// and the order is the file's. The groups themselves are backlog-epics.test.mjs.
// The test builds a throwaway git repo with a fixture backlog (a chain: B after A, and a waiting card) and a
// stub loop whose dry run says which cards it picks, then reads the board the app shows.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = mkdtempSync(path.join(tmpdir(), 'h24-'));
const repo = path.join(root, 'repo');
process.env.BOTRACER_APP_HOME = path.join(root, 'app');   // no builds of the real app leak in

const card = (id, title, lines = [], done = false) =>
  [`## [${done ? 'x' : ' '}] ${id}. ${title}`, '- **why**: fixture', ...lines, '- **confirmed**: fixture', ''].join('\n');

// File order: H1 .. H10. The loop's dry run (stub below) picks H2, H4, H5, H9.
const BACKLOG = ['# Backlog', '',
  card('H1', '`needs-human` Waits on Kimmo, holds nobody up'),        // waits on a person
  card('H2', 'Ready, holds nobody up', ['- **after**: H8 (done)']),  // ready (H8 is done)
  card('H3', 'B in the chain: after A', ['- **after**: H5']),        // waits on H5
  card('H4', 'Ready, holds nobody up'),                                // ready
  card('H5', 'A in the chain: B waits on it'),                         // H3 waits on it; ready
  card('H6', '`needs-human` Waiting card that holds H7 up'),          // H7 waits on it; waits itself
  card('H7', 'Needs H6', ['- **needs**: H6']),                         // waits on H6
  card('H8', 'Done long ago', [], true),
  card('H9', 'Named only by a done card', []),                         // ready
  card('H10', 'Done, was after H9', ['- **after**: H9'], true),
].join('\n');

const LOOP = `// stub dry run: pick / skip lines as the real loop prints them
const lines = [
  'skip H1: needs-human, needs the owner',
  'pick H2: Ready, holds nobody up',
  'skip H3: after H5, not done',
  'pick H4: Ready, holds nobody up',
  'pick H5: A in the chain: B waits on it',
  'skip H6: needs-human, needs the owner',
  'skip H7: after H6, not done',
  'pick H9: Named only by a done card',
];
console.log(lines.join('\\n'));
`;

const PLAN = `# Sprint 1

confirmedBy: Kimmo, fixture

## Sprint goal

**Fixture sprint.**

| # | Card | Item | Priority | Who | Done when |
|---|---|---|---|---|---|
| S1-1 | H3 | **B in the chain** | must | a session | fixture |
| S1-2 | H1 | **Waits on Kimmo** | should | a session | fixture |
| S1-3 | H5 | **A in the chain** | must | a session | fixture |
`;

const git = (...a) => execFileSync('git', a, { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
let board;

before(async () => {
  mkdirSync(path.join(repo, 'harness/bin'), { recursive: true });
  mkdirSync(path.join(repo, 'loop/sprints/01'), { recursive: true });
  writeFileSync(path.join(repo, 'backlog.md'), BACKLOG);
  writeFileSync(path.join(repo, 'harness/bin/loop.mjs'), LOOP);
  writeFileSync(path.join(repo, 'loop/sprints/01/plan.md'), PLAN);
  git('init', '--quiet', '-b', 'main');
  git('config', 'user.email', 'fixture@example.invalid');
  git('config', 'user.name', 'fixture');
  git('config', 'commit.gpgsign', 'false');
  git('add', 'backlog.md', 'harness/bin/loop.mjs', 'loop/sprints/01/plan.md');
  git('commit', '--quiet', '--no-verify', '-m', 'fixture');
  const work = await import('../work.mjs');
  board = await work.board({ path: repo });
});

after(() => rmSync(root, { recursive: true, force: true }));

test('on a fix/ branch the board reads the branch it merges into, never "null"', async () => {
  git('checkout', '--quiet', '-b', 'fix/some-change');
  try {
    const work = await import('../work.mjs');
    const b = await work.board({ path: repo });
    assert.equal(b.ok, true, b.error);
    assert.equal(b.base, 'main');
    assert.deepEqual(b.columns.done.map((c) => c.id).sort(), ['H10', 'H8']);
  } finally { git('checkout', '--quiet', 'main'); }
});

test('the board reads the fixture', () => {
  assert.equal(board.ok, true, board.error);
  assert.deepEqual(board.columns.done.map((c) => c.id).sort(), ['H10', 'H8']);
});

test('Backlog: with no epics, the file\'s order, whether a card is ready, waits or blocks another', () => {
  assert.deepEqual(board.columns.backlog.map((c) => c.id), ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'H9']);
  assert.deepEqual(board.epics.map((e) => [e.id, e.name, e.done, e.ready]), [['none', 'No epic', 2, 4]]);
});

test('a card another waits on keeps its place, ready (H5) or not (H6)', () => {
  const ids = board.columns.backlog.map((c) => c.id);
  assert.ok(ids.indexOf('H5') > ids.indexOf('H4'), 'H5, which H3 is after, is not lifted above H4');
  assert.ok(ids.indexOf('H6') > ids.indexOf('H5'), 'nor is H6, which H7 needs');
});

test('the group holds the cards the sprint block does not draw', () => {
  assert.deepEqual(board.epics[0].cards, ['H2', 'H4', 'H6', 'H7', 'H9'], 'H1, H3 and H5 are in the sprint block');
});

test('the cards keep what the loop said about them', () => {
  const by = Object.fromEntries(board.columns.backlog.map((c) => [c.id, c]));
  for (const id of ['H2', 'H4', 'H5', 'H9']) assert.equal(by[id].pick, true, `${id} is a pick`);
  for (const id of ['H1', 'H3', 'H6', 'H7']) assert.equal(by[id].pick, false, `${id} is not a pick`);
  assert.deepEqual(by.H3.reasons, ['after H5, not done']);
});

test('the sprint block above the board is unchanged: plan order, each card in its column', () => {
  const s = board.sprint;
  assert.equal(s.n, 1);
  assert.deepEqual(s.items.map((i) => [i.id, i.card, i.col]), [['S1-1', 'H3', 'backlog'], ['S1-2', 'H1', 'backlog'], ['S1-3', 'H5', 'backlog']]);
});
