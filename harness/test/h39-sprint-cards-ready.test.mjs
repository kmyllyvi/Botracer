// H39 (BUG, Kimmo 2026-12-11): a card that isn't ready can't sit in the current sprint. "Ready" is the loop's own
// rule: its dry run picks the card. Sprint 10 was confirmed with 8 of its 11 cards skipped by the loop (notes beside
// `who`, cards with no confirmed line of their own).
//
// The contract this test sets for the build:
//   - An order between cards goes in its own `- **after**: H9` line. The loop reads it as "waits until H9 is [x]":
//     its dry run prints `skip H3: waits on H9` while H9 is open, and picks H3 once H9 is [x]. Before H39 the loop
//     only ranked by `after`; it never waited on it.
//   - `node harness/bin/sprint.mjs --check` checks the current sprint: the highest loop/sprints/NN/plan.md with no
//     review.md beside it (a review closes a sprint). Every card its Items table names (the Card column) that the
//     loop skips is red, one `RED` line per card with the loop's own reason, and the run exits 1; unless the card is
//     `manual-only` or its `who` is Kimmo. A card that only waits its turn (after an open card) is ready: not red,
//     and named as "waits on <card>". All ready: exit 0. No open sprint: exit 0. --check writes nothing.
//   - check.mjs runs that check as one of its gates.
// Run for real: the repo's harness/bin copied into a scratch folder, node, the loop's dry run (no agent, no spend).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const card = (id, title, { who = 'a session', extra = [], done = false } = {}) => [
  `## [${done ? 'x' : ' '}] ${id}. ${title}`,
  `- **who**: ${who}`,
  ...extra,
  '- **confirmed**: Sam Rivera, 2026-12-16',
  '',
].join('\n');

const backlog = ({ h9done = false } = {}) => ['# Build', '',
  card('H1', 'Ready card'),
  card('H2', 'Note beside who', { who: 'a session, after the design' }),
  card('H3', 'Waits its turn', { extra: ['- **after**: H9'] }),
  card('H4', 'Built by hand `manual-only`'),
  card('H5', 'Kimmo does this', { who: 'Kimmo' }),
  card('H9', 'The card H3 waits on', { done: h9done }),
].join('\n');

const plan = (cards) => [
  '# Sprint 1 plan (fixture)', '',
  '```', 'confirmedBy: Sam Rivera', 'confirmedOn: 2026-12-16', '```', '',
  '## Sprint goal', '', '**A fixture sprint.**', '',
  '## Items', '',
  '| Id | Card | Item | Prio | Who | Done when |',
  '|---|---|---|---|---|---|',
  ...cards.map((c, i) => `| S1-${i + 1} | ${c} | **Item ${c}.** | should | a session | As in ${c}. |`),
  '',
].join('\n');

function scratch({ cards, h9done = false, closed = false } = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'h39-'));
  cpSync(path.join(ROOT, 'harness/bin'), path.join(d, 'harness/bin'), { recursive: true });
  writeFileSync(path.join(d, 'harness/bin/cases.mjs'), "export const CONFIRMERS = ['Sam Rivera', 'Kimmo'];\n");
  writeFileSync(path.join(d, 'harness/autonomy.json'), JSON.stringify({ level: 1, paused: true }, null, 2));
  writeFileSync(path.join(d, 'backlog.md'), backlog({ h9done }));
  writeFileSync(path.join(d, 'intent.md'), '# Intent\n');
  if (cards) {
    mkdirSync(path.join(d, 'loop/sprints/01'), { recursive: true });
    writeFileSync(path.join(d, 'loop/sprints/01/plan.md'), plan(cards));
    if (closed) writeFileSync(path.join(d, 'loop/sprints/01/review.md'), '# Sprint 1 review\n');
  }
  return d;
}

const env = () => {
  const e = { ...process.env };
  for (const k of Object.keys(e)) if (/^(LOOP_|NODE_TEST_CONTEXT$|GIT_)/.test(k)) delete e[k];
  return e;
};
const run = (d, file, args = []) => {
  const r = spawnSync(process.execPath, [`harness/bin/${file}`, ...args], { cwd: d, encoding: 'utf8', env: env(), timeout: 60000 });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};
const lineFor = (out, id) => out.split('\n').find((l) => new RegExp(`\\b${id}\\b`).test(l)) || '';
const redFor = (out, id) => out.split('\n').filter((l) => /^RED\b/.test(l) && new RegExp(`\\b${id}\\b`).test(l));

test('the loop waits on an `after` card that is still open, and picks the card once it is done', () => {
  const open = run(scratch(), 'loop.mjs');
  assert.equal(open.code, 0, open.out);
  assert.match(open.out, /^pick H1\b/m, open.out);
  assert.match(open.out, /^skip H3: .*waits on H9/m, open.out);
  assert.match(open.out, /^skip H2: .*who is 'a session, after the design'/m, open.out);

  const done = run(scratch({ h9done: true }), 'loop.mjs');
  assert.match(done.out, /^pick H3\b/m, done.out);
});

test('sprint.mjs --check: a skipped card in the current sprint is red with the loop\'s reason', () => {
  const d = scratch({ cards: ['H1', 'H2', 'H3'] });
  const r = run(d, 'sprint.mjs', ['--check']);
  assert.equal(r.code, 1, r.out);
  const h2 = redFor(r.out, 'H2');
  assert.equal(h2.length, 1, r.out);
  assert.match(h2[0], /who is 'a session, after the design'/, r.out);
  assert.equal(redFor(r.out, 'H1').length, 0, r.out);
  assert.equal(redFor(r.out, 'H3').length, 0, `a card that only waits its turn is ready:\n${r.out}`);
  assert.match(lineFor(r.out, 'H3'), /waits on H9/, r.out);
  assert.ok(!existsSync(path.join(d, 'harness/dashboard/sprint.json')), '--check writes nothing');
});

test('sprint.mjs --check: ready cards, a waiting card, manual-only and Kimmo\'s card are green', () => {
  const r = run(scratch({ cards: ['H1', 'H3', 'H4', 'H5'] }), 'sprint.mjs', ['--check']);
  assert.equal(r.code, 0, r.out);
  assert.doesNotMatch(r.out, /^RED\b/m, r.out);
  assert.match(lineFor(r.out, 'H3'), /waits on H9/, r.out);
});

test('sprint.mjs --check: a closed sprint (review.md) or no sprint is not checked', () => {
  const closed = run(scratch({ cards: ['H2'], closed: true }), 'sprint.mjs', ['--check']);
  assert.equal(closed.code, 0, closed.out);
  assert.doesNotMatch(closed.out, /^RED\b/m, closed.out);
  const none = run(scratch(), 'sprint.mjs', ['--check']);
  assert.equal(none.code, 0, none.out);
});

test('check.mjs runs the sprint-readiness check as a gate', () => {
  const src = readFileSync(path.join(ROOT, 'harness/bin/check.mjs'), 'utf8');
  assert.match(src, /sprint\.mjs['"][^\n]*--check|--check[^\n]*sprint\.mjs/, 'check.mjs runs `sprint.mjs --check`');
});

test('on this repo, the check names no card but H16 or H26', () => {
  // Without --check, sprint.mjs writes harness/dashboard/sprint.json: never run it here before it knows the flag.
  assert.match(readFileSync(path.join(ROOT, 'harness/bin/sprint.mjs'), 'utf8'), /--check/, 'sprint.mjs knows --check');
  const r = spawnSync(process.execPath, ['harness/bin/sprint.mjs', '--check'], { cwd: ROOT, encoding: 'utf8', env: env(), timeout: 60000 });
  const out = `${r.stdout}${r.stderr}`;
  const named = out.split('\n').filter((l) => /^RED\b/.test(l)).flatMap((l) => l.match(/\bH\d+\b/g) || []);
  for (const id of named) assert.ok(['H16', 'H26'].includes(id), `only H16 or H26 may be red:\n${out}`);
  assert.equal(r.status, named.length ? 1 : 0, out);
});
