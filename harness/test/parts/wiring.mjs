#!/usr/bin/env node
// Proof for the Connections part (card `wiring`): the shipped doctor.mjs and connections.json. Each
// case builds a throw-away repo in a temp folder (real files, real child processes, a real local HTTP
// server as one service's health endpoint; no mocks), runs the shipped copy from template/harness/bin/
// there as an install would, and checks its exit code, output and run log.
//   node harness/test/parts/wiring.mjs [filter]
// The cases that need a local port (health URL, webhook) say "skipped" when the sandbox has none;
// run the file outside it to prove them.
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
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-wiring-'));
  made.push(d);
  for (const [f, v] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`);
  }
  return d;
}
// Runs the shipped copy from inside the repo. Async, so a server in this process can answer it.
const script = (name, cwd, a = [], env = {}) => new Promise((resolve) => {
  mkdirSync(path.join(cwd, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, name), path.join(cwd, 'harness/bin', name));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(cwd, 'harness/bin/backlog.mjs'));   // the door (H13)
  const p = spawn(process.execPath, [path.join('harness/bin', name), ...a], { cwd, env: { ...process.env, ALERT_WEBHOOK: '', OPS_LOG: '', PAY_KEY: '', MAIL_KEY: '', ...env } });
  let out = ''; p.stdout.on('data', (b) => { out += b; }); p.stderr.on('data', (b) => { out += b; });
  const t = setTimeout(() => p.kill(), 60000);
  p.on('close', (code) => { clearTimeout(t); resolve({ code, out }); });
});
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
const conns = (list) => repo({ 'harness/ops.json': { log: 'logs/ops.jsonl' }, 'harness/connections.json': { version: 1, connections: list } });
const ok = 'node -e "process.exit(0)"';
const SECRET = 'sk-live-9f8e7d6c5b4a';
const pay = (extra = {}) => ({ name: 'Payments', kind: 'payments API', owner: 'Ana', secrets: ['PAY_KEY'], health: { command: ok }, setup: ['Create a restricted key in the payments dashboard', 'Set PAY_KEY in the deploy environment'], ...extra });

// ── doctor: the manifest, secrets, health by command, canaries, the KPI (no port needed) ──
await check('doctor: no connections.json is red', () => script('doctor.mjs', repo({ 'harness/ops.json': { log: 'logs/ops.jsonl' } })), { code: 1, match: /no harness\/connections\.json/ });
await check('doctor: the shipped empty manifest is red, not a silent pass', () => {
  const d = repo({ 'harness/ops.json': { log: 'logs/ops.jsonl' } });
  mkdirSync(path.join(d, 'harness'), { recursive: true });
  copyFileSync(path.join(ROOT, 'template/harness/connections.json'), path.join(d, 'harness/connections.json'));
  return script('doctor.mjs', d);
}, { code: 1, match: /lists no connections/ });
await check('doctor: every secret set and the health command passing is healthy, KPI 1/1', async () => {
  const d = conns([pay()]);
  const r = await script('doctor.mjs', d, [], { PAY_KEY: SECRET });
  const k = log(d).find((e) => e.type === 'kpi');
  return { code: r.code, out: `${r.out}kpi=${k?.kpi} ${k?.healthy}/${k?.total} value=${k?.value}` };
}, { code: 0, match: [/secrets: PAY_KEY set/, /health: answering/, /kpi connections-healthy 1\/1/, /all 1 connection healthy/, /kpi=connections-healthy 1\/1 value=1/], not: new RegExp(SECRET) });
await check('doctor: a missing env var is named, with the steps to connect it, and no value is shown', () => script('doctor.mjs', conns([pay({ secrets: ['PAY_KEY', 'MAIL_KEY'] })]), [], { PAY_KEY: SECRET }),
  { code: 1, match: [/secrets: PAY_KEY set, MAIL_KEY MISSING/, /Payments: MAIL_KEY is not set in the environment/, /to connect it: 1\. Create a restricted key .* 2\. Set PAY_KEY/, /dry run, no one alerted/], not: new RegExp(SECRET) });
await check('doctor: a failing health command is unhealthy, with its output', () => script('doctor.mjs', conns([pay({ health: { command: 'node -e "console.error(\'db refused\'); process.exit(4)"' } })]), [], { PAY_KEY: SECRET }),
  { code: 1, match: /Payments: health check failing: its health command failed \(exit 4\): db refused/ });
await check('doctor: a connection with no health check is red', () => script('doctor.mjs', conns([pay({ health: undefined })]), [], { PAY_KEY: SECRET }), { code: 1, match: /Payments: no health check: add health\.url or health\.command/ });
await check('doctor: a connection with no owner is red', () => script('doctor.mjs', conns([pay({ owner: undefined })]), [], { PAY_KEY: SECRET }), { code: 1, match: [/Payments \(payments API, no owner\)/, /no owner named/] });
await check('doctor: the KPI counts healthy over total (1 of 2) and logs it', async () => {
  const d = conns([pay(), { name: 'Mail', kind: 'mail API', owner: 'Ben', secrets: ['MAIL_KEY'], health: { command: ok } }]);
  const r = await script('doctor.mjs', d, [], { PAY_KEY: SECRET });
  const k = log(d).find((e) => e.type === 'kpi'), per = log(d).filter((e) => e.type === 'doctor');
  return { code: r.code, out: `${r.out}kpi ${k?.healthy}/${k?.total} value=${k?.value} per=${per.map((e) => `${e.connection}:${e.ok}`).join(',')}` };
}, { code: 1, match: [/kpi connections-healthy 1\/2/, /1 of 2 connections unhealthy/, /kpi 1\/2 value=0\.5 per=Payments:true,Mail:false/] });
await check('doctor: a canary that has never run is a fault', () => script('doctor.mjs', conns([pay({ canary: ok })]), [], { PAY_KEY: SECRET }), { code: 1, match: [/canary: never run/, /no canary has run yet \(doctor\.mjs --canary\)/] });
await check('doctor: --canary runs a passing canary and logs it; then the doctor shows it passed', async () => {
  const d = conns([pay({ canary: 'node -e "console.log(\'charged 1 cent, refunded\')"' })]);
  const a = await script('doctor.mjs', d, ['--canary'], { PAY_KEY: SECRET }); const b = await script('doctor.mjs', d, [], { PAY_KEY: SECRET });
  return { code: b.code, out: `${a.out}${b.out}${JSON.stringify(log(d).find((e) => e.type === 'canary'))}` };
}, { code: 0, match: [/Payments: canary passed in \d+ms/, /canary: passed \d{4}-/, /"connection":"Payments","ok":true,.*"note":"charged 1 cent, refunded"/] });
await check('doctor: a failing canary is red, logged with the secret blanked, and stays a fault', async () => {
  const d = conns([pay({ canary: 'node -e "console.error(\'401 for key \' + process.env.PAY_KEY); process.exit(2)"' })]);
  const a = await script('doctor.mjs', d, ['--canary'], { PAY_KEY: SECRET }); const b = await script('doctor.mjs', d, [], { PAY_KEY: SECRET });
  const raw = readFileSync(path.join(d, 'logs/ops.jsonl'), 'utf8');
  return { code: a.code === 1 ? b.code : `canary exit ${a.code}`, out: `${a.out}${b.out}${raw}` };
}, { code: 1, match: [/Payments: canary FAILED \(exit 2\): 401 for key \*\*\*/, /1 of 1 canary failed/, /the last canary failed \(\d{4}-\d\d-\d\d\): 401 for key \*\*\*/], not: new RegExp(SECRET) });
await check('doctor: --canary with no canary set is red', () => script('doctor.mjs', conns([pay()]), ['--canary'], { PAY_KEY: SECRET }), { code: 1, match: /no connection has a canary/ });
await check('doctor: --alert with no webhook logs each alert, undelivered, once a day', async () => {
  const d = conns([pay()]);
  const a = await script('doctor.mjs', d, ['--alert']); const b = await script('doctor.mjs', d, ['--alert']);
  const al = log(d).filter((e) => e.type === 'alert');
  return { code: b.code, out: `${a.out}${b.out}alerts=${al.length} delivered=${al[0]?.delivered} key=${al[0]?.key}` };
}, { code: 1, match: [/not delivered to a person \(no ALERT_WEBHOOK\)/, /1 alerted \(0 delivered\)/, /0 alerted \(0 delivered\), 1 already alerted today/, /alerts=1 delivered=false key=doctor:Payments:secret:PAY_KEY/] });

// ── doctor: a real local HTTP server as one service's health endpoint (a local port) ──
{
  let status = 200; const hits = [], auth = [];
  const srv = createServer((q, s) => {
    if (q.url === '/hook') { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => { hits.push(JSON.parse(b)); s.end('ok'); }); return; }
    auth.push(q.headers.authorization || '');
    s.writeHead(q.headers.authorization === `Bearer ${SECRET}` ? status : 401); s.end('{}');
  });
  const port = await listen(srv);
  const base = port && `http://127.0.0.1:${port}`;
  const web = () => conns([pay({ health: { url: `${base}/v1/health`, headers: { Authorization: 'Bearer ${PAY_KEY}' } } })]);
  await check('doctor: the service answering 200, with the key sent from the environment, is healthy', async () => {
    if (!port) return 'skip';
    const r = await script('doctor.mjs', web(), [], { PAY_KEY: SECRET });
    return { code: r.code, out: `${r.out}sent=${auth.at(-1) === `Bearer ${SECRET}`}` };
  }, { code: 0, match: [/health: answering: http:\/\/127\.0\.0\.1:\d+\/v1\/health answered 200/, /kpi connections-healthy 1\/1/, /sent=true/], not: new RegExp(SECRET) });
  await check('doctor: the same service answering 500 is unhealthy', () => { status = 500; return port ? script('doctor.mjs', web(), [], { PAY_KEY: SECRET }) : 'skip'; },
    { code: 1, match: [/Payments: health check failing: .*answered 500, not 200/, /kpi connections-healthy 0\/1/] });
  await check('doctor: --alert posts each new fault to the webhook, then not again today', async () => {
    if (!port) return 'skip';
    const d = web();
    const env = { PAY_KEY: SECRET, ALERT_WEBHOOK: `${base}/hook` };
    const a = await script('doctor.mjs', d, ['--alert'], env); const b = await script('doctor.mjs', d, ['--alert'], env);
    return { code: b.code, out: `${a.out}${b.out}hits=${hits.length} ${hits.map((h) => h.text).join(' | ')}` };
  }, { code: 1, match: [/1 alerted \(1 delivered\)/, /0 alerted .* 1 already alerted today/, /hits=1 Connections: Payments: health check failing: .*answered 500/], not: new RegExp(SECRET) });
  srv.close();
}

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `wiring: ${bad} of ${ran} red${sk}` : `wiring: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
