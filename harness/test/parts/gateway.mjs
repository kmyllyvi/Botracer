#!/usr/bin/env node
// Proof for the Model gateway card (`gateway`; INSTALL.md G14, row H). Each case builds a throw-away
// repo in a temp folder, copies the shipped product module (template/src/model/gateway.mjs,
// src/ops/runlog.mjs) and check (template/harness/bin/gateway.mjs) into it as an install would, and
// makes real model calls from a child process to real local HTTP servers that speak the providers'
// wire formats (OpenAI-compatible /chat/completions and Anthropic Messages /messages). No mocks of
// the gateway itself.
//   node harness/test/parts/gateway.mjs [filter]
// The cases that call a provider say "skipped" when the sandbox has no local port; run the file
// outside it to prove them.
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
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-gateway-'));
  made.push(d);
  for (const [f, v] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`);
  }
  for (const f of ['src/ops/runlog.mjs', 'src/model/gateway.mjs']) { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); copyFileSync(path.join(ROOT, 'template', f), path.join(d, f)); }
  return d;
}
const run = (cwd, file, a = [], env = {}) => new Promise((resolve) => {
  const p = spawn(process.execPath, [file, ...a], { cwd, env: { ...process.env, ALERT_WEBHOOK: '', OPS_LOG: '', MODEL_BASE_URL: '', OPENAI_API_KEY: '', ANTHROPIC_API_KEY: '', ...env } });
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
const PRICES = { 'gpt-small': { input: 0.5, output: 1.5 }, 'claude-small': { input: 1, output: 5 } };
const gw = (g = {}, extra = {}) => repo({ 'harness/ops.json': { log: 'logs/ops.jsonl', gateway: { shape: 'openai', keyEnv: 'OPENAI_API_KEY', model: 'gpt-small', dailyCapUsd: 1, prices: PRICES, ...g } }, 'call.mjs': CALLER, ...extra });
// Product code making one call; prints the result, or the refusal's code and message.
const CALLER = `import { call } from './src/model/gateway.mjs';
try { const r = await call(JSON.parse(process.env.CALL || '{}')); console.log('OK ' + JSON.stringify({ text: r.text, model: r.model, inputTokens: r.inputTokens, outputTokens: r.outputTokens, costUsd: r.costUsd, provider: r.provider })); }
catch (e) { console.log('ERR ' + e.code + ' ' + e.message); process.exit(2); }
`;
const callIn = (d, c = {}, env = {}) => run(d, 'call.mjs', [], { OPENAI_API_KEY: 'test-key-openai', CALL: JSON.stringify({ task: 'triage', messages: [{ role: 'user', content: 'Sort: printer jams, reply to ann@example.com' }], ...c }), ...env });

// ── The check script: settings and calls around the gateway (no port needed) ──
await check('gateway: no gateway settings is red, not a silent pass', () => script('gateway.mjs', repo({ 'harness/ops.json': { log: 'logs/ops.jsonl' } })), { code: 1, match: [/no gateway settings/, /one-model-path: unknown/] });
await check('gateway: no daily cap and no prices are red', () => script('gateway.mjs', gw({ baseUrl: 'https://api.openai.com/v1', dailyCapUsd: undefined, prices: {} })), { code: 1, match: [/no dailyCapUsd: without a cap/, /no prices/] });
await check('gateway: a repo whose model calls all go through src/model/ is green', () => script('gateway.mjs', gw({ baseUrl: 'https://api.openai.com/v1' }, { 'src/jobs/digest.ts': "import { call } from '../model/gateway.mjs';\nawait call({ task: 'digest' });\n" })), { code: 0, match: [/one-model-path: yes/, /all well: every model call goes through src\/model\//] });
await check('gateway: a stray direct call in another file is named by file and line', () => script('gateway.mjs', gw({ baseUrl: 'https://api.openai.com/v1' }, {
  'src/jobs/digest.ts': "import { call } from '../model/gateway.mjs';\nimport OpenAI from 'openai';\nconst c = new OpenAI();\n",
  'src/web/summary.js': "const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST' });\n",
  'tools/score.py': 'import os\nfrom anthropic import Anthropic\n',
  'node_modules/openai/index.js': "fetch('https://api.openai.com/v1')\n",
  'README.md': 'We call https://api.openai.com/v1 through the gateway.\n',
})), { code: 1, match: [/src\/jobs\/digest\.ts:2 imports openai: a model call around the gateway/, /src\/web\/summary\.js:1 calls api\.anthropic\.com/, /tools\/score\.py:2 imports anthropic/, /one-model-path: no \(3 calls around the gateway\)/], not: /node_modules|README/ });
await check('gateway: a path the owner allows is not counted', () => script('gateway.mjs', gw({ baseUrl: 'https://api.openai.com/v1', allow: ['scripts/eval/'] }, { 'scripts/eval/run.py': 'import openai\n' })), { code: 0, match: /one-model-path: yes/ });
await check('gateway: a call with no key set fails naming the variable, never a key', async () => {
  const d = gw({ baseUrl: 'http://127.0.0.1:9/v1' });
  return run(d, 'call.mjs', [], { CALL: '{"messages":[]}' });
}, { code: 2, match: /ERR GATEWAY_KEY gateway: no key: set the environment variable OPENAI_API_KEY/ });

// ── Real calls to local providers (a local port) ─────────────────────────────
{
  const hits = { openai: [], anthropic: [], hook: [] };
  let fail = false;
  const body = (q) => new Promise((ok) => { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => ok(b ? JSON.parse(b) : {})); });
  // An OpenAI-compatible provider: Bearer key, /v1/chat/completions, usage.prompt_tokens/completion_tokens.
  const openai = createServer(async (q, s) => {
    const b = await body(q);
    if (q.url === '/hook') { hits.hook.push(b); s.end('ok'); return; }
    if (q.method !== 'POST' || q.url !== '/v1/chat/completions' || q.headers.authorization !== 'Bearer test-key-openai') { s.writeHead(401, { 'content-type': 'application/json' }); s.end(JSON.stringify({ error: { message: 'bad key or path' } })); return; }
    hits.openai.push(b);
    if (fail) { s.writeHead(429, { 'content-type': 'application/json' }); s.end(JSON.stringify({ error: { message: 'rate limited for ann@example.com' } })); return; }
    s.writeHead(200, { 'content-type': 'application/json' });
    s.end(JSON.stringify({ id: 'c1', model: b.model, choices: [{ message: { role: 'assistant', content: 'printer: hardware' } }], usage: { prompt_tokens: 2000, completion_tokens: 1000 } }));
  });
  // An Anthropic Messages provider: x-api-key and anthropic-version, /v1/messages, usage.input_tokens/output_tokens.
  const anthropic = createServer(async (q, s) => {
    const b = await body(q);
    if (q.method !== 'POST' || q.url !== '/v1/messages' || q.headers['x-api-key'] !== 'test-key-anthropic' || !q.headers['anthropic-version']) { s.writeHead(401); s.end('{}'); return; }
    hits.anthropic.push(b);
    s.writeHead(200, { 'content-type': 'application/json' });
    s.end(JSON.stringify({ id: 'm1', type: 'message', model: b.model, content: [{ type: 'text', text: 'printer: hardware' }], usage: { input_tokens: 4000, output_tokens: 600 } }));
  });
  const p1 = await listen(openai), p2 = p1 && await listen(anthropic);
  const port = p1 && p2;
  const oa = `http://127.0.0.1:${p1}/v1`, an = `http://127.0.0.1:${p2}/v1`;

  // Arithmetic: gpt-small 2000 in × $0.5/M + 1000 out × $1.5/M = 0.001 + 0.0015 = $0.0025.
  await check('gateway: a call is posted, answered and logged with tokens and cost; the prompt is not logged', async () => {
    if (!port) return 'skip';
    const d = gw({ baseUrl: oa }); const r = await callIn(d);
    const c = log(d).find((e) => e.type === 'cost');
    return { code: r.code, out: `${r.out}line=${JSON.stringify(c)} raw=${readFileSync(path.join(d, 'logs/ops.jsonl'), 'utf8').includes('printer jams') ? 'PROMPT-LOGGED' : 'no-prompt'} sent=${hits.openai.at(-1)?.messages?.[0]?.content}` };
  }, { code: 0, match: [/OK \{"text":"printer: hardware","model":"gpt-small","inputTokens":2000,"outputTokens":1000,"costUsd":0\.0025,"provider":"127\.0\.0\.1:\d+"\}/, /"type":"cost","via":"gateway","provider":"127\.0\.0\.1:\d+","task":"triage".*"model":"gpt-small","inputTokens":2000,"outputTokens":1000,"costUsd":0\.0025,"ms":\d+/, /no-prompt/, /sent=Sort: printer jams/] });
  await check('gateway: past the daily cap it refuses before calling, logs it and alerts once', async () => {
    if (!port) return 'skip';
    const spent = { time: new Date().toISOString(), type: 'cost', model: 'gpt-small', costUsd: 0.6 };
    const d = gw({ baseUrl: oa, dailyCapUsd: 1 }, { 'logs/ops.jsonl': `${JSON.stringify(spent)}\n${JSON.stringify(spent)}\n` });
    const before = hits.openai.length;
    const a = await callIn(d, {}, { ALERT_WEBHOOK: `http://127.0.0.1:${p1}/hook` }); const b = await callIn(d, {}, { ALERT_WEBHOOK: `http://127.0.0.1:${p1}/hook` });
    const l = log(d); const g = await script('gateway.mjs', d);
    return { code: a.code, out: `${a.out}${b.out}provider-hits=${hits.openai.length - before} refused=${l.filter((e) => e.event === 'refused').length} alerts=${l.filter((e) => e.type === 'alert').length} hook=${hits.hook.length}:${hits.hook[0]?.text} ${g.out}` };
  }, { code: 2, match: [/ERR GATEWAY_CAP gateway: refused: today's spend \$1\.20 has reached the daily cap of \$1\.00/, /provider-hits=0/, /refused=2/, /alerts=1/, /hook=1:Model gateway: today's model spend \$1\.20 reached the daily cap/, /today: \$1\.20 of the \$1\.00 daily cap, 2 calls refused/] });
  await check('gateway: under the cap the same call goes through', async () => {
    if (!port) return 'skip';
    const spent = { time: new Date().toISOString(), type: 'cost', model: 'gpt-small', costUsd: 0.6 };
    return callIn(gw({ baseUrl: oa, dailyCapUsd: 1 }, { 'logs/ops.jsonl': `${JSON.stringify(spent)}\n` }));
  }, { code: 0, match: /OK .*"costUsd":0\.0025/ });
  // Arithmetic: claude-small 4000 in × $1/M + 600 out × $5/M = 0.004 + 0.003 = $0.007.
  await check('gateway: switching the base URL (and shape) switches the provider, with no code change', async () => {
    if (!port) return 'skip';
    const d = gw({ baseUrl: oa });
    const a = await callIn(d);
    const ops = JSON.parse(readFileSync(path.join(d, 'harness/ops.json'), 'utf8'));
    ops.gateway = { ...ops.gateway, shape: 'anthropic', baseUrl: an, keyEnv: 'ANTHROPIC_API_KEY', model: 'claude-small' };
    writeFileSync(path.join(d, 'harness/ops.json'), JSON.stringify(ops));
    const before = hits.anthropic.length;
    const b = await callIn(d, {}, { ANTHROPIC_API_KEY: 'test-key-anthropic' });
    const providers = log(d).filter((e) => e.type === 'cost').map((e) => `${e.provider.split(':')[1] === String(p1) ? 'first' : 'second'}:${e.model}:${e.costUsd}`);
    return { code: b.code, out: `${a.out}${b.out}anthropic-hits=${hits.anthropic.length - before} max_tokens=${hits.anthropic.at(-1)?.max_tokens} logged=${providers.join(',')}` };
  }, { code: 0, match: [/OK .*"model":"claude-small".*"costUsd":0\.007/, /anthropic-hits=1/, /max_tokens=1024/, /logged=first:gpt-small:0\.0025,second:claude-small:0\.007/] });
  await check('gateway: MODEL_BASE_URL overrides the settings, for a swap without editing a file', async () => {
    if (!port) return 'skip';
    const r = await callIn(gw({ baseUrl: 'https://api.openai.com/v1' }), {}, { MODEL_BASE_URL: oa });
    return r;
  }, { code: 0, match: /OK .*"provider":"127\.0\.0\.1:\d+"/ });
  await check('gateway: a model with no price is logged with cost unknown (null)', async () => {
    if (!port) return 'skip';
    const d = gw({ baseUrl: oa }); const r = await callIn(d, { model: 'gpt-new' });
    const g = await script('gateway.mjs', d);
    return { code: r.code, out: `${r.out}${g.out}` };
  }, { code: 0, match: [/OK .*"model":"gpt-new".*"costUsd":null/, /no price for gpt-new: those calls' cost is unknown/] });
  await check('gateway: a provider error throws, is logged with personal data hidden, and costs nothing', async () => {
    if (!port) return 'skip';
    fail = true; const d = gw({ baseUrl: oa }); const r = await callIn(d); fail = false;
    return { code: r.code, out: `${r.out}${JSON.stringify(log(d))}` };
  }, { code: 2, match: [/ERR GATEWAY_HTTP gateway: 127\.0\.0\.1:\d+ answered 429: rate limited for \[email\]/, /"type":"gateway","event":"error".*"status":429/], not: /"type":"cost"|ann@example/ });
  await check('gateway: a provider that does not answer fails as a network error', async () => {
    if (!port) return 'skip';
    const gone = await (async () => { const t = createServer(); const p = await listen(t); await new Promise((ok) => t.close(ok)); return p; })();
    return callIn(gw({ baseUrl: `http://127.0.0.1:${gone}/v1` }));
  }, { code: 2, match: /ERR GATEWAY_NETWORK gateway: 127\.0\.0\.1:\d+ did not answer \(ECONNREFUSED\)/ });
  await check('gateway: a call made inside a traced run is tied to that run, and traces.mjs counts it', async () => {
    if (!port) return 'skip';
    const d = gw({ baseUrl: oa }, { 'traced.mjs': `import { startRun } from './src/ops/trace.mjs';
import { call } from './src/model/gateway.mjs';
const run = startRun('ticket-sort');
await run.step('classify', () => call({ task: 'triage', run, messages: [{ role: 'user', content: 'Sort this' }] }));
run.end('done');
` });
    copyFileSync(path.join(ROOT, 'template/src/ops/trace.mjs'), path.join(d, 'src/ops/trace.mjs'));
    const a = await run(d, 'traced.mjs', [], { OPENAI_API_KEY: 'test-key-openai' });
    const t = await script('traces.mjs', d);
    return { code: t.code, out: `${a.out}${t.out}` };
  }, { code: 0, match: [/ticket-sort\s+done\s+[\d.]+s\s+\$0\.0025\s+1 call/, /cost-known: 1 of 1 model calls \(100%\)/] });
  openai.close(); anthropic.close();
}

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `gateway: ${bad} of ${ran} red${sk}` : `gateway: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
