// H45: the chat's push and merge tools keep develop, main and master out of reach, in code.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { allowedTarget, allowedMergeBase, mergeMode, pushBranch, mergePr } from '../gitout.mjs';

const sh = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8' });
function repo() {
  const d = mkdtempSync(path.join(tmpdir(), 'gitout-')), rp = path.join(d, 'r'), rm = path.join(d, 'remote.git');
  sh(d, 'init', '-q', '--bare', rm); sh(d, 'init', '-q', '-b', 'develop', rp);
  sh(rp, 'config', 'user.email', 't@example.com'); sh(rp, 'config', 'user.name', 'T');
  writeFileSync(path.join(rp, 'a'), '1'); sh(rp, 'add', 'a'); sh(rp, 'commit', '-q', '-m', 'a'); sh(rp, 'remote', 'add', 'origin', rm);
  sh(rp, 'branch', 'sprint/10');
  return { d, rp, rm };
}
const heads = (rm) => sh(rm, 'for-each-ref', '--format=%(refname:short)', 'refs/heads').stdout.trim().split('\n').filter(Boolean).sort();

test('which branches the chat may push or merge into', () => {
  for (const b of ['work/H1', 'fix/E-1', 'sprint/10']) assert.ok(allowedTarget(b), b);
  for (const b of ['develop', 'main', 'master', 'release/1', 'work/', 'work/../develop', 'HEAD:develop', '--all', '']) assert.ok(!allowedTarget(b), b);
});

test('push: sprint/10 goes out; develop, main and odd names never do', async () => {
  const { rp, rm } = repo();
  assert.equal((await pushBranch(rp, { from: 'sprint/10' })).ok, true);
  assert.equal((await pushBranch(rp, { from: 'develop' })).ok, false);
  assert.equal((await pushBranch(rp, { from: 'sprint/10', to: 'main' })).ok, false);
  assert.equal((await pushBranch(rp, { from: '--all', to: 'sprint/10' })).ok, false);
  assert.equal((await pushBranch(rp, { from: 'sprint/10', to: 'work/x', remote: '--mirror' })).ok, false);
  assert.deepEqual(heads(rm), ['sprint/10']);
});

test('merge: only a pull request whose base is an open branch', async () => {
  const { d } = repo();
  const gh = path.join(d, 'gh');
  writeFileSync(gh, `#!/bin/bash\nif [ "$2" = view ]; then case "$3" in 1) echo '{"baseRefName":"sprint/10","state":"OPEN"}';; 2) echo '{"baseRefName":"develop","state":"OPEN"}';; 4) echo '{"baseRefName":"main","state":"OPEN"}';; 3) echo '{"baseRefName":"sprint/10","state":"MERGED"}';; 5) echo '{"baseRefName":"sprint/10","state":"OPEN","statusCheckRollup":[{"name":"gates","conclusion":"FAILURE"}]}';; 6) echo '{"baseRefName":"sprint/10","state":"OPEN","statusCheckRollup":[{"name":"gates","status":"IN_PROGRESS","conclusion":""}]}';; 7) echo '{"baseRefName":"sprint/10","state":"OPEN","statusCheckRollup":[{"name":"gates","conclusion":"SUCCESS"}]}';; esac; exit 0; fi\necho "merged $3" > "${d}/merged"\n`);
  chmodSync(gh, 0o755);
  assert.equal((await mergePr(d, { number: 1 }, { gh })).ok, true);
  assert.match((await mergePr(d, { number: 5 }, { gh })).text, /not green \(gates: failure\)/);   // a red merge turned develop red (#99)
  assert.match((await mergePr(d, { number: 6 }, { gh })).text, /not green/);                      // still running is not green
  assert.equal((await mergePr(d, { number: 7 }, { gh })).ok, true);
  assert.match((await mergePr(d, { number: 2 }, { gh })).text, /Refused: #2 goes into develop/);   // no autonomy.json: "auto"
  mkdirSync(path.join(d, 'harness'), { recursive: true });
  writeFileSync(path.join(d, 'harness', 'autonomy.json'), '{"merge":"all"}');
  assert.equal(mergeMode(d), 'all');
  assert.equal((await mergePr(d, { number: 2 }, { gh })).ok, true);
  assert.match((await mergePr(d, { number: 4 }, { gh })).text, /Refused: #4 goes into main/);
  for (const b of ['develop', 'sprint/10']) assert.ok(allowedMergeBase(b, 'all'), b);
  assert.ok(!allowedMergeBase('develop', 'auto') && allowedMergeBase('sprint/10', 'auto'));
  assert.ok(!allowedMergeBase('sprint/10', 'person') && !allowedMergeBase('develop', 'person'));
  writeFileSync(path.join(d, 'harness', 'autonomy.json'), '{"merge":"person"}');
  assert.match((await mergePr(d, { number: 1 }, { gh })).text, /merge: person/);
  for (const b of ['main', 'master', 'release/1']) assert.ok(!allowedMergeBase(b, 'all'), b);
  assert.equal((await mergePr(d, { number: 3 }, { gh })).ok, false);
});
