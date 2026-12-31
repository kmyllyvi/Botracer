#!/usr/bin/env node
// What still says "coming" (BE-DONE, Sprint 4 S4-0; Kimmo 2026-12-01: "all components should be
// ready to install, not coming"). Counts two things, each from the file that owns it:
//   cards  every card in plugin/modules/*/module.json whose state isn't "v1" (the installer board)
//   parts  every part in template/harness/dashboard/map.json whose version isn't "v1" (the map, the app)
// A ratchet: the total may only go down. The baseline is harness/coming-baseline.json.
//   node harness/bin/coming.mjs            green if total <= baseline, red if it went up
//   node harness/bin/coming.mjs --list     every coming card and part, by module
//   node harness/bin/coming.mjs --freeze   lower the baseline to today's total (never raises it)
// Target 0. Built means (Q46): INSTALL.md installs it, template/ ships it, a test proves it on a
// fixture, the board offers it as a normal card, the app loses "coming".
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = (p) => JSON.parse(readFileSync(path.join(ROOT, p), 'utf8'));
const BASE = 'harness/coming-baseline.json';

export function coming() {
  const dir = path.join(ROOT, 'plugin/modules');
  const cards = [];
  for (const id of readdirSync(dir).sort()) {
    const f = `plugin/modules/${id}/module.json`;
    if (!existsSync(path.join(ROOT, f))) continue;
    for (const c of json(f).cards || []) if (c.state !== 'v1') cards.push({ module: id, id: c.id, name: c.name, state: c.state });
  }
  const parts = json('template/harness/dashboard/map.json').parts
    .filter((p) => p.version !== 'v1').map((p) => ({ id: p.id, name: p.title, version: p.version }));
  return { cards, parts, total: cards.length + parts.length };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const c = coming();
  const args = process.argv.slice(2);
  const base = existsSync(path.join(ROOT, BASE)) ? json(BASE).total : null;
  if (args.includes('--list')) {
    console.log(`Cards (${c.cards.length}):`);
    for (const x of c.cards) console.log(`  ${x.module}/${x.id}  ${x.name}  [${x.state}]`);
    console.log(`Map parts (${c.parts.length}):`);
    for (const x of c.parts) console.log(`  ${x.id}  ${x.name}  [${x.version}]`);
  }
  if (args.includes('--freeze')) {
    if (base !== null && c.total > base) { console.log(`coming: ${c.total} is above the baseline ${base}; --freeze never raises it`); process.exit(1); }
    writeFileSync(path.join(ROOT, BASE), `${JSON.stringify({ total: c.total, cards: c.cards.length, parts: c.parts.length, frozenOn: new Date().toISOString().slice(0, 10), target: 0 }, null, 2)}\n`);
    console.log(`coming: baseline set to ${c.total}`);
    process.exit(0);
  }
  const line = `coming: ${c.total} left (${c.cards.length} cards, ${c.parts.length} map parts), baseline ${base ?? 'none'}, target 0`;
  if (base === null) { console.log(`${line}; no ${BASE}: run --freeze`); process.exit(1); }
  if (c.total > base) { console.log(`${line}; went UP: a change made something "coming" again. List: node harness/bin/coming.mjs --list`); process.exit(1); }
  console.log(c.total < base ? `${line} (lower than the baseline: --freeze to lock it in)` : line);
}
