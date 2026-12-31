// A git that prints a warning on stderr (xcrun on a Mac whose temp folder it can't write, a sandbox) is not a
// changed file and not a branch. Seen on H47's Build (2026-12-14): the loop read the warning from
// `git status --porcelain` as a dirty tree and ended every build at once, so a card never showed "building".
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { practiceRepo } from './practice.mjs';

const realGit = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();

function noisyGit(dir) {
  mkdirSync(path.join(dir, 'noisy'), { recursive: true });
  writeFileSync(path.join(dir, 'noisy', 'git'), `#!/bin/sh\necho "git: error: couldn't create cache file '/var/folders/x/T/xcrun_db' (errno=Operation not permitted)" >&2\nexec "${realGit}" "$@"\n`, { mode: 0o755 });
  return path.join(dir, 'noisy');
}

test('the loop does not read a git warning on stderr as a dirty tree', () => {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'git-warning-')));
  const gym = practiceRepo(path.join(base, 'work'), 'gym');
  const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(LOOP_|NODE_TEST_CONTEXT$)/.test(k))), PATH: `${noisyGit(base)}${path.delimiter}${process.env.PATH}`, LOOP_ONLY: 'nothing-here' };
  const r = spawnSync(process.execPath, [path.join(gym.d, 'harness/bin/loop.mjs'), '--once'], { cwd: gym.d, env, encoding: 'utf8', timeout: 60000 });
  const out = `${r.stdout}${r.stderr}`;
  assert.doesNotMatch(out, /the tree is not clean/, out);
});

