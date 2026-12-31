// H43, the review of 2026-12-28: a pull request could merge before any check had started. Build and the merge script both
// read an empty check list as green, so when GitHub listed the checks after both reads, a red change merged. Where the
// repo's workflows run on the pull request, an empty list is a wait. The real loop, merge and review script run on a
// practice repo; only the agent and GitHub (gh) are fakes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-h43u-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
process.env.BOTRACER_PR_POLL_MS = '50';
const { practiceRepo } = await import('./practice.mjs');

// The fake GitHub. It lists no checks until the test sets a state, then `gates` in that state. It keeps the posted review comment, and writes each read and merge to `events` in order.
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
  const state = read('state', 'none');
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
const { runsOnPullRequest } = await import('../ci.mjs');

const events = () => (existsSync(at('events')) ? readFileSync(at('events'), 'utf8').trim().split('\n') : []);
const checks = (state) => writeFileSync(at('state'), state);

// Builds B1 in a repo with this workflow (none when null). After two reads in a row found no checks it does `then`.
async function build(name, workflow, then = () => {}) {
  for (const f of ['events', 'comments', 'state']) rmSync(at(f), { force: true });
  const g = practiceRepo(path.join(base, 'work'), name);
  writeFileSync(at('remote'), g.remote);
  const ship = path.join(import.meta.dirname, '../../../template/harness/bin');
  for (const f of ['merge.mjs', 'pr-review.mjs']) copyFileSync(path.join(ship, f), path.join(g.d, 'harness/bin', f));
  const add = ['harness/bin/merge.mjs', 'harness/bin/pr-review.mjs'];
  if (workflow) { mkdirSync(path.join(g.d, '.github/workflows'), { recursive: true }); writeFileSync(path.join(g.d, '.github/workflows/gates.yml'), workflow); add.push('.github/workflows/gates.yml'); }
  for (const a of [['add', ...add], ['commit', '-qm', 'the merge script and CI'], ['push', '-q', 'origin', 'main']]) {
    const r = spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  }
  const s = await W.start({ path: g.d, id: 'B1' }); assert.equal(s.ok, true, s.error);
  let done = false;
  for (let t = 0; t < 1100; t++) {
    if (!done && events().length >= 2) { done = true; then(); }
    const b = W.get({ path: g.d, id: 'B1' });
    if (b.status === 'ended') { assert.equal(b.state, 'green', b.reason); assert.equal(b.review.findings, 'none'); return b; }
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error('the build did not end in time');
}
const CI = (branch) => `name: gates\non:\n  pull_request:\n    branches: [${branch}]\njobs: {}\n`;

test('two reads list no check and then it goes red: it is not merged, and the card names the red check', async () => {
  const b = await build('unlisted-red', CI('main'), () => checks('red'));
  assert.equal(b.merge.state, 'waits', JSON.stringify(b.merge));
  assert.match(b.merge.why, /red: gates/);
  assert.ok(!events().includes('merge'), events().join(', '));
});

test('two reads list no check and then it goes green: it merges on its own, after the green was read', async () => {
  const b = await build('unlisted-green', CI('main'), () => checks('green'));
  assert.equal(b.merge.state, 'merged', JSON.stringify(b.merge));
  const e = events();
  assert.ok(e.slice(0, e.indexOf('merge')).includes('view green'), e.join(', '));
});

test('CI runs on the pull request but no check is ever listed: the card waits and says why', async () => {
  const b = await build('unlisted-never', CI('main'));
  assert.equal(b.merge.state, 'waits', JSON.stringify(b.merge));
  assert.match(b.merge.why, /GitHub listed no check/);
  assert.ok(!events().includes('merge'), events().join(', '));
});

test('no CI, or CI only for another base: an empty list still merges', async () => {
  for (const [name, wf] of [['no-ci', null], ['other-base', CI('develop')]]) {
    const b = await build(name, wf);
    assert.equal(b.merge.state, 'merged', `${name}: ${JSON.stringify(b.merge)}`);
  }
});

test('which workflows run on a pull request into a base', () => {
  const on = (y) => `name: x\n${y}\njobs:\n  pull_request:\n    runs-on: x\n`;
  const yes = (y, b = 'develop', f = null) => assert.equal(runsOnPullRequest(on(y), b, f), true, y);
  const no = (y, b = 'develop', f = null) => assert.equal(runsOnPullRequest(on(y), b, f), false, y);
  yes('on: pull_request'); yes('on: [push, pull_request]'); yes('"on":\n  - push\n  - pull_request'); yes('on:\n  push:\n  pull_request:');
  no('on: push'); no('on: [push, pull_request_review]'); no('on:\n  push:\n    branches: [develop]\n  workflow_dispatch:');
  yes('on:\n  pull_request:\n    branches:\n    - main # the live one\n    - "develop"'); no('on:\n  pull_request:\n    branches: [develop]', 'sprint/12');
  yes('on:\n  pull_request:\n    branches: [\n      main,\n      develop\n    ]');
  yes("on:\n  pull_request:\n    branches: ['sprint/**']", 'sprint/12'); no("on:\n  pull_request:\n    branches: ['*']", 'sprint/12');
  no("on:\n  pull_request:\n    branches: ['**', '!sprint/**']", 'sprint/12'); no('on:\n  pull_request:\n    branches-ignore: [develop]');
  no('on:\n  pull_request:\n    types: [closed]'); yes('on:\n  pull_request:\n    types: [opened, labeled]');
  const paths = "on:\n  pull_request:\n    paths: ['src/**']";
  yes(paths, 'develop', ['src/a/b.ts']); no(paths, 'develop', ['README.md']); yes(paths);
  const ignore = "on:\n  pull_request:\n    paths-ignore: ['**/*.md']";
  no(ignore, 'develop', ['README.md', 'docs/a.md']); yes(ignore, 'develop', ['README.md', 'a.ts']);
  yes('on: { pull_request: { branches: [main] } }');   // not read: counts as CI, so Build waits
});

test('a trigger written in a way that is not read counts as CI, so Build waits', () => {
  const runs = (y) => runsOnPullRequest(`name: x\n${y}\njobs: {}\n`, 'develop');
  for (const y of [
    'on: {\n  pull_request: {}\n}', 'on: &t\n  pull_request:', 'on: *t', 'on: [push, *t]', 'on: { <<: *t }',
    'on:\n  pull_request:\n    branches: *b', 'on:\n  pull_request:\n    branches: [main, *b]', 'on:\n  pull_request:\n    branches:\n      - *b',
    'on:\n  pull_request:\n    branches: &b [main]', 'on:\n  pull_request:\n    branches: &b\n      - main', 'on:\n  pull_request:\n    types: *t',
  ]) assert.equal(runs(y), true, y);
  // Still read: a whole {…} without a pull request, a quoted star, and an alias under another event.
  for (const y of ['on: { push: { branches: [main] } }', "on: { push: { branches: ['*'] } }", "on:\n  pull_request:\n    branches: ['*-old']",
    'on:\n  push:\n    branches: *b']) assert.equal(runs(y), false, y);
});
