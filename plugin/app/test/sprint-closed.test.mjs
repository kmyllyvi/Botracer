// A sprint Kimmo accepted at its close is done: Work's sprint block moves on to the next one (2026-12-12).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { sprintBlock } from '../work.mjs';

const plan = (n) => `# Sprint ${n} plan\n\n\`\`\`\nconfirmedBy: Kimmo\n\`\`\`\n\n| S${n}-1 | H${n} | x | must |\n`;
function repo(review) {
  const d = mkdtempSync(path.join(tmpdir(), 'spclosed-'));
  for (const n of ['10', '11']) { mkdirSync(path.join(d, 'loop/sprints', n), { recursive: true }); writeFileSync(path.join(d, 'loop/sprints', n, 'plan.md'), plan(n)); }
  if (review) writeFileSync(path.join(d, 'loop/sprints/10/review.md'), review);
  return d;
}
const cols = { backlog: [], done: [] };

test('on sprint/10 with no accepted review, the block shows Sprint 10', () => {
  assert.equal(sprintBlock(repo(null), cols, 'sprint/10').n, 10);
  assert.equal(sprintBlock(repo('# Sprint 10 review\n**Accepted?** is Kimmo\'s to fill.\n'), cols, 'sprint/10').n, 10);
});

test('once Kimmo accepted the review, the block moves on to Sprint 11 and says 10 closed', () => {
  const b = sprintBlock(repo('# Sprint 10 review\n> **Accepted?** Kimmo accepted every item, 2026-12-12.\n'), cols, 'sprint/10');
  assert.equal(b.n, 11);
  assert.equal(b.closedBefore, 10);
});
