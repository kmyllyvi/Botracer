// H93 (intake #10 and #16, 2026-11-23; ordered 2026-12-21): the rules and lessons files have a word cap that
// can only go down.
//   - The caps live in a committed settings file, `harness/word-caps.json`:
//       { "caps": { "harness/LESSONS.md": <words>, "AGENTS.md": <words> } }
//     For AGENTS.md only the installed rules block counts: from the line
//     "## Harness (added by the install; ...)" to the next "## " heading or the end of the file. The owner's
//     own lines above it never count.
//   - `node harness/bin/wordcaps.mjs` counts the words (whitespace-separated, like `wc -w`) and goes red
//     (exit 1) when a file is over its cap, with a message that names the file and the count.
//   - The ratchet: a cap can only go down. The caps are compared with the committed settings at the base,
//     the merge-base of HEAD with `develop` (HEAD itself when there is no `develop`); a cap raised (or
//     removed) against it is red, a cap lowered is green. No settings file is red (fails closed).
//   - `check.mjs` runs it as one of its gates; `prove.mjs` carries two seeds (over the cap; a raised cap);
//     the install ships the same script (template/harness/bin/, byte for byte) and INSTALL.md writes the
//     same settings file for clients.
// The script is run in small throw-away git repos (both the harness copy and the one shipped in template/),
// so the cases change nothing in this repo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const SCRIPTS = ['harness/bin/wordcaps.mjs', 'template/harness/bin/wordcaps.mjs'];

// git in a throw-away repo must never see this repo's hook variables (check.mjs, 2026-12-02).
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const git = (d, ...a) => {
  const r = spawnSync('git', ['-c', 'user.name=h93', '-c', 'user.email=h93@localhost', '-c', 'commit.gpgsign=false', ...a], { cwd: d, env: ENV, encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`);
  return r.stdout;
};

const words = (n, w = 'word') => Array.from({ length: n }, () => w).join(' ');
const BLOCK_HEAD = '## Harness (added by the install; delete this block to remove it)';
const agents = ({ owner = 20, block = 30 } = {}) =>
  `## Owner's own rules\n${words(owner, 'mine')}\n\n${BLOCK_HEAD}\n${words(block, 'rule')}\n`;
const caps = (c) => `${JSON.stringify({ caps: c }, null, 2)}\n`;

// A small repo on `develop` with the script, the two files and their caps, committed as the base.
function tree(script, { lessons = 80, capLessons = 100, capRules = 60, owner = 20, block = 30 } = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'h93-'));
  cpSync(path.dirname(path.join(ROOT, script)), path.join(d, 'harness/bin'), { recursive: true });
  writeFileSync(path.join(d, 'AGENTS.md'), agents({ owner, block }));
  writeFileSync(path.join(d, 'harness/LESSONS.md'), `${words(lessons, 'lesson')}\n`);
  writeFileSync(path.join(d, 'harness/word-caps.json'), caps({ 'harness/LESSONS.md': capLessons, 'AGENTS.md': capRules }));
  git(d, 'init', '-q', '-b', 'develop');
  git(d, 'add', 'AGENTS.md', 'harness');
  git(d, 'commit', '-q', '--no-verify', '-m', 'base');
  return d;
}
const run = (d) => {
  const r = spawnSync(process.execPath, [path.join(d, 'harness/bin/wordcaps.mjs')], { cwd: d, env: ENV, encoding: 'utf8', timeout: 60000 });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};
const setCaps = (d, c) => writeFileSync(path.join(d, 'harness/word-caps.json'), caps(c));

for (const script of SCRIPTS) {
  const tag = script.startsWith('template/') ? '[shipped]' : '[harness]';

  test(`${tag} ${script} exists`, () => {
    assert.ok(existsSync(path.join(ROOT, script)), `${script} is the word-cap gate`);
  });

  test(`${tag} under both caps: green`, () => {
    const r = run(tree(script));
    assert.equal(r.code, 0, r.out);
  });

  // Acceptance 1: the lessons file over its cap is red, and the message names the file and the count.
  test(`${tag} the lessons file over its cap: red, naming the file and the count`, () => {
    const d = tree(script);
    writeFileSync(path.join(d, 'harness/LESSONS.md'), `${words(137, 'lesson')}\n`);
    const r = run(d);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /harness\/LESSONS\.md/, 'the message names the file');
    assert.match(r.out, /\b137\b/, 'the message gives the count (137 words)');
    assert.match(r.out, /\b100\b/, 'the message gives the cap (100)');
  });

  test(`${tag} exactly at the cap is still green`, () => {
    const d = tree(script);
    writeFileSync(path.join(d, 'harness/LESSONS.md'), `${words(100, 'lesson')}\n`);
    const r = run(d);
    assert.equal(r.code, 0, r.out);
  });

  test(`${tag} the rules block over its cap: red, naming AGENTS.md`, () => {
    const d = tree(script);
    writeFileSync(path.join(d, 'AGENTS.md'), agents({ owner: 20, block: 130 }));
    const r = run(d);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /AGENTS\.md/, 'the message names the file');
  });

  test(`${tag} only the installed block counts: the owner's own lines never do`, () => {
    const d = tree(script);
    writeFileSync(path.join(d, 'AGENTS.md'), agents({ owner: 900, block: 30 }));
    const r = run(d);
    assert.equal(r.code, 0, `900 owner words above the block, 30 in it, cap 60: ${r.out}`);
  });

  test(`${tag} a section after the block is not part of it`, () => {
    const d = tree(script);
    writeFileSync(path.join(d, 'AGENTS.md'), `${agents({ owner: 20, block: 30 })}\n## Owner's notes after the block\n${words(500, 'later')}\n`);
    const r = run(d);
    assert.equal(r.code, 0, r.out);
  });

  // Acceptance 2: the ratchet. Raising a cap is red, lowering it is green.
  test(`${tag} raising a cap in the settings file: red`, () => {
    const d = tree(script);
    setCaps(d, { 'harness/LESSONS.md': 150, 'AGENTS.md': 60 });
    const r = run(d);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /harness\/LESSONS\.md/, 'the message names the cap that went up');
    assert.match(r.out, /rais|only go down|only be lowered/i, 'the message says a cap can only go down');
  });

  test(`${tag} raising a cap committed on a branch off develop: still red`, () => {
    const d = tree(script);
    git(d, 'checkout', '-q', '-b', 'work/raise');
    setCaps(d, { 'harness/LESSONS.md': 100, 'AGENTS.md': 90 });
    git(d, 'add', 'harness/word-caps.json');
    git(d, 'commit', '-q', '--no-verify', '-m', 'raise');
    const r = run(d);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /AGENTS\.md/, 'the message names the cap that went up');
  });

  test(`${tag} removing a cap counts as raising it: red`, () => {
    const d = tree(script);
    setCaps(d, { 'AGENTS.md': 60 });
    const r = run(d);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /harness\/LESSONS\.md/);
  });

  test(`${tag} lowering a cap: green`, () => {
    const d = tree(script);
    setCaps(d, { 'harness/LESSONS.md': 90, 'AGENTS.md': 50 });
    const r = run(d);
    assert.equal(r.code, 0, r.out);
  });

  test(`${tag} lowering a cap committed on a branch off develop: green`, () => {
    const d = tree(script);
    git(d, 'checkout', '-q', '-b', 'work/lower');
    setCaps(d, { 'harness/LESSONS.md': 85, 'AGENTS.md': 60 });
    git(d, 'add', 'harness/word-caps.json');
    git(d, 'commit', '-q', '--no-verify', '-m', 'lower');
    const r = run(d);
    assert.equal(r.code, 0, r.out);
  });

  test(`${tag} no settings file: red (fails closed)`, () => {
    const d = tree(script);
    git(d, 'rm', '-q', 'harness/word-caps.json');
    git(d, 'commit', '-q', '--no-verify', '-m', 'drop caps');
    const r = run(d);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /word-caps\.json/, 'the message names the missing settings file');
  });
}

// --- This repo: the caps are set, it is under them, and the gate is wired in -----------------------------

test('this repo commits harness/word-caps.json with caps for the lessons file and the rules block', () => {
  assert.ok(existsSync(path.join(ROOT, 'harness/word-caps.json')), 'harness/word-caps.json exists');
  const c = JSON.parse(read('harness/word-caps.json')).caps;
  for (const f of ['harness/LESSONS.md', 'AGENTS.md']) {
    assert.ok(Number.isInteger(c?.[f]) && c[f] > 0, `a whole-number cap for ${f}`);
  }
});

test('this repo is under its caps (wordcaps.mjs green here)', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'harness/bin/wordcaps.mjs')], { cwd: ROOT, env: ENV, encoding: 'utf8', timeout: 60000 });
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
});

test('check.mjs runs the word-cap gate', () => {
  assert.match(read('harness/bin/check.mjs'), /wordcaps\.mjs/);
});

test('prove.mjs carries two word-cap seeds (over the cap; a raised cap)', () => {
  const src = read('harness/bin/prove.mjs');
  const seeds = src.match(/seed\(\s*'[^']*\bcap/gi) || [];
  assert.ok(seeds.length >= 2, `at least two seeds whose names mention the cap, found ${seeds.length}`);
  assert.match(src, /word-caps\.json/, 'a seed raises a cap in the settings file');
  assert.match(src, /LESSONS\.md/, 'a seed pushes the lessons file over its cap');
});

test('the install ships the same script, byte for byte', () => {
  const a = path.join(ROOT, 'harness/bin/wordcaps.mjs'); const b = path.join(ROOT, 'template/harness/bin/wordcaps.mjs');
  assert.ok(existsSync(a) && existsSync(b), 'both copies exist');
  assert.ok(readFileSync(a).equals(readFileSync(b)), 'template/harness/bin/wordcaps.mjs matches harness/bin/wordcaps.mjs');
});

test('INSTALL.md writes the same caps for clients', () => {
  const doc = read('plugin/v0/INSTALL.md');
  assert.match(doc, /harness\/word-caps\.json/, 'INSTALL.md names the settings file it writes');
  assert.match(doc, /wordcaps\.mjs/, 'INSTALL.md names the gate it copies');
});
