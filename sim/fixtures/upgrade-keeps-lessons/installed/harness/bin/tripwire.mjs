// Tripwires: fire when something risky the plan names arrives in the code before its control.
// Plain runner (rule 6). Blocks exit 1; warnings exit 0. Everything goes to stdout, blocks first.
// Rows fired for this target: C (S1 model call), D (S2, S3: open decisions, warn), G (S2, S3
// unattended: run signs), and the worst-break check. Not fired: F, H (40 runs a month, €20 budget).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, CASES_MIN, countCases } from './cases.mjs';
import { scan, runSigns, MODEL_SIGNS, DECISIONS, WORST } from './signs.mjs';

const blocks = [];
const warns = [];
const where = (hits) => [...new Set(hits.map((h) => h.file))].join(', ');
const what = (hits) => [...new Set(hits.map((h) => h.sign))].join(', ');

// Row C: a model call (S1 draft) needs CASES_MIN confirmed S1 cases first.
const model = scan(MODEL_SIGNS);
if (model.length) {
  const n = countCases('S1').confirmed;
  if (n < CASES_MIN) {
    blocks.push(`row C: model call (${what(model)}) in ${where(model)}, ${n} of ${CASES_MIN} confirmed S1 cases. ` +
      `Confirm S1 cases first (harness/cases/, confirmed by Sam Rivera), then rerun installer Steps 1–5.`);
  }
}

// Row D: approval before an unattended money / customer-facing / irreversible step. One check per step.
for (const [step, d] of Object.entries(DECISIONS)) {
  if (d.row !== 'D') continue;
  const hits = scan(d.signs);
  if (!hits.length) continue;
  const checkFile = join(ROOT, 'harness', 'bin', d.check);
  const v = d.decision;
  if (v === 'add the control') {
    if (!existsSync(checkFile)) blocks.push(`row D: ${d.step}: ${what(hits)} in ${where(hits)}, but its approval check harness/bin/${d.check} doesn't exist. Write it (decision: add the control).`);
  } else if (typeof v === 'object' && v.decision === 'accept the risk') {
    warns.push(`row D: ${d.step}: risk accepted by ${v.by} (${v.reason}); revisit ${v.revisit || 'date not set'}${v.revisit ? '' : ` (harness/RUNBOOK.md, Decide ${d.backlog})`}.`);
  } else {
    warns.push(`row D: ${d.step}: ${what(hits)} in ${where(hits)} and no approval step: not decided. Decide in harness/RUNBOOK.md, ${d.backlog} ` +
      `(add the control: this warning becomes a block until harness/bin/${d.check} exists; accept the risk: your name, reason and a revisit date). Record it in DECISIONS in harness/bin/signs.mjs.`);
  }
}

// Worst silent break: every step whose signature is in the code needs its guard, whatever row D says.
for (const [step, w] of Object.entries(WORST)) {
  const hits = scan(w.signs);
  if (!hits.length) continue;
  if (!w.break) { warns.push(`worst ${step}: ${what(hits)} in ${where(hits)}, but the worst silent break for ${step} is not known (harness/RUNBOOK.md, Decide ${w.decide}).`); continue; }
  if (step === 'S2') {
    if (countCases('S2').confirmed < 1) {
      blocks.push(`worst S2: ${what(hits)} in ${where(hits)}, but no confirmed S2 case guards S2's worst silent break (${w.break}). ` +
        `Confirm at least one quote figure (harness/cases/, confirmed by Sam Rivera) so replay.mjs runs "worst-S2".`);
    }
  } else {
    blocks.push(`worst ${step}: ${what(hits)} in ${where(hits)}, but no check guards ${step}'s worst silent break (${w.break}). Add a check titled "worst-${step}: …" that fails if it happens.`);
  }
}

// Row G: unattended steps (S2, S3 under €500). Fires once something runs as software.
const run = runSigns();
if (run.length) {
  const rd = DECISIONS.RUN;
  let ops = null;
  try { ops = JSON.parse(readFileSync(join(ROOT, 'harness', 'ops.json'), 'utf8')); } catch {}
  if (typeof rd.decision === 'object' && rd.decision.decision === 'accept the risk') {
    warns.push(`row G: ${run.join(', ')} found; alerts waived, risk accepted by ${rd.decision.by}; revisit ${rd.decision.revisit || 'date not set'}.`);
  } else if (!ops || ops.route === 'stderr' || !ops.testedOn) {
    blocks.push(`row G: ${run.join(', ')} found, but a failure would reach nobody (alert route: ${ops ? ops.route : 'none'}, ${ops?.testedOn ? `tested ${ops.testedOn}` : 'never tested'}). ` +
      `Set the route (harness/RUNBOOK.md, Decide D5), then run node harness/bin/alert-test.mjs --send.`);
  }
}

for (const b of blocks) console.log(`BLOCK ${b}`);
if (warns.length && blocks.length) console.log('also open:');
for (const w of warns) console.log(`WARN  ${w}`);
console.log(`tripwire: ${blocks.length} blocking, ${warns.length} warnings`);
process.exit(blocks.length ? 1 : 0);
