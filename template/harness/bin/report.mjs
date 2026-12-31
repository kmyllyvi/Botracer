#!/usr/bin/env node
// Weekly report (G10): commits, status rows, gate results, and from the ops log: model spend, alerts.
//   node harness/bin/report.mjs [--since YYYY-MM-DD] [--write] [--json]
//   --write saves reports/<date>.md; --json saves harness/dashboard/weekly.json, the data behind
//   the Weekly tab (weekly.mjs, Q54). A report, not a gate.
// The ops log: OPS_LOG first, then harness/ops.json's "log", as log.ts resolves it (N107); none is fine.
// Shipped to installs as it is (template/harness/bin/, INSTALL.md G10): nothing here is Botracer's.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function logPath() {
  if (process.env.OPS_LOG) return path.resolve(ROOT, process.env.OPS_LOG);
  try { const l = JSON.parse(readFileSync(path.join(ROOT, 'harness/ops.json'), 'utf8')).log; return l ? path.resolve(ROOT, l) : null; } catch { return null; }
}

const weekAgo = () => new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
const cells = (l) => l.split('|').slice(1, -1).map((c) => c.trim());

export function collect(since = weekAgo()) {
  const today = new Date().toISOString().slice(0, 10);
  let log = '';   // no git (or no commits yet): no changes to list, not a crash
  try { log = execFileSync('git', ['log', `--since=${since}`, '--format=%h%x09%ad%x09%s', '--date=short'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { log = ''; }
  const commits = log ? log.split('\n').map((l) => { const [hash, date, ...s] = l.split('\t'); return { hash, date, subject: s.join('\t') }; }) : [];
  const lines = existsSync(path.join(ROOT, 'STATUS.md')) ? readFileSync(path.join(ROOT, 'STATUS.md'), 'utf8').split('\n') : [];
  const inWindow = (l) => l.startsWith(`| ${since}`) || (l.startsWith('| 20') && l.slice(2, 12) >= since);
  const status = lines.filter(inWindow);
  const head = lines.find((l) => /^\|\s*date/i.test(l));
  const before = lines.filter((l) => l.startsWith('| 20') && !inWindow(l)).pop();
  const gate = (g) => (spawnSync(process.execPath, [path.join(ROOT, 'harness/bin', g)], { cwd: ROOT }).status === 0 ? 'green' : 'red');
  const lp = logPath();
  const ops = lp && existsSync(lp) ? readFileSync(lp, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } })
    .filter((e) => String(e.time || '').slice(0, 10) >= since) : [];
  const cost = ops.filter((e) => e.type === 'cost');
  const spend = cost.reduce((a, e) => a + (e.costUsd ?? 0), 0);
  const alerts = ops.filter((e) => e.type === 'alert');
  // What moved: each STATUS column whose value at the end of the period differs from its start.
  const cols = head ? cells(head) : [];
  const first = before ? cells(before) : status[0] ? cells(status[0]) : [];
  const last = status.length ? cells(status.at(-1)) : [];
  const moved = cols.map((c, i) => ({ column: c, from: first[i] ?? '', to: last[i] ?? '' }))
    .filter((x, i) => i > 1 && last.length && x.from !== x.to);
  return {
    since, today, madeAt: new Date().toISOString(),
    gates: { check: gate('check.mjs'), tripwire: gate('tripwire.mjs') },
    cost: { runs: cost.length, spendUsd: Number(spend.toFixed(2)) },
    alerts: alerts.map((a) => ({ time: a.time, step: a.step, message: a.message, delivered: !!a.delivered })),
    events: status.map((l) => { const c = cells(l); return { at: c[0], event: c[1] }; }),
    moved, baseline: first[0] || '',
    commits,
  };
}

export function markdown(d) {
  const spend = d.cost.spendUsd;
  return `# Report ${d.since} to ${d.today}

## Gates
check ${d.gates.check} · tripwire ${d.gates.tripwire}

## Model spend (ops log)
${d.cost.runs} runs, $${spend.toFixed(2)} in total${d.cost.runs ? `, $${(spend / d.cost.runs).toFixed(2)} average` : ''}

## Alerts
${d.alerts.length} (${d.alerts.filter((a) => a.delivered).length} delivered to a person)${d.alerts.map((a) => `\n- ${a.time.slice(0, 16)} ${a.step}: ${a.message}`).join('')}

## Status rows
${d.events.length} recorded

## Commits
${d.commits.map((c) => `- ${c.hash} ${c.subject}`).join('\n') || '(none)'}
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const d = collect(args.includes('--since') ? args[args.indexOf('--since') + 1] : undefined);
  if (args.includes('--json')) {
    writeFileSync(path.join(ROOT, 'harness/dashboard/weekly.json'), `${JSON.stringify(d, null, 1)}\n`);
    console.log('report: written to harness/dashboard/weekly.json');
  }
  if (args.includes('--write')) {
    mkdirSync(path.join(ROOT, 'reports'), { recursive: true });
    writeFileSync(path.join(ROOT, 'reports', `${d.today}.md`), markdown(d));
    console.log(`report: written to reports/${d.today}.md`);
  } else if (!args.includes('--json')) console.log(markdown(d));
}
