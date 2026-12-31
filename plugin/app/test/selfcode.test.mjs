// H48 (Kimmo, 2026-12-12): when the app runs from a repo and its own code there changes, the page is told,
// so a banner can offer Reload instead of Cmd-Q. Only the page changed: a page reload is enough. A server
// file changed: the app's working part has to restart.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { watcher } from '../selfcode.mjs';

function app() {
  const d = mkdtempSync(path.join(tmpdir(), 'selfcode-'));
  writeFileSync(path.join(d, 'index.html'), '<p>one</p>');
  writeFileSync(path.join(d, 'work.mjs'), 'export const a = 1;');
  writeFileSync(path.join(d, 'main.cjs'), '// main');
  mkdirSync(path.join(d, 'test'));
  writeFileSync(path.join(d, 'test', 'x.test.mjs'), '// a test');
  mkdirSync(path.join(d, 'node_modules', 'p'), { recursive: true });
  writeFileSync(path.join(d, 'node_modules', 'p', 'i.js'), '// a package');
  return d;
}

test('unchanged code: nothing to reload', () => {
  const w = watcher(app());
  assert.deepEqual(w.state(), { changed: false, needs: null, files: [] });
});

test('only the page changed: a page reload is enough', () => {
  const d = app(); const w = watcher(d);
  writeFileSync(path.join(d, 'index.html'), '<p>two</p>');
  assert.deepEqual(w.state(), { changed: true, needs: 'page', files: ['index.html'] });
});

test('a server file changed: the working part restarts', () => {
  const d = app(); const w = watcher(d);
  writeFileSync(path.join(d, 'index.html'), '<p>two</p>');
  writeFileSync(path.join(d, 'work.mjs'), 'export const a = 2;');
  assert.deepEqual(w.state(), { changed: true, needs: 'restart', files: ['index.html', 'work.mjs'] });
});

test('a new server file counts; tests and packages do not', () => {
  const d = app(); const w = watcher(d);
  writeFileSync(path.join(d, 'test', 'x.test.mjs'), '// changed test');
  writeFileSync(path.join(d, 'node_modules', 'p', 'i.js'), '// changed package');
  assert.equal(w.state().changed, false);
  writeFileSync(path.join(d, 'tidy.mjs'), '// new');
  assert.deepEqual(w.state(), { changed: true, needs: 'restart', files: ['tidy.mjs'] });
});

test('saving the same bytes again is not a change', () => {
  const d = app(); const w = watcher(d);
  writeFileSync(path.join(d, 'work.mjs'), 'export const a = 1;');
  assert.equal(w.state().changed, false);
});

test('once the new page has been served, only the server change is left', () => {
  const d = app(); const w = watcher(d);
  writeFileSync(path.join(d, 'index.html'), '<p>two</p>');
  w.served('index.html');
  assert.equal(w.state().changed, false);
  writeFileSync(path.join(d, 'work.mjs'), 'export const a = 2;');
  w.served('index.html');
  assert.deepEqual(w.state(), { changed: true, needs: 'restart', files: ['work.mjs'] });
});
