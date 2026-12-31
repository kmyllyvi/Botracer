#!/usr/bin/env node
// Module manifests check (docs/MODULES.md → How to get there, crawl step 1). Fails closed.
//   node harness/bin/modules.mjs                 check plugin/modules/*/module.json
//   node harness/bin/modules.mjs --modules <dir> check another manifests folder (the fixtures)
//   --map <file>      the part catalogue (default template/harness/dashboard/map.json)
//   --install <file>  the installer text (default plugin/v0/INSTALL.md)
//   --choices <file>  also check a choices.json (MODULES.md → What choices.json records): a v2 file
//                     must group every card under the module its manifest names, store no
//                     module-level "on", and hold every v1 card; a v1 file is reported, not failed.
// Checks: every catalogue part is in exactly one module; every card id is in exactly one module,
// and every v1 picker card in INSTALL.md is placed; every G-step heading of INSTALL.md is claimed
// by exactly one module; Core exists and is the floor. Reads only; writes nothing.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? path.resolve(args[i + 1]) : def; };
const MODULES = opt('--modules', path.join(ROOT, 'plugin/modules'));
const MAP = opt('--map', path.join(ROOT, 'template/harness/dashboard/map.json'));
const INSTALL = opt('--install', path.join(ROOT, 'plugin/v0/INSTALL.md'));

const red = [];
const fail = (msg) => red.push(msg);
const rel = (p) => path.relative(ROOT, p) || p;

function readJson(file) {
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { fail(`${rel(file)}: not readable JSON (${e.message})`); return null; }
}

// The manifests.
const mods = [];
if (!existsSync(MODULES)) fail(`no manifests folder at ${rel(MODULES)}`);
else {
  for (const dir of readdirSync(MODULES).sort()) {
    const file = path.join(MODULES, dir, 'module.json');
    if (!existsSync(file)) continue;
    const m = readJson(file);
    if (!m) continue;
    if (m.id !== dir) fail(`${rel(file)}: id "${m.id}" doesn't match its folder "${dir}"`);
    for (const k of ['name', 'sentence', 'state']) if (typeof m[k] !== 'string' || !m[k]) fail(`${rel(file)}: missing "${k}"`);
    if (m.state && !['built', 'coming'].includes(m.state)) fail(`${rel(file)}: state "${m.state}" is not built or coming`);
    for (const k of ['parts', 'cards', 'claims']) if (!Array.isArray(m[k])) { fail(`${rel(file)}: "${k}" is not a list`); m[k] = []; }
    for (const c of m.cards) {
      if (!c || typeof c.id !== 'string' || typeof c.name !== 'string') fail(`${rel(file)}: a card without id and name`);
      else if (!['v1', 'coming'].includes(c.state)) fail(`${rel(file)}: card ${c.id} state "${c.state}" is not v1 or coming`);
    }
    mods.push(m);
  }
  if (!mods.length) fail(`no module.json under ${rel(MODULES)}`);
}

const core = mods.find((m) => m.id === 'core');
if (mods.length && !core) fail('no core module: the floor every install has');
else if (core && core.floor !== true) fail('core must say "floor": true (never a tile, never unticked)');

// Each id in exactly one module.
function placeOnce(kind, ids, universe) {
  const where = new Map();
  for (const m of mods) for (const id of m[kind === 'part' ? 'parts' : kind === 'card' ? 'cards' : 'claims'].map((x) => (typeof x === 'string' ? x : x?.id))) {
    if (!id) continue;
    where.set(id, [...(where.get(id) ?? []), m.id]);
  }
  const label = (id) => (kind === 'claim' ? `G-step ${id}` : `${kind} ${id}`);
  for (const [id, in_] of where) if (in_.length > 1) fail(`${label(id)} is in ${in_.length} modules: ${in_.join(', ')}`);
  if (universe) {
    for (const id of universe) if (!where.has(id)) fail(`${label(id)} is ${kind === 'claim' ? 'claimed by' : 'in'} no module`);
    for (const id of where.keys()) if (!universe.includes(id)) fail(`${label(id)} is not in ${kind === 'claim' ? rel(INSTALL) : rel(MAP)}`);
  }
  return where;
}

// The catalogue's parts.
const map = readJson(MAP);
const partIds = Array.isArray(map?.parts) ? map.parts.map((p) => p.id) : (fail(`${rel(MAP)}: no parts list`), []);
const parts = placeOnce('part', partIds, partIds.length ? partIds : null);

// INSTALL.md: the G-step headings and the picker's part keys with their module (IN-4: Step 3's table
// names each as (`id`, module); a part placed in another module than its manifest says is red).
const install = existsSync(INSTALL) ? readFileSync(INSTALL, 'utf8') : (fail(`no installer text at ${rel(INSTALL)}`), '');
const gSteps = [...install.matchAll(/^\*\*(G\d+)\. /gm)].map((x) => x[1]);
if (install && !gSteps.length) fail(`${rel(INSTALL)}: no G-step headings found (**G1. …)`);
const claims = placeOnce('claim', gSteps, gSteps.length ? gSteps : null);
const pickerText = install.slice(Math.max(0, install.indexOf('### The picker')), install.indexOf('**Rules for the answer.**') > 0 ? install.indexOf('**Rules for the answer.**') : undefined);
const pickerRows = [...pickerText.matchAll(/\(`([a-z-]+)`, ([a-z]+)\)/g)].map((x) => [x[1], x[2]]);
if (install && !pickerRows.length) fail(`${rel(INSTALL)}: the picker's part list ((\`id\`, module) in Step 3's table) wasn't found`);
const cards = placeOnce('card', [], null);
for (const [id, mod] of pickerRows) {
  if (!cards.has(id)) fail(`card ${id} (a picker part in ${rel(INSTALL)}) is in no module`);
  else if (cards.get(id)[0] !== mod) fail(`card ${id}: ${rel(INSTALL)} puts it in ${mod}, its manifest in ${cards.get(id)[0]}`);
}

// --choices: the module of a card comes from the manifests, never from the file.
const CHOICES = opt('--choices', null);
let choicesLine = '';
if (args.includes('--choices') && !CHOICES) fail('--choices needs a file');
if (CHOICES) {
  const ch = existsSync(CHOICES) ? readJson(CHOICES) : (fail(`no choices file at ${rel(CHOICES)}`), null);
  const home = new Map();
  for (const m of mods) for (const c of m.cards) if (c?.id) home.set(c.id, m.id);
  const v1Built = mods.flatMap((m) => m.cards.filter((c) => c?.state === 'v1').map((c) => c.id));
  if (ch && ch.version === 1) {
    choicesLine = `choices: v1 file (${Object.keys(ch.components ?? {}).length} cards under "components"), not grouped by module yet; regroup to v2 (IN-3)`;
  } else if (ch && ch.version === 2) {
    const seen = new Set();
    const card = (where, id, entry, mod) => {
      if (!home.has(id)) { fail(`${where}.${id} is not a card in any manifest`); return; }
      if (seen.has(id)) fail(`card ${id} appears twice`);
      seen.add(id);
      if (home.get(id) !== mod) fail(`card ${id} is grouped under ${mod}; the manifests put it in ${home.get(id)}`);
      if (!entry || typeof entry !== 'object' || typeof entry.on !== 'boolean') fail(`${where}.${id} has no "on": true or false`);
      else if (entry.waiver && !['by', 'reason', 'revisit'].every((k) => entry.waiver[k])) fail(`${where}.${id}: a waiver needs by, reason and revisit (N35)`);
    };
    if (!ch.core || typeof ch.core !== 'object') fail('v2 has no "core"');
    else for (const [id, e] of Object.entries(ch.core)) {
      if (id === 'safety') continue;
      if (id === 'on') fail('core stores an "on": the floor is never ticked or unticked');
      else card('core', id, e, 'core');
    }
    if (!ch.modules || typeof ch.modules !== 'object') fail('v2 has no "modules"');
    else for (const [mod, cards] of Object.entries(ch.modules)) {
      if (mod === 'core' || !mods.some((m) => m.id === mod)) { fail(`modules.${mod} is not a module tile in the manifests`); continue; }
      for (const [id, e] of Object.entries(cards ?? {})) {
        if (id === 'on') fail(`modules.${mod} stores a module-level "on": a module is on when any of its cards is`);
        else card(`modules.${mod}`, id, e, mod);
      }
    }
    for (const id of v1Built) if (!seen.has(id)) fail(`card ${id} (built in v1) is missing; every built card gets a key, on true or false`);
    const on = new Set([...seen].filter((id) => (ch.core?.[id] ?? ch.modules?.[home.get(id)]?.[id])?.on === true));
    const tilesOn = [...new Set([...on].map((id) => home.get(id)).filter((m) => m !== 'core'))];
    choicesLine = `choices: v2, ${seen.size} cards each under its module; on: ${tilesOn.length} modules · ${[...on].filter((id) => home.get(id) !== 'core').length} parts`;
  } else if (ch) fail(`${rel(CHOICES)}: version ${JSON.stringify(ch.version)} is not 1 or 2`);
}

if (red.length) {
  for (const r of red) console.log(`RED   modules: ${r}`);
  console.log(`modules: ${red.length} red`);
  process.exit(1);
}
const tiles = mods.filter((m) => m.id !== 'core');
console.log(`modules: ${mods.length} manifests (core + ${tiles.map((m) => m.id + (m.state === 'coming' ? ' (coming)' : '')).join(', ')}), ` +
  `${parts.size} parts, ${cards.size} cards, ${claims.size} G-steps, each placed once`);
if (choicesLine) console.log(choicesLine);
