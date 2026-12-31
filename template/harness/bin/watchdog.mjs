#!/usr/bin/env node
// Watchdog (QA module, card `watchdog`; docs/QA-MODULE.md). Watches the helpers themselves: every
// helper run ends with a named outcome; a helper that goes quiet, a run that never ends, or a
// claim like "filed as T-…" that the backlog doesn't hold alerts a person. Shipped to installs as
// it is (INSTALL.md G13).
//   node harness/bin/watchdog.mjs                       check the run log; print faults (a dry run)
//   node harness/bin/watchdog.mjs --alert               the same, and alert a person on each new fault
//   node harness/bin/watchdog.mjs --start <helper>      a helper's run begins; prints its run id
//   node harness/bin/watchdog.mjs --end <helper> <run id> <done|parked|stalled|failed> "<why>" [--claim "filed as T-…"]
// The run log is the ops log (OPS_LOG, else harness/ops.json → log, as log.ts resolves it), else
// harness/qa.json → watchdog.log. Lines are JSON: { time, type: "run", helper, run, event: "start"|"end",
// outcome, why, claims: [] }. Settings: qa.json → watchdog: { helpers: { <name>: { everyHours } },
// graceMinutes (default 60) }. The alert goes to ALERT_WEBHOOK ({ text }, as alert.ts sends it) and
// is always logged as type "alert"; the same fault alerts once a day, not on every run.
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { where as backlogWhere } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`watchdog: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const cfg = readJson('harness/qa.json')?.watchdog || {};
const OUTCOMES = ['done', 'parked', 'stalled', 'failed'];

function logPath() {
  if (process.env.OPS_LOG) return path.resolve(ROOT, process.env.OPS_LOG);
  const l = readJson('harness/ops.json')?.log || cfg.log;
  return l ? path.resolve(ROOT, l) : null;
}
const LOG = logPath();
if (!LOG) die('no run log: set "log" in harness/ops.json (Alerts) or harness/qa.json → watchdog.log');
const write = (e) => { mkdirSync(path.dirname(LOG), { recursive: true }); appendFileSync(LOG, `${JSON.stringify({ time: new Date().toISOString(), ...e })}\n`); };
const helperArg = (v) => { if (!/^[\w.-]+$/.test(v || '')) die('name the helper, e.g. --start triage'); return v; };

// A helper reports its own run.
const si = args.indexOf('--start');
if (si >= 0) {
  const helper = helperArg(args[si + 1]);
  const run = `${helper}-${randomBytes(4).toString('hex')}`;
  write({ type: 'run', helper, run, event: 'start' });
  console.log(run);
  process.exit(0);
}
const ei = args.indexOf('--end');
if (ei >= 0) {
  const [helper, run, outcome, why] = args.slice(ei + 1, ei + 5);
  helperArg(helper);
  if (!run) die('give the run id --start printed');
  if (!OUTCOMES.includes(outcome)) die(`the outcome is one of ${OUTCOMES.join(', ')}, not "${outcome || ''}"`);
  if (!why || why.startsWith('--')) die('say why, in a few words: a run ends with its reason');
  const claims = args.flatMap((a, i) => (a === '--claim' && args[i + 1] ? [args[i + 1]] : []));
  write({ type: 'run', helper, run, event: 'end', outcome, why, ...(claims.length ? { claims } : {}) });
  say(`${run} ended: ${outcome}`);
  process.exit(0);
}

// The check.
const lines = existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : [];
const runs = new Map();
for (const e of lines.filter((x) => x.type === 'run' && x.run)) {
  const r = runs.get(e.run) || { helper: e.helper, run: e.run };
  if (e.event === 'start') r.start = e.time; else if (e.event === 'end') r.end = e;
  runs.set(e.run, r);
}
const now = Date.now();
const grace = (Number(cfg.graceMinutes) > 0 ? Number(cfg.graceMinutes) : 60) * 60e3;
const faults = [];

// 1. A run with no named outcome: an end without one, or a start that never ended in time.
for (const r of runs.values()) {
  if (r.end && (!OUTCOMES.includes(r.end.outcome) || !r.end.why)) faults.push({ key: `outcome:${r.run}`, text: `${r.helper} run ${r.run} ended with no named outcome and reason ("${r.end.outcome || ''}")` });
  else if (!r.end && r.start && now - Date.parse(r.start) > grace) faults.push({ key: `open:${r.run}`, text: `${r.helper} run ${r.run} started ${r.start} and never ended: stopped mid-run, or ended without saying so` });
}
// 2. A helper silent past its interval.
for (const [helper, h] of Object.entries(cfg.helpers || {})) {
  const every = Number(h?.everyHours);
  if (!(every > 0)) continue;
  const last = lines.filter((e) => e.type === 'run' && e.helper === helper).map((e) => Date.parse(e.time)).filter(Number.isFinite).sort((a, b) => b - a)[0];
  if (!last || now - last > every * 3600e3) faults.push({ key: `quiet:${helper}`, text: `${helper} has been quiet ${last ? `since ${new Date(last).toISOString().slice(0, 16)}Z` : '(no run logged yet)'}; it should run every ${every}h` });
}
// 3. A "filed as X" claim the backlog doesn't hold.
const files = readJson('harness/choices.json')?.modules?.intake?.backlog?.files || {};
const backlog = backlogWhere(ROOT, files.backlog);
const have = backlog ? readFileSync(path.join(ROOT, backlog), 'utf8') : '';
for (const r of runs.values()) {
  for (const c of [].concat(r.end?.claims || [], r.end?.why || [])) {
    for (const m of String(c).matchAll(/filed (?:as )?(#\d+|[A-Z]+-[\w]+)/gi)) {
      const ref = m[1];
      const held = ref.startsWith('#') ? new RegExp(`${ref}\\b`).test(have) : new RegExp(`\\b${ref}\\b`).test(have);
      if (!held) faults.push({ key: `claim:${r.run}:${ref}`, text: `${r.helper} run ${r.run} says "filed as ${ref}", but ${backlog || 'the backlog'} holds no ${ref}` });
    }
  }
}

if (!faults.length) { say(`all quiet: ${runs.size} runs, each ended with an outcome; ${Object.keys(cfg.helpers || {}).length} helpers on time; claims hold`); process.exit(0); }
for (const f of faults) say(`ALERT ${f.text}`);
if (!args.includes('--alert')) die(`${faults.length} fault${faults.length === 1 ? '' : 's'}; dry run, no one alerted (--alert sends them)`);

// Alert: once a day per fault, through the owner's route; always logged so the report counts it.
const day = 864e5;
const fresh = faults.filter((f) => !lines.some((e) => e.type === 'alert' && e.key === f.key && now - Date.parse(e.time) < day));
let sent = 0;
for (const f of fresh) {
  let delivered = false;
  if (process.env.ALERT_WEBHOOK) {
    try { delivered = (await fetch(process.env.ALERT_WEBHOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: `Watchdog: ${f.text}` }) })).ok; } catch { delivered = false; }
  } else console.error(`watchdog: not delivered to a person (no ALERT_WEBHOOK): ${f.text}`);
  write({ type: 'alert', level: 'error', step: 'watchdog', message: f.text, key: f.key, delivered });
  if (delivered) sent++;
}
die(`${faults.length} fault${faults.length === 1 ? '' : 's'}; ${fresh.length} alerted (${sent} delivered), ${faults.length - fresh.length} already alerted today`);
