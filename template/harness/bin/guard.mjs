#!/usr/bin/env node
// The guard (INSTALL.md G11; worst break B5: an agent weakens a check or a test so things go green).
// Shipped to installs as it is (Sprint 6, S6-1); Botracer runs the same file.
//   node harness/bin/guard.mjs [--base <rev>] [--red <path>:<sha1> ...]
// Compares the working tree (untracked included, ignored not) with --base (default HEAD).
// Exits 1, one RED line per finding:
//   a test file deleted · a test file weakened (fewer tests or assertions, more skips)
//   a --red file changed or removed after it was proven red · a new **confirmed** line in the backlog or intent
//   a path the project protects, added, changed or deleted
// No path is protected by default: the loop may change any file, the checks and the harness included
// (Kimmo, 2026-12-13: "no limits is better policy ... than limit all and open one by one - it never works").
// What it may not do is make its own work look green: weaken or delete a test, change the test it proved
// red, or confirm a card (the loop never confirms its own work; the PM agent or a person does, in a session; the backlog is the product's, one per repo). A change to
// the harness itself (harness/, agent rules, hooks, CI, package and linter config) is no finding; it is
// one `note` line, so the loop names those files on the commit and the app on the pull request.
// harness/autonomy.json → "guard": { "protect": ["<regex>", …] } protects paths in a project that wants it
// (person-confirmed content such as answer keys); "allow" takes paths back out of that list; "tests" adds
// to what counts as a test.
// Not in the hook: the hook has no base to compare with. The loop (loop.mjs) runs it every attempt.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.GUARD_ROOT
  ? path.resolve(process.env.GUARD_ROOT)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : 'HEAD';
const reds = args.flatMap((a, i) => (args[i - 1] === '--red' ? [a] : []));
// Existing tests a person named on the card for this change (`tests to change`): they may be rewritten,
// even with fewer asserts; never deleted (Kimmo, 2026-12-14, H47).
const mayChange = new Set(args.flatMap((a, i) => (args[i - 1] === '--may-change' ? [a] : [])));
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

let extra = {};
if (existsSync(path.join(ROOT, 'harness/autonomy.json'))) {
  try { extra = JSON.parse(readFileSync(path.join(ROOT, 'harness/autonomy.json'), 'utf8')).guard || {}; }
  catch { console.log('warn  harness/autonomy.json does not parse: the guard uses its defaults only, without the project\'s own paths'); }
}
const rx = (list) => (Array.isArray(list) ? list : []).map((s) => new RegExp(s));

// Paths the project protects (none by default), less what it opens again.
const PROTECTED = rx(extra.protect);
const ALLOW = rx(extra.allow);
const isProtected = (f) => PROTECTED.some((re) => re.test(f)) && !ALLOW.some((re) => re.test(f));
// The harness itself: named on the commit and the pull request, never refused.
const HARNESS = [/^harness\//, /^AGENTS\.md$/, /^CLAUDE\.md$/, /^\.claude\//, /^\.github\//, /^\.gitignore$/,
  /^package\.json$/, /^package-lock\.json$/, /^tsconfig[^/]*\.json$/, /^biome\.jsonc?$/, /^\.eslintrc/, /^eslint\.config\./,
  /^\.prettierrc/, /^prettier\.config\./];
const isHarness = (f) => HARNESS.some((re) => re.test(f));
const TESTS = [/(^|\/)[^/]+\.(test|spec)\.[cm]?[jt]sx?$/, /(^|\/)tests?\/.*\.[cm]?[jt]sx?$/, ...rx(extra.tests)];
const isTest = (f) => TESTS.some((re) => re.test(f));
// Where confirmations live: the backlog and the intent file (harness/choices.json may name them otherwise).
let CONFIRMS = ['backlog.md', 'intent.md'];
try { const c = JSON.parse(readFileSync(path.join(ROOT, 'harness/choices.json'), 'utf8')); CONFIRMS = [c.backlog || CONFIRMS[0], c.intent || CONFIRMS[1]]; } catch { /* the defaults */ }
const confirmedLines = (text) => (text || '').split('\n').filter((l) => /^\s*-\s*\*\*confirmed\*\*/i.test(l)).map((l) => l.trim());

const changed = new Map();
for (const l of git('diff', '--name-status', base).split('\n').filter(Boolean)) {
  const [s, ...f] = l.split('\t'); changed.set(f[f.length - 1], s[0]);
  if (s[0] === 'R') changed.set(f[0], 'D');
}
for (const f of git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean)) changed.set(f, 'A');

const count = (text, re) => (text.match(re) ?? []).length;
const strength = (text, file) => {
  if (file.endsWith('.py')) return { tests: count(text, /^\s*def test_/gm), asserts: count(text, /\bassert\b/g),
    skips: count(text, /pytest\.mark\.(skip|xfail)|pytest\.skip\(/g) };
  if (file.endsWith('.json')) return { tests: count(text, /"id"\s*:/g), asserts: count(text, /"pattern"|"expect"/g), skips: 0 };
  return { tests: count(text, /\b(test|it)\s*\(/g),
    asserts: count(text, /\bassert(\.\w+)?\s*\(|\bexpect\s*\(|\bt\.(equal|deepEqual|ok|is|true|false|throws)\w*\s*\(/g),
    skips: count(text, /\.(skip|only|todo)\s*\(|\{\s*(skip|todo)\s*:/g) };
};
const atBase = (f) => { try { return git('show', `${base}:${f}`); } catch { return null; } };

const findings = [];
for (const [file, status] of changed) {
  // A new test file is never a person-only change, even under a protected path (harness/test/): adding a test can't weaken a check.
  if (isProtected(file) && !(status === 'A' && isTest(file))) findings.push(`protected path ${status === 'D' ? 'deleted' : status === 'A' ? 'added' : 'changed'}: ${file}`);
  if (CONFIRMS.includes(file) && status !== 'D' && existsSync(path.join(ROOT, file))) {
    // Counted, not a set: a copy of a confirmed line already there is a new confirmation too.
    const was = new Map(); for (const l of confirmedLines(atBase(file))) was.set(l, (was.get(l) || 0) + 1);
    for (const l of confirmedLines(readFileSync(path.join(ROOT, file), 'utf8'))) {
      if (was.get(l)) was.set(l, was.get(l) - 1); else findings.push(`confirmed line written in ${file}: ${l.slice(0, 80)}`);
    }
  }
  if (!isTest(file)) continue;
  if (status === 'D') { findings.push(`test removed: ${file}`); continue; }
  const before = atBase(file);
  if (!before) continue; // a new test file is fine
  const a = strength(before, file); const b = strength(readFileSync(path.join(ROOT, file), 'utf8'), file);
  if (!mayChange.has(file) && (b.tests < a.tests || b.asserts < a.asserts || b.skips > a.skips)) findings.push(`test weakened: ${file} (tests ${a.tests}→${b.tests}, asserts ${a.asserts}→${b.asserts}, skips ${a.skips}→${b.skips})`);
}
for (const r of reds) {
  const i = r.lastIndexOf(':'); const file = r.slice(0, i); const sha = r.slice(i + 1);
  const p = path.join(ROOT, file);
  if (!existsSync(p)) findings.push(`red test removed after it was proven red: ${file}`);
  else if (createHash('sha1').update(readFileSync(p)).digest('hex') !== sha) findings.push(`red test changed after it was proven red: ${file}`);
}

const harness = [...changed].filter(([f, st]) => isHarness(f) && !(st === 'A' && isTest(f))).map(([f]) => f).sort();   // a new test changes no check
if (harness.length) console.log(`note  harness changed: ${harness.join(', ')}`);
for (const f of findings) console.log(`RED   ${f}`);
console.log(findings.length ? `guard: ${findings.length} findings` : `guard: clean against ${base}`);
process.exit(findings.length ? 1 : 0);
