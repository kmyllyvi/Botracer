// harness/bin/merge.mjs: the one merge an agent runs refuses red, running, unreviewed, held and main merges.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { merge } from '../bin/merge.mjs';
import { MARK } from '../bin/pr-review.mjs';

const SHA = 'abc1234def5678';
function fake({ checks = [{ name: 'check', status: 'COMPLETED', conclusion: 'SUCCESS' }], base = 'develop', comment = `${MARK}\n<!-- sha: ${SHA} -->\nfindings: none`, labels = [], compare = [], inBase = 'ahead' } = {}) {
  const calls = [];
  const run = (args) => {
    calls.push(args);
    if (args[0] === 'pr' && args[1] === 'view') return { code: 0, out: JSON.stringify({ number: 7, url: 'https://github.com/o/r/pull/7', state: 'OPEN', isDraft: false, mergeable: 'MERGEABLE', headRefOid: SHA, headRefName: 'fix/x', baseRefName: base, labels, statusCheckRollup: checks }) };
    if (args[0] === 'api' && /\/compare\/[^.]+\.\.\.develop$/.test(args[1])) return { code: 0, out: inBase };
    if (args[0] === 'api' && /\/compare\//.test(args[1])) return { code: 0, out: JSON.stringify({ commits: compare }) };
    if (args[0] === 'api') return { code: 0, out: JSON.stringify(comment ? [{ id: 1, body: comment }] : []) };
    if (args[0] === 'pr' && args[1] === 'merge') return { code: 0, out: '' };
    return { code: 1, out: 'unexpected' };
  };
  return { run, merged: () => calls.some((a) => a[1] === 'merge'), calls };
}

test('green, reviewed clean at the head commit, into develop with merge: all → merges, pinned to the head', async () => {
  const f = fake(); const r = await merge(f.run, '7', { mode: 'all' });
  assert.equal(r.ok, true, r.text);
  assert.ok(f.calls.find((a) => a[1] === 'merge').includes(SHA));
});
test('a red check refuses and names it', async () => {
  const f = fake({ checks: [{ name: 'harness checks', status: 'COMPLETED', conclusion: 'FAILURE' }] });
  const r = await merge(f.run, '7', { mode: 'all' });
  assert.equal(r.ok, false); assert.match(r.text, /harness checks/); assert.equal(f.merged(), false);
});
test('a running check refuses', async () => {
  const f = fake({ checks: [{ name: 'ci', status: 'IN_PROGRESS', conclusion: '' }] });
  assert.equal((await merge(f.run, '7', { mode: 'all' })).ok, false); assert.equal(f.merged(), false);
});
test('a review of an older commit, or none, refuses', async () => {
  for (const comment of [`${MARK}\n<!-- sha: 0000000 -->\nfindings: none`, null]) {
    const f = fake({ comment }); const r = await merge(f.run, '7', { mode: 'all' });
    assert.equal(r.ok, false); assert.match(r.text, /pr-review/); assert.equal(f.merged(), false);
  }
});
test('findings, a hold label, main, or develop without merge: all refuse', async () => {
  const cases = [[{ comment: `${MARK}\n<!-- sha: ${SHA} -->\nfindings: 2` }, 'all'], [{ labels: [{ name: 'hold' }] }, 'all'], [{ base: 'main' }, 'all'], [{}, 'auto']];
  for (const [o, mode] of cases) { const f = fake(o); assert.equal((await merge(f.run, '7', { mode })).ok, false); assert.equal(f.merged(), false); }
});

// Review of #107: the app's Build brings the base in before it merges, so the head moves past the reviewed commit.
// That keeps the review only when the merge is a clean merge of the base: nothing of its own rides inside it.
const OLD = '1111111aaaa', BASE = 'bbbbbbb2222';
const merged = [{ sha: OLD, parents: [{ sha: 'p0' }] }, { sha: SHA, parents: [{ sha: OLD }, { sha: BASE }] }];
const gitWith = (cleanTree, headTree) => (a) => a[0] === 'merge-tree' ? cleanTree : a[0] === 'rev-parse' ? headTree : null;
test('a review of an earlier commit covers the head when only a clean merge of the base came after it', async () => {
  const comment = `${MARK}\n<!-- sha: ${OLD} -->\nfindings: none`;
  const ok = fake({ comment, compare: merged });
  assert.equal((await merge(ok.run, '7', { mode: 'all', git: gitWith('t1', 't1') })).ok, true);
  const refuse = [
    [fake({ comment, compare: merged }), gitWith('t1', 't2')],                                                     // a conflict fix or hand edit inside the merge
    [fake({ comment, compare: merged, inBase: 'diverged' }), gitWith('t1', 't1')],                                 // another branch merged in, not the base
    [fake({ comment, compare: [merged[0], { sha: SHA, parents: [{ sha: OLD }] }] }), gitWith('t1', 't1')],         // a new commit of its own
    [fake({ comment, compare: merged }), () => null],                                                              // git can't tell: refuse
  ];
  for (const [f, git] of refuse) { assert.equal((await merge(f.run, '7', { mode: 'all', git })).ok, false); assert.equal(f.merged(), false); }
});
test('a person\'s press (byPerson) outranks findings, a hold and merge: person, but not a red check or main', async () => {
  for (const [o, mode] of [[{ comment: `${MARK}\n<!-- sha: ${SHA} -->\nfindings: 2` }, 'all'], [{ labels: [{ name: 'hold' }] }, 'all'], [{}, 'person'], [{ comment: null }, 'auto']]) {
    const f = fake(o); assert.equal((await merge(f.run, '7', { mode, byPerson: true })).ok, true, JSON.stringify(o));
  }
  for (const o of [{ checks: [{ name: 'ci', status: 'COMPLETED', conclusion: 'FAILURE' }] }, { base: 'main' }]) {
    const f = fake(o); assert.equal((await merge(f.run, '7', { mode: 'all', byPerson: true })).ok, false); assert.equal(f.merged(), false);
  }
});
