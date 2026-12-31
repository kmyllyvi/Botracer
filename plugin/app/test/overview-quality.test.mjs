// H106: the Overview says how good the work is, from records only. The fixture: 6 bug cards = 3 open + 2 done
// + 1 cancelled, one feature, two review-finding cards (one open).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { overview } from '../overview.mjs';

const now = Date.parse('2026-12-25T12:00:00Z');
const CARDS = [
  ['B1', '(BUG) One', 'bug, found 2026-12-10'], ['B2', '`needs-human` BUG: two *(Kimmo, 2026-12-02)*', 'feature'], ['B3', 'Three', 'fix.'],
  ['B4', '(BUG) Four', 'bug'], ['B5', 'Five', 'bug.'], ['B6', '(BUG) Six', 'bug'],
  ['F1', 'A feature about a debugger', 'feature. It fixes a gap'], ['R1', 'Review findings on H1', ''], ['R2', 'Review findings on H2', ''],
];
const text = (done, only = CARDS.map((c) => c[0])) => `# Backlog\n\n${CARDS.filter((c) => only.includes(c[0])).map(([id, t, k]) => `## [${done.includes(id) ? 'x' : ' '}] ${id}. ${t}\n${k ? `- **kind**: ${k}\n` : ''}${id === 'B6' ? '- **cancelled**: Kimmo, 2026-12-03\n' : ''}- **why**: x\n`).join('\n')}`;

test('H106: bugs, review findings and first-time passes, against the window before', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-quality-'));
  try {
    const g = (date, ...a) => { const r = spawnSync('git', ['-C', d, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } }); assert.equal(r.status, 0, r.stderr); };
    const save = (date, t) => { writeFileSync(path.join(d, 'backlog.md'), t); g(date, 'add', 'backlog.md'); g(date, 'commit', '-qm', 'x'); };
    g('2026-12-01T10:00:00Z', 'init', '-q');
    save('2026-12-01T10:00:00Z', text(['B4', 'R2'], ['B2', 'B4', 'B5', 'B6', 'F1', 'R1', 'R2']));   // B1 and B3 come later; B5 is still open
    save('2026-12-22T10:00:00Z', text(['B4', 'B5', 'R2']));
    let { quality: q, headline: h } = overview(d, { window: 'week', now });
    assert.deepEqual(q.bugs.list.map((b) => b.id), ['B2', 'B1', 'B3']);   // oldest first, the undated one last
    assert.equal(q.bugs.list[0].title, 'Two');
    assert.equal(h.bugs.found, 2);    // B1, B3
    assert.equal(h.bugs.fixed, 1);    // B5
    assert.deepEqual([q.oldest.id, q.oldest.since], ['B2', '2026-12-02']);
    assert.deepEqual(q.review.list.map((r) => r.id), ['R1']);
    assert.equal(q.firstTime, null, 'no check records: not measured, never 0');

    // criterion 2: closing one in the window
    save('2026-12-24T10:00:00Z', text(['B1', 'B4', 'B5', 'R2']));
    ({ quality: q, headline: h } = overview(d, { window: 'week', now }));
    assert.equal(q.bugs.list.length, 2); assert.equal(h.bugs.fixed, 2);

    // this week 1 of 2 trees passed first time (t1 red, then green); the week before 1 of 1
    mkdirSync(path.join(d, 'harness/dashboard'), { recursive: true });
    writeFileSync(path.join(d, 'harness/dashboard/checks.jsonl'), [['2026-12-14', 't0', 'green'], ['2026-12-20', 't1', 'red'], ['2026-12-21', 't1', 'green'], ['2026-12-22', 't2', 'green']]
      .map(([day, tree, result]) => JSON.stringify({ time: `${day}T10:00:00Z`, tree, result, branch: 'work/X', gates: [{ id: 'tests', result }] })).join('\n'));
    const o = overview(d, { window: 'week', now }); q = o.quality;
    assert.deepEqual([o.figures.checkRuns.greenFirst, o.figures.checkRuns.trees], [q.firstTime.green, q.firstTime.trees], 'the sentence and the box read one number');
    assert.deepEqual([q.firstTime.green, q.firstTime.trees], [1, 2]);
    assert.deepEqual([q.firstTime.before.green, q.firstTime.before.trees], [1, 1]);
    assert.deepEqual(q.firstTime.list, [{ on: '2026-12-20', branch: 'work/X', failed: ['tests'] }]);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('H106: no backlog is "not measured", not zero bugs', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-quality-'));
  try { const q = overview(d, { now }).quality; assert.equal(q.bugs, null); assert.equal(q.review, null); assert.equal(q.oldest, null); } finally { rmSync(d, { recursive: true, force: true }); }
});
