#!/usr/bin/env node
// Model tiers (Build module, card `tiers`; INSTALL.md G14). One table from the kind of task to a
// model tier to a model: mechanical work is a script, bulk sorting a cheap model checked downstream,
// unknown causes and steps that can't be undone the strong one. The gateway (src/model/gateway.mjs)
// picks a call's model from its task kind here. This check keeps the table whole. Shipped as it is.
//   node harness/bin/tiers.mjs     print the table; red on a gap
// Settings: harness/tiers.json:
//   tiers: { "cheap": { "model": "<model id>", "designer": "Haiku-class" }, "standard": {…}, "strong": {…} }
//          `designer` is the model class the Designer's cost model prices the step with,
//          so a design's planned cost and the run's real model are the same thing
//   tasks: { "triage": "cheap", "review": "standard", "incident": "strong" }
// Task kinds in use are read from three places: gateway calls in the code (`task: 'triage'` on a line
// of a file that uses the gateway), playbooks (a line starting `Task kind: triage` in harness/playbooks/*.md),
// and the run log (cost lines with a task, last 30 days).
// Red when there is no table, a task kind in use has no tier, a task names a tier that doesn't
// exist, or a tier's model has no price in harness/ops.json → gateway.prices (its cost would be unknown).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const say = (s) => console.log(`tiers: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const t = readJson('harness/tiers.json');
if (!t) die('no tier table: add harness/tiers.json (task kind → tier → model; INSTALL.md G14)');
const tiers = t.tiers || {}, tasks = t.tasks || {};
if (!Object.keys(tiers).length) die('harness/tiers.json lists no tiers: name at least the cheap and the strong one, each with its model');
const ops = readJson('harness/ops.json') || {};
const prices = ops.gateway?.prices || {};

// ── Task kinds in use ────────────────────────────────────────────────────────
const used = new Map(); // kind → where it was seen
const seen = (k, where) => { if (!used.has(k)) used.set(k, where); };
const SKIP = /(^|\/)(node_modules|\.git|harness|dist|build|out|coverage|vendor|\.next)\//;
let files;
try { files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean); } catch {
  files = [];
  const walk = (d) => { for (const e of readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
    const p = d ? `${d}/${e.name}` : e.name;
    if (e.isDirectory()) { if (!SKIP.test(`${p}/`)) walk(p); } else files.push(p);
  } };
  walk('');
}
for (const f of files.filter((x) => /\.(m?[jt]sx?|cjs|cts)$/.test(x) && !SKIP.test(x))) {
  let text; try { text = readFileSync(path.join(ROOT, f), 'utf8'); } catch { continue; }
  if (!/gateway/.test(text)) continue;
  text.split('\n').forEach((l, i) => { for (const m of l.matchAll(/\btask\s*:\s*['"`]([\w.-]+)['"`]/g)) seen(m[1], `${f}:${i + 1}`); });
}
const pb = path.join(ROOT, 'harness/playbooks');
if (existsSync(pb)) for (const f of readdirSync(pb).filter((x) => x.endsWith('.md'))) {
  readFileSync(path.join(pb, f), 'utf8').split('\n').forEach((l, i) => { const m = l.match(/^\s*(?:[-*]\s+)?\**task kind\**\s*:\s*\**\s*`?([\w.-]+)`?/i); if (m) seen(m[1], `harness/playbooks/${f}:${i + 1}`); });
}
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : path.resolve(ROOT, ops.log || 'logs/ops.jsonl');
if (existsSync(LOG)) {
  const since = Date.now() - 30 * 864e5;
  for (const l of readFileSync(LOG, 'utf8').split('\n').filter(Boolean)) {
    let e; try { e = JSON.parse(l); } catch { continue; }
    if (e.type === 'cost' && e.task && Date.parse(e.time) >= since) seen(String(e.task), 'the run log');
  }
}

// ── The checks ───────────────────────────────────────────────────────────────
const problems = [];
for (const [name, tier] of Object.entries(tiers)) {
  if (!tier?.model) problems.push(`the ${name} tier names no model`);
  else if (!prices[tier.model]) problems.push(`the ${name} tier's model ${tier.model} has no price in harness/ops.json → gateway.prices, so its cost would be unknown`);
}
for (const [kind, tier] of Object.entries(tasks)) if (!tiers[tier]) problems.push(`task kind ${kind} names the tier "${tier}", which harness/tiers.json doesn't define`);
for (const [kind, where] of used) if (!tasks[kind]) problems.push(`task kind ${kind} (${where}) has no tier: add it to "tasks" in harness/tiers.json`);

// ── The table ────────────────────────────────────────────────────────────────
const price = (m) => (prices[m] ? `$${prices[m].input}/$${prices[m].output} per M tokens` : 'no price');
const kinds = [...new Set([...Object.keys(tasks), ...used.keys()])].sort();
say(`${kinds.length} task kind${kinds.length === 1 ? '' : 's'}, ${Object.keys(tiers).length} tier${Object.keys(tiers).length === 1 ? '' : 's'}`);
for (const k of kinds) {
  const tier = tasks[k], m = tiers[tier]?.model;
  console.log(`  ${k.padEnd(18)} ${String(tier || '(none)').padEnd(10)} ${String(m || '-').padEnd(28)} ${m ? price(m) : ''}${tiers[tier]?.designer ? `  designer: ${tiers[tier].designer}` : ''}${used.has(k) ? '' : '  (not used yet)'}`);
}
const idle = Object.keys(tiers).filter((n) => !Object.values(tasks).includes(n));
if (idle.length) say(`no task kind uses the ${idle.join(', ')} tier${idle.length === 1 ? '' : 's'} yet`);
if (problems.length) { for (const p of problems) say(`RED: ${p}`); process.exit(1); }
say('all well: every task kind in use has a tier, and every tier a priced model');
