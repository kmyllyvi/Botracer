// H110 (Kimmo, 2026-12-26: "keep the card open until a test install doesn't mean not merge it either. but then there
// should be a state 'testing' and a button for 'Done'"). Fails until H110 is built.
//
// The contract this test holds the build to:
//   backlog.md: a card whose work is merged but still waits on a live try stays `[ ]` and carries `- **state**: testing`.
//   merging (a Build's own merge, or a person's Merge press): a card whose done when (or acceptance criteria) names a
//     live try, "a test install" or "a real run", is `[ ]` with that line on the base afterwards; any other card is `[x]`
//     as before. Words elsewhere on the card (its why) don't count.
//   the app (plugin/app/work.mjs):
//     board(): such a card is in columns.testing and in no other column, with `left`: the text of what is left to try
//       (the live-try criterion, not the criteria the tests already cover). It is read from the base, so it shows
//       before anyone pulls.
//     setStatus({ path, id, status: 'done', by }) on a Testing card ticks it `[x]`, writes `- **done**: … <today> …`,
//       and commits backlog.md alone; the board then has it in columns.done. A card not in Testing is still refused.
//   the loop (template/harness/bin/loop.mjs): never picks a card in Testing; the dry run says why.
//   the ticked gate (harness/bin/ticked.mjs): a `loop: <id> done` commit that leaves its card in Testing is not red.
// The page is in h110-testing-browser.test.mjs. Real harness scripts on a practice repo; no model, no network.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const base = mkdtempSync(path.join(tmpdir(), 'botracer-h110-'));
after(() => rmSync(base, { recursive: true, force: true }));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
// The fake gh only records `pr merge`. Here it also merges work/B1 into main on the practice remote, as GitHub does,
// so the test reads what the merge left on the base, whichever step of the build wrote it.
renameSync(path.join(gh.bin, 'gh'), path.join(gh.bin, 'gh-record'));
writeFileSync(path.join(gh.bin, 'gh'), `#!/bin/bash
if [ "$1 $2" = "pr merge" ]; then
  t="$(mktemp -d "${base}/merge-XXXXXX")"
  { git clone -q -b main "$(cat "${base}/remote")" "$t/c" && git -C "$t/c" -c user.name=gh -c user.email=gh@example.com merge -q --no-ff -m "Merge work/B1" origin/work/B1 && git -C "$t/c" push -q origin main; } >&2 || exit 1
fi
exec "${gh.bin}/gh-record" "$@"
`);
chmodSync(path.join(gh.bin, 'gh'), 0o755);
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');

const SHA = 'a'.repeat(40);
const PR = { number: 7, url: 'https://github.com/acme/shop/pull/7', state: 'OPEN', isDraft: false, headRefOid: SHA, headRefName: 'work/B1', baseRefName: 'sprint/01', labels: [], statusCheckRollup: [] };
const STATE = /^\s*-\s*\*\*state\*\*:\s*testing\b/m;
const today = () => { const d = new Date(); return [d.toISOString().slice(0, 10), `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`]; };

const OK = '- **who**: a session\n- **confirmed**: Robin Keller, 2026-10-01';
const TRY = 'a test install shows the slow requests in its log';
const BACKLOG = `# Backlog

# Build

## [x] B0. Landing page
- **why**: I1
- **who**: a session

# Harden

## [ ] H1. Log slow requests
- **state**: testing
- **done when**: a unit test covers the threshold; ${TRY}
${OK}

## [ ] H2. Rotate the slow log
- **done when**: a unit test covers the rotation
${OK}
`;

let n = 0;
function gym(backlog) {
  const g = practiceRepo(path.join(base, 'work'), `gym${++n}`);
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  const file = path.join(g.d, 'backlog.md');
  writeFileSync(path.join(base, 'remote'), g.remote);   // where the fake gh merges
  const text = () => readFileSync(file, 'utf8');
  writeFileSync(file, typeof backlog === 'function' ? backlog(text()) : backlog);
  sh('commit', '-qam', 'H110 fixture'); sh('push', '-q', 'origin', 'main');
  return { ...g, sh, text, onBase: () => { sh('fetch', '-q', 'origin'); return sh('show', 'origin/main:backlog.md').stdout; } };
}
const block = (t, id) => { const at = t.indexOf(`] ${id}. `); assert.ok(at >= 0, `${id} is in the backlog`); const end = t.indexOf('\n#', at); return t.slice(t.lastIndexOf('\n', at) + 1, end < 0 ? undefined : end); };
async function board(d) { const b = await W.board({ path: d }); assert.equal(b.ok, true, b.error); return b.columns; }
const where = (cols, id) => Object.entries(cols).filter(([, v]) => v.some((c) => c.id === id)).map(([k]) => k);

test('the board shows a Testing column read from the state line, with what is left to try', async () => {
  const g = gym(BACKLOG);
  const cols = await board(g.d);
  assert.ok(Array.isArray(cols.testing), 'the board has a Testing column (columns.testing)');
  assert.deepEqual(where(cols, 'H1'), ['testing'], 'H1 is in Testing and nowhere else');
  assert.deepEqual(where(cols, 'H2'), ['backlog'], 'a card without the line stays in the Backlog');
  assert.deepEqual(where(cols, 'B0'), ['done'], 'a done card stays in Done');
  const left = String(cols.testing[0].left || '');
  assert.ok(left.includes(TRY), `the card says what is left to try: ${JSON.stringify(left)}`);
  assert.doesNotMatch(left, /unit test covers/, 'and not what its tests already cover');
});

test('the loop never picks a card in Testing, and says why', () => {
  const g = gym(BACKLOG);
  const r = spawnSync(process.execPath, ['harness/bin/loop.mjs'], { cwd: g.d, encoding: 'utf8' });
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
  assert.match(r.stdout, /^pick H2:/m, 'the fixture\'s other card is a pick');
  assert.doesNotMatch(r.stdout, /^pick H1:/m, `H1 is merged already, so it is not built again\n${r.stdout}`);
  assert.match(r.stdout, /^skip H1: .*testing/im, `the dry run says H1 is in testing\n${r.stdout}`);
});

test('Done on a Testing card ticks it with the date, in git, and moves it to the Done pile', async () => {
  const g = gym(BACKLOG);
  const h2 = block(g.text(), 'H2'), head = g.sh('rev-parse', 'HEAD').stdout;
  const r = await W.setStatus({ path: g.d, id: 'H1', status: 'done', by: 'Robin Keller' });
  assert.equal(r.ok, true, r.error);
  const h1 = block(g.sh('show', 'HEAD:backlog.md').stdout, 'H1');
  assert.match(h1, /^## \[x\] H1\. Log slow requests/, `H1 is ticked in git:\n${h1}`);
  const line = h1.split('\n').find((l) => /^\s*-\s*\*\*done\*\*:/.test(l)) || '';
  assert.ok(today().some((d) => line.includes(d)), `its done line has today's date: ${line || '(no line)'}`);
  assert.ok(h1.includes(TRY), 'its done when is kept');
  assert.equal(g.sh('rev-parse', 'HEAD~1').stdout, head, 'one commit');
  assert.deepEqual(g.sh('show', '--name-only', '--format=', 'HEAD').stdout.trim().split('\n'), ['backlog.md'], 'of backlog.md alone');
  assert.match(g.sh('log', '-1', '--format=%s').stdout, /H1/, 'that names the card');
  assert.equal(g.sh('status', '--porcelain', '--', 'backlog.md').stdout.trim(), '', 'nothing is left uncommitted');
  assert.equal(block(g.text(), 'H2'), h2, 'H2 is as it was');
  // The base still says testing until this commit is pushed; a card ticked here is done here.
  assert.deepEqual(where(await board(g.d), 'H1'), ['done'], 'H1 is in the Done pile and nowhere else');
});

test('Done is refused on a card that is not in Testing, and nothing is written', async () => {
  const g = gym(BACKLOG);
  const before = g.text(), head = g.sh('rev-parse', 'HEAD').stdout;
  const r = await W.setStatus({ path: g.d, id: 'H2', status: 'done', by: 'Robin Keller' });
  assert.equal(r.ok, false, 'an unbuilt card can\'t be pressed done');
  assert.ok(r.error && !r.error.includes('\n'), 'one plain line says why');
  assert.equal(g.text(), before);
  assert.equal(g.sh('rev-parse', 'HEAD').stdout, head);
});

// ── merging ────────────────────────────────────────────────────────────────────
async function built(g) {
  const s = await W.start({ path: g.d, id: 'B1' }); assert.equal(s.ok, true, s.error);
  for (let t = 0; t < 600; t++) { const b = W.get({ path: g.d, id: 'B1' }); if (b.status === 'ended') return b; await new Promise((r) => setTimeout(r, 200)); }
  throw new Error('the build did not end in 120 s');
}
const fresh = () => { gh.reset(); gh.comments([]); gh.view(PR); };
const DONE_WHEN = '- **done when**: freeSeats(12, 5) is 7, in a test\n';
// B1 is the practice repo's first card, so the first match is its line.
const b1 = (lines) => (t) => { assert.ok(t.includes(DONE_WHEN)); return t.replace(DONE_WHEN, lines); };

test('a Build that merges a card with an open live try leaves it in Testing, not done', async () => {
  fresh();
  const g = gym(b1('- **done when**: freeSeats(12, 5) is 7, in a test; a test install shows the free seats of a class\n'));
  const b = await built(g);
  assert.equal(b.state, 'green', b.reason);
  assert.equal(b.merge?.state, 'merged', JSON.stringify(b.merge));
  const base_ = g.onBase();
  assert.notEqual(g.sh('ls-tree', '-r', '--name-only', 'origin/main', 'src/zzloop').stdout, '', 'the code is on the base');
  const card = block(base_, 'B1');
  assert.match(card, /^## \[ \] B1\./, `B1 is not ticked on the base:\n${card}`);
  assert.match(card, STATE, `B1 carries the testing state on the base:\n${card}`);
  // The folder has not pulled the merge: the board shows it all the same, as it does a merged card in Done.
  const cols = await board(g.d);
  assert.deepEqual(where(cols, 'B1'), ['testing'], 'the board has B1 in Testing before anyone pulls');
  assert.match(String(cols.testing[0].left || ''), /a test install shows the free seats of a class/);
});

test('a person\'s Merge press on a card with an open live try leaves it in Testing too', async () => {
  fresh();
  process.env.FAKE_REVIEW = 'findings';   // so the build waits for the press
  try {
    const g = gym(b1('- **acceptance criteria**:\n  1. freeSeats(12, 5) is 7, in a test\n  2. A real run in the app shows the free seats of a class\n'));
    const b = await built(g);
    assert.equal(b.state, 'green', b.reason);
    assert.equal(b.merge?.state, 'waits', JSON.stringify(b.merge));
    const m = await W.merge({ path: g.d, id: 'B1' });
    assert.equal(m.ok, true, m.error);
    const card = block(g.onBase(), 'B1');
    assert.match(card, /^## \[ \] B1\./, `B1 is not ticked on the base:\n${card}`);
    assert.match(card, STATE, `B1 carries the testing state on the base:\n${card}`);
    const cols = await board(g.d);
    assert.deepEqual(where(cols, 'B1'), ['testing']);
    assert.match(String(cols.testing[0].left || ''), /real run in the app shows the free seats/i);
  } finally { delete process.env.FAKE_REVIEW; }
});

test('a card with no live try in its done when is done at the merge, as before', async () => {
  fresh();
  const g = gym(b1(`- **note**: the need was seen in a test install\n${DONE_WHEN}`));
  const b = await built(g);
  assert.equal(b.merge?.state, 'merged', JSON.stringify(b.merge));
  const card = block(g.onBase(), 'B1');
  assert.match(card, /^## \[x\] B1\./, `B1 is ticked on the base:\n${card}`);
  assert.doesNotMatch(card, STATE);
  assert.deepEqual(where(await board(g.d), 'B1'), ['done']);
});

test('the ticked gate takes a card its done commit left in Testing, and still stops one left open', { skip: !existsSync(path.join(ROOT, 'harness/bin/ticked.mjs')) && 'no ticked gate here' }, () => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const gate = (name, card) => {
    const d = path.join(base, name); mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
    const sh = (...a) => { const r = spawnSync('git', a, { cwd: d, env, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
    for (const f of ['ticked.mjs', 'backlog.mjs']) cpSync(path.join(ROOT, 'harness/bin', f), path.join(d, 'harness/bin', f));
    sh('init', '-q', '-b', 'develop'); sh('config', 'user.email', 't@example.com'); sh('config', 'user.name', 't');
    writeFileSync(path.join(d, 'backlog.md'), '## [ ] H1. first\n'); sh('add', '.'); sh('commit', '-qm', 'base'); sh('checkout', '-qb', 'work/H1');
    writeFileSync(path.join(d, 'backlog.md'), card); sh('add', '.'); sh('commit', '-qm', 'loop: H1 done');
    return spawnSync(process.execPath, ['harness/bin/ticked.mjs'], { cwd: d, env, encoding: 'utf8' });
  };
  const open = gate('ticked-open', '## [ ] H1. first\n- **why**: x\n');
  assert.equal(open.status, 1, `a card left open is still red: ${open.stdout}${open.stderr}`);
  const testing = gate('ticked-testing', '## [ ] H1. first\n- **state**: testing\n');
  assert.equal(testing.status, 0, `a card left in Testing is not: ${testing.stdout}${testing.stderr}`);
});
