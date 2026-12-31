// Measures the repo and prints one status row. A report, not a gate: exits 0 once it has measured.
//   node harness/bin/status.mjs                 print the row
//   node harness/bin/status.mjs --json          print the row as one JSON object (for measure.mjs)
//   node harness/bin/status.mjs --record "<event>"   also append it to STATUS.md
import { existsSync, readFileSync, appendFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, loadCases } from './cases.mjs';
import { sourceFiles, scan, MODEL_SIGNS, runSigns, DECISIONS } from './signs.mjs';

const COLUMNS = ['date (UTC)', 'event', 'code', 'gates', 'hook', 'ci', 'rules', 'cases confirmed', 'cases draft',
  'backlog open', 'backlog done', 'setup open', 'lessons', 'decisions open', 'intent built', 'model calls',
  'run signs', 'alert route', 'cost lines', 'autonomy', 'loop merged', 'verdict'];

const args = process.argv.slice(2);
const recIdx = args.indexOf('--record');
const event = recIdx >= 0 ? args[recIdx + 1] : '(not recorded)';
if (recIdx >= 0 && !event) { console.error('--record needs an event name'); process.exit(1); }

const read = (p) => (existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p), 'utf8') : null);
const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' });

function choices() {
  try { return JSON.parse(read('harness/choices.json')); } catch { return null; }
}
const ch = choices();
const backlogPath = ch?.modules?.intake?.backlog?.files?.backlog ?? 'backlog.md';
const intentPath = ch?.modules?.intake?.backlog?.files?.intent ?? 'intent.md';

// code: walk the filesystem, not git
function code() {
  const all = [];
  (function walk(d) {
    for (const n of readdirSync(d, { withFileTypes: true })) {
      if (n.isDirectory()) { if (!['.git', 'node_modules', 'harness', 'logs', 'reports'].includes(n.name)) walk(join(d, n.name)); }
      else all.push(n.name);
    }
  })(ROOT);
  const tests = all.filter((n) => /\.(test|spec)\.(m?js|ts)$/.test(n)).length;
  const src = sourceFiles().length;
  return src + tests === 0 ? 'none' : `${src} source, ${tests} test`;
}

// gates: run each one that exists; warnings from tripwire output
function gates() {
  const bin = join(ROOT, 'harness', 'bin');
  const names = ['check.mjs', 'tripwire.mjs', 'replay.mjs', 'ratchet.mjs',
    ...(existsSync(bin) ? readdirSync(bin).filter((f) => /^approval-check-.+\.mjs$/.test(f)) : [])];
  const present = names.filter((n) => existsSync(join(bin, n)));
  if (!present.length) return { cell: 'none', warnings: 0 };
  let green = 0; let warnings = 0;
  for (const n of present) {
    const r = spawnSync(process.execPath, [join('harness', 'bin', n)], { cwd: ROOT, encoding: 'utf8' });
    if (r.status === 0) green++;
    if (n === 'tripwire.mjs') warnings = (r.stdout.match(/^WARN /gm) || []).length;
  }
  return { cell: `${green} of ${present.length} green${warnings ? ` (${warnings} warnings)` : ''}`, warnings };
}

function hook() {
  const r = git('config', '--get', 'core.hooksPath');
  return r.status === 0 && r.stdout.trim() ? `on (${r.stdout.trim()})` : 'off';
}

function ci() {
  const wf = join(ROOT, '.github', 'workflows');
  if (!existsSync(wf) || !readdirSync(wf).length) return 'none';
  const remote = git('remote').stdout.trim().split('\n').filter(Boolean)[0];
  return remote ? `workflow, remote ${remote}` : 'workflow, no remote';
}

function rules() {
  const parts = [];
  const a = read('AGENTS.md');
  if (a) parts.push(a.includes('BEGIN:harness') ? 'AGENTS.md (harness block)' : 'AGENTS.md (no harness block)');
  if (existsSync(join(ROOT, 'harness', 'agents-block.md'))) parts.push('harness/agents-block.md (read by no agent)');
  return parts.length ? parts.join('; ') : 'none';
}

function items(text, section) {
  // count ## [ ] / ## [x] / ### headings by kind letter
  const out = { open: {}, done: {} };
  for (const m of text.matchAll(/^#{2,3} \[( |x)\] ([A-Z])-?[A-Za-z0-9]*?\d+\./gm)) {
    const bucket = m[1] === 'x' ? out.done : out.open;
    bucket[m[2]] = (bucket[m[2]] || 0) + 1;
  }
  return out;
}
function backlog() {
  const t = read(backlogPath);
  if (t == null) return { open: 'n/a', done: 'n/a', text: null };
  const c = items(t);
  const fmt = (b) => `build ${b.B || 0}, harden ${(b.H || 0) + (b.E || 0)}, decide ${b.D || 0}`;
  return { open: fmt(c.open), done: fmt(c.done), text: t, counts: c };
}
function setupOpen(bl) {
  const t = bl.text ?? read('harness/RUNBOOK.md');
  if (t == null) return 'none';
  const start = t.search(/^# Finish setup\s*$/m);
  if (start < 0) return 'none';
  const rest = t.slice(start).split('\n').slice(1).join('\n');
  const end = rest.search(/^# /m);
  const section = end < 0 ? rest : rest.slice(0, end);
  return String((section.match(/^- \[ \]/gm) || []).length);
}

function lessons() {
  const t = read('harness/LESSONS.md');
  if (t == null) return 'none';
  const rows = t.split('\n').filter((l) => /^\|\s*\d{4}-\d{2}-\d{2}/.test(l));
  const gated = rows.filter((l) => !/no gate yet\s*\|\s*$/.test(l)).length;
  return `${rows.length} (${gated} gated)`;
}

function decisionsOpen() {
  const open = [];
  for (const [k, d] of Object.entries(DECISIONS)) {
    const v = d.decision;
    if (v === 'not decided') open.push(`${k} row ${d.row} approval`);
    else if (typeof v === 'object' && v.decision === 'accept the risk' && !v.revisit) open.push(`${k} revisit date`);
  }
  return open.length ? `${open.length} (${open.join(', ')})` : '0';
}

function intentBuilt(bl) {
  const t = read(intentPath);
  if (t == null || bl.text == null) return 'n/a';
  const entries = [...t.matchAll(/^#{2,3} (I\d+)\b/gm)].map((m) => m[1]);
  const built = new Set([...bl.text.matchAll(/^#{2,3} \[x\] B\d+\..*\((I\d+)\)/gm)].map((m) => m[1]));
  return `${entries.filter((e) => built.has(e)).length} of ${entries.length}`;
}

function opsLog() {
  let ops = null;
  try { ops = JSON.parse(read('harness/ops.json')); } catch {}
  const p = process.env.OPS_LOG || ops?.log;
  return { ops, file: p ? resolve(ROOT, p) : null };
}
function alertRoute() {
  const { ops } = opsLog();
  if (!ops) return 'none';
  if (ops.route === 'stderr') return 'stderr';
  return ops.testedOn ? `${ops.route}, tested ${ops.testedOn}` : `${ops.route}, untested`;
}
function costLines() {
  const { ops, file } = opsLog();
  if (!ops || !file || !existsSync(file)) return 'none';
  const n = readFileSync(file, 'utf8').split('\n').filter((l) => { try { return JSON.parse(l).type === 'cost'; } catch { return false; } }).length;
  return n ? String(n) : 'none';
}

function autonomy() {
  try {
    const a = JSON.parse(read('harness/autonomy.json'));
    return `level ${a.level}${a.paused ? ', paused' : ''}`;
  } catch { return 'off'; }
}
function loopMerged() {
  if (!existsSync(join(ROOT, 'harness', 'autonomy.json'))) return 'none';
  const log = git('log', '--format=%s').stdout;
  const merged = (log.match(/^loop: done/gm) || []).length;
  const parked = (log.match(/^loop: parked/gm) || []).length;
  return `${merged} (${parked} parked)`;
}

function verdict() {
  const t = read('harness/METRICS.md');
  if (!t) return 'none';
  for (const v of ['nothing to prove yet', 'installed, not yet proven', 'proven']) {
    if (new RegExp(`\\*\\*\\*${v}\\*\\*\\*|verdict[^\\n]*\\b${v}\\b`, 'i').test(t)) return v;
  }
  return 'none';
}

const { confirmed, drafts } = loadCases();
const bl = backlog();
const g = gates();
const row = {
  'date (UTC)': new Date().toISOString().slice(0, 16).replace('T', ' '),
  event,
  code: code(),
  gates: g.cell,
  hook: hook(),
  ci: ci(),
  rules: rules(),
  'cases confirmed': String(confirmed.length),
  'cases draft': existsSync(join(ROOT, 'harness', 'cases', 'drafts')) ? String(drafts.length) : 'none',
  'backlog open': bl.open,
  'backlog done': bl.done,
  'setup open': setupOpen(bl),
  lessons: lessons(),
  'decisions open': decisionsOpen(),
  'intent built': intentBuilt(bl),
  'model calls': (() => { const n = scan(MODEL_SIGNS).length; return n ? String(n) : 'none'; })(),
  'run signs': (() => { const n = runSigns().length; return n ? String(n) : 'none'; })(),
  'alert route': alertRoute(),
  'cost lines': costLines(),
  autonomy: autonomy(),
  'loop merged': loopMerged(),
  verdict: verdict(),
};

const line = `| ${COLUMNS.map((c) => String(row[c]).replace(/\|/g, '/')).join(' | ')} |`;
if (args.includes('--json')) console.log(JSON.stringify(row));
else console.log(line);

if (recIdx >= 0) {
  const file = join(ROOT, 'STATUS.md');
  if (!existsSync(file)) {
    writeFileSync(file, `# Status\n\nGenerated by \`node harness/bin/status.mjs --record "<event>"\`; never edit by hand.\n` +
      `Each row is measured, not asserted. Times are UTC.\n\n| ${COLUMNS.join(' | ')} |\n|${COLUMNS.map(() => '---').join('|')}|\n`);
  }
  appendFileSync(file, `${line}\n`);
}
process.exit(0);
