#!/usr/bin/env node
// Word caps on the rules and the lessons (intake #10 and #16, H93). A rules or lessons file with no limit only
// grows; at a cap a new lesson means merging and trimming what is there.
//   - The caps live in a committed settings file, harness/word-caps.json: { "caps": { "<file>": <words> } }.
//     For AGENTS.md (and CLAUDE.md) only the installed rules block counts: from the line
//     "## Harness (added by the install; ...)" to the next "## " heading or the end. The owner's own lines never do.
//   - Words are counted like `wc -w`: whitespace-separated. A file over its cap is red, naming the file and the count.
//   - The ratchet: a cap can only go down. The caps are compared with the committed settings at the base, the
//     merge-base of HEAD with develop (HEAD when there is no develop; `--base <rev>` picks another). A cap raised
//     or removed against it is red; lowered is green. A base without the settings file has nothing to compare.
//   - No settings file is red: the gate fails closed.
// Exit 0 green, 1 red. Run by check.mjs; shipped to installs as template/harness/bin/wordcaps.mjs.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SETTINGS = 'harness/word-caps.json';
const BLOCK = /^## Harness \(added by the install/;
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const git = (...a) => spawnSync('git', a, { cwd: ROOT, env: ENV, encoding: 'utf8' });

export const countWords = (text) => (text.match(/\S+/g) || []).length;

// The installed rules block of an AGENTS.md / CLAUDE.md; any other file counts whole.
export function counted(file, text) {
  if (!/(^|\/)(AGENTS|CLAUDE)\.md$/.test(file)) return text;
  const lines = text.split('\n');
  const start = lines.findIndex((l) => BLOCK.test(l));
  if (start < 0) return '';
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start, end).join('\n');
}

function parseCaps(text, where) {
  let j;
  try { j = JSON.parse(text); } catch (e) { throw new Error(`${where} does not parse: ${e.message}`); }
  if (!j || typeof j.caps !== 'object' || Array.isArray(j.caps)) throw new Error(`${where} has no "caps" object`);
  for (const [f, n] of Object.entries(j.caps)) if (!Number.isInteger(n) || n <= 0) throw new Error(`${where}: the cap for ${f} is not a whole number above 0`);
  return j.caps;
}

function baseRev() {
  const i = process.argv.indexOf('--base');
  if (i > 0 && process.argv[i + 1]) return process.argv[i + 1];
  for (const ref of ['develop', 'origin/develop']) {
    const mb = git('merge-base', 'HEAD', ref);
    if (mb.status === 0 && mb.stdout.trim()) return mb.stdout.trim();
  }
  return git('rev-parse', '--verify', '-q', 'HEAD').status === 0 ? 'HEAD' : null;
}

function main() {
  const lines = []; let red = 0;
  const bad = (m) => { lines.push(`RED   ${m}`); red++; };
  const file = path.join(ROOT, SETTINGS);
  if (!existsSync(file)) {
    console.log(`RED   wordcaps: no ${SETTINGS}; the caps live there (fails closed)`);
    console.log('wordcaps: red');
    return 1;
  }
  let caps;
  try { caps = parseCaps(readFileSync(file, 'utf8'), SETTINGS); } catch (e) { console.log(`RED   wordcaps: ${e.message}`); console.log('wordcaps: red'); return 1; }

  // The ratchet against the base.
  const base = baseRev();
  if (base) {
    const shown = git('show', `${base}:${SETTINGS}`);
    if (shown.status === 0) {
      let was = null;
      try { was = parseCaps(shown.stdout, `${SETTINGS} at the base`); } catch (e) { lines.push(`note  ${e.message}; nothing to compare`); }
      if (was) {
        for (const [f, n] of Object.entries(was)) {
          if (!(f in caps)) bad(`${f}: its cap of ${n} was removed; a cap can only go down (lower it, never remove or raise it)`);
          else if (caps[f] > n) bad(`${f}: cap raised from ${n} to ${caps[f]}; a cap can only go down`);
        }
      }
    }
  }

  // The counts.
  for (const [f, cap] of Object.entries(caps)) {
    const p = path.join(ROOT, f);
    if (!existsSync(p)) { lines.push(`note  ${f}: not there, nothing to count`); continue; }
    const n = countWords(counted(f, readFileSync(p, 'utf8')));
    const what = /(^|\/)(AGENTS|CLAUDE)\.md$/.test(f) ? `${f} (installed rules block)` : f;
    if (n > cap) bad(`${what}: ${n} words, over its cap of ${cap}; make room: turn a line into a check, merge it into a line already there, or delete one`);
    else lines.push(`ok    ${what}: ${n} of ${cap} words`);
  }
  for (const l of lines) console.log(l);
  const summary = Object.entries(caps).map(([f]) => f).join(', ');
  console.log(red ? `wordcaps: ${red} red` : `wordcaps: under the caps (${summary})`);
  return red ? 1 : 0;
}

const isMain = () => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } };
if (process.argv[1] && isMain()) process.exit(main());
