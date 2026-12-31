#!/usr/bin/env node
// Pulse checks (Watch module, card `pulse`; INSTALL.md G14). Checks on a clock: is the product up,
// are certificates and keys about to expire, are backups fresh, and does a backup really restore.
// Each fault alerts a person through the owner's route. Shipped to installs as it is; Node only.
//   node harness/bin/pulse.mjs              run every check; print faults (a dry run, alerts no one)
//   node harness/bin/pulse.mjs --alert      the same, and alert a person on each new fault
//   node harness/bin/pulse.mjs --restore    run the restore test now and log how it went
// Settings: harness/ops.json → pulse:
//   up:      [{ name, url, expect: 200, timeoutMs: 10000 }]          the product answers
//   certs:   [{ host, port: 443, warnDays: 21 }]                      TLS certificate expiry
//   keys:    [{ name, expires: "YYYY-MM-DD", warnDays: 30 }]          credentials that expire (dates only,
//            never the secret; the owner writes the date when they renew)
//   backups: [{ name, dir, maxAgeHours: 26 } | { name, command, maxAgeHours }]   newest file in dir, or a
//            command that prints the newest backup's time (ISO), for backups that aren't local
//   restore: { command, everyDays: 7, timeoutMinutes: 30 }   restores the newest backup somewhere
//            throw-away and checks it; exit 0 means it restored
// Every check and every restore is logged to the run log (OPS_LOG, else ops.json → log) as
// type "pulse"; an alert goes to ALERT_WEBHOOK ({ text }, as alert.ts sends it) and is logged as
// type "alert", once a day per fault. With no pulse settings it is red: an unchecked product
// isn't a healthy one.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import tls from 'node:tls';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`pulse: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const ops = readJson('harness/ops.json') || {};
const cfg = ops.pulse;
if (!cfg) die('no pulse settings: add "pulse" to harness/ops.json (INSTALL.md G14)');
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : path.resolve(ROOT, ops.log || 'logs/ops.jsonl');
const write = (e) => { mkdirSync(path.dirname(LOG), { recursive: true }); appendFileSync(LOG, `${JSON.stringify({ time: new Date().toISOString(), ...e })}\n`); };
const lines = () => (existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);
const now = Date.now(), DAY = 864e5;
const days = (ms) => Math.floor(ms / DAY);

// ── The restore test, run on its own (weekly, from a schedule) ──────────────
function restore() {
  const r = cfg.restore;
  if (!r?.command) die('no restore test: set pulse.restore.command in harness/ops.json');
  const t0 = Date.now();
  const p = spawnSync(r.command, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: (Number(r.timeoutMinutes) || 30) * 60e3 });
  const ok = p.status === 0;
  const tail = `${p.stdout || ''}${p.stderr || ''}`.trim().split('\n').slice(-3).join(' / ');
  write({ type: 'pulse', check: 'restore', ok, ms: Date.now() - t0, note: tail.slice(0, 300) });
  if (!ok) die(`the restore test failed (${p.error ? p.error.code : `exit ${p.status}`}): ${tail}`);
  say(`the restore test passed in ${Math.round((Date.now() - t0) / 1000)}s`);
  process.exit(0);
}
if (args.includes('--restore')) restore();

// ── The checks ────────────────────────────────────────────────────────────────
const faults = [], fine = [];
const fault = (key, text) => faults.push({ key, text });

async function up(u) {
  const name = u.name || u.url, want = u.expect ?? 200;
  try {
    const res = await fetch(u.url, { redirect: 'manual', signal: AbortSignal.timeout(Number(u.timeoutMs) || 10000) });
    if (res.status !== want) return fault(`up:${name}`, `${name} is down: ${u.url} answered ${res.status}, not ${want}`);
    fine.push(`${name} up`);
  } catch (e) { fault(`up:${name}`, `${name} is down: ${u.url} did not answer (${e.cause?.code || e.cause?.errors?.[0]?.code || e.cause?.message || e.name})`); }
}
function certEnd(host, port) {
  return new Promise((resolve) => {
    // Only the expiry is read; whether the chain is trusted is the browser's business, not this check's.
    const s = tls.connect({ host, port, servername: /^[\d.]+$/.test(host) ? undefined : host, rejectUnauthorized: false, timeout: 10000 }, () => {
      const c = s.getPeerCertificate(); s.end(); resolve(c?.valid_to ? Date.parse(c.valid_to) : null);
    });
    s.on('error', (e) => resolve(e)); s.on('timeout', () => { s.destroy(); resolve(new Error('timeout')); });
  });
}
async function cert(c) {
  const host = c.host, port = Number(c.port) || 443, warn = Number(c.warnDays) || 21, name = `${host}:${port}`;
  const end = await certEnd(host, port);
  if (!(typeof end === 'number')) return fault(`cert:${name}`, `the certificate on ${name} could not be read (${end?.code || end?.message || 'none'})`);
  const left = days(end - now);
  if (left < 0) fault(`cert:${name}`, `the certificate on ${name} expired ${-left} days ago`);
  else if (left < warn) fault(`cert:${name}`, `the certificate on ${name} expires in ${left} days (${new Date(end).toISOString().slice(0, 10)})`);
  else fine.push(`${name} certificate ${left} days`);
}
function key(k) {
  // Whole calendar days, from today's date: an expiry date has no time of day.
  const end = Date.parse(k.expires), warn = Number(k.warnDays) || 30, today = Date.parse(new Date(now).toISOString().slice(0, 10));
  if (!Number.isFinite(end)) return fault(`key:${k.name}`, `${k.name}: no expiry date to check ("${k.expires || ''}"); write the date it expires`);
  const left = Math.round((end - today) / DAY);
  if (left < 0) fault(`key:${k.name}`, `${k.name} expired ${-left} days ago (${k.expires})`);
  else if (left < warn) fault(`key:${k.name}`, `${k.name} expires in ${left} days (${k.expires}): renew it and write the new date`);
  else fine.push(`${k.name} ${left} days`);
}
function newest(dir) {
  let best = 0;
  const walk = (d, depth) => { for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (depth < 3) walk(p, depth + 1); } else best = Math.max(best, statSync(p).mtimeMs);
  } };
  walk(dir, 0);
  return best || null;
}
function backup(b) {
  const name = b.name || b.dir || 'backup', maxH = Number(b.maxAgeHours) || 26;
  let last = null, why = '';
  if (b.dir) {
    const d = path.resolve(ROOT, b.dir);
    if (!existsSync(d)) why = `${b.dir} does not exist`; else last = newest(d);
  } else if (b.command) {
    const p = spawnSync(b.command, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: 60000 });
    const t = Date.parse((p.stdout || '').trim().split('\n').pop());
    if (p.status !== 0) why = `its command failed (exit ${p.status})`; else if (Number.isFinite(t)) last = t; else why = 'its command printed no time';
  } else why = 'no dir or command to look in';
  if (!last) return fault(`backup:${name}`, `backup ${name}: none found (${why || 'empty'})`);
  const age = (now - last) / 36e5;
  if (age > maxH) fault(`backup:${name}`, `backup ${name} is stale: the newest is ${Math.round(age)}h old, more than ${maxH}h`);
  else fine.push(`backup ${name} ${Math.round(age)}h old`);
}
function restoreSeen() {
  const r = cfg.restore; if (!r) return;
  const every = Number(r.everyDays) || 7;
  const runs = lines().filter((e) => e.type === 'pulse' && e.check === 'restore').sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
  const lastOk = runs.find((e) => e.ok);
  if (runs[0] && !runs[0].ok) fault('restore:failed', `the last restore test failed (${runs[0].time.slice(0, 10)}): ${runs[0].note || 'no output'}`);
  else if (!lastOk) fault('restore:never', `no restore test has passed yet: a backup nobody restored is a guess (pulse.mjs --restore)`);
  else if (now - Date.parse(lastOk.time) > (every + 1) * DAY) fault('restore:stale', `the last passing restore test was ${days(now - Date.parse(lastOk.time))} days ago; it should run every ${every} days`);
  else fine.push(`restore passed ${lastOk.time.slice(0, 10)}`);
}

const n = (cfg.up || []).length + (cfg.certs || []).length + (cfg.keys || []).length + (cfg.backups || []).length + (cfg.restore ? 1 : 0);
if (!n) die('pulse in harness/ops.json lists nothing to check');
await Promise.all([...(cfg.up || []).map(up), ...(cfg.certs || []).map(cert)]);
(cfg.keys || []).forEach(key); (cfg.backups || []).forEach(backup); restoreSeen();
write({ type: 'pulse', check: 'all', ok: !faults.length, faults: faults.map((f) => f.key) });

if (!faults.length) { say(`all well: ${fine.join('; ')}`); process.exit(0); }
for (const f of faults) say(`ALERT ${f.text}`);
if (!args.includes('--alert')) die(`${faults.length} fault${faults.length === 1 ? '' : 's'}; dry run, no one alerted (--alert sends them)`);

// Alert: once a day per fault, through the owner's route; always logged so the weekly report counts it.
const seen = lines();
const fresh = faults.filter((f) => !seen.some((e) => e.type === 'alert' && e.key === `pulse:${f.key}` && now - Date.parse(e.time) < DAY));
let sent = 0;
for (const f of fresh) {
  let delivered = false;
  if (process.env.ALERT_WEBHOOK) {
    try { delivered = (await fetch(process.env.ALERT_WEBHOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: `Pulse: ${f.text}` }) })).ok; } catch { delivered = false; }
  } else console.error(`pulse: not delivered to a person (no ALERT_WEBHOOK): ${f.text}`);
  write({ type: 'alert', level: 'error', step: 'pulse', message: f.text, key: `pulse:${f.key}`, delivered });
  if (delivered) sent++;
}
die(`${faults.length} fault${faults.length === 1 ? '' : 's'}; ${fresh.length} alerted (${sent} delivered), ${faults.length - fresh.length} already alerted today`);
