// Two branches that each add a STATUS.md row must merge without a conflict
// (PR 89 stopped the loop on exactly that): .gitattributes gives STATUS.md merge=union.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, appendFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('two STATUS.md rows from two branches merge cleanly', () => {
  const d = mkdtempSync(join(tmpdir(), 'status-union-'));
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, encoding: 'utf8', stdio: 'pipe' });
  git('init', '-q', '-b', 'main');
  const attrs = join(root, '.gitattributes');
  writeFileSync(join(d, '.gitattributes'), existsSync(attrs) ? readFileSync(attrs, 'utf8') : '');
  writeFileSync(join(d, 'STATUS.md'), '| when | event |\n| a | first |\n');
  git('add', '.'); git('commit', '-qm', 'base');
  git('checkout', '-qb', 'side');
  appendFileSync(join(d, 'STATUS.md'), '| c | side row |\n'); git('commit', '-qam', 'side');
  git('checkout', '-q', 'main');
  appendFileSync(join(d, 'STATUS.md'), '| b | main row |\n'); git('commit', '-qam', 'main');
  git('merge', '-q', '--no-edit', 'side');
  const s = readFileSync(join(d, 'STATUS.md'), 'utf8');
  assert.match(s, /main row/); assert.match(s, /side row/); assert.doesNotMatch(s, /<<<<<<<|>>>>>>>/);
});
