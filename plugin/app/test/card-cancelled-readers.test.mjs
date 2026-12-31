// H91 review findings: a cancelled card (`[ ]` with a `- **cancelled**: …` line) is out of open work in every
// reader, not only on the board and in the loop's picks:
//   1. the loop's order (harness/bin/loop.mjs plan(), both copies): a card named only by a cancelled card's
//      *after* or *needs* line is not ranked first, as the board doesn't (work.mjs, H24/H34).
//   2. the sprint figures (sprint.mjs), the stale-card warning (tidy.mjs) and the Overview counts
//      (plugin/app/overview.mjs) don't count it as open.
// Real scripts on the practice repo; no model, no network.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const base = mkdtempSync(path.join(tmpdir(), 'botracer-card-cancelled-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { practiceRepo } = await import('./practice.mjs');
const OV = await import('../overview.mjs');

const OK = '- **who**: a session\n- **confirmed**: Robin Keller, 2026-10-01';
// H1 is cancelled and names H4 in its *after* line; nothing open names H4. I1 is a goal H1 and H2 cite.
const BACKLOG = `# Backlog

# Harden

## [ ] H1. Log slow requests (I1)
- **after**: H4
- **cancelled**: Kimmo, 2026-12-20 ("not needed after all")
${OK}

## [ ] H2. Rotate the slow log
${OK}

## [x] H3. Alert on slow requests (I1)
${OK}

## [ ] H4. Keep a week of logs
${OK}
`;
const INTENT = '# Intent\n\n## I1. Slow requests are seen\n- **outcome**: slow requests are seen\n- **confirmed**: Robin Keller, 2026-10-01\n';

let n = 0;
function gym(copy) {
  const g = practiceRepo(path.join(base, 'work'), `gym${++n}`);
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  for (const f of ['loop.mjs', 'backlog.mjs', 'sprint.mjs', 'tidy.mjs', 'page.mjs']) copyFileSync(path.join(ROOT, copy, 'bin', f), path.join(g.d, 'harness/bin', f));
  writeFileSync(path.join(g.d, 'backlog.md'), BACKLOG);
  writeFileSync(path.join(g.d, 'intent.md'), INTENT);
  sh('add', '-A'); sh('commit', '-qm', 'H91 readers fixture'); sh('push', '-q', 'origin', 'main');
  return { ...g, sh };
}

for (const copy of ['harness', 'template/harness']) {
  test(`${copy}: the loop's order leaves out what a cancelled card names, as the board does`, () => {
    const g = gym(copy);
    const r = spawnSync(process.execPath, ['harness/bin/loop.mjs'], { cwd: g.d, encoding: 'utf8' });
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
    const picks = [...r.stdout.matchAll(/^pick (\S+):/gm)].map((m) => m[1]);
    assert.deepEqual(picks, ['H2', 'H4'], `file order; H4 is not ranked first for cancelled H1's after line:\n${r.stdout}`);
    assert.match(r.stdout, /^skip H1: .*cancelled/m);
  });

  test(`${copy}: the sprint figures and the stale-card warning leave a cancelled card out`, async () => {
    const g = gym(copy);
    mkdirSync(path.join(g.d, 'harness/dashboard'), { recursive: true });
    const r = spawnSync(process.execPath, ['harness/bin/sprint.mjs', '--backlog', 'backlog.md'], { cwd: g.d, encoding: 'utf8' });
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
    const data = JSON.parse(readFileSync(path.join(g.d, 'harness/dashboard/sprint.json'), 'utf8'));
    assert.equal(data.backlog.open, 2, 'H2 and H4 are open; cancelled H1 is not');
    assert.equal(data.backlog.done, 1);
    assert.equal(data.backlog.cancelled, 1);
    const i1 = data.goals.list.find((x) => x.id === 'I1');
    assert.ok(i1, `I1 is read: ${JSON.stringify(data.goals)}`);
    assert.equal(i1.state, 'done', 'I1 is done: its only other card is done, and cancelled H1 does not hold it open');

    const { tidy } = await import(pathToFileURL(path.join(g.d, 'harness/bin/tidy.mjs')).href);
    const t = tidy(g.d, { offline: true, weeks: 3, now: Date.now() + 10 * 7 * 864e5 });
    const stale = (t.waiting || []).map((w) => w.what).filter((w) => /hasn't changed in/.test(w));
    assert.ok(stale.some((w) => w.startsWith('H2 ')), `the check sees stale open cards: ${JSON.stringify(t)}`);
    assert.ok(!stale.some((w) => w.startsWith('H1 ')), `cancelled H1 is not flagged: ${stale.join(' | ')}`);
  });
}

test('the Overview counts leave a cancelled card out', () => {
  const g = gym('template/harness');
  const items = OV.backlogItems(g.d);
  assert.equal(items.find((i) => i.id === 'H1').cancelled, true);
  assert.equal(items.find((i) => i.id === 'H2').cancelled, false);
  const o = OV.overview(g.d);
  assert.equal(o.backlog.total, 3, `H2, H3, H4; not cancelled H1: ${JSON.stringify(o.backlog)}`);
  assert.equal(o.backlog.done, 1);
  assert.equal(o.backlog.ready + o.backlog.progress + o.backlog.waiting, 2);
});
