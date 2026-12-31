// H90 AC2: each of levels 2, 3 and 4 behaves as INSTALL.md Step 0 describes, in the shipped template loop
// (template/harness/bin/loop.mjs, run in a scratch install with a fake agent; no model spend):
//   level 1  a card with no confirmation waits (unchanged: the ladder adds, it doesn't replace).
//   level 2  an agent confirms the next items: the loop asks the PM agent (LOOP_STEP containing "confirm",
//            LOOP_ITEM the card; the report ends `confirm: yes` or `confirm: no`). On yes the loop writes
//            `- **confirmed**: PM (agent), <date>` and builds; on no it doesn't. Only toward the owner's goals:
//            a card citing a goal the owner hasn't confirmed is never confirmed by an agent, nor asked about.
//   level 3  a routine item needs no confirmation once earned: with the approval kind `item-confirm` earned
//            (harness/bin/earned.mjs: a clean run in the run log and the owner's sign-off in autonomy.json → kinds)
//            the loop asks `earned.mjs --should-ask item-confirm`; on "no" it builds the card without asking the
//            PM agent and the skipped run is logged as a sample. A risky card (a **risk** line) and a kind not yet
//            earned still get the PM agent's confirmation.
//   level 4  the loop takes the next item with nobody asked: `--run` works the backlog through, nothing waits.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// The fake agent: logs "<step> <item>" to H90_AGENT_LOG; test/implement/review as a working builder would;
// a confirm step says no for the items in H90_DECLINE, yes otherwise.
const AGENT = String.raw`
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
const step = process.env.LOOP_STEP || '';
const item = process.env.LOOP_ITEM || '';
if (process.env.H90_AGENT_LOG) appendFileSync(process.env.H90_AGENT_LOG, step + ' ' + item + '\n');
const id = String(item || 'x').toLowerCase().replace(/[^a-z0-9]/g, '');
const declined = (process.env.H90_DECLINE || '').split(',').filter(Boolean).includes(item);
if (step === 'test') { mkdirSync('lib', { recursive: true }); writeFileSync('lib/' + id + '.test.mjs', "import assert from 'node:assert/strict'; import { test } from 'node:test'; import { v } from './" + id + ".mjs'; test('" + id + "', () => assert.equal(v, '" + id + "'));\n"); console.log('wrote the test'); }
else if (step === 'implement') { mkdirSync('lib', { recursive: true }); writeFileSync('lib/' + id + '.mjs', "export const v = '" + id + "';\n"); console.log('built it'); }
else if (step === 'review') console.log('## Findings\nNone.\n\nfindings: none');
else if (/confirm/i.test(step)) console.log(declined ? 'PM: ' + item + ' does not serve the goal as written.\nconfirm: no' : 'PM: ' + item + ' serves a confirmed goal.\nconfirm: yes');
else console.log('done: ' + step + '\nfindings: none\nconfirm: yes');
`;

const INTENT = `# Intent

### I1. Seats: people can see how many seats are free
- **confirmed**: Sam Rivera, 2026-12-16

### I2. Payments: classes are paid for up front
- **confirmed**: not yet
`;
const card = (id, title, extra = '') => `## [ ] ${id}. ${title}\n- **who**: a session\n${extra}- **acceptance criteria**:\n  1. lib/${id.toLowerCase()}.mjs exports v.\n`;
const backlogOf = (...cards) => `# Build\n\n${cards.join('\n')}`;

const KIND = 'item-confirm';
// An earned kind: 3 clean approvals (cleanRun 3) and the owner's sign-off; sampleEvery so large that the sample
// asks on practically no run (the sample is sha1-based and deterministic, earned.mjs).
const EARNED = { cleanRun: 3, signed: true };

function install({ level, backlog, decline = [], earned = null }) {
  const d = mkdtempSync(path.join(tmpdir(), 'h90-level-'));
  const side = mkdtempSync(path.join(tmpdir(), 'h90-agent-'));
  cpSync(path.join(ROOT, 'template/harness'), path.join(d, 'harness'), { recursive: true });
  writeFileSync(path.join(d, 'harness/bin/cases.mjs'), "export const CONFIRMERS = ['Sam Rivera'];\n");
  const agent = path.join(side, 'agent.mjs'); writeFileSync(agent, AGENT);
  const agentLog = path.join(side, 'calls.log'); writeFileSync(agentLog, '');
  const auto = {
    level, agent: [process.execPath, agent], base: 'develop', merge: 'all', review: 'gate', sprintClose: 'off', fullChecks: 'develop', paused: false,
    caps: { itemsPerRun: 5, attemptsPerItem: 2, minutesPerItem: 5, failuresInARow: 2, reviewRounds: 1 },
  };
  if (earned) {
    writeFileSync(path.join(d, 'harness/ops.json'), JSON.stringify({ log: 'logs/ops.jsonl', earned: { cleanRun: earned.cleanRun, sampleEvery: 5 } }, null, 2));
    mkdirSync(path.join(d, 'logs'), { recursive: true });
    const lines = Array.from({ length: earned.cleanRun }, (_, i) => JSON.stringify({ time: `2026-12-0${i + 1}T10:00:00.000Z`, type: 'approval', kind: KIND, run: `seed-${i + 1}`, result: 'as-is' }));
    writeFileSync(path.join(d, 'logs/ops.jsonl'), `${lines.join('\n')}\n`);
    if (earned.signed) auto.kinds = { [KIND]: { sampleEvery: 1000000000, signedBy: 'Sam Rivera', signedOn: '2026-12-10' } };
  }
  writeFileSync(path.join(d, 'harness/autonomy.json'), JSON.stringify(auto, null, 2));
  writeFileSync(path.join(d, 'intent.md'), INTENT);
  writeFileSync(path.join(d, 'backlog.md'), backlog);
  writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'scratch', private: true, type: 'module', scripts: { test: 'node --test lib/' } }));
  writeFileSync(path.join(d, '.gitignore'), 'logs/\nnode_modules/\n');
  const env = { ...process.env, CI: '1', H90_AGENT_LOG: agentLog, H90_DECLINE: decline.join(','), GIT_AUTHOR_NAME: 'fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid', GIT_COMMITTER_NAME: 'fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid' };
  for (const k of Object.keys(env)) if (/^(LOOP_|OPS_LOG$|ALERT_WEBHOOK$|NODE_TEST_CONTEXT$)/.test(k)) delete env[k];
  const git = (...a) => spawnSync('git', a, { cwd: d, encoding: 'utf8', env }).stdout.trim();
  git('init', '-q', '-b', 'main'); git('config', 'commit.gpgsign', 'false'); git('config', 'core.hooksPath', '/dev/null');
  git('add', '-A'); git('commit', '-q', '-m', 'install'); git('checkout', '-q', '-b', 'develop');
  const loop = (...a) => { const r = spawnSync(process.execPath, ['harness/bin/loop.mjs', ...a], { cwd: d, encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'], timeout: 300000 }); return { ...r, out: `${r.stdout}${r.stderr}` }; };
  const show = (f) => { const r = spawnSync('git', ['show', `develop:${f}`], { cwd: d, encoding: 'utf8', env }); return r.status === 0 ? r.stdout : null; };
  const calls = () => readFileSync(agentLog, 'utf8').split('\n').filter(Boolean);
  const asked = (id) => calls().some((l) => /confirm/i.test(l.split(' ')[0]) && l.endsWith(` ${id}`));
  const opsLog = () => (existsSync(path.join(d, 'logs/ops.jsonl')) ? readFileSync(path.join(d, 'logs/ops.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
  return { d, loop, show, calls, asked, opsLog };
}

const cardBlock = (backlog, id) => { const i = (backlog || '').indexOf(`${id}.`); return i < 0 ? '' : backlog.slice(i).split(/\n## /)[0]; };
const built = (s, id) => !!s.show(`lib/${id.toLowerCase()}.mjs`) && new RegExp(`^## \\[x\\] ${id}\\.`, 'm').test(s.show('backlog.md') || '');
const pmConfirmed = (s, id) => /\*\*confirmed\*\*:\s*PM\b[^\n]*\d{4}-\d{2}-\d{2}/.test(cardBlock(s.show('backlog.md'), id));

// ---- level 1: unchanged ----------------------------------------------------------------------

test('level 1: an unconfirmed card waits and no agent is asked to confirm it', { timeout: 120000 }, () => {
  const s = install({ level: 1, backlog: backlogOf(card('H1', 'Free seats count (I1)')) });
  assert.match(s.loop().stdout, /^skip H1: .*not confirmed/m, 'the dry run skips it');
  const r = s.loop('--once');
  assert.equal(r.status, 0, r.out);
  assert.ok(!s.asked('H1'), `level 1 asks no agent:\n${s.calls().join('\n')}`);
  assert.ok(!built(s, 'H1'), 'H1 is not built at level 1');
});

// ---- level 2: an agent confirms the next items ----------------------------------------------

test('level 2: the PM agent confirms the next card, the loop writes its confirmation and builds it', { timeout: 180000 }, () => {
  const s = install({ level: 2, backlog: backlogOf(card('H1', 'Free seats count (I1)')) });
  const r = s.loop('--once');
  assert.equal(r.status, 0, r.out);
  assert.ok(s.asked('H1'), `the PM agent was asked to confirm H1:\n${s.calls().join('\n')}`);
  const c = s.calls();
  assert.ok(c.indexOf('test H1') > c.findIndex((l) => /confirm/i.test(l.split(' ')[0])), `confirmed before the test step:\n${c.join('\n')}`);
  assert.ok(pmConfirmed(s, 'H1'), `H1 carries the PM agent's confirmation on develop:\n${cardBlock(s.show('backlog.md'), 'H1')}`);
  assert.doesNotMatch(cardBlock(s.show('backlog.md'), 'H1'), /\*\*confirmed\*\*:\s*Sam Rivera/, 'never in the owner\'s name');
  assert.ok(built(s, 'H1'), `H1 built and done on develop:\n${r.out}`);
});

test('level 2: a card the PM agent declines is not confirmed and not built', { timeout: 180000 }, () => {
  const s = install({ level: 2, backlog: backlogOf(card('H1', 'Free seats count (I1)')), decline: ['H1'] });
  const r = s.loop('--once');
  assert.equal(r.status, 0, r.out);
  assert.ok(s.asked('H1'), `the PM agent was asked:\n${s.calls().join('\n')}`);
  assert.ok(!pmConfirmed(s, 'H1'), 'no confirmation written for a declined card');
  assert.ok(!s.calls().includes('test H1'), 'a declined card is not built');
  assert.ok(!built(s, 'H1'), 'H1 not done');
});

test('level 2: only toward the owner\'s goals: a card citing an unconfirmed goal is never confirmed by an agent', { timeout: 180000 }, () => {
  const s = install({ level: 2, backlog: backlogOf(card('H1', 'Charge for a class (I2)'), card('H2', 'Free seats count (I1)')) });
  const r = s.loop('--run');
  assert.equal(r.status, 0, r.out);
  assert.ok(!s.asked('H1'), `the PM agent is not asked about a card under an unconfirmed goal:\n${s.calls().join('\n')}`);
  assert.ok(!pmConfirmed(s, 'H1'), 'H1 not confirmed');
  assert.ok(!built(s, 'H1'), 'H1 not built');
  assert.ok(built(s, 'H2'), `the card under the confirmed goal goes on:\n${r.out}`);
});

// ---- level 3: a routine item needs no confirmation once earned -------------------------------

test('level 3, earned: a routine card is built without asking the PM agent, and the skip is logged as a sample', { timeout: 180000 }, () => {
  const s = install({ level: 3, backlog: backlogOf(card('H1', 'Free seats count (I1)')), earned: EARNED });
  const r = s.loop('--once');
  assert.equal(r.status, 0, r.out);
  assert.ok(!s.asked('H1'), `earned: the PM agent is not asked:\n${s.calls().join('\n')}`);
  assert.ok(built(s, 'H1'), `H1 built with no confirmation:\n${r.out}`);
  const skipped = s.opsLog().filter((e) => e.type === 'approval' && e.kind === KIND && e.skipped);
  assert.equal(skipped.length, 1, `one skipped approval of ${KIND} in the run log: ${JSON.stringify(s.opsLog())}`);
});

test('level 3, not yet earned (no sign-off): the PM agent still confirms', { timeout: 180000 }, () => {
  const s = install({ level: 3, backlog: backlogOf(card('H1', 'Free seats count (I1)')), earned: { cleanRun: 3, signed: false } });
  const r = s.loop('--once');
  assert.equal(r.status, 0, r.out);
  assert.ok(s.asked('H1'), `not earned: the PM agent is asked:\n${s.calls().join('\n')}`);
  assert.ok(pmConfirmed(s, 'H1'), 'and its confirmation is written');
  assert.ok(built(s, 'H1'), r.out);
});

test('level 3, earned: a risky card still gets the PM agent\'s confirmation', { timeout: 180000 }, () => {
  const s = install({ level: 3, backlog: backlogOf(card('H1', 'Free seats count (I1)', '- **risk**: personal data\n')), earned: EARNED });
  const r = s.loop('--once');
  assert.equal(r.status, 0, r.out);
  assert.ok(s.asked('H1'), `risky: the PM agent is asked even when earned:\n${s.calls().join('\n')}`);
  assert.ok(pmConfirmed(s, 'H1'), 'and its confirmation is written');
});

test('level 2 does not use what level 3 earned: the PM agent confirms', { timeout: 180000 }, () => {
  const s = install({ level: 2, backlog: backlogOf(card('H1', 'Free seats count (I1)')), earned: EARNED });
  const r = s.loop('--once');
  assert.equal(r.status, 0, r.out);
  assert.ok(s.asked('H1'), `level 2 always asks the PM agent:\n${s.calls().join('\n')}`);
});

// ---- level 4: the loop takes the next item with nobody asked --------------------------------

test('level 4: --run works the backlog through with nobody asked and nothing waiting on a person', { timeout: 300000 }, () => {
  const s = install({ level: 4, backlog: backlogOf(card('H1', 'Free seats count (I1)'), card('H2', 'Booked seats count (I1)'), card('H3', 'Seats left today (I1)')) });
  const r = s.loop('--run');
  assert.equal(r.status, 0, r.out);
  assert.doesNotMatch(r.out, /waits? for a person|needs the owner|not confirmed/i, `nothing waits on a person:\n${r.out}`);
  for (const id of ['H1', 'H2', 'H3']) assert.ok(built(s, id), `${id} built and done on develop:\n${r.out}`);
  assert.match(r.out, /nothing to build/, 'the run went on until the backlog was empty');
});

test('level 4: the dry run shows an unconfirmed card under a confirmed goal as a pick', { timeout: 60000 }, () => {
  const s = install({ level: 4, backlog: backlogOf(card('H1', 'Free seats count (I1)'), card('H2', 'Charge for a class (I2)')) });
  const out = s.loop().stdout;
  assert.match(out, /^pick H1/m, out);
  assert.match(out, /^skip H2: .*I2/m, `a card under an unconfirmed goal still waits:\n${out}`);
});
