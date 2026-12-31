// Replays every confirmed case through the page (index.html) and fails if any figure differs.
// Drafts are run and reported but never gate. With --base <ref>, also fails if a confirmed case
// was changed or deleted against <ref> without being re-confirmed by a named human (N127).
//   node harness/bin/replay.mjs [--base <ref>]
import { loadCases, changedConfirmedCases } from './cases.mjs';
import { priceViaPage } from './page.mjs';

const args = process.argv.slice(2);
const baseIdx = args.indexOf('--base');
let failed = 0;

function run(c) {
  try {
    const got = priceViaPage(c.input);
    const diffs = Object.keys(c.expected).filter((k) => got[k] !== c.expected[k]).map((k) => `${k}: expected ${c.expected[k]}, page shows ${got[k]}`);
    return diffs;
  } catch (e) {
    return [`page script failed: ${e.message}`];
  }
}

const { confirmed, unconfirmed, drafts } = loadCases();

for (const c of unconfirmed) {
  console.log(`RED   ${c.id}: sits beside the confirmed cases but is not confirmed by a named confirmer with a date${c.broken ? ` (${c.broken})` : ''}. Move it to harness/cases/drafts/.`);
  failed++;
}

if (!confirmed.length) {
  console.log(`0 confirmed cases, nothing replayed (${drafts.length} drafts waiting).`);
} else {
  console.log('worst-S2: a confirmed quote total never changes');
  for (const c of confirmed) {
    const d = run(c);
    if (d.length) { failed++; console.log(`RED   ${c.id} (confirmed by ${c.confirmedBy}, ${c.confirmedOn}): ${d.join('; ')}`); }
    else console.log(`ok    ${c.id}`);
  }
}

for (const c of drafts) {
  const d = run(c);
  console.log(`draft ${c.id}: ${d.length ? `differs from the draft (${d.join('; ')}); not gated, waiting for a confirmer` : 'matches the draft; not gated, waiting for a confirmer'}`);
}

if (baseIdx >= 0) {
  const base = args[baseIdx + 1];
  const r = base ? changedConfirmedCases(base) : { error: '--base needs a ref' };
  if (r.error) { console.log(`RED   ${r.error}`); failed++; }
  for (const id of r.bad || []) { console.log(`RED   confirmed case changed: ${id}`); failed++; }
} else {
  console.log('no base: cases not compared');
}

console.log(`replay: ${confirmed.length} confirmed, ${drafts.length} drafts, ${failed ? `${failed} RED` : 'green'}`);
process.exit(failed ? 1 : 0);
