// H95 (intake #30, 2026-12-21): agents can't read secret files. The secrets scan stops a secret reaching a commit,
// but nothing stopped an agent reading .env into its context, and a secret that has been in a context has to be
// rotated. So:
//   2. The installed settings carry Read denies for secret-shaped files (.env*, *.pem, private keys), and
//      ready.mjs reports them: green naming the denies when they are there, red saying where they belong (with a
//      fix the app's button can run) when they are not. Checked on both copies of ready.mjs (harness/ and the
//      one shipped in template/), in a small temporary tree, so nothing in the repo changes.
//   This repo is an install too: the settings file its builder runs with carries the denies.
//   prove.mjs has a seeded case for the deny; INSTALL.md says where secrets live (keychain or CI secrets).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const readJson = (f) => JSON.parse(read(f));

// Does a Read deny rule cover a path? Claude Code's Read rules follow gitignore patterns: `**` any depth, `*` within
// one folder, a pattern with no slash matches the name at any depth; ./ or / at the front is the project root.
function covers(rule, file) {
  const m = /^Read\((.+)\)$/.exec(String(rule).trim());
  if (!m) return false;
  let p = m[1].replace(/^\.\//, '').replace(/^\/(?!\/)/, '');
  const rx = (g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '\u0000').replace(/\*\*/g, '\u0001').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/\u0000/g, '(?:.*/)?').replace(/\u0001/g, '.*')}$`);
  if (!p.includes('/')) return rx(p).test(path.basename(file));
  return rx(p).test(file);
}
const SECRET_FILES = ['.env', '.env.local', 'app/.env.production', 'certs/server.pem', 'id_rsa', 'deploy/id_ed25519'];
const uncovered = (settings) => SECRET_FILES.filter((f) => !(settings?.permissions?.deny || []).some((r) => covers(r, f)));
const WITH_DENIES = { permissions: { allow: ['Bash'], deny: ['Read(**/.env*)', 'Read(**/*.pem)', 'Read(**/id_rsa*)', 'Read(**/id_ed25519*)'] } };
const WITHOUT = { permissions: { allow: ['Bash', 'Bash(node --test:*)'], deny: ['Read(harness/acceptance/**)'] } };

test('the test\'s own pattern reading is sound (a guard on the guard)', () => {
  assert.deepEqual(uncovered(WITH_DENIES), []);
  assert.deepEqual(uncovered(WITHOUT), SECRET_FILES);
  assert.ok(!covers('Read(**/.env*)', 'src/environment.ts'));
  assert.ok(covers('Read(.env*)', 'app/.env'));
});

// --- 2. This repo's installed settings ------------------------------------------------------------------

test('2 the settings file the builder runs with denies reads of .env*, *.pem and private keys', () => {
  const agent = readJson('harness/autonomy.json').agent || [];
  const file = agent.includes('--settings') ? agent[agent.indexOf('--settings') + 1] : '.claude/settings.json';
  const left = uncovered(readJson(file));
  assert.deepEqual(left, [], `${file} → permissions.deny has no Read rule covering: ${left.join(', ')}`);
});

// --- 2. ready.mjs reports the denies, on both copies -----------------------------------------------------

function tree(script, settings) {
  const d = realpathSync(mkdtempSync(path.join(tmpdir(), 'h95-ready-')));   // real path: ready.mjs runs only as the main module, and /var is a symlink on macOS
  mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
  cpSync(path.join(ROOT, script), path.join(d, 'harness/bin/ready.mjs'));
  writeFileSync(path.join(d, 'harness/ready.json'), `${JSON.stringify({ tools: ['node'] }, null, 2)}\n`);
  writeFileSync(path.join(d, '.gitignore'), 'private/\n');
  if (settings) { mkdirSync(path.join(d, '.claude'), { recursive: true }); writeFileSync(path.join(d, '.claude/settings.json'), `${JSON.stringify(settings, null, 2)}\n`); }
  spawnSync('git', ['init', '-q'], { cwd: d });
  return d;
}
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && !k.startsWith('READY_')));
const ready = (d, ...a) => spawnSync(process.execPath, [path.join(d, 'harness/bin/ready.mjs'), ...a], { cwd: d, encoding: 'utf8', env: ENV, timeout: 60000 });
const secretCheck = (d) => {
  const r = ready(d, '--json');
  let o; try { o = JSON.parse(r.stdout); } catch { assert.fail(`ready.mjs --json did not print JSON:\n${r.stdout}${r.stderr}`); }
  const c = o.checks.find((x) => /secret/i.test(`${x.id} ${x.text}`) && /\.env/.test(x.text));
  assert.ok(c, `ready.mjs reports a check on secret files (.env); it reported:\n${o.checks.map((x) => `${x.level} ${x.id}: ${x.text}`).join('\n')}`);
  return c;
};

for (const script of ['harness/bin/ready.mjs', 'template/harness/bin/ready.mjs']) {
  test(`2 ${script}: with the denies in place the secrets check is green and names them`, () => {
    const c = secretCheck(tree(script, WITH_DENIES));
    assert.equal(c.level, 'green', c.text);
    assert.match(c.text, /\.env/, 'it names .env');
    assert.match(c.text, /\.pem/, 'it names .pem');
  });

  test(`2 ${script}: with no denies the secrets check is red, says where they belong, and offers a fix`, () => {
    const c = secretCheck(tree(script, WITHOUT));
    assert.equal(c.level, 'red', c.text);
    assert.match(c.text, /\.claude\/settings\.json/, 'it names the settings file the denies belong in');
    assert.ok(Array.isArray(c.fix?.args) && c.fix.args.length, `the red line carries a fix the app's button can run: ${JSON.stringify(c)}`);
  });

  test(`2 ${script}: with no settings file at all the secrets check is red`, () => {
    assert.equal(secretCheck(tree(script, null)).level, 'red');
  });

  test(`2 ${script}: a deny that covers .env but not keys is not enough`, () => {
    const c = secretCheck(tree(script, { permissions: { deny: ['Read(**/.env*)'] } }));
    assert.equal(c.level, 'red', c.text);
    assert.match(c.text, /\.pem|key/i, 'it names what is still readable');
  });

  test(`2 ${script}: the offered fix writes the denies, keeps what was there, and turns the check green`, () => {
    const d = tree(script, WITHOUT);
    const c = secretCheck(d);
    const r = ready(d, ...c.fix.args);
    assert.equal(r.status, 0, `${c.fix.args.join(' ')}:\n${r.stdout}${r.stderr}`);
    const s = JSON.parse(readFileSync(path.join(d, '.claude/settings.json'), 'utf8'));
    assert.deepEqual(uncovered(s), [], `after the fix, still readable: ${uncovered(s).join(', ')}`);
    for (const rule of WITHOUT.permissions.allow) assert.ok(s.permissions.allow.includes(rule), `allow rule ${rule} kept`);
    assert.ok(s.permissions.deny.includes('Read(harness/acceptance/**)'), 'the existing deny is kept');
    assert.equal(secretCheck(d).level, 'green');
  });
}

// --- the seeded case and the install guide --------------------------------------------------------------

test('prove.mjs has a seeded case for the secret-file deny', () => {
  assert.ok(/seed\(\s*['"`][^'"`]*(secret|\.env)[^'"`]*['"`]/i.test(read('harness/bin/prove.mjs')), 'a seed( … ) named for the secret / .env deny');
});

test('INSTALL.md says where secrets live (keychain or CI secrets) and that agents are denied reading secret files', () => {
  const t = read('plugin/v0/INSTALL.md');
  assert.ok(/keychain/i.test(t), 'names the keychain');
  assert.ok(/CI secrets?/i.test(t), 'names CI secrets');
  assert.ok(/Read\([^)]*\.env[^)]*\)/.test(t), 'shows the .env Read deny');
});
