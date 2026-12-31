// H86 review finding 1: the default install writes autonomy.json level 4, so every INSTALL.md instruction that sets up
// the loop (reviewer.md, the allow list and --write-allow-all, ready.mjs's permissions lines, AGENTS.md's loop rules,
// the loop KPIs, the closing message) must apply at level 1 *and up*. A line still saying "at level 1" alone would
// make a default level-4 install skip it and install a loop that can't run.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const lines = readFileSync(path.join(ROOT, 'plugin/v0/INSTALL.md'), 'utf8').split('\n');

test('no INSTALL.md instruction is limited to "at level 1" alone', () => {
  const left = lines
    .map((l, i) => [i + 1, l])
    .filter(([, l]) => /\bat level 1\b(?! and up)/i.test(l));
  assert.deepEqual(left, [], 'say "at level 1 and up" so a default level-4 install keeps the loop set-up');
});

test('the loop KPIs are on at level 1 and up, not only at level 1', () => {
  const kpis = ['loop-first-try', 'loop-parked', 'loop-minutes', 'review-findings', 'loop-spend'];
  for (const k of kpis) {
    const row = lines.find((l) => l.includes('`' + k + '`') && l.trim().startsWith('|'));
    assert.ok(row, `${k} row exists`);
    assert.match(row, /lvl 1\+/, `${k} is marked lvl 1+`);
  }
  assert.ok(lines.some((l) => /\*lvl 1\+\*: on only at level 1 and up/.test(l)), 'the catalogue key says level 1 and up');
});
