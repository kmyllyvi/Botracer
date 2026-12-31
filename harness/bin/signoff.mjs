#!/usr/bin/env node
// Sign-off after the fact for work that can ship switched off (H98, intake #33; optional card `signoff`).
// Reads harness/signoffs.json (committed, so every sign-off is visible in git):
//   { "windowHours": 24,
//     "changes": [ { "id", "risk": "reversible" | "customer-facing" | "billing" | "irreversible",
//                    "switchedOff": true, "owner": "<name>", "shippedOn": "<ISO time>",
//                    "signedOff": { "by", "on" }, "yes": { "by", "on" } } ] }
// Per change:
//   - reversible, switched off, a named owner, not yet signed, shipped more than windowHours ago:
//     auto-signed (with --write, signedOff { by: "auto", on: <now> } is recorded).
//   - customer-facing or billing: never auto-signs; it waits on the owner however long.
//   - irreversible with no recorded yes: RED, exit 1. The switch doesn't stand in for the yes.
//   - anything else: waiting.
// Usage: node harness/bin/signoff.mjs [--now <ISO time>] [--write]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILE = path.join(ROOT, 'harness/signoffs.json');
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const write = args.includes('--write');
const now = opt('--now') ? new Date(opt('--now')) : new Date();
if (Number.isNaN(now.getTime())) { console.log(`RED   --now ${opt('--now')} is not a time`); process.exit(1); }

if (!existsSync(FILE)) { console.log('signoff: no harness/signoffs.json, nothing to sign'); process.exit(0); }
const data = JSON.parse(readFileSync(FILE, 'utf8'));
// A typo in the settings must not read as green or sign work early (review of #113): "24h" signed at once,
// "Irreversible" passed CI with no yes, and changes written as an object read as none.
const windowHours = data.windowHours === undefined ? 24 : data.windowHours;
if (typeof windowHours !== 'number' || !(windowHours > 0)) { console.log(`RED   windowHours ${JSON.stringify(data.windowHours)} is not a positive number of hours`); process.exit(1); }
if (data.changes !== undefined && !Array.isArray(data.changes)) { console.log('RED   changes is not a list'); process.exit(1); }
const changes = data.changes || [];
const NEVER = new Set(['customer-facing', 'billing']);
const RISKS = new Set(['reversible', 'customer-facing', 'billing', 'irreversible']);
let red = 0; let signed = 0;

for (const c of changes) {
  const id = c?.id || '(no id)';
  if (!c || !RISKS.has(c.risk)) { red++; console.log(`RED   ${id}: risk ${JSON.stringify(c?.risk)} is not one of reversible, customer-facing, billing, irreversible`); continue; }
  if (c.switchedOff !== undefined && typeof c.switchedOff !== 'boolean') { red++; console.log(`RED   ${id}: switchedOff ${JSON.stringify(c.switchedOff)} is not true or false`); continue; }
  const owner = typeof c.owner === 'string' ? c.owner.trim() : '';
  if (c.risk === 'irreversible') {
    if (c.yes?.by && c.yes?.on) console.log(`ok    ${id}: irreversible, yes recorded by ${c.yes.by} on ${c.yes.on}`);
    else { red++; console.log(`RED   ${id}: irreversible, no recorded yes; it needs a yes before the work starts, switched off or not`); }
    continue;
  }
  if (c.signedOff?.by) { console.log(`ok    ${id}: signed off by ${c.signedOff.by} on ${c.signedOff.on}`); continue; }
  if (NEVER.has(c.risk)) { console.log(`waiting ${id}: ${c.risk}, never auto-signs; waiting on ${owner || 'a named owner'}`); continue; }
  if (c.risk !== 'reversible') { console.log(`waiting ${id}: risk "${c.risk}" is not one the window signs`); continue; }
  if (!c.switchedOff) { console.log(`waiting ${id}: not switched off, so the window doesn't sign it`); continue; }
  if (!owner) { console.log(`waiting ${id}: no named owner, so the window doesn't sign it`); continue; }
  const shipped = typeof c.shippedOn === 'string' ? new Date(c.shippedOn) : new Date(NaN);   // null is "not shipped", never 1970
  if (Number.isNaN(shipped.getTime())) { console.log(`waiting ${id}: no shippedOn time`); continue; }
  const hours = (now - shipped) / 3600000;
  if (hours <= windowHours) { console.log(`waiting ${id}: ${owner} has ${Math.ceil(windowHours - hours)} h left of ${windowHours} h to sign`); continue; }
  signed++;
  console.log(`auto-signed ${id}: ${owner} did not act within ${windowHours} h; it stays switched off until someone switches it on`);
  if (write) c.signedOff = { by: 'auto', on: now.toISOString() };
}

if (write && signed) writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
console.log(`signoff: ${changes.length} changes, ${signed} signed by the window${write ? '' : ' (dry run)'}, ${red} red`);
process.exit(red ? 1 : 0);
