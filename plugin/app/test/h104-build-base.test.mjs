// H104 (Kimmo, 2026-12-23: "Always from develop or the open sprint"): Build starts from the open sprint's
// sprint/NN (plan confirmed, review not accepted), else develop, at the tip the remote has now. The owner's
// folder may be on any branch with uncommitted changes: it is neither a reason to refuse nor ever touched.
// The real harness scripts and the fake agent on a practice repo with a bare remote on disk, a fake gh; no
// model, no network. Somebody else's commits reach the remote through a second clone ("team"), so the folder
// has not fetched them when Build is pressed.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'botracer-h104-')));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');
after(() => rmSync(base, { recursive: true, force: true }));

const PLAN = (n, by) => `# Sprint ${n}\n\nconfirmedBy: ${by}\n\n## Sprint goal\n\nMembers see free seats\n\n| Item | Card | What |\n|---|---|---|\n| S${n}-1 | B1 | Show free seats |\n`;
const CONFIRMED = 'Robin Keller (2026-12-20)';
const ACCEPTED = '# Review\n\n**Accepted?** accepted, Robin Keller, 2026-12-21\n';

const gitIn = (d) => (...a) => {
  const r = spawnSync('git', ['-C', d, ...a], { encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};
const put = (d, f, t) => { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), t); };

// A practice repo whose base is develop, its folder on fix/side: one commit of its own, plus a changed, a staged
// and an untracked file.
function setup(name) {
  gh.reset(); gh.comments([]);
  const p = practiceRepo(path.join(base, 'work'), name);
  const g = gitIn(p.d);
  g('branch', '-m', 'main', 'develop');
  for (const f of ['harness/autonomy.json', 'harness/ready.json']) {
    put(p.d, f, `${JSON.stringify({ ...JSON.parse(readFileSync(path.join(p.d, f), 'utf8')), base: 'develop' }, null, 2)}\n`);
  }
  g('commit', '-qam', 'base is develop'); g('push', '-q', '-u', 'origin', 'develop');
  gitIn(p.remote)('symbolic-ref', 'HEAD', 'refs/heads/develop');
  g('push', '-q', 'origin', '--delete', 'main');
  g('checkout', '-qb', 'fix/side');
  put(p.d, 'side.txt', 'a side fix\n'); g('add', 'side.txt'); g('commit', '-qm', 'a side fix');
  put(p.d, 'side.txt', 'a side fix, not finished\n');
  put(p.d, 'staged.txt', 'staged\n'); g('add', 'staged.txt');
  put(p.d, 'untracked.txt', 'mine\n');
  const team = path.join(base, 'work', `${name}-team`);
  gitIn(base)('clone', '-q', p.remote, team);
  const t = gitIn(team); t('config', 'user.email', 'team@example.com'); t('config', 'user.name', 'team');
  // Commits files on a branch (cut from develop when new) and pushes it; answers the remote's new tip.
  const push = (branch, files) => {
    const known = spawnSync('git', ['-C', team, 'rev-parse', '--verify', '-q', `refs/heads/${branch}`]).status === 0;
    t('checkout', '-q', ...(known ? [branch] : ['-b', branch, 'develop']));
    for (const [f, x] of Object.entries(files)) { put(team, f, x); t('add', f); }
    t('commit', '-qm', `team: ${branch}`); t('push', '-q', 'origin', branch);
    return t('rev-parse', 'HEAD');
  };
  return { ...p, g, push, side: g('rev-parse', 'HEAD') };
}

// Everything of the owner's folder a build must leave alone.
const folder = (s) => ({
  branch: s.g('symbolic-ref', '--short', 'HEAD'), head: s.g('rev-parse', 'HEAD'), status: s.g('status', '--porcelain'),
  staged: s.g('diff', '--cached'), unstaged: s.g('diff'), untracked: readFileSync(path.join(s.d, 'untracked.txt'), 'utf8'), stash: s.g('stash', 'list'),
});

async function ended(repo, id) {
  for (let t = 0; t < 600; t++) { const b = W.get({ path: repo, id }); if (b.status === 'ended') return b; await new Promise((r) => setTimeout(r, 200)); }
  throw new Error('the build did not end in 120 s');
}

// Builds B1 to its end and checks it was cut from `tip`, the remote tip of `want`, with the folder as it was.
async function buildsFrom(s, want, tip) {
  gh.view({ number: 7, url: 'https://github.com/acme/shop/pull/7', state: 'OPEN', isDraft: false, headRefOid: 'a'.repeat(40), headRefName: 'work/B1', baseRefName: want, labels: [{ name: 'hold' }], statusCheckRollup: [] });
  const before = folder(s);
  const r = await W.start({ path: s.d, id: 'B1' });
  assert.equal(r.ok, true, `Build starts: ${r.error}`);
  const b = await ended(s.d, 'B1');
  assert.equal(b.state, 'green', b.reason);
  assert.equal(b.base, want, 'the build names its base');
  assert.equal(s.g('merge-base', 'work/B1', tip), tip, `the copy is cut from the remote's tip of ${want}`);
  assert.notEqual(s.g('merge-base', 'work/B1', s.side), s.side, "the folder's own commit is not in the build");
  const pr = gh.calls().find((c) => c.startsWith('pr\ncreate\n')) || '';
  assert.ok(pr.includes(`--base\n${want}\n`), `the pull request goes into ${want}:\n${pr}`);
  assert.deepEqual(folder(s), before, "the folder's branch and changes are as before");
}

test('no sprint: a folder on fix/ with uncommitted changes builds from the remote tip of develop, and is left alone', async () => {
  const s = setup('no-sprint');
  const tip = s.push('develop', { 'landed.txt': 'landed since the last fetch\n' });
  await buildsFrom(s, 'develop', tip);
});

test('an open sprint: the base is the remote tip of sprint/NN, ahead of the local copy of it', async () => {
  const s = setup('sprint-open');
  s.push('develop', { 'loop/sprints/12/plan.md': PLAN(12, CONFIRMED) });
  s.push('sprint/12', { 'first.txt': 'first\n' });
  // The folder knows the sprint: its branch has the plan, and there is a local sprint/12, now behind.
  s.g('fetch', '-q', 'origin'); s.g('branch', 'sprint/12', 'origin/sprint/12');
  s.g('stash', 'push', '-q', '-u'); s.g('merge', '-q', '--no-edit', 'origin/develop'); s.g('stash', 'pop', '-q', '--index');
  s.side = s.g('rev-parse', 'HEAD');
  const tip = s.push('sprint/12', { 'second.txt': 'second\n' });
  await buildsFrom(s, 'sprint/12', tip);
});

test("an open sprint the folder's branch has never seen is still the base", async () => {
  const s = setup('sprint-unseen');
  s.push('develop', { 'loop/sprints/12/plan.md': PLAN(12, CONFIRMED) });
  const tip = s.push('sprint/12', { 'first.txt': 'first\n' });
  assert.equal(existsSync(path.join(s.d, 'loop/sprints')), false, 'the premise: no plan in the folder');
  await buildsFrom(s, 'sprint/12', tip);
});

test('a sprint whose review is accepted is not open: the base is develop', async () => {
  const s = setup('sprint-accepted');
  const tip = s.push('develop', { 'loop/sprints/12/plan.md': PLAN(12, CONFIRMED) });
  s.push('sprint/12', { 'loop/sprints/12/review.md': ACCEPTED });
  await buildsFrom(s, 'develop', tip);
});

test('a sprint whose plan is not confirmed is not open: the base is develop', async () => {
  const s = setup('sprint-draft');
  const tip = s.push('develop', { 'loop/sprints/12/plan.md': PLAN(12, '(not confirmed)') });
  s.push('sprint/12', { 'first.txt': 'first\n' });
  await buildsFrom(s, 'develop', tip);
});

// Refused with one plain line that says the base could not be fetched; nothing made, the folder as it was.
async function refused(s, names) {
  const before = folder(s);
  const r = await W.start({ path: s.d, id: 'B1' });
  if (r.ok) await ended(s.d, 'B1');   // so a build that should not have started is not left running
  assert.equal(r.ok, false, 'Build is refused, not started from an older local copy');
  assert.match(r.error, names);
  assert.match(r.error, /fetch|reach/i, `it says the base could not be fetched: ${r.error}`);
  assert.doesNotMatch(r.error.trim(), /\n|fatal:/, `one plain line: ${r.error}`);
  assert.equal(W.get({ path: s.d, id: 'B1' }).status, 'gone', 'no build is recorded');
  assert.equal(existsSync(W.treeOf(s.d, 'B1')), false, 'no copy is made');
  assert.equal(s.g('branch', '--list', 'work/B1'), '', 'no branch is made');
  assert.deepEqual(folder(s), before, "the folder's branch and changes are as before");
}

test('develop gone from the remote: Build is refused with one plain line that names it', async () => {
  const s = setup('base-gone');
  gitIn(s.remote)('update-ref', '-d', 'refs/heads/develop');
  await refused(s, /develop/);
});

test('the remote unreachable: Build is refused with one plain line', async () => {
  const s = setup('unreachable');
  s.g('remote', 'set-url', 'origin', path.join(base, 'work/github.com/acme/nowhere.git'));
  await refused(s, /develop|origin|remote/);
});
