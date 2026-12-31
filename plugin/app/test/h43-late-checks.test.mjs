// H43: a green pull request merges on its own once its checks are green, also when GitHub lists those checks late.
// Seen on H117 (#134, 2026-12-28): Build read the pull request before GitHub had listed its checks, took the empty
// list for green and asked the merge script, which saw them running: "Refused: #134 not merged (pending): Waiting for
// the checks on the pull request: gates." Build gave up there and the clean, green card waited for a person's press.
// Here the real loop, merge script and review script run on a practice repo; only the agent and GitHub (gh) are fakes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-h43-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
process.env.BOTRACER_PR_POLL_MS = '50';
const { practiceRepo } = await import('./practice.mjs');

// The fake GitHub. The first read of the pull request lists no checks; every later one lists `gates` in the state the
// test has set. It keeps the posted review comment, and writes each read and merge to `events` in order.
const ghDir = path.join(base, 'gh'); mkdirSync(path.join(ghDir, 'bin'), { recursive: true });
const at = (f) => path.join(ghDir, f);
writeFileSync(at('bin/gh'), `#!/usr/bin/env node
const { appendFileSync, existsSync, readFileSync, writeFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const at = (f) => ${JSON.stringify(ghDir)} + '/' + f;
const read = (f, d) => (existsSync(at(f)) ? readFileSync(at(f), 'utf8') : d);
const a = process.argv.slice(2), verb = a.slice(0, 2).join(' ');
if (verb === 'pr list') { console.log('[]'); process.exit(0); }
if (verb === 'pr view') {
  const state = /^view /m.test(read('events', '')) ? read('state', 'pending') : 'none';
  appendFileSync(at('events'), 'view ' + state + '\\n');
  const gates = { none: [], pending: [{ name: 'gates', status: 'IN_PROGRESS' }],
    green: [{ name: 'gates', status: 'COMPLETED', conclusion: 'SUCCESS' }], red: [{ name: 'gates', status: 'COMPLETED', conclusion: 'FAILURE' }] }[state];
  const head = spawnSync('git', ['--git-dir', read('remote', ''), 'rev-parse', 'refs/heads/work/B1'], { encoding: 'utf8' }).stdout.trim();
  console.log(JSON.stringify({ number: 7, url: 'https://github.com/acme/shop/pull/7', state: 'OPEN', isDraft: false, mergeable: 'MERGEABLE',
    headRefOid: head, headRefName: 'work/B1', baseRefName: 'sprint/01', labels: [], statusCheckRollup: gates }));
  process.exit(0);
}
if (verb === 'pr comment') writeFileSync(at('comments'), JSON.stringify([{ id: 1, body: readFileSync(a[a.indexOf('--body-file') + 1], 'utf8') }]));
if (a[0] === 'api' && a[1] !== '-X') { console.log(read('comments', '[]')); process.exit(0); }
if (verb === 'pr merge') appendFileSync(at('events'), 'merge\\n');
console.log('https://github.com/acme/shop/pull/7');
`, { mode: 0o755 });
// The app puts the folders of git and node before gh's, and a real gh often sits beside them. With all three in this
// folder the merge script finds the fake gh first, so nothing here reaches GitHub.
const gitPath = spawnSync('/bin/sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
for (const [t, real] of [['git', gitPath], ['node', process.execPath]]) writeFileSync(at(`bin/${t}`), `#!/bin/sh\nexec "${real}" "$@"\n`, { mode: 0o755 });
process.env.PATH = `${path.join(ghDir, 'bin')}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');

const events = () => (existsSync(at('events')) ? readFileSync(at('events'), 'utf8').trim().split('\n') : []);
const checks = (state) => writeFileSync(at('state'), state);

// Builds B1 up to the moment the checks are first seen running, does `then`, and gives the ended build.
async function buildUntilPending(name, then) {
  for (const f of ['events', 'comments', 'state']) rmSync(at(f), { force: true });
  const g = practiceRepo(path.join(base, 'work'), name);
  writeFileSync(at('remote'), g.remote);
  // The repo ships the merge script, as an installed one does.
  const ship = path.join(import.meta.dirname, '../../../template/harness/bin');
  for (const f of ['merge.mjs', 'pr-review.mjs']) copyFileSync(path.join(ship, f), path.join(g.d, 'harness/bin', f));
  for (const a of [['add', 'harness/bin/merge.mjs', 'harness/bin/pr-review.mjs'], ['commit', '-qm', 'the merge script'], ['push', '-q', 'origin', 'main']]) {
    const r = spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  }
  const s = await W.start({ path: g.d, id: 'B1' }); assert.equal(s.ok, true, s.error);
  let done = false;
  for (let t = 0; t < 1100; t++) {
    if (!done && events().includes('view pending')) { done = true; then(g); }
    const b = W.get({ path: g.d, id: 'B1' });
    if (b.status === 'ended') {
      assert.equal(b.state, 'green', b.reason);
      assert.equal(b.review.findings, 'none', 'the Reviewer found nothing');
      assert.ok(done, `the checks were never seen running: ${events().join(', ')}`);
      return b;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('the build did not end in 110 s');
}

test('GitHub lists the checks late: Build waits for them and merges on its own once they are green', async () => {
  const b = await buildUntilPending('late-green', () => checks('green'));
  assert.equal(b.merge.state, 'merged', JSON.stringify(b.merge));
  assert.match(b.merge.why, /merged on its own/);
  const e = events();
  assert.equal(e.filter((x) => x === 'merge').length, 1, e.join(', '));
  assert.ok(e.slice(0, e.indexOf('merge')).includes('view green'), `merged only after the checks were read green: ${e.join(', ')}`);
});

test('the late checks go red: it is not merged, and the card names the red check', async () => {
  const b = await buildUntilPending('late-red', () => checks('red'));
  assert.equal(b.merge.state, 'waits', JSON.stringify(b.merge));
  assert.match(b.merge.why, /red: gates/);
  assert.ok(!events().includes('merge'), events().join(', '));
});

test('Hold pressed while it waits for the late checks: it is on hold, not merged, when they go green', async () => {
  const b = await buildUntilPending('late-hold', (g) => {
    assert.equal(W.hold({ path: g.d, id: 'B1', on: true }).ok, true);
    checks('green');
  });
  assert.equal(b.merge.state, 'held', JSON.stringify(b.merge));
  assert.match(b.merge.why, /hold/i);
  assert.ok(!events().includes('merge'), events().join(', '));
});
