import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pick, testEnv } from '../bin/push-tests.mjs';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, copyFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

test('picks changed tests and tests naming a changed file, skips slow ones', () => {
  const tests = ['a/one-card.test.mjs', 'a/one-card-browser.test.mjs', 'a/other.test.mjs', 'b/x.test.mjs'];
  const src = { 'a/one-card.test.mjs': "import '../work.html'", 'a/one-card-browser.test.mjs': 'work.html', 'a/other.test.mjs': 'nothing', 'b/x.test.mjs': '' };
  assert.deepEqual(pick(['plugin/work.html', 'b/x.test.mjs'], tests, f => src[f]), ['a/one-card.test.mjs', 'b/x.test.mjs']);
});

test('no changed code, no tests', () => {
  assert.deepEqual(pick(['README.md'], ['a/t.test.mjs'], () => 'README.md'), []);
});

test('runs from a folder whose path has a space', () => {
  const d = join(mkdtempSync(join(tmpdir(), 'pt-')), 'sp ace');
  mkdirSync(d);
  copyFileSync(join(dirname(fileURLToPath(import.meta.url)), '../bin/push-tests.mjs'), join(d, 'push-tests.mjs'));
  execFileSync('git', ['init', '-q'], { cwd: d });
  const out = execFileSync('node', [join(d, 'push-tests.mjs'), 'HEAD'], { cwd: d, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  assert.match(out, /push tests:/);
});

// 2026-12-27: run from the pre-push hook, GIT_DIR reached the tests and a practice `git init --bare` made this repo bare.
test("the tests run without the hook's GIT_* variables", () => {
  const env = testEnv({ PATH: '/bin', HOME: '/h', GIT_DIR: '/repo/.git', GIT_WORK_TREE: '/repo', GIT_INDEX_FILE: 'x' });
  assert.deepEqual(env, { PATH: '/bin', HOME: '/h' });
  const src = execFileSync('cat', [join(dirname(fileURLToPath(import.meta.url)), '../bin/push-tests.mjs')], { encoding: 'utf8' });
  assert.match(src, /spawnSync\('node', \['--test'[^)]*env: testEnv\(\)/, 'the test run is given testEnv()');
});
