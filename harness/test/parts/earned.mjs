#!/usr/bin/env node
// Proof for the Earned autonomy (card `earned`): earned.mjs in a throw-away repo with an approvals
// run log, the owner's sign-off file and a real local webhook. Real files, real processes, the shipped
// copy from template/harness/bin/ run as an install would; no mocks.
//   node harness/test/parts/earned.mjs [filter]
import { execFileSync, spawn } from 'node:child_process';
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
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-earned-'));
  made.push(d);
  for (const [f, v] of Object.entries(files)) put(d, f, v);
  return d;
}
const put = (d, f, v) => { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`); };
const script = (name, cwd, a = [], env = {}) => new Promise((resolve) => {
  mkdirSync(path.join(cwd, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, name), path.join(cwd, 'harness/bin', name));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(cwd, 'harness/bin/backlog.mjs'));   // the door (H13)
  const p = spawn(process.execPath, [path.join('harness/bin', name), ...a], { cwd, env: { ...ENV, ALERT_WEBHOOK: '', OPS_LOG: '', ...env } });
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
const jsonl = (xs) => `${xs.map((x) => JSON.stringify(x)).join('\n')}\n`;
const listen = (srv) => new Promise((ok) => { srv.once('error', () => ok(null)); srv.listen(0, '127.0.0.1', () => ok(srv.address().port)); });
const log = (d) => (existsSync(path.join(d, 'logs/ops.jsonl')) ? readFileSync(path.join(d, 'logs/ops.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const date = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
// n approvals of a kind, one a day from 2026-10-01, all passed as they were unless listed in `changed`.
const approvals = (kind, n, changed = []) => Array.from({ length: n }, (_, i) => ({ time: new Date(Date.parse('2026-10-01T09:00:00Z') + i * 864e5).toISOString(), type: 'approval', kind, run: `${kind}-${i + 1}`, result: changed.includes(i + 1) ? 'changed' : 'as-is' }));
const earned = (lines, extra = {}) => repo({ 'harness/ops.json': { log: 'logs/ops.jsonl' }, 'logs/ops.jsonl': jsonl(lines), ...extra });
const signed = (kind, by = 'Owner Name', on = '2026-11-01', every = 5) => ({ 'harness/autonomy.json': { kinds: { [kind]: { sampleEvery: every, signedBy: by, signedOn: on } } } });
async function ask(d, kind, runs) { const a = []; for (const r of runs) a.push((await script('earned.mjs', d, ['--should-ask', kind, '--run', r])).out.trim()); return a; }
const R = Array.from({ length: 40 }, (_, i) => `next-${i + 1}`);

await check('earned: no run log is red', () => script('earned.mjs', repo({ 'harness/ops.json': {} })), { code: 1, match: /no run log/ });
await check('earned: no approvals recorded is red, with how to record one', () => script('earned.mjs', earned([])), { code: 1, match: /no approvals recorded yet: .*--record/ });
await check('earned: --record wants as-is or changed', () => script('earned.mjs', earned([]), ['--record', 'release', 'r1', 'ok']), { code: 1, match: /say how it was approved: as-is .* or changed/ });
await check('earned: --record writes one approval line and counts the clean run', async () => {
  const d = earned([]); const r = await script('earned.mjs', d, ['--record', 'release', 'r1', 'as-is', '--minutes', '12']);
  return { code: r.code, out: `${r.out}${JSON.stringify(log(d))}` };
}, { code: 0, match: [/recorded release r1 as-is: 1 clean in a row \(20 earn a proposal\)/, /"type":"approval","kind":"release","run":"r1","result":"as-is","minutes":12/] });
await check('earned: 19 clean approvals stay on every run', () => script('earned.mjs', earned(approvals('release', 19))), { code: 0, match: /release: every run; 19 clean in a row of 20 needed/ });
await check('earned: 20 clean approvals are proposed, not active: every run is still asked', async () => {
  const d = earned(approvals('release', 20)); const r = await script('earned.mjs', d); const a = await ask(d, 'release', R);
  return { code: r.code, out: `${r.out}answers=${a.join(',')}` };
}, { code: 0, match: [/release: PROPOSED: 20 clean in a row\. Sample 1 in 5 runs\? Not active until the owner signs/, /approvals-sampled: 0 of 1/, new RegExp(`answers=${R.map(() => 'yes').join(',')}$`)] });
await check('earned: a clean run broken by a change starts counting again', () => script('earned.mjs', earned(approvals('release', 25, [10]))), { code: 0, match: /release: every run; 15 clean in a row/ });
await check('earned: --write puts the proposal in autonomy.json unsigned; it is still not active', async () => {
  const d = earned(approvals('release', 20)); const w = await script('earned.mjs', d, ['--write']); const r = await script('earned.mjs', d);
  return { code: r.code, out: `${w.out}${r.out}${readFileSync(path.join(d, 'harness/autonomy.json'), 'utf8')}` };
}, { code: 0, match: [/1 proposal added to harness\/autonomy\.json, unsigned/, /"signedBy": ""/, /"sampleEvery": 5/, /release: PROPOSED/] });
await check('earned: signed by the owner, the kind is sampled: some runs are asked, the rest skipped and logged', async () => {
  const d = earned(approvals('release', 20), signed('release')); const r = await script('earned.mjs', d); const a = await ask(d, 'release', R);
  const yes = a.filter((x) => x === 'yes').length, no = a.filter((x) => x === 'no').length, skips = log(d).filter((e) => e.skipped).length;
  return { code: r.code, out: `${r.out}yes=${yes} no=${no} skips-equal-no=${skips === no} other=${a.length - yes - no}` };
}, { code: 0, match: [/release: sampled, 1 in 5 runs, signed by Owner Name on 2026-11-01/, /KPI approvals-sampled: 1 of 1 kind sampled \(release 1 in 5\)/, /yes=[1-9]\d* no=[1-9]\d* skips-equal-no=true/, /other=0/] });
await check('earned: the sample is deterministic: the same run gets the same answer', async () => {
  const d = earned(approvals('release', 20), signed('release')); const a = await ask(d, 'release', R.slice(0, 15)); const b = await ask(d, 'release', R.slice(0, 15));
  return { code: 0, out: a.join(',') === b.join(',') ? `same ${a.join(',')}` : `differs ${a} / ${b}` };
}, { code: 0, match: /^same (yes|no)/ });
await check('earned: a sign-off without a name or date does not start sampling', () => script('earned.mjs', earned(approvals('release', 20), signed('release', '', ''))), { code: 0, match: /release: PROPOSED/ });
await check('earned: a sign-off before the clean run is earned does not start sampling', () => script('earned.mjs', earned(approvals('release', 8), signed('release'))), { code: 0, match: /release: every run; 8 clean/ });
await check('earned: one change after the sign-off puts it back to every run, red, a dry run', async () => {
  const d = earned(approvals('release', 20), signed('release'));
  const rec = await script('earned.mjs', d, ['--record', 'release', 'run-77', 'changed']); const r = await script('earned.mjs', d); const a = await ask(d, 'release', R);
  return { code: r.code, out: `${rec.out}${r.out}answers=${[...new Set(a)].join(',')} alerts=${log(d).filter((e) => e.type === 'alert').length}` };
}, { code: 1, match: [/release was changed on run run-77: it goes back to every run/, /release: BACK TO EVERY RUN: a person changed run run-77 on \d{4}-\d{2}-\d{2}, after the sign-off of 2026-11-01/, /dry run, no one alerted/, /answers=yes alerts=0$/] });
await check('earned: --alert with no webhook logs the alert undelivered, once per miss', async () => {
  const d = earned([...approvals('release', 20), { time: '2026-11-20T10:00:00Z', type: 'approval', kind: 'release', run: 'run-77', result: 'changed' }], signed('release'));
  const a = await script('earned.mjs', d, ['--alert']); const b = await script('earned.mjs', d, ['--alert']);
  const al = log(d).filter((e) => e.type === 'alert');
  return { code: b.code, out: `${a.out}${b.out}alerts=${al.length} key=${al[0]?.key} delivered=${al[0]?.delivered}` };
}, { code: 1, match: [/not delivered to a person \(no ALERT_WEBHOOK\)/, /1 alerted \(0 delivered\), 0 already alerted/, /0 alerted \(0 delivered\), 1 already alerted/, /alerts=1 key=earned:release:run-77 delivered=false/] });
await check('earned: after a miss it earns sampling again only with a new clean run and a new sign-off', async () => {
  const back = [...approvals('release', 20), { time: '2026-11-20T10:00:00Z', type: 'approval', kind: 'release', run: 'run-77', result: 'changed' }];
  const again = Array.from({ length: 20 }, (_, i) => ({ time: new Date(Date.parse('2026-11-21T09:00:00Z') + i * 36e5).toISOString(), type: 'approval', kind: 'release', run: `again-${i}`, result: 'as-is' }));
  const old = await script('earned.mjs', earned([...back, ...again], signed('release', 'Owner Name', '2026-11-01')));
  const fresh = await script('earned.mjs', earned([...back, ...again], signed('release', 'Owner Name', '2026-11-25')));
  return { code: fresh.code, out: `OLD ${old.out}FRESH ${fresh.out}` };
}, { code: 0, match: [/OLD [\s\S]*BACK TO EVERY RUN/, /FRESH [\s\S]*release: sampled, 1 in 5 runs, signed by Owner Name on 2026-11-25/] });
await check('earned: cleanRun and sampleEvery come from ops.json', () => script('earned.mjs', repo({ 'harness/ops.json': { log: 'logs/ops.jsonl', earned: { cleanRun: 5, sampleEvery: 3 } }, 'logs/ops.jsonl': jsonl(approvals('deploy', 5)) })), { code: 0, match: /deploy: PROPOSED: 5 clean in a row\. Sample 1 in 3 runs/ });
await check('earned: each kind stands on its own', () => script('earned.mjs', earned([...approvals('release', 20), ...approvals('story', 3)], signed('release'))), { code: 0, match: [/release: sampled/, /story: every run; 3 clean/, /1 of 2 kinds sampled/] });

// ── The owner's alert route (a local port) ───────────────────────────────────
{
  const hits = [];
  const srv = createServer((q, s) => { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => { hits.push(JSON.parse(b)); s.end('ok'); }); });
  const port = await listen(srv);
  await check('earned: --alert posts { text } to the webhook once, and logs it delivered', async () => {
    if (!port) return 'skip';
    const d = earned([...approvals('release', 20), { time: '2026-11-20T10:00:00Z', type: 'approval', kind: 'release', run: 'run-9', result: 'changed' }], signed('release'));
    const env = { ALERT_WEBHOOK: `http://127.0.0.1:${port}/hook` };
    const a = await script('earned.mjs', d, ['--alert'], env); const b = await script('earned.mjs', d, ['--alert'], env);
    return { code: b.code, out: `${a.out}${b.out}hits=${hits.length} ${hits.map((h) => h.text).join(' | ')} delivered=${log(d).filter((e) => e.type === 'alert' && e.delivered).length}` };
  }, { code: 1, match: [/1 alerted \(1 delivered\)/, /hits=1 Earned autonomy: release goes back to a person on every run: run run-9 was changed/, /delivered=1/] });
  srv.close();
}

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `earned: ${bad} of ${ran} red${sk}` : `earned: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
