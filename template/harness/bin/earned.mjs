#!/usr/bin/env node
// Earned autonomy (Learn, card `earned`). An approval a person has passed unchanged run after run
// can drop from every run to a sample. This script only proposes it: sampling starts when the owner
// signs off in harness/autonomy.json, and the first approval that a person changes puts that kind
// back to every run and alerts the owner. Shipped to installs as it is; Node only.
//   node harness/bin/earned.mjs                              each kind of approval: its clean run, proposals,
//                                                            what is sampled, what came back (a dry run)
//   node harness/bin/earned.mjs --alert                      the same, and alert the owner when a kind came back
//   node harness/bin/earned.mjs --write                      also add each proposal to harness/autonomy.json,
//                                                            unsigned, for the owner to sign or delete
//   node harness/bin/earned.mjs --record <kind> <run> <as-is|changed> [--minutes N]   one approval
//   node harness/bin/earned.mjs --should-ask <kind> --run <id>   prints yes or no: ask a person on this run?
// Approvals are run-log lines (OPS_LOG, else harness/ops.json → log): { type: "approval", kind, run,
// result: "as-is"|"changed" }; a run the sample skipped is logged { type: "approval", kind, run, skipped: true }.
// Settings: harness/ops.json → earned: { cleanRun: 20, sampleEvery: 5 } (defaults). The sign-off:
// harness/autonomy.json → kinds: { <kind>: { sampleEvery, signedBy: "<name>", signedOn: "YYYY-MM-DD" } }.
// A kind is sampled only while it is signed, its clean run since the last change is at least cleanRun,
// and no approval was changed on or after the day it was signed. The sample is deterministic: a run is
// asked when sha1("<kind>:<run>") mod sampleEvery is 0, so the same run always gets the same answer.
// The alert goes to ALERT_WEBHOOK ({ text }, as alert.ts sends it), logged as type "alert", once per miss.
// The KPI approvals-sampled (kinds sampled now) is printed and logged as type "kpi".
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const say = (s) => console.log(`earned: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const ops = readJson('harness/ops.json') || {};
const cfg = ops.earned || {};
const N = Number(cfg.cleanRun) > 0 ? Number(cfg.cleanRun) : 20;
const K = Number(cfg.sampleEvery) > 1 ? Number(cfg.sampleEvery) : 5;
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : ops.log ? path.resolve(ROOT, ops.log) : null;
if (!LOG) die('no run log: set "log" in harness/ops.json; approvals are recorded there');
const write = (e) => { mkdirSync(path.dirname(LOG), { recursive: true }); appendFileSync(LOG, `${JSON.stringify({ time: new Date().toISOString(), ...e })}\n`); };
const lines = () => (existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);
const name = (v, what) => { if (!/^[\w.:/-]+$/.test(v || '')) die(`name the ${what} (letters, digits, . : / - _), e.g. --record release-approval run-42 as-is`); return v; };
const AUTO = 'harness/autonomy.json';
const auto = readJson(AUTO) || { kinds: {} };
auto.kinds ||= {};

// ── Where each kind stands ─────────────────────────────────────────────────────
function standing(kind, all) {
  const asked = all.filter((e) => e.type === 'approval' && e.kind === kind && !e.skipped);
  const misses = asked.filter((e) => e.result === 'changed');
  const lastMiss = misses.at(-1);
  const clean = lastMiss ? asked.length - 1 - asked.lastIndexOf(lastMiss) : asked.length;
  const s = auto.kinds[kind] || {};
  const every = Number(s.sampleEvery) > 1 ? Number(s.sampleEvery) : K;
  const signed = !!(s.signedBy && /^\d{4}-\d{2}-\d{2}/.test(s.signedOn || '') && Number.isFinite(Date.parse(s.signedOn)));
  const day = signed ? s.signedOn.slice(0, 10) : null;
  const missAfterSign = signed ? misses.find((e) => String(e.time).slice(0, 10) >= day) : null;
  let state;
  if (signed && missAfterSign) state = 'back';
  else if (signed && clean >= N) state = 'sampled';
  else if (clean >= N) state = 'proposed';
  else state = 'every';
  return { kind, asked: asked.length, clean, state, every, signedBy: s.signedBy, signedOn: day, miss: missAfterSign, skipped: all.filter((e) => e.type === 'approval' && e.kind === kind && e.skipped).length };
}

// ── --record: one approval ─────────────────────────────────────────────────────
const ri = args.indexOf('--record');
if (ri >= 0) {
  const [kind, run, result] = args.slice(ri + 1, ri + 4);
  name(kind, 'kind'); name(run, 'run');
  if (!['as-is', 'changed'].includes(result)) die('say how it was approved: as-is (passed unchanged) or changed (a person changed it)');
  const before = standing(kind, lines());
  const mins = Number(opt('--minutes', NaN));
  write({ type: 'approval', kind, run, result, ...(Number.isFinite(mins) ? { minutes: mins } : {}) });
  const after = standing(kind, lines());
  if (before.state === 'sampled' && after.state === 'back') say(`${kind} was changed on run ${run}: it goes back to every run; the owner is alerted on the next earned.mjs --alert`);
  else say(`recorded ${kind} ${run} ${result}: ${after.clean} clean in a row (${N} earn a proposal)`);
  process.exit(0);
}

// ── --should-ask: does a person approve this run? ──────────────────────────────
const qi = args.indexOf('--should-ask');
if (qi >= 0) {
  const kind = name(args[qi + 1], 'kind');
  const all = lines();
  const s = standing(kind, all);
  const run = opt('--run', null) ?? String(all.filter((e) => e.type === 'approval' && e.kind === kind).length + 1);
  name(run, 'run');
  if (s.state !== 'sampled') { console.log('yes'); process.exit(0); }
  const pick = parseInt(createHash('sha1').update(`${kind}:${run}`).digest('hex').slice(0, 8), 16) % s.every === 0;
  if (!pick) write({ type: 'approval', kind, run, skipped: true });
  console.log(pick ? 'yes' : 'no');
  process.exit(0);
}

// ── The report ─────────────────────────────────────────────────────────────────
const all = lines();
const kinds = [...new Set(all.filter((e) => e.type === 'approval' && e.kind).map((e) => e.kind))];
if (!kinds.length) die('no approvals recorded yet: each approval step records itself with earned.mjs --record <kind> <run> <as-is|changed>');
const rows = kinds.map((k) => standing(k, all));
const WORDS = {
  every: (r) => `every run; ${r.clean} clean in a row of ${N} needed`,
  proposed: (r) => `PROPOSED: ${r.clean} clean in a row. Sample 1 in ${r.every} runs? Not active until the owner signs it in ${AUTO} (signedBy, signedOn)`,
  sampled: (r) => `sampled, 1 in ${r.every} runs, signed by ${r.signedBy} on ${r.signedOn}; ${r.skipped} run${r.skipped === 1 ? '' : 's'} skipped so far`,
  back: (r) => `BACK TO EVERY RUN: a person changed run ${r.miss.run} on ${String(r.miss.time).slice(0, 10)}, after the sign-off of ${r.signedOn}. To sample it again it must earn ${N} clean approvals and a new sign-off`,
};
for (const r of rows) console.log(`  ${r.kind}: ${WORDS[r.state](r)}`);
const sampled = rows.filter((r) => r.state === 'sampled');
const now = sampled.length ? sampled.map((r) => `${r.kind} 1 in ${r.every}`).join(', ') : 'none';
say(`KPI approvals-sampled: ${sampled.length} of ${rows.length} kind${rows.length === 1 ? '' : 's'} sampled (${now})`);
write({ type: 'kpi', kpi: 'approvals-sampled', value: sampled.length, now });

if (args.includes('--write')) {
  const fresh = rows.filter((r) => r.state === 'proposed' && !auto.kinds[r.kind]);
  for (const r of fresh) auto.kinds[r.kind] = { sampleEvery: r.every, proposedOn: new Date().toISOString().slice(0, 10), cleanRun: r.clean, signedBy: '', signedOn: '' };
  if (fresh.length) { mkdirSync(path.join(ROOT, 'harness'), { recursive: true }); writeFileSync(path.join(ROOT, AUTO), `${JSON.stringify(auto, null, 2)}\n`); }
  say(`${fresh.length} proposal${fresh.length === 1 ? '' : 's'} added to ${AUTO}, unsigned: the owner writes their name and the date to start sampling, or deletes it`);
}

const back = rows.filter((r) => r.state === 'back');
if (!back.length) process.exit(0);
const text = (r) => `${r.kind} goes back to a person on every run: run ${r.miss.run} was changed after it had earned sampling (signed ${r.signedOn}). Look at what the change was.`;
if (!args.includes('--alert')) die(`${back.length} kind${back.length === 1 ? '' : 's'} back to every run; dry run, no one alerted (--alert sends it)`);
const key = (r) => `earned:${r.kind}:${r.miss.run}`;
let sent = 0, delivered = 0;
for (const r of back.filter((x) => !all.some((e) => e.type === 'alert' && e.key === key(x)))) {
  let ok = false;
  if (process.env.ALERT_WEBHOOK) {
    try { ok = (await fetch(process.env.ALERT_WEBHOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: `Earned autonomy: ${text(r)}` }) })).ok; } catch { ok = false; }
  } else console.error(`earned: not delivered to a person (no ALERT_WEBHOOK): ${text(r)}`);
  write({ type: 'alert', level: 'error', step: 'earned', message: text(r), key: key(r), delivered: ok });
  sent++; if (ok) delivered++;
}
die(`${back.length} back to every run; ${sent} alerted (${delivered} delivered), ${back.length - sent} already alerted`);
