#!/usr/bin/env node
// Read-back check (Intake/Build, card `readback`; level table row L). Where a model acts on a
// person's free-text request, its reading goes back to the requester before it acts, and their
// correction outranks it. This checks that it happened, turns each answered reading into a draft
// case (a confirmer confirms it later), and prints how often readings get corrected. Shipped to
// installs as it is; Node only.
//   node harness/bin/readback-check.mjs           check; list the drafts it would write (changes nothing)
//   node harness/bin/readback-check.mjs --write   the same, and write those drafts
// Settings: harness/readback.json:
//   steps:  ["<step>", …]   the steps where a model acts on a person's free-text request (row L)
//   log:    "logs/readback.jsonl"   the read-back log (default)
//   drafts: "harness/cases/drafts"  where draft cases go (default)
// The read-back log is JSON lines, written by the step (or by the agent doing the read-back):
//   { time, type: "reading", step, request, text, reading, requester }   the reading, shown to the requester
//   { time, type: "answer", step, request, answer: "confirmed"|"corrected", corrected, by }
// An action is a line { time, type: "act", step, request } in the run log (OPS_LOG, else
// harness/ops.json → log) or in the read-back log. An act on a listed step with no reading shown
// for that request before it is red: the step acted on free text nobody read back. Work need not
// wait for the answer (row L), only for the reading. Each confirmed or corrected reading becomes
// harness/cases/drafts/readback-<step>-<request>.json in the one case format (confirmedBy empty);
// a draft or case with that id already there is skipped. KPI readback-corrected: the share of
// answered readings the requester corrected. With no settings, or no steps listed, it is red.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`readback: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const cfg = readJson('harness/readback.json');
if (!cfg) die('no read-back settings: add harness/readback.json with "steps", the steps where a model acts on a person\'s free-text request (row L)');
const steps = (cfg.steps || []).map(String).filter(Boolean);
if (!steps.length) die('harness/readback.json lists no steps: name each step where a model acts on a person\'s free-text request');

const jsonl = (f) => (f && existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);
const RB = path.resolve(ROOT, cfg.log || 'logs/readback.jsonl');
const opsLog = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : (readJson('harness/ops.json')?.log ? path.resolve(ROOT, readJson('harness/ops.json').log) : null);
const rb = jsonl(RB);
const acts = [...rb, ...(opsLog && opsLog !== RB ? jsonl(opsLog) : [])].filter((e) => e.type === 'act' && steps.includes(e.step));
const key = (e) => `${e.step}\n${e.request}`;
const readings = new Map(), answers = new Map();
for (const e of rb) {
  if (!steps.includes(e.step) || e.request == null) continue;
  if (e.type === 'reading' && !readings.has(key(e))) readings.set(key(e), e);
  if (e.type === 'answer' && /^(confirmed|corrected)$/.test(e.answer)) answers.set(key(e), e);   // the latest answer counts
}

// (a) Every act on a listed step needs a reading shown first.
const faults = [];
for (const a of acts) {
  if (a.request == null || a.request === '') { faults.push(`${a.step} acted at ${a.time || 'an unknown time'} without naming the request it acted on, so its read-back can't be checked`); continue; }
  const r = readings.get(key(a));
  if (!r) faults.push(`${a.step} acted on request ${a.request} with no read-back shown to the requester`);
  else if (Date.parse(r.time) > Date.parse(a.time)) faults.push(`${a.step} acted on request ${a.request} at ${a.time}, before its reading was shown (${r.time})`);
}

// (b) Each answered reading becomes a draft case.
const DRAFTS = path.resolve(ROOT, cfg.drafts || 'harness/cases/drafts');
const CASES = path.dirname(DRAFTS);
const safe = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const drafts = [];
let corrected = 0, pending = 0;
for (const [k, r] of readings) {
  const a = answers.get(k);
  if (!a) { pending++; continue; }
  const fixed = a.answer === 'corrected';
  if (fixed) corrected++;
  const id = `readback-${safe(r.step)}-${safe(r.request)}`;
  if (existsSync(path.join(DRAFTS, `${id}.json`)) || existsSync(path.join(CASES, `${id}.json`))) continue;
  const day = String(a.time || '').slice(0, 10);
  const who = a.by || r.requester || 'the requester';
  drafts.push({
    id,
    input: r.text ?? '',
    expected: fixed ? (a.corrected || '') : r.reading,
    why: fixed
      ? `${who} corrected the model's reading on ${day}; the model had read it as: ${r.reading}`
      : `${who} confirmed the model's reading on ${day}`,
    step: r.step, request: r.request, readback: a.answer, modelReading: r.reading,
    source: 'read-back', confirmedBy: '', confirmedOn: '',
  });
}

const answered = answers.size ? [...answers.keys()].filter((k) => readings.has(k)).length : 0;
const kpi = answered ? `${Math.round((corrected / answered) * 100)}% (${corrected} of ${answered} answered readings corrected${pending ? `, ${pending} waiting for an answer` : ''})` : `no data (no reading answered yet${pending ? `, ${pending} waiting` : ''})`;
say(`${steps.length} step${steps.length === 1 ? '' : 's'} read back (${steps.join(', ')}); ${readings.size} reading${readings.size === 1 ? '' : 's'}, ${acts.length} act${acts.length === 1 ? '' : 's'}`);
for (const d of drafts) say(`${args.includes('--write') ? 'drafted' : 'would draft'} ${path.relative(ROOT, path.join(DRAFTS, `${d.id}.json`))} (${d.readback})`);
if (args.includes('--write') && drafts.length) {
  mkdirSync(DRAFTS, { recursive: true });
  for (const d of drafts) writeFileSync(path.join(DRAFTS, `${d.id}.json`), `${JSON.stringify(d, null, 2)}\n`);
}
if (drafts.length && !args.includes('--write')) say('dry run, no draft written (--write writes them)');
say(`KPI readback-corrected: ${kpi}`);
for (const f of faults) say(`RED ${f}`);
if (faults.length) die(`${faults.length} act${faults.length === 1 ? '' : 's'} without a read-back first`);
say('every act had its read-back first');
