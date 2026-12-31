// H109: the figures on top of the Overview, and which way they go. The fixture's cards, by day (now = 25 Dec, noon):
//   10 Dec  B1 bug, B2 bug, F1, F2 open                      open 4, bugs 2
//   16 Dec  F1 done, F3 added                                open 4, bugs 2      (the week before)
//   20 Dec  B1 done, B3 B4 bugs and F4 added, F2 cancelled   open 5, bugs 3      (this week)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { overview } from '../overview.mjs';

const now = Date.parse('2026-12-25T12:00:00Z');
const text = (s) => `# Backlog\n\n${s.split(' ').map((c) => { const [, id, st] = /^(\w+?)([x-]?)$/.exec(c); return `## [${st === 'x' ? 'x' : ' '}] ${id}. ${id[0] === 'B' ? '(BUG) ' : ''}Card ${id}\n${st === '-' ? '- **cancelled**: Kimmo, 2026-12-20\n' : ''}- **why**: x\n`; }).join('\n')}`;
const inRepo = (fn) => {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-headline-'));
  const g = (date, ...a) => { const r = spawnSync('git', ['-C', d, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } }); assert.equal(r.status, 0, r.stderr); };
  const save = (day, s) => { writeFileSync(path.join(d, 'backlog.md'), text(s)); g(`${day}T10:00:00Z`, 'add', 'backlog.md'); g(`${day}T10:00:00Z`, 'commit', '-qm', 'x'); };
  try { g('2026-12-10T10:00:00Z', 'init', '-q', '-b', 'develop'); fn({ d, g, save }); } finally { rmSync(d, { recursive: true, force: true }); }
};

test('H109: open bugs, open items and items done, each against the window before', () => inRepo(({ d, save }) => {
  save('2026-12-10', 'B1 B2 F1 F2');
  save('2026-12-16', 'B1 B2 F1x F2 F3');
  save('2026-12-20', 'B1x B2 B3 B4 F1x F2- F3 F4');
  const o = overview(d, { window: 'week', now }), h = o.headline;
  assert.deepEqual([h.bugs.now, h.bugs.before, h.bugs.found, h.bugs.fixed], [3, 2, 2, 1]);   // 2 + 2 - 1
  assert.deepEqual([h.open.now, h.open.before], [5, 4]);
  assert.equal(h.open.now, o.backlog.total - o.backlog.done, 'the Backlog box counts the same cards');
  assert.deepEqual([h.done.now, h.done.before], [1, 1]);   // B1; F1
  // one point a day for 14 days, then now
  assert.deepEqual(h.open.series, [4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5]);
  assert.deepEqual(h.bugs.series, [2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3]);

  // not committed yet: the count is the file's, the past stays the past
  writeFileSync(path.join(d, 'backlog.md'), text('B1x B2x B3 B4 F1x F2- F3 F4'));
  const u = overview(d, { window: 'week', now }).headline;
  assert.deepEqual([u.bugs.now, u.bugs.before, u.bugs.fixed], [2, 2, 2]);
}));

test('H109: a repo younger than the window has no trend, not a made-up one', () => inRepo(({ d, save }) => {
  save('2026-12-22', 'B1 F1 F2x');
  const h = overview(d, { window: 'week', now }).headline;
  assert.deepEqual([h.bugs.now, h.bugs.before, h.bugs.found, h.bugs.fixed], [1, null, null, null]);
  assert.deepEqual([h.open.now, h.open.before], [2, null]);
  assert.deepEqual([h.done.now, h.done.before], [1, null]);
  assert.deepEqual(h.open.series.slice(0, 11), Array(11).fill(null)); assert.deepEqual(h.open.series.slice(-3), [2, 2, 2]);
}));

test('H109: work on a branch counts from the day it was merged, not the day it was written', () => inRepo(({ d, g, save }) => {
  save('2026-12-10', 'B1 F1');
  g('2026-12-12T10:00:00Z', 'checkout', '-qb', 'work'); save('2026-12-12', 'B1 B2 F1');
  g('2026-12-23T10:00:00Z', 'checkout', '-q', 'develop'); g('2026-12-23T10:00:00Z', 'merge', '-q', '--no-ff', '-m', 'm', 'work');
  const h = overview(d, { window: 'week', now }).headline;
  assert.deepEqual([h.bugs.before, h.bugs.now, h.bugs.found], [1, 2, 1]);
}));

test('H109: no backlog is not measured, never 0', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-headline-'));
  try { const h = overview(d, { now }).headline; assert.equal(h.bugs, null); assert.equal(h.open, null); assert.equal(h.done, null); } finally { rmSync(d, { recursive: true, force: true }); }
});
