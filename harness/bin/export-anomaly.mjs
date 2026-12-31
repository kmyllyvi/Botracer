#!/usr/bin/env node
// Puts the anomaly-logger and anomaly-finder into another repo, to try them there.
//   node harness/bin/export-anomaly.mjs <target-repo>          copy the files; never overwrites one that exists
//   node harness/bin/export-anomaly.mjs <target-repo> --force  overwrite the files it would write
// Copies the two scripts, the two playbooks and a clean log header; writes the Claude Code skills to
// <target>/.claude/skills/ and a sources file with every source off but git. Carries no sightings,
// no patterns and no log entries from this repo. Needs only Node in the target.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const target = process.argv[2] && !process.argv[2].startsWith('--') ? path.resolve(process.argv[2]) : null;
const FORCE = process.argv.includes('--force');
if (!target || !existsSync(target)) { console.error('export-anomaly: give the target repo folder, which must exist'); process.exit(1); }
if (path.resolve(target) === ROOT) { console.error('export-anomaly: the target is this repo'); process.exit(1); }

const wrote = []; const kept = [];
function put(rel, write) {
  const to = path.join(target, rel);
  if (existsSync(to) && !FORCE) { kept.push(rel); return; }
  mkdirSync(path.dirname(to), { recursive: true }); write(to); wrote.push(rel);
}
for (const f of ['harness/bin/sightings.mjs', 'harness/bin/patterns.mjs', 'harness/playbooks/anomaly-logger.md', 'harness/playbooks/anomaly-finder.md'])
  put(f, (to) => copyFileSync(path.join(ROOT, f), to));
put('harness/anomaly-sources.json', (to) => copyFileSync(path.join(ROOT, 'plugin/anomaly/anomaly-sources.template.json'), to));
put('harness/ANOMALIES.md', (to) => writeFileSync(to, `${readFileSync(path.join(ROOT, 'harness/ANOMALIES.md'), 'utf8').split('## Log')[0]}## Log\n`));
for (const n of ['anomaly-logger', 'anomaly-finder'])
  put(`.claude/skills/${n}/SKILL.md`, (to) => copyFileSync(path.join(ROOT, `harness/adapters/claude/skills/${n}/SKILL.md`), to));

console.log(`export-anomaly: wrote ${wrote.length} files to ${target}`);
for (const f of wrote) console.log(`  + ${f}`);
for (const f of kept) console.log(`  = ${f} (already there, kept; --force replaces it)`);
console.log('Next, in the target repo: start Claude Code and run /anomaly-logger (it asks which sources to tick), then /anomaly-finder.');
