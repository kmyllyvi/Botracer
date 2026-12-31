#!/usr/bin/env node
// Waivers that run out, for dependency and image scans (H99, intake #34; optional card `scanwaivers`).
// Compares what a scan found with harness/scan-waivers.json (committed, so every waiver is visible in git):
//   { "waivers": [ { "package", "advisory", "path", "reason", "link": "https://...", "expires": "YYYY-MM-DD" } ] }
// The findings come in one plain shape, whatever the scanner:
//   { "findings": [ { "package", "advisory", "path", "production": true | false } ] }
// Per finding, one line:
//   - a valid waiver for the same package, advisory and path: "waived", counted, not red. It holds through
//     its `expires` day (UTC), which is at most 30 days ahead.
//   - no waiver, an expired or malformed one, or a finding that runs in production (waiver or not): RED.
// An expired or malformed waiver is RED even when no finding matches it, and so are findings that are
// missing or unreadable: a scan that didn't run is not a clean scan. Exit 1 on any RED. It writes nothing.
// Usage: node harness/bin/scanwaivers.mjs --findings <file> [--now <ISO time>]
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WAIVERS = 'harness/scan-waivers.json';
const MAX_DAYS = 30;
const DAY = 864e5;
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const text = (v) => (typeof v === 'string' ? v.trim() : '');
const ID = ['package', 'advisory', 'path'];
const missing = (o, fields) => fields.filter((f) => !text(o?.[f]));
const key = (o) => JSON.stringify(ID.map((f) => text(o[f])));
const label = (o) => `${text(o?.package) || '(no package)'} ${text(o?.advisory) || '(no advisory)'} at ${text(o?.path) || '(no path)'}`;

let red = 0; let waived = 0;
const fail = (s) => { red++; console.log(`RED   ${s}`); };
const finish = (count) => {
  console.log(`scanwaivers: ${count} findings, ${waived} waived, ${red} red`);
  process.exit(red ? 1 : 0);
};

const now = args.includes('--now') ? new Date(opt('--now') ?? NaN) : new Date();
if (Number.isNaN(now.getTime())) { fail(`--now ${opt('--now')} is not a time`); finish(0); }
const today = Date.parse(now.toISOString().slice(0, 10));

// The list under `name` in a JSON file, or null after a RED line that says why there is none.
function list(file, name, shown) {
  let data;
  try { data = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { fail(`${name}: ${shown} can't be read (${e.code || 'not valid JSON'})`); return null; }
  if (!Array.isArray(data?.[name])) { fail(`${name}: ${shown} has no "${name}" list`); return null; }
  return data[name];
}

// What is wrong with a waiver, or '' when it holds today.
function problem(w) {
  const gone = missing(w, [...ID, 'reason', 'link', 'expires']);
  if (gone.length) return `malformed waiver, missing or not text: ${gone.join(', ')}`;
  if (!/^https?:\/\/\S+$/.test(text(w.link))) return `malformed waiver, link "${w.link}" is not a web address`;
  const day = text(w.expires);
  const end = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(day) : NaN;
  // The round trip catches a day the month doesn't have, should the parser roll it over.
  if (Number.isNaN(end) || new Date(end).toISOString().slice(0, 10) !== day) return `malformed waiver, expires "${day}" is not a date (YYYY-MM-DD)`;
  if (end < today) return `waiver expired on ${day}; fix the finding, or review it and write a new date`;
  if (end - today > MAX_DAYS * DAY) return `malformed waiver, expires ${day} is more than ${MAX_DAYS} days out`;
  return '';
}

const file = opt('--findings');
if (!file) fail('findings: no --findings <file> given, so nothing was scanned');
const findings = file ? list(path.resolve(file), 'findings', file) : null;
const waivers = existsSync(path.join(ROOT, WAIVERS)) ? list(path.join(ROOT, WAIVERS), 'waivers', WAIVERS) : [];
const checked = (waivers || []).map((w) => ({ w, bad: problem(w), id: missing(w, ID).length ? null : key(w), used: false }));

for (const f of findings || []) {
  const gone = missing(f, ID);
  if (gone.length) { fail(`${label(f)}: malformed entry in the findings, missing ${gone.join(', ')}`); continue; }
  const mine = checked.filter((c) => c.id === key(f));
  for (const c of mine) c.used = true;
  const bad = mine.find((c) => c.bad);
  if (f.production !== false) {
    fail(`${label(f)}: ${f.production === true ? 'runs in production' : 'the findings don\'t say whether it runs in production (true or false)'}, so it can't be waived${bad ? `; ${bad.bad}` : ''}`);
  } else if (bad) fail(`${label(f)}: ${bad.bad}`);
  else if (!mine.length) fail(`${label(f)}: no waiver`);
  else { waived++; console.log(`waived ${label(f)}: until ${text(mine[0].w.expires)}, ${text(mine[0].w.reason)} (${text(mine[0].w.link)})`); }
}
for (const c of checked.filter((x) => !x.used)) {
  if (c.bad) fail(`${label(c.w)}: ${c.bad}`);
  else if (findings) console.log(`unused ${label(c.w)}: the scan no longer finds it; remove the waiver`);
}
finish(findings?.length ?? 0);
