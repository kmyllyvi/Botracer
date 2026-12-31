// H27: Build copies from the checked-out branch's committed tip, never a fixed develop; a work/<id>
// branch is never a base (the build says so and asks instead of falling back quietly).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { baseOf, start } from '../work.mjs';

const g = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

// A repo with develop, plus sprint/10 carrying a fix develop doesn't have.
function repo() {
  const d = mkdtempSync(path.join(process.env.TMPDIR || tmpdir(), 'h27-'));
  g(d, 'init', '-q', '-b', 'develop');
  g(d, 'config', 'user.email', 't@example.com'); g(d, 'config', 'user.name', 't');
  mkdirSync(path.join(d, 'harness'), { recursive: true });
  writeFileSync(path.join(d, 'harness/autonomy.json'), '{"base":"develop"}\n');
  writeFileSync(path.join(d, 'backlog.md'), '## [ ] H13. something\n');
  g(d, 'add', 'harness/autonomy.json', 'backlog.md'); g(d, 'commit', '-qm', 'start');
  g(d, 'checkout', '-qb', 'sprint/10');
  writeFileSync(path.join(d, 'fix.txt'), 'the fix\n');
  g(d, 'add', 'fix.txt'); g(d, 'commit', '-qm', 'fix on sprint/10');
  return d;
}

test('on sprint/10 the base is sprint/10, not develop', () => {
  const d = repo();
  assert.equal(baseOf(d), 'sprint/10');
});

test('on develop the base is develop', () => {
  const d = repo();
  g(d, 'checkout', '-q', 'develop');
  assert.equal(baseOf(d), 'develop');
});

test('on a work/<id> branch there is no base, even when autonomy.json names one', () => {
  const d = repo();
  g(d, 'checkout', '-qb', 'work/H13');
  assert.equal(baseOf(d), null);
});

test('Build on a work/<id> branch stops and names that branch instead of building', async () => {
  const d = repo();
  g(d, 'checkout', '-qb', 'work/H99');
  const r = await start({ path: d, id: 'H13' });
  assert.equal(r.ok, false);
  assert.match(r.error, /work\/H99/);
});
