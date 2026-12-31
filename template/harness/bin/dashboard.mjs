#!/usr/bin/env node
// Draws harness/dashboard/index.html from measures.json, STATUS.md and map.json (Step 2.5), in the
// product's one design direction, Signage (design/concept/, Q43). Also reads, when they exist:
// harness/choices.json (the modules the owner picked, and an outside roadmap tool, Q41) and
// intent.md + the backlog where sprint.mjs finds them (the roadmap: each intent entry, its state
// counted from the backlog, never asserted). One page, Health, at full window width; no Sprint
// tab since 2026-12-14 (Kimmo). Self-contained: no external requests or fonts, light and dark, phone
// width. Shows only what was measured or read. Run measure.mjs first.
// Shipped to installs as it is (template/harness/bin/, INSTALL.md Step 2.5): nothing here is Botracer's.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { page } from './page.mjs';
import { collect as collectSprint } from './sprint.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const D = (f) => path.join(ROOT, 'harness/dashboard', f);
const read = (f) => (existsSync(path.join(ROOT, f)) ? readFileSync(path.join(ROOT, f), 'utf8') : null);
if (!existsSync(D('measures.json'))) { console.error('run measure.mjs first'); process.exit(1); }
const m = JSON.parse(readFileSync(D('measures.json'), 'utf8'));
const map = JSON.parse(readFileSync(D('map.json'), 'utf8'));
let choices = null;
try { choices = JSON.parse(read('harness/choices.json') || 'null'); } catch { choices = null; }
const status = (read('STATUS.md') || '').split('\n').filter((l) => l.startsWith('|'));
// The sprints, goals and backlog (sprint.mjs): the roadmap's data (sprint.json is still written for other readers).
const sp = collectSprint();
writeFileSync(D('sprint.json'), `${JSON.stringify(sp, null, 1)}\n`);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ── Scorecard ────────────────────────────────────────────────────────────────────────────────
const order = ['off track', 'no data', 'calibrating', 'on track'];
const shown = m.kpis.filter((k) => k.status !== 'not yet needed').sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
const hidden = m.kpis.filter((k) => k.status === 'not yet needed');
const kpiStatus = Object.fromEntries(m.kpis.map((k) => [k.id, k.status]));
const count = (s) => m.kpis.filter((k) => k.status === s).length;
function spark(series) {
  if (series.length < 2) return '';
  const vs = series.map((p) => p.value); const lo = Math.min(...vs); const hi = Math.max(...vs) || 1;
  const pts = vs.map((v, i) => `${((i / (vs.length - 1)) * 80).toFixed(1)},${(20 - ((v - lo) / (hi - lo || 1)) * 18 - 1).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 80 20" class="spark" aria-hidden="true"><polyline points="${pts}"/></svg>`;
}
const cls = (s) => s.replace(/ /g, '-');
const cards = shown.map((k) => `<div class="kpi ${cls(k.status)}"><div class="row"><span class="st">${esc(k.status)}</span><span class="cap g">${esc(k.group)}</span>${spark(k.series)}</div>
<div class="q">${esc(k.question)}</div>
<div class="now"><span class="num">${esc(k.now)}</span> <span class="t">target ${esc(k.target || 'none yet')}${k.provisional ? ', provisional' : ''}</span></div>
${k.action ? `<div class="act">→ ${esc(k.action)}</div>` : ''}</div>`).join('\n');
const tally = `<div class="tally">${order.map((s) => `<span class="tl ${cls(s)}"><b class="num">${count(s)}</b> ${esc(s)}</span>`).join('')}</div>`;

// ── Roadmap (Q41): intent entries; state counted from the backlog's Build items ────────────────
function roadmap() {
  const tool = choices && choices.roadmap;
  if (tool && (tool.url || tool.tool)) {
    const name = esc(tool.tool || 'your roadmap tool');
    return `<section><h2 class="h">Roadmap</h2><p>The roadmap lives in ${tool.url ? `<a href="${esc(tool.url)}">${name}</a>` : name}. This page draws no second copy of it.</p></section>`;
  }
  const steps = sp.goals.list;
  if (!steps.length) return '';
  const road = steps.map((s, i) => `<button class="step" data-state="${s.state}" data-step="${i}"><span class="mono sid">${esc(s.id)}</span><b>${esc(s.title)}</b><span class="sw">${esc(s.word)}</span></button>`).join('');
  return `<section><h2 class="h">Roadmap</h2><p class="meta">The goals in ${esc(sp.goals.file)}, in order. Each state is counted from the backlog items that cite it. No dates.</p>
<div class="road">${road}</div><div class="detail" id="stepdetail"></div>
<script type="application/json" id="steps">${JSON.stringify(steps).replace(/</g, '\\u003c')}</script></section>`;
}

// ── Modules: from choices.json (version 2) ───────────────────────────────────────────────────
function modules() {
  if (!choices || !choices.modules) return '';
  const card = (id, c) => {
    const on = c === true || (c && (c.on === true || c.on === 'on'));
    const label = id.replace(/-/g, ' ');
    const waived = c && c.waiver;
    return `<span class="tag${on ? ' on' : ''}${c && c.notInV1 ? ' coming' : ''}" title="${esc(c && c.why ? c.why : '')}">${esc(label)}${waived ? ' <i class="mark">waived</i>' : ''}</span>`;
  };
  const tiles = Object.entries(choices.modules).map(([id, cs]) => {
    const list = Object.entries(cs || {});
    const any = list.some(([, c]) => c && c.on === true);
    return `<div class="mod${any ? ' on' : ''}"><div class="cap">${esc(id)}</div><div class="mstate">${any ? `${list.filter(([, c]) => c && c.on === true).length} of ${list.length} on` : 'off'}</div><div class="tags">${list.map(([k, c]) => card(k, c)).join('')}</div></div>`;
  }).join('');
  const core = choices.core ? Object.entries(choices.core).flatMap(([k, v]) => (k === 'safety' && v && typeof v === 'object' ? Object.entries(v).map(([s, x]) => [s, { on: x === 'on' }]) : [[k, v]])) : [];
  return `<section><h2 class="h">Modules</h2><p class="meta">What the owner picked at install (harness/choices.json${choices.decidedBy ? `, ${esc(choices.decidedBy)}` : ''}${choices.decidedOn ? `, ${esc(choices.decidedOn)}` : ''}). A module is on when any of its cards is.</p>
<div class="mods">${tiles}</div>${core.length ? `<div class="floor"><span class="cap">Core · always on</span><div class="tags">${core.map(([k, c]) => card(k, c)).join('')}</div></div>` : ''}</section>`;
}

// ── Status rows ──────────────────────────────────────────────────────────────────────────────
const head = status[0] ? status[0].split('|').slice(1, -1).map((c) => c.trim()) : [];
const rows = status.filter((l) => /^\| 20/.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
const table = `<table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

// ── Map ──────────────────────────────────────────────────────────────────────────────────────
const ROLE = { person: 'human', agent: 'agent', machine: 'tool' };
const role = (who) => { const w = [].concat(who || []); return w.length > 1 ? 'mixed' : ROLE[w[0]] || 'file'; };
const missing = (p) => p.files.length && p.files.some((f) => !existsSync(path.join(ROOT, f)));
// The lanes are columns; `bottom` (learn) is a full-width row under them, since it feeds every lane (Q59).
const cols = map.lanes.filter((l) => l !== map.bottom);
const lanes = map.lanes.filter((l) => l !== map.bottom).concat(map.bottom ? [map.bottom] : []).map((lane) => `<div class="lane${lane === map.bottom ? ' under' : ''}"><h3 class="cap">${esc(lane)}</h3><p class="ln">${esc((map.laneNotes || {})[lane] || '')}</p><div class="row">${map.parts.filter((p) => p.lane === lane).map((p) =>
  `<button class="part${p.files.length ? '' : ' absent'}${missing(p) ? ' missing' : ''}" data-role="${role(p.who)}" data-id="${esc(p.id)}"><span class="cap who">${esc([].concat(p.who).join(' + '))}</span><b>${esc(p.title)}</b><span class="pl">${esc(p.plain)}</span>${p.files.length ? '' : `<span class="note">${esc(p.why || 'not installed')}</span>`}${missing(p) ? '<span class="mark miss">missing</span>' : ''}<span class="nums"></span></button>`).join('')}</div></div>`).join('');
const journeys = map.journeys.map((j) => `<button class="j" data-j="${esc(j.id)}">${esc(j.name)}</button>`).join('');
const data = JSON.stringify({ parts: map.parts, journeys: map.journeys, kpiStatus }).replace(/</g, '\\u003c');

const HEALTH_CSS = `.roles{display:flex;gap:14px;flex-wrap:wrap;margin-top:8px;font-size:13px}.roles span::before{content:"";display:inline-block;width:14px;height:6px;margin-right:6px;vertical-align:middle;background:var(--c)}
.tally{display:flex;flex-wrap:wrap;border:2px solid var(--ink);margin-bottom:12px}
.tl{padding:8px 14px;border-right:2px solid var(--ink);white-space:nowrap;font-size:13px}.tl:last-child{border-right:0}.tl b{font-size:20px;margin-right:4px}
.tl.off-track b{color:var(--human)}.tl.on-track b{color:var(--done)}.tl.calibrating b{color:var(--agent)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.kpi{border:2px solid var(--ink);border-top-width:8px;background:var(--card);padding:10px 12px}
.kpi.off-track{border-top-color:var(--human)}.kpi.on-track{border-top-color:var(--done)}.kpi.calibrating{border-top-color:var(--agent)}.kpi.no-data{border-top-color:var(--yellow)}
.kpi .row{display:flex;gap:8px;align-items:center}.st{white-space:nowrap;font:700 11px var(--sans);letter-spacing:.06em;text-transform:uppercase;padding:2px 6px;border:1.5px solid currentColor}
.off-track .st{color:var(--human)}.on-track .st{color:var(--done)}.calibrating .st{color:var(--agent)}.no-data .st{background:var(--yellow);color:#111;border-color:var(--yellow)}
.g{color:var(--ink-3)}.spark{width:80px;height:20px;margin-left:auto;flex:none}.spark polyline{fill:none;stroke:var(--ink);stroke-width:1.5}
.q{font-weight:700;margin:8px 0 4px;letter-spacing:-.01em}.now{font-size:14px}.t{color:var(--ink-2);font-size:12px}.act{font-size:13px;margin-top:6px;color:var(--ink-2)}
.foot{margin-top:10px}
.road{display:grid;grid-template-columns:repeat(3,1fr);gap:0}
.step{font:inherit;color:inherit;text-align:left;cursor:pointer;border:2px solid var(--ink);background:var(--card);padding:10px 26px 10px 12px;margin:0 -2px -2px 0;position:relative;display:flex;flex-direction:column;gap:2px;clip-path:polygon(0 0,calc(100% - 14px) 0,100% 50%,calc(100% - 14px) 100%,0 100%)}
.step .sid{font-size:11px;color:var(--ink-3)}.step .sw{font:700 11px var(--sans);letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}
.step[data-state="done"]{background:var(--done);border-color:var(--done);color:#fff}.step[data-state="done"] .sid{color:#fff}
.step[data-state="doing"]{background:var(--yellow);color:#111}.step[data-state="doing"] .sid{color:#111}
.step[data-state="draft"]{border-style:dashed;border-color:var(--lane-line);color:var(--ink-3)}
.step.sel{outline:4px solid var(--yellow);outline-offset:-4px}
.detail{background:var(--hl);padding:10px 12px;margin-top:10px;font-size:14px}.detail:empty{display:none}.detail ol,.detail ul{margin:6px 0 0 20px}
.mods{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.mod{border:2px dashed var(--lane-line);padding:10px 12px;color:var(--ink-3)}.mod.on{border:2px solid var(--ink);color:var(--ink)}
.mstate{font-size:13px;margin:2px 0 6px}.tags{display:flex;flex-wrap:wrap;gap:5px}
.tag{font:11px var(--mono);padding:1px 6px;border:1.5px dashed var(--lane-line);color:var(--ink-3);white-space:nowrap}.tag.on{border:1.5px solid var(--ink);color:var(--ink)}
.floor{background:#111;color:#fff;padding:10px 12px;margin-top:12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}.floor .cap{color:var(--yellow)}.floor .tag{border-color:#666;color:#999}.floor .tag.on{border-color:#fff;color:#fff}
.jbar{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.j{font:600 13px var(--sans);padding:6px 12px;border:2px solid var(--ink);background:var(--card);color:var(--ink);cursor:pointer}.j:hover{background:var(--lane)}.j.sel{background:var(--ink);color:var(--bg)}
.lanes{display:grid;grid-template-columns:repeat(var(--cols,4),1fr);gap:12px}.lane.under{grid-column:1/-1}.lane.under .row{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:0 8px}
.lane{background:var(--lane);padding:10px}.lane h3{color:var(--ink)}.ln{font-size:12px;color:var(--ink-2);margin:2px 0 8px}
.part{display:block;width:100%;text-align:left;background:var(--card);color:var(--ink);border:2px solid var(--ink);border-top-width:8px;padding:8px 10px;margin-bottom:8px;cursor:pointer;font:inherit;position:relative}
.part[data-role="agent"]{border-top-color:var(--agent)}.part[data-role="human"]{border-top-color:var(--human)}.part[data-role="tool"]{border-top-color:var(--tool)}
.part[data-role="mixed"]{border-top-color:var(--ink-3)}
.part b{display:block;letter-spacing:-.01em}.part .who{color:var(--ink-3);font-size:10px}.part .pl{display:block;font-size:13px;color:var(--ink-2)}
.part .note{display:block;font:11px var(--mono);color:var(--ink-3);margin-top:4px}
.part.absent{border-style:dashed;border-color:var(--lane-line);color:var(--ink-3)}.part.absent .pl{color:var(--ink-3)}
.part.missing{border-color:var(--waiting)}.miss{background:var(--waiting);color:#fff;position:absolute;top:6px;right:6px}
.part .nums{position:absolute;top:-12px;right:-6px;display:flex;gap:2px}.part .nums i{font:700 11px var(--mono);font-style:normal;background:var(--yellow);color:#111;border:1.5px solid #111;min-width:20px;text-align:center;padding:0 3px}
.dim .part:not(.on){opacity:.25}.part.on{outline:4px solid var(--yellow);outline-offset:-2px}.part.pick{outline:4px solid var(--yellow)}
.status{overflow-x:auto;border:2px solid var(--ink)}.status table{border-collapse:collapse;font:12px var(--mono);white-space:nowrap}
.status th{background:var(--ink);color:var(--bg);font:600 11px var(--sans);letter-spacing:.06em;text-transform:uppercase}.status th,.status td{border-bottom:1px solid var(--rule);padding:4px 8px;text-align:left}
@media (max-width:900px){.lanes{grid-template-columns:repeat(2,1fr)}.road{grid-template-columns:repeat(2,1fr)}}
@media (max-width:600px){.lanes,.road{grid-template-columns:1fr}header .meta{margin-left:0;width:100%}.tl{flex:1 1 50%;border-bottom:2px solid var(--ink)}.tl:nth-child(2n){border-right:0}.tl:nth-last-child(-n+2){border-bottom:0}.step{clip-path:none;padding-right:12px}}`;

const health = `<section class="read"><h2 class="h">How to read this</h2><p>The harness is the set of checks, agents and records that keep this project honest. <b>Intent</b>: what we build. <b>Build</b>: how a change gets in. <b>Run</b>: what happens when things run unattended. <b>Learn</b>: how corrections become checks.</p>
<div class="roles"><span style="--c:var(--human)">Person: decides, confirms, approves</span><span style="--c:var(--agent)">Agent: drafts, builds, reviews</span><span style="--c:var(--tool)">Machine: a script that runs the same every time</span></div></section>
${roadmap()}
<section><h2 class="h">Scorecard</h2>${tally}<div class="grid">${cards}</div>
<p class="meta foot">${hidden.length} not yet needed: ${hidden.map((k) => `${esc(k.question)} (${esc(k.id)}: ${esc(k.action || k.now)})`).join('; ')}</p></section>
${modules()}
<section><h2 class="h">Map</h2><p class="meta">Pick a workflow to light up its parts in step order, or a part to see what it does. A dashed part is not installed; an orange one names a file that is missing.</p>
<div class="jbar">${journeys}</div><div class="detail" id="detail"></div><div class="lanes" id="lanes" style="margin-top:10px;--cols:${cols.length}">${lanes}</div></section>
<section><h2 class="h">Status rows</h2><div class="scroll status">${table}</div></section>`;

const html = page({
  title: 'Health',
  sub: 'Health',
  wide: true,
  meta: `Generated by harness/bin/measure.mjs and dashboard.mjs. Measured <span id="ago" data-at="${esc(m.measuredAt)}">${esc(m.measuredAt)}</span> at <span class="mono">${esc(m.commit)}</span>. ${esc(m.level)}.`,
  tabs: [{ id: 'health', label: 'Health', html: health }],
  extraCss: HEALTH_CSS,
  script: `const DATA=${data};const L=document.getElementById('lanes'),det=document.getElementById('detail');
const a=document.getElementById('ago');const h=(Date.now()-Date.parse(a.dataset.at))/36e5;a.textContent=h<1?'under an hour ago':h<48?Math.round(h)+' hours ago':Math.round(h/24)+' days ago (stale: refresh)';
const esc=s=>String(s??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const parts=[...document.querySelectorAll('.part')],title=id=>(DATA.parts.find(p=>p.id===id)||{title:id}).title;
function clear(){L.classList.remove('dim');parts.forEach(p=>{p.classList.remove('on','pick');p.querySelector('.nums').innerHTML='';});document.querySelectorAll('.j').forEach(x=>x.classList.remove('sel'));}
document.querySelectorAll('.j').forEach(b=>b.onclick=()=>{const j=DATA.journeys.find(x=>x.id===b.dataset.j);clear();b.classList.add('sel');L.classList.add('dim');
const num={};j.steps.forEach((s,i)=>{(num[s[0]]=num[s[0]]||[]).push(i+1);});
parts.forEach(p=>{const id=p.dataset.id;const on=j.steps.some(s=>s[0]===id||s[1]===id);p.classList.toggle('on',on);p.querySelector('.nums').innerHTML=(num[id]||[]).map(n=>'<i>'+n+'</i>').join('');});
det.innerHTML='<b>'+esc(j.name)+'</b>: '+esc(j.summary)+'<ol>'+j.steps.map(s=>'<li><b>'+esc(title(s[0]))+' → '+esc(title(s[1]))+'</b> · '+esc(s[2])+': '+esc(s[3])+'</li>').join('')+'</ol>';});
parts.forEach(b=>b.onclick=()=>{const p=DATA.parts.find(x=>x.id===b.dataset.id);clear();b.classList.add('pick');
det.innerHTML='<b>'+esc(p.title)+'</b> ('+esc([].concat(p.who).join(' + '))+'): '+esc(p.plain)+'<br>'+esc(p.what)+'<br><span class="mono" style="font-size:12px">'+(p.files.length?p.files.map(esc).join(', '):esc(p.why||'not installed'))+'</span>'+(p.kpis&&p.kpis.length?'<br>KPIs: '+p.kpis.map(k=>esc(k)+' '+esc(DATA.kpiStatus[k]||'')).join(', '):'');});
const S=document.getElementById('steps');if(S){const steps=JSON.parse(S.textContent),sd=document.getElementById('stepdetail');
document.querySelectorAll('.step').forEach(b=>b.onclick=()=>{document.querySelectorAll('.step').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');const s=steps[+b.dataset.step];
sd.innerHTML='<b>'+esc(s.id)+' · '+esc(s.title)+'</b>'+(s.outcome?'<br>'+esc(s.outcome):'')+(s.doneWhen?'<br><b>Done when:</b> '+esc(s.doneWhen):'')+(s.items.length?'<ul>'+s.items.map(i=>'<li>'+(i.done?'✓ ':'○ ')+esc(i.text)+'</li>').join('')+'</ul>':'<br>No Build items cite it yet.');});}`,
});
writeFileSync(D('index.html'), html);
console.log(D('index.html'));
