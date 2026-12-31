#!/usr/bin/env node
// Proof for the Traces card (`traces`; INSTALL.md G14). Each case builds a throw-away repo in a temp
// folder, copies the shipped product module (template/src/ops/trace.mjs, runlog.mjs) and script
// (template/harness/bin/traces.mjs) into it as an install would, runs a real product run in a child
// process, then the script. No mocks; no port needed.
//   node harness/test/parts/traces.mjs [filter]
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0, skipped = 0;

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-traces-'));
  made.push(d);
  for (const [f, v] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`);
  }
  for (const f of ['src/ops/runlog.mjs', 'src/ops/trace.mjs']) { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); copyFileSync(path.join(ROOT, 'template', f), path.join(d, f)); }
  return d;
}
const run = (cwd, file, a = [], env = {}) => new Promise((resolve) => {
  const p = spawn(process.execPath, [file, ...a], { cwd, env: { ...process.env, ALERT_WEBHOOK: '', OPS_LOG: '', ...env } });
  let out = ''; p.stdout.on('data', (b) => { out += b; }); p.stderr.on('data', (b) => { out += b; });
  const t = setTimeout(() => p.kill(), 60000);
  p.on('close', (code) => { clearTimeout(t); resolve({ code, out }); });
});
// Runs the shipped copy from inside the repo.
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
const raw = (d) => (existsSync(path.join(d, 'logs/ops.jsonl')) ? readFileSync(path.join(d, 'logs/ops.jsonl'), 'utf8') : '');
const log = (d) => raw(d).split('\n').filter(Boolean).map((l) => JSON.parse(l));
const OPS = { log: 'logs/ops.jsonl', personal: ['email', 'phone', 'name'], gateway: { prices: { 'small-1': { input: 1, output: 5 }, 'big-1': { input: 10, output: 50 } } } };

// A product's run, written as product code would: two runs, spans, model calls, one with no price.
const PRODUCT = `import { startRun } from './src/ops/trace.mjs';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const a = startRun('nightly-digest', { customers: 42 });
await a.step('fetch', async (s) => { await wait(30); s.set({ rows: 10, contact: 'Write to anna.virtanen@example.com or +358 40 123 4567' }); });
await a.step('summarise', async (s) => { await wait(60); a.model({ model: 'small-1', inputTokens: 100000, outputTokens: 20000, span: s }); });
a.end('done');
const b = startRun('ticket-reply', { clientEmail: 'bob@example.org' });
await b.step('draft', async (s) => { await wait(150); b.model({ model: 'big-1', inputTokens: 200000, outputTokens: 40000, span: s }); b.model({ model: 'mystery-9', inputTokens: 500, outputTokens: 50, span: s }); });
try { await b.step('send', async () => { throw new Error('mail server refused carl@example.net'); }); } catch { b.end('failed'); }
`;
const fixture = async () => { const d = repo({ 'harness/ops.json': OPS, 'product.mjs': PRODUCT }); const p = await run(d, 'product.mjs'); if (p.code !== 0) throw new Error(`the product run failed: ${p.out}`); return d; };

await check('traces: no run log is red, not a silent pass', () => script('traces.mjs', repo({ 'harness/ops.json': OPS })), { code: 1, match: /no run log/ });
await check('traces: a run log with no traced run is red', () => script('traces.mjs', repo({ 'harness/ops.json': OPS, 'logs/ops.jsonl': `${JSON.stringify({ time: new Date().toISOString(), type: 'alert', message: 'x' })}\n` })), { code: 1, match: /no traced run in the last 7 days: wrap each run/ });
await check('traces: a run through trace.mjs writes its start, spans and end to the run log', async () => {
  const d = await fixture(); const l = log(d);
  const spans = l.filter((e) => e.type === 'trace' && e.kind === 'span');
  return { code: 0, out: `spans=${spans.map((s) => `${s.name}:${s.ok}:${s.ms >= 0}`).join(',')} runs=${l.filter((e) => e.kind === 'run').map((e) => `${e.name}:${e.event}${e.outcome ? `:${e.outcome}` : ''}`).join(',')} costs=${l.filter((e) => e.type === 'cost').map((e) => `${e.model}:${e.costUsd}:${e.run ? 'run' : 'none'}`).join(',')}` };
}, { code: 0, match: [/spans=fetch:true:true,summarise:true:true,draft:true:true,send:false:true/, /runs=nightly-digest:start,nightly-digest:end:done,ticket-reply:start,ticket-reply:end:failed/, /costs=small-1:0\.2:run,big-1:4:run,mystery-9:null:run/] });
// Arithmetic: small-1 100k in × $1/M + 20k out × $5/M = 0.1 + 0.1 = $0.20; big-1 200k × $10/M + 40k × $50/M = 2 + 2 = $4.00.
await check('traces: the report shows per-run cost and time, the slowest and the costliest', async () => { const d = await fixture(); return script('traces.mjs', d); },
  { code: 0, match: [/2 runs in the last 7 days, \$4\.20 on model calls, 1 failed/, /ticket-reply\s+failed\s+0\.\ds\s+\$4\.00 \(\+1 call of unknown cost\)\s+2 calls/, /nightly-digest\s+done\s+0\.\ds\s+\$0\.20\s+1 call/, /slowest: ticket-reply/, /costliest: ticket-reply \w+ \$4\.00; nightly-digest \w+ \$0\.20/] });
await check('traces: a model call with no known cost lowers cost-known and names the model', async () => { const d = await fixture(); return script('traces.mjs', d); },
  { code: 0, match: /cost-known: 2 of 3 model calls \(67%\); no price for mystery-9: add it to harness\/ops\.json → gateway\.prices/ });
await check('traces: an email or phone in a span attribute or error is hidden before it is written', async () => {
  const d = await fixture(); const t = raw(d);
  const fetchSpan = log(d).find((e) => e.name === 'fetch');
  return { code: 0, out: `${/example\.(com|org|net)|123 4567/.test(t) ? 'LEAKED' : 'clean'} contact=${fetchSpan.attrs.contact} send=${log(d).find((e) => e.name === 'send').error}` };
}, { code: 0, match: [/clean/, /contact=Write to \[email\] or \[phone\]/, /send=mail server refused \[email\]/], not: /LEAKED/ });
await check('traces: a field whose name holds a personal word is redacted whole', async () => {
  const d = await fixture(); const start = log(d).find((e) => e.name === 'ticket-reply' && e.event === 'start');
  return { code: 0, out: JSON.stringify(start.attrs) };
}, { code: 0, match: /"clientEmail":"\[redacted\]"/ });
await check('traces: --run shows one run span by span', async () => {
  const d = await fixture(); const id = log(d).find((e) => e.name === 'ticket-reply').run;
  return script('traces.mjs', d, ['--run', id]);
}, { code: 0, match: [/run \w+ ticket-reply: failed, .*\$4\.00 \(\+1 call of unknown cost\), 2 model calls/, /ok {3}draft/, /FAIL send .*mail server refused \[email\]/, /call mystery-9 .*cost unknown/] });
await check('traces: a run started over an hour ago and never ended shows as unfinished', () => {
  const old = new Date(Date.now() - 2 * 36e5).toISOString();
  return script('traces.mjs', repo({ 'harness/ops.json': OPS, 'logs/ops.jsonl': `${JSON.stringify({ time: old, type: 'trace', run: 'abc123', kind: 'run', event: 'start', name: 'import-batch' })}\n` }));
}, { code: 0, match: [/import-batch\s+unfinished/, /unfinished \(started over an hour ago, never ended\): import-batch abc123/, /cost-known: no model calls yet/] });
await check('traces: OPS_LOG moves the run log for both the product and the report', async () => {
  const d = repo({ 'harness/ops.json': OPS, 'product.mjs': PRODUCT }); const elsewhere = path.join(d, 'tmp/test-ops.jsonl');
  await run(d, 'product.mjs', [], { OPS_LOG: elsewhere });
  const r = await script('traces.mjs', d, [], { OPS_LOG: elsewhere });
  return { code: r.code, out: `${r.out} default-log=${existsSync(path.join(d, 'logs/ops.jsonl'))}` };
}, { code: 0, match: [/2 runs in the last 7 days/, /default-log=false/] });

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `traces: ${bad} of ${ran} red${sk}` : `traces: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
