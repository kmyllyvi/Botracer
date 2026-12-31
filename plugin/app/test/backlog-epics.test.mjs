// H116 (E11): the Backlog is grouped by epic. An epic is dragged in the Backlog, a ticket inside its epic, and
// the order on screen is the order Build and the loop take. This half is the board, the writes and the loop's
// dry run, without a browser; the page in real Chrome is backlog-epics-browser.test.mjs.
//
// The contract this test holds the build to:
//   backlog.md: the epics' order and names are a list under `# Epics`: `- E15 Voice chat`, `- none` for No epic.
//   the board (plugin/app/work.mjs board()):
//     - epics: the Backlog's groups, top to bottom: { id, name, done, ready, grip, cards }
//         id: 'E15', or 'none' for the cards with no epic (name 'No epic'); an unnamed epic's name is its id
//         done / ready: how many of its cards are done / the loop would pick; cards: the ids drawn under it, in order
//         A card in the sprint block, Doing, Review or Done is in no group's cards; an epic with no open card has no group.
//     - columns.backlog is in the same order: triage's E-… errors, then group by group, file order inside a group
//     - every card in a group has grip: true, ready or not; a triage error has none (and is in no group)
//   the writes, each committed alone on the checked-out branch, or { ok: false, error: <one plain line> } and nothing written:
//     moveCard({ path, id, before | after | by, rev })   as H34, inside the card's own epic
//     moveEpic({ path, id, before | after | by, rev })   new; ids are E15 or 'none'; route POST /api/work/moveepic
//   the loop's dry run and batchPlan() take the ready cards in the board's order.
// Real harness scripts on the practice repo; no model, no network.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-backlog-epics-'));
after(() => rmSync(base, { recursive: true, force: true }));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
// The app gives its scripts a PATH that starts with the folders of git and node; where a real gh sits beside one of
// them (Homebrew) it would win over the fake. So git and node are found beside the fake too.
for (const [name, at] of [['node', process.execPath], ['git', spawnSync('/bin/sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim()]]) {
  writeFileSync(path.join(gh.bin, name), `#!/bin/sh\nexec "${at}" "$@"\n`, { mode: 0o755 });
}
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');
const ROOT = path.resolve(import.meta.dirname, '../../..');

const card = (id, title, { done = false, who = 'a session', more = [], depth = 2 } = {}) =>
  [`${'#'.repeat(depth)} [${done ? 'x' : ' '}] ${id}. ${title}`, `- **why**: fixture ${id}`, ...more, `- **who**: ${who}`, '- **confirmed**: Robin Keller, 2026-12-01', '', ''].join('\n');
const ERR = 'E-abc123';
const B = {
  H0: card('H0', '(E1-1) Landing page', { done: true }),
  H9: card('H9', '(E3-1) The only card of a finished epic', { done: true }),
  H1: card('H1', '(E1-2) Ready, and H3 waits on it'),
  H2: card('H2', '(E2-1) Ready'),
  H3: card('H3', '(E1-3) Blocked by H1', { more: ['- **after**: H1', '- **blocked by**: H1'] }),
  H4: card('H4', 'Ready, in no epic'),
  [ERR]: card(ERR, 'An error from triage'),
  H5: card('H5', '(E2-2) Waits on a person', { who: 'a person' }),
  H6: card('H6', '(E2-3) Ready, under Harden'),
};
const LIST = ['- E2 Voice chat', '- E3 Finished work', '- E1 Booking', '- none'];
const BUILD = ['H0', 'H9', 'H1', 'H2', 'H3', 'H4', ERR], HARDEN = ['H5', 'H6'];
const fileOf = ({ list = LIST, build = BUILD, harden = HARDEN } = {}) =>
  `${['# Backlog\n\n', list ? `# Epics\n\n${list.join('\n')}\n\n` : '', '# Build\n\n', ...build.map((i) => B[i]), '# Harden\n\n', ...harden.map((i) => B[i])].join('').trimEnd()}\n`;

let n = 0;
function gym(text = fileOf(), { files = {} } = {}) {
  const g = practiceRepo(path.join(base, 'work'), `gym${++n}`);
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  const file = path.join(g.d, 'backlog.md');
  writeFileSync(file, text);
  const au = path.join(g.d, 'harness/autonomy.json');
  const a = JSON.parse(readFileSync(au, 'utf8')); a.caps.itemsPerRun = 9; writeFileSync(au, `${JSON.stringify(a, null, 2)}\n`);
  for (const [f, t] of Object.entries(files)) { mkdirSync(path.dirname(path.join(g.d, f)), { recursive: true }); writeFileSync(path.join(g.d, f), t); sh('add', f); }
  sh('commit', '-qam', 'H116 fixture'); sh('push', '-q', 'origin', 'main');
  const head = sh('rev-parse', 'HEAD').stdout.trim();
  return {
    ...g, sh, file, text: () => readFileSync(file, 'utf8'),
    commits: () => sh('log', '--format=%H', `${head}..HEAD`).stdout.split('\n').filter(Boolean).length,
    changed: () => sh('diff', head, '--', 'backlog.md').stdout.split('\n').filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l)),
    dry: () => {
      const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(LOOP_|NODE_TEST_CONTEXT$)/.test(k)));
      const r = spawnSync(process.execPath, ['harness/bin/loop.mjs'], { cwd: g.d, encoding: 'utf8', env });
      return r.stdout.split('\n').map((l) => l.match(/^pick ([\w-]+):/)?.[1]).filter(Boolean);
    },
  };
}
const read = async (g) => {
  const b = await W.board({ path: g.d });
  assert.equal(b.ok, true, b.error);
  assert.ok(Array.isArray(b.epics), 'board().epics lists the Backlog\'s groups');
  return b;
};
const ids = (b) => b.columns.backlog.map((c) => c.id);
const groups = (b) => b.epics.map((e) => [e.id, e.cards]);
const order = (b) => b.epics.map((e) => e.id);
const plain = (r, why) => {
  assert.equal(r.ok, false, `${why}: refused`);
  assert.ok(typeof r.error === 'string' && r.error.length > 0 && !r.error.includes('\n') && !/at .*\.mjs:\d+/.test(r.error), `${why}: one plain line (${r.error})`);
};
const moveEpic = (a) => { assert.equal(typeof W.moveEpic, 'function', 'work.mjs exports moveEpic'); return W.moveEpic(a); };
const refuser = (g) => async (fn, args, re, why) => {
  const before = g.text(), commits = g.commits();
  const r = await fn({ path: g.d, rev: (await read(g)).rev, ...args });
  plain(r, why);
  if (re) assert.match(r.error, re, why);
  assert.equal(g.text(), before, `${why}: backlog.md is unchanged`);
  assert.equal(g.commits(), commits, `${why}: nothing is committed`);
};
// The one commit a move makes holds backlog.md alone.
const oneCommit = (g, count = 1) => {
  assert.equal(g.commits(), count, 'one commit a move');
  assert.deepEqual(g.sh('show', '--name-only', '--format=', 'HEAD').stdout.trim().split('\n'), ['backlog.md'], 'the commit holds backlog.md only');
  assert.equal(g.sh('show', 'HEAD:backlog.md').stdout, g.text(), 'the commit holds the move');
};

test('1: each open card once under its epic, with the counts of the file; errors on top', async () => {
  const b = await read(gym());
  assert.deepEqual(groups(b), [['E2', ['H2', 'H5', 'H6']], ['E1', ['H1', 'H3']], ['none', ['H4']]], 'the groups in # Epics\' order; E3, with no open card, is not shown');
  assert.deepEqual(b.epics.map((e) => e.name), ['Voice chat', 'Booking', 'No epic']);
  // E2: H2, H6 ready, H5 a person's. E1: H0 done, H1 ready, H3 blocked. none: H4 ready (the error is not in it).
  assert.deepEqual(b.epics.map((e) => [e.done, e.ready]), [[0, 2], [1, 1], [0, 1]]);
  assert.deepEqual(ids(b), [ERR, 'H2', 'H5', 'H6', 'H1', 'H3', 'H4'], 'the column is in the same order, the error first');
});

test('every ticket and epic has a grip, ready or not; an error has none', async () => {
  const b = await read(gym());
  for (const c of b.columns.backlog) assert.equal(!!c.grip, c.id !== ERR, `${c.id}'s grip`);
  for (const e of b.epics) assert.equal(e.grip, true, `${e.id} has a grip`);
});

test('1: a card in the sprint block or in Now is not under its epic too', async () => {
  const plan = '# Sprint 1 plan\n\nconfirmedBy: owner\n\n## Sprint goal\n\n**One card.**\n\n| Id | Card | Item |\n|---|---|---|\n| S1-1 | H1 | **one** | must |\n';
  const g = gym(fileOf(), { files: { 'loop/sprints/01/plan.md': plan } });
  g.sh('push', '-q', 'origin', 'HEAD:refs/heads/work/H6');
  const b = await read(g);
  assert.ok(b.sprint.items.some((i) => i.card === 'H1'), '(setup) H1 is in the sprint block');
  assert.deepEqual(b.columns.doing.map((c) => c.id), ['H6'], '(setup) H6 is being built');
  assert.deepEqual(groups(b), [['E2', ['H2', 'H5']], ['E1', ['H3']], ['none', ['H4']]]);
  assert.deepEqual((await W.batchPlan({ path: g.d })).ids, ['H1', ERR, 'H2', 'H4'], '6: Build next takes the sprint\'s own card first, then the Backlog\'s order');
});

test('2: an epic\'s move changes only its line\'s place, commits that file alone, and holds', async () => {
  const g = gym();
  writeFileSync(path.join(g.d, 'notes.txt'), 'not mine\n');
  let r = await moveEpic({ path: g.d, id: 'E1', before: 'E2', rev: (await read(g)).rev });
  assert.equal(r.ok, true, r.error);
  assert.equal(g.text(), fileOf({ list: ['- E1 Booking', '- E2 Voice chat', '- E3 Finished work', '- none'] }));
  assert.deepEqual(g.changed().sort(), ['+- E1 Booking', '-- E1 Booking'], 'git shows one line moved');
  oneCommit(g);
  assert.match(g.sh('status', '--porcelain').stdout, /\?\? notes\.txt/, 'an unrelated file is left alone');
  let b = await read(g);
  assert.deepEqual(groups(b), [['E1', ['H1', 'H3']], ['E2', ['H2', 'H5', 'H6']], ['none', ['H4']]], 'its tickets go with it');
  r = await moveEpic({ path: g.d, id: 'E1', after: 'none', rev: b.rev });
  assert.equal(r.ok, true, r.error);
  b = await read(g);
  assert.deepEqual(order(b), ['E2', 'none', 'E1'], 'No epic is a group like the others');
  r = await moveEpic({ path: g.d, id: 'none', before: 'E2', rev: b.rev });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(order(await read(g)), ['none', 'E2', 'E1'], 'and moves like an epic');
  oneCommit(g, 3);
});

test('3: a ticket\'s move changes its block only, ready or not', async () => {
  const g = gym();
  let r = await W.moveCard({ path: g.d, id: 'H3', before: 'H1', rev: (await read(g)).rev });
  assert.equal(r.ok, true, r.error);
  assert.equal(g.text(), fileOf({ build: ['H0', 'H9', 'H3', 'H1', 'H2', 'H4', ERR] }), 'the blocked H3 is above H1, byte for byte');
  oneCommit(g);
  let b = await read(g);
  assert.deepEqual(b.epics[1].cards, ['H3', 'H1']);
  r = await W.moveCard({ path: g.d, id: 'H5', after: 'H6', rev: b.rev });
  assert.equal(r.ok, true, r.error);
  assert.equal(g.text(), fileOf({ build: ['H0', 'H9', 'H3', 'H1', 'H2', 'H4', ERR], harden: ['H6', 'H5'] }), 'the waiting H5 is below H6');
  b = await read(g);
  r = await W.moveCard({ path: g.d, id: 'H6', before: 'H2', rev: b.rev });
  assert.equal(r.ok, true, `Harden to Build, both built by the loop: ${r.error}`);
  assert.deepEqual((await read(g)).epics[0].cards, ['H6', 'H2', 'H5']);
});

test('4: a ticket dropped on another epic, or on a ticket in one, is refused and names its own epic', async () => {
  const g = gym(), refused = refuser(g);
  await refused(W.moveCard, { id: 'H1', before: 'H2' }, /\bE1\b|Booking/, 'H1 above a ticket of E2');
  await refused(W.moveCard, { id: 'H1', after: 'H4' }, /\bE1\b|Booking/, 'H1 below a ticket with no epic');
  await refused(W.moveCard, { id: 'H1', before: 'E2' }, /\bE1\b|Booking/, 'H1 on the epic E2');
  await refused(W.moveCard, { id: 'H4', after: 'H2' }, /no epic/i, 'H4, in no epic, into E2');
  await refused(W.moveCard, { id: ERR, before: 'H4' }, null, 'an error from triage');
  await refused(W.moveCard, { id: 'H4', before: ERR }, null, 'a ticket above an error from triage');
  await refused(W.moveCard, { id: 'H0', after: 'H1' }, null, 'a done card');
  await refused(moveEpic, { id: 'E1', before: 'E77' }, /E77/, 'an epic that is not there');
  await refused(moveEpic, { id: 'E1', before: 'H2' }, null, 'an epic beside a ticket');
});

test('5: one place up or down, epic or ticket; past an end it stays and says so', async () => {
  const g = gym(), refused = refuser(g);
  await refused(W.moveCard, { id: 'H3', by: 1 }, /\bE1\b|Booking|last|end/i, 'the last ticket of E1 down');
  await refused(W.moveCard, { id: 'H2', by: -1 }, /\bE2\b|Voice chat|first|top/i, 'the first ticket of E2 up');
  await refused(moveEpic, { id: 'E2', by: -1 }, null, 'the top epic up');
  await refused(moveEpic, { id: 'none', by: 1 }, null, 'the last group down');
  let r = await W.moveCard({ path: g.d, id: 'H1', by: 1, rev: (await read(g)).rev });
  assert.equal(r.ok, true, r.error);
  assert.equal(g.text(), fileOf({ build: ['H0', 'H9', 'H2', 'H3', 'H1', 'H4', ERR] }), 'H1 passes H3, its epic\'s next ticket, not only H2');
  r = await moveEpic({ path: g.d, id: 'E2', by: 1, rev: (await read(g)).rev });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(order(await read(g)), ['E1', 'E2', 'none'], 'one place on screen, past the E3 that is not shown');
  assert.deepEqual(g.text().split('\n').filter((l) => /^- (E\d|none)/.test(l)), ['- E3 Finished work', '- E1 Booking', '- E2 Voice chat', '- none'], 'and only its own line moved');
});

test('6: the loop\'s dry run, Build next and the board give one order, before and after moves', async () => {
  const g = gym();
  const same = async (want, what) => {
    const b = await read(g);
    assert.deepEqual(b.columns.backlog.filter((c) => c.pick).map((c) => c.id), want, `${what}: the board`);
    assert.deepEqual(g.dry(), want, `${what}: the loop's dry run`);
    assert.deepEqual((await W.batchPlan({ path: g.d })).ids, want, `${what}: Build next`);
    return b;
  };
  let b = await same([ERR, 'H2', 'H6', 'H1', 'H4'], 'at first (H3 and H5 are passed over)');
  let r = await moveEpic({ path: g.d, id: 'none', before: 'E2', rev: b.rev });
  assert.equal(r.ok, true, r.error);
  b = await same([ERR, 'H4', 'H2', 'H6', 'H1'], 'No epic on top');
  r = await W.moveCard({ path: g.d, id: 'H6', before: 'H2', rev: b.rev });
  assert.equal(r.ok, true, r.error);
  b = await same([ERR, 'H4', 'H6', 'H2', 'H1'], 'H6 above H2');
  r = await W.moveCard({ path: g.d, id: 'H3', before: 'H1', rev: b.rev });
  assert.equal(r.ok, true, r.error);
  await same([ERR, 'H4', 'H6', 'H2', 'H1'], 'a blocked card on top of its epic is never built early');
});

test('6: this repo\'s own loop takes the same order as the installed copy', () => {
  const g = gym();
  for (const f of ['loop.mjs', 'backlog.mjs']) writeFileSync(path.join(g.d, 'harness/bin', f), readFileSync(path.join(ROOT, 'harness/bin', f)));
  assert.deepEqual(g.dry(), [ERR, 'H2', 'H6', 'H1', 'H4']);
});

test('7: a move on an older reading is refused, "the backlog changed, reload"', async () => {
  const g = gym();
  const { rev } = await read(g);
  writeFileSync(g.file, g.text().replace('fixture H4', 'fixture H4, changed meanwhile'));
  const now = g.text();
  for (const [what, move] of [['epic', () => moveEpic({ path: g.d, id: 'E1', before: 'E2', rev })], ['ticket', () => W.moveCard({ path: g.d, id: 'H3', before: 'H1', rev })]]) {
    const r = await move();
    plain(r, what);
    assert.match(r.error, /changed/i); assert.match(r.error, /reload/i);
    assert.equal(g.text(), now, `${what}: the other write stands, nothing moved`);
  }
});

test('8: an epic the list lacks shows below the listed ones, by its id; its move only adds to the list', async () => {
  const g = gym(fileOf({ list: ['- E1 Booking'] }));
  const b = await read(g);
  assert.deepEqual(b.epics.map((e) => [e.id, e.name]), [['E1', 'Booking'], ['E2', 'E2'], ['none', 'No epic']]);
  assert.deepEqual(g.dry(), [ERR, 'H1', 'H2', 'H6', 'H4'], 'the loop reads it the same way');
  const r = await moveEpic({ path: g.d, id: 'E2', before: 'E1', rev: b.rev });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(order(await read(g)), ['E2', 'E1', 'none']);
  assert.deepEqual(g.changed().filter((l) => l.startsWith('-')), [], 'no line is lost');
});

test('8: with no # Epics heading the groups are in file order, and the first epic move writes the list', async () => {
  const g = gym(fileOf({ list: null }));
  const b = await read(g);
  assert.deepEqual(groups(b), [['E1', ['H1', 'H3']], ['E2', ['H2', 'H5', 'H6']], ['none', ['H4']]]);
  assert.deepEqual(g.dry(), [ERR, 'H1', 'H2', 'H6', 'H4']);
  const r = await moveEpic({ path: g.d, id: 'E2', before: 'E1', rev: b.rev });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(g.changed().filter((l) => l.startsWith('-')), [], 'only lines added');
  const lines = g.text().split('\n'), at = lines.indexOf('# Epics');
  assert.ok(at >= 0, 'the heading is written');
  const rest = lines.slice(at + 1), end = rest.findIndex((l) => /^#/.test(l));
  const listed = (end < 0 ? rest : rest.slice(0, end)).map((l) => l.match(/^- (E\d+|none)\b/)?.[1]).filter((x) => x && x !== 'E3');
  assert.deepEqual(listed, ['E2', 'E1', 'none']);
  assert.deepEqual(order(await read(g)), ['E2', 'E1', 'none']);
  assert.deepEqual(g.dry(), [ERR, 'H2', 'H6', 'H1', 'H4'], 'and every card is still in a part the loop builds');
  oneCommit(g);
});

test('9: GitHub Issues: groups from the epic labels, no grips, no moves', async () => {
  // The practice gh answers every `gh api` read with one list: the issues, and the event that confirms each
  // (marked as a pull request, so the issue list leaves it out).
  const issue = (number, epic) => ({ number, title: `Issue ${number}`, body: 'who: a session\n', state: 'open', labels: ['confirmed', ...(epic ? [`epic:${epic}`] : [])].map((name) => ({ name })) });
  gh.comments([issue(1, 'E1'), issue(2, 'E2'), issue(3), issue(4, 'E1'),
    { event: 'labeled', label: { name: 'confirmed' }, actor: { login: 'robin', type: 'User' }, created_at: '2026-12-01T09:00:00Z', pull_request: {} }]);
  try {
    const g = gym(fileOf(), { files: { 'harness/choices.json': '{ "backlogHome": "github", "backlogRepo": "acme/shop" }\n' } });
    assert.deepEqual(g.dry(), ['GH-1', 'GH-4', 'GH-2', 'GH-3'], 'the loop takes the groups\' order');
    const b = await read(g);
    assert.deepEqual(groups(b), [['E1', ['GH-1', 'GH-4']], ['E2', ['GH-2']], ['none', ['GH-3']]]);
    assert.deepEqual(b.epics.map((e) => e.ready), [2, 1, 1]);
    for (const x of [...b.epics, ...b.columns.backlog]) assert.ok(!x.grip, `${x.id} has no grip`);
    plain(await moveEpic({ path: g.d, id: 'E2', before: 'E1', rev: b.rev }), 'an epic\'s move');
    plain(await W.moveCard({ path: g.d, id: 'GH-4', before: 'GH-1', rev: b.rev }), 'a ticket\'s move');
  } finally { gh.comments([]); }
});

test('10: a move into or out of a part the loop skips is refused, both ways; the order alone may change', async () => {
  const text = `${['# Backlog\n\n# Epics\n\n- E1 Booking\n\n# Build\n\n', card('H1', '(E1-1) Ready'), card('D1', '(E1-2) A decision'), card('H7', '(E1-3) Waits for D1', { depth: 3 }),
    '# Ideas\n\n', card('H8', '(E1-4) An idea'), '# Harden\n\n', card('H10', '(E1-5) Ready')].join('').trimEnd()}\n`;
  const g = gym(text), refused = refuser(g), says = /skip|build|wait|Ideas|D1/i;
  assert.deepEqual(g.dry(), ['H1', 'H10'], '(setup) H7 and H8 are skipped');
  await refused(W.moveCard, { id: 'H1', after: 'H8' }, says, 'into Ideas, below its card');
  await refused(W.moveCard, { id: 'H1', before: 'H8' }, says, 'into Ideas, above its card');
  await refused(W.moveCard, { id: 'H8', before: 'H1' }, says, 'out of Ideas into Build');
  await refused(W.moveCard, { id: 'H8', after: 'H10' }, says, 'out of Ideas into Harden');
  await refused(W.moveCard, { id: 'H10', by: -1 }, says, 'Alt+Up into Ideas');
  await refused(W.moveCard, { id: 'H7', before: 'H1' }, says, 'out from under the decision');
  await refused(W.moveCard, { id: 'H1', before: 'H7' }, says, 'between the decision and the card that waits for it');
  const r = await W.moveCard({ path: g.d, id: 'H1', after: 'H10', rev: (await read(g)).rev });
  assert.equal(r.ok, true, `past the skipped parts, Build to Harden: ${r.error}`);
  assert.deepEqual(g.dry(), ['H10', 'H1'], 'the same two cards can be built, in the new order');
});

test('the page reaches the epic move: POST /api/work/moveepic', () => {
  const server = readFileSync(path.join(ROOT, 'plugin/app/server.mjs'), 'utf8');
  assert.ok(/'POST \/api\/work\/moveepic':[^\n]*moveEpic\(/.test(server), 'server.mjs routes POST /api/work/moveepic to work.mjs moveEpic');
});
