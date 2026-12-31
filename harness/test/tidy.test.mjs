// H49 (Kimmo, 2026-12-12; was TIDY-1, Q72): tidy lists each stale or unfinished thing once, in its kind,
// and nothing else; it writes nothing; without network it says which checks it skipped.
// A scratch repo with a bare remote and a fake gh, holding one of each kind.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { tidy } from '../bin/tidy.mjs';

const OLD = '2026-01-05T10:00:00Z';
function fixture() {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'tidy-')));
  const d = path.join(base, 'repo'); const remote = path.join(base, 'github.com', 'acme', 'shop.git');
  mkdirSync(d, { recursive: true }); mkdirSync(remote, { recursive: true });
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1' };
  const g = (a, extra = {}) => { const r = spawnSync('git', ['-C', d, ...a], { encoding: 'utf8', env: { ...env, ...extra } }); if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
  const w = (f, t) => { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), t); };
  const old = { GIT_AUTHOR_DATE: OLD, GIT_COMMITTER_DATE: OLD };
  spawnSync('git', ['init', '-q', '--bare', remote]);
  g(['init', '-q', '-b', 'develop']); g(['config', 'user.email', 't@example.com']); g(['config', 'user.name', 't']);
  g(['remote', 'add', 'origin', remote]);
  // old: a card and a question nobody touched since January; a card whose work is merged
  w('backlog.md', '# Backlog\n\n# Build\n\n## [ ] H3. Merged but not ticked\n- **who**: a session\n\n## [ ] H4. Old card\n- **who**: a session\n');
  w('loop/QUESTIONS.md', '# Questions\n\n## Open\n\n- **Q1 (2026-01-05): an old question.** Still open.\n');
  w('loop/sprints/00/plan.md', '# Sprint 0 plan\n\nconfirmedBy: Kimmo\n');
  g(['add', '-A']); g(['commit', '-qm', 'start'], old);
  g(['commit', '-q', '--allow-empty', '-m', 'loop: H3 done']);
  // fresh: a new card and question; two sprints (01 closed and accepted, 02 confirmed with no branch)
  w('backlog.md', '# Backlog\n\n# Build\n\n## [ ] H3. Merged but not ticked\n- **who**: a session\n\n## [ ] H4. Old card\n- **who**: a session\n\n## [ ] H5. New card\n- **who**: a session\n');
  w('loop/QUESTIONS.md', '# Questions\n\n## Open\n\n- **Q2 (today): a new question.** Open.\n\n- **Q1 (2026-01-05): an old question.** Still open.\n\n## Answered\n');
  w('loop/sprints/01/plan.md', '# Sprint 1 plan\n\n> Sprint branch `sprint/01`.\n\nconfirmedBy: Kimmo\n');
  w('loop/sprints/01/review.md', '# Sprint 1 review\n\n> **Accepted?** Kimmo accepted every item.\n');
  w('loop/sprints/02/plan.md', '# Sprint 2 plan\n\n> Sprint branch `sprint/02`.\n\nconfirmedBy: Kimmo\n');
  w('docs/a.md', 'See [the guide](guide.md) and [here](https://example.com) and [a template](NN-slug.md).\n');
  w('template/harness/bin/x.mjs', '// v2\n'); w('harness/bin/x.mjs', '// v1\n');
  g(['add', '-A']); g(['commit', '-qm', 'fresh']);
  g(['push', '-q', 'origin', 'develop']);
  // branches: fix/old merged (local only); work/H1 merged (remote only); work/H2 parked (local and remote);
  // sprint/01 closed with a commit develop doesn't have; sprint/02 confirmed but never made
  g(['branch', 'fix/old']);
  g(['push', '-q', 'origin', 'develop:work/H1']);
  g(['checkout', '-q', '-b', 'work/H2']); g(['commit', '-q', '--allow-empty', '-m', 'loop: H2 parked']); g(['push', '-q', 'origin', 'work/H2']);
  g(['checkout', '-q', '-b', 'sprint/01', 'develop']); g(['commit', '-q', '--allow-empty', '-m', 'sprint work']); g(['push', '-q', 'origin', 'sprint/01']);
  g(['checkout', '-q', 'develop']); g(['branch', '-q', '-D', 'sprint/01']);
  // a copy whose folder is gone, and a stash
  const wt = path.join(base, 'copy'); g(['worktree', 'add', '-q', wt, 'fix/old']); rmSync(wt, { recursive: true, force: true });
  w('scratch.txt', 'x'); g(['add', 'scratch.txt']); g(['stash', 'push', '-q', '-m', 'half a thought']);
  // gh: one open pull request aimed at the closed sprint, one aimed at develop
  const bin = path.join(base, 'bin'); mkdirSync(bin);
  writeFileSync(path.join(bin, 'gh'), `#!/bin/sh\nif [ "$1 $2" = "pr list" ]; then echo '[{"number":10,"title":"Mac fix","baseRefName":"sprint/01","headRefName":"fix/mac"},{"number":11,"title":"Fine","baseRefName":"develop","headRefName":"work/H5"}]'; exit 0; fi\nexit 1\n`);
  chmodSync(path.join(bin, 'gh'), 0o755);
  return { d, g, env: { ...env, PATH: `${bin}${path.delimiter}${process.env.PATH}` } };
}
const refs = (list) => list.map((x) => x.ref).sort();

test('one of each kind is listed exactly once, in its kind, and nothing else', () => {
  const f = fixture();
  const before = f.g(['status', '--porcelain']) + f.g(['branch', '-a']) + f.g(['stash', 'list']);
  const r = tidy(f.d, { env: f.env, now: Date.parse('2026-12-12T12:00:00Z') });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.base, 'develop');
  assert.deepEqual(refs(r.leftovers), ['branch fix/old', 'branch work/H2', 'remote work/H1', 'remote work/H2', 'stash stash@{0}', `worktree ${path.join(path.dirname(f.d), 'copy')}`].sort());
  assert.deepEqual(refs(r.waiting), ['branch sprint/01', 'card H3', 'card H4', 'doc docs/a.md', 'file harness/bin/x.mjs', 'folder loop/sprints/00', 'plan loop/sprints/02', 'pr #10', 'question Q1'].sort());
  assert.deepEqual(r.skipped, []);
  // worst first inside each kind
  assert.deepEqual(r.waiting.map((x) => x.rank), [...r.waiting.map((x) => x.rank)].sort((a, b) => a - b));
  // owner words: each line says what it is and how to settle it
  for (const x of [...r.leftovers, ...r.waiting]) { assert.ok(x.what && x.settle, JSON.stringify(x)); }
  assert.match(r.waiting.find((x) => x.ref === 'branch sprint/01').what, /Sprint 01 is closed, but develop doesn't have its 1 commit/);
  // it writes nothing
  assert.equal(f.g(['status', '--porcelain']) + f.g(['branch', '-a']) + f.g(['stash', 'list']), before);
});

test('offline, it says which checks it skipped instead of passing them', () => {
  const f = fixture();
  const r = tidy(f.d, { env: f.env, offline: true, now: Date.parse('2026-12-12T12:00:00Z') });
  assert.ok(r.skipped.some((s) => /remote branches and pull requests: --offline/.test(s)), r.skipped.join(' | '));
  assert.ok(!refs(r.leftovers).some((x) => x.startsWith('remote ')));
  assert.ok(!refs(r.waiting).includes('pr #10'));
});

test('a new open sprint branch equal to the base is not a leftover', () => {
  const f = fixture();
  f.g(['branch', 'sprint/02']);
  const r = tidy(f.d, { env: f.env, offline: true, now: Date.parse('2026-12-12T12:00:00Z') });
  assert.ok(!refs(r.leftovers).includes('branch sprint/02'));
  assert.ok(!refs(r.waiting).includes('plan loop/sprints/02'));   // it has its branch now
});

// 2026-12-16: run from a folder whose path has a space, tidy printed nothing and exited 0. Its "run as a command"
// check compared argv with new URL(import.meta.url).pathname, which is URL-encoded ("DEV%20HD"), so no branch
// ran, and Merge and close stopped at "Tidy did not finish" with no reason.
test('run as a command from a path with a space, tidy still prints its report', () => {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'tidy space-')));
  const d = path.join(base, 'my repo');
  mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
  for (const f of ['tidy.mjs', 'backlog.mjs']) writeFileSync(path.join(d, 'harness/bin', f), readFileSync(new URL(`../bin/${f}`, import.meta.url), 'utf8'));
  const g = (...a) => spawnSync('git', ['-C', d, ...a], { encoding: 'utf8' });
  g('init', '-q', '-b', 'develop'); g('config', 'user.email', 't@example.com'); g('config', 'user.name', 't');
  writeFileSync(path.join(d, 'backlog.md'), '# Backlog\n'); g('add', '-A'); g('commit', '-qm', 'start');
  const r = spawnSync(process.execPath, [path.join(d, 'harness/bin/tidy.mjs'), '--json', '--offline'], { cwd: d, encoding: 'utf8' });
  const out = JSON.parse((r.stdout || '').trim().split('\n').filter((l) => l.startsWith('{')).pop() || 'null');
  assert.equal(out?.ok, true, `stdout: ${r.stdout} stderr: ${r.stderr}`);
  rmSync(base, { recursive: true, force: true });
});
