// H51 review findings: the close as it ships to other repos. An owner who follows the shipped playbook
// (template/harness/playbooks/sprint-close.md) fills the items table's Accepted? column and writes an
// "Owner's part" section; Merge and close must see that acceptance and the Left to decide card those points.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

process.env.BOTRACER_APP_HOME = mkdtempSync(path.join(tmpdir(), 'botracer-owner-'));
const { acceptedIn, leftOf } = await import('../work.mjs');

const table = (a, b) => `| Item | State | What shows it | PM decisions in it | Accepted? |\n|---|---|---|---|---|\n| S3-1 | done | a test | none | ${a} |\n| S3-2 | done | a commit | none | ${b} |\n`;

test('every row of the Accepted? column saying yes is the acceptance', () => {
  assert.equal(acceptedIn(`# Sprint 3 review\n\n> **Accepted?** is the owner's to fill.\n\n${table('yes', 'Yes')}`), true);
});

test('a row left empty is not the acceptance; a row saying no is an answer (H81: listed under Left to decide)', () => {
  assert.equal(acceptedIn(`# Sprint 3 review\n\n> **Accepted?** is the owner's to fill.\n\n${table('yes', '')}`), false);
  // H81 (Kimmo accepted its criteria, 2026-12-15): Merge and close turns on once every item has an answer; a
  // rejected item doesn't hold the close, leftOf lists it as "not accepted".
  assert.equal(acceptedIn(`# Sprint 3 review\n\n${table('yes', 'no')}`), true);
});

test("the shipped acceptance line, and any owner's name, turns it on", () => {
  assert.equal(acceptedIn(`> **Accepted?** accepted by Dana, 2027-01-04.\n\n${table('', '')}`), true);
  assert.equal(acceptedIn(`> Dana accepted every item, 2027-01-04.\n`), true);
  assert.equal(acceptedIn(`> Kimmo accepted every item, 2026-12-15.\n`), true);
});

test('lines that are not an acceptance stay off', () => {
  for (const t of ['> **Accepted?** is the owner\'s to fill.\n', 'Not accepted yet.\n', 'Nothing accepted yet.\n', 'Items accepted: none.\n'])
    assert.equal(acceptedIn(t), false, t);
});

const open = 'Pick the payment provider: not answered.';
for (const [name, head] of [['## Owner\'s part', "## Owner's part"], ['a **bold** label', "**Owner's part**"], ["## Kimmo's part", "## Kimmo's part"]]) {
  test(`an unanswered point under ${name} reaches Left to decide, with a neutral tag`, () => {
    const review = `# Sprint 3 review\n\n${table('yes', 'yes')}\n${head}\n\n1. Confirm the plan: done.\n2. ${open}\n\n## Notes\n\n- something open elsewhere: waiting.\n`;
    const mine = leftOf(review, '').filter((x) => /part not answered/.test(x.what));
    assert.deepEqual(mine.map((x) => x.text), [open]);
    assert.equal(mine[0].what, 'your part not answered');
  });
}
