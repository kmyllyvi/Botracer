#!/usr/bin/env node
// Proof for the part `surfaces` (Build): surfaces.mjs on its three kinds, scripts, saas and lowcode. Each case
// builds a throw-away repo in a temp folder (real files, real child processes, real scripts run through the wrapper;
// the watchdog is the shipped one) and runs the shipped copy from template/harness/bin/ there. No port needed.
//   node harness/test/parts/surfaces.mjs [filter]
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0, skipped = 0;

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-surfaces-'));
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
const file = (d, f) => (existsSync(path.join(d, f)) ? readFileSync(path.join(d, f), 'utf8') : '');
const log = (d) => file(d, 'logs/ops.jsonl').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const ago = (h) => new Date(Date.now() - h * 36e5).toISOString();
const surf = (s, extra = {}) => repo({ 'harness/ops.json': { log: 'logs/ops.jsonl' }, 'harness/surfaces.json': { surfaces: [].concat(s) }, ...extra });
const run = (helper, h, outcome = 'done', why = 'exit 0 in 1s') => `${JSON.stringify({ time: ago(h), type: 'run', helper, run: `${helper}-1`, event: 'end', outcome, why })}\n`;

await check('surfaces: no settings is red, saying what to write', () => script('surfaces.mjs', repo()), { code: 1, match: /no surfaces: write harness\/surfaces\.json/ });
await check('surfaces: an unknown kind is red', () => script('surfaces.mjs', surf({ name: 'X', kind: 'excel' })), { code: 1, match: /kind "excel" is not one of scripts, saas, lowcode/ });

// ── scripts: the wrapper ─────────────────────────────────────────────────────
const exportOk = { name: 'Exports', kind: 'scripts', steps: [{ name: 'nightly export', command: 'node -e "console.log(\'exported 312 rows\')"', everyHours: 24 }] };
await check('surfaces scripts: --run runs the step, passes its output, logs a run line the watchdog reads; the check is then well', async () => {
  const d = surf(exportOk);
  const a = await script('surfaces.mjs', d, ['--run', 'nightly export']);
  const b = await script('surfaces.mjs', d);
  const w = await script('watchdog.mjs', d);
  const L = log(d).filter((e) => e.type === 'run');
  return { code: b.code, out: `${a.out}${b.out}${w.out}runs=${L.map((e) => `${e.helper}/${e.event}/${e.outcome || ''}`).join(' ')} why=${L[1]?.why}` };
}, { code: 0, match: [/exported 312 rows/, /nightly export: done \(exit 0 in \d+s\); logged/, /Exports \(scripts\): all well: nightly export ran/, /watchdog: all quiet: 1 runs/, /runs=script-nightly-export\/start\/ script-nightly-export\/end\/done why=exit 0 in \d+s/] });
await check('surfaces scripts: a failing script keeps its exit code, is logged failed, and the check is red with its message', async () => {
  const d = surf({ name: 'Exports', kind: 'scripts', steps: [{ name: 'nightly export', command: 'node -e "console.error(\'disk full\'); process.exit(3)"' }] });
  const a = await script('surfaces.mjs', d, ['--run', 'nightly export']); const b = await script('surfaces.mjs', d);
  return { code: a.code === 3 ? b.code : `wrapper exit ${a.code}`, out: a.out + b.out };
}, { code: 1, match: [/nightly export: failed \(exit 3 after \d+s: disk full\)/, /nightly export failed on its last run .*: exit 3 after \d+s: disk full/] });
await check('surfaces scripts: a command given after -- is run in place of the settings one', async () => {
  const d = surf(exportOk); return script('surfaces.mjs', d, ['--run', 'nightly export', '--', 'node', '-e', '"console.log(42)"']);
}, { code: 0, match: [/^42$/m, /nightly export: done/] });
await check('surfaces scripts: a step never run through the wrapper is red', () => script('surfaces.mjs', surf(exportOk)), { code: 1, match: /nightly export has never run through the wrapper/ });
await check('surfaces scripts: a step that last ran longer ago than its interval is red', () => script('surfaces.mjs', surf(exportOk, { 'logs/ops.jsonl': run('script-nightly-export', 30) })), { code: 1, match: /nightly export last ran 30h ago; it should run every 24h/ });
await check('surfaces scripts: --run of a step not listed is red and runs nothing', async () => {
  const d = surf(exportOk); const r = await script('surfaces.mjs', d, ['--run', 'weekly purge']);
  return { code: r.code, out: `${r.out}log=${log(d).length}` };
}, { code: 1, match: [/no step "weekly purge"/, /log=0/] });

// ── saas: a dated checklist plus outside checks ──────────────────────────────
const billing = (lines, checks = []) => surf({ name: 'Billing', kind: 'saas', checklist: 'harness/surfaces/billing.md', checks }, { 'harness/surfaces/billing.md': `# Billing\n\n${lines.join('\n')}\n` });
await check('surfaces saas: items done within their interval are well', () => script('surfaces.mjs', billing([`- [x] Reconcile payouts | every 7 days | done ${day(3)} by Ana`, `- [x] Chase unpaid invoices | every 30 days | done ${day(29)}`])), { code: 0, match: new RegExp(`Billing \\(saas\\): all well: "Reconcile payouts" done ${day(3)}; "Chase unpaid invoices" done ${day(29)}`) });
await check('surfaces saas: an overdue item is red with its last date', () => script('surfaces.mjs', billing([`- [x] Reconcile payouts | every 7 days | done ${day(9)} by Ana`])), { code: 1, match: new RegExp(`"Reconcile payouts" is overdue: last done ${day(9)}, 9 days ago; it is due every 7 days`) });
await check('surfaces saas: an item never ticked and one with no interval are red', () => script('surfaces.mjs', billing(['- [ ] Reconcile payouts | every 7 days', '- [ ] Export the ledger'])), { code: 1, match: [/"Reconcile payouts" has never been ticked done/, /"Export the ledger" has no interval/] });
await check('surfaces saas: --tick dates the item today and the check turns well', async () => {
  const d = billing([`- [x] Reconcile payouts | every 7 days | done ${day(9)}`]);
  const a = await script('surfaces.mjs', d, ['--tick', 'reconcile payouts', '--by', 'Ana']); const b = await script('surfaces.mjs', d);
  return { code: b.code, out: `${a.out}${b.out}${file(d, 'harness/surfaces/billing.md')}` };
}, { code: 0, match: [new RegExp(`ticked "Reconcile payouts" done ${day(0)} by Ana`), new RegExp(`- \\[x\\] Reconcile payouts \\| every 7 days \\| done ${day(0)} by Ana`), /all well/] });
await check('surfaces saas: a failing outside check is red, a passing one is well', () => script('surfaces.mjs', billing([`- [x] Reconcile payouts | every 7 days | done ${day(1)}`], [{ name: 'payout export readable', command: 'node -e "console.log(\'ok\')"' }, { name: 'no unpaid invoice older than 30 days', command: 'node -e "console.log(\'2 unpaid: INV-88, INV-91\'); process.exit(1)"' }])), { code: 1, match: [/the outside check "no unpaid invoice older than 30 days" failed \(exit 1\): 2 unpaid: INV-88, INV-91/], not: /payout export readable" failed/ });
await check('surfaces saas: a missing checklist is red', () => script('surfaces.mjs', surf({ name: 'Billing', kind: 'saas', checklist: 'harness/surfaces/billing.md' })), { code: 1, match: /its checklist harness\/surfaces\/billing\.md does not exist/ });

// ── lowcode: an exported flow ────────────────────────────────────────────────
const n8n = (over = {}) => ({
  name: 'Onboarding', nodes: [
    { name: 'New signup', type: 'n8n-nodes-base.webhook', notes: 'owner: Ana' },
    { name: 'Send welcome mail', type: 'n8n-nodes-base.emailSend', onError: 'continueErrorOutput' },
    { name: 'Tell the team', type: 'n8n-nodes-base.slack', notes: 'owner: Ben' },
    { name: 'Note', type: 'n8n-nodes-base.stickyNote' },
  ],
  connections: { 'New signup': { main: [[{ node: 'Send welcome mail', type: 'main', index: 0 }]] }, 'Send welcome mail': { main: [[], [{ node: 'Tell the team', type: 'main', index: 0 }]] } },
  settings: {}, ...over,
});
const flow = (f, owners = {}) => surf({ name: 'Onboarding', kind: 'lowcode', flow: 'flows/onboarding.json', owners }, { 'flows/onboarding.json': f });
await check('surfaces lowcode: an n8n flow with owners and an error workflow is well', () => script('surfaces.mjs', flow(n8n({ settings: { errorWorkflow: '17' } }), { 'Send welcome mail': 'Ana' })), { code: 0, match: /Onboarding \(lowcode\): all well: New signup: Ana, errors to the error workflow; Send welcome mail: Ana, errors to its error output; Tell the team: Ben, errors to the error workflow/, not: /Note/ });
await check('surfaces lowcode: a step with no owner and steps with no error path are red, by name', () => script('surfaces.mjs', flow(n8n())), { code: 1, match: [/step "Send welcome mail" has no owner/, /step "New signup" has no error path/, /step "Tell the team" has no error path/], not: [/"Send welcome mail" has no error path/, /"Note"/] });
await check('surfaces lowcode: "continue on error" with nowhere to go is named as silent', () => {
  const f = n8n({ settings: {} }); f.nodes[2].onError = 'continueRegularOutput';
  return script('surfaces.mjs', flow(f));
}, { code: 1, match: /step "Tell the team" has no error path: it continues on error, so a failure passes silently/ });
await check('surfaces lowcode: an error output that leads nowhere is not an error path', () => {
  const f = n8n({ settings: {} }); f.connections['Send welcome mail'].main[1] = [];
  return script('surfaces.mjs', flow(f, { 'Send welcome mail': 'Ana' }));
}, { code: 1, match: /step "Send welcome mail" has no error path/ });
await check('surfaces lowcode: a plain steps export is read too', () => script('surfaces.mjs', flow({ steps: [{ name: 'Create invoice', owner: 'Ana', onError: 'email Ana' }, { name: 'Post to ledger', onError: '' }] }, { 'Post to ledger': 'Ben' })), { code: 1, match: [/step "Post to ledger" has no error path/], not: /Create invoice" has/ });
await check('surfaces lowcode: a missing export is red', () => script('surfaces.mjs', surf({ name: 'Onboarding', kind: 'lowcode', flow: 'flows/none.json' })), { code: 1, match: /its flow flows\/none\.json is missing or not JSON/ });

await check('surfaces: each surface\'s check is logged for the weekly report', async () => {
  const d = flow(n8n({ settings: { errorWorkflow: '17' } }), { 'Send welcome mail': 'Ana' }); await script('surfaces.mjs', d);
  return { code: 0, out: JSON.stringify(log(d).filter((e) => e.type === 'surface')) };
}, { code: 0, match: /"type":"surface","surface":"Onboarding","kind":"lowcode","ok":true,"faults":\[\]/ });

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `surfaces: ${bad} of ${ran} red${sk}` : `surfaces: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
