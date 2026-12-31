#!/usr/bin/env node
// Proof for the Replay-in-CI part (card `replay-ci`; level table row J). Each case builds a
// throw-away repo in a temp folder with real git history (real commits, a real git diff; no
// mocks), runs the shipped copy from template/harness/bin/ there as CI or a hook would, and
// checks its exit code, output and the run log.
//   node harness/test/parts/replay-ci.mjs [filter]
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0, skipped = 0;
// git with no GIT_* variables from a hook or the caller, and a fixed author.
const GITENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
Object.assign(GITENV, { GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.invalid', GIT_CONFIG_NOSYSTEM: '1', HOME: tmpdir() });
const git = (cwd, ...a) => execFileSync('git', a, { cwd, env: GITENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-replayci-'));
  made.push(d);
  put(d, files);
  return d;
}
function put(d, files) {
  for (const [f, v] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`);
  }
}
const commit = (d, files, msg) => { put(d, files); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', msg); return git(d, 'rev-parse', 'HEAD'); };
const script = (name, cwd, a = [], env = {}) => new Promise((resolve) => {
  mkdirSync(path.join(cwd, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, name), path.join(cwd, 'harness/bin', name));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(cwd, 'harness/bin/backlog.mjs'));   // the door (H13)
  const p = spawn(process.execPath, [path.join('harness/bin', name), ...a], { cwd, env: { ...GITENV, ALERT_WEBHOOK: '', OPS_LOG: '', ...env } });
  let out = ''; p.stdout.on('data', (b) => { out += b; }); p.stderr.on('data', (b) => { out += b; });
  const t = setTimeout(() => p.kill(), 60000);
  p.on('close', (code) => { clearTimeout(t); resolve({ code, out }); });
});
async function check(name, fn, expect) {
  if (only && !name.includes(only)) return;
  let r;
  try { r = await fn(); } catch (e) { r = { code: 'threw', out: e.stack }; }
  if (r === 'skip') { skipped++; console.log(`skip  ${name}: no local port here`); return; }
  ran++;
  const why = [];
  if (expect.code !== undefined && r.code !== expect.code) why.push(`exit ${r.code}, wanted ${expect.code}`);
  for (const m of [].concat(expect.match || [])) if (!m.test(r.out)) why.push(`output lacks ${m}`);
  for (const m of [].concat(expect.not || [])) if (m.test(r.out)) why.push(`output has ${m}`);
  if (why.length) { bad++; console.log(`RED   ${name}: ${why.join('; ')}\n${String(r.out).split('\n').map((l) => `      ${l}`).join('\n')}`); }
  else console.log(`green ${name}`);
}
const log = (d) => (existsSync(path.join(d, 'logs/ops.jsonl')) ? readFileSync(path.join(d, 'logs/ops.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

// A product with a model step: a prompt, a model config, a gateway, three confirmed cases and a
// replay script that passes unless REPLAY_FAIL names a file that exists.
const replayJs = "const fs=require('fs');if(fs.existsSync('REPLAY_FAIL')){console.log('RED reply-refund: expected a refund, got an apology');process.exit(1)}console.log('replay: 3 confirmed: 3 green')";
const settings = { prompts: ['src/prompts/**'], model: ['src/model/config.json'], gateway: ['src/model/gateway.mjs'], command: 'node replay.cjs', casesMin: 5 };
const kase = (id) => ({ id, input: 'x', expected: 'y', why: 'z', confirmedBy: 'Ana', confirmedOn: '2026-11-01' });
function product() {
  const d = repo();
  git(d, 'init', '-q', '-b', 'main');
  writeFileSync(path.join(d, '.gitignore'), 'logs/\n');
  commit(d, {
    'harness/replay.json': settings, 'replay.cjs': replayJs,
    'src/prompts/reply.md': 'Answer the customer politely.\n', 'src/model/config.json': { model: 'small-1', temperature: 0.2 },
    'src/model/gateway.mjs': 'export const BASE = "https://gateway.example.invalid";\n', 'src/app.mjs': 'export const x = 1;\n',
    'harness/cases/c1.json': kase('c1'), 'harness/cases/c2.json': kase('c2'), 'harness/cases/c3.json': kase('c3'),
    'harness/cases/drafts/d1.json': { ...kase('d1'), confirmedBy: '' },
  }, 'start');
  return d;
}

await check('replay-ci: no settings is red, not a silent pass', () => { const d = repo(); git(d, 'init', '-q'); return script('replay-ci.mjs', d); }, { code: 1, match: /no replay settings: add harness\/replay\.json/ });
await check('replay-ci: settings that watch nothing are red', () => { const d = repo({ 'harness/replay.json': { prompts: [], command: 'true' } }); git(d, 'init', '-q'); return script('replay-ci.mjs', d); }, { code: 1, match: /lists no prompt, model config or gateway file to watch/ });
await check('replay-ci: an unrelated change passes without a replay', () => { const d = product(); commit(d, { 'src/app.mjs': 'export const x = 2;\n' }, 'app'); return script('replay-ci.mjs', d); }, { code: 0, match: /replay not needed for [0-9a-f]{7}: none of the 1 changed file is a prompt/ });
await check('replay-ci: a prompt change with no replay result is red', () => { const d = product(); commit(d, { 'src/prompts/reply.md': 'Answer briefly.\n' }, 'prompt'); return script('replay-ci.mjs', d); }, { code: 1, match: [/replay must run for [0-9a-f]{7}: src\/prompts\/reply\.md \(prompt\) changed/, /no green replay is recorded for [0-9a-f]{7}/] });
await check('replay-ci: a model config change counts as a model change', () => { const d = product(); commit(d, { 'src/model/config.json': { model: 'small-2' } }, 'model'); return script('replay-ci.mjs', d); }, { code: 1, match: /src\/model\/config\.json \(model config\) changed/ });
await check('replay-ci: a gateway change counts as a model change', () => { const d = product(); commit(d, { 'src/model/gateway.mjs': 'export const BASE = "https://other.example.invalid";\n' }, 'gw'); return script('replay-ci.mjs', d); }, { code: 1, match: /src\/model\/gateway\.mjs \(gateway\) changed/ });
await check('replay-ci: a prompt in a subfolder matches the ** glob', () => { const d = product(); commit(d, { 'src/prompts/support/refund.md': 'new\n' }, 'deep'); return script('replay-ci.mjs', d); }, { code: 1, match: /src\/prompts\/support\/refund\.md \(prompt\)/ });
await check('replay-ci: --run replays a prompt change, records it for the commit, and is green', async () => {
  const d = product(); const sha = commit(d, { 'src/prompts/reply.md': 'Answer briefly.\n' }, 'prompt');
  const a = await script('replay-ci.mjs', d, ['--run']);
  const b = await script('replay-ci.mjs', d);   // the hook afterwards: the recorded result counts
  const e = log(d).filter((x) => x.type === 'replay');
  return { code: a.code === 0 ? b.code : `run exit ${a.code}`, out: `${a.out}${b.out}records=${e.length} commit=${e[0]?.commit === sha} ok=${e[0]?.ok} dirty=${e[0]?.dirty}` };
}, { code: 0, match: [/replay: 3 confirmed: 3 green/, /replay green on [0-9a-f]{7}/, /records=1 commit=true ok=true dirty=false/] });
await check('replay-ci: a failing replay is red and recorded as failed', async () => {
  const d = product(); commit(d, { 'src/prompts/reply.md': 'Be terse.\n', REPLAY_FAIL: 'x' }, 'bad prompt');
  const r = await script('replay-ci.mjs', d, ['--run']);
  return { code: r.code, out: `${r.out}ok=${log(d).find((x) => x.type === 'replay')?.ok}` };
}, { code: 1, match: [/replay failed on [0-9a-f]{7} \(exit 1\): RED reply-refund: expected a refund, got an apology/, /ok=false/] });
await check('replay-ci: a green replay of an older commit does not cover a new prompt change', async () => {
  const d = product(); commit(d, { 'src/prompts/reply.md': 'v2\n' }, 'p2');
  const a = await script('replay-ci.mjs', d, ['--run']);
  commit(d, { 'src/prompts/reply.md': 'v3\n' }, 'p3');
  const b = await script('replay-ci.mjs', d);
  return { code: a.code === 0 ? b.code : `first exit ${a.code}`, out: a.out + b.out };
}, { code: 1, match: /no green replay is recorded for/ });
await check('replay-ci: a replay run over uncommitted prompt edits does not count', async () => {
  const d = product(); commit(d, { 'src/prompts/reply.md': 'v2\n' }, 'p2');
  put(d, { 'src/prompts/reply.md': 'v2, edited and not committed\n' });
  const r = await script('replay-ci.mjs', d, ['--run']);
  return { code: r.code, out: `${r.out}dirty=${log(d).find((x) => x.type === 'replay')?.dirty}` };
}, { code: 1, match: [/ran with uncommitted changes to the watched files, so it doesn't count/, /dirty=true/] });
await check('replay-ci: a range over several commits sees a prompt change in any of them (CI on a pull request)', async () => {
  const d = product(); const base = git(d, 'rev-parse', 'HEAD');
  commit(d, { 'src/prompts/reply.md': 'v2\n' }, 'p'); commit(d, { 'src/app.mjs': 'export const x = 3;\n' }, 'app');
  return script('replay-ci.mjs', d, [`${base}..HEAD`, '--run']);
}, { code: 0, match: [/replay must run .*src\/prompts\/reply\.md \(prompt\)/, /replay green on/] });
await check('replay-ci: a new branch pushed (an all-zero base) compares with the parent', () => {
  const d = product(); commit(d, { 'src/prompts/reply.md': 'v2\n' }, 'p');
  return script('replay-ci.mjs', d, [`${'0'.repeat(40)}..HEAD`]);
}, { code: 1, match: /src\/prompts\/reply\.md \(prompt\) changed/ });
await check('replay-ci: the first commit compares with nothing and still sees the prompt', () => {
  const d = product();
  return script('replay-ci.mjs', d);
}, { code: 1, match: /replay must run .*src\/prompts\/reply\.md \(prompt\)/ });
// KPI arithmetic: 3 confirmed (c1..c3; d1 is a draft and doesn't count) of casesMin 5 = 60%.
await check('replay-ci: KPI cases-cover counts confirmed cases against casesMin, not drafts', () => { const d = product(); commit(d, { 'src/app.mjs': '//\n' }, 'app'); return script('replay-ci.mjs', d); }, { code: 0, match: /KPI cases-cover: 60% \(3 confirmed of 5 needed\)/ });
await check('replay-ci: the CI snippet runs the script with --run over the pushed range and fetches history', () => {
  const y = readFileSync(path.join(ROOT, 'template/.github/workflows/replay.yml'), 'utf8');
  const out = ['fetch-depth: 0', 'node harness/bin/replay-ci.mjs', '--run', "'src/prompts/**'", 'pull_request:', 'push:'].map((s) => `${s}=${y.includes(s)}`).join(' ');
  return { code: 0, out };
}, { code: 0, not: /=false/ });

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `replay-ci: ${bad} of ${ran} red${sk}` : `replay-ci: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
