// H65 + H43 (Kimmo, 2026-12-15: "looks like the loop is missing reviewer agent for open PR and merge after
// acceptance"): a Build's pull request gets the Reviewer agent's report as one comment; a green one merges on
// its own when the Reviewer found nothing and nobody holds it; otherwise it waits for a person's Merge press.
// Real harness scripts (loop, ready, guard) and the fake agent on a practice repo, a fake gh; no model, no network.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as PR from '../../../template/harness/bin/pr-review.mjs';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-prmerge-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');

const SHA = 'a'.repeat(40);
const pr = (o = {}) => ({ number: 7, url: 'https://github.com/acme/shop/pull/7', state: 'OPEN', isDraft: false, headRefOid: SHA, headRefName: 'work/B1', baseRefName: 'sprint/01', labels: [], statusCheckRollup: [], ...o });

// ── the rule and the comment ───────────────────────────────────────────────────
test('merge rule: green, findings none, no hold, checks green → merge; anything else waits and says why', () => {
  assert.equal(PR.mergeCall({ info: pr(), findings: 'none', green: true }).call, 'merge');
  assert.equal(PR.mergeCall({ info: pr(), findings: '2', green: true }).call, 'wait');
  assert.match(PR.mergeCall({ info: pr(), findings: '2', green: true }).why, /found 2 things/);
  assert.equal(PR.mergeCall({ info: pr(), findings: null, green: true }).call, 'wait');
  assert.equal(PR.mergeCall({ info: pr({ labels: [{ name: 'hold' }] }), findings: 'none', green: true }).call, 'hold');
  assert.equal(PR.mergeCall({ info: pr(), findings: 'none', green: true, hold: true }).call, 'hold');
  assert.equal(PR.mergeCall({ info: pr({ statusCheckRollup: [{ name: 'gates', status: 'IN_PROGRESS' }] }), findings: 'none', green: true }).call, 'pending');
  const red = PR.mergeCall({ info: pr({ statusCheckRollup: [{ name: 'gates', status: 'COMPLETED', conclusion: 'FAILURE' }] }), findings: 'none', green: true });
  assert.equal(red.call, 'wait'); assert.match(red.why, /gates/);
  assert.equal(PR.mergeCall({ info: pr(), findings: 'none', green: true, mode: 'person' }).call, 'wait');   // the committed switch
  assert.equal(PR.mergeCall({ info: pr({ isDraft: true }), findings: 'none', green: true }).call, 'wait');
  assert.equal(PR.mergeCall({ info: null, findings: 'none', green: true }).call, 'wait');
  // Every git action is the agents' (Kimmo, 2026-12-16: "merging into develop should also be allowed for agents").
  // merge: "all" (Botracer's own autonomy.json) lets them merge like any other; "auto", the shipped default, still waits
  for (const b of ['develop', 'main', 'master']) assert.equal(PR.mergeCall({ info: pr({ baseRefName: b }), findings: 'none', green: true, mode: 'all' }).call, 'merge');
  for (const b of ['develop', 'main', 'master']) assert.equal(PR.mergeCall({ info: pr({ baseRefName: b }), findings: 'none', green: true }).call, 'wait');
  assert.equal(PR.mergeCall({ info: pr({ baseRefName: 'develop' }), findings: '2', green: true, mode: 'all' }).call, 'wait', 'findings still hold it');
  for (const b of ['develop', 'main', 'master']) assert.equal(PR.mergeCall({ info: pr({ baseRefName: b }), findings: 'none', green: true, mode: 'person' }).call, 'wait');
  assert.equal(PR.mergeCall({ info: pr({ baseRefName: 'develop' }), findings: 'none', green: true, byPerson: true }).call, 'merge');
  // A person's press is the acceptance: findings, hold and the switch no longer hold it; a red check still does.
  assert.equal(PR.mergeCall({ info: pr({ labels: [{ name: 'hold' }] }), findings: '2', green: true, mode: 'person', byPerson: true }).call, 'merge');
  assert.equal(PR.mergeCall({ info: pr({ statusCheckRollup: [{ context: 'ci', state: 'FAILURE' }] }), findings: 'none', green: true, byPerson: true }).call, 'wait');
});

test('a report cut short takes the loop\'s own count', async () => {
  const W2 = await import('../work.mjs');
  assert.equal(W2.reviewOf('loop: B1 done\n\nReview:\n## Findings\n1. cut her\n\nattempts: 1 of 3\nreview: findings 2 (R7)'), '## Findings\n1. cut her');
});

test('the comment is marked, names the commit, ends with the findings line, and blanks private names', () => {
  const body = PR.commentBody({ report: 'findings: 1\n## Findings\n1. Acme Secret Corp is named in a file.', sha: SHA });
  assert.ok(body.startsWith(PR.MARK));
  assert.equal(PR.reviewedSha(body), SHA);
  assert.equal(body.trim().split('\n').pop(), 'findings: 1');
  const { text, blanked } = PR.scrub(body, [/acme secret corp/i]);
  assert.equal(blanked, 1); assert.doesNotMatch(text, /Acme Secret/i); assert.match(text, /\[a private name\]/);
});

test('one comment per pull request: a new commit edits it, the same commit is not posted again', async () => {
  const calls = [];
  const run = (comments) => async (a) => { calls.push(a); return a[0] === 'api' && a[1] !== '-X' ? { code: 0, out: JSON.stringify(comments) } : { code: 0, out: '' }; };
  calls.length = 0;
  assert.equal((await PR.upsert(run([]), [], pr(), { report: 'ok\nfindings: none' })).state, 'new');
  assert.ok(calls.some((a) => a[0] === 'pr' && a[1] === 'comment'));
  calls.length = 0;
  const old = { id: 99, body: PR.commentBody({ report: 'findings: none', sha: 'b'.repeat(40) }) };
  assert.equal((await PR.upsert(run([old]), [], pr(), { report: 'findings: none' })).state, 'updated');
  assert.ok(calls.some((a) => a.includes('PATCH') && a.some((x) => /issues\/comments\/99$/.test(x))));
  assert.ok(!calls.some((a) => a[1] === 'comment'));
  calls.length = 0;
  const same = { id: 99, body: PR.commentBody({ report: 'findings: none', sha: SHA }) };
  assert.equal((await PR.upsert(run([same]), [], pr(), { report: 'findings: none' })).state, 'same');
  assert.ok(!calls.some((a) => a[1] === 'comment' || a.includes('PATCH')));
});

// ── a Build from the app ───────────────────────────────────────────────────────
async function ended(repo, id) {
  for (let t = 0; t < 600; t++) { const b = W.get({ path: repo, id }); if (b.status === 'ended') return b; await new Promise((r) => setTimeout(r, 200)); }
  throw new Error('the build did not end in 120 s');
}
const callsOf = (verb) => gh.calls().filter((c) => c.startsWith(`${verb.split(' ')[0]}\n${verb.split(' ')[1]}\n`));

test('a green Build with no findings gets the review comment and merges on its own', async () => {
  gh.reset(); gh.comments([]); gh.view(pr());
  const g = practiceRepo(path.join(base, 'work'), 'clean');
  const s = await W.start({ path: g.d, id: 'B1' }); assert.equal(s.ok, true, s.error);
  const b = await ended(g.d, 'B1');
  assert.equal(b.state, 'green', b.reason);
  const comment = callsOf('pr comment');
  assert.equal(comment.length, 1, gh.calls().join('\n'));
  assert.match(comment[0], /botracer-review/); assert.match(comment[0], /findings: none\s*$/);
  assert.equal(b.review.findings, 'none');
  assert.equal(callsOf('pr merge').length, 1);
  assert.equal(b.merge.state, 'merged', JSON.stringify(b.merge));
  // its branch is removed from the remote, as a merged pull request's is
  const ls = spawnSync('git', ['-C', g.d, 'ls-remote', '--heads', 'origin', 'work/B1'], { encoding: 'utf8' });
  assert.equal(ls.stdout.trim(), '');
});

// Kimmo, 2026-12-25 (a batch stopped on PRs 89 and 91): the base moved while this card built (a sibling card merged),
// GitHub still says "mergeable"; the base is brought in and pushed before the merge, not left for the merge to fail.
test('the base moved while it built: it is brought in before the merge, even when GitHub says mergeable', async () => {
  gh.reset(); gh.comments([]); gh.view(pr());
  const g = practiceRepo(path.join(base, 'work'), 'moved');
  const s = await W.start({ path: g.d, id: 'B1' }); assert.equal(s.ok, true, s.error);
  writeFileSync(path.join(g.d, 'SIBLING.md'), 'another card merged meanwhile\n');
  spawnSync('git', ['-C', g.d, 'add', 'SIBLING.md']); spawnSync('git', ['-C', g.d, 'commit', '-qm', 'a sibling card lands']);
  spawnSync('git', ['-C', g.d, 'push', '-q', 'origin', 'HEAD:main']);
  const sib = spawnSync('git', ['-C', g.d, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  const b = await ended(g.d, 'B1');
  assert.equal(b.state, 'green', b.reason);
  assert.equal(b.merge.state, 'merged', JSON.stringify(b.merge));
  const rec = W.get({ path: g.d, id: 'B1' });
  assert.equal(spawnSync('git', ['-C', rec.tree, 'merge-base', '--is-ancestor', sib, 'HEAD']).status, 0, 'the sibling commit was brought into the branch before the merge');
});

// Review of #92: after the base is brought in, an empty or old check list must not read green.
test('the base moved and the checks never start on the new commit: it waits instead of merging', async () => {
  gh.reset(); gh.comments([]); gh.view(pr({ statusCheckRollup: [{ name: 'gates', status: 'COMPLETED', conclusion: 'SUCCESS' }] }));
  process.env.BOTRACER_PR_POLL_MS = '50';
  try {
    const g = practiceRepo(path.join(base, 'work'), 'moved-nochecks');
    assert.equal((await W.start({ path: g.d, id: 'B1' })).ok, true);
    writeFileSync(path.join(g.d, 'SIBLING.md'), 'another card merged meanwhile\n');
    spawnSync('git', ['-C', g.d, 'add', 'SIBLING.md']); spawnSync('git', ['-C', g.d, 'commit', '-qm', 'a sibling card lands']);
    spawnSync('git', ['-C', g.d, 'push', '-q', 'origin', 'HEAD:main']);
    const b = await ended(g.d, 'B1');
    assert.equal(b.state, 'green', b.reason);
    assert.equal(callsOf('pr merge').length, 0, 'not merged on checks of the old commit');
    assert.equal(b.merge.state, 'waits'); assert.match(b.merge.why, /no check started on the new commit/);
  } finally { delete process.env.BOTRACER_PR_POLL_MS; }
});

test('a green Build with findings gets the comment and waits; the Merge press merges it', async () => {
  gh.reset(); gh.comments([]); gh.view(pr());
  process.env.FAKE_REVIEW = 'findings';
  try {
    const g = practiceRepo(path.join(base, 'work'), 'findings');
    assert.equal((await W.start({ path: g.d, id: 'B1' })).ok, true);
    const b = await ended(g.d, 'B1');
    assert.equal(b.state, 'green', b.reason);
    assert.match(callsOf('pr comment')[0] || '', /findings: 1\s*$/);
    assert.equal(callsOf('pr merge').length, 0);
    assert.equal(b.merge.state, 'waits'); assert.match(b.merge.why, /found 1 thing/);
    assert.equal(b.steps.at(-1).text, 'not merged yet');
    const m = await W.merge({ path: g.d, id: 'B1' });
    assert.equal(m.ok, true, m.error);
    assert.equal(callsOf('pr merge').length, 1);
    assert.equal(W.get({ path: g.d, id: 'B1' }).merge.state, 'merged');
  } finally { delete process.env.FAKE_REVIEW; }
});

test('Hold pressed while it builds: it ends green and waits instead of merging', async () => {
  gh.reset(); gh.comments([]); gh.view(pr());
  const g = practiceRepo(path.join(base, 'work'), 'held');
  assert.equal((await W.start({ path: g.d, id: 'B1' })).ok, true);
  assert.equal(W.hold({ path: g.d, id: 'B1', on: true }).ok, true);
  const b = await ended(g.d, 'B1');
  assert.equal(b.state, 'green', b.reason);
  assert.equal(callsOf('pr merge').length, 0);
  assert.equal(b.merge.state, 'held');
});

test('merge: "person" in autonomy.json: a clean green Build waits for the press', async () => {
  gh.reset(); gh.comments([]); gh.view(pr());
  const g = practiceRepo(path.join(base, 'work'), 'person');
  const au = path.join(g.d, 'harness/autonomy.json');
  const { readFileSync } = await import('node:fs');
  const a = JSON.parse(readFileSync(au, 'utf8')); a.merge = 'person'; writeFileSync(au, `${JSON.stringify(a, null, 2)}\n`);
  spawnSync('git', ['-C', g.d, 'commit', '-qam', 'merge: person'], { encoding: 'utf8' });
  spawnSync('git', ['-C', g.d, 'push', '-q', 'origin', 'main'], { encoding: 'utf8' });
  assert.equal((await W.start({ path: g.d, id: 'B1' })).ok, true);
  const b = await ended(g.d, 'B1');
  assert.equal(b.state, 'green', b.reason);
  assert.equal(callsOf('pr merge').length, 0);
  assert.equal(b.merge.state, 'waits'); assert.match(b.merge.why, /merge: person/);
});

test('a benchmark card (kind: benchmark) never merges on its own, even clean and green', async () => {
  gh.reset(); gh.comments([]); gh.view(pr());
  const g = practiceRepo(path.join(base, 'work'), 'bench');
  const { readFileSync } = await import('node:fs');
  const bl = path.join(g.d, 'backlog.md');
  writeFileSync(bl, readFileSync(bl, 'utf8').replace('## [ ] B1. Show free seats in a class (I1)\n', '## [ ] B1. Show free seats in a class (I1)\n- **kind**: benchmark (built again and again, never merged).\n'));
  spawnSync('git', ['-C', g.d, 'commit', '-qam', 'B1 is a benchmark'], { encoding: 'utf8' });
  spawnSync('git', ['-C', g.d, 'push', '-q', 'origin', 'main'], { encoding: 'utf8' });
  assert.equal((await W.start({ path: g.d, id: 'B1' })).ok, true);
  const b = await ended(g.d, 'B1');
  assert.equal(b.state, 'green', b.reason);
  assert.equal(callsOf('pr merge').length, 0);
  assert.equal(b.merge.state, 'held'); assert.match(b.merge.why, /benchmark/);
});

// ── conflicts with the base (Kimmo, 2026-12-15: "PR29/H50 has conflicts tho") ─────────────────────────────
async function heldWithFindings(name) {
  gh.reset(); gh.comments([]); gh.view(pr());
  process.env.FAKE_REVIEW = 'findings';
  try {
    const g = practiceRepo(path.join(base, 'work'), name);
    assert.equal((await W.start({ path: g.d, id: 'B1' })).ok, true);
    const b = await ended(g.d, 'B1');
    assert.equal(b.state, 'green', b.reason);
    return { g, rec: { ...W.get({ path: g.d, id: 'B1' }), repo: g.d } };
  } finally { delete process.env.FAKE_REVIEW; }
}
const onMain = (g, edit, msg) => {
  const { readFileSync } = require_fs; const bl = path.join(g.d, 'backlog.md');
  writeFileSync(bl, edit(readFileSync(bl, 'utf8')));
  spawnSync('git', ['-C', g.d, 'commit', '-qam', msg]); spawnSync('git', ['-C', g.d, 'push', '-q', 'origin', 'main']);
};
const require_fs = await import('node:fs');

test('the base took the same R number: both review cards kept, this one renumbered, pushed', async () => {
  const { g, rec } = await heldWithFindings('conflict-r');
  onMain(g, (t) => `${t.trimEnd()}\n\n## [ ] R1. Review findings on H1\n- **why**: another build's findings\n`, 'another build lands R1');
  const u = await W.updateFromBase(rec);
  assert.equal(u.ok, true, u.why);
  const bl = spawnSync('git', ['-C', g.d, 'show', 'origin/work/B1:backlog.md'], { encoding: 'utf8' }).stdout;
  assert.match(bl, /^## \[ \] R1\. Review findings on H1$/m);
  assert.match(bl, /^## \[ \] R2\. Review findings on B1$/m);
  assert.match(bl, /a session\n\n## \[ \] R/);
  assert.doesNotMatch(bl, /^(<<<<<<<|>>>>>>>)/m);
  assert.match(bl, /^## \[x\] B1\./m);
});

test('the base changed the same card: nothing is pushed, and it says which card', async () => {
  const { g, rec } = await heldWithFindings('conflict-card');
  const before = spawnSync('git', ['-C', g.d, 'rev-parse', 'origin/work/B1'], { encoding: 'utf8' }).stdout;
  onMain(g, (t) => t.replace('## [ ] B1. Show free seats in a class (I1)', '## [ ] B1. Show the free seats in a class (I1)'), 'B1 reworded');
  const u = await W.updateFromBase(rec);
  assert.equal(u.ok, false); assert.match(u.why, /card B1/);
  spawnSync('git', ['-C', g.d, 'fetch', '-q', 'origin']);
  assert.equal(spawnSync('git', ['-C', g.d, 'rev-parse', 'origin/work/B1'], { encoding: 'utf8' }).stdout, before);
  assert.equal(spawnSync('git', ['-C', rec.tree, 'status', '--porcelain'], { encoding: 'utf8' }).stdout, '');
});

// A conflict in a code file (H92, Kimmo, 2026-12-21: "why couldn't the session resolve the collision?"): the
// agent named in harness/autonomy.json resolves it; the result is checked (no marker left, a script still parses)
// before it is committed and pushed. CI and the merge rules still gate it after.
function codeConflict(g, rec, resolver, { baseAlso } = {}) {
  const f = 'src/booking/capacity.ts';
  writeFileSync(path.join(rec.tree, f), 'export function isFull(capacity: number, booked: number): boolean {\n  return booked >= capacity; // branch\n}\n');
  spawnSync('git', ['-C', rec.tree, 'commit', '-qam', 'branch edits capacity']);
  spawnSync('git', ['-C', rec.tree, 'push', '-q', 'origin', `HEAD:refs/heads/${rec.branch}`]);
  writeFileSync(path.join(g.d, f), 'export function isFull(capacity: number, booked: number): boolean {\n  return booked >= capacity; // base\n}\n');
  if (baseAlso) { writeFileSync(path.join(g.d, baseAlso), 'from the base\n'); spawnSync('git', ['-C', g.d, 'add', baseAlso]); }
  spawnSync('git', ['-C', g.d, 'commit', '-qam', 'base edits capacity']); spawnSync('git', ['-C', g.d, 'push', '-q', 'origin', 'main']);
  const script = path.join(g.scratch, 'resolver.sh'); writeFileSync(script, `#!/bin/bash\necho "$LOOP_STEP" > "${g.scratch}/resolve-step"\n${resolver}\n`);
  const a = path.join(rec.tree, 'harness/autonomy.json'); const j = JSON.parse(require_fs.readFileSync(a, 'utf8'));
  writeFileSync(a, JSON.stringify({ ...j, agent: ['bash', script] }));
  return f;
}
test('a code file conflicts with the base: the agent resolves it, it is checked, committed and pushed', async () => {
  const { g, rec } = await heldWithFindings('conflict-code');
  const f = codeConflict(g, rec, `perl -0pi -e 's/^<<<<<<< .*\\n//mg; s/^=======\\n//mg; s/^>>>>>>> .*\\n//mg' src/booking/capacity.ts`);
  const u = await W.updateFromBase(rec);
  assert.equal(u.ok, true, u.why);
  assert.equal(require_fs.readFileSync(path.join(g.scratch, 'resolve-step'), 'utf8').trim(), 'resolve');
  const t = spawnSync('git', ['-C', g.d, 'show', `origin/${rec.branch}:${f}`], { encoding: 'utf8' }).stdout;
  assert.match(t, /\/\/ branch/); assert.match(t, /\/\/ base/); assert.doesNotMatch(t, /^(<<<<<<<|>>>>>>>)/m);
  assert.match(u.resolved.join(','), /capacity\.ts/);
  assert.equal(u.conflicted, true, 'a fixed conflict is flagged, so the Reviewer reads the fix before the merge (H98)');
});
test('the agent leaves a conflict marker: the merge is undone, nothing is pushed, and it names the file', async () => {
  const { g, rec } = await heldWithFindings('conflict-code-bad');
  codeConflict(g, rec, 'true');
  const before = spawnSync('git', ['-C', g.d, 'ls-remote', 'origin', rec.branch], { encoding: 'utf8' }).stdout;
  const u = await W.updateFromBase(rec);
  assert.equal(u.ok, false); assert.match(u.why, /capacity\.ts/); assert.match(u.why, /marker/);
  assert.equal(spawnSync('git', ['-C', g.d, 'ls-remote', 'origin', rec.branch], { encoding: 'utf8' }).stdout, before);
  assert.doesNotMatch(spawnSync('git', ['-C', rec.tree, 'status', '--porcelain'], { encoding: 'utf8' }).stdout, /^(UU|AA) /m);
});

test('the agent commits the merge itself, edits a file the base brought in cleanly, or stages another file: undone to where it began, nothing pushed', async () => {
  for (const [name, resolver, said, opts] of [['conflict-code-commit', "perl -0pi -e 's/^(<<<<<<<|=======|>>>>>>>).*\\n//mg' src/booking/capacity.ts && git commit -qam x", /ended the merge/],
    ['conflict-code-clean', "perl -0pi -e 's/^(<<<<<<<|=======|>>>>>>>).*\\n//mg' src/booking/capacity.ts && echo agent >> notes.md && git add notes.md", /also changed notes\.md/, { baseAlso: 'notes.md' }],
    ['conflict-code-extra', "perl -0pi -e 's/^(<<<<<<<|=======|>>>>>>>).*\\n//mg' src/booking/capacity.ts && echo x > extra.txt && git add extra.txt", /also changed extra\.txt/]]) {
    const { g, rec } = await heldWithFindings(name);
    codeConflict(g, rec, resolver, opts);
    const head = spawnSync('git', ['-C', rec.tree, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout;
    const before = spawnSync('git', ['-C', g.d, 'ls-remote', 'origin', rec.branch], { encoding: 'utf8' }).stdout;
    const u = await W.updateFromBase(rec);
    assert.equal(u.ok, false, name); assert.match(u.why, said);
    assert.equal(spawnSync('git', ['-C', rec.tree, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout, head, name);
    assert.equal(spawnSync('git', ['-C', g.d, 'ls-remote', 'origin', rec.branch], { encoding: 'utf8' }).stdout, before, name);
  }
});

// ── the review is a gate (Kimmo, 2026-12-15: "if reviewer doesn't accept the loop should make the changes and call
// review again until it's approved"; "the review agent can block/approve and should and must") ───────────────
async function buildWith(name, env) {
  gh.reset(); gh.comments([]); gh.view(pr());
  Object.assign(process.env, env);
  try {
    const g = practiceRepo(path.join(base, 'work'), name);
    assert.equal((await W.start({ path: g.d, id: 'B1' })).ok, true);
    const b = await ended(g.d, 'B1');
    const log = spawnSync('git', ['-C', g.d, 'log', '--format=%s', 'main..work/B1'], { encoding: 'utf8' }).stdout;
    return { g, b, log };
  } catch (e) { throw e; } finally { for (const k of Object.keys(env)) delete process.env[k]; }
}

test('findings, then a fix round, then a clean review: approved and merged', async () => {
  const { b, log } = await buildWith('round-ok', { FAKE_REVIEW: 'findings-once' });
  assert.equal(b.state, 'green', b.reason);
  assert.match(log, /loop: B1: review fixes \(round 1\)/);
  assert.match(b.reason, /review: findings none, after 1 fix round/);
  assert.ok(b.steps.some((s) => /fixing the review's findings \(round 1 of 2\)/.test(s.text)));
  assert.equal(b.merge.state, 'merged', JSON.stringify(b.merge));
});

test('findings that stand after every round block the merge, with the rounds said', async () => {
  const { b, log } = await buildWith('round-stand', { FAKE_REVIEW: 'findings' });
  assert.equal(b.state, 'green', b.reason);
  assert.equal((log.match(/review fixes/g) || []).length, 2);
  assert.match(b.reason, /review: findings 1 \(R1\), after 2 fix rounds/);
  assert.equal(b.merge.state, 'waits');
  assert.equal(callsOf('pr merge').length, 0);
});

test('a fix that breaks the item\'s tests is thrown away and the rounds end', async () => {
  const { b, log } = await buildWith('round-break', { FAKE_REVIEW: 'findings', FAKE_FIX: 'break' });
  assert.equal(b.state, 'green', b.reason);
  assert.doesNotMatch(log, /review fixes/);
  assert.match(b.reason, /after 1 fix round \(round 1: the fix broke the item's tests, so it was thrown away\)/);
  assert.equal(b.merge.state, 'waits');
});

test('a finding the agent can\'t fix by changing files ends the rounds at once', async () => {
  const { b } = await buildWith('round-cannot', { FAKE_REVIEW: 'findings', FAKE_FIX: 'cannot' });
  assert.match(b.reason, /after 1 fix round \(round 1: nothing the agent could fix by changing files\)/);
  assert.equal(b.merge.state, 'waits');
});

test('the Work card never says a person must merge; it says why it is not merged and offers Merge now', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(path.join(import.meta.dirname, '..', 'index.html'), 'utf8');
  const work = readFileSync(path.join(import.meta.dirname, '..', 'work.mjs'), 'utf8');
  assert.doesNotMatch(html, /Waits for you to merge/i, 'agents merge here: the card says why it is not merged yet');
  assert.doesNotMatch(work, /waits for you to merge/i);
  assert.match(html, /Not merged yet\./);
  assert.match(html, />Merge now</);
});

// H98 (Kimmo, 2026-12-26): the merge script refused (the review was of an older commit) and the card read
// "merged on its own", the plan's line written over the script's reason.
test('a refused merge keeps the merge script\'s reason; a merged one keeps the plan\'s', () => {
  const call = { call: 'merge', why: 'Green, the Reviewer found nothing, no hold: merged on its own.' };
  const no = W.mergeOutcome(call, { state: 'waits', why: 'Refused: #113 not merged (wait): the Reviewer has not reviewed commit 3715c11' });
  assert.equal(no.state, 'waits'); assert.match(no.why, /has not reviewed commit 3715c11/);
  const yes = W.mergeOutcome(call, { state: 'merged', at: 1 });
  assert.equal(yes.state, 'merged'); assert.match(yes.why, /merged on its own/);
});

// Review of #113: the Reviewer reads a conflict fix only once GitHub shows that commit as the pull request's head,
// and its findings count only for that exact commit.
test('re-review of a conflict fix: waits for GitHub to show the new head, then takes the review of that commit', async () => {
  const { g, rec } = await heldWithFindings('rereview');
  const head = spawnSync('git', ['-C', rec.tree, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  require_fs.mkdirSync(path.join(rec.tree, 'harness/bin'), { recursive: true });
  writeFileSync(path.join(rec.tree, 'harness/bin/pr-review.mjs'), `import { appendFileSync } from 'node:fs';\nappendFileSync(${JSON.stringify(path.join(g.scratch, 'reviewed'))}, 'x');\n`);
  const comment = (sha, f) => [{ id: 1, body: `<!-- botracer-review -->\n<!-- sha: ${sha} -->\nreport\nfindings: ${f}` }];
  process.env.BOTRACER_PR_POLL_MS = '20';
  try {
    // late: GitHub keeps the old head, so nothing is reviewed and it waits, saying why
    gh.view(pr({ headRefOid: SHA })); gh.comments(comment(SHA, 'none'));
    const late = await W.reReview({ ...rec, steps: [] }, 'acme/shop');
    assert.equal(late.findings, null); assert.match(late.why, /did not show the conflict fix/);
    assert.equal(require_fs.existsSync(path.join(g.scratch, 'reviewed')), false, 'the Reviewer is not run on the old head');
    // normal: GitHub shows the new head and the comment names it
    gh.view(pr({ headRefOid: head })); gh.comments(comment(head, 'none'));
    const ok = await W.reReview({ ...rec, steps: [] }, 'acme/shop');
    assert.equal(ok.findings, 'none', ok.why); assert.equal(require_fs.readFileSync(path.join(g.scratch, 'reviewed'), 'utf8'), 'x');
    // a comment still about the old commit is no review of the fix
    gh.comments(comment(SHA, 'none'));
    const stale = await W.reReview({ ...rec, steps: [] }, 'acme/shop');
    assert.equal(stale.findings, null); assert.match(stale.why, /could not review the conflict fix/);
  } finally { delete process.env.BOTRACER_PR_POLL_MS; }
});
