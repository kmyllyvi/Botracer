#!/usr/bin/env node
// Do two installed lines pull against each other? (Sprint 8, S8-8; docs/HARNESS-INTAKE.md #28, static half.)
// Looks across the agent file (AGENTS.md), the playbooks and the skill files for pairs of rule lines about the
// same thing with opposite verbs: always / never, must / must not, do / don't. REPORT ONLY: it prints
// candidates for a person to call a real clash or noise, never fails a commit. No model, no cost.
//   node harness/bin/clash.mjs            candidate pairs, each with file:line
//   node harness/bin/clash.mjs --json     the same as JSON
// How a pair is found: each rule line gets a polarity (a "never / must not / don't / do not / no" marker is
// negative; "always / must / every / each" is positive; a bare imperative is positive) and a set of stems of
// its content words. Two lines are a candidate when their polarity is opposite and they share enough stems:
// 2 when one carries an explicit marker on each side (always vs never), 3 when a side is a bare imperative.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STOP = new Set('a an the and or of to in on at for with by from as is are be it its this that these those you your we our they their then than so if when while not no never always must do does don dont only any all each every can will should may one into out up'.split(' '));
const NEG = /\b(never|must not|do not|don't|dont|shall not|cannot|can't|no one|nobody|nothing|without)\b|(^|[\s(*-])no\s+\w/i;
const EXPLICIT_POS = /\b(always|must|every|each|shall)\b/i;
const stem = (w) => w.toLowerCase().replace(/(ing|ed|es|s)$/, '');
export const keys = (s) => new Set(s.toLowerCase().replace(/[`*_#>|()[\]"“”'’.,;:!?/\\-]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map(stem));
export const polarity = (s) => (NEG.test(s) ? 'neg' : 'pos');

export function ruleLines(file, text) {
  const out = []; let fence = false, front = false, n = 0;
  for (const raw of text.split('\n')) {
    n++;
    if (/^```/.test(raw)) { fence = !fence; continue; }
    if (n === 1 && raw === '---') { front = true; continue; }
    if (front) { if (raw === '---') front = false; continue; }
    if (fence || !raw.trim() || /^#/.test(raw) || /^\s*\|/.test(raw)) continue;
    // A rule is a bullet, a numbered line or a prose line; split a long one at sentence ends.
    for (const sent of raw.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').split(/(?<=[.:;])\s+/)) {
      if (sent.trim().split(/\s+/).length >= 4) out.push({ file, line: n, text: sent.trim() });
    }
  }
  return out;
}

export function clashes(lines) {
  const ks = lines.map((l) => keys(l.text));
  const found = [];
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const a = lines[i], b = lines[j];
    if (a.file === b.file && a.line === b.line) continue;
    const pa = polarity(a.text), pb = polarity(b.text);
    if (pa === pb) continue;
    const shared = [...ks[i]].filter((k) => ks[j].has(k));
    const explicit = (x, p) => (p === 'neg' ? NEG.test(x) : EXPLICIT_POS.test(x));
    const need = explicit(a.text, pa) && explicit(b.text, pb) ? 2 : 3;
    const small = Math.min(ks[i].size, ks[j].size) || 1;
    if (shared.length >= need && shared.length / small >= 0.5) found.push({ a, b, shared, score: shared.length / small + shared.length / 10 });
  }
  return found.sort((x, y) => y.score - x.score);
}

export function installedLines(root) {
  const files = [];
  const add = (f) => { if (existsSync(path.join(root, f))) files.push(f); };
  add('AGENTS.md');
  const pb = path.join(root, 'harness/playbooks');
  if (existsSync(pb)) for (const f of readdirSync(pb).sort()) if (f.endsWith('.md')) files.push(`harness/playbooks/${f}`);
  const sk = path.join(root, 'harness/adapters/claude/skills');
  if (existsSync(sk)) for (const d of readdirSync(sk).sort()) add(`harness/adapters/claude/skills/${d}/SKILL.md`);
  return files.flatMap((f) => ruleLines(f, readFileSync(path.join(root, f), 'utf8')));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const lines = installedLines(process.env.CLASH_ROOT || ROOT), found = clashes(lines);
  if (process.argv.includes('--json')) console.log(JSON.stringify(found.map((c) => ({ a: c.a, b: c.b, shared: c.shared })), null, 1));
  else {
    for (const c of found) console.log(`pair  ${c.a.file}:${c.a.line} "${c.a.text.slice(0, 110)}"\n  vs  ${c.b.file}:${c.b.line} "${c.b.text.slice(0, 110)}"\n      about: ${c.shared.join(', ')}`);
    console.log(`clash: ${found.length} candidate pair${found.length === 1 ? '' : 's'} in ${lines.length} rule lines (report only; a person calls each a real clash or noise)`);
  }
}
