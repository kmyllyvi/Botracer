#!/usr/bin/env node
// Proof for the Model tiers card (`tiers`; INSTALL.md G14). Each case builds a throw-away repo in a
// temp folder, copies the shipped check (template/harness/bin/tiers.mjs) and, for the gateway cases,
// the product's gateway (template/src/model/gateway.mjs, src/ops/runlog.mjs) into it as an install
// would, and runs them as child processes. The gateway cases call a real local HTTP server that
// speaks the OpenAI-compatible wire format. No mocks.
//   node harness/test/parts/tiers.mjs [filter]
// The gateway cases say "skipped" when the sandbox has no local port; run the file outside it.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0, skipped = 0;

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-tiers-'));
  made.push(d);
  for (const [f, v] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`);
  }
  for (const f of ['src/ops/runlog.mjs', 'src/model/gateway.mjs']) { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); copyFileSync(path.join(ROOT, 'template', f), path.join(d, f)); }
  return d;
}
const run = (cwd, file, a = [], env = {}) => new Promise((resolve) => {
  const p = spawn(process.execPath, [file, ...a], { cwd, env: { ...process.env, ALERT_WEBHOOK: '', OPS_LOG: '', MODEL_BASE_URL: '', ...env } });
  let out = ''; p.stdout.on('data', (b) => { out += b; }); p.stderr.on('data', (b) => { out += b; });
  const t = setTimeout(() => p.kill(), 60000);
  p.on('close', (code) => { clearTimeout(t); resolve({ code, out }); });
});
const script = (name, cwd, a = [], env = {}) => {
  mkdirSync(path.join(cwd, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, name), path.join(cwd, 'harness/bin', name));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(cwd, 'harness/bin/backlog.mjs'));   // the door (H13)
  return run(cwd, path.join('harness/bin', name), a, env);
};
async function check(name, fn, expect) {
  if (only && !name.includes(only)) return;
  let r;
  try { r = await fn(); } catch (e) { r = { code: 'threw', out: e.stack }; }
  if (r === 'skip') { skipped++; console.log(`skip  ${name}: no local port here`); return; }
  ran++;
  const why = [];
  if (expect.code !== undefined && r.code !== expect.code) why.push(`exit ${r.code}, wanted ${expect.code}`);
  for (const m of [].concat(expect.match || [])) if (!m.test(r.out)) why.push(`output lacks ${m}`);
  for (const m of [].concat(expect.not || [])) if (m.test(r.out)) why.push(`output has ${m}`);
  if (why.length) { bad++; console.log(`RED   ${name}: ${why.join('; ')}\n${String(r.out).split('\n').map((l) => `      ${l}`).join('\n')}`); }
  else console.log(`green ${name}`);
}
const listen = (srv) => new Promise((ok) => { srv.once('error', () => ok(null)); srv.listen(0, '127.0.0.1', () => ok(srv.address().port)); });
const log = (d) => (existsSync(path.join(d, 'logs/ops.jsonl')) ? readFileSync(path.join(d, 'logs/ops.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

const PRICES = { 'mini-1': { input: 0.25, output: 1.25 }, 'mid-1': { input: 3, output: 15 }, 'max-1': { input: 15, output: 75 }, 'default-1': { input: 1, output: 2 } };
const TIERS = {
  tiers: { cheap: { model: 'mini-1', designer: 'Haiku-class' }, standard: { model: 'mid-1', designer: 'Sonnet-class' }, strong: { model: 'max-1', designer: 'Opus-class' } },
  tasks: { triage: 'cheap', review: 'standard', incident: 'strong' },
};
const OPS = (g = {}) => ({ log: 'logs/ops.jsonl', gateway: { shape: 'openai', keyEnv: 'OPENAI_API_KEY', model: 'default-1', dailyCapUsd: 5, prices: PRICES, ...g } });
const CODE = "import { call } from '../model/gateway.mjs';\nexport const sort = (m) => call({ task: 'triage', messages: m });\nexport const check = (m) => call({ task: 'review', messages: m });\n";
const full = (extra = {}) => repo({ 'harness/tiers.json': TIERS, 'harness/ops.json': OPS(), 'src/jobs/tickets.mjs': CODE, 'harness/playbooks/incident.md': '# Playbook: incident\n\nTask kind: `incident`\n', ...extra });

await check('tiers: no table is red, not a silent pass', () => script('tiers.mjs', repo({ 'harness/ops.json': OPS() })), { code: 1, match: /no tier table: add harness\/tiers\.json/ });
await check('tiers: a table with no tiers is red', () => script('tiers.mjs', repo({ 'harness/tiers.json': { tiers: {}, tasks: {} }, 'harness/ops.json': OPS() })), { code: 1, match: /lists no tiers/ });
await check('tiers: a whole table is green and printed, with each tier\'s price and designer class', () => script('tiers.mjs', full()), { code: 0, match: [/3 task kinds, 3 tiers/, /incident\s+strong\s+max-1\s+\$15\/\$75 per M tokens\s+designer: Opus-class/, /triage\s+cheap\s+mini-1\s+\$0\.25\/\$1\.25 per M tokens\s+designer: Haiku-class/, /all well: every task kind in use has a tier/], not: /not used yet/ });
await check('tiers: a task kind used in a gateway call with no tier is red, naming the file and line', () => script('tiers.mjs', full({ 'src/jobs/refunds.ts': "import { call } from '../model/gateway.mjs';\nconst x = 1;\nawait call({ task: 'refund-decision', messages: [] });\n" })), { code: 1, match: /task kind refund-decision \(src\/jobs\/refunds\.ts:3\) has no tier: add it to "tasks"/ });
await check('tiers: a task kind named in a playbook with no tier is red', () => script('tiers.mjs', full({ 'harness/playbooks/digest.md': '# Playbook: digest\n\n**Task kind:** digest\n' })), { code: 1, match: /task kind digest \(harness\/playbooks\/digest\.md:3\) has no tier/ });
await check('tiers: a task kind seen in the run log with no tier is red', () => script('tiers.mjs', full({ 'logs/ops.jsonl': `${JSON.stringify({ time: new Date().toISOString(), type: 'cost', task: 'translate', model: 'mid-1', costUsd: 0.01 })}\n` })), { code: 1, match: /task kind translate \(the run log\) has no tier/ });
await check('tiers: a tier whose model has no price in the gateway is red', () => script('tiers.mjs', full({ 'harness/tiers.json': { ...TIERS, tiers: { ...TIERS.tiers, strong: { model: 'max-2' } } } })), { code: 1, match: /the strong tier's model max-2 has no price in harness\/ops\.json → gateway\.prices/ });
await check('tiers: a task naming a tier that does not exist is red', () => script('tiers.mjs', full({ 'harness/tiers.json': { ...TIERS, tasks: { ...TIERS.tasks, triage: 'budget' } } })), { code: 1, match: /task kind triage names the tier "budget", which harness\/tiers\.json doesn't define/ });
await check('tiers: a task kind in the table but unused is shown, not red', () => script('tiers.mjs', full({ 'harness/tiers.json': { ...TIERS, tasks: { ...TIERS.tasks, summarise: 'cheap' } } })), { code: 0, match: /summarise\s+cheap\s+mini-1.*\(not used yet\)/ });
await check('tiers: the shipped playbooks, which talk about task kinds, add none of their own', () => {
  const pb = {}; for (const f of ['tiers.md', 'gateway.md', 'traces.md', 'audit.md']) pb[`harness/playbooks/${f}`] = readFileSync(path.join(ROOT, 'template/harness/playbooks', f), 'utf8');
  return script('tiers.mjs', full(pb));
}, { code: 0, match: /3 task kinds, 3 tiers/ });

// ── The gateway reads the tier (a local port) ────────────────────────────────
{
  const models = [];
  const srv = createServer((q, s) => {
    let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => {
      const body = JSON.parse(b || '{}'); models.push(body.model);
      s.writeHead(200, { 'content-type': 'application/json' });
      s.end(JSON.stringify({ model: body.model, choices: [{ message: { content: 'ok' } }], usage: { prompt_tokens: 1000, completion_tokens: 1000 } }));
    });
  });
  const port = await listen(srv);
  const CALLER = `import { call } from './src/model/gateway.mjs';
for (const c of JSON.parse(process.env.CALLS)) { const r = await call({ ...c, messages: [{ role: 'user', content: 'x' }] }); console.log(c.task + ' -> ' + r.model + ' $' + r.costUsd); }
`;
  // Arithmetic, 1000 in and 1000 out: mini-1 0.00025 + 0.00125 = $0.0015; max-1 0.015 + 0.075 = $0.09;
  // mid-1 0.003 + 0.015 = $0.018; default-1 0.001 + 0.002 = $0.003.
  await check('tiers: the gateway picks each call\'s model from its task kind\'s tier; an explicit model wins; no tier falls back to the default', async () => {
    if (!port) return 'skip';
    const d = full({ 'harness/ops.json': OPS({ baseUrl: `http://127.0.0.1:${port}/v1` }), 'calls.mjs': CALLER });
    const r = await run(d, 'calls.mjs', [], { OPENAI_API_KEY: 'k', CALLS: JSON.stringify([{ task: 'triage' }, { task: 'incident' }, { task: 'triage', model: 'mid-1' }, { task: 'smalltalk' }]) });
    const tiersLogged = log(d).filter((e) => e.type === 'cost').map((e) => `${e.task}:${e.tier || '-'}`).join(',');
    return { code: r.code, out: `${r.out}sent=${models.slice(-4).join(',')} logged=${tiersLogged}` };
  }, { code: 0, match: [/triage -> mini-1 \$0\.0015/, /incident -> max-1 \$0\.09/, /triage -> mid-1 \$0\.018/, /smalltalk -> default-1 \$0\.003/, /sent=mini-1,max-1,mid-1,default-1/, /logged=triage:cheap,incident:strong,triage:-,smalltalk:-/] });
  await check('tiers: after the gateway ran an untiered task kind, the check names it from the run log', async () => {
    if (!port) return 'skip';
    const d = full({ 'harness/ops.json': OPS({ baseUrl: `http://127.0.0.1:${port}/v1` }), 'calls.mjs': CALLER });
    await run(d, 'calls.mjs', [], { OPENAI_API_KEY: 'k', CALLS: JSON.stringify([{ task: 'smalltalk' }]) });
    return script('tiers.mjs', d);
  }, { code: 1, match: /task kind smalltalk \((calls\.mjs:\d+|the run log)\) has no tier/ });
  srv.close();
}

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `tiers: ${bad} of ${ran} red${sk}` : `tiers: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
