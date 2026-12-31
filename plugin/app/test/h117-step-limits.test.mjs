// H117 (Kimmo, 2026-12-28), the app's side: the conflict step (work.mjs, resolveByAgent) keeps to the limit per step
// in harness/autonomy.json, never to the whole ticket's, and a building step that was cut off is named in the
// result a Build shows on its card. Real git, the shipped loop and stand-in agents with limits of a few seconds.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const base = mkdtempSync(path.join(tmpdir(), 'h117-app-'));
after(() => rmSync(base, { recursive: true, force: true }));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');

// A copy with src/a.txt in conflict, and an agent that settles it after `secs` seconds.
function conflicted(name, secs) {
  const tree = path.join(base, name); mkdirSync(path.join(tree, 'src'), { recursive: true });
  const g = (...a) => spawnSync('git', ['-C', tree, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8' });
  const put = (t) => writeFileSync(path.join(tree, 'src/a.txt'), `${t}\n`);
  g('init', '-q', '-b', 'main'); put('start'); g('add', '-A'); g('commit', '-qm', 'start');
  g('checkout', '-q', '-b', 'work/B1'); put('branch'); g('commit', '-qam', 'branch');
  g('checkout', '-q', 'main'); put('base'); g('commit', '-qam', 'base');
  g('checkout', '-q', 'work/B1'); g('merge', '-q', 'main');
  assert.match(readFileSync(path.join(tree, 'src/a.txt'), 'utf8'), /^<<<<<<< /m, 'the copy starts in conflict');
  const agent = path.join(base, `${name}-agent.mjs`);
  writeFileSync(agent, `import { writeFileSync } from 'node:fs';\nawait new Promise((r) => setTimeout(r, ${secs * 1000}));\nwriteFileSync('src/a.txt', 'branch\\nbase\\n');\n`);
  return { r: { id: 'B1', tree, base: 'main', branch: 'work/B1' }, agent: [process.execPath, agent] };
}
const resolve = async (name, secs, caps) => { const c = conflicted(name, secs); return W.resolveByAgent(c.r, ['src/a.txt'], { agent: c.agent, caps }); };

test('5: the conflict step stops at the limit per step, not at the ticket\'s or building\'s', async () => {
  const x = await resolve('per-step', 12, { minutesPerItem: 2, minutesPerStep: { implement: 1, default: 0.05 } });
  assert.equal(x.ok, false, 'stopped after 3 s, before the agent settled it at 12 s');
  assert.match(x.why, /src\/a\.txt/);
});

test('5: it has the whole limit per step, even where the ticket\'s number is lower', async () => {
  const x = await resolve('whole-step', 5, { minutesPerItem: 0.05, minutesPerStep: { implement: 0.05, default: 0.5 } });
  assert.equal(x.ok, true, x.why);
});

test('6: with only the old minutesPerItem, that is its limit, as before', async () => {
  assert.equal((await resolve('old-key', 12, { minutesPerItem: 0.05 })).ok, false);
});

test('4: a Build whose building step was cut off says so in the result on the card', async () => {
  gh.reset(); gh.comments([]);
  gh.view({ number: 7, url: 'https://github.com/acme/shop/pull/7', state: 'OPEN', isDraft: false, headRefOid: 'a'.repeat(40), headRefName: 'work/B1', baseRefName: 'main', labels: [], statusCheckRollup: [] });
  const g = practiceRepo(path.join(base, 'work'), 'cut-off');
  const agent = path.join(g.scratch, 'agent.mjs');
  writeFileSync(agent, `import { writeFileSync } from 'node:fs';
const step = process.env.LOOP_STEP;
if (step === 'test') writeFileSync('src/seats.test.mjs', "import assert from 'node:assert/strict';\\nimport { test } from 'node:test';\\nimport { freeSeats } from './seats.mjs';\\n\\ntest('free seats', () => { assert.equal(freeSeats(12, 5), 7); });\\n");
if (step === 'implement') { writeFileSync('src/seats.mjs', 'export const freeSeats = (a, b) => a - b;\\n'); await new Promise((r) => setTimeout(r, 25000)); }
console.log(step === 'review' ? 'findings: none' : 'finished');
`);
  const f = path.join(g.d, 'harness/autonomy.json'); const auto = JSON.parse(readFileSync(f, 'utf8'));
  writeFileSync(f, `${JSON.stringify({ ...auto, agent: [process.execPath, agent], caps: { ...auto.caps, minutesPerItem: 2, minutesPerStep: { implement: 0.1, default: 1 } } }, null, 2)}\n`);
  for (const a of [['commit', '-qam', 'limits of a few seconds'], ['push', '-q', 'origin', 'main']]) assert.equal(spawnSync('git', ['-C', g.d, ...a]).status, 0);
  const s = await W.start({ path: g.d, id: 'B1' }); assert.equal(s.ok, true, s.error);
  let b; for (let t = 0; t < 450; t++) { b = W.get({ path: g.d, id: 'B1' }); if (b.status === 'ended') break; await new Promise((r) => setTimeout(r, 200)); }
  assert.equal(b.status, 'ended'); assert.equal(b.state, 'green', b.reason);
  assert.match(b.reason, /building was cut off at 0\.1 min/i);
});
