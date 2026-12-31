// The Overview's pace counts what "Items done" counts: cards (## [x] H1.), not only bullets. Seen 2026-12-25 on
// Botracer: "7 backlog items were ticked done" this week beside "Recent pace: none in 2 weeks".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { overview } from '../overview.mjs';

test('two cards ticked in the last 2 weeks are a pace of 1 a week, with a date for the rest', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-pace-'));
  try {
    const now = Date.parse('2026-12-25T12:00:00Z');
    const g = (date, ...a) => { const r = spawnSync('git', ['-C', d, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } }); assert.equal(r.status, 0, r.stderr); };
    const save = (date, ...done) => { writeFileSync(path.join(d, 'backlog.md'), `# Backlog\n\n${['H1', 'H2', 'H3'].map((id) => `## [${done.includes(id) ? 'x' : ' '}] ${id}. Card\n- **why**: x\n`).join('\n')}`); g(date, 'add', 'backlog.md'); g(date, 'commit', '-qm', 'x'); };
    g('2026-12-01T10:00:00Z', 'init', '-q');
    save('2026-12-01T10:00:00Z'); save('2026-12-20T10:00:00Z', 'H1'); save('2026-12-23T10:00:00Z', 'H1', 'H2');
    const o = overview(d, { window: 'week', now });
    assert.equal(o.figures.itemsDone, 2);
    assert.equal(o.backlog.pace, 1);                 // 2 cards / 2 weeks
    assert.equal(o.backlog.doneBy, '2027-01-01');    // 1 card left at 1 a week: 7 days on
  } finally { rmSync(d, { recursive: true, force: true }); }
});
