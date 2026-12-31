// L27 gate (warning only): a commit that names three or more cards is listed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cardsNamed } from '../bin/commitsize.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

test('cards named are distinct; lower-case ids are ignored', () => {
  assert.deepEqual(cardsNamed('loop: H2, H3 and H4 done'), ['H2', 'H3', 'H4']);
  assert.deepEqual(cardsNamed('H5: fix, see H5 again'), ['H5']);
  assert.deepEqual(cardsNamed('S8-2 with E11 and h9'), ['S8-2', 'E11']);
  assert.deepEqual(cardsNamed('fix: a thing'), []);
});

function repo(subject) {
  const d = mkdtempSync(path.join(tmpdir(), 'commitsize-'));
  const sh = (...a) => { const r = spawnSync('git', a, { cwd: d, env: ENV, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  sh('init', '-q', '-b', 'develop'); sh('config', 'user.email', 't@t'); sh('config', 'user.name', 't');
  mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
  cpSync(path.join(ROOT, 'harness/bin/commitsize.mjs'), path.join(d, 'harness/bin/commitsize.mjs'));
  writeFileSync(path.join(d, 'a'), '1'); sh('add', '.'); sh('commit', '-qm', 'base'); sh('checkout', '-qb', 'work/x');
  sh('commit', '-q', '--allow-empty', '-m', subject);
  return d;
}
const run = (d) => spawnSync(process.execPath, ['harness/bin/commitsize.mjs'], { cwd: d, env: ENV, encoding: 'utf8' });

test('warns on a three-card commit, stays quiet on a one-card commit, never fails', () => {
  const wide = run(repo('loop: H1, H2 and H3 done'));
  assert.equal(wide.status, 0);
  assert.match(wide.stdout, /WARN  commitsize: .*H1, H2, H3/);
  const one = run(repo('loop: H1 done'));
  assert.equal(one.status, 0);
  assert.doesNotMatch(one.stdout, /WARN/);
});
