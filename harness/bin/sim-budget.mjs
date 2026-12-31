#!/usr/bin/env node
// The sim spend gate (B2-sim's worst break: "a sim spends past the budget and nobody notices",
// H-SIM-SPEND). sim/run.sh asks it before every run. It finds the open sprint (a confirmed
// plan.md with no retro.md yet), reads its `simBudgetUsd:` line, adds up the sim costs in
// sim/results.log since the plan's confirmedOn, and refuses a run whose cap could take the total
// over the budget. Fails closed: no open sprint or no budget line refuses too.
//   node harness/bin/sim-budget.mjs [capUsd]     exit 0: go; exit 1: refused, with why
// A person can still run one by hand: SIM_BUDGET_OVERRIDE="<who>: <why>" (logged in the output).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.SIM_BUDGET_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const cap = Number(process.argv[2] || process.env.SIM_BUDGET_USD || 6);
const say = (s) => console.log(`sim-budget: ${s}`);
const refuse = (s) => {
  if (process.env.SIM_BUDGET_OVERRIDE) { say(`OVERRIDE (${process.env.SIM_BUDGET_OVERRIDE}): ${s}`); process.exit(0); }
  say(`REFUSED: ${s}`); process.exit(1);
};

const dir = path.join(ROOT, 'loop/sprints');
const open = (existsSync(dir) ? readdirSync(dir).sort() : []).map((n) => ({ n, f: path.join(dir, n, 'plan.md') }))
  .filter(({ n, f }) => existsSync(f) && !existsSync(path.join(dir, n, 'retro.md')))
  .map((s) => ({ ...s, t: readFileSync(s.f, 'utf8') }))
  .filter(({ t }) => /^confirmedOn:[ \t]*\d{4}-\d{2}-\d{2}/m.test(t));
if (!open.length) refuse('no open sprint with a confirmed plan: a sim run needs a confirmed budget');
const { n, t } = open[open.length - 1];
const since = /^confirmedOn:[ \t]*(\d{4}-\d{2}-\d{2})/m.exec(t)[1];
const bm = /^simBudgetUsd:[ \t]*([\d.]+)/m.exec(t);
if (!bm) refuse(`loop/sprints/${n}/plan.md has no simBudgetUsd: line, so no sim spend is confirmed`);
const budget = Number(bm[1]);

const log = path.join(ROOT, 'sim/results.log');
const runs = (existsSync(log) ? readFileSync(log, 'utf8').split('\n') : [])
  .filter((l) => /^\d{4}-\d{2}-\d{2}T/.test(l) && l.slice(0, 10) >= since)
  .map((l) => { const m = /\|\s*\$([\d.]+)\s*\|/.exec(l); return m ? Number(m[1]) : cap; }); // no cost recorded: count the cap
const spent = runs.reduce((a, b) => a + b, 0);
const fmt = (x) => `$${x.toFixed(2)}`;
if (spent + cap > budget) refuse(`sprint ${n}: ${fmt(spent)} spent on ${runs.length} sim run${runs.length === 1 ? '' : 's'} since ${since}; one more run may cost up to ${fmt(cap)}, which could pass the ${fmt(budget)} budget. Kimmo raises simBudgetUsd in the plan, or the run waits`);
say(`go: sprint ${n} ${fmt(spent)} of ${fmt(budget)} spent (${runs.length} runs since ${since}); this run is capped at ${fmt(cap)}`);
