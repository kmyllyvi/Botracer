// Private-name scan (worst break, step B1: a private name reaching GitHub). Shared by check.mjs
// (tracked and staged files), the pre-push hook (what is about to leave) and prove.mjs.
// The word list lives outside git: private/harness-names.txt. A missing or empty list refuses.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const LIST = path.join(ROOT, 'private/harness-names.txt');

export function patterns(listFile = LIST) {
  if (!existsSync(listFile)) return null;
  const lines = readFileSync(listFile, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  return lines.map((l) => (l.startsWith('re:') ? new RegExp(l.slice(3), 'i')
    : new RegExp(l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')));
}

// Hits in one text, reported by line number, never with the matched word.
export function scanText(text, pats) {
  const hits = [];
  text.split('\n').forEach((line, i) => { if (pats.some((p) => p.test(line))) hits.push(i + 1); });
  return hits;
}

const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

// Every tracked file plus the staged versions (what the next commit would hold).
export function scanTree(root = ROOT, pats = patterns()) {
  const files = git(['ls-files', '-z'], root).split('\0').filter(Boolean);
  const staged = git(['diff', '--cached', '--name-only', '-z', '--diff-filter=AM'], root).split('\0').filter(Boolean);
  const findings = [];
  for (const f of new Set([...files, ...staged])) {
    const p = path.join(root, f);
    if (!existsSync(p) || !statSync(p).isFile()) continue;
    const text = readFileSync(p, 'utf8');
    if (text.includes('\0')) continue; // binary
    for (const line of scanText(text, pats)) findings.push(`${f}:${line}`);
  }
  return findings;
}

// Commits in <range> (what a push would send): messages and added lines.
export function scanRange(range, root = ROOT, pats = patterns()) {
  const findings = [];
  const shas = git(['rev-list', range], root).split('\n').filter(Boolean);
  for (const sha of shas) {
    if (scanText(git(['log', '-1', '--format=%B', sha], root), pats).length) findings.push(`${sha.slice(0, 7)} message`);
    const added = git(['show', '--format=', '--unified=0', sha], root).split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++'));
    if (scanText(added.join('\n'), pats).length) findings.push(`${sha.slice(0, 7)} content`);
  }
  return findings;
}
