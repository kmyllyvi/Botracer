// H63 (Kimmo, 2026-12-14): the install's questions in plain English, no code. "no 'code' just say in plain
// english: 'Allow Claude to xyz'". The owner answering a *Question for you* card shouldn't need to read a
// command line, a flag or a file name. Commands, flags and paths go behind a "details" fold, or are left out.
//
// What this holds the build to:
//   - plugin/app/plain-question.mjs exports codeIn(text): the code bits found in a question or an answer
//     (a command line, a --flag, a file path, `backticks`), [] when it reads plainly. No SDK import, so it
//     can be tested on its own.
//   - ask_owner (plugin/app/install.mjs) uses it: a question or answer with code in it is sent back to the
//     agent to reword, not shown. The tool's description says plain words; a `details` field carries the
//     technical part, and the page shows it behind a fold.
//   - plugin/v0/INSTALL.md says the same, and the agent question (found so far, 1) reads plainly.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(APP, '..', '..');
const MOD = path.join(APP, 'plain-question.mjs');
const read = (p) => readFileSync(p, 'utf8');

const load = async () => {
  assert.ok(existsSync(MOD), 'plugin/app/plain-question.mjs exists: the plain-words check for install questions');
  const m = await import(MOD);
  assert.equal(typeof m.codeIn, 'function', 'plain-question.mjs exports codeIn(text)');
  return m.codeIn;
};

// Seen in a test install (H63, found so far 1), and others of the same kind.
const CODE = [
  'The build loop will run Claude Code as: claude -p --permission-mode acceptEdits --output-format json. OK?',
  'Use codex exec --full-auto for the loop?',
  'Switch on the hook in harness/hooks/pre-push?',
  'Should the install write harness/choices.json now?',
  'Run `npm test` before each commit?',
  'Keep the key in .env.local?',
  'Add a --no-verify escape for emergencies?',
];

// What the owner should see instead: plain words, including ordinary hyphens, apostrophes and product names.
const PLAIN = [
  'Allow Claude to build each confirmed item on its own and change files without asking you each time?',
  'Yes, use it', 'No, hand items over myself', "I don't know",
  'When the product runs, should errors also go to an error tracker?',
  'Sentry', 'GlitchTip (open source, self-hostable)', 'Not now',
  'Should agents plan, write the tests, build, check and merge without you?',
  'Is Node 22 or newer on every machine that commits?',
  'Run the checks before every commit on this Mac?',
];

test('codeIn finds the command, flag or path in a question that reads badly', async () => {
  const codeIn = await load();
  for (const q of CODE) {
    const got = codeIn(q);
    assert.ok(Array.isArray(got), `codeIn returns a list: ${q}`);
    assert.ok(got.length > 0, `code found in: ${q}`);
  }
});

test('codeIn finds nothing in plain questions and answers', async () => {
  const codeIn = await load();
  for (const q of PLAIN) assert.deepEqual(codeIn(q), [], `reads plainly: ${q}`);
});

test('the found-so-far autonomy question: the old wording fails, the plain wording passes', async () => {
  const codeIn = await load();
  const old = 'The build loop will run Claude Code as: claude -p --permission-mode acceptEdits --output-format json. OK?';
  const found = codeIn(old).join(' ');
  assert.match(found, /--permission-mode|acceptEdits|claude -p/, 'the command is what it points at');
  assert.deepEqual(codeIn('Allow Claude to build each confirmed item on its own and change files without asking you each time?'), []);
});

// install.mjs imports the Agent SDK, which a bare checkout may not have installed, so its ask_owner is read
// as source. The checks below are on what it says and wires, not on how it is written.
const install = read(path.join(APP, 'install.mjs'));
const askOwner = (() => {
  const i = install.indexOf("tool('ask_owner'");
  assert.ok(i >= 0, 'install.mjs defines the ask_owner tool');
  const j = install.indexOf('\n  ]});', i);
  return install.slice(i, j > i ? j : i + 3000);
})();

test('ask_owner refuses a question or answer with code in it, so the agent rewords it', () => {
  assert.ok(/from '\.\/plain-question\.mjs'/.test(install), 'install.mjs uses the plain-words check');
  assert.ok(/codeIn\(/.test(askOwner), 'ask_owner runs codeIn on what it is about to show');
  assert.ok(/a\.answers/.test(askOwner), 'the answers are checked too');
  assert.ok(/isError:\s*true/.test(askOwner), 'a question with code goes back to the agent as an error');
});

test("ask_owner's description says plain words, no commands, flags or paths, and offers a details line", () => {
  const desc = (askOwner.match(/tool\('ask_owner',\s*(['"`])([\s\S]*?)\1/) || [])[2] || '';
  assert.match(desc, /plain/i, 'the description asks for plain words');
  assert.match(desc, /command/i, 'it names commands');
  assert.match(desc, /flag/i, 'it names flags');
  assert.match(desc, /path|file name/i, 'it names paths');
  assert.ok(/details:\s*z\./.test(askOwner), 'ask_owner takes a details field for the technical part');
});

test('the page shows the technical part behind a fold, never in the question', () => {
  assert.ok(/question:\s*r\.question\s*&&\s*\{[^}]*details/.test(install), 'the view passes the question\'s details to the page');
  const html = read(path.join(APP, 'index.html'));
  const i = html.indexOf('id="iq"');
  assert.ok(i >= 0, 'the Question for you card is there');
  const card = html.slice(i, i + 2500);
  assert.ok(/<details/.test(card), 'the card has a details fold');
  assert.ok(/q\.details/.test(card), 'the fold shows the question\'s details');
});

test("INSTALL.md's rule for questions: plain words, no commands, flags or paths, technical part in details", () => {
  const pb = read(path.join(ROOT, 'plugin', 'v0', 'INSTALL.md'));
  const paras = pb.split(/\n\s*\n/);
  const rule = paras.find((p) => /plain/i.test(p) && /command/i.test(p) && /flag/i.test(p) && /path/i.test(p) && /details/i.test(p) && /question/i.test(p));
  assert.ok(rule, 'one paragraph of INSTALL.md says questions are plain words, with commands, flags and paths behind details');
  assert.doesNotMatch(pb, /Put the command to the owner/, 'the agent question no longer puts the command to the owner');
  assert.match(pb, /Allow Claude to build each/, 'the agent question is asked in plain words');
});
