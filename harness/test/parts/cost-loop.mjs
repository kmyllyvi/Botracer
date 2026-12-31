#!/usr/bin/env node
// Proof for the Planned vs actual cost (card `cost-loop`): costloop.mjs in a throw-away repo with a
// designer project file, a real exported designer map and a run log. Real files, real processes, the shipped
// copy from template/harness/bin/ run as an install would; no mocks.
//   node harness/test/parts/cost-loop.mjs [filter]
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0;
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-costloop-'));
  made.push(d);
  for (const [f, v] of Object.entries(files)) put(d, f, v);
  return d;
}
const put = (d, f, v) => { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`); };
const script = (name, cwd, a = [], env = {}) => new Promise((resolve) => {
  mkdirSync(path.join(cwd, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, name), path.join(cwd, 'harness/bin', name));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(cwd, 'harness/bin/backlog.mjs'));   // the door (H13)
  const p = spawn(process.execPath, [path.join('harness/bin', name), ...a], { cwd, env: { ...ENV, ALERT_WEBHOOK: '', OPS_LOG: '', ...env } });
  let out = ''; p.stdout.on('data', (b) => { out += b; }); p.stderr.on('data', (b) => { out += b; });
  const t = setTimeout(() => p.kill(), 60000);
  p.on('close', (code) => { clearTimeout(t); resolve({ code, out }); });
});
async function check(name, fn, expect) {
  if (only && !name.includes(only)) return;
  let r;
  try { r = await fn(); } catch (e) { r = { code: 'threw', out: e.stack }; }
  ran++;
  const why = [];
  if (expect.code !== undefined && r.code !== expect.code) why.push(`exit ${r.code}, wanted ${expect.code}`);
  for (const m of [].concat(expect.match || [])) if (!m.test(r.out)) why.push(`output lacks ${m}`);
  for (const m of [].concat(expect.not || [])) if (m.test(r.out)) why.push(`output has ${m}`);
  if (why.length) { bad++; console.log(`RED   ${name}: ${why.join('; ')}\n${String(r.out).split('\n').map((l) => `      ${l}`).join('\n')}`); }
  else console.log(`green ${name}`);
}
const jsonl = (xs) => `${xs.map((x) => JSON.stringify(x)).join('\n')}\n`;
const log = (d) => readFileSync(path.join(d, 'logs/ops.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

// The map: workflow "Story flow" plans per run €0.30 for draft, €40 for implement, €1 for prereview
// (a person's review gate has minutes, not a model cost). November's real cost:
//   draft: runs a, b, c at $0.30, $0.33, $0.27 → $0.90 / 3 = $0.30 per run → 0% off, within 20%;
//   implement: run 1 two calls $30 + $20, run 2 one call $50 → $100 / 2 = $50 per run → +25%, off;
//   prereview: no lines → no runs logged, not re-priced;
//   "triage" isn't on the map → listed. October's and December's lines are left out.
// KPI: 1 of 2 measured steps within 20% → 50.
const flow = (name, id) => ({ id, name, format: 'gate-and-ledger/v3', currency: '€', rate: 72, runs: 12, nodes: [
  { id: 'start', type: 'trigger', title: 'Story raised', config: { stage: 'plan' } },
  { id: 'draft', type: 'agent', title: 'Draft the story', config: { stage: 'plan', model: 'Sonnet-class', api: 0.3 } },
  { id: 'implement', type: 'agent', title: 'Implement', config: { stage: 'build', model: 'Opus-class', api: 40 } },
  { id: 'prereview', type: 'agent', title: 'Pre-review', config: { stage: 'build', api: 1 } },
  { id: 'review', type: 'gate', title: 'Review', config: { stage: 'build', manualMinutes: 30 } },
], conns: [] });
const project = (workflows) => ({ format: 'botracer-project/1', project: 'shop', botracer: {}, legend: {}, services: [], workflows });
const costs = [
  { time: '2026-10-30T10:00:00Z', type: 'cost', step: 'implement', run: '0', costUsd: 999 },
  { time: '2026-11-03T10:00:00Z', type: 'cost', step: 'draft', run: 'a', costUsd: 0.3 },
  { time: '2026-11-04T10:00:00Z', type: 'cost', step: 'draft', run: 'b', costUsd: 0.33 },
  { time: '2026-11-05T10:00:00Z', type: 'cost', step: 'draft', run: 'c', costUsd: 0.27 },
  { time: '2026-11-06T10:00:00Z', type: 'cost', step: 'implement', run: '1', costUsd: 30 },
  { time: '2026-11-06T11:00:00Z', type: 'cost', step: 'implement', run: '1', costUsd: 20 },
  { time: '2026-11-07T10:00:00Z', type: 'cost', step: 'implement', run: '2', costUsd: 50 },
  { time: '2026-11-08T10:00:00Z', type: 'cost', step: 'triage', costUsd: 2 },
  { time: '2026-12-01T10:00:00Z', type: 'cost', step: 'draft', run: 'z', costUsd: 99 },
];
const setup = (cl = {}, extra = {}) => repo({
  'harness/ops.json': { log: 'logs/ops.jsonl', costLoop: { map: 'project.botracer', workflow: 'Story flow', ...cl } },
  'project.botracer': project([flow('Story flow', 'w1'), flow('Bug flow', 'w2')]),
  'logs/ops.jsonl': jsonl(costs), ...extra,
});
const M = ['--month', '2026-11'];

await check('cost-loop: no costLoop settings is red', () => script('costloop.mjs', repo({ 'harness/ops.json': { log: 'logs/ops.jsonl' } })), { code: 1, match: /no costLoop settings/ });
await check('cost-loop: a map that is not there is red', () => script('costloop.mjs', repo({ 'harness/ops.json': { log: 'l.jsonl', costLoop: { map: 'project.botracer' } } })), { code: 1, match: /no map at project\.botracer/ });
await check('cost-loop: a project with several workflows and none named is red, naming them', () => script('costloop.mjs', setup({ workflow: '' }), M), { code: 1, match: /has 2 workflows: name one in costLoop\.workflow \(Story flow, Bug flow\)/ });
await check('cost-loop: a workflow with no model cost planned is red', () => script('costloop.mjs', repo({ 'harness/ops.json': { log: 'l.jsonl', costLoop: { map: 'm.json' } }, 'm.json': { format: 'gate-and-ledger/v3', name: 'x', nodes: [{ id: 'g', type: 'gate', config: { manualMinutes: 5 } }] } }), M), { code: 1, match: /plans no model cost/ });
await check('cost-loop: a step on plan is within, a step 25% over is off, and the run is red', () => script('costloop.mjs', setup(), M),
  { code: 1, match: [/\| Draft the story \| €0\.30 \| €0\.30 \| 3 \| 0% \| within \|/, /\| Implement \| €40\.00 \| €50\.00 \| 2 \| \+25% \| \*\*off\*\* \|/, /1 step off by more than 20%: Implement \+25%/] });
await check('cost-loop: a step with no runs logged is shown, not re-priced', () => script('costloop.mjs', setup(), M), { code: 1, match: /\| Pre-review \| €1\.00 \| no runs logged \| 0 \|/ });
await check('cost-loop: cost lines for a step not on the map are listed', () => script('costloop.mjs', setup(), M), { code: 1, match: /Cost lines whose step isn't on the map: triage/ });
await check('cost-loop: writes a re-priced copy and the report; the map itself is unchanged', async () => {
  const d = setup(); const before = readFileSync(path.join(d, 'project.botracer'), 'utf8');
  const r = await script('costloop.mjs', d, M);
  const copy = JSON.parse(readFileSync(path.join(d, 'harness/dashboard/map-repriced-2026-11.json'), 'utf8'));
  const api = Object.fromEntries(copy.nodes.filter((n) => n.config.api !== undefined).map((n) => [n.id, n.config.api]));
  const same = readFileSync(path.join(d, 'project.botracer'), 'utf8') === before;
  return { code: r.code, out: `api=${JSON.stringify(api)} name=${copy.name} format=${copy.format} mapUnchanged=${same} report=${existsSync(path.join(d, 'harness/dashboard/cost-vs-map-2026-11.md'))}` };
}, { code: 1, match: /api=\{"draft":0\.3,"implement":50,"prereview":1\} name=Story flow format=gate-and-ledger\/v3 mapUnchanged=true report=true/ });
await check('cost-loop: the KPI is the share of measured steps within the threshold, logged', async () => {
  const d = setup(); const r = await script('costloop.mjs', d, M); const k = log(d).find((e) => e.type === 'kpi');
  return { code: r.code, out: `${r.out}${JSON.stringify(k)}` };
}, { code: 1, match: [/KPI cost-vs-map: 1 of 2 measured steps within 20%/, /"kpi":"cost-vs-map","value":50/] });
await check('cost-loop: dollars are turned into the map\'s currency at usdToMap', () => script('costloop.mjs', setup({ usdToMap: 0.5 }), M), { code: 1, match: [/\| Implement \| €40\.00 \| €25\.00 \| 2 \| -38% \| \*\*off\*\*/, /\| Draft the story \| €0\.30 \| €0\.15 \| 3 \| -50% \| \*\*off\*\*/] });
await check('cost-loop: a wider threshold lets the same month through green', () => script('costloop.mjs', setup({ thresholdPct: 30 }), M), { code: 0, match: /2 of 2 measured steps within 30%/ });
await check('cost-loop: a month with no matching cost lines is red', () => script('costloop.mjs', setup(), ['--month', '2026-09']), { code: 1, match: /no cost lines for 2026-09 match a step on the map/ });
await check('cost-loop: reads a real map exported by the designer (node ids as steps)', async () => {
  const d = repo({ 'harness/ops.json': { log: 'logs/ops.jsonl', costLoop: { map: 'walk.json' } },
    'logs/ops.jsonl': jsonl([{ time: '2026-11-03T10:00:00Z', type: 'cost', step: 'story-write', run: 's1', costUsd: 0.31 }, { time: '2026-11-04T10:00:00Z', type: 'cost', step: 'implement', run: 'i1', costUsd: 70 }]) });
  copyFileSync(path.join(ROOT, 'designer/pipelines/05-scrum-sdlc-walk.json'), path.join(d, 'walk.json'));
  return script('costloop.mjs', d, M);
}, { code: 1, match: [/€0\.30 \| €0\.31 \| 1 \| \+3% \| within/, /€40\.00 \| €70\.00 \| 1 \| \+75% \| \*\*off\*\*/, /no runs logged/] });

for (const d of made) rmSync(d, { recursive: true, force: true });
console.log(bad ? `cost-loop: ${bad} of ${ran} red` : `cost-loop: all ${ran} green`);
process.exit(bad ? 1 : 0);
