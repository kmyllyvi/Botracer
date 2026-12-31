#!/usr/bin/env node
// Measures the KPIs in harness/dashboard/kpis.json, now (INSTALL.md Step 2.5). Never asserts:
// the current row comes from status.mjs --json, the trend from STATUS.md and history.jsonl.
// Writes harness/dashboard/measures.json and appends to history.jsonl (both gitignored).
// A report, not a gate: exit 0 once measured, 1 only if it can't.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORST } from './signs.mjs';
import { where as backlogWhere } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const D = (f) => path.join(ROOT, 'harness/dashboard', f);
const read = (p) => (existsSync(path.join(ROOT, p)) ? readFileSync(path.join(ROOT, p), 'utf8') : null);
const now = JSON.parse(execFileSync(process.execPath, [path.join(ROOT, 'harness/bin/status.mjs'), '--json'], { cwd: ROOT, encoding: 'utf8' }));
const kpis = JSON.parse(readFileSync(D('kpis.json'), 'utf8')).kpis;
const history = existsSync(D('history.jsonl')) ? readFileSync(D('history.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
const opsLines = (read('logs/ops.jsonl') ?? '').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const statusRows = (read('STATUS.md') ?? '').split('\n').filter((l) => /^\| 20\d\d-/.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
const num = (s, re) => { const m = String(s).match(re); return m ? m.slice(1).map(Number) : null; };

const loopOff = 'the loop is paused: loop.mjs comes in Sprint 1';
const M = {
  'gates-green': () => { const n = num(now.gates, /(\d+) of (\d+)/); return n ? { now: now.gates, value: n[0] / n[1] * 100 } : { none: 'no gates measured' }; },
  'hook-on': () => ({ now: now.hook, value: now.hook.startsWith('on') ? 1 : 0, bool: true }),
  'lessons-gated': () => { const n = num(now.lessons, /(\d+) \((\d+) gated\)/); return n && n[0] ? { now: now.lessons, value: n[1] / n[0] * 100 } : { none: 'no lessons yet' }; },
  'worst-guarded': () => { const steps = Object.values(WORST); const g = steps.filter((w) => w.test).length; return { now: `${g} of ${steps.length} steps`, value: g / steps.length * 100 }; },
  'backlog-moving': () => { const t = read(backlogWhere(ROOT) || 'backlog.md') ?? ''; const done = (t.match(/^\s*- \[x\]/gm) ?? []).length; return { now: `${done} done in backlog.md`, value: done, trend: true }; },
  'intent-built': () => ({ none: 'goals have no done items linked yet (G8 on GOALS.md)' }),
  'loop-first-try': () => ({ none: loopOff }), 'loop-parked': () => ({ none: loopOff }),
  'loop-minutes': () => ({ none: loopOff }), 'loop-spend': () => ({ none: loopOff }),
  'review-findings': () => ({ notNeeded: 'no loop review yet (loop paused)' }),
  'cases-cover': () => { const c = Number(now['cases confirmed']) || 0; return { now: `${c} confirmed of 5 needed`, value: c / 5 * 100 }; },
  'alert-route': () => { const o = JSON.parse(read('harness/ops.json')); return { now: `${o.route}, tested ${o.testedOn || 'never'}`, value: o.route !== 'stderr' && o.testedOn ? 1 : 0, bool: true }; },
  'alerts-delivered': () => { const a = opsLines.filter((e) => e.type === 'alert' && Date.now() - Date.parse(e.time) < 30 * 864e5); return a.length ? { now: `${a.filter((e) => e.delivered).length} of ${a.length}`, value: a.filter((e) => e.delivered).length / a.length * 100 } : { none: 'no alerts in 30 days' }; },
  'cost-known': () => { const c = opsLines.filter((e) => e.type === 'cost'); return c.length ? { now: `${c.filter((e) => e.costUsd != null).length} of ${c.length} sim runs`, value: c.filter((e) => e.costUsd != null).length / c.length * 100 } : { none: 'no sim run since the install' }; },
  'decisions-open': () => { const n = num(now['decisions open'], /^(\d+)/); return { now: now['decisions open'], value: n ? n[0] : 0 }; },
  'setup-open': () => ({ now: `${now['setup open']} open`, value: Number(now['setup open']) || 0 }),
  'drafts-waiting': () => (now['cases draft'] === 'none' ? { notNeeded: 'no drafts folder' } : { now: `${now['cases draft']} drafts`, value: Number(now['cases draft']) }),
  'status-fresh': () => { const last = statusRows.at(-1); if (!last) return { none: 'no status row' }; const days = (Date.now() - Date.parse(`${last[0].replace(' ', 'T')}Z`)) / 864e5; return { now: `${days.toFixed(1)} days since "${last[1]}"`, value: days }; },
};

function judge(target, value, trend, series) {
  if (target === '' || target === undefined) return 'calibrating';
  if (target === 'all' || target === 'on') return value >= (target === 'on' ? 1 : 100) ? 'on track' : 'off track';
  if (target === '0') return value === 0 ? 'on track' : 'off track';
  if (target === 'rising' || target === 'falling') {
    if (series.length < 3) return 'calibrating';
    const [a, b] = [series.at(-3).value, series.at(-1).value];
    return (target === 'rising' ? b > a : b < a) ? 'on track' : 'off track';
  }
  let m;
  if ((m = target.match(/^>= (\d+)%$/))) return value >= Number(m[1]) ? 'on track' : 'off track';
  if ((m = target.match(/^<= (\d+)%$/))) return value <= Number(m[1]) ? 'on track' : 'off track';
  if ((m = target.match(/^<= (\d+) days$/))) return value <= Number(m[1]) ? 'on track' : 'off track';
  return 'calibrating';
}
const ACTION = {
  'gates-green': 'run node harness/bin/check.mjs and tripwire.mjs and fix the red line', 'hook-on': 'git config core.hooksPath harness/hooks',
  'lessons-gated': 'give a lesson a gate (harness/playbooks/lesson.md)', 'worst-guarded': 'work H-GRADER-STALL in backlog.md',
  'alert-route': 'node harness/bin/alert-test.mjs --send', 'setup-open': 'do the Finish setup items in harness/RUNBOOK.md',
  'decisions-open': 'decide the open items in harness/DECISIONS.md', 'status-fresh': 'node harness/bin/status.mjs --record "checkpoint"',
  'cases-cover': 'confirm more cases', 'drafts-waiting': 'put the drafts to Kimmo', 'backlog-moving': 'finish an item',
  'alerts-delivered': 'test the route: node harness/bin/alert-test.mjs --send',
};

const at = new Date().toISOString();
const out = kpis.map((k) => {
  const base = { id: k.id, group: k.group, question: k.question, target: k.target, provisional: k.provisional };
  const series = history.filter((h) => h.id === k.id && h.value != null).map((h) => ({ at: h.at, value: h.value }));
  if (!k.on) return { ...base, now: `off: ${k.why}`, value: null, status: 'not yet needed', action: '', series };
  const r = (M[k.id] ?? (() => ({ none: 'unknown KPI' })))();
  if (r.notNeeded) return { ...base, now: r.notNeeded, value: null, status: 'not yet needed', action: '', series };
  if (r.none) return { ...base, now: r.none, value: null, status: 'no data', action: ACTION[k.id] ?? '', series };
  const s = [...series, { at, value: r.value }];
  const status = judge(k.target, r.value, r.trend, s);
  return { ...base, now: r.now, value: r.value, status, action: status === 'on track' ? '' : (ACTION[k.id] ?? ''), series: s };
});

const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
writeFileSync(D('measures.json'), `${JSON.stringify({ measuredAt: at, commit, level: 'L0/L1 per step (harness/LEVELS.md)', kpis: out }, null, 2)}\n`);
for (const k of out) if (k.value != null) appendFileSync(D('history.jsonl'), `${JSON.stringify({ at, id: k.id, value: k.value })}\n`);

const order = ['off track', 'no data', 'calibrating', 'on track', 'not yet needed'];
for (const k of [...out].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))) {
  if (k.status !== 'not yet needed') console.log(`${k.status.padEnd(12)} ${k.question} ${k.now}${k.action ? ` → ${k.action}` : ''}`);
}
const c = (s) => out.filter((k) => k.status === s).length;
console.log(`${c('on track')} on track, ${c('off track')} off track, ${c('calibrating')} calibrating, ${c('no data')} no data, ${c('not yet needed')} not yet needed`);
