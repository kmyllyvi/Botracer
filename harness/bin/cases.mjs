// Shared case logic (INSTALL.md Step 2, item 1; N30, N127). Imported by replay.mjs and status.mjs.
// A case is one practice install (sim fixture) whose expected result the owner confirmed.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CASES = path.join(ROOT, 'harness/cases');
// Who may confirm a backlog item for the loop (loop.mjs reads this). Kimmo only (Sprint 6, S6-5, 2026-12-05).
export const CONFIRMERS = ['Kimmo'];

const load = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json'))
  .map((f) => ({ file: path.relative(ROOT, path.join(dir, f)), ...JSON.parse(readFileSync(path.join(dir, f), 'utf8')) })) : []);

export const confirmed = () => load(CASES).filter((c) => c.confirmedBy);
export const drafts = () => load(path.join(CASES, 'drafts'));

// The revision sim/run.sh stamps on every results line: the last commit touching the installer.
export function installerRevision() {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
  // The same paths sim/run.sh labels a run with: the installer reads the module manifests in Step 3 (IN-4).
  const paths = ['plugin/v0/INSTALL.md', 'docs/LEVEL-TABLE.md', 'plugin/modules'];
  const rev = git('log', '-1', '--format=%h', '--', ...paths);
  const dirty = git('status', '--porcelain', '--', ...paths) !== '';
  return { rev, dirty };
}

// Latest results.log line per fixture: { rev, dirty, passed, total, at }.
export function latestResults() {
  const log = path.join(ROOT, 'sim/results.log');
  const out = {};
  if (!existsSync(log)) return out;
  for (const line of readFileSync(log, 'utf8').split('\n')) {
    const m = line.match(/^(\S+) \| INSTALL\.md ([0-9a-f]+)(\+dirty)?\S* \| (\S+) #\d+ \| (\d+)\/(\d+) \|/);
    if (m) out[m[4]] = { at: m[1], rev: m[2], dirty: Boolean(m[3]), passed: Number(m[5]), total: Number(m[6]) };
  }
  return out;
}

// N127: a confirmed case changed or deleted against a base ref fails, unless the same diff
// re-confirms it (confirmedBy or confirmedOn changed to a named human).
export function changedAgainstBase(base) {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
  const changed = git('diff', '--name-status', base, '--', 'harness/cases').split('\n').filter(Boolean)
    .map((l) => l.split('\t')).filter(([s, f]) => /^[MD]/.test(s) && !f.includes('/drafts/'));
  const failures = [];
  for (const [status, file] of changed) {
    if (status.startsWith('D')) { failures.push(file); continue; }
    const diff = git('diff', base, '--', file);
    if (!/^\+\s*"confirmed(By|On)":\s*"[^"]+"/m.test(diff)) failures.push(file);
  }
  return failures;
}
