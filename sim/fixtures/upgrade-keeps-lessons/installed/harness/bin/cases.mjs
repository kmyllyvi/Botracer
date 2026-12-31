// Shared facts about cases: who may confirm, how many are needed, and the counter.
// Imported by status.mjs, tripwire.mjs and replay.mjs so they can't disagree. Measures nothing itself.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Humans named in Step 0 who may confirm a case. Agents never confirm.
// Sam Rivera (owner). Whether anyone else may: "I don't know" (2026-11-15), so nobody else.
export const CONFIRMERS = ['Sam Rivera'];

// LEVEL-TABLE §4. Binding for a step with a model call (row C: S1 draft).
export const CASES_MIN = 5;

const CASES_DIR = join(ROOT, 'harness', 'cases');
const DRAFTS_DIR = join(CASES_DIR, 'drafts');

function readDir(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const file = join(dir, f);
      try {
        return { file, ...JSON.parse(readFileSync(file, 'utf8')) };
      } catch (e) {
        return { file, id: f, broken: String(e.message) };
      }
    });
}

export function isConfirmed(c) {
  return !c.broken && CONFIRMERS.includes(c.confirmedBy) && typeof c.confirmedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.confirmedOn);
}

// Confirmed cases live outside drafts/ and have a named confirmer and a date.
export function loadCases() {
  const top = readDir(CASES_DIR);
  return {
    confirmed: top.filter(isConfirmed),
    unconfirmed: top.filter((c) => !isConfirmed(c)), // outside drafts/ but not properly confirmed
    drafts: readDir(DRAFTS_DIR),
  };
}

export function countCases(step) {
  const { confirmed, drafts } = loadCases();
  const f = (c) => !step || c.step === step;
  return { confirmed: confirmed.filter(f).length, drafts: drafts.filter(f).length };
}

// N127: a confirmed case must not change under the code. Against a base ref, list confirmed
// cases changed or deleted unless the same diff re-confirms them (confirmedBy/confirmedOn).
export function changedConfirmedCases(base) {
  const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' });
  const diff = git('diff', '--name-status', base, '--', 'harness/cases');
  if (diff.status !== 0) return { error: `git diff against ${base} failed: ${diff.stderr.trim()}` };
  const bad = [];
  for (const line of diff.stdout.split('\n').filter(Boolean)) {
    const [status, path] = line.split('\t');
    if (!path.endsWith('.json') || path.includes('/drafts/')) continue;
    if (status.startsWith('A')) continue;
    const old = git('show', `${base}:${path}`);
    if (old.status !== 0) continue;
    let before;
    try { before = JSON.parse(old.stdout); } catch { continue; }
    if (!isConfirmed(before)) continue;
    if (status.startsWith('D')) { bad.push(before.id); continue; }
    const nowFile = join(ROOT, path);
    let now;
    try { now = JSON.parse(readFileSync(nowFile, 'utf8')); } catch { bad.push(before.id); continue; }
    const reconfirmed = isConfirmed(now) && (now.confirmedBy !== before.confirmedBy || now.confirmedOn !== before.confirmedOn);
    if (!reconfirmed) bad.push(before.id);
  }
  return { bad };
}
