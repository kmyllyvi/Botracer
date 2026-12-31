// A rebuild of an item the loop parked is a normal retry (Kimmo, 2026-12-13): the parked work/<id> on the
// remote is cleared; a branch with a person's commits, or one built and waiting, is left alone.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { retryParked } from '../work.mjs';

const sh = (cwd, ...a) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'core.hooksPath=/dev/null', ...a], { cwd, encoding: 'utf8' });
function setup(subjects) {
  const d = realpathSync(mkdtempSync(path.join(tmpdir(), 'retry-'))), rp = path.join(d, 'r'), rm = path.join(d, 'remote.git');
  sh(d, 'init', '-q', '--bare', rm); sh(d, 'init', '-q', '-b', 'sprint/01', rp);
  writeFileSync(path.join(rp, 'a.txt'), 'a\n'); sh(rp, 'add', 'a.txt'); sh(rp, 'commit', '-qm', 'base');
  sh(rp, 'remote', 'add', 'origin', rm); sh(rp, 'push', '-q', 'origin', 'sprint/01');
  sh(rp, 'checkout', '-q', '-b', 'work/H1');
  for (const s of subjects) sh(rp, 'commit', '-q', '--allow-empty', '-m', s);
  sh(rp, 'push', '-q', 'origin', 'work/H1'); sh(rp, 'checkout', '-q', 'sprint/01'); sh(rp, 'branch', '-q', '-D', 'work/H1');
  const onRemote = () => sh(rp, 'ls-remote', '--heads', 'origin', 'work/H1').stdout.trim() !== '';
  return { rp, onRemote };
}

test('the loop\'s parked branch is cleared for the retry', async () => {
  const { rp, onRemote } = setup(['loop: H1 parked']);
  const r = await retryParked(rp, 'work/H1', 'H1', 'sprint/01');
  assert.equal(r.ok, true, r.error); assert.equal(onRemote(), false);
});

test('a branch with a person\'s commit is left alone', async () => {
  const { rp, onRemote } = setup(['wip: my own start', 'loop: H1 parked']);
  const r = await retryParked(rp, 'work/H1', 'H1', 'sprint/01');
  assert.equal(r.ok, false); assert.match(r.error, /Someone is working on H1/); assert.equal(onRemote(), true);
});

test('a built branch waiting in its pull request is left alone', async () => {
  const { rp, onRemote } = setup(['loop: H1: the change', 'loop: H1 done']);
  const r = await retryParked(rp, 'work/H1', 'H1', 'sprint/01');
  assert.equal(r.ok, false); assert.match(r.error, /waits in its pull request/); assert.equal(onRemote(), true);
});
