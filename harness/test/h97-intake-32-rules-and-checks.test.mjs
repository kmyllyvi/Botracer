// H97 (intake #32, 2026-12-21): five rules and checks every install should carry.
//   1. ready.mjs: on a repo whose commit hook checks only staged files, the full check must also run at
//      push and in CI. A staged-only hook with no full check at push (or none in CI) is red.
//   2. docchecks.mjs: an agent tool's pointer file (CLAUDE.md) must point at the one rules file (AGENTS.md,
//      by import or symlink). A CLAUDE.md that has become a copy of the text is a drift.
//   3. Three text lines in the installed rules or the gate-writing guide (hand work is never logged as the
//      pipeline's; a network check is its own step; a gate that waits has an owned way to open), and one
//      line in INSTALL.md: a client's own agent-tool hooks that must block set the tool's fail-closed flag.
//   4. prove.mjs carries a seed for 1 and one for 2 (the item's test plan).
// Checks 1 and 2 run in small temporary trees with a copy of each script (the harness copy and the one
// shipped in template/), so nothing here changes the repo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const put = (d, f, text, mode) => {
  mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
  writeFileSync(path.join(d, f), text);
  if (mode) chmodSync(path.join(d, f), mode);
};
const git = (d, ...a) => spawnSync('git', a, { cwd: d, encoding: 'utf8', env: { ...process.env, HOME: path.join(d, '..', 'home') } });

// --- 1. ready.mjs: a staged-only commit hook needs the full check at push and in CI ---------------------

const STAGED_ONLY_PKG = {
  name: 'seeded', version: '1.0.0', private: true,
  scripts: { test: 'node --test', lint: 'eslint .' },
  devDependencies: { husky: '^9.0.0', 'lint-staged': '^15.0.0' },
  'lint-staged': { '*.js': 'eslint --fix' },
};
const PRE_COMMIT = '#!/bin/sh\nnpx lint-staged\n';
const PRE_PUSH = '#!/bin/sh\nnpm test && node harness/bin/check.mjs\n';
const CI = [
  'name: ci', 'on: [push, pull_request]', 'jobs:', '  test:', '    runs-on: ubuntu-latest', '    steps:',
  '      - uses: actions/checkout@v4', '      - uses: actions/setup-node@v4', '      - run: npm ci',
  '      - run: npm test', '      - run: node harness/bin/check.mjs', '',
].join('\n');

// A repo ready.mjs is green on, apart from what the seed adds: git and node only, a local bare remote,
// an identity, every command allowed, no autonomy.json. HOME is a temp folder, the login shell is skipped.
function readyTree({ script, hook = false, prePush = false, ci = false }) {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'h97-ready-')));
  const d = path.join(base, 'repo'); mkdirSync(d); mkdirSync(path.join(base, 'home'));
  mkdirSync(path.join(base, 'remote.git'));
  spawnSync('git', ['init', '-q', '--bare'], { cwd: path.join(base, 'remote.git') });
  put(d, 'harness/bin/ready.mjs', readFileSync(path.join(ROOT, script), 'utf8'));
  put(d, 'harness/bin/check.mjs', "console.log('check: all green');\n");
  put(d, 'harness/ready.json', `${JSON.stringify({ tools: ['git', 'node'] }, null, 2)}\n`);
  put(d, '.claude/settings.json', `${JSON.stringify({ permissions: { allow: ['Bash'], deny: ['Read(**/.env*)', 'Read(**/*.pem)', 'Read(**/*.key)', 'Read(**/id_rsa*)', 'Read(**/id_dsa*)', 'Read(**/id_ecdsa*)', 'Read(**/id_ed25519*)'] } }, null, 2)}\n`);
  put(d, 'package.json', `${JSON.stringify(hook ? STAGED_ONLY_PKG : { name: 'seeded', version: '1.0.0', private: true, scripts: { test: 'node --test' } }, null, 2)}\n`);
  put(d, 'index.js', 'export const x = 1;\n');
  if (hook) put(d, '.husky/pre-commit', PRE_COMMIT, 0o755);
  if (prePush) put(d, '.husky/pre-push', PRE_PUSH, 0o755);
  if (ci) put(d, '.github/workflows/ci.yml', CI);
  git(d, 'init', '-q');
  git(d, 'config', 'user.name', 'Seed');
  git(d, 'config', 'user.email', 'seed@localhost');
  if (hook) git(d, 'config', 'core.hooksPath', '.husky');
  git(d, 'remote', 'add', 'origin', path.join(base, 'remote.git'));
  git(d, 'add', '.');
  git(d, 'commit', '-q', '--no-verify', '-m', 'seed');
  return d;
}
function ready(d) {
  const env = { ...process.env, HOME: path.join(d, '..', 'home'), SHELL: '/nonexistent-shell', READY_DIRS: '' };
  delete env.READY_ROOT;
  const r = spawnSync(process.execPath, [path.join(d, 'harness/bin/ready.mjs'), '--json'], { cwd: d, encoding: 'utf8', env, timeout: 120000 });
  let j = null; try { j = JSON.parse(r.stdout); } catch { /* reported below */ }
  assert.ok(j, `ready.mjs --json prints one JSON object:\n${r.stdout}${r.stderr}`);
  return { code: r.status, json: j, out: `${r.stdout}${r.stderr}` };
}
// A red line about the staged-only commit hook: it names the commit hook / staged files.
const hookReds = (j) => j.checks.filter((c) => c.level === 'red' && /staged|commit hook|pre-commit/i.test(c.text));
const reds = (j) => j.checks.filter((c) => c.level === 'red').map((c) => `${c.id}: ${c.text}`).join('\n');

for (const script of ['harness/bin/ready.mjs', 'template/harness/bin/ready.mjs']) {
  test(`${script}: the plain seeded repo is ready (no hook, nothing red)`, () => {
    const r = ready(readyTree({ script }));
    assert.equal(r.code, 0, `the baseline tree is ready, so a later red is the seed's:\n${reds(r.json)}`);
    assert.equal(hookReds(r.json).length, 0);
  });

  test(`${script}: a staged-only commit hook with no full check at push or in CI is red`, () => {
    const r = ready(readyTree({ script, hook: true }));
    assert.equal(r.code, 1, `exit 1:\n${r.out}`);
    const h = hookReds(r.json);
    assert.equal(h.length, 1, `one red line about the staged-only commit hook; reds:\n${reds(r.json)}`);
    assert.match(h[0].text, /push/i, 'the red line says the full check must run at push');
    assert.match(h[0].text, /\bCI\b|workflow|continuous integration/i, 'and in CI');
  });

  test(`${script}: a staged-only hook with the full check in CI but not at push is red`, () => {
    const r = ready(readyTree({ script, hook: true, ci: true }));
    assert.equal(r.code, 1, `exit 1:\n${r.out}`);
    assert.equal(hookReds(r.json).length, 1, `red about the missing push check; reds:\n${reds(r.json)}`);
    assert.match(hookReds(r.json)[0].text, /push/i);
  });

  test(`${script}: a staged-only hook with the full check at push but not in CI is red`, () => {
    const r = ready(readyTree({ script, hook: true, prePush: true }));
    assert.equal(r.code, 1, `exit 1:\n${r.out}`);
    assert.equal(hookReds(r.json).length, 1, `red about the missing CI check; reds:\n${reds(r.json)}`);
    assert.match(hookReds(r.json)[0].text, /\bCI\b|workflow|continuous integration/i);
  });

  test(`${script}: a staged-only hook with the full check at push and in CI is green`, () => {
    const r = ready(readyTree({ script, hook: true, prePush: true, ci: true }));
    assert.equal(hookReds(r.json).length, 0, `no red about the commit hook; reds:\n${reds(r.json)}`);
    assert.equal(r.code, 0, `ready:\n${reds(r.json)}`);
  });
}

// --- 2. docchecks.mjs: the pointer file points at the one rules file ------------------------------------

const RULES = [
  '# Agents working on this repo', '',
  '- Run the tests before every push.',
  '- No secrets in any file.',
  '- Keep the docs in step as you go.', '',
].join('\n');

function docTree({ script, claude }) {
  const d = realpathSync(mkdtempSync(path.join(tmpdir(), 'h97-doc-')));
  put(d, 'harness/bin/docchecks.mjs', readFileSync(path.join(ROOT, script), 'utf8'));
  put(d, 'harness/bin/backlog.mjs', readFileSync(path.join(ROOT, path.dirname(script), 'backlog.mjs'), 'utf8'));
  put(d, 'harness/docchecks.json', `${JSON.stringify({ docs: ['README.md'] }, null, 2)}\n`);
  put(d, 'README.md', '# Seeded\n\nThe rules are in AGENTS.md.\n');
  put(d, 'AGENTS.md', RULES);
  if (claude === 'symlink') symlinkSync('AGENTS.md', path.join(d, 'CLAUDE.md'));
  else if (claude !== null) put(d, 'CLAUDE.md', claude);
  spawnSync('git', ['init', '-q'], { cwd: d });
  return d;
}
function docchecks(d) {
  const r = spawnSync(process.execPath, [path.join(d, 'harness/bin/docchecks.mjs'), '--json'], { cwd: d, encoding: 'utf8' });
  let j = null; try { j = JSON.parse(r.stdout); } catch { /* reported below */ }
  assert.ok(j, `docchecks.mjs --json prints one JSON object:\n${r.stdout}${r.stderr}`);
  return j;
}
// A drift about CLAUDE.md as a pointer file: reported where CLAUDE.md is, and naming AGENTS.md.
const pointerDrifts = (j) => j.drifts.filter((x) => /^CLAUDE\.md\b/.test(String(x.where)) && /AGENTS\.md/.test(`${x.found} ${x.fix}`));

for (const script of ['harness/bin/docchecks.mjs', 'template/harness/bin/docchecks.mjs']) {
  test(`${script}: a CLAUDE.md that imports AGENTS.md is no drift`, () => {
    const j = docchecks(docTree({ script, claude: '@AGENTS.md\n' }));
    assert.deepEqual(pointerDrifts(j), [], JSON.stringify(j.drifts, null, 2));
  });

  test(`${script}: a CLAUDE.md that is a symlink to AGENTS.md is no drift`, () => {
    const j = docchecks(docTree({ script, claude: 'symlink' }));
    assert.deepEqual(pointerDrifts(j), [], JSON.stringify(j.drifts, null, 2));
  });

  test(`${script}: no CLAUDE.md at all is no drift`, () => {
    const j = docchecks(docTree({ script, claude: null }));
    assert.deepEqual(pointerDrifts(j), [], JSON.stringify(j.drifts, null, 2));
  });

  test(`${script}: a CLAUDE.md replaced by a copy of the rules text is a drift`, () => {
    const j = docchecks(docTree({ script, claude: RULES }));
    const p = pointerDrifts(j);
    assert.equal(p.length, 1, `one drift at CLAUDE.md naming AGENTS.md; drifts:\n${JSON.stringify(j.drifts, null, 2)}`);
    assert.match(p[0].fix, /@AGENTS\.md|symlink|import|point/i, 'the fix says how to point it back at AGENTS.md');
  });

  test(`${script}: a CLAUDE.md replaced by its own rules text (no import) is a drift`, () => {
    const j = docchecks(docTree({ script, claude: '# Rules\n\n- Always run the tests.\n- Never push to main.\n' }));
    assert.equal(pointerDrifts(j).length, 1, JSON.stringify(j.drifts, null, 2));
  });
}

// --- 3. The text lines ------------------------------------------------------------------------------------

// The installed rules and the gate-writing guide: what an install carries (INSTALL.md, template/).
function shipped() {
  const out = [];
  const walk = (rel) => {
    const abs = path.join(ROOT, rel);
    if (!existsSync(abs)) return;
    if (statSync(abs).isDirectory()) { for (const e of readdirSync(abs)) if (e !== 'node_modules') walk(path.join(rel, e)); return; }
    if (/\.(md|markdown)$/i.test(rel)) out.push({ file: rel, text: readFileSync(abs, 'utf8') });
  };
  walk('plugin/v0'); walk('template');
  return out;
}
// Sentences, with markdown line wraps joined.
// Table rows are not sentences.
const sentences = (text) => text.split("\n").filter((l) => !/^\s*\|/.test(l)).join("\n").replace(/\r/g, '').split(/\n\s*\n/).flatMap((p) => p.replace(/\s*\n\s*/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z*_(`])/));
const anySentence = (docs, pred) => docs.flatMap((d) => sentences(d.text).map((s) => ({ file: d.file, s }))).find(({ s }) => pred(s));

test('rule: hand-done work is never recorded under the pipeline\'s name', () => {
  const hit = anySentence(shipped(), (s) => /pipeline/i.test(s) && /\b(by hand|hand[- ]done|hand work|manual(ly)?)\b/i.test(s) && /\b(never|not)\b/i.test(s));
  assert.ok(hit, 'a sentence in plugin/v0/ or template/ says hand-done work is never logged as the pipeline\'s');
});

test('rule: a check that reaches the network runs as its own step', () => {
  const hit = anySentence(shipped(), (s) => /network/i.test(s) && /\bown step\b|\bseparate step\b/i.test(s));
  assert.ok(hit, 'a sentence in plugin/v0/ or template/ says a network check (a dependency audit) is its own step');
});

test('rule: a gate that waits has an owned way to open', () => {
  const hit = anySentence(shipped(), (s) => !s.includes("|") && /\bgate\b/i.test(s) && /\b(owned|owner)\b/i.test(s) && /\bway to open\b|\bwho opens it\b/i.test(s));
  assert.ok(hit, 'a sentence in plugin/v0/ or template/ says a gate that waits needs an owned way to open');
});

test('INSTALL.md: a client\'s agent-tool hooks that must block set the tool\'s fail-closed flag', () => {
  const hit = anySentence([{ file: 'plugin/v0/INSTALL.md', text: read('plugin/v0/INSTALL.md') }],
    (s) => /\bhooks?\b/i.test(s) && /fail[- ]closed/i.test(s) && /\b(flag|setting|option)\b/i.test(s) && /\bblock/i.test(s));
  assert.ok(hit, 'INSTALL.md has a line: agent-tool hooks that must block set the tool\'s fail-closed flag');
});

// --- 4. prove.mjs seeds -----------------------------------------------------------------------------------

const proveSeeds = () => read('harness/bin/prove.mjs').split(/\n(?=seed\()/).filter((b) => b.startsWith('seed('));

test('prove.mjs has a seed: a staged-only commit hook with no full check at push turns ready.mjs red', () => {
  const s = proveSeeds().find((b) => /ready\.mjs/.test(b) && /staged|lint-staged|pre-commit/i.test(b));
  assert.ok(s, 'a seed( … ) in harness/bin/prove.mjs runs ready.mjs on a staged-only hook');
  assert.match(s, /code:\s*1/, 'and expects it red');
});

test('prove.mjs has a seed: a CLAUDE.md replaced by text turns docchecks.mjs red', () => {
  const s = proveSeeds().find((b) => /docchecks\.mjs/.test(b) && /CLAUDE\.md/.test(b));
  assert.ok(s, 'a seed( … ) in harness/bin/prove.mjs runs docchecks.mjs on a CLAUDE.md that is a copy');
});
