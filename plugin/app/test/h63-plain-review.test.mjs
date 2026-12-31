// H63 review findings (2026-12-25). 1: INSTALL.md must not script a question its own plain-words rule
// forbids. 2: codeIn must not refuse ordinary words the owner knows ("git hook", "and/or", "CI/CD",
// "Next.js", "macOS"): each wrongly refused question costs the install a turn.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { codeIn } from '../plain-question.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

test('codeIn reads ordinary words as plain', () => {
  for (const q of [
    'May I switch on a git hook?',
    'Should alerts go to chat and/or email?',
    'Is there CI/CD for this repo?',
    'Is this a Next.js app?',
    'Does everyone work on macOS?',
    'Is it an iOS or Android app, or both?',
    'Is Node.js installed on every machine?',
  ]) assert.deepEqual(codeIn(q), [], `reads plainly: ${q}`);
});

test('codeIn still finds code after the narrowing', () => {
  for (const q of [
    'Run npm test before each commit?',
    'Look in .cursor/rules/ for agent rules?',
    'Keep the log in /var/log/app?',
    'Write ./setup first?',
    'Add a block to AGENTS.md?',
    'Set permissionMode to acceptEdits?',
  ]) assert.ok(codeIn(q).length > 0, `code found in: ${q}`);
});

test("every question INSTALL.md scripts for the owner passes its own plain-words rule", () => {
  const pb = readFileSync(path.join(ROOT, 'plugin', 'v0', 'INSTALL.md'), 'utf8');
  const bad = [];
  for (const m of pb.matchAll(/(\*\*|\*)([^*\n][^*]*?\?)\1/g)) {
    const code = codeIn(m[2]);
    if (code.length) bad.push(`line ${pb.slice(0, m.index).split('\n').length}: ${m[2].replace(/\s+/g, ' ')} -> ${code.join(', ')}`);
  }
  assert.deepEqual(bad, [], 'scripted questions with code in them');
});
