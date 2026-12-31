#!/usr/bin/env node
// Commit by item (LESSONS, L27): one commit per item or topic. Report-only: a non-merge commit on this branch
// (not on the base) whose subject names three or more distinct cards (H12, E3, S8-2) is listed as a warning.
// Always exits 0; run by check.mjs as an `info` line. `--base <rev>` picks another base.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const git = (...a) => spawnSync('git', a, { cwd: ROOT, env: ENV, encoding: 'utf8' });

// Distinct card ids a subject names (capitals only): ["H2", "H3", "H4"].
export function cardsNamed(subject) {
  return [...new Set((subject.match(/\b(?:H\d+|E\d+(?:-\d+)?|S\d+-\d+)\b/g) || []))];
}
export const LIMIT = 3;

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const i = process.argv.indexOf('--base');
  let base = i > 0 ? process.argv[i + 1] : null;
  for (const b of base ? [] : ['origin/develop', 'develop']) {
    const r = git('merge-base', 'HEAD', b);
    if (r.status === 0 && r.stdout.trim()) { base = r.stdout.trim(); break; }
  }
  if (!base) { console.log('commitsize: no base, nothing to compare'); process.exit(0); }
  const log = git('log', '--no-merges', '--format=%h %s', `${base}..HEAD`).stdout.trim().split('\n').filter(Boolean);
  const wide = log.filter((l) => cardsNamed(l.slice(l.indexOf(' ') + 1)).length >= LIMIT);
  for (const l of wide) console.log(`WARN  commitsize: one commit names ${cardsNamed(l.slice(l.indexOf(' ') + 1)).join(', ')}: ${l}`);
  console.log(`commitsize: ${log.length} branch commits, ${wide.length} naming ${LIMIT}+ cards (warning only)`);
}
