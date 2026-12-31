// H50 (Kimmo, 2026-12-12; was TIDY-2, Q72): tidy clears what git can bring back, and asks about the rest.
// From H49's report, leftovers are cleared and logged in the open sprint's log: merged work/*, fix/* and loop
// branches (local and remote), worktrees, stashes (each kept in a dated note before it is dropped). A branch
// with commits the base doesn't have is never deleted, even if it looks parked: it is listed to decide.
// Everything else goes to the *left to decide* list. A *keep* is stored with a review date in a committed
// file and not listed again before that date. main, develop and an open sprint branch are never deleted.
// The contract these tests pin (from harness/bin/tidy.mjs):
//   clear(root, { env, now, offline }) → { ok, cleared: [{ ref, what }], decide: [{ ref, what, settle }] }
//   keep(root, ref, { until: 'YYYY-MM-DD', why, now }) → stores the keep in harness/tidy-keep.json
// A scratch repo with a bare remote and a fake gh: the same fixture as tidy.test.mjs (H49).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as tidyMod from '../bin/tidy.mjs';

const { clear, keep } = tidyMod;
const OLD = '2026-01-05T10:00:00Z';
const NOW = Date.parse('2026-12-12T12:00:00Z');
function fixture() {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'tidy-clear-')));
  const d = path.join(base, 'repo'); const remote = path.join(base, 'github.com', 'acme', 'shop.git');
  mkdirSync(d, { recursive: true }); mkdirSync(remote, { recursive: true });
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1' };
  const run = (a, extra = {}) => { const r = spawnSync('git', a, { encoding: 'utf8', env: { ...env, ...extra } }); if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
  const g = (a, extra = {}) => run(['-C', d, ...a], extra);
  const w = (f, t) => { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), t); };
  const old = { GIT_AUTHOR_DATE: OLD, GIT_COMMITTER_DATE: OLD };
  spawnSync('git', ['init', '-q', '--bare', remote]);
  g(['init', '-q', '-b', 'develop']); g(['config', 'user.email', 't@example.com']); g(['config', 'user.name', 't']);
  g(['remote', 'add', 'origin', remote]);
  w('backlog.md', '# Backlog\n\n# Build\n\n## [ ] H3. Merged but not ticked\n- **who**: a session\n\n## [ ] H4. Old card\n- **who**: a session\n');
  w('loop/QUESTIONS.md', '# Questions\n\n## Open\n\n- **Q1 (2026-01-05): an old question.** Still open.\n');
  w('loop/sprints/00/plan.md', '# Sprint 0 plan\n\nconfirmedBy: Kimmo\n');
  g(['add', '-A']); g(['commit', '-qm', 'start'], old);
  g(['commit', '-q', '--allow-empty', '-m', 'loop: H3 done']);
  w('backlog.md', '# Backlog\n\n# Build\n\n## [ ] H3. Merged but not ticked\n- **who**: a session\n\n## [ ] H4. Old card\n- **who**: a session\n\n## [ ] H5. New card\n- **who**: a session\n');
  w('loop/QUESTIONS.md', '# Questions\n\n## Open\n\n- **Q2 (today): a new question.** Open.\n\n- **Q1 (2026-01-05): an old question.** Still open.\n\n## Answered\n');
  w('loop/sprints/01/plan.md', '# Sprint 1 plan\n\n> Sprint branch `sprint/01`.\n\nconfirmedBy: Kimmo\n');
  w('loop/sprints/01/review.md', '# Sprint 1 review\n\n> **Accepted?** Kimmo accepted every item.\n');
  w('loop/sprints/02/plan.md', '# Sprint 2 plan\n\n> Sprint branch `sprint/02`.\n\nconfirmedBy: Kimmo\n');
  w('docs/a.md', 'See [the guide](guide.md) and [here](https://example.com) and [a template](NN-slug.md).\n');
  w('template/harness/bin/x.mjs', '// v2\n'); w('harness/bin/x.mjs', '// v1\n');
  g(['add', '-A']); g(['commit', '-qm', 'fresh']);
  g(['push', '-q', 'origin', 'develop']);
  // branches: fix/old merged (local only); work/H1 merged (remote only); work/H2 parked with a commit develop
  // doesn't have (local and remote); sprint/01 closed with a commit develop doesn't have (remote only)
  g(['branch', 'fix/old']);
  g(['push', '-q', 'origin', 'develop:work/H1']);
  g(['checkout', '-q', '-b', 'work/H2']); g(['commit', '-q', '--allow-empty', '-m', 'loop: H2 parked']); g(['push', '-q', 'origin', 'work/H2']);
  g(['checkout', '-q', '-b', 'sprint/01', 'develop']); g(['commit', '-q', '--allow-empty', '-m', 'sprint work']); g(['push', '-q', 'origin', 'sprint/01']);
  g(['checkout', '-q', 'develop']); g(['branch', '-q', '-D', 'sprint/01']);
  // a copy whose folder is gone, and a stash
  const wt = path.join(base, 'copy'); g(['worktree', 'add', '-q', wt, 'fix/old']); rmSync(wt, { recursive: true, force: true });
  w('scratch.txt', 'a half-written thought\n'); g(['add', 'scratch.txt']); g(['stash', 'push', '-q', '-m', 'half a thought']);
  const bin = path.join(base, 'bin'); mkdirSync(bin);
  writeFileSync(path.join(bin, 'gh'), `#!/bin/sh\nif [ "$1 $2" = "pr list" ]; then echo '[{"number":10,"title":"Mac fix","baseRefName":"sprint/01","headRefName":"fix/mac"},{"number":11,"title":"Fine","baseRefName":"develop","headRefName":"work/H5"}]'; exit 0; fi\nexit 1\n`);
  chmodSync(path.join(bin, 'gh'), 0o755);
  const local = () => g(['branch', '--format=%(refname:short)']).split('\n').filter(Boolean).sort();
  const remoteBranches = () => run(['--git-dir', remote, 'branch', '--format=%(refname:short)']).split('\n').filter(Boolean).sort();
  return { base, d, g, local, remoteBranches, env: { ...env, PATH: `${bin}${path.delimiter}${process.env.PATH}` } };
}
const refs = (list) => (list || []).map((x) => x.ref).sort();
const newFiles = (f) => f.g(['status', '--porcelain', '-uall']).split('\n').filter(Boolean).map((l) => l.slice(3));

test('tidy exports clear and keep', () => {
  assert.equal(typeof clear, 'function', 'harness/bin/tidy.mjs exports clear(root, opts)');
  assert.equal(typeof keep, 'function', 'harness/bin/tidy.mjs exports keep(root, ref, { until, why })');
});

test('AC1: one run deletes exactly the leftover branches and nothing else; a second run finds no leftovers', () => {
  const f = fixture();
  // before (H49's fixture)
  assert.deepEqual(f.local(), ['develop', 'fix/old', 'work/H2']);
  assert.deepEqual(f.remoteBranches(), ['develop', 'sprint/01', 'work/H1', 'work/H2']);

  const r = clear(f.d, { env: f.env, now: NOW });
  assert.equal(r.ok, true, r.error);
  // after: the merged fix/old (local) and work/H1 (remote) are gone; the parked work/H2 (a commit develop
  // doesn't have) and the closed sprint/01 (the same) stay; develop stays
  assert.deepEqual(f.local(), ['develop', 'work/H2']);
  assert.deepEqual(f.remoteBranches(), ['develop', 'sprint/01', 'work/H2']);
  // the gone copy is pruned and the stash is dropped
  assert.equal(f.g(['worktree', 'list', '--porcelain']).split('\n\n').filter((b) => b.startsWith('worktree ')).length, 1);
  assert.equal(f.g(['stash', 'list']), '');
  assert.deepEqual(refs(r.cleared), ['branch fix/old', 'remote work/H1', 'stash stash@{0}', `worktree ${path.join(f.base, 'copy')}`].sort());
  for (const x of r.cleared) assert.ok(x.what, JSON.stringify(x));

  // the stash went to a dated note first: its message and its change are in it
  const notes = newFiles(f).filter((p) => p.includes('2026-12-12'));
  assert.ok(notes.length >= 1, `a dated note for the stash; new files: ${newFiles(f).join(', ')}`);
  const noteText = notes.map((p) => readFileSync(path.join(f.d, p), 'utf8')).join('\n');
  assert.match(noteText, /half a thought/);
  assert.match(noteText, /a half-written thought/);

  // logged in the open sprint's log (sprint 02: confirmed, not closed)
  const log = readFileSync(path.join(f.d, 'loop/sprints/02/log.md'), 'utf8');
  for (const name of ['fix/old', 'work/H1', 'half a thought']) assert.ok(log.includes(name), `the sprint log names ${name}:\n${log}`);

  // nothing else was changed: the committed files are as they were
  assert.equal(f.g(['diff', '--stat', 'HEAD']), '');

  // a second run clears nothing
  const r2 = clear(f.d, { env: f.env, now: NOW });
  assert.equal(r2.ok, true, r2.error);
  assert.deepEqual(refs(r2.cleared), []);
  assert.deepEqual(f.local(), ['develop', 'work/H2']);
  assert.deepEqual(f.remoteBranches(), ['develop', 'sprint/01', 'work/H2']);
});

test('AC2: a branch with commits not in develop is never deleted, even if it looks parked; it is listed instead', () => {
  const f = fixture();
  // one more that looks parked locally only, and one on a loop/ branch with unparked work
  f.g(['checkout', '-q', '-b', 'loop/H7', 'develop']); f.g(['commit', '-q', '--allow-empty', '-m', 'loop: H7 parked']);
  f.g(['checkout', '-q', '-b', 'fix/half', 'develop']); f.g(['commit', '-q', '--allow-empty', '-m', 'half a fix']);
  f.g(['checkout', '-q', 'develop']);
  const r = clear(f.d, { env: f.env, now: NOW });
  assert.equal(r.ok, true, r.error);
  for (const b of ['work/H2', 'loop/H7', 'fix/half']) assert.ok(f.local().includes(b), `${b} kept: ${f.local()}`);
  assert.ok(f.remoteBranches().includes('work/H2'));
  for (const ref of ['branch work/H2', 'remote work/H2', 'branch loop/H7']) assert.ok(refs(r.decide).includes(ref), `${ref} listed to decide: ${refs(r.decide)}`);
  for (const ref of refs(r.cleared)) assert.ok(!/H2|H7|fix\/half/.test(ref), `not cleared: ${ref}`);
  // everything H49 calls waiting is listed to decide, never changed
  for (const ref of ['branch sprint/01', 'card H3', 'card H4', 'pr #10', 'question Q1']) assert.ok(refs(r.decide).includes(ref), `${ref} listed to decide`);
  for (const x of r.decide) assert.ok(x.what && x.settle, JSON.stringify(x));
});

test('main, develop and an open sprint branch are never deleted, even when merged', () => {
  const f = fixture();
  f.g(['branch', 'main']); f.g(['branch', 'sprint/02']);
  f.g(['push', '-q', 'origin', 'main', 'sprint/02']);
  const r = clear(f.d, { env: f.env, now: NOW });
  assert.equal(r.ok, true, r.error);
  for (const b of ['develop', 'main', 'sprint/02']) {
    assert.ok(f.local().includes(b), `local ${b} kept`);
    assert.ok(f.remoteBranches().includes(b), `remote ${b} kept`);
  }
});

test('offline, remote branches are left alone', () => {
  const f = fixture();
  const r = clear(f.d, { env: f.env, now: NOW, offline: true });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(f.remoteBranches(), ['develop', 'sprint/01', 'work/H1', 'work/H2']);
  assert.ok(!refs(r.cleared).some((x) => x.startsWith('remote ')));
  assert.ok(!f.local().includes('fix/old'));   // local leftovers still go
});

test('AC3: a keep with a review date is not listed again before that date, and is listed after it', () => {
  const f = fixture();
  keep(f.d, 'remote work/H2', { until: '2027-01-15', why: 'Someone finishes it after the holidays', now: NOW });
  keep(f.d, 'question Q1', { until: '2027-01-15', now: NOW });
  // stored in a committed file (the repo's, not per-Mac), with its date
  const file = path.join(f.d, 'harness', 'tidy-keep.json');
  assert.ok(existsSync(file), 'harness/tidy-keep.json');
  const text = readFileSync(file, 'utf8');
  for (const s of ['remote work/H2', 'question Q1', '2027-01-15', 'after the holidays']) assert.ok(text.includes(s), `${s} in the keep file`);
  assert.notEqual(spawnSync('git', ['-C', f.d, 'check-ignore', '-q', 'harness/tidy-keep.json']).status, 0, 'the keep file is not ignored by git');

  const before = clear(f.d, { env: f.env, now: Date.parse('2027-01-14T12:00:00Z') });
  assert.equal(before.ok, true, before.error);
  assert.ok(!refs(before.decide).includes('remote work/H2'), 'kept: not listed before its date');
  assert.ok(!refs(before.decide).includes('question Q1'), 'kept: not listed before its date');
  assert.ok(refs(before.decide).includes('branch work/H2'), 'a keep covers only its own ref');
  assert.ok(f.remoteBranches().includes('work/H2'), 'a keep is never deleted');

  const after = clear(f.d, { env: f.env, now: Date.parse('2027-01-16T12:00:00Z') });
  assert.equal(after.ok, true, after.error);
  assert.ok(refs(after.decide).includes('remote work/H2'), 'listed again after its date');
  assert.ok(refs(after.decide).includes('question Q1'), 'listed again after its date');
});

test('a merged copy of the repo is removed only when its branch is one the harness makes; any other is listed', () => {
  // Review finding on H50: worktree removal ignored the harness-only rule (seen: t3/* copies on merged branches)
  const f = fixture();
  f.g(['branch', 'fix/done']); f.g(['branch', 't3/side']);
  const ours = path.join(f.base, 'ours'); const theirs = path.join(f.base, 'theirs');
  f.g(['worktree', 'add', '-q', ours, 'fix/done']); f.g(['worktree', 'add', '-q', theirs, 't3/side']);
  const r = clear(f.d, { env: f.env, now: NOW });
  assert.equal(r.ok, true, r.error);
  assert.ok(!existsSync(ours), 'the copy on the merged fix/done is removed');
  assert.ok(refs(r.cleared).includes(`worktree ${ours}`), refs(r.cleared).join(' | '));
  assert.ok(existsSync(theirs), 'the copy on t3/side stays');
  assert.ok(f.g(['worktree', 'list']).includes(theirs), 'and git still lists it');
  assert.ok(f.local().includes('t3/side'), 'its branch stays');
  assert.ok(!refs(r.cleared).includes(`worktree ${theirs}`));
  const listed = r.decide.find((x) => x.ref === `worktree ${theirs}`);
  assert.ok(listed, `listed to decide: ${refs(r.decide).join(' | ')}`);
  assert.match(listed.settle, /harness/);
});
