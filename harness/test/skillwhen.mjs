#!/usr/bin/env node
// S8-7's proof: the skill-description step goes red on a bare description, naming the file, and green once
// it says when. On a throw-away folder; nothing in the repo is touched.
//   node harness/test/skillwhen.mjs
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { descriptionOf, hasWhen, skillsWithoutWhen } from '../bin/skillwhen.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const fails = [];
const ok = (c, m) => { console.log(`${c ? 'green' : 'RED  '} ${m}`); if (!c) fails.push(m); };
const d = mkdtempSync(path.join(tmpdir(), 'skillwhen-'));
const skill = (dir, name, desc) => { const p = path.join(d, dir, name); mkdirSync(p, { recursive: true }); writeFileSync(path.join(p, 'SKILL.md'), `---\nname: ${name}\n${desc == null ? '' : `description: ${desc}\n`}---\n\nFollow the playbook.\n`); };
const run = () => spawnSync(process.execPath, [path.join(ROOT, 'harness/bin/skillwhen.mjs')], { encoding: 'utf8', env: { ...process.env, SKILLWHEN_ROOT: d } });
try {
  ok(hasWhen('Does X. Use when the owner asks for Y.') && hasWhen('Does X ("close sprint 8", "sprint retro").') && hasWhen('Does X. Use whenever Z.')
    && !hasWhen('Botracer harness lesson helper. Follows harness/playbooks/lesson.md.'), 'W1 "use when" and a quoted phrase count; a bare "helper. Follows playbook" does not');
  ok(descriptionOf('---\nname: a\ndescription: "Quoted. Use when it rains."\n---\nbody') === 'Quoted. Use when it rains.' && descriptionOf('no front matter') === '', 'W2 the description is read from the front matter, quotes off');
  skill('harness/adapters/claude/skills', 'good', 'Writes the retro. Use when a sprint ends ("close sprint 8").');
  skill('harness/adapters/claude/skills', 'bare', 'Botracer harness lesson helper. Follows harness/playbooks/lesson.md.');
  skill('.claude/skills', 'nodesc', null);
  const r = run();
  ok(r.status === 1 && /harness\/adapters\/claude\/skills\/bare\/SKILL\.md/.test(r.stdout) && /\.claude\/skills\/nodesc\/SKILL\.md: no description/.test(r.stdout) && !/skills\/good\//.test(r.stdout),
    'W3 a bare description and a missing one go red, each named by file, in both folders; the good one is left alone');
  skill('harness/adapters/claude/skills', 'bare', 'Writes a lesson from a correction. Use when the owner says "that was wrong" or "make it a rule".');
  skill('.claude/skills', 'nodesc', 'Does a thing. Use when asked.');
  const g = run();
  ok(g.status === 0 && /3 skills, each says when/.test(g.stdout), 'W4 once each says when, the step is green (3 of 3)');
  ok(skillsWithoutWhen(ROOT).n >= 7, 'W5 on the repo it finds the adapter skills and the installed ones');
} finally { rmSync(d, { recursive: true, force: true }); }
console.log(fails.length ? `skillwhen: ${fails.length} red` : 'skillwhen: all green');
process.exit(fails.length ? 1 : 0);
