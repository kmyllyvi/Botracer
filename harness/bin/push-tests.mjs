#!/usr/bin/env node
// Push gate (Kimmo, 2026-12-26: "Yes, only tests for changed files"): on a work/, fix/ or sprint/ push,
// runs the unit tests that touch the files changed since the branch left develop. Seconds, not minutes;
// the full check still runs on develop and in CI. Browser, e2e and real-service tests are left to CI.
// Usage: node harness/bin/push-tests.mjs <local_sha> [--list]
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const sha = process.argv[2] || 'HEAD';
const listOnly = process.argv.includes('--list');

// The tests get no GIT_* variable. Run from the pre-push hook, git hands its own GIT_DIR down, and a test that runs
// `git init --bare` for a practice remote then re-inits this repo as bare instead: core.bare=true, the checkout's
// files unreadable to git, Build red (seen 2026-12-27). check.mjs strips them the same way.
export const testEnv = (env = process.env) => Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith('GIT_')));

export function pick(changed, testFiles, read) {
  const slow = /(-browser|-real|e2e)[^/]*\.test\.mjs$/;
  const tests = testFiles.filter(t => !slow.test(t));
  const out = new Set(changed.filter(f => tests.includes(f)));
  const names = changed.filter(f => /\.(mjs|js|html|json)$/.test(f) && !f.endsWith('.test.mjs')).map(f => basename(f));
  for (const t of tests) {
    if (out.has(t)) continue;
    let src; try { src = read(t); } catch { continue; }
    if (names.some(n => src.includes(n))) out.add(t);
  }
  return [...out].sort();
}

if (process.argv[1] && realpathSync(resolve(process.argv[1])) === fileURLToPath(import.meta.url)) {
  let base;
  try { base = git('merge-base', sha, 'origin/develop'); } catch { console.log('push tests: no origin/develop to compare with, skipped'); process.exit(0); }
  const changed = git('diff', '--name-only', '--diff-filter=AMR', base, sha).split('\n').filter(Boolean);
  const testFiles = git('ls-files', '*.test.mjs').split('\n').filter(Boolean);
  const run = pick(changed, testFiles, f => readFileSync(f, 'utf8'));
  if (listOnly) { console.log(run.join('\n')); process.exit(0); }
  if (!run.length) { console.log('push tests: no tests touch the changed files'); process.exit(0); }
  console.log(`push tests: ${run.length} test file(s) for the changed files`);
  const r = spawnSync('node', ['--test', '--test-reporter=dot', ...run], { stdio: 'inherit', timeout: 120000, env: testEnv() });
  if (r.error || r.status === null) { console.log('WARN  push tests: the run took over 2 minutes and was stopped; pushing, CI runs the full tests'); process.exit(0); }
  if (r.status !== 0) { console.log('RED   push tests: a test for a changed file fails, not pushed'); process.exit(1); }
  console.log('push tests: green');
}
