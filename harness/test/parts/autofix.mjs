#!/usr/bin/env node
// Proof for the part `autofix` (Build module, Triggered fix; INSTALL.md G19): autofix.mjs, its playbook and its
// workflow. Each case builds a throw-away repo with a real bare remote (real git, real child processes) and runs the
// shipped copy from template/harness/bin/ there. The install's loop and triage are written per install (G11, G12),
// so the cases use stand-ins that keep their contract: the loop honours LOOP_BASE and LOOP_ONLY and ends in a
// `loop: <id> done|parked` commit with a spend line; triage appends an E- item. `gh` is a stand-in that records
// what it was asked. No port needed.
//   node harness/test/parts/autofix.mjs [filter]
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin/autofix.mjs');
const PLAYBOOK = readFileSync(path.join(ROOT, 'template/harness/playbooks/autofix.md'), 'utf8');
const WORKFLOW = readFileSync(path.join(ROOT, 'template/.github/workflows/autofix.yml'), 'utf8');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0;

const sh = (cwd, cmd, ...a) => {
  const r = spawnSync(cmd, a, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
  if (r.status !== 0) throw new Error(`${cmd} ${a.join(' ')}: ${r.stderr || r.stdout}`);
  return r.stdout.trim();
};
const git = (cwd, ...a) => sh(cwd, 'git', ...a);

// The stand-ins. The loop: G11's contract for one item, on the branch it is given.
const LOOP = `import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, appendFileSync } from 'node:fs';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
if (process.env.FAKE_LOOP_MARK) appendFileSync(process.env.FAKE_LOOP_MARK, 'called ' + (process.env.LOOP_BASE || '') + ' ' + (process.env.LOOP_ONLY || '') + '\\n');
if (process.env.FAKE_LOOP_FAIL) { console.error('agent crashed'); process.exit(1); }
const base = process.env.LOOP_BASE || JSON.parse(readFileSync('harness/autonomy.json', 'utf8')).base;
if (git('rev-parse', '--abbrev-ref', 'HEAD') !== base) { console.error('not on base ' + base); process.exit(1); }
const id = process.env.LOOP_ONLY;
let b = readFileSync('backlog.md', 'utf8');
const h = b.match(new RegExp('^## \\\\[ \\\\] ' + id + '\\\\. (.*)$', 'm'));
if (!h) { console.log('nothing to pick'); process.exit(0); }
if (/PARK/.test(h[1])) {
  b = b.replace(h[0], h[0] + '\\n- **parked**: 2026-12-03: could not reproduce');
  writeFileSync('backlog.md', b); git('add', 'backlog.md');
  git('commit', '-q', '-m', 'loop: ' + id + ' parked', '-m', 'attempts: 3 of 3\\nminutes: 2.0\\nspend: $0.30 over 3 calls\\nreason: could not reproduce');
} else {
  mkdirSync('tests', { recursive: true }); writeFileSync('tests/' + id + '.test.mjs', 'test');
  mkdirSync('src', { recursive: true }); writeFileSync('src/fixed.mjs', 'export const fixed = true;\\n');
  b = b.replace(h[0], h[0].replace('[ ]', '[x]') + '\\n- **done**: 2026-12-03, by the loop');
  writeFileSync('backlog.md', b); git('add', '-A');
  git('commit', '-q', '-m', 'loop: ' + id + ' done', '-m', 'test: reproduces it\\nattempts: 1 of 3\\nminutes: 1.5\\nspend: $0.42 over 3 calls\\nreview: findings none');
}
`;
const TRIAGE = `import { appendFileSync } from 'node:fs';
if (process.env.FAKE_TRIAGE_ITEM) appendFileSync('backlog.md', process.env.FAKE_TRIAGE_ITEM);
console.log('triage: read the log');
`;
const GH = `#!/usr/bin/env node
const fs = require('node:fs');
if (process.env.FAKE_GH_FAIL) { console.error('gh: not logged in'); process.exit(4); }
fs.appendFileSync(process.env.GH_LOG, JSON.stringify(process.argv.slice(2)) + '\\n');
console.log('https://github.example/o/r/pull/7');
`;

const item = (id, title, extra = '') => `\n## [ ] ${id}. Fix: ${title}\n- **why**: seen 3 times\n- **done when**: a test reproduces it and fails before the fix\n- **who**: a session\n- **error**: ${id.slice(2)}\n${extra}`;
const BACKLOG = `# Build\n\n## [ ] B1. Book a seat (I1)\n- **who**: a session\n\n# Harden\n${item('E-a1b2c3', 'TypeError in checkout (pay)', '- **no-fly**: payment\n').replace('a session', 'you')}${item('E-d4e5f6', 'RangeError in booking (book)')}${item('E-0ld', 'Old one', '- **parked**: 2026-11-30: flaky\n')}`;

function setup({ backlog = BACKLOG, cfg = {}, autonomy = {} } = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-autofix-'));
  made.push(d);
  const remote = path.join(d, 'remote.git'), repo = path.join(d, 'repo'), bin = path.join(d, 'bin');
  git(d, 'init', '-q', '--bare', '-b', 'main', remote);
  mkdirSync(repo); git(repo, 'init', '-q', '-b', 'main');
  const files = {
    'backlog.md': backlog,
    '.gitignore': 'logs/\n',
    'harness/autonomy.json': JSON.stringify({ level: 1, base: 'main', paused: false, ...autonomy }, null, 2),
    'harness/autofix.json': JSON.stringify({ base: 'main', remote: 'origin', backlog: 'backlog.md', triage: 'node harness/bin/triage.mjs', loop: 'node harness/bin/loop.mjs --once', pr: 'gh', monthlyCapUsd: 20, paused: false, ...cfg }, null, 2),
    'harness/bin/loop.mjs': LOOP,
    'harness/bin/triage.mjs': TRIAGE,
    'harness/playbooks/autofix.md': PLAYBOOK,
  };
  for (const [f, v] of Object.entries(files)) { mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); writeFileSync(path.join(repo, f), v); }
  copyFileSync(SHIP, path.join(repo, 'harness/bin/autofix.mjs'));
  copyFileSync(path.join(path.dirname(SHIP), 'backlog.mjs'), path.join(repo, 'harness/bin/backlog.mjs'));   // the door (H13)
  git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'install');
  git(repo, 'remote', 'add', 'origin', remote); git(repo, 'push', '-q', 'origin', 'main');
  mkdirSync(bin); writeFileSync(path.join(bin, 'gh'), GH); chmodSync(path.join(bin, 'gh'), 0o755);
  return { d, repo, remote, bin, ghLog: path.join(d, 'gh.log'), mark: path.join(d, 'loop.mark') };
}
function run(t, a = [], env = {}) {
  const r = spawnSync(process.execPath, ['harness/bin/autofix.mjs', ...a], {
    cwd: t.repo, encoding: 'utf8', timeout: 60000,
    env: { ...process.env, PATH: `${t.bin}${path.delimiter}${process.env.PATH}`, GH_LOG: t.ghLog, FAKE_LOOP_MARK: t.mark, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', ...env },
  });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}
const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : '');
const remoteHas = (t, ref) => { try { git(t.remote, 'rev-parse', '--verify', ref); return true; } catch { return false; } };
const remoteFile = (t, ref, f) => { try { return git(t.remote, 'show', `${ref}:${f}`); } catch { return ''; } };

async function check(name, fn) {
  if (only && !name.includes(only)) return;
  ran++;
  let why;
  try { why = await fn(); } catch (e) { why = [`threw: ${e.stack}`]; }
  why = [].concat(why || []).filter(Boolean);
  if (why.length) { bad++; console.log(`RED   ${name}: ${why.join('; ')}`); } else console.log(`green ${name}`);
}
const want = (cond, msg, out) => (cond ? null : `${msg}${out ? `\n${out.split('\n').map((l) => `      ${l}`).join('\n')}` : ''}`);

await check('autofix: no settings is red, saying what to add', () => {
  const t = setup(); rmSync(path.join(t.repo, 'harness/autofix.json')); git(t.repo, 'commit', '-qam', 'no settings');
  const r = run(t);
  return want(r.code === 1 && /no settings: add harness\/autofix\.json/.test(r.out), 'wanted exit 1 naming autofix.json', r.out);
});

await check('autofix: the dry run picks the open E- item for a session, says why each other is skipped, and changes nothing', () => {
  const t = setup(); const before = git(t.repo, 'rev-parse', 'HEAD');
  const r = run(t);
  return [
    want(r.code === 0, 'wanted exit 0', r.out),
    want(/pick E-d4e5f6: Fix: RangeError in booking/.test(r.out), 'no pick line for E-d4e5f6', r.out),
    want(/skip E-a1b2c3: who is 'you'; no-fly: payment, needs a person/.test(r.out), 'the no-fly item is not skipped with its reasons', r.out),
    want(/skip E-0ld: parked/.test(r.out), 'the parked item is not skipped', r.out),
    want(!/B1/.test(r.out), 'a Build item was considered', r.out),
    want(/dry run: nothing changed/.test(r.out) && git(t.repo, 'rev-parse', 'HEAD') === before && !git(t.repo, 'status', '--porcelain'), 'the dry run changed something', r.out),
    want(!existsSync(t.mark), 'the dry run called the loop'),
  ];
});

await check('autofix: --run fixes one item on fix/<id>, pushes it and opens a pull request to the base; the base is untouched', () => {
  const t = setup(); const mainBefore = git(t.remote, 'rev-parse', 'main');
  const r = run(t, ['--run']);
  const pr = read(t.ghLog).trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const line = r.out.split('\n').find((l) => l.startsWith('{"time"')) || '{}';
  const rec = JSON.parse(line);
  return [
    want(r.code === 0, 'wanted exit 0', r.out),
    want(read(t.mark).trim() === 'called fix/E-d4e5f6 E-d4e5f6', `the loop was not run with LOOP_BASE=fix/E-d4e5f6 LOOP_ONLY=E-d4e5f6 (${read(t.mark).trim()})`),
    want(remoteHas(t, 'fix/E-d4e5f6') && /\[x\] E-d4e5f6/.test(remoteFile(t, 'fix/E-d4e5f6', 'backlog.md')), 'fix/E-d4e5f6 on the remote does not hold the done item', r.out),
    want(git(t.remote, 'rev-parse', 'main') === mainBefore, 'the base moved on the remote: autofix must never push the base'),
    want(pr.length === 1 && pr[0].slice(0, 6).join(' ') === 'pr create --base main --head fix/E-d4e5f6', `the pull request was not opened from fix/E-d4e5f6 to main (${JSON.stringify(pr)})`),
    want(pr[0] && /autofix: E-d4e5f6 fixed/.test(pr[0][7]) && /nothing merges on its own/.test(pr[0][9]) && /spend: \$0\.42 over 3 calls/.test(pr[0][9]), 'the pull request lacks its title, the never-merges line or the loop report'),
    want(rec.type === 'autofix' && rec.outcome === 'fixed' && rec.spentUsd === 0.42 && rec.pr === 'https://github.example/o/r/pull/7', `the run line is wrong (${line})`),
    want(!pr.some((a) => a.includes('merge')), 'autofix asked gh to merge'),
  ];
});

await check('autofix: an item with its fix/<id> branch already on the remote is not started twice', () => {
  const t = setup(); run(t, ['--run']); rmSync(t.mark, { force: true });
  git(t.repo, 'checkout', '-q', 'main');
  const r = run(t, ['--run']);
  return [
    want(r.code === 0 && /nothing to fix/.test(r.out), 'wanted "nothing to fix"', r.out),
    want(!existsSync(t.mark), 'the loop was called again for an item with a pull request waiting'),
    want(/"outcome":"nothing"/.test(r.out), 'no run line saying nothing', r.out),
  ];
});

await check('autofix: the monthly cap, read from the loop commits on any branch, stops a run before the loop', () => {
  const t = setup();
  git(t.repo, 'checkout', '-q', '-b', 'fix/E-earlier');
  git(t.repo, 'commit', '-q', '--allow-empty', '-m', 'loop: E-earlier done', '-m', 'attempts: 2 of 3\nspend: $12.50 over 3 calls');
  git(t.repo, 'commit', '-q', '--allow-empty', '-m', 'loop: E-later parked', '-m', 'spend: $8.00 over 3 calls\nreason: x');
  git(t.repo, 'push', '-q', 'origin', 'fix/E-earlier'); git(t.repo, 'checkout', '-q', 'main');
  const dry = run(t);
  const r = run(t, ['--run']);
  return [
    want(/spend this month: \$20\.50 over 2 loop runs \(cap \$20\)/.test(dry.out) && /cap reached/.test(dry.out), 'the dry run does not count $20.50 over 2 runs and say the cap is reached', dry.out),
    want(r.code === 0 && /cap reached: \$20\.50 of \$20 this month; nothing started/.test(r.out), 'wanted the cap to stop the run', r.out),
    want(!existsSync(t.mark) && !read(t.ghLog), 'the loop or gh ran past the cap'),
  ];
});

await check('autofix: paused in autofix.json or autonomy.json starts nothing', () => {
  const a = setup({ cfg: { paused: true } }), b = setup({ autonomy: { paused: true } });
  const ra = run(a, ['--run']), rb = run(b, ['--run']);
  return [
    want(ra.code === 0 && /paused \(harness\/autofix\.json/.test(ra.out), 'autofix.json paused did not stop it', ra.out),
    want(rb.code === 0 && /paused \(harness\/autonomy\.json/.test(rb.out), 'autonomy.json paused did not stop it', rb.out),
    want(!existsSync(a.mark) && !existsSync(b.mark), 'the loop ran while paused'),
  ];
});

await check('autofix: a dirty tree is refused before anything changes', () => {
  const t = setup(); writeFileSync(path.join(t.repo, 'stray.txt'), 'x');
  const r = run(t, ['--run']);
  return want(r.code === 1 && /tree isn't clean/.test(r.out) && !existsSync(t.mark) && git(t.repo, 'rev-parse', '--abbrev-ref', 'HEAD') === 'main', 'wanted a refusal, still on main, no loop', r.out);
});

await check('autofix: an error triage files during the run is committed on the fix branch and fixed in the same run', () => {
  const t = setup({ backlog: '# Harden\n' });
  const r = run(t, ['--run'], { FAKE_TRIAGE_ITEM: item('E-n3w', 'ReferenceError in search (find)') });
  const log = remoteHas(t, 'fix/E-n3w') ? git(t.remote, 'log', '--format=%s', 'main..fix/E-n3w') : '';
  return [
    want(r.code === 0 && /taking E-n3w/.test(r.out), 'the new item was not taken', r.out),
    want(/loop: E-n3w done/.test(log) && /triage: errors filed by autofix/.test(log), `fix/E-n3w lacks the triage and done commits (${log})`),
    want(!/E-n3w/.test(remoteFile(t, 'main', 'backlog.md')), 'the filed item reached the base without a pull request'),
  ];
});

await check('autofix: errors triage files that no session may take still reach a person as a pull request', () => {
  const t = setup({ backlog: '# Harden\n' });
  const r = run(t, ['--run'], { FAKE_TRIAGE_ITEM: item('E-p4y', 'Error in refund (pay)', '- **no-fly**: payment\n').replace('a session', 'you') });
  const pr = read(t.ghLog).trim();
  return [
    want(r.code === 0 && /filed errors for a person on fix\/filed-/.test(r.out), 'wanted a filed-for-a-person branch', r.out),
    want(/errors filed that need a person/.test(pr) && !existsSync(t.mark), 'no pull request for the person, or the loop ran', `${r.out}\n${pr}`),
  ];
});

await check('autofix: a parked item opens a pull request that says it needs a person, with the reason', () => {
  const t = setup({ backlog: `# Harden\n${item('E-pk1', 'PARK this one (sync)')}` });
  const r = run(t, ['--run']);
  const pr = read(t.ghLog).trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))[0] || [];
  return [
    want(r.code === 0 && /parked E-pk1/.test(r.out), 'wanted parked', r.out),
    want(/autofix: E-pk1 parked, needs a person/.test(pr[7] || '') && /reason: could not reproduce/.test(pr[9] || ''), `the pull request lacks the parked title or reason (${JSON.stringify(pr)})`),
    want(/parked/.test(remoteFile(t, 'fix/E-pk1', 'backlog.md')), 'the park line is not on the branch'),
  ];
});

await check('autofix: a loop that fails is red, and what it left is pushed for a person to read', () => {
  const t = setup();
  const r = run(t, ['--run'], { FAKE_LOOP_FAIL: '1' });
  return [
    want(r.code === 1 && /the loop exited 1/.test(r.out) && /"outcome":"red"/.test(r.out), 'wanted red with a run line', r.out),
    want(!read(t.ghLog), 'a pull request was opened for a failed loop'),
  ];
});

await check('autofix: when gh cannot open the pull request it is red, and the branch is already pushed', () => {
  const t = setup();
  const r = run(t, ['--run'], { FAKE_GH_FAIL: '1' });
  return want(r.code === 1 && /could not open the pull request with gh/.test(r.out) && remoteHas(t, 'fix/E-d4e5f6'), 'wanted red with the branch on the remote', r.out);
});

await check('autofix: the workflow is triggered by git, runs one at a time, can open pull requests, never merges, and holds secret names only', () => {
  const steps = WORKFLOW.split('\n').filter((l) => !l.trim().startsWith('#'));
  return [
    want(/^\s+push:\n\s+branches: \[main\][^\n]*\n\s+paths:\n\s+- 'backlog\.md'/m.test(WORKFLOW), 'no push trigger on backlog.md'),
    want(/schedule:/.test(WORKFLOW) && /repository_dispatch:\n\s+types: \[error-reported\]/.test(WORKFLOW), 'no schedule or tracker webhook trigger'),
    want(/concurrency:\n\s+group: autofix\b[^\n]*\n\s+cancel-in-progress: false/.test(WORKFLOW), 'runs are not one at a time'),
    want(/contents: write/.test(WORKFLOW) && /pull-requests: write/.test(WORKFLOW), 'the job cannot push a branch or open a pull request'),
    want(/fetch-depth: 0/.test(WORKFLOW), 'without the whole history the cap cannot read the month'),
    want(/run: node harness\/bin\/autofix\.mjs --run/.test(WORKFLOW), 'the job does not run autofix.mjs --run'),
    want(!steps.some((l) => /\bgh pr merge\b|git push[^\n]*\bmain\b|--admin|auto-merge/.test(l)), 'the workflow merges or pushes the base'),
    want(!/sk-[A-Za-z0-9]{8,}|ghp_[A-Za-z0-9]{8,}/.test(WORKFLOW) && /\$\{\{ secrets\.ANTHROPIC_API_KEY \}\}/.test(WORKFLOW), 'the workflow holds a secret value, or no secret name'),
  ];
});

await check('autofix: the playbook says it never merges, how to pause it and that the cap is a person\'s', () => [
  want(/\*\*It never merges\.\*\*/.test(PLAYBOOK), 'no never-merges line'),
  want(/paused: true/.test(PLAYBOOK) && /Never raise the cap/.test(PLAYBOOK), 'no pause or cap rule'),
  want(/AUTOFIX_TOKEN/.test(PLAYBOOK), 'the playbook does not say why AUTOFIX_TOKEN is needed'),
]);

for (const d of made) rmSync(d, { recursive: true, force: true });
console.log(bad ? `autofix: ${bad} of ${ran} red` : `autofix: all ${ran} green`);
process.exit(bad ? 1 : 0);
