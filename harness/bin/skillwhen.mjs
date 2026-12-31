#!/usr/bin/env node
// Every installed skill says when to use it (Sprint 8, S8-7; docs/HARNESS-INTAKE.md #29).
// An agent picks a skill by its description. "X helper. Follows playbook Y" names a file but not the moment,
// so the skill only runs when someone types its slash command. A description passes with "use when …"
// (also whenever / if / after / before) or a quoted phrase the owner might say ("close sprint 8").
//   node harness/bin/skillwhen.mjs        red (exit 1) for each skill with no "when", naming its file
// Looks at both the adapter's source files and the installed copies in .claude/skills/.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DIRS = ['harness/adapters/claude/skills', '.claude/skills'];
export const descriptionOf = (text) => {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const d = fm && /^description:[ \t]*(.*)$/m.exec(fm[1]);
  return d ? d[1].trim().replace(/^(["'])([\s\S]*)\1$/, '$2') : '';
};
export const hasWhen = (d) => /\buse (this )?(when|whenever|if|after|before)\b/i.test(d) || /["“][^"”]{3,}["”]/.test(d);

// Returns [{ file, why }] for every SKILL.md under root whose description is missing or has no "when".
export function skillsWithoutWhen(root) {
  const bad = []; let n = 0;
  for (const dir of DIRS) {
    const base = path.join(root, dir);
    if (!existsSync(base)) continue;
    for (const name of readdirSync(base).sort()) {
      const f = path.join(base, name, 'SKILL.md');
      if (!existsSync(f)) continue;
      n++;
      const d = descriptionOf(readFileSync(f, 'utf8'));
      const rel = `${dir}/${name}/SKILL.md`;
      if (!d) bad.push({ file: rel, why: 'no description' });
      else if (!hasWhen(d)) bad.push({ file: rel, why: 'says what it is, not when to use it' });
    }
  }
  return { bad, n };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const { bad, n } = skillsWithoutWhen(process.env.SKILLWHEN_ROOT || ROOT);
  for (const b of bad) console.log(`RED   skillwhen: ${b.file}: ${b.why}; add "Use when …" or a phrase in quotes to its description`);
  console.log(bad.length ? `skillwhen: ${bad.map((b) => b.file).join(', ')} say no when (${bad.length} of ${n} skills)` : `skillwhen: ${n} skills, each says when to use it`);
  process.exit(bad.length ? 1 : 0);
}
