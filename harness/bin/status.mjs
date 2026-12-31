#!/usr/bin/env node
// Status ledger (INSTALL.md Step 2, item 4). Measures the repo, never asserts.
//   node harness/bin/status.mjs                 print the row
//   node harness/bin/status.mjs --record <event> append it to STATUS.md and print it
//   … --minutes <n>                             also record n minutes of your time (harness/time.jsonl)
//   node harness/bin/status.mjs --json          print the row as one JSON object
// A report, not a gate: exits 0 once it has measured, whatever it finds.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { open as openBacklog } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const rel = (...p) => path.join(ROOT, ...p);
const read = (p) => (existsSync(rel(p)) ? readFileSync(rel(p), 'utf8') : null);

const COLUMNS = ['date (UTC)', 'event', 'code', 'gates', 'hook', 'ci', 'rules', 'cases confirmed',
  'cases draft', 'backlog open', 'backlog done', 'setup open', 'lessons', 'decisions open',
  'intent built', 'model calls', 'run signs', 'alert route', 'cost lines', 'autonomy',
  'loop merged', 'verdict'];

// Skipped when walking: git internals, dependencies, and ignored or generated folders.
const SKIP = new Set(['.git', 'node_modules', 'private', '.venv', '__pycache__', '.playwright-mcp',
  'preview', 'component-map', 'Competition and refs']);
const SOURCE = /\.(mjs|js|ts|sh|py)$/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = path.join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (SOURCE.test(name)) out.push(path.relative(ROOT, p));
  }
  return out;
}

// Tests: the eval suite, the sim fixtures (they test the installer), and *.test.* files.
const isTest = (f) => f.startsWith('eval/tests/') || f.startsWith('sim/fixtures/') || /\.test\./.test(f);

// Tracked files when the repo is in git (S7-1): the folder walk also counted the copies under
// .worktrees/ and anything untracked, so a worktree and its checkout gave different figures.
function tracked() {
  const r = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) return null;
  return r.stdout.split('\0').filter((f) => f && SOURCE.test(f) && !f.split('/').some((d) => SKIP.has(d)) && existsSync(rel(f)));
}

function code() {
  const files = tracked() ?? walk(ROOT);
  if (!files.length) return 'none';
  const tests = files.filter(isTest).length;
  return `${files.length - tests} source, ${tests} test`;
}

const GATE_NAMES = ['check.mjs', 'tripwire.mjs', 'replay.mjs', 'ratchet.mjs'];
function gates() {
  // fullChecks: "develop" (autonomy.json; Kimmo, 2026-12-14): a status row doesn't run the four gates (about 7
  // minutes after every item); --gates runs them anyway.
  let fc = ''; try { fc = JSON.parse(readFileSync(rel('harness/autonomy.json'), 'utf8')).fullChecks; } catch { /* none */ }
  if (fc === 'develop' && !process.argv.includes('--gates')) return 'not run (fullChecks: develop)';
  const dir = rel('harness/bin');
  if (!existsSync(dir)) return 'none';
  const found = readdirSync(dir).filter((f) => GATE_NAMES.includes(f) || /^approval-check-.+\.mjs$/.test(f));
  if (!found.length) return 'none';
  let green = 0;
  for (const g of found) {
    const r = spawnSync(process.execPath, [path.join('harness/bin', g)], { cwd: ROOT, stdio: 'ignore' });
    if (r.status === 0) green++;
  }
  return `${green} of ${found.length} green`;
}

function hook() {
  try {
    const v = execFileSync('git', ['config', 'core.hooksPath'], { cwd: ROOT, encoding: 'utf8' }).trim();
    return v ? `on (${v})` : 'off';
  } catch { return 'off'; }
}

function ci() {
  const dir = rel('.github/workflows');
  const has = existsSync(dir) && readdirSync(dir).some((f) => /\.ya?ml$/.test(f));
  if (!has) return 'none';
  try {
    const remotes = execFileSync('git', ['remote'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').filter(Boolean);
    return remotes.length ? `workflow, remote ${remotes[0]}` : 'workflow, no remote';
  } catch { return 'workflow, no remote'; }
}

function rules() {
  const a = read('AGENTS.md');
  if (!a) return 'none';
  return a.includes('BEGIN:harness') ? 'AGENTS.md (harness block)' : 'AGENTS.md (no harness block)';
}

function cases() {
  const count = (d) => (existsSync(rel(d)) ? readdirSync(rel(d)).filter((f) => f.endsWith('.json')) : []);
  const confirmed = count('harness/cases').filter((f) => {
    try { return Boolean(JSON.parse(read(`harness/cases/${f}`)).confirmedBy); } catch { return false; }
  }).length;
  const drafts = existsSync(rel('harness/cases/drafts')) ? count('harness/cases/drafts').length : null;
  return [existsSync(rel('harness/cases')) ? String(confirmed) : 'none', drafts === null ? 'none' : String(drafts)];
}

// Brownfield (N125 c): backlog columns read n/a unless the install wrote harness/backlog.md.
function backlog() {
  const b = openBacklog(ROOT, { backlog: 'harness/backlog.md' }).text();   // through the door (H13), this file only
  if (!b) return ['n/a', 'n/a'];
  const kinds = { build: /^- \[[ x]\] B-/, harden: /^- \[[ x]\] (H|E)-/, decide: /^- \[[ x]\] D-/ };
  const tally = (done) => Object.entries(kinds).map(([k, re]) =>
    `${k} ${b.split('\n').filter((l) => re.test(l) && l.startsWith(done ? '- [x]' : '- [ ]')).length}`).join(', ');
  return [tally(false), tally(true)];
}

function setupOpen() {
  const r = read('harness/RUNBOOK.md');
  if (!r) return 'none';
  const m = r.split(/^# Finish setup\s*$/m)[1];
  if (!m) return '0';
  const section = m.split(/^# /m)[0];
  return String(section.split('\n').filter((l) => /^- \[ \]/.test(l)).length);
}

// The installed ledger is harness/LESSONS.md; before the install, the catalogue seed is read.
function lessons() {
  const raw = read('harness/LESSONS.md') ?? read('constitution/LESSONS.md');
  if (!raw) return 'none';
  const l = raw.replace(/^```[\s\S]*?^```/gm, ''); // the format example is not an entry
  const entries = l.split(/^## /m).slice(1).filter((e) => /\*\*Rule:\*\*/.test(e) && !/^Format/.test(e));
  const gated = entries.filter((e) => /\*\*Gate:\*\*/.test(e) && !/\*\*Gate:\*\*\s*none\b/i.test(e)).length;
  return `${entries.length} (${gated} gated)`;
}

// Open decisions: entries without a decision, and accepted risks without a revisit date.
function decisionsOpen() {
  const d = read('harness/DECISIONS.md');
  if (!d) return 'none';
  const open = d.split(/^## /m).slice(1).filter((e) => /\*\*Decision:\*\*\s*(not decided|$)/im.test(e)
    || (/accept the risk/i.test(e) && !/\*\*Revisit:\*\*\s*\d{4}-\d{2}-\d{2}/.test(e)))
    .map((e) => e.split('\n')[0].trim());
  return open.length ? `${open.length} (${open.join(', ')})` : '0';
}

function intentBuilt() { return read('harness/intent.md') ? '0 of n' : 'n/a'; }

// Model calls: places in the code that start a model (the headless agent CLI).
function modelCalls() {
  const n = walk(ROOT).filter((f) => !isTest(f))
    .reduce((acc, f) => acc + (readFileSync(rel(f), 'utf8').match(/\bclaude -p\b/g) ?? []).length, 0);
  return n ? String(n) : 'none';
}

function opsLog() { return read('logs/ops.jsonl'); }
function runSigns() { const o = opsLog(); return o ? String(o.trim().split('\n').length) : 'none'; }
function costLines() {
  const o = opsLog(); if (!o) return 'none';
  return String(o.split('\n').filter((l) => /"cost/.test(l)).length);
}

// Read from harness/ops.json, never from prose (the runbook mentions webhooks it doesn't use).
function alertRoute() {
  const o = read('harness/ops.json');
  if (!o) return 'none';
  try {
    const j = JSON.parse(o);
    if (!j.route || j.route === 'stderr') return 'stderr';
    return `${j.route}, ${j.testedOn ? `tested ${j.testedOn}` : 'untested'}`;
  } catch { return 'none'; }
}

function autonomy() {
  const a = read('harness/autonomy.json');
  if (!a) return 'off';
  try {
    const j = JSON.parse(a);
    return j.level ? `level ${j.level}${j.paused ? ', paused' : ''}` : 'off';
  } catch { return 'off'; }
}

function loopMerged() {
  try {
    const log = execFileSync('git', ['log', '--format=%s%n%b'], { cwd: ROOT, encoding: 'utf8' });
    const done = (log.match(/^loop: done/gm) ?? []).length;
    const parked = (log.match(/^loop: parked/gm) ?? []).length;
    return `${done} (${parked} parked)`;
  } catch { return '0 (0 parked)'; }
}

function verdict() {
  const m = read('harness/METRICS.md');
  if (!m) return 'none';
  const line = m.split('\n').find((l) => /^\*\*Verdict:?\*\*/i.test(l) || /^Verdict:/i.test(l));
  return line ? line.replace(/\*\*/g, '').replace(/^Verdict:\s*/i, '').trim() : 'none';
}

function measure(event) {
  const [casesConfirmed, casesDraft] = cases();
  const [bOpen, bDone] = backlog();
  const date = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const values = [date, event, code(), gates(), hook(), ci(), rules(), casesConfirmed, casesDraft,
    bOpen, bDone, setupOpen(), lessons(), decisionsOpen(), intentBuilt(), modelCalls(), runSigns(),
    alertRoute(), costLines(), autonomy(), loopMerged(), verdict()];
  return Object.fromEntries(COLUMNS.map((c, i) => [c, values[i]]));
}

const args = process.argv.slice(2);
const recordAt = args.indexOf('--record');
const event = recordAt >= 0 ? args[recordAt + 1] : 'measured';
if (recordAt >= 0 && !event) { console.error('usage: status.mjs --record <event>'); process.exit(1); }
// A person's own time on this event (CONSOLE-2): kept in harness/time.jsonl, with no name.
const minAt = args.indexOf('--minutes');
if (minAt >= 0) {
  const m = Number(args[minAt + 1]);
  if (recordAt < 0 || !(m > 0)) { console.error('usage: status.mjs --record <event> --minutes <n>'); process.exit(1); }
  const { recordPerson } = await import('./effort.mjs');
  recordPerson(ROOT, m, event, 'status');
}
const row = measure(event);

if (args.includes('--json')) { console.log(JSON.stringify(row)); process.exit(0); }

const line = `| ${COLUMNS.map((c) => row[c]).join(' | ')} |`;
if (recordAt >= 0) {
  const file = rel('STATUS.md');
  if (!existsSync(file)) {
    writeFileSync(file, '# Status\n\n> Generated by `harness/bin/status.mjs --record <event>`. Never edit by hand.\n'
      + '> One row per recorded event. Times are UTC.\n\n'
      + `| ${COLUMNS.join(' | ')} |\n|${COLUMNS.map(() => '---').join('|')}|\n`);
  }
  appendFileSync(file, `${line}\n`);
}
console.log(line);
