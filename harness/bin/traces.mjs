#!/usr/bin/env node
// Traces (Watch module, card `traces`; INSTALL.md G14, row F). Reads the run log and shows each run
// in one place: how long it took, what its model calls cost, how it ended, the slowest and the
// costliest runs, and the KPI cost-known (the share of model calls with a known cost). Product code
// writes the lines with src/ops/trace.mjs (and src/model/gateway.mjs). Shipped as it is; Node only.
//   node harness/bin/traces.mjs              the last runs (default: 7 days), slowest, costliest, cost-known
//   node harness/bin/traces.mjs --days 30    a longer window
//   node harness/bin/traces.mjs --run <id>   one run, span by span
// The run log: OPS_LOG, else harness/ops.json → log (as log.ts resolves it). Lines read:
//   { type: "trace", run, kind: "run" | "span", ... }   from trace.mjs
//   { type: "cost", run?, model, costUsd, ms }           one per model call; costUsd null = unknown
// A report, not a gate: exit 0 once it has read. Red (exit 1) when there is no run log or no traced
// run in the window: an untraced product isn't a traced one.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`traces: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const flag = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const ops = readJson('harness/ops.json') || {};
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : path.resolve(ROOT, ops.log || 'logs/ops.jsonl');
if (!existsSync(LOG)) die(`no run log at ${path.relative(ROOT, LOG) || LOG}: nothing has run yet, or the product doesn't write there (set "log" in harness/ops.json)`);
const days = Number(flag('--days')) || 7;
const since = Date.now() - days * 864e5;
const all = readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } })
  .filter((e) => Date.parse(e.time) >= since);

const usd = (n) => `$${n < 0.01 && n > 0 ? n.toFixed(4) : n.toFixed(2)}`;
const secs = (ms) => (ms >= 60e3 ? `${(ms / 60e3).toFixed(1)}min` : `${(ms / 1e3).toFixed(1)}s`);

// Gather each run: its start and end, its spans, its model calls.
const runs = new Map();
const get = (id) => { if (!runs.has(id)) runs.set(id, { id, name: '?', spans: [], calls: [], start: null, end: null }); return runs.get(id); };
for (const e of all) {
  if (e.type === 'trace' && e.run) {
    const r = get(e.run);
    if (e.kind === 'run' && e.event === 'start') { r.start = e; r.name = e.name; }
    else if (e.kind === 'run' && e.event === 'end') { r.end = e; r.name = e.name; }
    else if (e.kind === 'span') r.spans.push(e);
  } else if (e.type === 'cost' && e.run) get(e.run).calls.push(e);
}
const calls = all.filter((e) => e.type === 'cost');
const known = calls.filter((e) => e.costUsd != null && Number.isFinite(Number(e.costUsd)));
const traced = [...runs.values()].filter((r) => r.start || r.end);
for (const r of traced) {
  r.cost = r.calls.reduce((a, c) => a + (Number(c.costUsd) || 0), 0);
  r.unknown = r.calls.filter((c) => c.costUsd == null).length;
  r.ms = r.end ? r.end.ms : Date.now() - Date.parse(r.start.time);
  r.outcome = r.end ? r.end.outcome : (Date.now() - Date.parse(r.start.time) > 36e5 ? 'unfinished' : 'running');
  r.when = (r.start || r.end).time;
}
const costLine = (r) => `${usd(r.cost)}${r.unknown ? ` (+${r.unknown} call${r.unknown === 1 ? '' : 's'} of unknown cost)` : ''}`;

const one = flag('--run');
if (one) {
  const r = traced.find((x) => x.id === one || x.id.startsWith(one));
  if (!r) die(`no run ${one} in the last ${days} days`);
  say(`run ${r.id} ${r.name}: ${r.outcome}, ${secs(r.ms)}, ${costLine(r)}, ${r.calls.length} model call${r.calls.length === 1 ? '' : 's'}`);
  for (const s of r.spans) console.log(`  ${s.parent ? '  ' : ''}${s.ok === false ? 'FAIL' : 'ok  '} ${s.name}  ${secs(s.ms || 0)}${s.error ? `  ${s.error}` : ''}${s.attrs ? `  ${JSON.stringify(s.attrs)}` : ''}`);
  for (const c of r.calls) console.log(`  call ${c.model || '?'}  ${c.inputTokens ?? '?'} in / ${c.outputTokens ?? '?'} out  ${c.costUsd == null ? 'cost unknown' : usd(Number(c.costUsd))}${c.ms != null ? `  ${secs(c.ms)}` : ''}`);
  process.exit(0);
}

if (!traced.length) die(`no traced run in the last ${days} days: wrap each run with src/ops/trace.mjs (startRun ... end)`);
traced.sort((a, b) => Date.parse(b.when) - Date.parse(a.when));
const total = traced.reduce((a, r) => a + r.cost, 0);
say(`${traced.length} run${traced.length === 1 ? '' : 's'} in the last ${days} days, ${usd(total)} on model calls, ${traced.filter((r) => r.outcome === 'failed').length} failed`);
for (const r of traced.slice(0, 20)) console.log(`  ${r.when.slice(0, 16).replace('T', ' ')}  ${r.id}  ${r.name}  ${r.outcome}  ${secs(r.ms)}  ${costLine(r)}  ${r.calls.length} call${r.calls.length === 1 ? '' : 's'}`);
if (traced.length > 20) console.log(`  … ${traced.length - 20} more (--run <id> shows one)`);
const top = (key) => [...traced].sort((a, b) => b[key] - a[key]).slice(0, 3);
say(`slowest: ${top('ms').map((r) => `${r.name} ${r.id} ${secs(r.ms)}`).join('; ')}`);
say(`costliest: ${top('cost').map((r) => `${r.name} ${r.id} ${usd(r.cost)}`).join('; ')}`);
const open = traced.filter((r) => r.outcome === 'unfinished');
if (open.length) say(`unfinished (started over an hour ago, never ended): ${open.map((r) => `${r.name} ${r.id}`).join('; ')}`);
if (!calls.length) say('cost-known: no model calls yet (not yet needed)');
else {
  const pct = Math.round((known.length / calls.length) * 100);
  const miss = [...new Set(calls.filter((c) => !known.includes(c)).map((c) => c.model || 'no model named'))];
  say(`cost-known: ${known.length} of ${calls.length} model calls (${pct}%)${miss.length ? `; no price for ${miss.join(', ')}: add it to harness/ops.json → gateway.prices` : ''}`);
}
