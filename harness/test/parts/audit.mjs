#!/usr/bin/env node
// Proof for the Audit trail card (`audit`; INSTALL.md G14, row K). Each case builds a throw-away
// repo in a temp folder, copies the shipped product module (template/src/ops/audit.mjs, runlog.mjs)
// and script (template/harness/bin/audit.mjs) into it as an install would, writes the trail from a
// real child process, and runs the script. Retention runs a real `find … -delete` on a fixture data
// folder with aged files. No mocks; no port needed.
//   node harness/test/parts/audit.mjs [filter]
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0, skipped = 0;

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-audit-'));
  made.push(d);
  for (const [f, v] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`);
  }
  for (const f of ['src/ops/runlog.mjs', 'src/ops/audit.mjs']) { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); copyFileSync(path.join(ROOT, 'template', f), path.join(d, f)); }
  return d;
}
const run = (cwd, file, a = [], env = {}) => new Promise((resolve) => {
  const p = spawn(process.execPath, [file, ...a], { cwd, env: { ...process.env, ALERT_WEBHOOK: '', OPS_LOG: '', AUDIT_LOG: '', ...env } });
  let out = ''; p.stdout.on('data', (b) => { out += b; }); p.stderr.on('data', (b) => { out += b; });
  const t = setTimeout(() => p.kill(), 60000);
  p.on('close', (code) => { clearTimeout(t); resolve({ code, out }); });
});
const script = (name, cwd, a = [], env = {}) => {
  mkdirSync(path.join(cwd, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, name), path.join(cwd, 'harness/bin', name));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(cwd, 'harness/bin/backlog.mjs'));   // the door (H13)
  return run(cwd, path.join('harness/bin', name), a, env);
};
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
const TRAIL = 'logs/audit.jsonl';
const trail = (d) => readFileSync(path.join(d, TRAIL), 'utf8').split('\n').filter(Boolean);
const setTrail = (d, ls) => writeFileSync(path.join(d, TRAIL), `${ls.join('\n')}\n`);
const DELETE = 'find data/chats -type f -mtime +$RETENTION_DAYS -print -delete';
const CFG = { owner: 'Maria (operations lead)', log: TRAIL, kinds: [{ kind: 'chat transcripts', days: 30, delete: DELETE }] };
// The product writes five audit lines, as product code would.
const WRITER = `import { audit } from './src/ops/audit.mjs';
for (let i = 1; i <= 5; i++) audit({ who: 'user:' + (100 + i), what: i % 2 ? 'read' : 'export', record: 'customer:' + (5520 + i), why: 'support ticket ' + i + ', asked by dana@example.com' });
`;
const written = async (cfg = CFG) => { const d = repo({ 'harness/audit.json': cfg, 'harness/ops.json': { log: 'logs/ops.jsonl' }, 'write.mjs': WRITER }); const p = await run(d, 'write.mjs'); if (p.code !== 0) throw new Error(p.out); return d; };
// Six chat transcripts: three 40 days old (past 30 days), three 5 days old.
function chats(d) {
  mkdirSync(path.join(d, 'data/chats'), { recursive: true });
  for (const [n, age] of [['c1', 40], ['c2', 40], ['c3', 40], ['c4', 5], ['c5', 5], ['c6', 5]]) {
    const f = path.join(d, 'data/chats', `${n}.json`); writeFileSync(f, '{"text":"hi"}');
    const t = (Date.now() - age * 864e5) / 1000; utimesSync(f, t, t);
  }
}
const left = (d) => readdirSync(path.join(d, 'data/chats')).sort().join(',');

await check('audit: no settings is red, not a silent pass', () => script('audit.mjs', repo()), { code: 1, match: /no audit settings: add harness\/audit\.json/ });
await check('audit: no data owner named is red', () => script('audit.mjs', repo({ 'harness/audit.json': { ...CFG, owner: '' } })), { code: 1, match: /no data owner is named/ });
await check('audit: a kind with no deletion command is red, naming it', () => script('audit.mjs', repo({ 'harness/audit.json': { owner: 'Maria', kinds: [{ kind: 'chat transcripts', days: 30 }, { kind: 'invoices', days: 3650, delete: 'true' }] } })), { code: 1, match: /chat transcripts: no deletion command, so its retention is only written down/, not: /invoices: no/ });
await check('audit: no kind listed is red', () => script('audit.mjs', repo({ 'harness/audit.json': { owner: 'Maria', kinds: [] } })), { code: 1, match: /no kind of personal data is listed/ });
await check('audit: lines written by the product verify; the email in "why" is hidden', async () => {
  const d = await written(); const r = await script('audit.mjs', d, ['--verify']);
  return { code: r.code, out: `${r.out}${trail(d).join('\n')}` };
}, { code: 0, match: [/the chain is intact: 5 lines, none edited or removed/, /"who":"user:103","what":"read","record":"customer:5523","why":"support ticket 3, asked by \[email\]"/], not: /dana@example/ });
await check('audit: an edited line fails, by its line number', async () => {
  const d = await written(); const ls = trail(d); ls[2] = ls[2].replace('"what":"read"', '"what":"view"'); setTrail(d, ls);
  return script('audit.mjs', d, ['--verify']);
}, { code: 1, match: /the audit trail was changed: line 3 was edited after it was written/ });
await check('audit: a removed line fails at the line after the gap', async () => {
  const d = await written(); const ls = trail(d); ls.splice(1, 1); setTrail(d, ls);
  return script('audit.mjs', d, ['--verify']);
}, { code: 1, match: /line 2 does not follow the line before it: a line before it was removed or changed/ });
await check('audit: removing the newest lines fails too (the head remembers the count)', async () => {
  const d = await written(); setTrail(d, trail(d).slice(0, 3));
  return script('audit.mjs', d, ['--verify']);
}, { code: 1, match: /the trail has 3 lines but 5 were written: the newest 2 were removed/ });
await check('audit: --retention alone is a dry run and deletes nothing', async () => {
  const d = await written(); chats(d); const r = await script('audit.mjs', d, ['--retention']);
  return { code: r.code, out: `${r.out}left=${left(d)}` };
}, { code: 0, match: [/would delete chat transcripts older than 30 days .*find data\/chats/, /dry run: nothing deleted/, /left=c1\.json,c2\.json,c3\.json,c4\.json,c5\.json,c6\.json/] });
await check('audit: --retention --apply runs the real delete: the expired files are gone, the rest kept, and it is logged', async () => {
  const d = await written(); chats(d);
  const r = await script('audit.mjs', d, ['--retention', '--apply']);
  const v = await script('audit.mjs', d, ['--verify']);
  const last = JSON.parse(trail(d).pop());
  const ops = readFileSync(path.join(d, 'logs/ops.jsonl'), 'utf8');
  return { code: r.code, out: `${r.out}left=${left(d)} ${v.out} last=${last.who}/${last.what}/${last.record}/${last.detail.count}/${last.why} ops=${ops}` };
}, { code: 0, match: [/deleted 3 chat transcripts older than 30 days: data\/chats\/c[123]\.json/, /left=c4\.json,c5\.json,c6\.json/, /the chain is intact: 6 lines/, /last=retention\/delete\/chat transcripts\/3\/older than 30 days; data owner: Maria \(operations lead\)/, /"type":"retention","kind":"chat transcripts","ok":true,"count":3/] });
await check('audit: a delete command that fails is red, and the failure is in the trail', async () => {
  const d = await written({ ...CFG, kinds: [{ kind: 'chat transcripts', days: 30, delete: 'node -e "console.error(\'bucket locked\'); process.exit(4)"' }] });
  const r = await script('audit.mjs', d, ['--retention', '--apply']);
  return { code: r.code, out: `${r.out}last=${JSON.parse(trail(d).pop()).what}` };
}, { code: 1, match: [/deleting chat transcripts failed \(exit 4\): bucket locked/, /1 of 1 deletion failed: that data is kept past its retention/, /last=delete-failed/] });
await check('audit: the bare check is red while retention has never run', async () => script('audit.mjs', await written()), { code: 1, match: [/data owner: Maria .*trail: 5 lines, chain intact/, /chat transcripts: retention has never run/] });
await check('audit: the bare check is fine once retention has run', async () => {
  const d = await written(); chats(d); await script('audit.mjs', d, ['--retention', '--apply']);
  return script('audit.mjs', d);
}, { code: 0, match: [/chat transcripts: kept 30 days; last enforced \d{4}-\d\d-\d\d \(3 deleted\)/, /all well/] });

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `audit: ${bad} of ${ran} red${sk}` : `audit: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
