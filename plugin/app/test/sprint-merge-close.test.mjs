// H51 (Kimmo, 2026-12-12: "maybe sprint needs a close button that really merges to dev and closes everything and
// informs if there's anything left to decide"). Work's sprint block gets Close sprint (the sprint close as today:
// review, retro, demo, proposed lessons); once Kimmo has accepted the review, the same block offers Merge and
// close, and that press is Kimmo's merge (LOOP-DEV rule 3):
//   1 sprint/NN up to date with GitHub (the full checks run as CI on the pull request, 2026-12-16)   2 sprint/NN into develop through a pull request with green CI
//   3 open pull requests into sprint/NN pointed at sprint/NN+1 (or develop with no next plan)
//   4 sprint/NN+1 made from develop when its plan is confirmed   5 tidy (H49, H50)
//   6 sprint/NN deleted locally and on GitHub   7 a Left to decide list of what still waits on Kimmo.
// A step that fails stops the close there and says which, with the earlier steps kept.
//
// The contract these tests pin (plugin/app/work.mjs):
//   closeState({ path }) → { n, press: 'close' | 'wait' | 'merge' | …, why }
//       'close' while the sprint has no review yet (the press starts the sprint close as today);
//       never 'merge' until the review shows Kimmo's acceptance; 'merge' once it does and sprint/NN still exists.
//   mergeAndClose({ path, n }) → { ok, steps: [{ step, ok, text }], failed?: string, why?: string,
//                                  left: [{ what, … }] }
// A scratch repo with a bare remote under a github.com/ folder and a fake gh that keeps pull requests in a
// state file and really merges on the bare remote. No model, no network.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'botracer-mergeclose-')));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');

// ── a fake gh: pull requests in <dir>/state.json, every call logged in <dir>/calls ──────────────────────────────
const GH = String.raw`
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
const DIR = process.env.FAKE_GH_DIR || path.dirname(new URL(import.meta.url).pathname);
const a = process.argv.slice(2);
appendFileSync(path.join(DIR, 'calls'), a.join('\n') + '\n---\n');
const S = JSON.parse(readFileSync(path.join(DIR, 'state.json'), 'utf8'));
const save = () => writeFileSync(path.join(DIR, 'state.json'), JSON.stringify(S, null, 2));
const opt = (...names) => { for (const n of names) { const i = a.indexOf(n); if (i >= 0) return a[i + 1]; const eq = a.find((x) => x.startsWith(n + '=')); if (eq) return eq.slice(n.length + 1); } return undefined; };
const git = (...x) => spawnSync('git', x, { encoding: 'utf8' });
const shape = (p) => ({ ...p, url: 'https://github.com/acme/shop/pull/' + p.number, isDraft: false, title: p.title || 'pr ' + p.number,
  mergeable: 'MERGEABLE', mergeStateStatus: S.ci === 'red' ? 'BLOCKED' : 'CLEAN', headRefOid: 'a'.repeat(40),
  statusCheckRollup: [{ __typename: 'CheckRun', name: 'gates', status: 'COMPLETED', conclusion: S.ci === 'red' ? 'FAILURE' : 'SUCCESS' }] });
const pick = (sel) => {
  if (sel === undefined || sel.startsWith('-')) return null;
  const n = /(\d+)$/.exec(sel)?.[1];
  return S.prs.find((p) => (/^\d+$/.test(sel) || /\/pull\/\d+$/.test(sel)) ? String(p.number) === n : p.headRefName === sel && p.state === 'OPEN') || null;
};
const out = (x) => { process.stdout.write(typeof x === 'string' ? x : JSON.stringify(x)); process.stdout.write('\n'); };
const [c1, c2] = a;
function mergeOnRemote(p) {
  const tmp = mkdtempSync(path.join(tmpdir(), 'fakegh-merge-'));
  const r = (...x) => { const y = spawnSync('git', ['-C', tmp, ...x], { encoding: 'utf8' }); if (y.status !== 0) throw new Error(y.stderr); return y.stdout; };
  git('clone', '-q', S.remote, tmp);
  r('config', 'user.email', 'gh@example.com'); r('config', 'user.name', 'gh');
  r('checkout', '-q', p.baseRefName);
  r('merge', '-q', '--no-ff', '-m', 'Merge pull request #' + p.number + ' from acme/' + p.headRefName, 'origin/' + p.headRefName);
  r('push', '-q', 'origin', p.baseRefName);
  rmSync(tmp, { recursive: true, force: true });
}
if (c1 === 'pr' && c2 === 'list') {
  const st = (opt('--state', '-s') || 'open').toUpperCase();
  let l = S.prs.filter((p) => st === 'ALL' || p.state === st);
  const b = opt('--base', '-B'); if (b) l = l.filter((p) => p.baseRefName === b);
  const h = opt('--head', '-H'); if (h) l = l.filter((p) => p.headRefName === h);
  out(l.map(shape));
} else if (c1 === 'pr' && c2 === 'create') {
  const b = opt('--base', '-B'); const h = opt('--head', '-H');
  if (S.prs.some((p) => p.state === 'OPEN' && p.baseRefName === b && p.headRefName === h)) { process.stderr.write('a pull request for branch "' + h + '" into branch "' + b + '" already exists\n'); process.exit(1); }
  const p = { number: S.next++, title: opt('--title', '-t') || h, baseRefName: b, headRefName: h, state: 'OPEN' };
  S.prs.push(p); save(); out('https://github.com/acme/shop/pull/' + p.number);
} else if (c1 === 'pr' && c2 === 'view') {
  const p = pick(a[2]); if (!p) { process.stderr.write('no pull requests found\n'); process.exit(1); }
  out(a.includes('--json') ? shape(p) : shape(p).url);
} else if (c1 === 'pr' && c2 === 'checks') {
  const p = pick(a[2]); if (!p) { process.stderr.write('no pull requests found\n'); process.exit(1); }
  if (a.includes('--json')) out([{ name: 'gates', state: S.ci === 'red' ? 'FAILURE' : 'SUCCESS', bucket: S.ci === 'red' ? 'fail' : 'pass', link: '' }]);
  else out('gates\t' + (S.ci === 'red' ? 'fail' : 'pass') + '\t1m\thttps://github.com/acme/shop/actions/runs/1');
  process.exit(S.ci === 'red' ? 1 : 0);
} else if (c1 === 'pr' && c2 === 'merge') {
  const p = pick(a[2]); if (!p) { process.stderr.write('no pull requests found\n'); process.exit(1); }
  if (S.ci === 'red') { process.stderr.write('X Pull request #' + p.number + ' is not mergeable: the base branch policy prohibits the merge.\n'); process.exit(1); }
  mergeOnRemote(p); p.state = 'MERGED';
  if (a.includes('--delete-branch') || a.includes('-d')) git('--git-dir', S.remote, 'branch', '-D', p.headRefName);
  save(); out('Merged pull request #' + p.number);
} else if (c1 === 'pr' && c2 === 'edit') {
  const p = pick(a[2]); if (!p) { process.stderr.write('no pull requests found\n'); process.exit(1); }
  const b = opt('--base', '-B'); if (b) p.baseRefName = b; save(); out(shape(p).url);
} else if (c1 === 'pr' && c2 === 'close') {
  const p = pick(a[2]); if (p) { p.state = 'CLOSED'; save(); }
} else if (c1 === 'api') {
  const method = (opt('-X', '--method') || 'GET').toUpperCase();
  const route = a.slice(1).find((x) => /^\/?repos\//.test(x)) || '';
  const fields = Object.fromEntries(a.filter((x, i) => ['-f', '-F', '--field', '--raw-field'].includes(a[i - 1])).map((x) => x.split('=')));
  const pr = /pulls\/(\d+)$/.exec(route); const ref = /git\/refs\/heads\/(.+)$/.exec(route);
  if (pr && method === 'PATCH') { const p = S.prs.find((q) => String(q.number) === pr[1]); if (p && fields.base) p.baseRefName = fields.base; if (p && fields.state === 'closed') p.state = 'CLOSED'; save(); out(p ? shape(p) : {}); }
  else if (pr) { const p = S.prs.find((q) => String(q.number) === pr[1]); out(p ? { ...shape(p), base: { ref: p.baseRefName }, head: { ref: p.headRefName } } : {}); }
  else if (ref && method === 'DELETE') { git('--git-dir', S.remote, 'branch', '-D', decodeURIComponent(ref[1])); }
  else if (/\/pulls(\?|$)/.test(route)) out(S.prs.filter((p) => p.state === 'OPEN').map((p) => ({ ...shape(p), base: { ref: p.baseRefName }, head: { ref: p.headRefName } })));
  else out([]);
} else if (c1 === 'auth') { out('Logged in to github.com'); }
`;
const ghDir = path.join(base, 'gh'); mkdirSync(path.join(ghDir, 'bin'), { recursive: true });
writeFileSync(path.join(ghDir, 'gh.mjs'), GH);
writeFileSync(path.join(ghDir, 'bin', 'gh'), `#!/bin/sh\nFAKE_GH_DIR="${ghDir}" exec "${process.execPath}" "${path.join(ghDir, 'gh.mjs')}" "$@"\n`, { mode: 0o755 });
process.env.PATH = `${path.join(ghDir, 'bin')}${path.delimiter}${process.env.PATH}`;
const gh = {
  set: (s) => { writeFileSync(path.join(ghDir, 'state.json'), JSON.stringify(s, null, 2)); rmSync(path.join(ghDir, 'calls'), { force: true }); },
  state: () => JSON.parse(readFileSync(path.join(ghDir, 'state.json'), 'utf8')),
  calls: () => (existsSync(path.join(ghDir, 'calls')) ? readFileSync(path.join(ghDir, 'calls'), 'utf8').split('---\n').filter(Boolean) : []),
};
const called = (verb) => gh.calls().filter((c) => c.startsWith(`${verb.split(' ').join('\n')}\n`));

const W = await import('../work.mjs');

// ── the scratch repo ───────────────────────────────────────────────────────────────────────────────────────────
// develop on the remote; sprint/11 (its plan, an accepted or not-yet-accepted review, the next plan for 12 and a
// feature commit) on the remote and checked out; work/H9 with pull request #21 aimed at sprint/11; a local fix/old
// already in develop (a leftover tidy clears). Sprint 11's review has one *Kimmo's part* point not answered.
const UNANSWERED = 'Pick the badge colour for the close card';
const planOf = (n, confirmed = true) => `# Sprint ${n} plan\n\n> Sprint branch \`sprint/${n}\`.\n\n\`\`\`\nconfirmedBy: ${confirmed ? 'Kimmo' : '(not confirmed)'}\n\`\`\`\n\n## Sprint goal\n\n**Sprint ${n} goal.**\n\n## Items\n\n| S${n}-1 | H${n} | **Item ${n}** | must | a session | x |\n\n## Kimmo's part\n\n1. Confirm the plan: done.\n${n === 11 ? `2. ${UNANSWERED}.\n` : ''}`;
const REVIEW = { none: null, drafted: "# Sprint 11 review\n\n| Item | State | What shows it | PM decisions in it | Accepted? |\n|---|---|---|---|---|\n| S11-1 | done | a test | none | |\n\n> **Accepted?** is Kimmo's to fill.\n\n## Kimmo's part\n\n1. Confirm the plan: done.\n2. " + UNANSWERED + ': not answered.\n',
  accepted: "# Sprint 11 review\n\n> **Accepted?** Kimmo accepted every item, 2026-12-15.\n\n| Item | State | What shows it | PM decisions in it | Accepted? |\n|---|---|---|---|---|\n| S11-1 | done | a test | none | yes |\n\n## Kimmo's part\n\n1. Confirm the plan: done.\n2. " + UNANSWERED + ': not answered.\n' };

function scratch(name, { review = 'accepted', next = true, checkRed = false } = {}) {
  const top = path.join(base, name); const d = path.join(top, 'repo'); const remote = path.join(top, 'github.com', 'acme', 'shop.git');
  const redFile = path.join(top, 'check-red');
  mkdirSync(d, { recursive: true }); mkdirSync(remote, { recursive: true });
  spawnSync('git', ['init', '-q', '--bare', '-b', 'develop', remote]);
  const g = (...a) => { const r = spawnSync('git', ['-C', d, ...a], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
  const w = (f, t) => { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), t); };
  g('init', '-q', '-b', 'develop'); g('config', 'user.email', 't@example.com'); g('config', 'user.name', 't');
  g('remote', 'add', 'origin', remote);
  w('.gitignore', 'logs/\nnode_modules/\n');
  w('harness/bin/check.mjs', `import { existsSync } from 'node:fs';\nif (existsSync(${JSON.stringify(redFile)})) { console.log('RED tests: 1 failing'); process.exit(1); }\nconsole.log('check: all green');\n`);
  w('harness/bin/tripwire.mjs', "console.log('tripwire: nothing tripped');\n");
  for (const f of ['tidy.mjs', 'backlog.mjs']) { mkdirSync(path.join(d, 'harness/bin'), { recursive: true }); copyFileSync(path.join(SHIP, f), path.join(d, 'harness/bin', f)); }
  w('harness/autonomy.json', `${JSON.stringify({ level: 1, base: 'develop', paused: true }, null, 2)}\n`);
  w('harness/ready.json', `${JSON.stringify({ tools: ['git', 'node'], remote: 'origin', base: 'develop' }, null, 2)}\n`);
  w('backlog.md', '# Backlog\n\n# Build\n\n## [x] H11. Item 11\n- **who**: a session\n\n## [ ] H9. A card in its own pull request\n- **who**: a session\n\n## [ ] H12. Item 12\n- **who**: a session\n');
  w('loop/QUESTIONS.md', '# Questions\n\n## Open\n\n## Answered\n');
  g('add', '-A'); g('commit', '-qm', 'install'); g('push', '-q', 'origin', 'develop');
  g('branch', 'fix/old');                                              // already in develop: a leftover tidy clears
  g('checkout', '-q', '-b', 'sprint/11');
  w('loop/sprints/11/plan.md', planOf(11));
  if (next) w('loop/sprints/12/plan.md', planOf(12));
  w('src/feature.txt', 'built in sprint 11\n');
  g('add', '-A'); g('commit', '-qm', 'sprint 11 work');
  if (REVIEW[review]) { w('loop/sprints/11/review.md', REVIEW[review]); w('loop/sprints/11/retro.md', '# Sprint 11 retro\n'); g('add', '-A'); g('commit', '-qm', 'sprint-close: sprint 11 review and retro drafted'); }
  g('push', '-q', 'origin', 'sprint/11');
  g('checkout', '-q', '-b', 'work/H9'); w('src/h9.txt', 'H9\n'); g('add', '-A'); g('commit', '-qm', 'H9: half done'); g('push', '-q', 'origin', 'work/H9');
  g('checkout', '-q', 'sprint/11');
  if (checkRed) writeFileSync(redFile, '');
  gh.set({ remote, next: 30, ci: 'green', prs: [{ number: 21, title: 'H9: a card in its own pull request', baseRefName: 'sprint/11', headRefName: 'work/H9', state: 'OPEN' }] });
  const onRemote = () => spawnSync('git', ['--git-dir', remote, 'for-each-ref', '--format=%(refname:short) %(objectname)', 'refs/heads'], { encoding: 'utf8' }).stdout.trim().split('\n').filter(Boolean).sort();
  const remoteBranches = () => onRemote().map((l) => l.split(' ')[0]);
  const local = () => g('branch', '--format=%(refname:short)').split('\n').filter(Boolean).sort();
  const inDevelop = (sha) => spawnSync('git', ['--git-dir', remote, 'merge-base', '--is-ancestor', sha, 'develop']).status === 0;
  const remoteFile = (branch, f) => spawnSync('git', ['--git-dir', remote, 'show', `${branch}:${f}`], { encoding: 'utf8' }).stdout;
  return { d, g, remote, redFile, sprintSha: g('rev-parse', 'sprint/11'), onRemote, remoteBranches, local, inDevelop, remoteFile };
}
const texts = (left) => (left || []).map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join('\n');

test('the app exports closeState and mergeAndClose', () => {
  assert.equal(typeof W.closeState, 'function', 'work.mjs exports closeState({ path })');
  assert.equal(typeof W.mergeAndClose, 'function', 'work.mjs exports mergeAndClose({ path, n })');
});

// ── AC3 ────────────────────────────────────────────────────────────────────────────────────────────────────────
test('AC3: Close sprint first; Merge and close stays off until the review shows Kimmo\'s acceptance', async () => {
  const s0 = scratch('ac3-none', { review: 'none' });
  const c0 = await W.closeState({ path: s0.d });
  assert.equal(c0.n, 11); assert.equal(c0.press, 'close', JSON.stringify(c0));

  const s1 = scratch('ac3-drafted', { review: 'drafted' });
  const c1 = await W.closeState({ path: s1.d });
  assert.equal(c1.n, 11); assert.notEqual(c1.press, 'merge', JSON.stringify(c1));
  assert.ok(c1.why, 'it says why Merge and close is off');
  // pressed anyway (an old page, a direct call): refused, nothing touched
  const before = s1.onRemote();
  const r = await W.mergeAndClose({ path: s1.d, n: 11 });
  assert.equal(r.ok, false);
  assert.match(`${r.why || ''} ${r.failed || ''}`, /accept/i);
  assert.deepEqual(s1.onRemote(), before);
  assert.ok(s1.local().includes('sprint/11'));
  assert.equal(called('pr merge').length + called('pr create').length + called('pr edit').length, 0, gh.calls().join('\n'));

  const s2 = scratch('ac3-accepted', { review: 'accepted' });
  const c2 = await W.closeState({ path: s2.d });
  assert.equal(c2.n, 11); assert.equal(c2.press, 'merge', JSON.stringify(c2));
});

// ── AC1 ────────────────────────────────────────────────────────────────────────────────────────────────────────
test('AC1: Merge and close merges into develop, moves the open pull request to sprint/12, deletes sprint/11 and lists what is left', async () => {
  const s = scratch('ac1', { review: 'accepted', next: true });
  assert.deepEqual(s.remoteBranches(), ['develop', 'sprint/11', 'work/H9']);
  const r = await W.mergeAndClose({ path: s.d, n: 11 });
  assert.equal(r.ok, true, `${r.failed || ''} ${r.why || ''}\n${JSON.stringify(r.steps, null, 1)}\n${gh.calls().join('\n')}`);

  // (2) develop on the remote contains the sprint, through a pull request from sprint/11 into develop
  assert.ok(s.inDevelop(s.sprintSha), 'remote develop contains sprint/11');
  assert.match(s.remoteFile('develop', 'src/feature.txt'), /built in sprint 11/);
  const intoDevelop = gh.state().prs.filter((p) => p.headRefName === 'sprint/11' && p.baseRefName === 'develop');
  assert.equal(intoDevelop.length, 1, 'one pull request sprint/11 → develop');
  assert.equal(intoDevelop[0].state, 'MERGED');
  // (4) sprint/12 made from develop, on the remote
  assert.ok(s.remoteBranches().includes('sprint/12'), `sprint/12 on the remote: ${s.remoteBranches()}`);
  assert.ok(spawnSync('git', ['--git-dir', s.remote, 'merge-base', '--is-ancestor', s.sprintSha, 'sprint/12']).status === 0, 'sprint/12 is made from the merged develop');
  // (3) the open pull request now aims at sprint/12, still open
  const h9 = gh.state().prs.find((p) => p.number === 21);
  assert.equal(h9.state, 'OPEN'); assert.equal(h9.baseRefName, 'sprint/12');
  assert.ok(s.remoteBranches().includes('work/H9'), 'work/H9 is not touched');
  // (6) sprint/11 gone, here and on GitHub
  assert.ok(!s.remoteBranches().includes('sprint/11'), `sprint/11 gone from the remote: ${s.remoteBranches()}`);
  assert.ok(!s.local().includes('sprint/11'), `sprint/11 gone locally: ${s.local()}`);
  // (5) tidy ran: the merged leftover is cleared
  assert.ok(!s.local().includes('fix/old'), `tidy cleared fix/old: ${s.local()}`);
  // (7) Left to decide names the unanswered point, and nothing was decided for Kimmo
  assert.ok(Array.isArray(r.left), 'a Left to decide list');
  assert.match(texts(r.left), /badge colour/i, `the unanswered point is listed:\n${texts(r.left)}`);
  assert.match(s.remoteFile('develop', 'loop/sprints/11/review.md'), new RegExp(`${UNANSWERED}: not answered`), 'the point is left as it was');
  // the steps are said, each with how it went
  assert.ok(Array.isArray(r.steps) && r.steps.length >= 6, JSON.stringify(r.steps));
  for (const x of r.steps) assert.equal(x.ok, true, JSON.stringify(x));
});

test('no next plan: the open pull request is pointed at develop, and no sprint/12 is made', async () => {
  const s = scratch('no-next', { review: 'accepted', next: false });
  const r = await W.mergeAndClose({ path: s.d, n: 11 });
  assert.equal(r.ok, true, `${r.failed || ''} ${r.why || ''}\n${gh.calls().join('\n')}`);
  assert.ok(s.inDevelop(s.sprintSha));
  assert.equal(gh.state().prs.find((p) => p.number === 21).baseRefName, 'develop');
  assert.ok(!s.remoteBranches().includes('sprint/12'));
  assert.ok(!s.remoteBranches().includes('sprint/11'));
});

// ── AC2 ────────────────────────────────────────────────────────────────────────────────────────────────────────
// 2026-12-16: the close no longer runs the full check itself. Its first press (Sprint 11, 2026-12-15 15:18) stopped
// there on a part that timed out, and CI on the pull request into develop runs the same check.mjs and tripwire.
test('the close runs no check of its own: a check that would be red here does not stop it, CI on the pull request is the gate', async () => {
  const s = scratch('red-check', { review: 'accepted', checkRed: true });
  const r = await W.mergeAndClose({ path: s.d, n: 11 });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(s.inDevelop(s.sprintSha), 'develop has the sprint');
  assert.match((r.steps || []).find((x) => x.step === 'check')?.text || '', /CI/, 'the check step says CI does it');
});

// A stopped close is kept, so the page still says where it stopped after a reload (2026-12-16: the stop was only
// in the open page, and the next view showed the button as if it had never been pressed).
test('a stopped close is kept and closeState returns it', async () => {
  const s = scratch('kept', { review: 'accepted' });
  const st = gh.state(); st.ci = 'red'; writeFileSync(path.join(ghDir, 'state.json'), JSON.stringify(st));
  const r = await W.mergeAndClose({ path: s.d, n: 11 });
  assert.equal(r.ok, false);
  const cs = await W.closeState({ path: s.d });
  assert.equal(cs.press, 'merge');
  assert.equal(cs.last?.ok, false, JSON.stringify(cs));
  assert.equal(cs.last?.failed, r.failed);
  assert.ok(cs.last?.at, 'it says when');
});

test('AC2: a red CI on the pull request into develop stops before the merge, says so, and changes nothing', async () => {
  const s = scratch('red-ci', { review: 'accepted' });
  const st = gh.state(); st.ci = 'red'; writeFileSync(path.join(ghDir, 'state.json'), JSON.stringify(st));
  const before = s.onRemote(); const localBefore = s.local();
  const r = await W.mergeAndClose({ path: s.d, n: 11 });
  assert.equal(r.ok, false);
  assert.match(`${r.failed || ''} ${r.why || ''}`, /\bCI\b|checks? on (the )?pull request|gates/i, JSON.stringify(r));
  assert.ok(!s.inDevelop(s.sprintSha), 'develop does not have the sprint');
  assert.deepEqual(s.onRemote(), before, 'nothing pushed or deleted on the remote');
  assert.deepEqual(s.local(), localBefore, 'no local branch made or deleted');
  assert.equal(called('pr merge').length, 0, 'the merge is not even tried');
  assert.equal(gh.state().prs.find((p) => p.number === 21).baseRefName, 'sprint/11');
  // the earlier step is kept and the failed one is named
  assert.ok((r.steps || []).some((x) => x.ok === true), 'the check step is kept as done');
  assert.ok((r.steps || []).some((x) => x.ok === false), 'the failed step is in the list');
});
