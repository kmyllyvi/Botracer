// H96 (intake #31, 2026-12-21): the frozen acceptance checks are hidden from the building agent by the
// agent tool itself, not only by a written rule.
//   1. A builder-session read of the frozen checks is denied: the settings file the builder runs with
//      (harness/autonomy.json → agent argv, `--settings <file>`) carries a Read deny on harness/acceptance/.
//   2. A pre-flight before the build confirms it: `node harness/bin/acceptance.mjs --preflight` exits 0 with
//      the deny in place, and refuses (exit 1, says why) when the deny is gone, or when it can't tell (no
//      settings file, a settings file that doesn't parse, an agent tool it can't read a deny for).
//      The loop runs it before it builds.
// The pre-flight is run in a small temporary tree with a copy of the script (both the harness copy and the
// one shipped in template/), so the cases change nothing in the repo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const readJson = (f) => JSON.parse(read(f));

// A Read deny that covers the frozen checks: Read(harness/acceptance/**), with or without ./ or a leading /.
const COVERS = /^Read\((?:\.\/|\/)?harness\/acceptance(?:\/\*\*|\/\*|\/)?\)$/;
const denies = (settings) => (settings?.permissions?.deny || []).some((r) => COVERS.test(String(r).trim()));

const CLAUDE_AGENT = ['claude', '-p', '--permission-mode', 'acceptEdits', '--settings', '.claude/settings.json', '--output-format', 'json'];
const WITH_DENY = { permissions: { allow: ['Bash'], deny: ['Read(harness/acceptance/**)'] } };
const WITHOUT_DENY = { permissions: { allow: ['Bash'] } };

function tree({ script, agent = CLAUDE_AGENT, settings = WITH_DENY, settingsFile = '.claude/settings.json' }) {
  const d = mkdtempSync(path.join(tmpdir(), 'h96-'));
  mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
  cpSync(path.join(ROOT, script), path.join(d, 'harness/bin/acceptance.mjs'));
  mkdirSync(path.join(d, 'harness/acceptance'), { recursive: true });
  writeFileSync(path.join(d, 'harness/acceptance/I1.md'), '- a user signs up and sees their name\n');
  writeFileSync(path.join(d, 'harness/acceptance/frozen.json'), '{}\n');
  writeFileSync(path.join(d, 'harness/autonomy.json'), `${JSON.stringify({ level: 1, agent }, null, 2)}\n`);
  if (settings !== null) {
    mkdirSync(path.dirname(path.join(d, settingsFile)), { recursive: true });
    writeFileSync(path.join(d, settingsFile), typeof settings === 'string' ? settings : `${JSON.stringify(settings, null, 2)}\n`);
  }
  spawnSync('git', ['init', '-q'], { cwd: d });
  return d;
}
const preflight = (d) => {
  const r = spawnSync(process.execPath, [path.join(d, 'harness/bin/acceptance.mjs'), '--preflight'], { cwd: d, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};

// --- 1. The builder's session is denied reads of the frozen checks -------------------------------------

test('the builder runs with a settings file (autonomy.json agent argv has --settings)', () => {
  const agent = readJson('harness/autonomy.json').agent;
  const i = agent.indexOf('--settings');
  assert.ok(i >= 0 && agent[i + 1], 'the agent argv names the settings file the builder session runs with');
  assert.ok(existsSync(path.join(ROOT, agent[i + 1])), `${agent[i + 1]} exists`);
});

test("the builder's settings deny Read of harness/acceptance/", () => {
  const agent = readJson('harness/autonomy.json').agent;
  const file = agent[agent.indexOf('--settings') + 1];
  const s = readJson(file);
  assert.ok(denies(s), `${file} → permissions.deny has a Read rule covering harness/acceptance/ (e.g. "Read(harness/acceptance/**)"); has: ${JSON.stringify(s.permissions?.deny || [])}`);
});

test('the pre-flight is green on this repo as it is', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'harness/bin/acceptance.mjs'), '--preflight'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, `acceptance.mjs --preflight passes on the repo:\n${r.stdout}${r.stderr}`);
});

// --- 2. The pre-flight, on both copies of the script ---------------------------------------------------

for (const script of ['harness/bin/acceptance.mjs', 'template/harness/bin/acceptance.mjs']) {
  test(`${script} --preflight: the deny in place goes`, () => {
    const r = preflight(tree({ script }));
    assert.equal(r.code, 0, `exit 0 with the deny in place:\n${r.out}`);
    assert.doesNotMatch(r.out, /refus/i, r.out);
  });

  test(`${script} --preflight: the deny removed refuses the build and says why`, () => {
    const r = preflight(tree({ script, settings: WITHOUT_DENY }));
    assert.equal(r.code, 1, `exit 1 with no deny:\n${r.out}`);
    assert.match(r.out, /refus/i, 'it says the build is refused');
    assert.match(r.out, /harness\/acceptance/, 'it names what the builder could read');
    assert.match(r.out, /\.claude\/settings\.json/, 'it names the settings file the deny belongs in');
  });

  test(`${script} --preflight: a deny on something else is not enough`, () => {
    const r = preflight(tree({ script, settings: { permissions: { deny: ['Read(.env)', 'Edit(harness/acceptance/**)'] } } }));
    assert.equal(r.code, 1, `an Edit deny or a deny on another path doesn't hide the checks from reads:\n${r.out}`);
    assert.match(r.out, /refus/i);
  });

  test(`${script} --preflight: the settings file the argv names is the one read`, () => {
    // The deny sits in .claude/settings.json, but the builder runs with another file that lacks it.
    const d = tree({ script, agent: ['claude', '-p', '--settings', 'harness/builder-settings.json'], settings: WITHOUT_DENY, settingsFile: 'harness/builder-settings.json' });
    mkdirSync(path.join(d, '.claude'), { recursive: true });
    writeFileSync(path.join(d, '.claude/settings.json'), JSON.stringify(WITH_DENY));
    const r = preflight(d);
    assert.equal(r.code, 1, `the builder's own settings file has no deny:\n${r.out}`);
    assert.match(r.out, /harness\/builder-settings\.json/, 'it names the file the builder runs with');
  });

  test(`${script} --preflight: a missing settings file is "can't tell", refused`, () => {
    const r = preflight(tree({ script, settings: null }));
    assert.equal(r.code, 1, `no settings file:\n${r.out}`);
    assert.match(r.out, /refus/i);
    assert.match(r.out, /can.?t tell/i, 'it says it can\'t tell');
  });

  test(`${script} --preflight: a settings file that does not parse is "can't tell", refused`, () => {
    const r = preflight(tree({ script, settings: '{ "permissions": { "deny": [ "Read(harness/acceptance/**)" ' }));
    assert.equal(r.code, 1, `unparseable settings:\n${r.out}`);
    assert.match(r.out, /can.?t tell/i);
  });

  test(`${script} --preflight: an agent tool it can't read a deny for is "can't tell", refused`, () => {
    const r = preflight(tree({ script, agent: ['some-other-agent', '--yes'] }));
    assert.equal(r.code, 1, `unknown agent tool:\n${r.out}`);
    assert.match(r.out, /can.?t tell/i);
    assert.match(r.out, /some-other-agent/, 'it names the tool');
  });
}

// --- The pre-flight runs before the build, and is proven ------------------------------------------------

test('the loop runs the pre-flight before it builds', () => {
  const loop = read('harness/bin/loop.mjs');
  assert.match(loop, /acceptance\.mjs['"`][\s\S]{0,120}--preflight|--preflight[\s\S]{0,120}acceptance\.mjs/, 'loop.mjs calls acceptance.mjs --preflight');
});

test('prove.mjs carries the two cases: a denied read and a pre-flight refusal', () => {
  const prove = read('harness/bin/prove.mjs');
  const seeds = [...prove.matchAll(/^seed\('([^']+)'/gm)].map((m) => m[1]);
  const h96 = seeds.filter((s) => /acceptance|frozen check/i.test(s));
  assert.ok(h96.some((s) => /den/i.test(s)), `a seed where a builder read of the frozen checks is denied; acceptance seeds: ${JSON.stringify(h96)}`);
  assert.ok(h96.some((s) => /pre-?flight/i.test(s) && /refus/i.test(s)), `a seed where the pre-flight refuses; acceptance seeds: ${JSON.stringify(h96)}`);
  assert.match(prove, /--preflight/, 'the pre-flight seed runs acceptance.mjs --preflight');
});

test('the install ships the deny and the pre-flight with the black-box tester', () => {
  const install = read('plugin/v0/INSTALL.md');
  const i = install.indexOf('- **Black-box tester**');
  assert.ok(i >= 0, 'INSTALL.md has the black-box tester bullet');
  const bullet = install.slice(i, install.indexOf('\n- **', i + 1));
  assert.match(bullet, /Read\((?:\.\/)?harness\/acceptance/, 'the bullet adds the Read deny on harness/acceptance/ to the builder\'s settings');
  assert.match(bullet, /--preflight/, 'the bullet wires acceptance.mjs --preflight before a build');
});
