#!/usr/bin/env node
// Connections doctor (Core, card `wiring`). Every outside service the project talks to is listed in
// harness/connections.json; this checks each one: are its secrets set (by name; a value is never
// read out, printed or written), does its health check answer, and did its last canary pass.
// People enter the secrets; the installer and this script never see one. Node only, shipped as it is.
//   node harness/bin/doctor.mjs            check every connection; print faults (a dry run, alerts no one)
//   node harness/bin/doctor.mjs --alert    the same, and alert a person on each new fault
//   node harness/bin/doctor.mjs --canary   run each connection's canary (a small real call) and log it
// harness/connections.json → connections: [{
//   name, kind ("payments API", "database", ...), owner (who fixes it),
//   secrets: ["ENV_VAR_NAME", ...]          the env vars it needs, by name only
//   health: { url, expect: 200, timeoutMs: 10000, headers: { "Authorization": "Bearer ${ENV_VAR_NAME}" } }
//         | { command, timeoutMs }           exit 0 is healthy; ${NAME} in a header is filled from the
//                                            environment, and only for a name listed in secrets
//   canary: "a command that makes one small real call and exits 0 when it worked",
//   setup: ["step a person follows to connect it", ...]   shown when a secret is missing }]
// Every run logs each connection to the run log (OPS_LOG, else harness/ops.json → log, else
// logs/ops.jsonl) as type "doctor", each canary as type "canary", and the KPI as
// { type: "kpi", kpi: "connections-healthy", healthy, total, value }. The last stdout line before the
// verdict is "doctor: kpi connections-healthy <healthy>/<total>". Alerts go to ALERT_WEBHOOK
// ({ text }, as alert.ts sends it), logged as type "alert", once a day per fault. An empty or missing
// manifest is red: a connection nobody listed is one nobody checks.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`doctor: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const ops = readJson('harness/ops.json') || {};
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : path.resolve(ROOT, ops.log || 'logs/ops.jsonl');
const write = (e) => { mkdirSync(path.dirname(LOG), { recursive: true }); appendFileSync(LOG, `${JSON.stringify({ time: new Date().toISOString(), ...e })}\n`); };
const lines = () => (existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);
const now = Date.now(), DAY = 864e5;

if (!existsSync(path.join(ROOT, 'harness/connections.json'))) die('no harness/connections.json: list each outside service the project talks to (or untick Connections)');
const man = readJson('harness/connections.json');
if (!man) die('harness/connections.json is not valid JSON');
const conns = Array.isArray(man.connections) ? man.connections : [];
if (!conns.length) die('harness/connections.json lists no connections: add each outside service the project talks to (its name, secrets by name, a health check, an owner)');

// A secret's value is used only to fill a header and to blank it out of any output we keep.
const set = (n) => typeof process.env[n] === 'string' && process.env[n] !== '';
const blank = (c, s) => (c.secrets || []).reduce((t, n) => (set(n) && process.env[n].length >= 4 ? t.split(process.env[n]).join('***') : t), String(s));
const tail = (c, p) => blank(c, `${p.stdout || ''}${p.stderr || ''}`.trim().split('\n').slice(-3).join(' / ')).slice(0, 300);
const run = (c, command, ms) => spawnSync(command, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: ms, env: process.env });

// ── Canaries, run on their own (from a schedule) ─────────────────────────────
if (args.includes('--canary')) {
  const withCanary = conns.filter((c) => c.canary);
  if (!withCanary.length) die('no connection has a canary: add "canary" (a command making one small real call) to each in harness/connections.json');
  let failed = 0;
  for (const c of withCanary) {
    const t0 = Date.now();
    const p = run(c, c.canary, Number(c.canaryTimeoutMs) || 120000);
    const ok = p.status === 0, note = tail(c, p);
    write({ type: 'canary', connection: c.name, ok, ms: Date.now() - t0, note });
    if (ok) say(`${c.name}: canary passed in ${Date.now() - t0}ms`);
    else { failed++; say(`${c.name}: canary FAILED (${p.error ? p.error.code : `exit ${p.status}`}): ${note}`); }
  }
  if (failed) die(`${failed} of ${withCanary.length} canar${withCanary.length === 1 ? 'y' : 'ies'} failed`);
  say(`all ${withCanary.length} canar${withCanary.length === 1 ? 'y' : 'ies'} passed`);
  process.exit(0);
}

// ── The checks ────────────────────────────────────────────────────────────────
const faults = [];
const seen = lines();
async function health(c) {
  const h = c.health || {};
  if (h.url) {
    const want = h.expect ?? 200, headers = {};
    for (const [k, v] of Object.entries(h.headers || {})) {
      headers[k] = String(v).replace(/\$\{(\w+)\}/g, (m, n) => ((c.secrets || []).includes(n) && set(n) ? process.env[n] : ''));
    }
    try {
      const res = await fetch(h.url, { headers, redirect: 'manual', signal: AbortSignal.timeout(Number(h.timeoutMs) || 10000) });
      return res.status === want ? { ok: true, text: `${h.url} answered ${res.status}` } : { ok: false, text: `${h.url} answered ${res.status}, not ${want}` };
    } catch (e) { return { ok: false, text: `${h.url} did not answer (${e.cause?.code || e.cause?.errors?.[0]?.code || e.cause?.message || e.name})` }; }
  }
  if (h.command) {
    const p = run(c, h.command, Number(h.timeoutMs) || 30000);
    return p.status === 0 ? { ok: true, text: 'its health command passed' } : { ok: false, text: `its health command failed (${p.error ? p.error.code : `exit ${p.status}`}): ${tail(c, p)}` };
  }
  return null;
}
async function check(c, i) {
  const name = c.name || `connection ${i + 1}`, mine = [];
  const fault = (what, text) => mine.push({ key: `${name}:${what}`, text: `${name}: ${text}` });
  const out = [`${name} (${[c.kind, c.owner ? `owner ${c.owner}` : 'no owner'].filter(Boolean).join(', ')})`];
  if (!c.owner) fault('owner', 'no owner named: write who fixes it when it breaks');
  const secrets = c.secrets || [];
  const missing = secrets.filter((n) => !set(n));
  out.push(`  secrets: ${secrets.length ? secrets.map((n) => `${n} ${set(n) ? 'set' : 'MISSING'}`).join(', ') : 'none needed'}`);
  for (const n of missing) fault(`secret:${n}`, `${n} is not set in the environment`);
  if (missing.length && (c.setup || []).length) out.push(`  to connect it: ${c.setup.map((s, j) => `${j + 1}. ${s}`).join(' ')}`);
  const h = await health(c);
  if (!h) { out.push('  health: none'); fault('health', 'no health check: add health.url or health.command'); }
  else { out.push(`  health: ${h.ok ? 'answering' : 'FAILING'}: ${h.text}`); if (!h.ok) fault('health', `health check failing: ${h.text}`); }
  if (c.canary) {
    const last = seen.filter((e) => e.type === 'canary' && e.connection === name).sort((a, b) => Date.parse(b.time) - Date.parse(a.time))[0];
    if (!last) { out.push('  canary: never run'); fault('canary', 'no canary has run yet (doctor.mjs --canary)'); }
    else if (!last.ok) { out.push(`  canary: FAILED ${last.time.slice(0, 10)}`); fault('canary', `the last canary failed (${last.time.slice(0, 10)}): ${last.note || 'no output'}`); }
    else out.push(`  canary: passed ${last.time.slice(0, 10)}`);
  } else out.push('  canary: none set');
  return { name, out, faults: mine };
}
const results = await Promise.all(conns.map(check));
for (const r of results) { r.out.forEach((l) => say(l)); faults.push(...r.faults); write({ type: 'doctor', connection: r.name, ok: !r.faults.length, faults: r.faults.map((f) => f.key) }); }
const healthy = results.filter((r) => !r.faults.length).length, total = results.length;
write({ type: 'kpi', kpi: 'connections-healthy', healthy, total, value: Math.round((healthy / total) * 100) / 100 });
say(`kpi connections-healthy ${healthy}/${total}`);
if (!faults.length) { say(`all ${total} connection${total === 1 ? '' : 's'} healthy`); process.exit(0); }
for (const f of faults) say(`ALERT ${f.text}`);
if (!args.includes('--alert')) die(`${total - healthy} of ${total} connection${total === 1 ? '' : 's'} unhealthy; dry run, no one alerted (--alert sends them)`);

// Alert: once a day per fault, through the owner's route; always logged so the weekly report counts it.
const fresh = faults.filter((f) => !seen.some((e) => e.type === 'alert' && e.key === `doctor:${f.key}` && now - Date.parse(e.time) < DAY));
let sent = 0;
for (const f of fresh) {
  let delivered = false;
  if (process.env.ALERT_WEBHOOK) {
    try { delivered = (await fetch(process.env.ALERT_WEBHOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: `Connections: ${f.text}` }) })).ok; } catch { delivered = false; }
  } else console.error(`doctor: not delivered to a person (no ALERT_WEBHOOK): ${f.text}`);
  write({ type: 'alert', level: 'error', step: 'doctor', message: f.text, key: `doctor:${f.key}`, delivered });
  if (delivered) sent++;
}
die(`${total - healthy} of ${total} unhealthy; ${fresh.length} alerted (${sent} delivered), ${faults.length - fresh.length} already alerted today`);
