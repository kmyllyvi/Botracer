#!/usr/bin/env node
// Proof for the Registry part (card `registry`): the shipped registry.mjs and registry.json. Each case
// builds a throw-away repo in a temp folder (real files, real shell commands as the live source,
// a real local HTTP server for the webhook; no mocks), runs the shipped copy from
// template/harness/bin/ there as an install would, and checks its exit code, output and run log.
//   node harness/test/parts/registry.mjs [filter]
// The webhook case says "skipped" when the sandbox has no local port; run the file outside it.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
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
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-registry-'));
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
  const p = spawn(process.execPath, [path.join('harness/bin', name), ...a], { cwd, env: { ...process.env, ALERT_WEBHOOK: '', OPS_LOG: '', ...env } });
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
const date = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const log = (d) => (existsSync(path.join(d, 'logs/ops.jsonl')) ? readFileSync(path.join(d, 'logs/ops.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

// Two real live sources: a folder of deployed job scripts (ls), and a crontab-style schedule (awk).
const jobs = (m) => ({ name: m, owner: 'Ana', purpose: `runs ${m}`, review: date(60) });
const CRON = '# m h dom mon dow command\n0 2 * * * /srv/jobs/backup-db.sh\n*/15 * * * * /srv/jobs/sync-orders.sh\n\n0 6 * * 1 /srv/jobs/weekly-report.sh\n';
const fixture = (sets, extra = {}) => repo({
  'harness/ops.json': { log: 'logs/ops.jsonl' },
  'harness/registry.json': { version: 1, sets },
  'deployed/backup-db.sh': 'echo backup\n', 'deployed/sync-orders.sh': 'echo sync\n',
  'schedule.cron': CRON,
  ...extra,
});
const deployed = (members) => ({ name: 'Deployed jobs', live: 'ls deployed', members });
const cron = (members) => ({ name: 'Scheduled jobs', live: "awk 'NF && !/^#/ { n = split($NF, p, \"/\"); print p[n] }' schedule.cron", members });

await check('registry: no registry.json is red', () => script('registry.mjs', repo({ 'harness/ops.json': { log: 'logs/ops.jsonl' } })), { code: 1, match: /no harness\/registry\.json/ });
await check('registry: the shipped empty registry is red, not a silent pass', () => {
  const d = repo({ 'harness/ops.json': { log: 'logs/ops.jsonl' } });
  mkdirSync(path.join(d, 'harness'), { recursive: true });
  copyFileSync(path.join(ROOT, 'template/harness/registry.json'), path.join(d, 'harness/registry.json'));
  return script('registry.mjs', d);
}, { code: 1, match: /lists no sets/ });
await check('registry: every live member listed, with owner and purpose, matches', async () => {
  const d = fixture([deployed([jobs('backup-db.sh'), jobs('sync-orders.sh')]), cron([jobs('backup-db.sh'), jobs('sync-orders.sh'), jobs('weekly-report.sh')])]);
  const r = await script('registry.mjs', d);
  return { code: r.code, out: `${r.out}${JSON.stringify(log(d).find((e) => e.type === 'registry'))}` };
}, { code: 0, match: [/all match: Deployed jobs 2 live, 2 listed; Scheduled jobs 3 live, 3 listed/, /"type":"registry","ok":true/] });
await check('registry: a live member nobody listed fails by name as new', () => {
  const d = fixture([deployed([jobs('backup-db.sh'), jobs('sync-orders.sh')])], { 'deployed/gpu-trainer.sh': 'echo $$\n' });
  return script('registry.mjs', d);
}, { code: 1, match: [/Deployed jobs: NEW "gpu-trainer\.sh" is live but not listed: add it with an owner and a purpose, or remove it/, /1 fault; dry run/] });
await check('registry: a listed member no longer live fails by name as stale', () => script('registry.mjs', fixture([cron([jobs('backup-db.sh'), jobs('sync-orders.sh'), jobs('weekly-report.sh'), jobs('old-export.sh')])])),
  { code: 1, match: /Scheduled jobs: STALE "old-export\.sh" is listed but no longer live/, not: /NEW/ });
await check('registry: a member removed from the live source turns stale on the next run', async () => {
  const d = fixture([deployed([jobs('backup-db.sh'), jobs('sync-orders.sh')])]);
  const a = await script('registry.mjs', d);
  unlinkSync(path.join(d, 'deployed/sync-orders.sh'));
  const b = await script('registry.mjs', d);
  return { code: a.code === 0 ? b.code : `first run exit ${a.code}`, out: a.out + b.out };
}, { code: 1, match: /STALE "sync-orders\.sh" is listed but no longer live/ });
await check('registry: a member past its review date fails by name as stale, naming its owner', () => script('registry.mjs', fixture([deployed([jobs('backup-db.sh'), { ...jobs('sync-orders.sh'), review: date(-2) }])])),
  { code: 1, match: new RegExp(`STALE "sync-orders\\.sh" was due for review on ${date(-2)}: Ana confirms it is still needed`) });
await check('registry: a member with no owner or purpose is red', () => script('registry.mjs', fixture([deployed([jobs('backup-db.sh'), { name: 'sync-orders.sh' }])])),
  { code: 1, match: [/"sync-orders\.sh" has no owner/, /"sync-orders\.sh" has no purpose/] });
await check('registry: a set with no live command is red', () => script('registry.mjs', fixture([{ name: 'API keys', members: [jobs('k1')] }])), { code: 1, match: /API keys: no "live" command, so nothing is compared/ });
await check('registry: a live command that fails is red, not an empty set', () => script('registry.mjs', fixture([{ name: 'Cloud', live: 'ls no-such-folder', members: [] }])), { code: 1, match: /Cloud: its live command failed \(exit \d+\)/, not: /all match/ });
await check('registry: --alert with no webhook logs each alert, undelivered, once a day', async () => {
  const d = fixture([deployed([jobs('backup-db.sh')])]);
  const a = await script('registry.mjs', d, ['--alert']); const b = await script('registry.mjs', d, ['--alert']);
  const al = log(d).filter((e) => e.type === 'alert');
  return { code: b.code, out: `${a.out}${b.out}alerts=${al.length} key=${al[0]?.key}` };
}, { code: 1, match: [/not delivered to a person \(no ALERT_WEBHOOK\)/, /1 alerted \(0 delivered\)/, /0 alerted \(0 delivered\), 1 already alerted today/, /alerts=1 key=registry:Deployed jobs:new:sync-orders\.sh/] });
{
  const hits = [];
  const srv = createServer((q, s) => { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => { hits.push(JSON.parse(b)); s.end('ok'); }); });
  const port = await listen(srv);
  await check('registry: --alert posts each new fault to the webhook, then not again today', async () => {
    if (!port) return 'skip';
    const d = fixture([deployed([jobs('backup-db.sh')])]);
    const env = { ALERT_WEBHOOK: `http://127.0.0.1:${port}/hook` };
    const a = await script('registry.mjs', d, ['--alert'], env); const b = await script('registry.mjs', d, ['--alert'], env);
    return { code: b.code, out: `${a.out}${b.out}hits=${hits.length} ${hits.map((h) => h.text).join(' | ')}` };
  }, { code: 1, match: [/1 alerted \(1 delivered\)/, /1 already alerted today/, /hits=1 Registry: Deployed jobs: NEW "sync-orders\.sh"/] });
  srv.close();
}

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `registry: ${bad} of ${ran} red${sk}` : `registry: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
