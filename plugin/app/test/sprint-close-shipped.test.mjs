// H51 second review round: the close as it ships. The shipped playbook's lesson table (P1, P2…) and its
// "## Lessons" lines reach the Left to decide card; the result card names a stopped step in plain words;
// the shipped playbook speaks of "the owner", not "he".
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.BOTRACER_APP_HOME = mkdtempSync(path.join(tmpdir(), 'botracer-shipped-'));
const { leftOf, STEP_WORDS } = await import('../work.mjs');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');

const retro = `# Sprint 3 retro\n\n## What didn't\n\n1. a thing\n2. another\n\n## Proposed lessons → rules → gates\n\n| # | Lesson | Rule | Gate |\n|---|---|---|---|\n| P1 | from 1: checks ran late | run them first | a script |\n| P2 | from 2: cards went unticked | tick in the commit | a check |\n\n## Proposed for the next sprint (not decided)\n`;
const review = (a, b) => `# Sprint 3 review\n\n> **Accepted?** accepted by Dana, 2027-01-04.\n\n## Lessons\n\n- P1 checks ran late: ${a}\n- P2 cards went unticked: ${b}\n`;
const lessons = (r) => leftOf(r, retro).filter((x) => x.what === 'lesson not decided').map((x) => x.text.split(':')[0]);

test('lessons in the shipped format that the owner has not decided reach Left to decide', () => {
  assert.deepEqual(lessons(review('not decided', 'not decided')), ['P1', 'P2']);
  assert.deepEqual(lessons(review('adopted', 'not decided')), ['P2']);
  assert.deepEqual(lessons(review('adopted', 'dropped')), []);
});

test("Botracer's own L-numbered lessons still read as before", () => {
  const r = retro.replace('| P1 |', '| L31 |').replace('| P2 |', '| L32 |');
  assert.deepEqual(leftOf('> Lessons: L31 adopted.\n', r).filter((x) => x.what === 'lesson not decided').map((x) => x.text.split(':')[0]), ['L32']);
});

test('the shipped playbook says where the owner records each lesson decision, in the format the app reads', () => {
  const pb = readFileSync(path.join(root, 'template/harness/playbooks/sprint-close.md'), 'utf8');
  assert.match(pb, /## Proposed lessons/);
  assert.match(pb, /`P1`/);
  assert.match(pb, /`## Lessons`[^\n]*\n[^\n]*`adopted` or `dropped`/);
});

test('every step Merge and close can stop at has plain words, and the card shows them', () => {
  const src = readFileSync(path.join(root, 'plugin/app/work.mjs'), 'utf8');
  const fn = src.slice(src.indexOf('export async function mergeAndClose'));
  const names = [...new Set([...fn.matchAll(/\bno\('([a-z]+)'/g)].map((m) => m[1]))];
  assert.ok(names.length >= 6, names.join());
  for (const n of names) {
    assert.ok(STEP_WORDS[n], `no plain words for ${n}`);
    assert.notEqual(STEP_WORDS[n], n);
  }
  const html = readFileSync(path.join(root, 'plugin/app/index.html'), 'utf8');
  assert.match(html, /Stopped at \$\{esc\(mc\.failedAt/);
  assert.doesNotMatch(html, /Stopped at \$\{esc\(mc\.failed\b(?!At)/);
});

test('the shipped playbook speaks of the owner, not "he"', () => {
  const pb = readFileSync(path.join(root, 'template/harness/playbooks/sprint-close.md'), 'utf8');
  assert.doesNotMatch(pb, /\b(he|his|him|Kimmo)\b/i);
});
