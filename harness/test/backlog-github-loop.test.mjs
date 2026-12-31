// H14 review fixes: the loop's writes on a GitHub Issues backlog, run for real (git, node, the loop, the guard) with
// a fake agent and a small fake `gh` (REST through `gh api`, as GitHub shapes it). What it pins down:
//   1. a park labels the issue `parked`, and the loop skips it after that (backlog.md's *parked* line, on GitHub);
//      taking the label off lets it be built again;
//   2. landing does not close the issue: it closes when its pull request merges. Until then the `loop: GH-<n> done`
//      commit on the branch marks it built (the loop won't build it again there), the commit says "Closes", and the
//      Work board shows it done only once that commit is on the base;
//   3. the review line names the findings issue the loop filed (GH-<n>), not an R number that names nothing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const REPO = 'acme/widgets';

const FAKE = String.raw`
import { readFileSync, writeFileSync } from 'node:fs';
const F = process.env.GH_FAKE_STATE;
const s = JSON.parse(readFileSync(F, 'utf8'));
const argv = process.argv.slice(2);
const save = () => writeFileSync(F, JSON.stringify(s, null, 1));
const out = (v) => { save(); process.stdout.write(JSON.stringify(v) + '\n'); process.exit(0); };
const fail = (m) => { save(); process.stderr.write(m + '\n'); process.exit(1); };
if (argv[0] !== 'api') fail('fake gh: not faked: ' + argv.join(' '));
let method = 'GET', ep = '', input = null, slurp = false; const fields = {};
for (let k = 1; k < argv.length; k++) {
  const a = argv[k];
  if (a === '-X') method = argv[++k];
  else if (a === '--slurp') slurp = true;
  else if (a === '--paginate') {}
  else if (a === '--input') input = argv[++k];
  else if (a === '-f') { const kv = argv[++k]; const at = kv.indexOf('='); fields[kv.slice(0, at)] = kv.slice(at + 1); }
  else if (!a.startsWith('-')) ep = a;
}
const body = input ? JSON.parse(readFileSync(0, 'utf8')) : fields;
const p = ep.split('?')[0];
const m = p.match(/^repos\/([^/]+\/[^/]+)(?:\/(.*))?$/);
if (!m || m[1] !== s.repo) fail('gh: Not Found (HTTP 404)');
const rest = m[2] || '';
const api = (i) => ({ number: i.number, title: i.title, body: i.body, state: i.state, state_reason: i.state_reason || null, labels: i.labels.map((name) => ({ name })), html_url: 'https://github.com/' + s.repo + '/issues/' + i.number });
const page = (v) => out(slurp ? [v] : v);
const issue = (n) => s.issues.find((i) => i.number === Number(n)) || fail('gh: Not Found (HTTP 404)');
if (!rest) out({ full_name: s.repo });
if (rest === 'issues' && method === 'GET') page([...s.issues].sort((a, b) => b.number - a.number).map(api));
if (rest === 'issues' && method === 'POST') {
  const i = { number: Math.max(0, ...s.issues.map((x) => x.number)) + 1, title: body.title, body: body.body || '', state: 'open', labels: body.labels || [], comments: [], timeline: [] };
  s.issues.push(i); out(api(i));
}
let n = rest.match(/^issues\/(\d+)$/);
if (n && method === 'PATCH') { const i = issue(n[1]); if (body.state) { i.state = body.state; i.state_reason = body.state_reason; } if (body.body !== undefined) i.body = body.body; out(api(i)); }
n = rest.match(/^issues\/(\d+)\/timeline$/);
if (n) page(issue(n[1]).timeline || []);
n = rest.match(/^issues\/(\d+)\/comments$/);
if (n && method === 'POST') { issue(n[1]).comments.push(body.body); out({ body: body.body }); }
n = rest.match(/^issues\/(\d+)\/labels$/);
if (n && method === 'POST') { const i = issue(n[1]); for (const l of body.labels) if (!i.labels.includes(l)) i.labels.push(l); s.labelled.push({ number: i.number, labels: body.labels }); out(i.labels.map((name) => ({ name }))); }
fail('gh: Not Found (HTTP 404) [fake: ' + method + ' ' + p + ']');
`;

// The fake agent: by LOOP_STEP. AGENT_MODE=park writes no test (the loop parks it); else it builds, and the review
// reports one finding.
const AGENT = String.raw`
import { writeFileSync } from 'node:fs';
const step = process.env.LOOP_STEP;
if (step === 'test') {
  if (process.env.AGENT_MODE !== 'park') writeFileSync('sum.test.mjs', "import assert from 'node:assert/strict'; import { test } from 'node:test'; import { sum } from './sum.mjs'; test('sum', () => assert.equal(sum(1, 2), 3));\n");
  console.log('wrote the test');
} else if (step === 'implement') { writeFileSync('sum.mjs', 'export const sum = (a, b) => a + b;\n'); console.log('built it'); }
else if (step === 'review') console.log('## Findings\n1. sum has no docs.\n\nfindings: 1');
else console.log('cannot fix: nothing');
`;

const ISSUE = (labels = ['confirmed']) => ({ number: 1, title: 'Add sum', body: 'who: a session\n', state: 'open', labels, comments: [],
  timeline: [{ event: 'labeled', label: { name: 'confirmed' }, actor: { login: 'kimmo', type: 'User' }, created_at: '2026-12-10T10:00:00Z' }] });

function setup({ mode = 'build' } = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'h14-loop-'));
  const bin = path.join(d, '.fakebin'); mkdirSync(bin);
  const state = path.join(mkdtempSync(path.join(tmpdir(), 'h14-gh-')), 'state.json');
  writeFileSync(path.join(path.dirname(state), 'fake.mjs'), FAKE);
  writeFileSync(path.join(bin, 'gh'), `#!/bin/sh\nexec "${process.execPath}" "${path.join(path.dirname(state), 'fake.mjs')}" "$@"\n`);
  chmodSync(path.join(bin, 'gh'), 0o755);
  writeFileSync(state, JSON.stringify({ repo: REPO, issues: [ISSUE()], labelled: [] }));
  mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
  for (const f of ['loop.mjs', 'backlog.mjs', 'guard.mjs']) copyFileSync(path.join(ROOT, 'template/harness/bin', f), path.join(d, 'harness/bin', f));
  writeFileSync(path.join(d, 'harness/bin/cases.mjs'), "export const CONFIRMERS = ['Kimmo'];\n");
  writeFileSync(path.join(d, 'harness/choices.json'), JSON.stringify({ backlogHome: 'github', backlogRepo: REPO }));
  const agent = path.join(path.dirname(state), 'agent.mjs'); writeFileSync(agent, AGENT);
  writeFileSync(path.join(d, 'harness/autonomy.json'), JSON.stringify({ agent: [process.execPath, agent], base: 'main', fullChecks: 'develop', caps: { reviewRounds: 0, itemsPerRun: 3, failuresInARow: 1 } }));
  writeFileSync(path.join(d, '.gitignore'), '.fakebin/\nlogs/\n');
  const env = { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}`, GH_FAKE_STATE: state, AGENT_MODE: mode,
    GIT_AUTHOR_NAME: 'fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid', GIT_COMMITTER_NAME: 'fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid' };
  for (const k of Object.keys(env)) if (/^(LOOP_|NODE_TEST_CONTEXT$)/.test(k)) delete env[k];
  const git = (...a) => spawnSync('git', a, { cwd: d, encoding: 'utf8', env });
  git('init', '-q', '-b', 'main'); git('config', 'commit.gpgsign', 'false'); git('config', 'core.hooksPath', '/dev/null');
  git('add', '-A'); git('commit', '-q', '-m', 'fixture');
  const loop = (...a) => spawnSync(process.execPath, ['harness/bin/loop.mjs', ...a], { cwd: d, encoding: 'utf8', env, timeout: 120000 });
  const gh = () => JSON.parse(readFileSync(state, 'utf8'));
  return { d, env, git, loop, gh, setGh: (v) => writeFileSync(state, JSON.stringify(v)) };
}

test('a parked GitHub card is labelled parked and not built again until the label comes off', () => {
  const { loop, gh, setGh } = setup({ mode: 'park' });
  const r = loop('--once');
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
  assert.match(r.stdout, /GH-1 parked/);
  const i = gh().issues[0];
  assert.ok(i.labels.includes('parked'), `labels: ${i.labels}`);
  assert.equal(i.state, 'open');
  assert.match(i.comments.join('\n'), /parked/);
  assert.ok(!gh().labelled.some((x) => x.labels.includes('confirmed')), 'the loop never adds confirmed');
  const dry = loop();
  assert.match(dry.stdout, /^skip GH-1: .*parked/m, dry.stdout);
  assert.doesNotMatch(dry.stdout, /^pick GH-1/m);
  const s = gh(); s.issues[0].labels = ['confirmed']; setGh(s);   // a person takes the label off
  assert.match(loop().stdout, /^pick GH-1/m);
});

test('landing a GitHub card keeps its issue open until the pull request merges; the loop does not build it again', () => {
  const { loop, gh, git } = setup();
  const r = loop('--run');
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
  assert.match(r.stdout, /GH-1 done/);
  assert.equal((r.stdout.match(/building GH-1/g) || []).length, 1, `built once, not again in the same run:\n${r.stdout}`);
  const s = gh(); const one = s.issues.find((x) => x.number === 1);
  assert.equal(one.state, 'open', 'the issue closes when the pull request merges, not when the loop lands it');
  assert.match(one.comments.join('\n'), /closes when its pull request merges/i);
  const body = git('log', '-1', '--format=%B', 'main').stdout;
  assert.match(body, /^Closes acme\/widgets#1$/m, body);
  // 4: the findings card is the issue the loop filed, and the review line names it.
  const filed = s.issues.find((x) => x.number !== 1);
  assert.ok(filed && filed.labels.includes('harden'), 'the findings went on a new issue');
  assert.ok(!filed.labels.includes('confirmed'));
  assert.match(body, new RegExp(`^review: findings 1 \\(GH-${filed.number}\\)$`, 'm'), body);
  assert.doesNotMatch(body, /\(R\d+\)/);
  assert.doesNotMatch(loop().stdout, /^pick GH-1/m, 'built on this branch: not picked again');
});

test('the Work board shows a built GitHub card done only once its done commit is on the base', async () => {
  const { d, env, git } = setup();
  git('checkout', '-q', '-b', 'work/GH-1'); git('commit', '-q', '--allow-empty', '-m', 'loop: GH-1 done'); git('checkout', '-q', 'main');
  const keep = { PATH: process.env.PATH, GH_FAKE_STATE: process.env.GH_FAKE_STATE };
  Object.assign(process.env, { PATH: env.PATH, GH_FAKE_STATE: env.GH_FAKE_STATE });
  process.env.BOTRACER_APP_HOME = mkdtempSync(path.join(tmpdir(), 'h14-app-'));
  try {
    const W = await import(pathToFileURL(path.join(ROOT, 'plugin/app/work.mjs')).href);
    const col = (b, id) => Object.entries(b.columns).find(([, cs]) => cs.some((c) => c.id === id))?.[0];
    let b = await W.board({ path: d });
    assert.equal(b.ok, true, b.error);
    assert.notEqual(col(b, 'GH-1'), 'done', 'a build not merged into the base is not done');
    git('merge', '-q', '--no-ff', '-m', 'merge work/GH-1', 'work/GH-1');
    b = await W.board({ path: d });
    assert.equal(col(b, 'GH-1'), 'done', 'merged into the base: done, though the issue is still open');
  } finally { for (const [k, v] of Object.entries(keep)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }
});
