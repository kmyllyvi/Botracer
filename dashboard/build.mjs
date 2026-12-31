// Botracer's own harness dashboard: the installer's full part catalogue (template/harness/dashboard/),
// each part marked v1, v2 or v3, with how far Botracer has got on it. Measured, not asserted:
// "specified" means its spec strings are in plugin/v0/INSTALL.md, "sim-checked" means its sim
// checks exist and passed in each fixture's latest batch in sim/results.log.
// Writes dashboard/index.html (gitignored). Run: node dashboard/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(ROOT);
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '');
const json = (p) => JSON.parse(read(p));

const map = json('template/harness/dashboard/map.json');
const kpis = json('template/harness/dashboard/kpis.json').kpis;
const sources = json('dashboard/sources.json').parts;
const spec = read('plugin/v0/INSTALL.md');

// Every check, break and scenario id, by fixture.
const fixtures = {};
for (const f of fs.readdirSync('sim/fixtures')) {
  const p = `sim/fixtures/${f}/checks.json`;
  if (!fs.existsSync(p)) continue;
  const c = json(p);
  fixtures[f] = new Set(['checks', 'breaks', 'scenarios'].flatMap((k) => (c[k] || []).map((x) => x.id)));
}

// Each fixture's latest batch: the runs on the last INSTALL.md version it was run against. A run's
// grade.json (in the sim output folder, while it lasts) says which checks ran and passed; without it,
// the log only says which were red.
const outRoots = [process.env.SIM_OUT, path.join(os.tmpdir(), 'sim-runs')];
try { outRoots.push(path.join(execSync('getconf DARWIN_USER_TEMP_DIR', { encoding: 'utf8' }).trim(), 'sim-runs')); } catch {}
const grade = (dir) => {
  for (const r of outRoots.filter(Boolean)) {
    try { return Object.fromEntries(JSON.parse(fs.readFileSync(path.join(r, dir, 'grade.json'), 'utf8')).checks.map((c) => [c.id, c.pass])); } catch {}
  }
  return null;
};
const runs = read('sim/results.log').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => {
  const c = l.split(' | ');
  const [got, of] = (c[3] || '').split('/').map(Number);
  return { at: c[0], spec: (c[1] || '').replace('INSTALL.md ', ''), fixture: (c[2] || '').replace(/ #\d+$/, ''), got, of,
    red: c[4]?.startsWith('red: ') ? c[4].slice(5).split(/,\s*/) : [], dir: (c[7] || '').replace(/^sim-runs\//, '').trim() };
}).filter((r) => r.fixture && Number.isFinite(r.got));
const latest = {};
for (const r of runs) if (!latest[r.fixture] || latest[r.fixture].spec !== r.spec) latest[r.fixture] = { spec: r.spec, at: r.at, runs: [] };
for (const r of runs) if (latest[r.fixture].spec === r.spec) { latest[r.fixture].runs.push(r); latest[r.fixture].at = r.at; }
for (const b of Object.values(latest)) for (const r of b.runs) r.grade = r.dir ? grade(r.dir) : null;
const newest = runs.length ? runs[runs.length - 1].spec : '';
for (const b of Object.values(latest)) b.stale = b.spec !== newest;
const checkState = (id, b) => {
  if (b.runs.some((r) => r.red.includes(id) || r.grade?.[id] === false)) return 'red';
  if (b.runs.every((r) => r.grade?.[id] === true)) return 'green';
  if (b.runs.every((r) => r.grade && !(id in r.grade))) return 'not run yet';
  return 'unverified';
};

for (const p of map.parts) {
  const s = sources[p.id] || { spec: [], checks: [] };
  const found = s.spec.filter((x) => spec.includes(x));
  const checks = s.checks.map((id) => {
    const where = Object.keys(fixtures).filter((f) => fixtures[f].has(id));
    const states = where.filter((f) => latest[f]).map((f) => checkState(id, latest[f]));
    const state = !where.length ? 'unknown' : states.includes('red') ? 'red' : states.includes('green') ? 'green' : states[0] || 'not run yet';
    return { id, where, state };
  });
  const known = checks.filter((c) => c.state !== 'unknown');
  p.evidence = { spec: s.spec, found, checks };
  p.state = !s.spec.length || found.length < s.spec.length ? 'planned'
    : known.some((c) => c.state === 'red') ? 'red'
    : known.some((c) => c.state === 'green') ? 'sim-checked' : known.length ? 'awaiting' : 'specified';
}

// Botracer's own scorecard, from the measures above.
const v1 = map.parts.filter((p) => p.version === 'v1');
const count = (xs, f) => xs.filter(f).length;
const open = (read('backlog.md').match(/^\s*- \[ \]/gm) || []).length;
const score = [];
const spec1 = count(v1, (p) => p.state !== 'planned');
score.push({ q: 'Is every v1 part in the spec?', now: `${spec1} of ${v1.length}`, target: 'all', status: spec1 === v1.length ? 'on track' : 'off track',
  action: spec1 === v1.length ? '' : 'specify ' + v1.filter((p) => p.state === 'planned').map((p) => p.title).join(', ') });
const sim1 = count(v1, (p) => p.state === 'sim-checked');
const unchecked = v1.filter((p) => p.state === 'specified').map((p) => p.title);
const awaiting = v1.filter((p) => p.state === 'awaiting').map((p) => p.title);
score.push({ q: 'Is every v1 part proven in the sim?', now: `${sim1} of ${v1.length}`, target: 'all', status: sim1 === v1.length ? 'on track' : 'off track',
  action: [unchecked.length ? 'no sim check yet: ' + unchecked.join(', ') : '', awaiting.length ? 'checks not run in a batch yet: ' + awaiting.join(', ') : '', count(v1, (p) => p.state === 'red') ? 'red in the latest batch: ' + v1.filter((p) => p.state === 'red').map((p) => p.title).join(', ') : ''].filter(Boolean).join('; ') });
for (const [f, b] of Object.entries(latest)) {
  const green = count(b.runs, (r) => !r.red.length && r.got === r.of);
  if (b.stale) {
    score.push({ q: `Did the latest ${f} batch pass?`, now: `last run ${b.at.slice(0, 10)} on ${b.spec.split('@')[0]}: ${green} of ${b.runs.length} all green`, target: 'all', status: 'no data', at: b.at,
      action: `older than the newest spec run (${newest.split('@')[0]}): rerun ${f} to count it` });
    continue;
  }
  score.push({ q: `Did the latest ${f} batch pass?`, now: `${green} of ${b.runs.length} runs all green on ${b.spec.split('@')[0]}` + (b.runs.length ? ` (${b.runs.map((r) => r.got + '/' + r.of).join(', ')})` : ''),
    target: 'all', status: green === b.runs.length ? 'on track' : 'off track', at: b.at,
    action: green === b.runs.length ? '' : 'red: ' + [...new Set(b.runs.flatMap((r) => r.red))].join(', ') });
}
// The v1 KPIs are INSTALL.md Step 2.5's catalogue table too: same ids, same questions, both ways.
const k1 = kpis.filter((k) => k.version === 'v1');
const rows = Object.fromEntries([...spec.matchAll(/^\s*\| `([a-z]+(?:-[a-z]+)+)` \| [^|]+ \| ([^|]+?) \|/gm)].map((m) => [m[1], m[2].trim()]));
const drift = [
  ...k1.filter((k) => !(k.id in rows)).map((k) => `${k.id} not in the spec`),
  ...Object.keys(rows).filter((id) => !k1.some((k) => k.id === id)).map((id) => `${id} not in the template`),
  ...k1.filter((k) => k.id in rows && rows[k.id] !== k.question).map((k) => `${k.id} asks a different question`),
];
score.push({ q: 'Do the template and INSTALL.md agree on the v1 KPIs?', now: `${Object.keys(rows).length} in the spec, ${k1.length} in the template, ${drift.length} differences`, target: '0 differences',
  status: drift.length ? 'off track' : 'on track', action: drift.join('; ') });
for (const v of ['v2', 'v3']) {
  const ps = map.parts.filter((p) => p.version === v);
  score.push({ q: `How far is ${v}?`, now: `${count(ps, (p) => p.state !== 'planned')} of ${ps.length} parts specified`, target: '', status: 'not yet needed', action: '' });
}
score.push({ q: 'How many todo items are open?', now: `${open} open in backlog.md`, target: '', status: 'calibrating', action: 'no target yet' });

let commit = '';
try { commit = execSync('git log -1 --format=%h', { encoding: 'utf8' }).trim(); } catch {}
const data = JSON.stringify({ map, kpis, score, latest, commit, at: new Date().toISOString() }).replace(/</g, '\\u003c');

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Botracer</title>
<style>
:root{--bg:#f7f7f5;--panel:#fff;--ink:#1d1d1b;--mute:#6b6b66;--line:#e2e1dc;--accent:#2f5bd3;
--off:#c0392b;--offbg:#fbeae8;--nod:#8a6d00;--nodbg:#fbf3d9;--cal:#5b4fc4;--calbg:#ecebfa;--on:#1e7a46;--onbg:#e3f3ea;--nyn:#7a7a75;--nynbg:#efefec;
--v1:#1e7a46;--v1bg:#e3f3ea;--v2:#2f5bd3;--v2bg:#e6ecfb;--v3:#7a4fc4;--v3bg:#f0e9fb;--wp:#b4531f;--wa:#2f5bd3;--wm:#5f6b6b}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#151515;--panel:#1f1f1e;--ink:#ecebe6;--mute:#9a9a94;--line:#33332f;--accent:#7f9cf5;
--off:#ff7b6b;--offbg:#3a1f1c;--nod:#e6c450;--nodbg:#36301a;--cal:#a99ff5;--calbg:#27243f;--on:#5fd08f;--onbg:#183324;--nyn:#9a9a94;--nynbg:#2a2a28;
--v1:#5fd08f;--v1bg:#183324;--v2:#7f9cf5;--v2bg:#1d2540;--v3:#c3a3f5;--v3bg:#2c2240;--wp:#f0a070;--wa:#7f9cf5;--wm:#a3adad}}
:root[data-theme=dark]{--bg:#151515;--panel:#1f1f1e;--ink:#ecebe6;--mute:#9a9a94;--line:#33332f;--accent:#7f9cf5;
--off:#ff7b6b;--offbg:#3a1f1c;--nod:#e6c450;--nodbg:#36301a;--cal:#a99ff5;--calbg:#27243f;--on:#5fd08f;--onbg:#183324;--nyn:#9a9a94;--nynbg:#2a2a28;
--v1:#5fd08f;--v1bg:#183324;--v2:#7f9cf5;--v2bg:#1d2540;--v3:#c3a3f5;--v3bg:#2c2240;--wp:#f0a070;--wa:#7f9cf5;--wm:#a3adad}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 system-ui,-apple-system,Segoe UI,sans-serif}
main{max-width:1100px;margin:0 auto;padding:20px 16px 48px}
header h1{font-size:22px;margin:0 0 4px}header p{margin:0;color:var(--mute);font-size:13px}
nav{display:flex;gap:4px;margin:18px 0 14px;border-bottom:1px solid var(--line);overflow-x:auto}
nav button{background:none;border:0;border-bottom:2px solid transparent;color:var(--mute);font:inherit;padding:8px 12px;cursor:pointer;white-space:nowrap}
nav button[aria-selected=true]{color:var(--ink);border-color:var(--accent);font-weight:600}
.sum{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}
.chip{white-space:nowrap;border-radius:999px;padding:2px 10px;font-size:13px;font-weight:600}
.s-off{color:var(--off);background:var(--offbg)}.s-nod{color:var(--nod);background:var(--nodbg)}.s-cal{color:var(--cal);background:var(--calbg)}.s-on{color:var(--on);background:var(--onbg)}.s-nyn{color:var(--nyn);background:var(--nynbg)}
.ver{white-space:nowrap;border-radius:4px;padding:0 5px;font-size:11px;font-weight:700;letter-spacing:.03em}
.ver-v1{color:var(--v1);background:var(--v1bg)}.ver-v2{color:var(--v2);background:var(--v2bg)}.ver-v3{color:var(--v3);background:var(--v3bg)}
.kpi{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-bottom:8px}
.kpi h3{margin:0;font-size:15px}.meta{color:var(--mute);font-size:13px}.act{font-size:13px;margin-top:2px}.act b{color:var(--accent)}
.bar{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;align-items:center}
.bar span{font-size:12px;color:var(--mute);margin-right:2px}
.bar button{font:inherit;font-size:13px;background:var(--panel);color:var(--ink);border:1px solid var(--line);border-radius:999px;padding:4px 12px;cursor:pointer}
.bar button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:#fff}
.lanes{display:grid;grid-template-columns:repeat(var(--cols,4),1fr);gap:10px 30px;position:relative}
.lane.under{grid-column:1/-1;display:flex;flex-direction:column;border-top:2px solid var(--line);padding-top:22px;margin-top:16px}.lane.under .row{order:-1;display:grid;grid-template-columns:repeat(var(--cols,4),1fr);gap:0 30px}.lane.under .ln{min-height:0}
.wires{position:absolute;left:0;top:0;pointer-events:none;overflow:visible;z-index:2}
.wires .halo{fill:none;stroke:var(--bg);stroke-width:6;stroke-linecap:round}
.wires .wj{fill:none;stroke:var(--accent);stroke-width:2;stroke-linecap:round;transition:opacity .15s}
.wires .faded{opacity:.15}.wires .focus{stroke-width:3}
.wires .num{pointer-events:auto;cursor:pointer}.wires .num circle{fill:var(--accent);stroke:var(--bg);stroke-width:2}
.wires .num text{fill:#fff;font:700 11px system-ui,sans-serif;text-anchor:middle}
.wires .tag rect{fill:var(--panel);stroke:var(--accent)}.wires .tag text{fill:var(--ink);font:600 12px system-ui,sans-serif}
.steps li{cursor:pointer;border-radius:6px;padding:2px 4px}.steps li:hover,.steps li.on{background:var(--v2bg)}
.lane h4{margin:0 0 6px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--mute)}
.part{display:block;width:100%;text-align:left;background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:8px 10px;margin-bottom:6px;font:inherit;color:inherit;cursor:pointer;position:relative;transition:opacity .15s}
.part .t{display:flex;gap:6px;align-items:baseline;justify-content:space-between}
.part small{display:block;color:var(--mute);font-size:12px}
.part .pl{display:block;font-size:12.5px;line-height:1.35;margin:3px 0 4px}
.tech .part .pl{display:none}
.who{display:inline-flex;gap:3px;flex-wrap:wrap}.w{white-space:nowrap;border-radius:4px;padding:0 5px;font-size:11px;font-weight:600;border:1px solid}
.w-person{color:var(--wp);border-color:var(--wp)}.w-agent{color:var(--wa);border-color:var(--wa)}.w-machine{color:var(--wm);border-color:var(--wm)}
.intro{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-bottom:14px}.intro p{margin:0 0 8px}
.legend{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:13px;align-items:baseline}.legend .meta{font-size:13px}.legend>.ver,.legend>.who{justify-self:start}
.lane .ln{font-size:12px;color:var(--mute);margin:-4px 0 8px;min-height:2.7em}
.part.planned{border-style:dashed}.part.planned .t b{color:var(--mute);font-weight:600}
.part.red{border-color:var(--off)}.part.red small{color:var(--off)}
.part .t b{font-weight:600}
.dim .part:not(.lit){opacity:.28}.part.lit{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.hide{display:none}
.detail{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-top:12px}
.detail h3{margin:0 0 4px;font-size:16px}.detail ol,.detail ul{margin:6px 0 0;padding-left:20px}.detail li{margin-bottom:4px}
.detail code{font-size:12.5px}.miss{color:var(--off)}.ok{color:var(--on)}
.tbl{overflow-x:auto;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
table{border-collapse:collapse;font-size:13px;width:100%}th,td{padding:6px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}th{background:var(--panel);color:var(--mute);font-weight:600}
td.q{min-width:220px}
.vers{margin:0 0 14px;padding:0;list-style:none}.vers li{margin-bottom:4px;font-size:14px}
footer{margin-top:24px;color:var(--mute);font-size:12px}
@media (max-width:760px){.lanes{grid-template-columns:1fr 1fr}}
@media (max-width:420px){.lanes{grid-template-columns:1fr}.lanes.dim{padding-left:30px}}
.lanes.dim{padding-top:22px}
</style></head><body><main>
<header><h1>Botracer</h1>
<p>Every part the installer plans, marked v1, v2 or v3, and how far Botracer has got on each. Generated by <code>dashboard/build.mjs</code> from the template catalogue, INSTALL.md and sim/results.log; never edited by hand. Commit <span id="commit"></span>, built <span id="age"></span>.</p></header>
<nav role="tablist"><button role="tab" data-v="map" aria-selected="true">Map</button><button role="tab" data-v="score" aria-selected="false">Scorecard</button><button role="tab" data-v="kpis" aria-selected="false">KPI catalogue</button></nav>
<section id="v-map"></section><section id="v-score" hidden></section><section id="v-kpis" hidden></section>
<footer>The catalogue is <code>template/harness/dashboard/map.json</code> and <code>kpis.json</code>: an install copies its own version's parts and KPIs, in the project's words. Refresh: <code>node dashboard/build.mjs</code>.</footer>
</main>
<script id="data" type="application/json">${data}</script>
<script>
const D = JSON.parse(document.getElementById('data').textContent);
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const CLS = { 'off track': 's-off', 'no data': 's-nod', calibrating: 's-cal', 'on track': 's-on', 'not yet needed': 's-nyn' };
const STATE = { 'sim-checked': 'sim-checked', awaiting: 'specified, sim check not run yet', specified: 'specified, no sim check', red: 'red in the latest sim batch', planned: 'planned' };
const WHO = { person: 'person', agent: 'AI agent', machine: 'machine' };
const who = (ws) => '<span class="who">' + ws.map((w) => '<span class="w w-' + esc(w) + '">' + WHO[w] + '</span>').join('') + '</span>';
const ver = (v) => '<span class="ver ver-' + esc(v) + '">' + esc(v) + '</span>';
$('#commit').textContent = D.commit || '?';
const age = (Date.now() - Date.parse(D.at)) / 864e5;
$('#age').textContent = age < 1 / 24 ? 'just now' : age < 1 ? Math.round(age * 24) + ' h ago' : Math.floor(age) + ' days ago';
const M = D.map, P = Object.fromEntries(M.parts.map((p) => [p.id, p])), K = Object.fromEntries(D.kpis.map((k) => [k.id, k]));
const RANK = { v1: 1, v2: 2, v3: 3 };
let upTo = 3, J = null, sel = null, tech = false, fs = -1;
function mapView() {
  const shown = (p) => RANK[p.version] <= upTo;
  const lit = J ? J.steps.flatMap((s) => [s[0], s[1]]) : [];
  const tally = (v) => { const ps = M.parts.filter((p) => p.version === v); const c = (s) => ps.filter((p) => p.state === s).length;
    return ver(v) + ' ' + ps.length + ' parts: ' + [c('sim-checked') + ' sim-checked', c('awaiting') + c('specified') + ' specified only', c('red') ? c('red') + ' red' : '', c('planned') + ' planned'].filter(Boolean).join(', '); };
  $('#v-map').innerHTML = '<div class="intro"><p>' + esc(M.intro) + '</p><div class="legend">' + Object.entries(M.who).map(([w, t]) => who([w]) + '<span class="meta">' + esc(t) + '</span>').join('') +
    '<span class="ver ver-v1">v1</span><span class="meta">The version a part arrives in, below. A dashed box is planned: nothing written for it yet.</span></div></div>' +
    '<ul class="vers">' + Object.entries(M.versions).map(([v, t]) => '<li>' + tally(v) + '. <span class="meta">' + esc(t) + '</span></li>').join('') + '</ul>' +
    '<div class="bar"><span>Show</span>' + [[1, 'v1'], [2, 'v1 + v2'], [3, 'all']].map(([n, l]) => '<button data-up="' + n + '" aria-pressed="' + (upTo === n) + '">' + l + '</button>').join('') + '</div>' +
    '<div class="bar"><span>Boxes</span>' + [[false, 'plain'], [true, 'compact']].map(([t, l]) => '<button data-tech="' + t + '" aria-pressed="' + (tech === t) + '">' + l + '</button>').join('') + '</div>' +
    '<div class="bar"><span>Workflows</span>' + M.journeys.filter((j) => RANK[j.version] <= upTo).map((j) => '<button data-j="' + esc(j.id) + '" aria-pressed="' + (J?.id === j.id) + '">' + esc(j.name) + ' ' + ver(j.version) + '</button>').join('') + '</div>' +
    '<div id="lanes" class="lanes' + (J ? ' dim' : '') + (tech ? ' tech' : '') + '" style="--cols:' + M.lanes.filter((l) => l !== M.bottom).length + '"><svg class="wires" id="wires" aria-hidden="true"></svg>' + M.lanes.filter((l) => l !== M.bottom).concat(M.bottom ? [M.bottom] : []).map((l) => '<div class="lane' + (l === M.bottom ? ' under' : '') + '"><h4>' + esc(l) + '</h4><div class="ln">' + esc(M.laneNotes[l]) + '</div><div class="row">' + M.parts.filter((p) => p.lane === l).map((p) => {
      return '<button class="part ' + p.state + (lit.includes(p.id) ? ' lit' : '') + (shown(p) ? '' : ' hide') + '" data-p="' + esc(p.id) + '">' +
        '<span class="t"><b>' + esc(p.title) + '</b>' + ver(p.version) + '</span><span class="pl">' + esc(p.plain) + '</span>' + who(p.who) + '<small>' + STATE[p.state] + '</small></button>';
    }).join('') + '</div></div>').join('') + '</div><div class="detail" id="detail"></div>';
  document.querySelectorAll('[data-up]').forEach((b) => b.onclick = () => { upTo = +b.dataset.up; if (J && RANK[J.version] > upTo) J = null; mapView(); });
  document.querySelectorAll('[data-tech]').forEach((b) => b.onclick = () => { tech = b.dataset.tech === 'true'; mapView(); });
  document.querySelectorAll('[data-j]').forEach((b) => b.onclick = () => { J = J?.id === b.dataset.j ? null : M.journeys.find((j) => j.id === b.dataset.j); sel = null; fs = -1; mapView(); });
  document.querySelectorAll('[data-p]').forEach((b) => b.onclick = () => { sel = b.dataset.p; part(sel); });
  if (sel) part(sel);
  else if (J) $('#detail').innerHTML = '<h3>' + esc(J.name) + ' ' + ver(J.version) + '</h3><div class="meta">' + esc(J.summary) + '</div><ol class="steps">' + J.steps.map((s, i) => '<li data-s="' + i + '"' + (fs === i ? ' class="on"' : '') + '><b>' + esc(P[s[0]].title) + ' → ' + esc(P[s[1]].title) + '</b> <i>' + esc(s[2]) + '</i>' +
      [s[0], s[1]].filter((id) => RANK[P[id].version] > RANK[J.version]).map((id) => ' ' + ver(P[id].version)).join('') + '<br>' + esc(s[3]) + '</li>').join('') + '</ol>';
  if (!sel && J) document.querySelectorAll('[data-s]').forEach((li) => li.onclick = () => focusStep(+li.dataset.s));
  wires(); requestAnimationFrame(wires);
  if (sel || J) return;
  $('#detail').innerHTML = '<div class="meta">Pick a workflow to wire up the parts it passes through, numbered step by step (click a number or a step to follow it), or a part for what it is, when an install gets it, and Botracer\\'s evidence for it. The boxes say who does the work: a person, an AI agent, or a machine (a script that always runs the same way).</div>';
}
function focusStep(i) {
  fs = fs === i ? -1 : i;
  document.querySelectorAll('[data-s]').forEach((li) => li.classList.toggle('on', +li.dataset.s === fs));
  wires();
}
// one wire per journey step, from box to box, numbered in step order
function wires() {
  const svg = $('#wires'), box = $('#lanes');
  if (!svg || !box) return;
  const W = box.offsetWidth, H = box.offsetHeight, cr = box.getBoundingClientRect();
  svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  if (!J || !W) { svg.innerHTML = ''; return; }
  const rect = (id) => { const el = box.querySelector('[data-p="' + id + '"]'); if (!el || !el.offsetParent) return null;
    const r = el.getBoundingClientRect(); return { x: r.left - cr.left, y: r.top - cr.top, w: r.width, h: r.height, cx: r.left - cr.left + r.width / 2, cy: r.top - cr.top + r.height / 2 }; };
  const items = [];
  J.steps.forEach((s, i) => { const A = rect(s[0]), B = rect(s[1]); if (A && B) items.push({ i, A, B, tag: s[2], self: s[0] === s[1] }); });
  // which side each end leaves by: facing sides across columns; the roomier side within one
  items.forEach((it) => {
    const { A, B } = it, dx = B.cx - A.cx;
    if (!it.self && Math.abs(dx) > (A.w + B.w) / 4) { it.sa = dx > 0 ? 'R' : 'L'; it.sb = dx > 0 ? 'L' : 'R'; it.h = true; }
    else { const side = A.x + A.w + 40 > W ? 'L' : 'R'; it.sa = it.sb = side; }
  });
  // spread the ends that meet one side of one box
  const ends = {};
  items.forEach((it) => { for (const [e, R, sd, o] of [['a', it.A, it.sa, it.B], ['b', it.B, it.sb, it.A]]) (ends[R.x + ',' + R.y + sd] = ends[R.x + ',' + R.y + sd] || []).push({ it, e, R, o: o.cy + (e === 'b' && it.self ? 1 : 0) }); });
  Object.values(ends).forEach((l) => { l.sort((u, v) => u.o - v.o); const n = l.length, span = Math.min(l[0].R.h - 14, (n - 1) * 12);
    l.forEach((x, k) => { x.it['o' + x.e] = n === 1 ? 0 : -span / 2 + span * k / (n - 1); }); });
  const f = (n) => n.toFixed(1), bow = {}, cols = getComputedStyle(box).gridTemplateColumns.split(' ').length;
  let over = 0;
  const round = (q) => { let d = 'M' + f(q[0][0]) + ',' + f(q[0][1]);
    for (let i = 1; i < q.length - 1; i++) { const [px, py] = q[i - 1], [x, y] = q[i], [nx, ny] = q[i + 1], l1 = Math.hypot(x - px, y - py), l2 = Math.hypot(nx - x, ny - y), r = Math.min(8, l1 / 2, l2 / 2);
      d += ' L' + f(x - (x - px) / l1 * r) + ',' + f(y - (y - py) / l1 * r) + ' Q' + f(x) + ',' + f(y) + ' ' + f(x + (nx - x) / l2 * r) + ',' + f(y + (ny - y) / l2 * r); }
    const e = q[q.length - 1]; return d + ' L' + f(e[0]) + ',' + f(e[1]); };
  const along = (q, t) => { const seg = q.slice(1).map((v, i) => Math.hypot(v[0] - q[i][0], v[1] - q[i][1])); let r = t * seg.reduce((a, b) => a + b, 0);
    for (let i = 0; i < seg.length; i++) { if (r <= seg[i]) { const k = seg[i] ? r / seg[i] : 0; return [q[i][0] + (q[i + 1][0] - q[i][0]) * k, q[i][1] + (q[i + 1][1] - q[i][1]) * k]; } r -= seg[i]; }
    return q[q.length - 1]; };
  const bez = (p, c1, c2, q, t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * p[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * q[k]); };
  let paths = '', nums = '';
  const placed = [];
  items.forEach((it) => {
    const { A, B } = it, pa = [it.sa === 'R' ? A.x + A.w : A.x, A.cy + (it.oa || 0)], pb = [it.sb === 'R' ? B.x + B.w : B.x, B.cy + (it.ob || 0)];
    if (it.self) { pa[1] -= 8; pb[1] += 8; }
    let c1, c2, d, pts = null;
    const cw = W / cols, ca = Math.floor(A.cx / cw), cb = Math.floor(B.cx / cw);
    if (it.h && Math.abs(cb - ca) > 1) {
      // skips a column: out into the gutter, over the top, down the gutter beside the target
      const sg = cb > ca ? 1 : -1, yT = 8 + 6 * (over++ % 3);
      pts = [pa, [pa[0] + sg * 15, pa[1]], [pa[0] + sg * 15, yT], [pb[0] - sg * 15, yT], [pb[0] - sg * 15, pb[1]], pb];
      d = round(pts);
    } else if (it.h) { const k = Math.max(24, Math.abs(pb[0] - pa[0]) / 2), sg = pb[0] > pa[0] ? 1 : -1; c1 = [pa[0] + sg * k, pa[1]]; c2 = [pb[0] - sg * k, pb[1]]; }
    else { const key = it.sa + Math.round(A.x), b = bow[key] = (bow[key] ?? -1) + 1, sg = it.sa === 'R' ? 1 : -1, k = sg * (it.self ? 24 : 14 + (b % 3) * 7);
      c1 = [pa[0] + k, pa[1]]; c2 = [pb[0] + k, pb[1]]; }
    if (!pts) d = 'M' + f(pa[0]) + ',' + f(pa[1]) + ' C' + f(c1[0]) + ',' + f(c1[1]) + ' ' + f(c2[0]) + ',' + f(c2[1]) + ' ' + f(pb[0]) + ',' + f(pb[1]);
    const cls = fs < 0 ? '' : fs === it.i ? ' focus' : ' faded';
    paths += '<path class="halo' + cls + '" d="' + d + '"/><path class="wj' + cls + '" d="' + d + '" marker-end="url(#arrow)"/>';
    let at = null;
    const pt = (t) => pts ? along(pts, t) : bez(pa, c1, c2, pb, t);
    for (const t of pts ? [0.8, 0.7, 0.88, 0.6] : [0.5, 0.4, 0.6, 0.3, 0.7, 0.22, 0.78]) { const p = pt(t); if (placed.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 24)) { at = p; break; } }
    at = at || pt(pts ? 0.8 : 0.5); placed.push(at);
    nums += '<g class="num' + cls + '" data-n="' + it.i + '"><circle cx="' + f(at[0]) + '" cy="' + f(at[1]) + '" r="10"/><text x="' + f(at[0]) + '" y="' + f(at[1] + 4) + '">' + (it.i + 1) + '</text></g>';
    if (fs === it.i) { const tw = it.tag.length * 6.8 + 14, tx = at[0] + 14 + tw > W ? at[0] - 14 - tw : at[0] + 14;
      nums += '<g class="tag"><rect x="' + f(tx) + '" y="' + f(at[1] - 11) + '" width="' + f(tw) + '" height="22" rx="4"/><text x="' + f(tx + 7) + '" y="' + f(at[1] + 4) + '">' + esc(it.tag) + '</text></g>'; }
  });
  svg.innerHTML = '<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" style="fill:var(--accent)"/></marker></defs>' + paths + nums;
  svg.querySelectorAll('[data-n]').forEach((g) => g.onclick = () => focusStep(+g.dataset.n));
}
let rz = 0; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(wires); });
function part(id) {
  const p = P[id], e = p.evidence;
  $('#detail').innerHTML = '<h3>' + esc(p.title) + ' ' + ver(p.version) + '</h3><div>' + esc(p.plain) + '</div>' +
    '<div style="margin-top:6px"><b>Who:</b> ' + who(p.who) + ' <span class="meta">' + p.who.map((w) => esc(M.who[w])).join(' ') + '</span></div>' +
    '<div style="margin-top:6px"><b>In detail:</b> ' + esc(p.what) + '</div>' +
    '<div class="meta" style="margin-top:6px"><b>An install gets it when:</b> ' + esc(p.when) + '</div>' +
    (p.files.length ? '<div class="meta"><b>Installed as:</b> ' + p.files.map((f) => '<code>' + esc(f) + '</code>').join(' · ') + '</div>' : '<div class="meta"><b>Installed as:</b> no file of its own</div>') +
    (p.kpis.length ? '<div class="meta"><b>KPIs:</b> ' + p.kpis.map((k) => esc(K[k].question) + ' ' + ver(K[k].version)).join(' · ') + '</div>' : '') +
    '<div style="margin-top:8px"><b>Botracer:</b> ' + STATE[p.state] + '</div>' +
    (e.spec.length ? '<ul>' + e.spec.map((s) => '<li class="' + (e.found.includes(s) ? 'ok' : 'miss') + '">INSTALL.md ' + (e.found.includes(s) ? 'says' : 'lacks') + ' <code>' + esc(s) + '</code></li>').join('') +
      e.checks.map((c) => '<li class="' + (c.state === 'green' ? 'ok' : c.state === 'red' ? 'miss' : '') + '"><code>' + esc(c.id) + '</code> ' + esc(c.state) + (c.where.length ? ' (' + esc(c.where.join(', ')) + ')' : '') + '</li>').join('') + '</ul>'
      : '<div class="meta">Nothing in the spec yet.</div>');
}
function scoreView() {
  const order = ['off track', 'no data', 'calibrating', 'on track', 'not yet needed'];
  const ks = [...D.score].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  $('#v-score').innerHTML = '<div class="sum">' + order.map((s) => '<span class="chip ' + CLS[s] + '">' + ks.filter((k) => k.status === s).length + ' ' + s + '</span>').join('') + '</div>' +
    ks.map((k) => '<div class="kpi"><h3>' + esc(k.q) + ' <span class="chip ' + CLS[k.status] + '">' + esc(k.status) + '</span></h3><div class="meta">' + esc(k.now) + ' · target ' + (k.target ? esc(k.target) : '<i>none</i>') + (k.at ? ' · ' + esc(k.at) : '') + '</div>' +
      (k.action ? '<div class="act"><b>→</b> ' + esc(k.action) + '</div>' : '') + '</div>').join('');
}
function kpisView() {
  const used = (id) => M.parts.filter((p) => p.kpis.includes(id)).map((p) => p.title).join(', ');
  $('#v-kpis').innerHTML = '<p class="meta">The fixed catalogue an install picks from. v1 KPIs are measured by an installed <code>measure.mjs</code>; v2 and v3 are planned, and their targets provisional.</p><div class="tbl"><table><thead><tr><th>Version</th><th>Question</th><th>Group</th><th>Target</th><th>Parts</th></tr></thead><tbody>' +
    D.kpis.map((k) => '<tr><td>' + ver(k.version) + '</td><td class="q">' + esc(k.question) + '<br><code class="meta">' + esc(k.id) + '</code></td><td>' + esc(k.group) + '</td><td>' + (k.target ? esc(k.target) : '<i>none</i>') + (k.provisional ? ' <i class="meta">provisional</i>' : '') + '</td><td>' + esc(used(k.id)) + '</td></tr>').join('') + '</tbody></table></div>';
}
document.querySelectorAll('[role=tab]').forEach((t) => t.onclick = () => {
  document.querySelectorAll('[role=tab]').forEach((x) => x.setAttribute('aria-selected', x === t));
  for (const v of ['map', 'score', 'kpis']) $('#v-' + v).hidden = v !== t.dataset.v;
  if (t.dataset.v === 'map') wires();
});
mapView(); scoreView(); kpisView();
</script></body></html>
`;
fs.writeFileSync('dashboard/index.html', html);
const by = (v) => map.parts.filter((p) => p.version === v);
console.log(`dashboard: dashboard/index.html (${['v1', 'v2', 'v3'].map((v) => `${v} ${by(v).length}`).join(', ')} parts; v1: ${sim1} sim-checked, ${spec1} specified of ${v1.length})`);
for (const s of score) console.log(`${s.status.padEnd(14)} ${s.q}  ${s.now}${s.action ? '  → ' + s.action : ''}`);
