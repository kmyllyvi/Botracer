// H86 (Kimmo, 2026-12-16: installs get "Same as Botracer"; split 2026-12-18): only the setup default.
// The setup question's default is "run toward your goals" (the app's 5, harness/autonomy.json level 4);
// "I don't know" takes it and lists it under *what I set by default*; a new install writes level 4.
// Not here: what levels 2–4 do (H90), a miss dropping a level (H89).
//   plugin/app/index.html   the page's starting answer is 5; 5 is a real answer, "run toward your goals", in plain
//                           words (no file paths); "I don't know" is an answer to the level question
//   plugin/app/lib.mjs      pretick() turns the workflow on at 5 and for "idk"; buildChoices() writes level 5 for
//                           "idk" and names it in choices.setByDefault (a picked level is not listed there)
//   plugin/v0/INSTALL.md    Step 0: the default is 4, "don't know" takes 4; G11's autonomy.json gets level 4
// Started from the parked harness/test/h86-level4-default.test.mjs on parked/H86, narrowed to the default.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');
process.env.HOME = mkdtempSync(path.join(tmpdir(), 'h86-home-'));   // lib.mjs keeps its app home under HOME
const lib = await import(pathToFileURL(path.join(ROOT, 'plugin/app/lib.mjs')).href);

const html = read('plugin/app/index.html');
const levelLine = () => (html.match(/^const LEVEL = .*$/m) || [''])[0];
// The level question as qRow draws it: from the slider branch to the line after it.
const slider = () => { const i = html.indexOf("if (opts === 'slider')"); return i < 0 ? '' : html.slice(i, html.indexOf('\n  const cur', i)); };

test('the app starts the level question at 5 (run toward your goals)', () => {
  const m = html.match(/setup:\s*\{[^}]*\blevel:\s*(\d+)/);
  assert.ok(m, 'index.html has a starting setup with a level');
  assert.equal(Number(m[1]), 5, `the starting level is 5, not ${m[1]}`);
});

test('level 5 is an answer, "run toward your goals", said in plain words', () => {
  const s = slider();
  assert.ok(s, 'the level slider is drawn in qRow');
  assert.match(s, /run toward your goals/i, 'level 5 says "run toward your goals"');
  assert.doesNotMatch(s, /<span class="opt soon">\s*5\b/, 'level 5 is not drawn as "soon" (not offered)');
  const L = levelLine();
  const five = (L.match(/\b5:\s*(['"`])((?:\\.|(?!\1).)*)\1/) || [])[2] || '';
  assert.ok(five, 'LEVEL has a sentence for 5');
  assert.match(five, /goal/i, `level 5 says the agents work toward your goals: "${five}"`);
  assert.match(five, /weekly|report/i, `level 5 says what you read: "${five}"`);
  assert.doesNotMatch(five, /\b[\w-]+\.(json|md|mjs)\b|harness\//, 'the sentence names no file (owner-facing words)');
});

test('"I don\'t know" is an answer to the level question and is listed under what I set by default', () => {
  assert.match(slider(), /idk/, 'the level slider offers "I don\'t know" (idk)');
  assert.match(html, /what I set by default/, 'the page names the list "what I set by default"');
});

test('pretick: level 5 and "idk" turn the workflow on', () => {
  for (const level of [5, 'idk']) assert.ok(lib.pretick({ level }).on.includes('workflow'), `workflow on for level ${level}`);
});

const choicesFor = (setup) => {
  const p = lib.pretick(setup);
  return lib.buildChoices({ mode: 'greenfield', owner: 'Sam Rivera', setup, picks: p, rows: p.rows });
};
const hasLevel = (c) => (c.setByDefault || []).some((d) => d === 'level' || d?.key === 'level');

test('buildChoices: "idk" writes level 5 and lists it under what I set by default', () => {
  const c = choicesFor({ level: 'idk', review: 'agent' });
  assert.equal(c.setup.level, 5, `choices.setup.level for "idk": ${c.setup.level}`);
  assert.ok(Array.isArray(c.setByDefault), 'choices.setByDefault is a list');
  assert.ok(hasLevel(c), `level is in setByDefault: ${JSON.stringify(c.setByDefault)}`);
});

test('buildChoices: a level the owner picked is kept and not listed as a default', () => {
  for (const level of [5, 2]) {
    const c = choicesFor({ level, review: 'agent' });
    assert.equal(c.setup.level, level, `choices.setup.level for ${level}`);
    assert.ok(!hasLevel(c), `picked level ${level} is not in setByDefault: ${JSON.stringify(c.setByDefault)}`);
  }
});

// Step 0's autonomy question: the paragraph from "**Autonomy:**" to the next numbered question.
const install = read('plugin/v0/INSTALL.md');
const step0 = () => { const i = install.indexOf('**Autonomy:**'); return i < 0 ? '' : install.slice(i, install.indexOf('**The agent the loop runs**', i)); };

test('INSTALL.md Step 0: the default is 4, and "don\'t know" takes 4 and lists it', () => {
  const s = step0();
  assert.ok(s, 'INSTALL.md has the Autonomy question');
  assert.match(s, /The default is \*\*4\*\*/, 'the default is **4**');
  assert.doesNotMatch(s, /The default is \*\*1\*\*/, 'the default is no longer **1**');
  assert.match(s, /Don.t know\*? takes 4/i, '"Don\'t know" takes 4');
  assert.match(s, /what I set by default/, 'and lists it under what I set by default');
  assert.match(s, /run toward (your|the owner.s) goals/i, 'level 4 is named "run toward your goals" in plain words');
});

test('INSTALL.md G11: a new install writes level 4 in harness/autonomy.json', () => {
  const i = install.indexOf('- **`harness/autonomy.json`**:');
  assert.ok(i >= 0, 'G11 lists what harness/autonomy.json holds');
  const block = install.slice(i, install.indexOf('These defaults go under', i));
  const lvl = (block.match(/^\s*- `level`:\s*(.*)$/m) || [])[1] || '';
  assert.ok(lvl, 'G11 names the `level` it writes');
  assert.match(lvl, /\b4\b/, `the level written is 4 (Step 0's default): "${lvl}"`);
  assert.doesNotMatch(lvl, /^1;/, 'the level written is no longer a fixed 1');
  const g11 = install.slice(install.indexOf('**G11.'), i);
  assert.doesNotMatch(g11, /\*\*Only at level 1\*\*/, 'G11 is written at level 4 too, not "only at level 1"');
});
