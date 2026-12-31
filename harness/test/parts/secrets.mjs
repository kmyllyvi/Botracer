#!/usr/bin/env node
// Proof for the secrets scan (Core, part `secrets`). Each case builds a throw-away git repo in a
// temp folder (real files, real git, a real child process; no mocks), stages or commits files,
// runs the shipped copy from template/harness/bin/ there as an install would, and checks its exit
// code and output. No case needs a local port.
//   node harness/test/parts/secrets.mjs [filter]
// The planted keys are built from pieces at run time, so this file holds no key shape itself.
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0, skipped = 0;

// git without any GIT_* from a hook that may be running this test.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const git = (d, ...a) => execFileSync('git', a, { cwd: d, env: { ...ENV, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' }, stdio: 'pipe' });
function repo(files = {}, { init = true } = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-secrets-'));
  made.push(d);
  if (init) git(d, 'init', '-q');
  put(d, files);
  return d;
}
function put(d, files) {
  for (const [f, v] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), typeof v === 'string' || Buffer.isBuffer(v) ? v : `${JSON.stringify(v, null, 2)}\n`);
  }
}
const stage = (d, ...f) => { git(d, 'add', '--', ...f); return d; };
// Runs the shipped copy from inside the repo, as the hook or CI would.
const script = (name, cwd, a = [], env = {}) => new Promise((resolve) => {
  mkdirSync(path.join(cwd, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, name), path.join(cwd, 'harness/bin', name));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(cwd, 'harness/bin/backlog.mjs'));   // the door (H13)
  const p = spawn(process.execPath, [path.join('harness/bin', name), ...a], { cwd, env: { ...ENV, ...env } });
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
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Fake keys, assembled at run time: real shapes, never real credentials.
const AWS = ['AK', 'IA', 'Z7QX', 'M2LP', '4KRT', '9WVB'].join('');                       // 20 chars
const GH = ['gh', 'p_', 'R8kLm2Qx9TzV4wB7nP3sY6dF1gH5jK0aC2eU'].join('');               // ghp_ + 36
const STRIPE = ['sk', '_live_', '51Hx8KpQ2mZr7TvW9yLb3NcD'].join('');
const PW = 'Tq8#vLm2$Rk9pZx4Wb7N';                                                         // generic, 20 chars
const PEM = ['-----BEGIN ', 'RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEAu1SU1LfVLPHCozMxH2Mo4lgOEePzNm0tRgeLezV6ffAt0gun\n-----END ', 'RSA PRIVATE KEY-----\n'].join('');
const fp = (v) => execFileSync(process.execPath, ['-e', `process.stdout.write(require('crypto').createHash('sha256').update(${JSON.stringify(v)}).digest('hex').slice(0,12))`]).toString();

// ── staged files: the commit check ───────────────────────────────────────────
await check('secrets: nothing staged is clean', () => script('secrets.mjs', repo()), { code: 0, match: /clean: 0 staged files scanned/ });
await check('secrets: a planted cloud key in a staged file blocks, naming file and line', () => {
  const d = repo({ 'src/config.js': `export const region = 'eu-north-1';\nexport const key = '${AWS}';\n` });
  return script('secrets.mjs', stage(d, 'src/config.js'));
}, { code: 1, match: [/RED: 1 possible secret in 1 staged file/, /src\/config\.js:2 {2}AWS access key {2}AKIA…\(20 chars\) {2}fingerprint [0-9a-f]{12}/, /revoke it/] });
await check('secrets: the secret itself never appears in the output', async () => {
  const d = repo({ 'src/a.js': `const key = '${AWS}';\nconst gh = "${GH}";\nconst s = '${STRIPE}';\nconst db_password = "${PW}";\n`, 'deploy/id_rsa': PEM });
  const r = await script('secrets.mjs', stage(d, 'src/a.js', 'deploy/id_rsa'));
  const leaked = [AWS, GH, STRIPE, PW, PEM.split('\n')[1], AWS.slice(4), GH.slice(4), STRIPE.slice(8), PW.slice(0, 6)].filter((v) => r.out.includes(v));
  return { code: r.code, out: `${r.out}leaked=${leaked.length}` };
}, { code: 1, match: [/RED: 5 possible secrets/, /GitHub token {2}ghp_…\(40 chars\)/, /Stripe key {2}sk_live_…/, /secret assigned to db_password {2}…\(20 chars\)/, /deploy\/id_rsa:1 {2}private key/, /leaked=0/] });
await check('secrets: the staged version is what counts, not the working copy', () => {
  const d = repo({ 'src/a.js': `const key = '${AWS}';\n` });
  stage(d, 'src/a.js'); put(d, { 'src/a.js': 'const key = process.env.AWS_KEY;\n' });
  return script('secrets.mjs', d);
}, { code: 1, match: /src\/a\.js:1 {2}AWS access key/ });
await check('secrets: placeholders and environment reads are not hits', () => {
  const d = repo({ 'src/a.js': ['const password = "changeme";', 'const token = process.env.API_TOKEN;', 'const apiKey = getApiKeyFromVault();', "const secret = '${SECRET}';", 'api_key: "<your api key>"', 'const tokenCount = 12;'].join('\n'), '.env.example': 'API_KEY=your_api_key_here\nDB_PASSWORD=\n' });
  return script('secrets.mjs', stage(d, 'src/a.js', '.env.example'));
}, { code: 0, match: /clean: 2 staged files scanned/ });
await check('secrets: a high-entropy value in an env file blocks', () => {
  const d = repo({ 'config/.env': `PORT=3000\nSTRIPE_API_KEY=Xk9fLm2Qp8RtZ4wB7nYc\n` });
  return script('secrets.mjs', stage(d, 'config/.env'));
}, { code: 1, match: /config\/\.env:2 {2}secret assigned to STRIPE_API_KEY {2}…\(20 chars\)/ });
await check('secrets: a password inside a connection address blocks', () => {
  const d = repo({ 'src/db.js': `const url = 'postgres://app:${PW.slice(0, 12)}@db.internal:5432/shop';\n` });
  return script('secrets.mjs', stage(d, 'src/db.js'));
}, { code: 1, match: /src\/db\.js:1 {2}password in an address {2}…\(12 chars\)/, not: new RegExp(esc(PW.slice(0, 12))) });

// ── the allowlist ─────────────────────────────────────────────────────────────
await check('secrets: the same key in an allowlisted spot passes', () => {
  const d = repo({ 'tests/fixtures/fake.js': `export const key = '${AWS}';\n`, 'harness/secrets-allow.json': { allow: [{ file: 'tests/fixtures/**', fingerprint: fp(AWS), who: 'the owner', why: 'a fake key the parser test reads' }] } });
  return script('secrets.mjs', stage(d, 'tests/fixtures/fake.js', 'harness/secrets-allow.json'));
}, { code: 0, match: /clean: 2 staged files scanned; 1 allowed in harness\/secrets-allow\.json/ });
await check('secrets: the allowlist covers only its own spot: the same key elsewhere blocks', () => {
  const d = repo({ 'tests/fixtures/fake.js': `export const key = '${AWS}';\n`, 'src/real.js': `export const key = '${AWS}';\n`, 'harness/secrets-allow.json': { allow: [{ file: 'tests/fixtures/**', fingerprint: fp(AWS), who: 'the owner', why: 'a fake key' }] } });
  return script('secrets.mjs', stage(d, 'tests/fixtures/fake.js', 'src/real.js', 'harness/secrets-allow.json'));
}, { code: 1, match: [/RED: 1 possible secret/, /src\/real\.js:1/], not: /tests\/fixtures\/fake\.js:1/ });
await check('secrets: an allow entry without who and why does not count, and says so', () => {
  const d = repo({ 'tests/fixtures/fake.js': `export const key = '${AWS}';\n`, 'harness/secrets-allow.json': { allow: [{ file: 'tests/fixtures/fake.js' }] } });
  return script('secrets.mjs', stage(d, 'tests/fixtures/fake.js', 'harness/secrets-allow.json'));
}, { code: 1, match: [/an allow entry for tests\/fixtures\/fake\.js doesn't count: it needs who allowed it and why/, /tests\/fixtures\/fake\.js:1 {2}AWS access key/] });
await check('secrets: a broken allowlist file is red, not ignored', () => {
  const d = repo({ 'src/a.js': 'ok\n', 'harness/secrets-allow.json': '{ allow: ' });
  return script('secrets.mjs', stage(d, 'src/a.js'));
}, { code: 1, match: /harness\/secrets-allow\.json is not valid JSON/ });
await check("secrets: a repo's own key shape from the settings blocks", () => {
  const d = repo({ 'src/a.js': "const k = 'acme_4f9c2a7b1e8d3c6f0a9b8c7d6e5f4a3b';\n", 'harness/secrets-allow.json': { rules: [{ name: 'Acme API key', pattern: 'acme_[0-9a-f]{32}' }] } });
  return script('secrets.mjs', stage(d, 'src/a.js'));
}, { code: 1, match: /src\/a\.js:1 {2}Acme API key {2}…\(37 chars\)/ });

// ── skipped files ────────────────────────────────────────────────────────────
await check('secrets: binary and lock files are skipped, and counted', () => {
  const bin = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]), Buffer.from(`key=${AWS}`)]);
  const d = repo({ 'assets/logo.png': bin, 'package-lock.json': `{ "integrity": "sha512-${AWS}" , "k": "${GH}" }\n`, 'yarn.lock': `resolved "${GH}"\n`, 'src/ok.js': 'export const x = 1;\n' });
  return script('secrets.mjs', stage(d, 'assets/logo.png', 'package-lock.json', 'yarn.lock', 'src/ok.js'));
}, { code: 0, match: /clean: 4 staged files scanned; skipped 1 binary, 2 lock/ });

// ── --all: the tracked tree, for CI ──────────────────────────────────────────
await check('secrets: --all finds a key in a tracked file that is already committed', () => {
  const d = repo({ 'src/ok.js': 'export const x = 1;\n', 'scripts/deploy.sh': `export GITHUB_TOKEN=${GH}\n` });
  git(d, 'add', '.'); git(d, 'commit', '-qm', 'init');
  return script('secrets.mjs', d, ['--all']);
}, { code: 1, match: [/in 2 tracked files/, /scripts\/deploy\.sh:1 {2}GitHub token/] });
await check('secrets: --all on a clean tree is clean, and an untracked file is not read', () => {
  const d = repo({ 'src/ok.js': 'export const x = 1;\n' });
  git(d, 'add', '.'); git(d, 'commit', '-qm', 'init'); put(d, { 'notes/local.txt': `key ${AWS}\n` });
  return script('secrets.mjs', d, ['--all']);
}, { code: 0, match: /clean: 1 tracked file scanned/ });
await check('secrets: outside a git repository it is red with a sentence, not a silent pass', () => script('secrets.mjs', repo({ 'a.js': 'x\n' }, { init: false })), { code: 1, match: /git could not list the staged files .*runs inside a git repository/ });

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `secrets: ${bad} of ${ran} red${sk}` : `secrets: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
