// H104, the review's finding: which cards can be built, and why not, is read at the base a build starts from, never
// from the owner's folder. The folder is on fix/side and has not seen what the team pushed.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'botracer-h104-cards-')));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');
after(() => rmSync(base, { recursive: true, force: true }));

const gitIn = (d) => (...a) => {
  const r = spawnSync('git', ['-C', d, ...a], { encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};
const CARD = (id, title) => `\n## [ ] ${id}. ${title} (I1)\n- **why**: I1\n- **done when**: freeSeats(12, 5) is 7, in a test\n- **who**: a session\n`;

function setup(name) {
  gh.reset(); gh.comments([]); gh.prs([]);
  const p = practiceRepo(path.join(base, 'work'), name);
  const g = gitIn(p.d);
  g('checkout', '-qb', 'fix/side');
  const team = path.join(base, 'work', `${name}-team`);
  gitIn(base)('clone', '-q', '-b', 'main', p.remote, team);
  const t = gitIn(team); t('config', 'user.email', 'team@example.com'); t('config', 'user.name', 'team');
  const file = path.join(team, 'backlog.md');
  const push = (branch, change) => {
    if (t('rev-parse', '--abbrev-ref', 'HEAD') !== branch) t('checkout', '-qb', branch);
    writeFileSync(file, change(readFileSync(file, 'utf8'))); t('add', 'backlog.md');
    t('commit', '-qm', `team: ${branch}`); t('push', '-q', 'origin', branch);
  };
  return { ...p, g, t, team, push };
}
const find = (b, id) => Object.entries(b.columns).flatMap(([col, l]) => l.filter((c) => c.id === id).map((c) => ({ ...c, col })))[0];
const folder = (s) => [s.g('symbolic-ref', '--short', 'HEAD'), s.g('rev-parse', 'HEAD'), s.g('status', '--porcelain'), s.g('diff', 'HEAD')];
async function ended(repo, id) {
  for (let i = 0; i < 600; i++) { const b = W.get({ path: repo, id }); if (b.status === 'ended') return b; await new Promise((r) => setTimeout(r, 200)); }
  throw new Error('the build did not end in 120 s');
}

test('a card only on the remote base is Ready on the board and builds, with its title from there', async () => {
  const s = setup('only-on-base');
  s.push('main', (x) => x + CARD('B3', 'Count the free seats'));
  const before = folder(s);
  assert.doesNotMatch(readFileSync(path.join(s.d, 'backlog.md'), 'utf8'), /B3/, 'the premise: the folder has no B3');
  const b = await W.board({ path: s.d });
  assert.equal(b.ok, true, b.error);
  const c = find(b, 'B3');
  assert.equal(c?.col, 'backlog'); assert.equal(c.pick, true, `Ready: ${c.reasons}`);
  const r = await W.start({ path: s.d, id: 'B3' });
  assert.equal(r.ok, true, r.error);
  const done = await ended(s.d, 'B3');
  assert.match(done.title, /^Count the free seats/);
  assert.equal(done.state, 'green', done.reason);
  assert.deepEqual(folder(s), before, 'the folder is as before');
});

test("the folder's own edits neither let a card in nor keep one out", async () => {
  const s = setup('folder-edits');
  const f = path.join(s.d, 'backlog.md');
  const text = readFileSync(f, 'utf8');
  // B1 parked here only; B4 written here only.
  writeFileSync(f, text.replace(/(## \[ \] B1\..*\n)/, '$1- **parked**: 2026-12-20 not now\n') + CARD('B4', 'Written here only'));
  const { items } = await W.items({ path: s.d });
  assert.equal(items.find((i) => i.id === 'B1')?.pick, true, 'B1 is ready on the base');
  assert.equal(items.some((i) => i.id === 'B4'), false, 'B4 is not on the base');
  const r = await W.start({ path: s.d, id: 'B4' });
  assert.equal(r.ok, false);
  assert.match(r.error, /B4 is not open in backlog\.md on main, where the build starts/);
});

test('a card the base says no to shows the reason from there', async () => {
  const s = setup('base-reason');
  s.push('main', (x) => x.replace(/(## \[ \] B1\..*\n)/, '$1- **parked**: 2026-12-20 not now\n'));
  const c = find(await W.board({ path: s.d }), 'B1');
  assert.equal(c.pick, false); assert.match(c.reasons.join(), /parked/);
  const r = await W.start({ path: s.d, id: 'B1' });
  assert.match(r.error, /The loop won't take B1: parked/);
});

test("with a sprint open, its branch's cards count: one only there is Ready, one done there is Done", async () => {
  const s = setup('sprint-cards');
  mkdirSync(path.join(s.team, 'loop/sprints/12'), { recursive: true });
  writeFileSync(path.join(s.team, 'loop/sprints/12/plan.md'), '# Sprint 12\n\nconfirmedBy: Robin Keller (2026-12-20)\n');
  s.t('add', 'loop/sprints/12/plan.md');
  s.push('sprint/12', (x) => x.replace(/## \[ \] (B1\..*\n)/, '## [x] $1- **done**: 2026-12-30, by the loop (abc1234)\n') + CARD('B3', 'Count the free seats'));
  const b = await W.board({ path: s.d });
  assert.equal(b.buildBase, 'sprint/12');
  assert.equal(find(b, 'B3')?.pick, true);
  assert.equal(find(b, 'B1').col, 'done');
  assert.match(String((find(b, 'B1').fields || []).find(([k]) => k === 'done')?.[1] || ''), /2026-12-30/, 'its done line comes from the sprint branch');
});
