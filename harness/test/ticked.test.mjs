// L32 gate: a commit that says a card is done must not leave it `[ ]` in backlog.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { doneCards, openCards } from '../bin/ticked.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

test('subjects: done and landed count, testing and partly do not', () => {
  assert.deepEqual(doneCards('loop: H97 done'), ['H97']);
  assert.deepEqual(doneCards('loop: H41 landed on work/H41'), ['H41']);
  assert.deepEqual(doneCards('backlog: H63 in testing; H110 done'), []);
  assert.deepEqual(doneCards('fix: a thing'), []);
});
test('subjects that only mention done are not completions (real subjects from develop)', () => {
  assert.deepEqual(doneCards('H84: the card says done-when 2 says so'), []);
  assert.deepEqual(doneCards('feat: H109: the Overview opens with open bugs, items done and first-time passes'), []);
});
test('every card in the completion phrase counts', () => {
  assert.deepEqual(doneCards('Public export: H2 and H3 done, the new leave-out list recorded'), ['H2', 'H3']);
  assert.deepEqual(doneCards('loop: H4, H5 and H6 done'), ['H4', 'H5', 'H6']);
});
test('open cards are read through the backlog door', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'ticked-open-'));
  writeFileSync(path.join(d, 'backlog.md'), '## [x] H1. a\n## [ ] H2. b\n');
  assert.deepEqual([...openCards(d)], ['H2']);
});

function repo(backlog, subject = 'loop: H1 done', later = null) {
  const d = mkdtempSync(path.join(tmpdir(), 'ticked-'));
  const sh = (...a) => { const r = spawnSync('git', a, { cwd: d, env: ENV, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  sh('init', '-q', '-b', 'develop'); sh('config', 'user.email', 't@t'); sh('config', 'user.name', 't');
  mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
  for (const f of ['ticked.mjs', 'backlog.mjs']) cpSync(path.join(ROOT, 'harness/bin', f), path.join(d, 'harness/bin', f));
  writeFileSync(path.join(d, 'backlog.md'), '## [ ] H1. first\n');
  sh('add', '.'); sh('commit', '-qm', 'base'); sh('checkout', '-qb', 'work/x');
  writeFileSync(path.join(d, 'backlog.md'), backlog);
  sh('add', '.'); sh('commit', '-q', '--allow-empty', '-m', subject);
  if (later) { writeFileSync(path.join(d, 'backlog.md'), later); sh('add', '.'); sh('commit', '-q', '-m', 'review: back to open'); }
  return d;
}
const run = (d) => spawnSync(process.execPath, ['harness/bin/ticked.mjs'], { cwd: d, env: ENV, encoding: 'utf8' });

test('red when the card is left open, green when ticked', () => {
  const red = run(repo('## [ ] H1. first\n'));
  assert.equal(red.status, 1); assert.match(red.stdout, /H1 is still \[ \]/);
  const g = run(repo('## [x] H1. first\n')); assert.equal(g.status, 0, g.stdout + g.stderr);
});
test('red names the second card of "H1 and H2 done" when only H1 is ticked', () => {
  const d = repo('## [x] H1. first\n## [ ] H2. second\n', 'Public: H1 and H2 done');
  const r = run(d);
  assert.equal(r.status, 1); assert.match(r.stdout, /H2 is still \[ \]/); assert.doesNotMatch(r.stdout, /H1 is still/);
});
test('a card a later commit reopened is left alone', () => {
  const d = repo('## [x] H1. first\n', 'loop: H1 done', '## [ ] H1. first\n');
  assert.equal(run(d).status, 0);
});
test('an ordinary subject that says done-when stays green', () => {
  assert.equal(run(repo('## [ ] H1. first\n', 'H1: done-when 2 says so')).status, 0);
});
