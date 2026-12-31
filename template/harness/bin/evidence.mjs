#!/usr/bin/env node
// Evidence report (Insight module, card `evidence`). Once a month, before and after: what the work
// cost, what broke, how much a person had to do, what the checks caught, what got past them. Each
// measure says where its numbers came from; a measure nothing records says "not measured", never 0.
// Shipped to installs as it is; Node only.
//   node harness/bin/evidence.mjs [--month YYYY-MM]   last month (default) against the month before;
//                                                     writes harness/dashboard/evidence-YYYY-MM.md and prints it
//   node harness/bin/evidence.mjs --fresh [--days 31] how old the newest report is (KPI evidence-fresh);
//                                                     red when there is none or it is older than --days
// Reads, for both months:
//   the run log (OPS_LOG, else harness/ops.json → log; JSON lines with time and type):
//     type "cost" (costUsd)                 model spend and calls
//     type "error", or any line at level "error" that isn't an alert   errors
//     type "alert"                          alerts, and how many reached a person
//     type "approval" (not skipped; minutes when the line has them)   a person's approvals: manual effort
//     type "gate" { gate, ok, bypassed, falsePositive }  regressions caught, bypasses, false positives
//     type "bypass"                         a check someone went past
//   git history: changes (commits), fix commits, commits that skipped CI ("[skip ci]", "[ci skip]")
//   the backlog (harness/choices.json's path, else backlog.md, harness/backlog.md): test failures
//     filed by test triage (T- items, by the date they were seen)
//   the status ledger (STATUS.md): gates, lessons, backlog open and done, at each month's last row
// A source that has never recorded a kind of thing isn't measuring it: that measure is "not measured".
// A report, not a gate: exit 0 once written, 1 only if it can't read the repo.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { where as backlogWhere } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const say = (s) => console.log(`evidence: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const read = (f) => (existsSync(path.join(ROOT, f)) ? readFileSync(path.join(ROOT, f), 'utf8') : null);
const ops = readJson('harness/ops.json') || {};
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : ops.log ? path.resolve(ROOT, ops.log) : null;
const logLine = (e) => { if (!LOG) return; mkdirSync(path.dirname(LOG), { recursive: true }); appendFileSync(LOG, `${JSON.stringify({ time: new Date().toISOString(), ...e })}\n`); };
const OUT = path.join(ROOT, 'harness/dashboard');

// ── --fresh: the KPI, age of the newest report ─────────────────────────────────
if (args.includes('--fresh')) {
  const max = Number(opt('--days', 31));
  const reports = existsSync(OUT) ? readdirSync(OUT).filter((f) => /^evidence-\d{4}-\d{2}\.md$/.test(f)) : [];
  const written = reports.map((f) => { const m = /^Written (\d{4}-\d{2}-\d{2})/m.exec(readFileSync(path.join(OUT, f), 'utf8')); return { f, at: m && Date.parse(m[1]) }; })
    .filter((r) => Number.isFinite(r.at)).sort((a, b) => b.at - a.at);
  if (!written.length) die('no evidence report yet: run node harness/bin/evidence.mjs');
  const age = Math.floor((Date.parse(new Date().toISOString().slice(0, 10)) - written[0].at) / 864e5);
  say(`KPI evidence-fresh: the newest report (${written[0].f}) is ${age} day${age === 1 ? '' : 's'} old`);
  if (age > max) die(`the newest report is older than ${max} days: run the monthly report`);
  process.exit(0);
}

// ── The two months ─────────────────────────────────────────────────────────────
const lastMonth = () => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); };
const month = opt('--month', lastMonth());
if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) die(`--month wants YYYY-MM, not "${month}"`);
const before = (() => { const d = new Date(`${month}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();
const M = [before, month];
const inMonth = (t, m) => String(t || '').slice(0, 7) === m;

// ── Sources ────────────────────────────────────────────────────────────────────
const log = LOG && existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : null;
const logName = LOG ? path.relative(ROOT, LOG) || LOG : 'harness/ops.json → log';
const git = spawnSync('git', ['log', '--no-merges', '--format=%h%x09%ad%x09%s', '--date=short'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const commits = git.status === 0 ? git.stdout.split('\n').filter(Boolean).map((l) => { const [hash, date, ...s] = l.split('\t'); return { hash, date, subject: s.join('\t') }; }) : null;
const files = readJson('harness/choices.json')?.modules?.intake?.backlog?.files || {};
const backlogFile = backlogWhere(ROOT, files.backlog);
const backlog = backlogFile ? read(backlogFile) : null;
const statusLines = (read('STATUS.md') || '').split('\n').filter((l) => l.startsWith('|'));
const cells = (l) => l.split('|').slice(1, -1).map((c) => c.trim());
const head = statusLines.find((l) => /^\|\s*date/i.test(l));
const rows = statusLines.filter((l) => /^\|\s*20\d\d-\d\d-\d\d/.test(l)).map(cells);

// ── Measures ───────────────────────────────────────────────────────────────────
const measures = [];
const NOT = 'not measured';
const add = (name, vals, source) => measures.push({ name, before: vals ? vals[0] : NOT, after: vals ? vals[1] : NOT, source });
const per = (pick, fmt) => M.map((m) => fmt(pick(m)));
const ofType = (t) => (log || []).filter((e) => e.type === t);
const has = (xs) => xs.length > 0;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const noLog = `no run log (set "log" in harness/ops.json)`;

// Cost
{
  const c = ofType('cost');
  if (!log) add('Model spend', null, noLog);
  else if (!has(c)) add('Model spend', null, `the run log has no cost lines: model calls aren't recorded (cost.ts, recordCost)`);
  else add('Model spend', per((m) => c.filter((e) => inMonth(e.time, m)), (xs) => `$${xs.reduce((a, e) => a + (Number(e.costUsd) || 0), 0).toFixed(2)} over ${plural(xs.length, 'call')}`), `run log ${logName}, cost lines`);
}
// Errors: the error seam writes them; a log with log.ts lines (a level) is live even when nothing failed.
{
  const isErr = (e) => e.type === 'error' || (e.level === 'error' && e.type !== 'alert');
  if (!log) add('Errors', null, noLog);
  else if (!log.some((e) => e.level || e.type === 'error')) add('Errors', null, 'nothing in the run log comes from the product\'s log seam (no line has a level): errors aren\'t recorded');
  else add('Errors', per((m) => log.filter((e) => isErr(e) && inMonth(e.time, m)), (xs) => String(xs.length)), `run log ${logName}, error lines`);
}
// Alerts
{
  const a = ofType('alert');
  if (!log) add('Alerts', null, noLog);
  else if (!has(a)) add('Alerts', null, 'the run log has no alert lines: nothing alerts yet, or alerts aren\'t logged');
  else add('Alerts', per((m) => a.filter((e) => inMonth(e.time, m)), (xs) => `${xs.length} (${xs.filter((e) => e.delivered).length} reached a person)`), `run log ${logName}, alert lines`);
}
// Manual effort: the approvals a person made.
{
  const a = ofType('approval').filter((e) => !e.skipped);
  if (!log) add('Manual effort: approvals', null, noLog);
  else if (!has(a)) add('Manual effort: approvals', null, 'the run log has no approval lines: approvals aren\'t recorded (earned.mjs --record)');
  else {
    const mins = a.some((e) => Number(e.minutes) > 0);
    add('Manual effort: approvals', per((m) => a.filter((e) => inMonth(e.time, m)), (xs) => `${xs.length} by a person${mins ? `, ${xs.reduce((s, e) => s + (Number(e.minutes) || 0), 0)} min` : ''}`), `run log ${logName}, approval lines${mins ? ' (minutes where recorded)' : ''}`);
  }
}
// Regressions caught: gate reds that weren't false, and test failures triage filed.
{
  const gates = ofType('gate');
  const seen = backlog ? [...backlog.matchAll(/^## \[[ x]\] T-[0-9a-f]+\.[\s\S]*?\(seen (\d{4}-\d{2}-\d{2})/gim)].map((x) => x[1]) : [];
  const src = [];
  if (has(gates)) src.push(`run log ${logName}, gate lines that were red and not false`);
  if (has(seen)) src.push(`backlog ${backlogFile}, test failures filed (T- items, by the day seen)`);
  if (!src.length) add('Regressions caught', null, 'no gate lines in the run log and no test failures filed in the backlog: nothing records what the checks caught');
  else add('Regressions caught', per((m) => gates.filter((e) => e.ok === false && !e.falsePositive && inMonth(e.time, m)).length + seen.filter((d) => inMonth(d, m)).length, String), src.join('; '));
}
// Bypasses and false positives: only the run log can know them; a hook bypass leaves no trace in git.
{
  const gates = ofType('gate'), by = ofType('bypass');
  if (!has(by) && !gates.some((e) => 'bypassed' in e)) add('Bypasses', null, 'nothing logs a check someone went past (run log type "bypass", or gate lines with "bypassed")');
  else add('Bypasses', per((m) => by.filter((e) => inMonth(e.time, m)).length + gates.filter((e) => e.bypassed && inMonth(e.time, m)).length, String), `run log ${logName}, bypass lines and bypassed gates`);
  if (!gates.some((e) => 'falsePositive' in e)) add('False positives', null, 'nothing logs a red that turned out wrong (gate lines with "falsePositive")');
  else add('False positives', per((m) => gates.filter((e) => e.falsePositive && inMonth(e.time, m)).length, String), `run log ${logName}, gate lines marked false`);
}
// Git history
{
  const FIX = /^(fix|hotfix)(\([^)]*\))?!?:|\b(fix(es|ed)?|hotfix|bug)\b/i, SKIP = /\[(skip ci|ci skip|no ci|skip actions)\]/i;
  if (!commits) for (const n of ['Changes', 'Fix commits', 'Commits that skipped CI']) add(n, null, 'not a git repository');
  else {
    const c = (m) => commits.filter((x) => inMonth(x.date, m));
    add('Changes', per(c, (xs) => String(xs.length)), 'git history, commits');
    add('Fix commits', per((m) => c(m).filter((x) => FIX.test(x.subject)), (xs) => String(xs.length)), 'git history, commits that say fix or bug');
    add('Commits that skipped CI', per((m) => c(m).filter((x) => SKIP.test(x.subject)), (xs) => String(xs.length)), 'git history, "[skip ci]" in the message');
  }
}
// Status ledger: each column's value at the month's last row.
{
  const cols = head ? cells(head) : [];
  const at = (m) => rows.filter((r) => r[0].slice(0, 7) <= m).pop();
  for (const name of ['gates', 'lessons', 'backlog open', 'backlog done']) {
    const i = cols.indexOf(name);
    const label = `Status: ${name}`;
    if (!rows.length || i < 0) { add(label, null, rows.length ? `STATUS.md has no "${name}" column` : 'no status ledger (STATUS.md)'); continue; }
    add(label, M.map((m) => { const r = at(m); return r ? (r[i] || '') : NOT; }), `status ledger STATUS.md, the last row on or before each month's end`);
  }
}

// ── The report ─────────────────────────────────────────────────────────────────
const cell = (s) => String(s).replace(/\|/g, '\\|');
const measured = measures.filter((x) => x.after !== NOT).length;
const md = `# Evidence report ${month}

Written ${new Date().toISOString().slice(0, 10)} by harness/bin/evidence.mjs. ${month} (after) against ${before} (before).
${measured} of ${measures.length} measures have a source${measured < measures.length ? '; the rest say *not measured* and why, never 0' : ''}.

| Measure | Before (${before}) | After (${month}) | Where it came from |
|---|---|---|---|
${measures.map((x) => `| ${cell(x.name)} | ${cell(x.before)} | ${cell(x.after)} | ${cell(x.source)} |`).join('\n')}
`;
mkdirSync(OUT, { recursive: true });
const file = path.join(OUT, `evidence-${month}.md`);
writeFileSync(file, md);
console.log(md);
logLine({ type: 'kpi', kpi: 'evidence-fresh', value: 0, now: `evidence-${month}.md written today` });
say(`written to ${path.relative(ROOT, file)}; ${measured} of ${measures.length} measured`);
