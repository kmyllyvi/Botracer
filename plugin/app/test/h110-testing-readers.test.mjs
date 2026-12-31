// H110, what h110-testing-state.test.mjs leaves open: which criteria count as a live try; a card in Testing holds nobody
// up and is no forgotten tick; Done pressed before the merge was pulled.
// Real harness scripts on a practice repo; no model, no network.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const base = mkdtempSync(path.join(tmpdir(), 'botracer-h110-readers-'));
after(() => rmSync(base, { recursive: true, force: true }));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
process.env.PATH = `${fakeGh(path.join(base, 'gh')).bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');
const OV = await import('../overview.mjs');
const { leftToTry, liveTryOf } = await import('../../../template/harness/bin/backlog.mjs');

const OK = '- **who**: a session\n- **confirmed**: Robin Keller, 2026-10-01';
const OPEN = `# Backlog

# Harden

## [ ] H1. Log slow requests
- **done when**: a unit test covers it; a real run shows them
- **blocks**: H4
${OK}

## [ ] H2. Rotate the slow log
- **blocked by**: H1
${OK}

## [ ] H3. Alert on slow requests
- **after**: H1
${OK}

## [ ] H4. Keep a week of logs
${OK}
`;
const TESTING = OPEN.replace('Log slow requests\n', 'Log slow requests\n- **state**: testing\n');

let n = 0;
function gym(text) {
  const g = practiceRepo(path.join(base, 'work'), `gym${++n}`);
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  for (const f of ['sprint.mjs', 'tidy.mjs', 'page.mjs']) copyFileSync(path.join(ROOT, 'template/harness/bin', f), path.join(g.d, 'harness/bin', f));
  const file = path.join(g.d, 'backlog.md');
  const commit = (t, m) => { writeFileSync(file, t); sh('add', '-A'); sh('commit', '-qm', m); };
  commit(text, 'H110 fixture'); sh('push', '-q', 'origin', 'main');
  return { ...g, sh, file, commit, text: () => readFileSync(file, 'utf8') };
}
// The remote's main has H1 merged and in Testing; the folder has not pulled it.
function behind() {
  const g = gym(OPEN);
  g.commit(TESTING, 'loop: H1 done'); g.sh('push', '-q', 'origin', 'main'); g.sh('reset', '-q', '--hard', 'HEAD~1');
  return g;
}

test('a live try is read from the done when and the acceptance criteria alone, one criterion at a time', () => {
  assert.equal(liveTryOf(['- **done when**: a test is green; a test install shows it. The docs say so.']), 'a test install shows it.');
  assert.equal(liveTryOf(['- **acceptance criteria**:', '  1. a test; with a part', '  2. A real run in the', '     app; it shows seats', '- **who**: a session']), 'A real run in the app; it shows seats');
  assert.equal(liveTryOf(['- **why**: seen in a test install', '- **test plan**: a real run', '- **done when**: a unit test']), '');
  assert.equal(leftToTry(['- **state**: testing', '- **done when**: it holds; it is fast']), 'it holds; it is fast', 'set by hand: every criterion');
});

test('a card in Testing holds nobody up', () => {
  const picks = (t) => { const r = spawnSync(process.execPath, ['harness/bin/loop.mjs'], { cwd: gym(t).d, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return [...r.stdout.matchAll(/^pick (\S+):/gm)].map((m) => m[1]); };
  assert.deepEqual(picks(OPEN), ['H1'], 'open, H1 holds H2, H3 and H4');
  assert.deepEqual(picks(TESTING), ['H2', 'H3', 'H4']);
});

test('the sprint check, the tidy list and the Overview know a card in Testing', async () => {
  const g = gym(TESTING);
  g.sh('commit', '-q', '--allow-empty', '-m', 'loop: H1 done');
  mkdirSync(path.join(g.d, 'loop/sprints/01'), { recursive: true });
  writeFileSync(path.join(g.d, 'loop/sprints/01/plan.md'), '# Sprint 1\n\n## Items\n\n| ID | Item |\n|---|---|\n| H1 | slow |\n');
  const r = spawnSync(process.execPath, ['harness/bin/sprint.mjs', '--check'], { cwd: g.d, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /green H1: merged, in testing/);
  const { tidy } = await import(pathToFileURL(path.join(g.d, 'harness/bin/tidy.mjs')).href);
  const what = (now) => tidy(g.d, { offline: true, weeks: 3, now }).waiting.filter((w) => w.what.startsWith('H1 '));
  assert.deepEqual(what(Date.now()), [], 'no "its card is not ticked"');
  assert.match(JSON.stringify(what(Date.now() + 70 * 864e5)), /in Testing/, 'left for weeks, it says what to do');
  assert.equal(OV.backlogItems(g.d).find((i) => i.id === 'H1').testing, true);
  assert.equal(OV.overview(g.d).backlog.ready, 3, 'H1 is not ready to build');
});

test('Done before the merge was pulled moves the folder up to it first', async () => {
  const g = behind();
  const b = await W.board({ path: g.d });
  assert.deepEqual(b.columns.testing.map((c) => c.id), ['H1']);
  const r = await W.setStatus({ path: g.d, id: 'H1', status: 'done', by: 'Robin Keller' });
  assert.equal(r.ok, true, r.error);
  assert.equal(g.sh('rev-parse', 'HEAD~1').stdout, g.sh('rev-parse', 'origin/main').stdout, 'one commit on top of the merge');
  assert.match(g.text(), /## \[x\] H1\./); assert.doesNotMatch(g.text(), /\*\*state\*\*/);
});

test('Done that can\'t bring the merge in says what to do and changes nothing', async () => {
  const refused = async (g, re) => {
    const head = g.sh('rev-parse', 'HEAD').stdout, text = g.text();
    const r = await W.setStatus({ path: g.d, id: 'H1', status: 'done', by: 'Robin Keller' });
    assert.equal(r.ok, false); assert.match(r.error, re); assert.ok(!r.error.includes('\n'));
    assert.equal(g.sh('rev-parse', 'HEAD').stdout, head); assert.equal(g.text(), text);
  };
  const own = behind(); own.sh('commit', '-q', '--allow-empty', '-m', 'own work');
  await refused(own, /Pull main, then press Done/);
  const other = behind(); other.sh('checkout', '-q', '-b', 'topic');
  await refused(other, /on topic\. Switch to main/);
});
