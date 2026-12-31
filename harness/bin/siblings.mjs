#!/usr/bin/env node
// Sibling keys (retro L9, adopted by Kimmo 2026-11-16): a check that shares its id across
// fixtures must be the same check everywhere, or say why not. A key fix that lands in one
// fixture only leaves the sibling stale (Sprint 2: greenfield went red on two checks fixed in
// greenfield-loop on 11-14).
//
// Each object with a string `id` in sim/fixtures/*/checks.json is a check. Two copies are the
// same when their fields match (ignoring `what` and `differsFrom`) and the scenario they name in
// `script` has the same bytes. When copies differ, every copy that isn't the most common
// variant must carry `"differsFrom": "<why>"`; on a tie, every copy must.
//   node harness/bin/siblings.mjs            # the gate
//   node harness/bin/siblings.mjs --fixtures <dir>   # another tree (prove.mjs seeds)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argi = process.argv.indexOf('--fixtures');
const DIR = argi > 0 ? path.resolve(process.argv[argi + 1]) : path.join(ROOT, 'sim/fixtures');

const IGNORE = new Set(['what', 'differsFrom']);
const groups = new Map(); // id -> [{fixture, sig, note}]

function collect(node, fixture, fdir) {
  if (Array.isArray(node)) { for (const n of node) collect(n, fixture, fdir); return; }
  if (!node || typeof node !== 'object') return;
  if (typeof node.id === 'string') {
    const fields = Object.keys(node).filter(k => !IGNORE.has(k)).sort().map(k => [k, node[k]]);
    let script = '';
    if (typeof node.script === 'string') {
      const p = path.join(fdir, node.script);
      script = fs.existsSync(p) ? crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex') : 'missing';
    }
    const sig = crypto.createHash('sha1').update(JSON.stringify(fields) + script).digest('hex');
    const note = typeof node.differsFrom === 'string' && node.differsFrom.trim() ? node.differsFrom.trim() : '';
    if (!groups.has(node.id)) groups.set(node.id, []);
    groups.get(node.id).push({ fixture, sig, note });
  }
  for (const [k, v] of Object.entries(node)) if (v && typeof v === 'object') collect(v, fixture, fdir);
}

for (const f of fs.readdirSync(DIR).sort()) {
  const file = path.join(DIR, f, 'checks.json');
  if (!fs.existsSync(file)) continue;
  collect(JSON.parse(fs.readFileSync(file, 'utf8')), f, path.join(DIR, f));
}

let shared = 0, noted = 0;
const reds = [], warns = [];
for (const [id, copies] of groups) {
  const fixtures = new Set(copies.map(c => c.fixture));
  if (fixtures.size < 2) continue;
  shared++;
  const count = new Map();
  for (const c of copies) count.set(c.sig, (count.get(c.sig) || 0) + 1);
  if (count.size === 1) continue;
  const top = Math.max(...count.values());
  const majority = [...count].filter(([, n]) => n === top).length === 1
    ? [...count].find(([, n]) => n === top)[0] : null;
  const odd = copies.filter(c => c.sig !== majority);
  const bare = odd.filter(c => !c.note);
  if (bare.length) { reds.push(`${id}: differs in ${bare.map(c => c.fixture).join(', ')} with no "differsFrom" note (L9)`); continue; }
  noted++;
  // A note that starts "drift:" admits the copies should match and a port is pending; it passes
  // but stays visible until the port lands (confirmed apart, Q13).
  const drift = odd.filter(c => /^drift:/i.test(c.note));
  if (drift.length) warns.push(`${id}: drift noted in ${drift.map(c => c.fixture).join(', ')}, port pending`);
}

for (const w of warns) console.log(`warn  siblings: ${w}`);
for (const r of reds) console.log(`RED   siblings: ${r}`);
const summary = `siblings: ${shared} check ids shared across fixtures, ${noted} differ with a note (${warns.length} drift), ${reds.length} differ without one`;
console.log(summary);
process.exit(reds.length ? 1 : 0);
