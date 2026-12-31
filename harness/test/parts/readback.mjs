#!/usr/bin/env node
// Proof for the Read-back part (card `readback`; level table row L). Each case builds a throw-away
// repo in a temp folder (real files, real child processes; no mocks), runs the shipped copy from
// template/harness/bin/ there as an install would, and checks its exit code, output and files.
//   node harness/test/parts/readback.mjs [filter]
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0, skipped = 0;

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-readback-'));
  made.push(d);
  for (const [f, v] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`);
  }
  return d;
}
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
const lines = (...e) => `${e.map((x) => JSON.stringify(x)).join('\n')}\n`;
const T = (m) => `2026-11-20T10:${String(m).padStart(2, '0')}:00.000Z`;

// The fixture log: four requests to a support-reply step (row L). Two confirmed, one corrected,
// one still waiting. Every act comes after its reading.
const reading = (req, m, text, rd) => ({ time: T(m), type: 'reading', step: 'reply', request: req, text, reading: rd, requester: 'Ana' });
const answer = (req, m, a, extra = {}) => ({ time: T(m), type: 'answer', step: 'reply', request: req, answer: a, by: 'Ana', ...extra });
const act = (req, m, step = 'reply') => ({ time: T(m), type: 'act', step, request: req });
const goodLog = lines(
  reading('R1', 1, 'My invoice for October is wrong, I was charged twice', 'about: a double charge on the October invoice; now: refund the second charge; should: one charge for October; unsure: which card'),
  act('R1', 2), answer('R1', 5, 'confirmed'),
  reading('R2', 10, 'Please cancel my plan at the end of the month, not now', 'about: cancel the plan; now: cancel today; should: no plan'),
  act('R2', 11), answer('R2', 12, 'corrected', { corrected: 'about: cancel the plan; now: schedule the cancel for the month end; should: the plan runs until the 30th, then stops' }),
  reading('R3', 20, 'Can you change my email address?', 'about: change the account email; now: ask for the new address; should: the new address on the account'),
  act('R3', 21), answer('R3', 22, 'confirmed'),
  reading('R4', 30, 'The app logs me out every hour', 'about: sessions end after an hour; now: file a bug; should: stay logged in for 30 days'),
  act('R4', 31),
);
const settings = { steps: ['reply'], log: 'logs/readback.jsonl' };
const fixture = (log = goodLog, extra = {}) => repo({ 'harness/readback.json': settings, 'logs/readback.jsonl': log, ...extra });
const draftsIn = (d) => (existsSync(path.join(d, 'harness/cases/drafts')) ? readdirSync(path.join(d, 'harness/cases/drafts')).sort() : []);

await check('readback: no settings is red, not a silent pass', () => script('readback-check.mjs', repo()), { code: 1, match: /no read-back settings: add harness\/readback\.json/ });
await check('readback: settings with no steps is red', () => script('readback-check.mjs', repo({ 'harness/readback.json': { steps: [] } })), { code: 1, match: /lists no steps/ });
await check('readback: every act read back first is green', () => script('readback-check.mjs', fixture()), { code: 0, match: [/4 readings, 4 acts/, /every act had its read-back first/] });
// KPI arithmetic: answered = R1, R2, R3 = 3; corrected = R2 = 1; 1 / 3 = 33%. R4 has no answer yet.
await check('readback: KPI readback-corrected is the share of answered readings corrected', () => script('readback-check.mjs', fixture()), { code: 0, match: /KPI readback-corrected: 33% \(1 of 3 answered readings corrected, 1 waiting for an answer\)/ });
await check('readback: an act with no reading logged is red', () => script('readback-check.mjs', fixture(goodLog + lines(act('R9', 40)))), { code: 1, match: [/reply acted on request R9 with no read-back shown to the requester/, /1 act without a read-back first/] });
await check('readback: an act before its reading is red', () => script('readback-check.mjs', fixture(lines(act('R5', 1), reading('R5', 3, 'Refund me', 'about: a refund')))), { code: 1, match: /reply acted on request R5 at 2026-11-20T10:01:00\.000Z, before its reading was shown/ });
await check('readback: an act naming no request is red', () => script('readback-check.mjs', fixture(lines({ time: T(1), type: 'act', step: 'reply' }))), { code: 1, match: /without naming the request it acted on/ });
await check('readback: an act on a step not listed (no row L) is not checked', () => script('readback-check.mjs', fixture(goodLog + lines(act('X1', 50, 'nightly-summary')))), { code: 0, match: /4 acts/ });
await check('readback: acts in the run log (OPS_LOG) are checked too', () => {
  const d = fixture(lines(reading('R1', 1, 'Fix my bill', 'about: the bill')), { 'logs/ops.jsonl': lines({ time: T(0), type: 'cost', step: 'reply', model: 'm' }, act('R1', 2), act('R7', 3)) });
  return script('readback-check.mjs', d, [], { OPS_LOG: 'logs/ops.jsonl' });
}, { code: 1, match: [/1 reading, 2 acts/, /acted on request R7 with no read-back/], not: /request R1 with no/ });
await check('readback: without --write it lists the drafts and writes none', async () => {
  const d = fixture(); const r = await script('readback-check.mjs', d);
  return { code: r.code, out: `${r.out}files=${draftsIn(d).length}` };
}, { code: 0, match: [/would draft harness\/cases\/drafts\/readback-reply-r1\.json \(confirmed\)/, /would draft .*readback-reply-r2\.json \(corrected\)/, /dry run, no draft written/, /files=0/], not: /readback-reply-r4/ });
await check('readback: --write turns each confirmed or corrected reading into a draft case, unconfirmed', async () => {
  const d = fixture(); const r = await script('readback-check.mjs', d, ['--write']);
  const f = draftsIn(d);
  const r1 = JSON.parse(readFileSync(path.join(d, 'harness/cases/drafts/readback-reply-r1.json'), 'utf8'));
  const r2 = JSON.parse(readFileSync(path.join(d, 'harness/cases/drafts/readback-reply-r2.json'), 'utf8'));
  return { code: r.code, out: `${r.out}files=${f.join(',')}\nr1=${JSON.stringify(r1)}\nr2=${JSON.stringify(r2)}` };
}, { code: 0, match: [
  /files=readback-reply-r1\.json,readback-reply-r2\.json,readback-reply-r3\.json\n/,
  /r1=\{"id":"readback-reply-r1","input":"My invoice for October is wrong, I was charged twice","expected":"about: a double charge.*","why":"Ana confirmed the model's reading on 2026-11-20".*"confirmedBy":"","confirmedOn":""\}/,
  /r2=.*"expected":"about: cancel the plan; now: schedule the cancel for the month end.*","why":"Ana corrected the model's reading on 2026-11-20; the model had read it as: about: cancel the plan; now: cancel today/,
] });
await check('readback: a draft or confirmed case already there is not written again', async () => {
  const d = fixture(goodLog, { 'harness/cases/readback-reply-r1.json': { id: 'readback-reply-r1', confirmedBy: 'Ana', confirmedOn: '2026-11-21', input: 'kept', expected: 'kept' } });
  const a = await script('readback-check.mjs', d, ['--write']); const b = await script('readback-check.mjs', d, ['--write']);
  const kept = JSON.parse(readFileSync(path.join(d, 'harness/cases/readback-reply-r1.json'), 'utf8')).input;
  return { code: b.code, out: `${a.out}---\n${b.out}kept=${kept} drafts=${draftsIn(d).join(',')}` };
}, { code: 0, match: [/kept=kept drafts=readback-reply-r2\.json,readback-reply-r3\.json$/m, /---\n(?![\s\S]*drafted)/] });
await check('readback: no answered reading yet says no data, not 0%', () => script('readback-check.mjs', fixture(lines(reading('R1', 1, 'Help', 'about: help'), act('R1', 2)))), { code: 0, match: /KPI readback-corrected: no data \(no reading answered yet, 1 waiting\)/ });

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `readback: ${bad} of ${ran} red${sk}` : `readback: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
