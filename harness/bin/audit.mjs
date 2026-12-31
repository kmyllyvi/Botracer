#!/usr/bin/env node
// Audit trail and retention (Core module, card `audit`; INSTALL.md G14, row K). The product writes
// who did what to which record, and why, with src/ops/audit.mjs, hash-chained. This script checks the
// chain, and enforces retention: each kind of personal data is deleted when it is older than its
// days, by a command that really deletes it, and every deletion is itself written to the trail.
// Shipped as it is; Node only.
//   node harness/bin/audit.mjs                      settings, the chain, and when retention last ran
//   node harness/bin/audit.mjs --verify             the chain only: red on the first edited or removed line
//   node harness/bin/audit.mjs --retention          a dry run: what each delete command would be
//   node harness/bin/audit.mjs --retention --apply  run the deletes (daily, from a schedule)
// Settings: harness/audit.json:
//   owner:  "Name"         the data owner, a named person who answers for this data (required)
//   log:    "logs/audit.jsonl"   the trail (AUDIT_LOG overrides it)
//   everyDays: 1           retention must have run at least this often
//   kinds:  [{ kind: "chat transcripts", days: 30,
//              delete: "find data/chats -type f -mtime +$RETENTION_DAYS -print -delete" }]
//           each delete command runs from the repo root with RETENTION_DAYS and RETENTION_CUTOFF
//           (ISO time) set, deletes what is older, prints one line per thing deleted, exits 0.
// Red when no data owner is named, no kind is listed, or a kind has no days or no delete command:
// retention that is only written down isn't enforced. Each deletion goes to the trail (who
// "retention", what "delete", record = the kind, with the count) and to the run log as type "retention".
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`audit: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const cfg = readJson('harness/audit.json');
if (!cfg) die('no audit settings: add harness/audit.json with the data owner and each kind of personal data (INSTALL.md G14)');
const TRAIL = process.env.AUDIT_LOG ? path.resolve(ROOT, process.env.AUDIT_LOG) : path.resolve(ROOT, cfg.log || 'logs/audit.jsonl');
const ops = readJson('harness/ops.json') || {};
const OPS = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : path.resolve(ROOT, ops.log || 'logs/ops.jsonl');
const hashOf = (line) => { const { hash, ...rest } = line; return createHash('sha256').update(JSON.stringify(rest)).digest('hex'); };
const scrub = (t) => String(t).replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]').replace(/(?<![\w.])\+?\d[\d ().-]{5,}\d(?![\w])/g, (m) => ((m.match(/\d/g) || []).length >= 7 ? '[phone]' : m));

// ── The chain ────────────────────────────────────────────────────────────────
function verify() {
  if (!existsSync(TRAIL)) return { ok: true, count: 0, lines: [], note: 'no trail yet: nothing has been audited' };
  const raw = readFileSync(TRAIL, 'utf8').split('\n');
  if (raw[raw.length - 1] === '') raw.pop();
  let prev = '0';
  const lines = [];
  for (let i = 0; i < raw.length; i++) {
    const n = i + 1;
    let l;
    try { l = JSON.parse(raw[i]); } catch { return { ok: false, why: `line ${n} is not a whole line (it was cut or edited)` }; }
    if (l.prev !== prev) return { ok: false, why: `line ${n} does not follow the line before it: a line before it was removed or changed` };
    if (hashOf(l) !== l.hash) return { ok: false, why: `line ${n} was edited after it was written` };
    prev = l.hash; lines.push(l);
  }
  let head = null;
  try { head = JSON.parse(readFileSync(`${TRAIL}.head`, 'utf8')); } catch { /* none */ }
  if (head && (head.count !== lines.length || head.hash !== prev)) {
    return { ok: false, why: head.count > lines.length ? `the trail has ${lines.length} lines but ${head.count} were written: the newest ${head.count - lines.length} were removed` : `the trail's end doesn't match its head (${path.basename(TRAIL)}.head): lines were added around audit.mjs` };
  }
  if (!head && lines.length) return { ok: false, why: `${path.basename(TRAIL)}.head is missing: the newest lines can't be checked (was it deleted?)` };
  return { ok: true, count: lines.length, lines };
}
const writeTrail = (e) => {
  mkdirSync(path.dirname(TRAIL), { recursive: true });
  let head = null;
  try { head = JSON.parse(readFileSync(`${TRAIL}.head`, 'utf8')); } catch { /* none */ }
  const v = head ? null : verify();
  const count = head ? head.count : v.count;
  const prev = head ? head.hash : (v.lines.length ? v.lines[v.lines.length - 1].hash : '0');
  const line = { time: new Date().toISOString(), ...e, prev };
  line.hash = hashOf(line);
  appendFileSync(TRAIL, `${JSON.stringify(line)}\n`);
  writeFileSync(`${TRAIL}.head`, `${JSON.stringify({ count: count + 1, hash: line.hash })}\n`);
};
const writeOps = (e) => { mkdirSync(path.dirname(OPS), { recursive: true }); appendFileSync(OPS, `${JSON.stringify({ time: new Date().toISOString(), ...e })}\n`); };

if (args.includes('--verify')) {
  const v = verify();
  if (!v.ok) die(`the audit trail was changed: ${v.why}`);
  say(v.note || `the chain is intact: ${v.count} line${v.count === 1 ? '' : 's'}, none edited or removed`);
  process.exit(0);
}

// ── The settings ─────────────────────────────────────────────────────────────
const problems = [];
if (!String(cfg.owner || '').trim()) problems.push('no data owner is named: write the person who answers for this data as "owner" in harness/audit.json');
const kinds = Array.isArray(cfg.kinds) ? cfg.kinds : [];
if (!kinds.length) problems.push('no kind of personal data is listed: add each one to "kinds" with its retention days and the command that deletes it');
for (const k of kinds) {
  const name = k.kind || '(a kind with no name)';
  if (!(Number(k.days) > 0)) problems.push(`${name}: no retention days`);
  if (!String(k.delete || '').trim()) problems.push(`${name}: no deletion command, so its retention is only written down`);
}
if (problems.length) { for (const p of problems) say(`RED: ${p}`); die(`${problems.length} thing${problems.length === 1 ? '' : 's'} to fix in harness/audit.json`); }

// ── Retention ────────────────────────────────────────────────────────────────
if (args.includes('--retention')) {
  const apply = args.includes('--apply');
  let failed = 0;
  for (const k of kinds) {
    const cutoff = new Date(Date.now() - Number(k.days) * 864e5).toISOString();
    if (!apply) { say(`would delete ${k.kind} older than ${k.days} days (before ${cutoff.slice(0, 10)}): ${k.delete}`); continue; }
    const p = spawnSync(k.delete, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: 30 * 60e3, env: { ...process.env, RETENTION_DAYS: String(k.days), RETENTION_CUTOFF: cutoff } });
    const gone = (p.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    const ok = p.status === 0;
    const why = `older than ${k.days} days; data owner: ${cfg.owner}`;
    const sample = gone.slice(0, 5).map(scrub);
    if (ok) {
      writeTrail({ who: 'retention', what: 'delete', record: k.kind, why, detail: { count: gone.length, sample } });
      writeOps({ type: 'retention', kind: k.kind, ok: true, count: gone.length });
      say(`deleted ${gone.length} ${k.kind} older than ${k.days} days${sample.length ? `: ${sample.join(', ')}${gone.length > 5 ? ', …' : ''}` : ''}`);
    } else {
      failed++;
      const tail = scrub(`${p.stderr || ''}`.trim().split('\n').slice(-2).join(' / '));
      writeTrail({ who: 'retention', what: 'delete-failed', record: k.kind, why, detail: { exit: p.status, note: tail.slice(0, 300) } });
      writeOps({ type: 'retention', kind: k.kind, ok: false, note: tail.slice(0, 300) });
      say(`RED: deleting ${k.kind} failed (${p.error ? p.error.code : `exit ${p.status}`}): ${tail}`);
    }
  }
  if (!apply) { say('dry run: nothing deleted (--apply deletes)'); process.exit(0); }
  if (failed) die(`${failed} of ${kinds.length} deletion${kinds.length === 1 ? '' : 's'} failed: that data is kept past its retention`);
  say(`retention enforced for ${kinds.length} kind${kinds.length === 1 ? '' : 's'} (data owner: ${cfg.owner})`);
  process.exit(0);
}

// ── The bare run: the chain, and whether retention keeps running ─────────────
const v = verify();
if (!v.ok) die(`the audit trail was changed: ${v.why}`);
say(`data owner: ${cfg.owner}; trail: ${v.count} line${v.count === 1 ? '' : 's'}, chain intact`);
const every = Number(cfg.everyDays) || 1;
const late = [];
for (const k of kinds) {
  const last = [...v.lines].reverse().find((l) => l.who === 'retention' && l.what === 'delete' && l.record === k.kind);
  if (!last) late.push(`${k.kind}: retention has never run (audit.mjs --retention --apply, from a daily schedule)`);
  else if (Date.now() - Date.parse(last.time) > (every + 1) * 864e5) late.push(`${k.kind}: retention last ran ${last.time.slice(0, 10)}; it should run every ${every} day${every === 1 ? '' : 's'}`);
  else say(`${k.kind}: kept ${k.days} days; last enforced ${last.time.slice(0, 10)} (${last.detail?.count ?? 0} deleted)`);
}
if (late.length) { for (const l of late) say(`RED: ${l}`); process.exit(1); }
say('all well');
