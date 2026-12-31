#!/usr/bin/env node
// Replay the confirmed cases (INSTALL.md Step 2, item 1). A gate: fails closed (rule 6).
//   node harness/bin/replay.mjs                read each case's last sim result (free)
//   node harness/bin/replay.mjs --base <ref>   also fail on confirmed cases changed since <ref> (N127)
//   node harness/bin/replay.mjs --run <id|all> re-run the sims (spends model budget, ~$2-4 each)
//
// Red: a case whose last result on the CURRENT installer revision missed a check.
// Stale: the installer changed since the case last ran. Not red here; the release gate requires
// every case fresh and green (row C: replay on every prompt change; INSTALL.md is the prompt).
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { ROOT, confirmed, drafts, installerRevision, latestResults, changedAgainstBase } from './cases.mjs';

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const cases = confirmed();
const waiting = drafts().length;

if (!cases.length) {
  console.log(`replay: 0 confirmed cases, nothing replayed (${waiting} drafts waiting)`);
  process.exit(0);
}

const toRun = opt('--run');
if (toRun) {
  const ids = toRun === 'all' ? cases.map((c) => c.id) : [toRun];
  for (const id of ids) {
    console.log(`replay: running sim ${id} (spends model budget)`);
    const r = spawnSync('bash', [path.join(ROOT, 'sim/run.sh'), id], { cwd: ROOT, stdio: 'inherit' });
    if (r.status !== 0) { console.error(`replay: sim ${id} failed to run (exit ${r.status})`); process.exit(1); }
  }
}

let failed = false;
const base = opt('--base');
if (base) {
  const changed = changedAgainstBase(base);
  for (const f of changed) { console.log(`RED   confirmed case changed: ${f}`); failed = true; }
} else {
  console.log('replay: no base: cases not compared');
}

const { rev, dirty } = installerRevision();
const results = latestResults();
let green = 0; let stale = 0; let red = 0; let never = 0;
for (const c of cases) {
  const r = results[c.id];
  if (!r) { never++; console.log(`stale ${c.id}: never run`); continue; }
  const current = r.rev === rev && !r.dirty && !dirty;
  const pass = r.passed === r.total;
  if (current && pass) { green++; console.log(`green ${c.id}: ${r.passed}/${r.total} on ${rev}`); }
  else if (current) { red++; failed = true; console.log(`RED   ${c.id}: ${r.passed}/${r.total} on the current installer ${rev}`); }
  else { stale++; console.log(`stale ${c.id}: last ${r.passed}/${r.total} on ${r.rev}${r.dirty ? '+dirty' : ''}, installer now ${rev}${dirty ? '+dirty' : ''}`); }
}
console.log(`replay: ${cases.length} confirmed: ${green} green, ${red} red, ${stale + never} stale (replay needed before a release), ${waiting} drafts waiting`);
process.exit(failed ? 1 : 0);
