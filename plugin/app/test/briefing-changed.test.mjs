// Which of the briefing's sources a change touches: what the Reviewer runs in place of the old stamp (Kimmo, 2026-12-28).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { changed, lost } from '../briefing.mjs';

const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
for (const k of Object.keys(process.env)) if (k.startsWith('GIT_')) delete process.env[k];
const SOURCES = [['a.md'], ['b.js', 'START', 'END'], ['plugin/modules/one/module.json']];

function repo(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'briefing-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...a) => { const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...a], { cwd: dir, encoding: 'utf8', env: ENV }); assert.equal(r.status, 0, r.stderr); };
  const put = (f, s) => { mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); writeFileSync(path.join(dir, f), s); };
  const commit = () => { git('add', '.'); git('commit', '-q', '-m', 'x'); };
  git('init', '-q', '-b', 'base');
  put('a.md', 'one\n'); put('b.js', 'before START used END after\n'); put('plugin/modules/one/module.json', '{}\n'); commit();
  git('checkout', '-q', '-b', 'work');
  return { dir, git, put, commit };
}

test('lists a changed source, committed or not, and nothing when none changed', (t) => {
  const r = repo(t);
  assert.deepEqual(changed('base', r.dir, SOURCES), []);
  r.put('a.md', 'two\n');
  assert.deepEqual(changed('base', r.dir, SOURCES), ['a.md']);
  r.commit();
  assert.deepEqual(changed('base', r.dir, SOURCES), ['a.md']);
});

test('only the section the briefing uses counts', (t) => {
  const r = repo(t);
  r.put('b.js', 'other START used END other\n');
  assert.deepEqual(changed('base', r.dir, SOURCES), []);
  r.put('b.js', 'other START new END other\n');
  assert.deepEqual(changed('base', r.dir, SOURCES), ['b.js#START']);
});

test('a removed module and a new one are both listed', (t) => {
  const r = repo(t);
  rmSync(path.join(r.dir, 'plugin/modules/one'), { recursive: true });
  r.put('plugin/modules/two/module.json', '{}\n');
  assert.deepEqual(changed('base', r.dir, [['plugin/modules/two/module.json']]).sort(), ['plugin/modules/one/module.json', 'plugin/modules/two/module.json']);
});

test('what moved on the base after the branch was cut is not this change', (t) => {
  const r = repo(t);
  r.git('checkout', '-q', 'base'); r.put('a.md', 'theirs\n'); r.commit(); r.git('checkout', '-q', 'work');
  assert.deepEqual(changed('base', r.dir, SOURCES), []);
});

test('an unknown base is an error, not "nothing changed"', (t) => {
  const r = repo(t);
  assert.throws(() => changed('no-such-branch', r.dir, SOURCES), /no common commit/);
});

test('every section the briefing names is still found in its file', () => {
  assert.deepEqual(lost(), []);
});
