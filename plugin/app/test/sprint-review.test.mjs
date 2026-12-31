// H81 (Kimmo, 2026-12-15: "this sprint review should be visible on the app! ... some 'Done' button that hides the
// whole sprint from work ... re-visitable from Done area"). The review is read and answered on Work: each item
// Accept / Reject, each lesson Adopt / Drop, each press written to git on the sprint branch; a closed sprint leaves
// Work and is one line in the Done pile that opens to its review, read-only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseReview, setItem, setLesson, addLesson, markClosed } from '../review.mjs';
import { acceptedIn, closeState, reviewAnswer, reviewAcceptAll, reviewView, sprintBlock, sprintDone, pastSprints } from '../work.mjs';

const REVIEW = `# Sprint 3 review

> Drafted by the PM, 2026-12-15.
> **Accepted?** waiting on the owner.

## Sprint goal

> Ship the thing.

**Met.** It shipped, with tests.

## Items

| Item | State | What shows it | PM decisions in it | Accepted? |
|---|---|---|---|---|
| S3-1 H1 the thing | done | abc123 | — | |
| S3-2 H2 the other | partly | def456 | — | |

## Pulled forward (not in the plan)

| Item | State | What shows it | PM decisions in it | Accepted? |
|---|---|---|---|---|
| H9 a fix | done | 999aaa | — | |

## Not done, carried

- H2's last line, to the next planning.

## Kimmo's part

1. Confirm the plan: done.
`;
const RETRO = `# Sprint 3 retro

## What didn't

1. **Slow builds.** Cost: a day.

## Proposed lessons → rules → gates

| # | Lesson | Rule | Gate |
|---|---|---|---|
| L40 | from 1: slow builds park real work | a time-out is not a failed card | the loop names it |
| L41 | from 1: retest after merge | tests run again | Build reruns them |
`;

test('the review reads into a verdict, items, lessons and what is carried', () => {
  const v = parseReview(REVIEW, RETRO);
  assert.equal(v.verdict.word, 'Met');
  assert.match(v.verdict.text, /It shipped/);
  assert.equal(v.goal, 'Ship the thing.');
  assert.deepEqual(v.items.map((i) => [i.key, i.section, i.answer]), [['S3-1 H1 the thing', 'Items', ''], ['S3-2 H2 the other', 'Items', ''], ['H9 a fix', 'Pulled forward', '']]);
  assert.deepEqual(v.lessons.map((l) => [l.id, l.rule, l.answer]), [['L40', 'a time-out is not a failed card', ''], ['L41', 'tests run again', '']]);
  assert.deepEqual(v.carried, ["H2's last line, to the next planning."]);
  assert.equal(v.closed, false);
  assert.equal(v.answered, false);
});

test('a filled Accepted? cell reads as accepted (a name or yes), "Rejected" as rejected', () => {
  const r = REVIEW.replace('| abc123 | — | |', '| abc123 | — | Kimmo |').replace('| def456 | — | |', '| def456 | — | Rejected |');
  const v = parseReview(r, RETRO);
  assert.deepEqual(v.items.map((i) => i.answer), ['accepted', 'rejected', '']);
});

test('answering every item and lesson: the review says so, and Merge and close can read it', () => {
  let r = REVIEW;
  r = setItem(r, 'S3-1 H1 the thing', 'accepted');
  r = setItem(r, 'S3-2 H2 the other', 'rejected');
  assert.equal(parseReview(r, RETRO).answered, false, 'one item still open');
  assert.equal(acceptedIn(r), false);
  r = setItem(r, 'H9 a fix', 'accepted');
  r = setLesson(r, 'L40', 'adopted');
  r = setLesson(r, 'L41', 'dropped');
  const v = parseReview(r, RETRO);
  assert.deepEqual(v.items.map((i) => i.answer), ['accepted', 'rejected', 'accepted']);
  assert.deepEqual(v.lessons.map((l) => l.answer), ['adopted', 'dropped']);
  assert.equal(v.answered, true);
  assert.match(r, /\*\*Lessons decided:\*\* L40 adopted, L41 dropped/);
  assert.match(r, /\*\*Accepted\?\*\* The owner accepted 2 of 3 items in the app/);
  assert.equal(acceptedIn(r), true, 'Merge and close turns on once every item has an answer');
  // a changed mind is written over, not added twice
  r = setLesson(setItem(r, 'S3-2 H2 the other', 'accepted'), 'L41', 'adopted');
  assert.match(r, /\*\*Lessons decided:\*\* L40 adopted, L41 adopted/);
  assert.equal((r.match(/Lessons decided/g) || []).length, 1);
  assert.match(r, /accepted 3 of 3 items/);
});

test('an adopted lesson goes into the lessons file once, with its rule and gate', () => {
  const v = parseReview(REVIEW, RETRO);
  const lessons = '# Lessons\n';
  const once = addLesson(lessons, v.lessons[0], 3, '2026-12-15');
  assert.match(once, /## slow builds park real work/);
  assert.match(once, /\*\*Rule:\*\* a time-out is not a failed card/);
  assert.match(once, /\*\*Gate:\*\* the loop names it/);
  assert.match(once, /Sprint 3 retro, L40; adopted in the app/);
  assert.equal(addLesson(once, v.lessons[0], 3, '2026-12-15'), once, 'not added twice');
});

test('Done marks the review closed', () => {
  const r = markClosed(REVIEW, '2026-12-15');
  assert.match(r, /\*\*Closed:\*\* 2026-12-15/);
  assert.equal(parseReview(r, RETRO).closed, true);
  assert.equal(markClosed(r, '2026-12-16'), r, 'once');
});

// ── on a real git repo ──
function repo() {
  const d = realpathSync(mkdtempSync(path.join(tmpdir(), 'sprev-')));
  const g = (...a) => { const r = spawnSync('git', ['-C', d, ...a], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
  const w = (f, t) => { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), t); };
  g('init', '-q', '-b', 'develop'); g('config', 'user.email', 't@example.com'); g('config', 'user.name', 't');
  w('loop/sprints/02/plan.md', '# Sprint 2 plan\n\nconfirmedBy: Kimmo\n\n## Sprint goal\n\nOld goal.\n');
  w('loop/sprints/02/review.md', '# Sprint 2 review\n\n> **Accepted?** Kimmo accepted every item, 2026-12-01.\n\n## Sprint goal\n\n> Old goal.\n\n**Half met.** Some of it.\n\n## Items\n\n| Item | State | What shows it | PM decisions in it | Accepted? |\n|---|---|---|---|---|\n| S2-1 H5 old | done | 1 | — | Kimmo |\n');
  w('harness/LESSONS.md', '# Lessons\n');
  g('add', '-A'); g('commit', '-qm', 'start');
  g('checkout', '-q', '-b', 'sprint/3');
  w('loop/sprints/03/plan.md', '# Sprint 3 plan\n\nconfirmedBy: Kimmo\n\n## Sprint goal\n\nShip the thing.\n\n| S3-1 | H1 | the thing | must |\n');
  w('loop/sprints/03/review.md', REVIEW); w('loop/sprints/03/retro.md', RETRO);
  g('add', '-A'); g('commit', '-qm', 'sprint 3 review');
  return { d, g, w };
}

test('on the sprint branch: the board has the review to answer, and each answer is a commit on sprint/3', async () => {
  const { d, g } = repo();
  const cs = await closeState({ path: d });
  assert.equal(cs.press, 'wait');
  const v = await reviewView({ path: d, n: 3 });
  assert.equal(v.ok, true, v.error);
  assert.equal(v.items.length, 3);
  const before = Number(g('rev-list', '--count', 'sprint/3'));
  for (const [kind, id, answer] of [['item', 'S3-1 H1 the thing', 'accepted'], ['item', 'S3-2 H2 the other', 'rejected'], ['item', 'H9 a fix', 'accepted'], ['lesson', 'L40', 'adopted'], ['lesson', 'L41', 'dropped']]) {
    const r = await reviewAnswer({ path: d, n: 3, kind, id, answer });
    assert.equal(r.ok, true, r.error);
  }
  assert.equal(Number(g('rev-list', '--count', 'sprint/3')), before + 5, 'one commit per press');
  assert.equal(g('status', '--porcelain'), '', 'nothing left uncommitted');
  const committed = g('show', 'sprint/3:loop/sprints/03/review.md');
  assert.match(committed, /\| Rejected \|/);
  assert.match(g('show', 'sprint/3:harness/LESSONS.md'), /L40; adopted in the app/);
  assert.doesNotMatch(g('show', 'sprint/3:harness/LESSONS.md'), /L41/);
  // read again (a second open of the app) gives the same state, and Merge and close is on
  const again = await reviewView({ path: d, n: 3 });
  assert.deepEqual(again.items.map((i) => i.answer), ['accepted', 'rejected', 'accepted']);
  assert.equal((await closeState({ path: d })).press, 'merge');
});

test('off the sprint branch, an answer still lands on sprint/3 and the checkout is untouched', async () => {
  const { d, g, w } = repo();
  g('checkout', '-q', 'develop');
  w('scratch.txt', 'mine\n');   // the owner's own work in the checkout
  const r = await reviewAnswer({ path: d, n: 3, kind: 'item', id: 'S3-1 H1 the thing', answer: 'accepted' });
  assert.equal(r.ok, true, r.error);
  assert.match(g('show', 'sprint/3:loop/sprints/03/review.md'), /\| S3-1 H1 the thing \| done \| abc123 \| — \| Accepted \|/);
  assert.equal(g('rev-parse', '--abbrev-ref', 'HEAD'), 'develop');
  assert.equal(g('status', '--porcelain'), '?? scratch.txt');
});

test('a bad answer or an unknown row changes nothing', async () => {
  const { d, g } = repo();
  const head = g('rev-parse', 'sprint/3');
  assert.equal((await reviewAnswer({ path: d, n: 3, kind: 'item', id: 'nope', answer: 'accepted' })).ok, false);
  assert.equal((await reviewAnswer({ path: d, n: 3, kind: 'item', id: 'S3-1 H1 the thing', answer: 'maybe' })).ok, false);
  assert.equal(g('rev-parse', 'sprint/3'), head);
});

test('Done closes a sprint merged by hand; a closed sprint leaves Work and is listed in the Done pile', async () => {
  const { d, g } = repo();
  for (const [kind, id, answer] of [['item', 'S3-1 H1 the thing', 'accepted'], ['item', 'S3-2 H2 the other', 'accepted'], ['item', 'H9 a fix', 'accepted']]) await reviewAnswer({ path: d, n: 3, kind, id, answer });
  // not merged into develop yet: Done is refused
  assert.equal((await sprintDone({ path: d, n: 3 })).ok, false);
  assert.equal((await closeState({ path: d })).done, false);
  g('checkout', '-q', 'develop'); g('merge', '-q', '--no-ff', '-m', 'merge sprint 3', 'sprint/3'); g('checkout', '-q', 'sprint/3');
  assert.equal((await closeState({ path: d })).done, true, 'merged by hand: Done is offered');
  const r = await sprintDone({ path: d, n: 3 });
  assert.equal(r.ok, true, r.error);
  assert.match(g('show', 'sprint/3:loop/sprints/03/review.md'), /\*\*Closed:\*\*/);
  assert.equal((await closeState({ path: d })).press, 'closed');
  assert.equal(sprintBlock(d, { backlog: [], done: [] }, 'sprint/3'), null, 'no sprint block for a closed sprint with no next plan');
  const past = pastSprints(d);
  assert.deepEqual(past.map((s) => [s.n, s.verdict]), [[3, 'Met'], [2, 'Half met']], 'newest first');
  assert.equal(past[0].items, '1 of 2 done', 'plan items only, not pulled forward');
  const old = await reviewView({ path: d, n: 2 });
  assert.equal(old.ok, true, old.error);
  assert.equal(old.items[0].answer, 'accepted');
});

test('a sprint closed with Done moves Work on to the next plan when there is one (Reviewer finding on #36)', async () => {
  const { d, g, w } = repo();
  for (const id of ['S3-1 H1 the thing', 'S3-2 H2 the other', 'H9 a fix']) await reviewAnswer({ path: d, n: 3, kind: 'item', id, answer: 'accepted' });
  g('checkout', '-q', 'develop'); g('merge', '-q', '--no-ff', '-m', 'merge sprint 3', 'sprint/3'); g('checkout', '-q', 'sprint/3');
  assert.equal((await sprintDone({ path: d, n: 3 })).ok, true);
  w('loop/sprints/04/plan.md', '# Sprint 4 plan\n\nconfirmedBy: Kimmo\n\n## Sprint goal\n\nNext.\n');
  const b = sprintBlock(d, { backlog: [], done: [] }, 'sprint/3');
  assert.equal(b?.n, 4, 'the block shows Sprint 4');
  assert.equal(b.closedBefore, 3);
  assert.equal(b.next ?? null, null, 'and not Sprint 3 under it');
});

test('Accept all: every open item accepted and every open lesson adopted in one commit; earlier answers stay (Kimmo, 2026-12-15)', async () => {
  const { d, g } = repo();
  await reviewAnswer({ path: d, n: 3, kind: 'item', id: 'S3-2 H2 the other', answer: 'rejected' });
  await reviewAnswer({ path: d, n: 3, kind: 'lesson', id: 'L41', answer: 'dropped' });
  const before = Number(g('rev-list', '--count', 'sprint/3'));
  const r = await reviewAcceptAll({ path: d, n: 3 });
  assert.equal(r.ok, true, r.error);
  assert.equal(Number(g('rev-list', '--count', 'sprint/3')), before + 1, 'one commit');
  assert.deepEqual(r.items.map((i) => i.answer), ['accepted', 'rejected', 'accepted'], 'the rejection stays');
  assert.deepEqual(r.lessons.map((l) => l.answer), ['adopted', 'dropped'], 'the dropped lesson stays');
  assert.match(g('show', 'sprint/3:harness/LESSONS.md'), /L40; adopted in the app/);
  assert.doesNotMatch(g('show', 'sprint/3:harness/LESSONS.md'), /L41/);
  assert.equal((await closeState({ path: d })).press, 'merge');
  const again = await reviewAcceptAll({ path: d, n: 3 });
  assert.equal(again.ok, true);
  assert.equal(Number(g('rev-list', '--count', 'sprint/3')), before + 1, 'nothing open: no second commit');
});
