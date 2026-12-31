// loop.mjs keeps a copy of the guard in a temp folder. It left one behind on every run: 4,993 of them (2026-12-26).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { practiceRepo } from '../../plugin/app/test/practice.mjs';

test('a loop run leaves no guard folder behind', () => {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'loop-temp-')));
  try {
    const gym = practiceRepo(path.join(base, 'work'), 'gym');
    const own = path.join(base, 'tmp'); mkdirSync(own);
    const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(LOOP_|NODE_TEST_CONTEXT$)/.test(k))), TMPDIR: own, LOOP_ONLY: 'nothing-here' };
    const r = spawnSync(process.execPath, [path.join(gym.d, 'harness/bin/loop.mjs'), '--once'], { cwd: gym.d, env, encoding: 'utf8', timeout: 60000 });
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
    assert.deepEqual(readdirSync(own).filter((n) => n.startsWith('loop-guard-')), []);
  } finally { rmSync(base, { recursive: true, force: true }); }
});
