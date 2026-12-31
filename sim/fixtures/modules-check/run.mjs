#!/usr/bin/env node
// IN-1 and IN-2 cases for harness/bin/modules.mjs (draft expectations, not an answer key).
// Botracer's own manifests pass; each frozen copy has one break and must fail with its message.
//   node sim/fixtures/modules-check/run.mjs
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const BIN = path.join(ROOT, 'harness/bin/modules.mjs');
const cases = [
  { name: 'botracer', args: [], code: 0, match: /each placed once/ },
  { name: 'part-in-two', args: ['--modules', path.join(HERE, 'part-in-two/modules')], code: 1, match: /part triage is in 2 modules: insight, watch/ },
  { name: 'part-in-none', args: ['--modules', path.join(HERE, 'part-in-none/modules')], code: 1, match: /part traces is in no module/ },
  { name: 'gstep-unclaimed', args: ['--modules', path.join(HERE, 'gstep-unclaimed/modules')], code: 1, match: /G-step G12 is claimed by no module/ },
  // IN-2: --choices on choices.json files (frozen copies; the MODULES.md v2 example as written).
  { name: 'choices v2 example', args: ['--choices', path.join(HERE, 'choices/v2-example.json')], code: 0, match: /choices: v2, .* each under its module/ },
  { name: 'choices wrong group', args: ['--choices', path.join(HERE, 'choices/wrong-group.json')], code: 1, match: /card triage is grouped under insight; the manifests put it in watch/ },
  { name: 'choices module on', args: ['--choices', path.join(HERE, 'choices/module-on.json')], code: 1, match: /modules\.watch stores a module-level "on"/ },
  { name: 'choices v1 botracer', args: ['--choices', path.join(HERE, 'choices/v1-botracer.json')], code: 0, match: /choices: v1 file/ },
];
let bad = 0;
for (const c of cases) {
  const r = spawnSync(process.execPath, [BIN, ...c.args], { cwd: ROOT, encoding: 'utf8' });
  const out = `${r.stdout}${r.stderr}`;
  const ok = r.status === c.code && c.match.test(out);
  if (!ok) bad++;
  console.log(`${ok ? 'pass' : 'FAIL'}  ${c.name}: exit ${r.status}${ok ? '' : `, wanted ${c.code} and ${c.match}\n${out}`}`);
}
console.log(bad ? `modules-check: ${bad} of ${cases.length} failed` : `modules-check: ${cases.length} of ${cases.length} pass`);
process.exit(bad ? 1 : 0);
