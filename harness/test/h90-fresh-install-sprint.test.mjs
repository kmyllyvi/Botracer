// H90 AC1 (Kimmo, 2026-12-16; split from H86 2026-12-18): a fresh install on a scratch repo, with goals and a backlog
// and no person's input after setup, plans, builds, reviews, merges into develop and closes a sprint.
// Run for real: the shipped template/harness copied into a scratch git repo, node, the loop, the guard, and a
// deterministic fake agent (no model spend). Started from the kept harness/test/h86-level4-loop.test.mjs on parked/H86.
// Also H85's fixes as they must ship in template/: confirmers by role ("PM", "Reviewer agent", whole words).
//
// The contract this test sets for the build:
//   - Setup is what the owner gave: intent.md's goal I1, confirmed by the owner (cases.mjs CONFIRMERS). The backlog
//     cards carry no confirmed line; at level 4 the PM agent confirms them inside the loop. The loop asks the agent
//     with LOOP_STEP containing "confirm" and LOOP_ITEM the card; the agent's report ends `confirm: yes` or
//     `confirm: no`; on yes the loop writes `- **confirmed**: PM (agent), <date>` on the card.
//   - With no open sprint, `loop.mjs --run` at level 4 plans one (loop/sprints/<NN>/plan.md naming the cards,
//     confirmed by the PM agent), builds the cards into develop, and closes it (loop/sprints/<NN>/review.md),
//     all committed on develop. The agent's answers decide; the loop writes the files, so a fake agent that only
//     answers in a line is enough.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// The fake agent, by LOOP_STEP: test writes a red test for LOOP_ITEM, implement makes it pass, review finds nothing,
// a confirm step says yes; any other step (plan, close, accept, …) answers in a line and changes nothing.
// Every call is logged to H90_AGENT_LOG (outside the repo) as "<step> <item>".
const AGENT = String.raw`
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
const step = process.env.LOOP_STEP || '';
const item = process.env.LOOP_ITEM || '';
if (process.env.H90_AGENT_LOG) appendFileSync(process.env.H90_AGENT_LOG, step + ' ' + item + '\n');
const id = String(item || 'x').toLowerCase().replace(/[^a-z0-9]/g, '');
if (step === 'test') { mkdirSync('lib', { recursive: true }); writeFileSync('lib/' + id + '.test.mjs', "import assert from 'node:assert/strict'; import { test } from 'node:test'; import { v } from './" + id + ".mjs'; test('" + id + "', () => assert.equal(v, '" + id + "'));\n"); console.log('wrote the test'); }
else if (step === 'implement') { mkdirSync('lib', { recursive: true }); writeFileSync('lib/' + id + '.mjs', "export const v = '" + id + "';\n"); console.log('built it'); }
else if (step === 'review') console.log('## Findings\nNone.\n\nfindings: none');
else if (/confirm/i.test(step)) console.log('PM: ' + item + ' serves a confirmed goal.\nconfirm: yes');
else console.log('done: ' + step + '\nfindings: none\nconfirm: yes');
`;

const INTENT = `# Intent

### I1. Seats: people can see how many seats are free
- **confirmed**: Sam Rivera, 2026-12-16
`;
const BACKLOG = `# Build

## [ ] H1. Free seats count (I1)
- **who**: a session
- **acceptance criteria**:
  1. lib/h1.mjs exports v.

## [ ] H2. Booked seats count (I1)
- **who**: a session
- **acceptance criteria**:
  1. lib/h2.mjs exports v.
`;

function install({ level = 4, backlog = BACKLOG } = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'h90-loop-'));
  const side = mkdtempSync(path.join(tmpdir(), 'h90-agent-'));
  cpSync(path.join(ROOT, 'template/harness'), path.join(d, 'harness'), { recursive: true });
  writeFileSync(path.join(d, 'harness/bin/cases.mjs'), "export const CONFIRMERS = ['Sam Rivera'];\n");
  const agent = path.join(side, 'agent.mjs'); writeFileSync(agent, AGENT);
  const agentLog = path.join(side, 'calls.log'); writeFileSync(agentLog, '');
  writeFileSync(path.join(d, 'harness/autonomy.json'), JSON.stringify({
    level, agent: [process.execPath, agent], base: 'develop', merge: 'all', review: 'gate', sprintClose: 'on', fullChecks: 'develop', paused: false,
    caps: { itemsPerRun: 5, attemptsPerItem: 2, minutesPerItem: 5, failuresInARow: 2, reviewRounds: 1 },
  }, null, 2));
  writeFileSync(path.join(d, 'intent.md'), INTENT);
  writeFileSync(path.join(d, 'backlog.md'), backlog);
  writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'scratch', private: true, type: 'module', scripts: { test: 'node --test lib/' } }));
  writeFileSync(path.join(d, '.gitignore'), 'logs/\nnode_modules/\n');
  const env = { ...process.env, CI: '1', H90_AGENT_LOG: agentLog, GIT_AUTHOR_NAME: 'fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid', GIT_COMMITTER_NAME: 'fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid' };
  for (const k of Object.keys(env)) if (/^(LOOP_|OPS_LOG$|ALERT_WEBHOOK$|NODE_TEST_CONTEXT$)/.test(k)) delete env[k];
  const git = (...a) => spawnSync('git', a, { cwd: d, encoding: 'utf8', env }).stdout.trim();
  git('init', '-q', '-b', 'main'); git('config', 'commit.gpgsign', 'false'); git('config', 'core.hooksPath', '/dev/null');
  git('add', '-A'); git('commit', '-q', '-m', 'install'); git('checkout', '-q', '-b', 'develop');
  const loop = (...a) => spawnSync(process.execPath, ['harness/bin/loop.mjs', ...a], { cwd: d, encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'], timeout: 300000 });
  const show = (f) => { const r = spawnSync('git', ['show', `develop:${f}`], { cwd: d, encoding: 'utf8', env }); return r.status === 0 ? r.stdout : null; };
  const calls = () => readFileSync(agentLog, 'utf8').split('\n').filter(Boolean);
  return { d, git, loop, show, calls };
}

const cardBlock = (backlog, id) => { const i = backlog.indexOf(`${id}.`); return i < 0 ? '' : backlog.slice(i).split(/\n## /)[0]; };

test('AC1: a fresh level-4 install, no person after setup, plans, builds, reviews, merges into develop and closes a sprint', { timeout: 360000 }, () => {
  const s = install();
  const r = s.loop('--run');
  const out = `${r.stdout}${r.stderr}`;
  assert.equal(r.status, 0, out);
  assert.doesNotMatch(out, /waits? for a person|needs the owner|not confirmed/i, `nothing waits on a person:\n${out}`);

  // Built and merged into develop.
  for (const id of ['h1', 'h2']) assert.ok(s.show(`lib/${id}.mjs`), `lib/${id}.mjs is on develop:\n${out}`);
  const backlog = s.show('backlog.md') || '';
  assert.match(backlog, /^## \[x\] H1\./m, 'H1 marked done on develop');
  assert.match(backlog, /^## \[x\] H2\./m, 'H2 marked done on develop');

  // Confirmed by the PM agent (a role), never under the owner's name.
  for (const id of ['H1', 'H2']) {
    const block = cardBlock(backlog, id);
    assert.match(block, /\*\*confirmed\*\*:\s*PM\b[^\n]*\d{4}-\d{2}-\d{2}/, `${id} carries the PM agent's confirmation:\n${block}`);
    assert.doesNotMatch(block, /\*\*confirmed\*\*:\s*Sam Rivera/, `${id}: the loop never writes the owner's confirmation`);
  }
  // The PM agent was asked, and before the card's test was written.
  for (const id of ['H1', 'H2']) {
    const c = s.calls();
    const conf = c.findIndex((l) => /confirm/i.test(l.split(' ')[0]) && l.endsWith(` ${id}`));
    const tst = c.indexOf(`test ${id}`);
    assert.ok(conf >= 0, `the PM agent was asked to confirm ${id}:\n${c.join('\n')}`);
    assert.ok(tst > conf, `${id}: confirmed before its test was written:\n${c.join('\n')}`);
  }
  // Reviewed.
  for (const id of ['H1', 'H2']) assert.ok(s.calls().includes(`review ${id}`), `the Reviewer agent ran on ${id}`);

  // Planned and closed: a sprint plan confirmed by the PM agent, and its review written at the close, on develop.
  const sprints = path.join(s.d, 'loop/sprints');
  assert.ok(existsSync(sprints), `loop/sprints exists:\n${out}`);
  const nn = readdirSync(sprints).filter((x) => /^\d+$/.test(x)).sort()[0];
  assert.ok(nn, 'a sprint was planned');
  const plan = s.show(`loop/sprints/${nn}/plan.md`) || '';
  assert.match(plan, /\bH1\b/, 'the plan names H1');
  assert.match(plan, /\bH2\b/, 'the plan names H2');
  assert.match(plan, /confirm(ed)?\W+[^\n]*\bPM\b/i, `the PM agent confirmed the plan:\n${plan}`);
  assert.doesNotMatch(plan, /confirm(ed)?\W+[^\n]*Sam Rivera/i, 'the plan is not confirmed in the owner\'s name');
  assert.ok(s.show(`loop/sprints/${nn}/review.md`), `sprint ${nn} was closed: its review.md is on develop`);

  // Nothing left behind: the tree is clean and on develop, and the level is unchanged.
  assert.equal(s.git('rev-parse', '--abbrev-ref', 'HEAD'), 'develop');
  assert.equal(s.git('status', '--porcelain'), '', 'the run leaves a clean tree');
  assert.equal(JSON.parse(s.show('harness/autonomy.json')).level, 4, 'the level stays 4');
});

// H85 item 3 as it must ship in template/: confirmers by role, whole words.
const card = (who) => `# Build\n\n## [ ] H1. Free seats count\n- **who**: a session\n- **confirmed**: ${who}, 2026-12-16\n`;

test('template loop: a card confirmed by "PM" or "Reviewer agent" is picked, even at level 1', () => {
  for (const who of ['PM', 'PM (delegated by the owner)', 'PM (agent)', 'Reviewer agent']) {
    const r = install({ level: 1, backlog: card(who) }).loop();
    assert.match(r.stdout, /^pick H1/m, `confirmed by ${who}:\n${r.stdout}`);
  }
});

test('template loop: a role matches only as a whole word ("development team" is not "PM")', () => {
  for (const who of ['development team', 'npm bot', 'Reviewers guild']) {
    const r = install({ level: 1, backlog: card(who) }).loop();
    assert.doesNotMatch(r.stdout, /^pick H1/m, `confirmed by ${who}:\n${r.stdout}`);
  }
});

test('template loop: the owner\'s own confirmation still counts (setup)', () => {
  const r = install({ level: 1, backlog: card('Sam Rivera') }).loop();
  assert.match(r.stdout, /^pick H1/m, r.stdout);
});
