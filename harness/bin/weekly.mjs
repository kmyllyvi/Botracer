#!/usr/bin/env node
// The business view (Q54): one page, two tabs, scrolling. Weekly = what went in, what moved, what it
// cost, what broke. Anomalies = the finder's proposals and the person's readings. Kept on separate
// tabs on purpose: the weekly states facts, the anomalies ask the person something.
//   node harness/bin/weekly.mjs [--since YYYY-MM-DD]
// Writes harness/dashboard/weekly.json (report.mjs), anomalies.json (anomalies.mjs) and weekly.html.
// Reads sprint.json for one line about the sprint (or the goals) when dashboard.mjs has written it.
// The Anomalies tab shows only where harness/bin/anomalies.mjs exists: it is experimental and the
// installer doesn't ship it yet. Shipped to installs as it is (template/harness/bin/, INSTALL.md G10).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collect as collectWeek } from './report.mjs';
import { esc, page } from './page.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const D = (f) => path.join(ROOT, 'harness/dashboard', f);
const args = process.argv.slice(2);
const w = collectWeek(args.includes('--since') ? args[args.indexOf('--since') + 1] : undefined);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const a = existsSync(path.join(HERE, 'anomalies.mjs')) ? (await import('./anomalies.mjs')).collect() : null;
writeFileSync(D('weekly.json'), `${JSON.stringify(w, null, 1)}\n`);
if (a) writeFileSync(D('anomalies.json'), `${JSON.stringify(a, null, 1)}\n`);
let sp = null;
try { sp = JSON.parse(readFileSync(D('sprint.json'), 'utf8')); } catch { sp = null; }

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const green = w.gates.check === 'green' && w.gates.tripwire === 'green';

// ── Weekly ─────────────────────────────────────────────────────────────────────────────────────
const lead = `${plural(w.commits.length, 'change')} went in and ${plural(w.events.length, 'step')} ${w.events.length === 1 ? 'was' : 'were'} recorded. `
  + `${green ? 'The commit checks are green' : `<b>A commit check is red</b> (check ${w.gates.check}, tripwire ${w.gates.tripwire})`}`
  + `${w.alerts.length ? `, and ${plural(w.alerts.length, 'alert')} went out` : ', and nothing raised an alert'}.`;
const lastSprint = sp && sp.sprints && sp.sprints.at(-1);
const sprintLine = lastSprint ? `<div class="ask"><div class="cap">${esc(lastSprint.title)}${lastSprint.when ? ` · ${esc(lastSprint.when)}` : ''}</div><p><b>${esc(lastSprint.goal)}</b></p>
<p class="meta" style="margin-top:4px">${lastSprint.verdict ? `Review: <b>${esc(lastSprint.verdict.word)}</b>. ${esc(lastSprint.verdict.why)}` : 'No review yet.'} Details on the dashboard's <a href="index.html#sprint">Sprint tab</a>.</p></div>` : '';
const goalsDone = sp && sp.goals ? sp.goals.list.filter((g) => g.state === 'done').length : 0;
const planLine = !lastSprint && sp && sp.goals && sp.goals.list.length ? `<div class="ask"><div class="cap">Goals</div><p><b>${goalsDone} of ${plural(sp.goals.list.length, 'goal')} done</b>; backlog ${sp.backlog.open} open, ${sp.backlog.done} done.</p>
<p class="meta" style="margin-top:4px">Details on the dashboard's <a href="index.html#sprint">Plan tab</a>.</p></div>` : '';
const anomalyLine = a && a.proposals.length
  ? `<div class="floorband">${a.waiting ? `<b>${plural(a.waiting, 'anomaly proposal')} ${a.waiting === 1 ? 'waits' : 'wait'} for your reading.</b>` : '<b>Every anomaly proposal has your reading.</b>'} Small changes in how the work goes, before something breaks: <a href="#anomalies">open Anomalies</a>.</div>`
  : '';
const events = w.events.slice().reverse().map((e) => `<tr><td class="id">${esc(e.at)}</td><td>${esc(e.event)}</td></tr>`).join('');
const moved = w.moved.map((m) => `<tr><td><b>${esc(m.column)}</b></td><td class="mono">${esc(m.from)}</td><td class="mono">→ ${esc(m.to)}</td></tr>`).join('');
const alerts = w.alerts.length
  ? `<table class="ledger"><tbody>${w.alerts.map((x) => `<tr><td class="id">${esc(x.time.slice(0, 16).replace('T', ' '))}</td><td><b>${esc(x.step)}</b><span class="sub">${esc(x.message)}</span></td><td><span class="state ${x.delivered ? 'done' : 'waiting'}">${x.delivered ? 'reached a person' : 'not delivered'}</span></td></tr>`).join('')}</tbody></table>`
  : '<p class="calm">○ No alerts this period.</p>';
const weekly = `<section style="margin-top:20px">
<p class="cap">Week of ${esc(w.since)} to ${esc(w.today)}</p>
<p class="lead">${lead}</p>
<div class="band"><div><b>${w.commits.length}</b><span>changes in</span></div><div><b>${w.events.length}</b><span>steps recorded</span></div>
<div class="${green ? 'good' : 'warn'}"><b>${green ? 'green' : 'red'}</b><span>commit checks</span></div>
<div><b>$${w.cost.spendUsd.toFixed(2)}</b><span>model spend, ${plural(w.cost.runs, 'run')}</span></div>
<div class="${w.alerts.length ? 'warn' : ''}"><b>${w.alerts.length}</b><span>alerts</span></div></div>
${anomalyLine}${sprintLine}${planLine}</section>
<section><h2 class="h">What was done</h2><p class="meta">Each step the harness recorded this period (STATUS.md), newest first, in the words it was recorded with.</p>
${events ? `<div class="scroll"><table class="ledger"><tbody>${events}</tbody></table></div>` : '<p class="empty">Nothing recorded this period.</p>'}</section>
<section><h2 class="h">What moved</h2><p class="meta">Every measure whose value changed between ${w.baseline ? `the last record before the period (${esc(w.baseline)})` : 'the first record'} and the latest one. A measure that didn't change isn't listed.</p>
${moved ? `<div class="scroll"><table class="ledger"><thead><tr><th>Measure</th><th>Was</th><th>Now</th></tr></thead><tbody>${moved}</tbody></table></div>` : '<p class="calm">○ Nothing moved.</p>'}</section>
<section><h2 class="h">What broke</h2>${alerts}</section>
<section><h2 class="h">Changes</h2><details><summary><b>${plural(w.commits.length, 'commit')}</b><span class="meta">git log since ${esc(w.since)}</span></summary>
<div class="scroll"><table class="ledger"><tbody>${w.commits.map((c) => `<tr><td class="id">${esc(c.hash)}</td><td class="id">${esc(c.date)}</td><td>${esc(c.subject)}</td></tr>`).join('')}</tbody></table></div></details></section>`;

// ── Anomalies ──────────────────────────────────────────────────────────────────────────────────
const conf = (s) => { const k = (s.match(/^(high|medium|low)/i) || [])[1]; return k ? k.toLowerCase() : ''; };
const card = (p) => {
  const c = conf(p.confidence);
  const r = p.reading;
  return `<article class="prop${r ? ' read' : ''}">
<div class="ph"><span class="mono">${String(p.n).padStart(2, '0')}</span><b>${esc(p.title)}</b>${c ? `<span class="conf ${c}">${c} confidence</span>` : ''}</div>
<div class="pgrid"><div>
<div class="cap">What was seen</div><ul class="plain">${p.evidence.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>
${p.since || p.trend ? `<p class="meta" style="margin-top:6px">${p.since ? `Since ${esc(p.since.replace(/\.$/, ''))}. ` : ''}${p.trend ? `Trend: ${esc(p.trend)}` : ''}</p>` : ''}
${p.confidence && p.confidence.toLowerCase() !== c && p.confidence.toLowerCase() !== `${c}.` ? `<p class="meta">Confidence: ${esc(p.confidence)}</p>` : ''}
</div><div>
<div class="cap">Another way to read it</div><p>${esc(p.other)}</p>
${p.gap ? `<div class="cap" style="margin-top:8px">Worth saying aloud</div><p>${esc(p.gap)}</p>` : ''}
<div class="cw"><div><div class="cap">Would confirm it</div><p>${esc(p.confirm)}</p></div><div><div class="cap">Would show it wrong</div><p>${esc(p.wrong)}</p></div></div>
</div></div>
${r ? `<div class="yours"><span class="cap">Your reading · ${esc(r.date)}</span> <b>${esc(r.reading)}</b>${r.status ? ` <span class="state ${/watch/.test(r.status) ? 'doing' : 'done'}">${esc(r.status)}</span>` : ''}</div>`
    : `<div class="yours wait"><span class="mark">needed</span> Your reading: <b>agree</b>, <b>read it differently</b> (in your words), <b>noise</b>, or <b>watch</b>. Tell the anomaly-finder, or write it in harness/ANOMALIES.md.</div>`}
</article>`;
};
const scriptList = (title, items, none) => `<div><div class="cap">${title}</div>${items.length ? `<ul class="plain">${items.map((i) => `<li>${esc(i.text)}${i.sub.length ? `<ul class="plain">${i.sub.map((s) => `<li class="meta">${esc(s)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>` : `<p class="calm">○ ${none}</p>`}</div>`;
const wt = a ? a.weekTable : [];
const weekTable = wt.length > 1 ? `<div class="scroll"><table class="ledger"><thead><tr>${wt[0].map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${wt.slice(1).map((r) => `<tr>${r.map((c, i) => `<td class="${i ? 'mono' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<p class="meta">How much the logger read per week, not how the team behaved.</p>` : '';
const log = a && a.readings.length
  ? `<div class="scroll"><table class="ledger"><thead><tr><th>Date</th><th>Pattern</th><th>Your reading</th><th>Status</th></tr></thead><tbody>${a.readings.map((r) => `<tr><td class="id">${esc(r.date)}</td><td>${esc(r.pattern)}${r.proposed ? `<span class="sub">Proposed: ${esc(r.proposed)}</span>` : ''}</td><td><b>${esc(r.reading)}</b></td><td><span class="state ${/watch/.test(r.status) ? 'doing' : 'done'}">${esc(r.status)}</span></td></tr>`).join('')}</tbody></table></div>`
  : '<div class="empty">No readings yet. The log in harness/ANOMALIES.md is empty: every proposal above still waits for you.</div>';
const anomalies = !a ? '' : !a.hasFiles.patterns
  ? '<section><h2 class="h">Anomalies</h2><div class="empty">No harness/PATTERNS.md yet. Run the anomaly-logger, then the anomaly-finder.</div></section>'
  : `<section style="margin-top:20px">
<p class="cap">Anomaly log</p>
<p class="lead">Small changes in how the work goes, good or worrying, before something breaks. The finder proposes; your reading wins.</p>
<div class="band"><div><b>${a.sightings.total}</b><span>sightings (${a.sightings.text} notes, ${a.sightings.numbers} numbers)</span></div><div><b>${a.proposals.length}</b><span>proposals</span></div>
<div class="${a.waiting ? 'warn' : 'good'}"><b>${a.waiting}</b><span>wait for your reading</span></div><div><b>${a.watching} of 3</b><span>being watched</span></div></div>
${a.modelNote ? `<p class="meta">${esc(a.modelNote)}</p>` : ''}</section>
<section><h2 class="h">Proposals</h2><p class="meta">Strongest first. Each is a question, not a finding: what was seen, another way to read it, and what would settle it.</p>
${a.proposals.map(card).join('\n') || '<div class="empty">The finder has not written a reading yet.</div>'}</section>
<section><h2 class="h">Your readings</h2>${log}</section>
<section><h2 class="h">What the script counted</h2><p class="meta">${esc(a.summary)} Counted by patterns.mjs, no model involved.</p>
<div class="sgrid">${scriptList('Numbers that moved', a.moved, 'None.')}${scriptList('Repeats', a.repeats, 'None: no two sightings say much the same.')}${scriptList('Silent sources', a.silence, 'None: every source was read on schedule.')}</div>
${weekTable}</section>`;

const CSS = `
.calm{color:var(--ink-2);margin-top:4px}
.prop{border:2px solid var(--ink);border-top:8px solid var(--yellow);padding:12px 14px;margin-top:14px;background:var(--card)}
.prop.read{border-top-color:var(--done)}
.ph{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.ph b{font-size:17px;letter-spacing:-.01em}.ph .mono{color:var(--ink-3);font-size:12px}
.conf{font:700 11px var(--sans);letter-spacing:.06em;text-transform:uppercase;margin-left:auto;white-space:nowrap}
.conf.high{color:var(--human)}.conf.medium{color:var(--ink)}.conf.low{color:var(--ink-3)}
.pgrid{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:10px;font-size:14px}.pgrid p{margin-top:2px}
.cw{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px;border-top:1px solid var(--rule);padding-top:8px}
.yours{margin-top:12px;padding:8px 10px;background:var(--lane);font-size:14px}.yours.wait{background:var(--hl)}
.sgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin:10px 0 14px}
@media (max-width:760px){.pgrid,.cw,.sgrid{grid-template-columns:1fr}}`;

const html = page({
  title: 'Weekly report',
  sub: 'Weekly report',
  meta: `Generated by harness/bin/weekly.mjs on ${esc(w.today)}. Period ${esc(w.since)} to ${esc(w.today)}.`,
  tabs: [{ id: 'weekly', label: 'Weekly', html: weekly }, ...(a ? [{ id: 'anomalies', label: 'Anomalies', badge: a.waiting ? String(a.waiting) : '', html: anomalies }] : [])],
  extraCss: CSS,
});
writeFileSync(D('weekly.html'), html);
console.log(`${D('weekly.html')}: ${w.commits.length} changes, ${w.events.length} steps, gates ${green ? 'green' : 'red'}${a ? `; ${a.proposals.length} anomaly proposals, ${a.waiting} waiting` : ''}`);
