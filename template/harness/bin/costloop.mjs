#!/usr/bin/env node
// Planned vs actual cost (Watch module, card `cost-loop`). Each month, the real model cost per run of
// each step, from the run log, against the cost per run the Designer map planned for it.
// Writes a re-priced copy of the map and a report of the steps that are off; never edits the map.
// Shipped to installs as it is; Node only.
//   node harness/bin/costloop.mjs [--month YYYY-MM] [--map <file>] [--workflow <name or id>]
// Settings: harness/ops.json → costLoop:
//   map: "project.botracer"      the designer's project file, or a map exported from it (gate-and-ledger)
//   workflow: ""                 which of the project's workflows (its name or id); needed when it has several
//   thresholdPct: 20             a step off by more than this is reported
//   usdToMap: 1                  the map's currency per US dollar (the run log is in dollars)
// The map: each agent step (a node with config.api) plans its model cost per run in the map's currency.
// The run log (OPS_LOG, else ops.json → log): { type: "cost", step, costUsd, run? } per model call; a
// step's lines are matched to the node whose id (or title) equals `step`. Runs are the distinct `run`
// values, else one per line. People's minutes (manualMinutes) aren't re-priced here.
// Writes harness/dashboard/map-repriced-YYYY-MM.json (the workflow with each measured step's api set to
// what it really cost; open it in the designer with Import) and cost-vs-map-YYYY-MM.md, and prints the
// report. The KPI cost-vs-map (share of measured steps within the threshold) is logged as type "kpi".
// Red with no settings, no map, or no priced step; exit 1 when a step is off, so a schedule shows it.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const say = (s) => console.log(`cost-loop: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.resolve(ROOT, f), 'utf8')); } catch { return null; } };
const ops = readJson('harness/ops.json') || {};
const cfg = ops.costLoop;
if (!cfg && !args.includes('--map')) die('no costLoop settings: add "costLoop": { "map": "project.botracer" } to harness/ops.json');
const c = cfg || {};
const mapFile = opt('--map', c.map);
if (!mapFile) die('costLoop.map in harness/ops.json names no map: point it at project.botracer or an exported map');
if (!existsSync(path.resolve(ROOT, mapFile))) die(`no map at ${mapFile}: draw the workflow in the designer, or fix costLoop.map`);
const doc = readJson(mapFile);
if (!doc) die(`${mapFile} is not JSON the designer wrote`);
const threshold = Number(c.thresholdPct) > 0 ? Number(c.thresholdPct) : 20;
const rate = Number(c.usdToMap) > 0 ? Number(c.usdToMap) : 1;

// The workflow: a map file is one; a project file holds several.
let wf = doc;
if (Array.isArray(doc.workflows)) {
  const want = opt('--workflow', c.workflow || '');
  const list = doc.workflows;
  wf = want ? list.find((w) => w.id === want || w.name === want) : list.length === 1 ? list[0] : null;
  if (!wf) die(want ? `${mapFile} has no workflow "${want}" (it has: ${list.map((w) => w.name || w.id).join(', ') || 'none'})` : `${mapFile} has ${list.length} workflows: name one in costLoop.workflow (${list.map((w) => w.name || w.id).join(', ')})`);
}
const nodes = Array.isArray(wf.nodes) ? wf.nodes : [];
const priced = nodes.filter((n) => n?.config && Number.isFinite(Number(n.config.api)) && n.config.api !== '' && n.config.api !== null);
if (!priced.length) die(`the workflow "${wf.name || wf.id || mapFile}" plans no model cost: give each agent step its cost per run (api) in the designer`);
const cur = wf.currency || doc.currency || '$';

const lastMonth = () => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); };
const month = opt('--month', lastMonth());
if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) die(`--month wants YYYY-MM, not "${month}"`);
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : ops.log ? path.resolve(ROOT, ops.log) : null;
if (!LOG) die('no run log: set "log" in harness/ops.json; the real cost comes from its cost lines');
const log = existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : [];
const cost = log.filter((e) => e.type === 'cost' && String(e.time || '').slice(0, 7) === month && e.step);

// ── Each priced step: planned, actual, how far off ─────────────────────────────
const money = (v) => `${cur}${Number(v).toFixed(2)}`;
const rows = priced.map((n) => {
  const mine = cost.filter((e) => e.step === n.id || (n.title && e.step === n.title));
  const runs = mine.some((e) => e.run != null) ? new Set(mine.map((e) => String(e.run ?? ''))).size : mine.length;
  const planned = Number(n.config.api);
  if (!runs) return { n, planned, runs: 0 };
  const actual = mine.reduce((a, e) => a + (Number(e.costUsd) || 0), 0) / runs * rate;
  const off = planned ? (actual - planned) / planned * 100 : actual ? Infinity : 0;
  return { n, planned, runs, actual: Number(actual.toFixed(4)), off };
});
const known = new Set(nodes.flatMap((n) => [n.id, n.title]));
const strays = [...new Set(cost.filter((e) => !known.has(e.step)).map((e) => e.step))];
const measured = rows.filter((r) => r.runs);
const out = measured.filter((r) => Math.abs(r.off) > threshold);
const pct = (x) => (x === Infinity ? 'planned at 0' : `${x > 0 ? '+' : ''}${x.toFixed(0)}%`);

// ── The re-priced copy (never the map itself) ──────────────────────────────────
const copy = JSON.parse(JSON.stringify(wf));
for (const r of measured) { const node = copy.nodes.find((x) => x.id === r.n.id); node.config.api = Number(r.actual.toFixed(2)); }
copy.repriced = { month, from: mapFile, steps: measured.map((r) => ({ id: r.n.id, planned: r.planned, actual: Number(r.actual.toFixed(2)), runs: r.runs })) };
const DIR = path.join(ROOT, 'harness/dashboard');
mkdirSync(DIR, { recursive: true });
writeFileSync(path.join(DIR, `map-repriced-${month}.json`), `${JSON.stringify(copy, null, 2)}\n`);

const cell = (s) => String(s).replace(/\|/g, '\\|');
const md = `# Planned vs actual cost, ${month}

Workflow "${cell(wf.name || wf.id || mapFile)}" from ${mapFile}, against the run log's cost lines for ${month}. A step more than ${threshold}% off is flagged. Runs priced at ${rate} ${cur} per US dollar.

| Step | Planned per run | Actual per run | Runs | Off by | |
|---|---|---|---|---|---|
${rows.map((r) => `| ${cell(r.n.title || r.n.id)} | ${money(r.planned)} | ${r.runs ? money(r.actual) : 'no runs logged'} | ${r.runs} | ${r.runs ? pct(r.off) : ''} | ${r.runs ? (Math.abs(r.off) > threshold ? '**off**' : 'within') : ''} |`).join('\n')}
${strays.length ? `\nCost lines whose step isn't on the map: ${strays.map(cell).join(', ')}. Name the step as the map does, or add it.\n` : ''}
The re-priced copy is harness/dashboard/map-repriced-${month}.json: each measured step's cost per run set to what it really cost. The map itself is unchanged; take the copy in the designer (Import) if the new prices are right.
`;
writeFileSync(path.join(DIR, `cost-vs-map-${month}.md`), md);
console.log(md);
const now = measured.length ? `${measured.length - out.length} of ${measured.length} measured steps within ${threshold}%` : 'no step had runs logged this month';
appendFileSync(LOG, `${JSON.stringify({ time: new Date().toISOString(), type: 'kpi', kpi: 'cost-vs-map', value: measured.length ? Number(((measured.length - out.length) / measured.length * 100).toFixed(1)) : null, now })}\n`);
say(`KPI cost-vs-map: ${now}`);
if (!measured.length) die(`no cost lines for ${month} match a step on the map: is cost.ts recording the step's id?`);
if (out.length) die(`${out.length} step${out.length === 1 ? '' : 's'} off by more than ${threshold}%: ${out.map((r) => `${r.n.title || r.n.id} ${pct(r.off)}`).join(', ')}`);
