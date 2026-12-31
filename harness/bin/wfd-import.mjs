#!/usr/bin/env node
// Map import (Intake, card `wfd-import`; INSTALL.md Step 1, *When a design was handed over*). A
// Designer map pre-fills the install's step questions: the steps, who does each, the risk
// marks, whether a person checks the output, volume, cost per run, and the level-table rows each
// step fires. The owner confirms them in one batch instead of answering each. A value is the
// owner's only once they confirm it; the map never decides a control on its own. Node only.
//   node harness/bin/wfd-import.mjs [map] [--workflow <id|name>]   write the proposal and its summary
//   node harness/bin/wfd-import.mjs --confirm "<name>"             the owner confirmed (after any corrections)
// The map: project.botracer (format botracer-project/1, the project's own designs) or a designer
// export (format gate-and-ledger/v3, e.g. plan.json); default project.botracer, then plan.json, at
// the root. An export handed over needs approved.json beside it whose sha256 matches the file;
// without one it is a draft: its steps are listed to ask about, never pre-filled.
// Writes harness/import/proposed.json and harness/import/summary.md. To correct a value, edit it in
// proposed.json (steps[].marks, attended, modelCall, perMonth, costPerRun; marksStated: true for a
// step the owner says touches none of the four marks) before --confirm;
// --confirm recomputes the rows from the corrected values, lists each correction as a design and
// reality disagreement, and records who confirmed and when. Where harness/bin/cases.mjs exports
// CONFIRMERS, only a name in it may confirm. Rows come from the level table's named constants
// (VOLUME_TRACED 100, VOLUME_HIGH 1000 runs a month, BUDGET_GATEWAY 200 a month). What the map
// can't say is always asked: whether a person's free-text request reaches the model (row L), the
// worst silent break, whether code exists (row I), more than one model provider (row H).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`wfd-import: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const OUT = path.join(ROOT, 'harness/import');
const PROPOSED = path.join(OUT, 'proposed.json'), SUMMARY = path.join(OUT, 'summary.md');
const VOLUME_TRACED = 100, VOLUME_HIGH = 1000, BUDGET_GATEWAY = 200;
const MARKS = ['money', 'customer-facing', 'irreversible', 'personal-data'];
const WHO = { gate: 'person', agent: 'agent', augmented: 'person + agent', tool: 'script' };
const round = (n) => Math.round(n * 100) / 100;
const sha = (t) => createHash('sha256').update(t).digest('hex');

// ── Reading the map ───────────────────────────────────────────────────────────
function load(file) {
  const abs = path.resolve(ROOT, file);
  if (!existsSync(abs)) die(`no map at ${file}`);
  const text = readFileSync(abs, 'utf8');
  let doc; try { doc = JSON.parse(text); } catch (e) { die(`${file} isn't valid JSON (${e.message})`); }
  let wf, approval;
  if (doc.format === 'botracer-project/1') {
    const list = Array.isArray(doc.workflows) ? doc.workflows : [];
    if (!list.length) die(`${file} holds no workflow yet: draw one in the designer first`);
    const want = opt('--workflow');
    wf = want ? list.find((w) => w.id === want || w.name === want) : list.length === 1 ? list[0] : null;
    if (!wf) die(want ? `no workflow "${want}" in ${file}; it has: ${list.map((w) => `${w.id} (${w.name})`).join(', ')}`
      : `${file} has ${list.length} workflows; say which one with --workflow <id>: ${list.map((w) => `${w.id} (${w.name})`).join(', ')}`);
    approval = { kind: 'project', text: `the project's own design file (${path.basename(file)})` };
  } else if (doc.format === 'gate-and-ledger/v3') {
    wf = doc;
    const ap = path.join(path.dirname(abs), 'approved.json');
    let a = null; try { a = JSON.parse(readFileSync(ap, 'utf8')); } catch { /* none */ }
    if (!a) approval = { kind: 'draft', text: 'a draft: no approved.json beside it' };
    else if (a.sha256 !== sha(text)) approval = { kind: 'draft', text: 'a draft: approved.json does not match this file (it changed after approval)' };
    else approval = { kind: 'approved', text: `approved by ${a.approvedBy}${a.role ? `, ${a.role}` : ''}, ${a.date}`, by: a.approvedBy, on: a.date };
  } else die(`${file} is not a Designer map (format ${JSON.stringify(doc.format)}; wanted botracer-project/1 or gate-and-ledger/v3)`);
  if (!Array.isArray(wf.nodes) || !wf.nodes.length) die(`the workflow in ${file} has no steps`);
  return { file: path.relative(ROOT, abs), hash: sha(text), wf, approval };
}

// Facts about each step, as the designer prices them (designer: nodeDesignCost, stepCount).
function derive(wf) {
  const rate = Number(wf.rate) || 0, runs = Number(wf.runs) || 0;
  const it = wf.iteration && wf.iteration.weeks > 0 ? wf.iteration : null;
  const perMonthFactor = it ? (52 / 12) / Number(it.weeks) : 1;
  const nodes = wf.nodes.filter((n) => n && n.id);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const outs = new Map(nodes.map((n) => [n.id, []]));
  for (const c of wf.conns || []) if (outs.has(c.from) && byId.has(c.to)) outs.get(c.from).push(c.to);
  const isCheck = (n) => (n.type === 'gate' || n.type === 'augmented') && !n.config?.advisory && !n.config?.offFlow;
  // Attended: a person does the step, or every path from it to an end passes a person's check.
  const attended = (n) => {
    if (n.type === 'gate' || n.type === 'augmented') return true;
    const seen = new Set();
    const free = (id) => {   // true if some path from id reaches an end with no check on it
      if (seen.has(id)) return false; seen.add(id);
      const x = byId.get(id);
      if (x !== n && isCheck(x)) return false;
      const next = outs.get(id) || [];
      if (!next.length) return true;
      return next.some(free);
    };
    return !free(n.id);
  };
  const subsPerMonth = (wf.subscriptions || []).reduce((a, s) => a + (Number(s.seatPrice) || 0) * (Number(s.seats) || 0), 0);
  const steps = [];
  for (const n of nodes) {
    if (!WHO[n.type]) continue;   // trigger and output are where work starts and ends, not steps
    const c = n.config || {};
    const count = typeof c.perIteration === 'number' && c.perIteration >= 0 ? c.perIteration : runs;
    const people = (n.type === 'gate' || n.type === 'augmented') && Number(c.people) >= 1 ? Math.ceil(c.people) : 1;
    const model = (n.type === 'agent' || n.type === 'augmented') && c.mode !== 'subscription' ? (Number(c.api) || 0) : 0;
    const share = n.type === 'augmented' ? (c.humanShare ?? 0.5) : n.type === 'gate' ? 1 : 0;
    const human = rate * (Number(c.manualMinutes) || 0) * share * people / 60;
    const marks = Array.isArray(c.riskMarks) ? c.riskMarks.filter((m) => MARKS.includes(m)) : [];
    steps.push({
      id: n.id, title: n.title || n.id, who: WHO[n.type],
      marks, marksStated: Array.isArray(c.riskMarks) && c.riskMarks.length > 0,
      attended: attended(n), modelCall: n.type === 'agent' || n.type === 'augmented',
      perMonth: round(count * perMonthFactor), costPerRun: round(model + human),
      ...(c.mustStayHuman ? { mustStayHuman: true } : {}), ...(c.offFlow ? { offFlow: true } : {}),
      modelMonthly: round(model * count * perMonthFactor),
    });
  }
  const budget = round(subsPerMonth + steps.reduce((a, s) => a + s.modelMonthly, 0));
  for (const s of steps) delete s.modelMonthly;
  return { steps, budget, subsPerMonth: round(subsPerMonth), currency: wf.currency || '', iteration: it ? `${it.name} of ${it.weeks} weeks` : null };
}

// The level table (docs/LEVEL-TABLE.md §1), from a step's values. "ask:" means the map can't say.
function rows(s, budget) {
  const r = [], ask = [];
  const risky = s.marks.some((m) => ['money', 'irreversible', 'customer-facing'].includes(m));
  r.push('A');
  if (s.modelCall) r.push('B', 'C');
  if (risky && !s.attended) r.push('D');
  if (s.marks.includes('personal-data')) r.push('E');
  if (s.perMonth >= VOLUME_TRACED) r.push('F');
  if (!s.attended) r.push('G');
  if (s.modelCall) { if (s.perMonth >= VOLUME_TRACED || budget >= BUDGET_GATEWAY) r.push('H'); else ask.push('H: does it use more than one model provider?'); }
  ask.push('I: is there code for this step yet?');
  if (s.modelCall && s.perMonth >= VOLUME_HIGH) r.push('J');
  if (s.marks.includes('personal-data') && s.perMonth >= VOLUME_HIGH) r.push('K');
  if (s.modelCall) ask.push('L: does a person\'s free-text request reach the model (a message, a ticket)?');
  if (!s.marksStated) ask.unshift('marks: the map states none for this step; not stated is not safe. Money, customer-facing, irreversible, personal data?');
  ask.push('worst silent break: what goes wrong here without anyone noticing?');
  return { rows: r.sort(), toAsk: ask };
}

function summary(p) {
  const cur = p.currency || '';
  const lines = [`# Map import: ${p.source.name}`, '',
    `From ${p.source.file} (${p.source.approval}). Volumes are runs a month${p.source.iteration ? ` (the map counts per ${p.source.iteration})` : ''}; costs are per run, as the map prices them.`, ''];
  if (p.draft) {
    lines.push('**This design is a draft**, so nothing below is pre-filled: the steps are the list to ask about, one by one.', '');
    for (const s of p.steps) lines.push(`- ${s.id}: ${s.title} (${s.who})`);
  } else {
    lines.push(`**The design says** (status: ${p.status}${p.confirmedBy ? `, confirmed by ${p.confirmedBy} on ${p.confirmedOn}` : ''}):`, '');
    for (const s of p.steps) {
      lines.push(`- **${s.id}**, ${s.title}: ${s.who}; ${s.marks.length ? s.marks.join(', ') : s.marksStated ? 'touches none of the four' : 'marks not stated (asked)'}; ${s.attended ? 'a person checks it' : 'nobody checks it before it takes effect'}; ${s.modelCall ? 'calls a model' : 'no model'}; ${s.perMonth} a month; ${cur}${s.costPerRun} a run. Rows ${s.rows.join(' ')}${s.marksStated ? '' : ' so far (the marks may add more)'}.`);
    }
    lines.push('', `Model spend: about ${cur}${p.budget} a month (${cur}${p.subscriptions} of it subscriptions).`);
    if (p.corrections?.length) { lines.push('', '**Design and reality disagree** (the owner\'s answer is used):'); for (const c of p.corrections) lines.push(`- ${c.step} ${c.field}: the design says ${JSON.stringify(c.design)}, the owner says ${JSON.stringify(c.owner)}`); }
  }
  lines.push('', '**Still asked** (the map can\'t say): whether a person\'s free-text request reaches each model step (row L), the worst silent break per step, whether code exists, more than one model provider.');
  if (!p.draft && p.status !== 'confirmed') lines.push('', 'Confirm or correct, in one answer. Corrections go into harness/import/proposed.json; then `node harness/bin/wfd-import.mjs --confirm "<your name>"`.');
  return `${lines.join('\n')}\n`;
}

// ── --confirm ─────────────────────────────────────────────────────────────────
const who = opt('--confirm');
if (args.includes('--confirm')) {
  if (!who || who.startsWith('--')) die('say who confirms: --confirm "<name>"');
  if (!existsSync(PROPOSED)) die('nothing to confirm: run wfd-import.mjs on the map first');
  const p = JSON.parse(readFileSync(PROPOSED, 'utf8'));
  if (p.draft) die('a draft design is not pre-fill: get it approved (approved.json) or answer the step questions one by one');
  const cases = path.join(ROOT, 'harness/bin/cases.mjs');
  if (existsSync(cases)) {
    let list = null; try { list = (await import(pathToFileURL(cases).href)).CONFIRMERS; } catch { /* unreadable: no list */ }
    if (Array.isArray(list) && !list.includes(who)) die(`${who} is not among the people who confirm (CONFIRMERS: ${list.join(', ') || 'none'})`);
  }
  if (!existsSync(path.resolve(ROOT, p.source.file)) || sha(readFileSync(path.resolve(ROOT, p.source.file), 'utf8')) !== p.source.sha256) die(`the map ${p.source.file} changed since this proposal: run wfd-import.mjs again and put the new values to the owner`);
  const fresh = derive(load(p.source.file).wf);
  const corrections = [];
  for (const s of p.steps) {
    const d = fresh.steps.find((x) => x.id === s.id);
    if (!d) continue;
    for (const f of ['marks', 'marksStated', 'attended', 'modelCall', 'perMonth', 'costPerRun']) {
      if (JSON.stringify(f === 'marks' ? [...s[f]].sort() : s[f]) !== JSON.stringify(f === 'marks' ? [...d[f]].sort() : d[f])) corrections.push({ step: s.id, field: f, design: d[f], owner: s[f] });
    }
    if (corrections.some((c) => c.step === s.id && c.field === 'marks')) s.marksStated = true;
    Object.assign(s, rows(s, p.budget));
  }
  Object.assign(p, { status: 'confirmed', confirmedBy: who, confirmedOn: new Date().toISOString().slice(0, 10), corrections });
  writeFileSync(PROPOSED, `${JSON.stringify(p, null, 2)}\n`);
  writeFileSync(SUMMARY, summary(p));
  say(`confirmed by ${who}: ${p.steps.length} steps${corrections.length ? `; ${corrections.length} correction${corrections.length === 1 ? '' : 's'}, kept as design and reality disagree` : ', as the design says'}`);
  for (const c of corrections) say(`  ${c.step} ${c.field}: design ${JSON.stringify(c.design)}, owner ${JSON.stringify(c.owner)}`);
  process.exit(0);
}

// ── Propose ───────────────────────────────────────────────────────────────────
const mapArg = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--workflow');
const file = mapArg || ['project.botracer', 'plan.json'].find((f) => existsSync(path.join(ROOT, f)));
if (!file) die('no map to import: pass the path of a Designer map (project.botracer or an exported plan.json)');
if (existsSync(PROPOSED)) { try { if (JSON.parse(readFileSync(PROPOSED, 'utf8')).status === 'confirmed') die('harness/import/proposed.json is already confirmed; move it aside first if the design changed'); } catch { /* unreadable: rewrite */ } }
const m = load(file);
const d = derive(m.wf);
const draft = m.approval.kind === 'draft';
const p = {
  status: draft ? 'draft' : 'proposed', draft,
  source: { file: m.file, sha256: m.hash, name: m.wf.name || m.wf.id || '', workflow: m.wf.id || null, level: m.wf.level || null, approval: m.approval.text, iteration: d.iteration },
  currency: d.currency, budget: d.budget, subscriptions: d.subsPerMonth,
  steps: draft ? d.steps.map((s) => ({ id: s.id, title: s.title, who: s.who })) : d.steps.map((s) => ({ ...s, ...rows(s, d.budget) })),
  confirmedBy: '', confirmedOn: '',
};
mkdirSync(OUT, { recursive: true });
writeFileSync(PROPOSED, `${JSON.stringify(p, null, 2)}\n`);
writeFileSync(SUMMARY, summary(p));
const unmarked = draft ? 0 : p.steps.filter((s) => !s.marksStated).length;
say(`${p.steps.length} steps from ${m.file} (${m.approval.text})`);
say(draft ? 'a draft: listed to ask about, nothing pre-filled' : `proposed, not confirmed: put harness/import/summary.md to the owner in one question${unmarked ? `; ${unmarked} step${unmarked === 1 ? '' : 's'} with no marks stated, asked` : ''}`);
