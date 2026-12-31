// H32 (Kimmo, 2026-12-09: "pre-requisites need to be gated better BEFORE build"): H13's Build parked at the test
// step, work/H13 carried only the loop's "loop: H13 parked" commit, and Build still ran `gh pr create`, which
// failed with "No commits between …". A parked build with no work commits opens no pull request and says why.
// Real harness scripts (loop, ready, guard) and the fake agent on a practice repo, a fake gh; no model, no network.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-parked-nopr-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');

async function ended(repo, id) {
  for (let t = 0; t < 600; t++) { const b = W.get({ path: repo, id }); if (b.status === 'ended') return b; await new Promise((r) => setTimeout(r, 200)); }
  throw new Error('the build did not end in 120 s');
}
const prCreates = () => gh.calls().filter((c) => c.startsWith('pr\ncreate\n'));

test('a parked build whose branch holds only the loop\'s "parked" commit opens no pull request and says why', async () => {
  gh.reset(); gh.comments([]);
  const g = practiceRepo(path.join(base, 'work'), 'parked-only');
  g.mode('not-red');   // the test step writes a test that isn't red first: the loop parks B1 with nothing built
  const s = await W.start({ path: g.d, id: 'B1' }); assert.equal(s.ok, true, s.error);
  const b = await ended(g.d, 'B1');

  // The premise: parked, and work/B1 carries nothing but the loop's own parked commit.
  assert.equal(b.state, 'answer', b.reason);
  const subj = spawnSync('git', ['-C', b.tree, 'log', '--format=%s', `main..work/B1`], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean);
  assert.deepEqual(subj, ['loop: B1 parked'], `work/B1 holds only the parked commit: ${subj.join(' | ')}`);

  // No pull request is asked for, and the card says why instead of GitHub's "No commits between" error.
  assert.equal(prCreates().length, 0, `gh pr create was called:\n${prCreates().join('\n')}`);
  assert.equal(b.pr || null, null);
  assert.ok(!b.steps.some((st) => st.text === 'opening the pull request'), 'no "opening the pull request" step');
  assert.match(b.prNote || '', /^No pull request:/, `prNote: ${b.prNote}`);
  assert.match(b.prNote, /parked|nothing (was )?built|no work/i, `the note says why: ${b.prNote}`);
  assert.doesNotMatch(b.prNote, /No commits between|Base ref must be a branch/, 'not GitHub\'s raw error');
  // The park's own reason still shows on the card.
  assert.ok(b.reason && b.reason.length > 0, 'the parked reason is kept');
});

test('a build that lands work still opens its pull request (the rule above is only for nothing built)', async () => {
  gh.reset(); gh.comments([]);
  gh.view({ number: 7, url: 'https://github.com/acme/shop/pull/7', state: 'OPEN', isDraft: false, headRefOid: 'a'.repeat(40), headRefName: 'work/B1', baseRefName: 'main', labels: [{ name: 'hold' }], statusCheckRollup: [] });
  const g = practiceRepo(path.join(base, 'work'), 'built');
  const s = await W.start({ path: g.d, id: 'B1' }); assert.equal(s.ok, true, s.error);
  const b = await ended(g.d, 'B1');
  assert.equal(b.state, 'green', b.reason);
  assert.equal(prCreates().length, 1, gh.calls().join('\n'));
  assert.match(b.pr || '', /\/pull\/7$/);
});
