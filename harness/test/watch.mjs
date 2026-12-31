#!/usr/bin/env node
// Proof for the Watch module's shipped scripts (INSTALL.md G14). Each case builds a throw-away repo
// in a temp folder (real files, real child processes, real local HTTP and TLS servers; no mocks),
// runs the shipped copy from template/harness/bin/ there as an install would, and checks its exit
// code and output. Run by check.mjs.
//   node harness/test/watch.mjs [filter]
// The cases that need a local port (up, certificate, webhook) say "skipped" when the sandbox has
// none; run the file outside it to prove them.
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as tlsServer } from 'node:https';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0, skipped = 0;

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-watch-'));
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
const pulse = (p, extra = {}) => repo({ 'harness/ops.json': { log: 'logs/ops.jsonl', pulse: p }, ...extra });
// A backup folder whose newest file is `hours` old.
function backups(d, hours) {
  const f = path.join(d, 'backups/db-1.sql.gz'); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, 'x');
  const t = (Date.now() - hours * 36e5) / 1000; utimesSync(f, t, t);
}

// ── pulse: no settings, keys, backups, restore (no port needed) ─────────────
await check('pulse: no pulse settings is red, not a silent pass', () => script('pulse.mjs', repo({ 'harness/ops.json': { log: 'logs/ops.jsonl' } })), { code: 1, match: /no pulse settings/ });
await check('pulse: an empty pulse is red', () => script('pulse.mjs', pulse({})), { code: 1, match: /lists nothing to check/ });
await check('pulse: a key far from expiry is fine', () => script('pulse.mjs', pulse({ keys: [{ name: 'Payment API key', expires: date(90) }] })), { code: 0, match: /all well: Payment API key 90 days/ });
await check('pulse: a key expiring soon alerts, with the date', () => script('pulse.mjs', pulse({ keys: [{ name: 'Payment API key', expires: date(10) }] })), { code: 1, match: [new RegExp(`Payment API key expires in \\d+ days \\(${date(10)}\\): renew it`), /dry run, no one alerted/] });
await check('pulse: an expired key alerts', () => script('pulse.mjs', pulse({ keys: [{ name: 'Mail token', expires: date(-3) }] })), { code: 1, match: /Mail token expired 3 days ago/ });
await check('pulse: a key with no date asks for one', () => script('pulse.mjs', pulse({ keys: [{ name: 'Old key' }] })), { code: 1, match: /Old key: no expiry date to check/ });
await check('pulse: a fresh backup is fine', () => { const d = pulse({ backups: [{ name: 'db', dir: 'backups', maxAgeHours: 26 }] }); backups(d, 3); return script('pulse.mjs', d); }, { code: 0, match: /backup db 3h old/ });
await check('pulse: a stale backup alerts', () => { const d = pulse({ backups: [{ name: 'db', dir: 'backups', maxAgeHours: 26 }] }); backups(d, 50); return script('pulse.mjs', d); }, { code: 1, match: /backup db is stale: the newest is 50h old, more than 26h/ });
await check('pulse: a missing backup folder alerts', () => script('pulse.mjs', pulse({ backups: [{ name: 'db', dir: 'backups' }] })), { code: 1, match: /backup db: none found \(backups does not exist\)/ });
await check('pulse: a remote backup read by a command', () => script('pulse.mjs', pulse({ backups: [{ name: 's3', command: `node -e "console.log('${new Date(Date.now() - 2 * 36e5).toISOString()}')"`, maxAgeHours: 26 }] })), { code: 0, match: /backup s3 2h old/ });
await check('pulse: a backup command that fails alerts', () => script('pulse.mjs', pulse({ backups: [{ name: 's3', command: 'node -e "process.exit(3)"' }] })), { code: 1, match: /backup s3: none found \(its command failed \(exit 3\)\)/ });
const restoreOk = 'node -e "console.log(\'restored 1204 rows into scratch\')"', restoreBad = 'node -e "console.error(\'dump is truncated\'); process.exit(2)"';
await check('pulse: a backup nobody has restored yet alerts', () => script('pulse.mjs', pulse({ restore: { command: restoreOk } })), { code: 1, match: /no restore test has passed yet/ });
await check('pulse: --restore runs it and logs it; then the check is fine', async () => {
  const d = pulse({ restore: { command: restoreOk, everyDays: 7 } });
  const a = await script('pulse.mjs', d, ['--restore']); const b = await script('pulse.mjs', d);
  return { code: b.code, out: `${a.out}${b.out}${JSON.stringify(log(d).find((e) => e.check === 'restore'))}` };
}, { code: 0, match: [/the restore test passed/, /all well: restore passed/, /"ok":true,.*"note":"restored 1204 rows into scratch"/] });
await check('pulse: a failed restore is red at once and stays an alert', async () => {
  const d = pulse({ restore: { command: restoreBad } });
  const a = await script('pulse.mjs', d, ['--restore']); const b = await script('pulse.mjs', d);
  return { code: a.code === 1 ? b.code : `restore exit ${a.code}`, out: a.out + b.out };
}, { code: 1, match: [/the restore test failed \(exit 2\): dump is truncated/, /the last restore test failed .*dump is truncated/] });
await check('pulse: a restore test older than its interval alerts', () => {
  const old = JSON.stringify({ time: new Date(Date.now() - 12 * 864e5).toISOString(), type: 'pulse', check: 'restore', ok: true });
  return script('pulse.mjs', pulse({ restore: { command: restoreOk, everyDays: 7 } }, { 'logs/ops.jsonl': `${old}\n` }));
}, { code: 1, match: /last passing restore test was 12 days ago; it should run every 7 days/ });
await check('pulse: --alert with no webhook logs each alert, undelivered, once a day', async () => {
  const d = pulse({ keys: [{ name: 'Mail token', expires: date(-1) }] });
  const a = await script('pulse.mjs', d, ['--alert']); const b = await script('pulse.mjs', d, ['--alert']);
  const al = log(d).filter((e) => e.type === 'alert');
  return { code: b.code, out: `${a.out}${b.out}alerts=${al.length} delivered=${al[0]?.delivered} key=${al[0]?.key}` };
}, { code: 1, match: [/not delivered to a person \(no ALERT_WEBHOOK\)/, /1 alerted \(0 delivered\)/, /0 alerted \(0 delivered\), 1 already alerted today/, /alerts=1 delivered=false key=pulse:key:Mail token/] });

// ── pulse: up, certificate, webhook (a local port) ───────────────────────────
{
  let status = 200; const hits = [];
  const srv = createServer((q, s) => {
    if (q.url === '/hook') { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => { hits.push(JSON.parse(b)); s.end('ok'); }); return; }
    s.writeHead(status); s.end('shop');
  });
  const port = await listen(srv);
  const base = port && `http://127.0.0.1:${port}`;
  // A port nothing listens on: opened, then closed again.
  const gone = port && await (async () => { const t = createServer(); const p = await listen(t); await new Promise((ok) => t.close(ok)); return p; })();
  await check('pulse: the product answering 200 is up', () => (port ? script('pulse.mjs', pulse({ up: [{ name: 'shop', url: `${base}/health` }] })) : 'skip'), { code: 0, match: /all well: shop up/ });
  await check('pulse: the product answering 503 is down', () => { status = 503; return port ? script('pulse.mjs', pulse({ up: [{ name: 'shop', url: `${base}/health` }] })) : 'skip'; }, { code: 1, match: /shop is down: .* answered 503, not 200/ });
  await check('pulse: nothing listening is down', () => (port ? script('pulse.mjs', pulse({ up: [{ name: 'api', url: `http://127.0.0.1:${gone}/health`, timeoutMs: 3000 }] })) : 'skip'), { code: 1, match: /api is down: .* did not answer \(ECONNREFUSED\)/ });
  await check('pulse: --alert posts each new fault to the webhook, then not again today', async () => {
    if (!port) return 'skip';
    const d = pulse({ up: [{ name: 'shop', url: `${base}/health` }], keys: [{ name: 'Mail token', expires: date(5) }] });
    const a = await script('pulse.mjs', d, ['--alert'], { ALERT_WEBHOOK: `${base}/hook` }); const b = await script('pulse.mjs', d, ['--alert'], { ALERT_WEBHOOK: `${base}/hook` });
    return { code: b.code, out: `${a.out}${b.out}hits=${hits.length} ${hits.map((h) => h.text).join(' | ')} delivered=${log(d).filter((e) => e.type === 'alert' && e.delivered).length}` };
  }, { code: 1, match: [/2 alerted \(2 delivered\)/, /0 alerted .* 2 already alerted today/, /hits=2 Pulse: shop is down.* \| Pulse: Mail token expires in/, /delivered=2/] });
  srv.close();

  // A real TLS server with certificates made by openssl: one with 10 days left, one with 200.
  const cert = (daysLeft) => {
    const d = repo(); const k = path.join(d, 'k.pem'), c = path.join(d, 'c.pem');
    try { execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', k, '-out', c, '-days', String(daysLeft), '-subj', '/CN=localhost'], { stdio: 'ignore' }); } catch { return null; }
    return { key: readFileSync(k), cert: readFileSync(c) };
  };
  for (const [left, expect] of [[10, { code: 1, match: /the certificate on 127\.0\.0\.1:\d+ expires in (9|10) days/ }], [200, { code: 0, match: /127\.0\.0\.1:\d+ certificate (199|200) days/ }]]) {
    const pem = cert(left);
    const s = pem && tlsServer(pem, (q, r) => r.end('ok'));
    const tp = s && await listen(s);
    await check(`pulse: a certificate with ${left} days left ${left < 21 ? 'alerts' : 'is fine'}`, () => (tp ? script('pulse.mjs', pulse({ certs: [{ host: '127.0.0.1', port: tp, warnDays: 21 }] })) : 'skip'), expect);
    s?.close();
  }
  await check('pulse: a certificate that cannot be read alerts', () => (port ? script('pulse.mjs', pulse({ certs: [{ host: '127.0.0.1', port: gone }] })) : 'skip'), { code: 1, match: /the certificate on 127\.0\.0\.1:\d+ could not be read \(ECONNREFUSED\)/ });
}

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `watch: ${bad} of ${ran} red${sk}` : `watch: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
