// A card done on the remote base while the folder's copy of the branch is behind: the board takes "done" from the
// base, and must take the card's words (its done line, so the Done pile's date) from there too, not the folder's
// stale open copy (Kimmo, 2026-12-30: H99 was built and sat near the end of Done, not on top).
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'botracer-done-stale-')));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');
after(() => rmSync(base, { recursive: true, force: true }));

const gitIn = (d) => (...a) => {
  const r = spawnSync('git', ['-C', d, ...a], { encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};

test('a card done only on the remote base keeps its done line on the board', async () => {
  gh.reset(); gh.comments([]); gh.prs([]);
  const p = practiceRepo(path.join(base, 'work'), 'stale');
  const team = path.join(base, 'work', 'stale-team');
  gitIn(base)('clone', '-q', '-b', 'main', p.remote, team);
  const t = gitIn(team); t('config', 'user.email', 'team@example.com'); t('config', 'user.name', 'team');
  const f = path.join(team, 'backlog.md');
  const text = readFileSync(f, 'utf8');
  assert.match(text, /## \[ \] B1\./, 'the premise: B1 is open');
  writeFileSync(f, text.replace(/## \[ \] (B1\..*\n)/, '## [x] $1- **done**: 2026-12-30, by the loop (abc1234)\n'));
  t('add', 'backlog.md'); t('commit', '-qm', 'loop: B1 done'); t('push', '-q', 'origin', 'main');
  gitIn(p.d)('fetch', '-q', 'origin');
  assert.match(readFileSync(path.join(p.d, 'backlog.md'), 'utf8'), /## \[ \] B1\./, 'the premise: the folder is behind');
  const b = await W.board({ path: p.d });
  assert.equal(b.ok, true, b.error);
  const c = b.columns.done.find((x) => x.id === 'B1');
  assert.ok(c, 'B1 is in Done');
  const done = (c.fields || []).find(([k]) => k === 'done')?.[1] || '';
  assert.match(String(done), /2026-12-30/, 'its done line comes from the base');
});
