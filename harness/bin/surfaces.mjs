#!/usr/bin/env node
// Surface adapters (Build, card `surfaces`; playbooks in harness/surfaces/). The same discipline for work that isn't
// code in a repository: scripts run by hand or by a scheduler, a SaaS tool run by a checklist, a low-code flow. This
// runs the outside checks for each surface the install lists. Shipped to installs as it is; Node only.
//   node harness/bin/surfaces.mjs                       check every surface; print faults (changes nothing)
//   node harness/bin/surfaces.mjs --run <step> [-- <command …>]   scripts: run the step through the wrapper and log
//                                                       the run with its outcome (exits with the script's own code)
//   node harness/bin/surfaces.mjs --tick "<item>" [--by <name>]   saas: tick a checklist item done today
// Settings: harness/surfaces.json → surfaces: [ one per surface, or the file is one surface itself ]
//   { name, kind: "scripts", steps: [{ name, command, everyHours }] }       each step ran through the wrapper within
//                                                                            everyHours, and its last run passed
//   { name, kind: "saas", checklist: "harness/surfaces/<x>.md", checks: [{ name, command }] }
//        checklist lines "- [x] <item> | every <n> days | done YYYY-MM-DD by <name>": red when an item is overdue or
//        was never done; each check command (an outside look at the tool: an export, an API read) exits 0 when fine
//   { name, kind: "lowcode", flow: "<exported flow JSON>", owners: { "<step>": "<name>" } }
//        every step has an owner (owners, the step's own owner field, or "owner: <name>" in its notes) and an error
//        path (the flow's error workflow, an error output that leads somewhere, or the step's onError / errorPath).
//        Reads an n8n export ({ nodes, connections, settings }) or a plain { steps: [{ name, owner, onError }] }.
// Runs and checks go to the run log (OPS_LOG, else harness/ops.json → log, else logs/ops.jsonl): a wrapped run as the
// watchdog's own lines { type: "run", helper: "script-<step>", run, event, outcome, why }, so the watchdog and the
// weekly report see it; each check as { type: "surface", surface, kind, ok, faults }. No settings is red.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`surfaces: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.resolve(ROOT, f), 'utf8')); } catch { return null; } };
const cfg = readJson('harness/surfaces.json');
if (!cfg) die('no surfaces: write harness/surfaces.json naming the surface (scripts, saas or lowcode) and where its steps live (harness/surfaces/*.md)');
const list = Array.isArray(cfg.surfaces) ? cfg.surfaces : cfg.kind ? [cfg] : [];
if (!list.length) die('harness/surfaces.json lists no surface');
const ops = readJson('harness/ops.json') || {};
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : path.resolve(ROOT, ops.log || 'logs/ops.jsonl');
const write = (e) => { mkdirSync(path.dirname(LOG), { recursive: true }); appendFileSync(LOG, `${JSON.stringify({ time: new Date().toISOString(), ...e })}\n`); };
const lines = () => (existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);
const slug = (s) => String(s).toLowerCase().replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '');
const DAY = 864e5, today = () => new Date().toISOString().slice(0, 10);

// ── scripts: the wrapper ────────────────────────────────────────────────────────
const ri = args.indexOf('--run');
if (ri >= 0) {
  const name = args[ri + 1];
  const step = list.filter((s) => s.kind === 'scripts').flatMap((s) => s.steps || []).find((x) => x.name === name);
  const dd = args.indexOf('--');
  const command = dd >= 0 ? args.slice(dd + 1).join(' ') : step?.command;
  if (!name || name.startsWith('--')) die('name the step: --run <step>');
  if (!step) die(`no step "${name}" in a scripts surface in harness/surfaces.json`);
  if (!command) die(`step "${name}" has no command: set it in harness/surfaces.json or pass it after --`);
  const helper = `script-${slug(name)}`, run = `${helper}-${randomBytes(4).toString('hex')}`, t0 = Date.now();
  write({ type: 'run', helper, run, event: 'start' });
  const p = spawnSync(command, { cwd: ROOT, shell: true, encoding: 'utf8', stdio: ['inherit', 'pipe', 'pipe'], timeout: (Number(step.timeoutMinutes) || 60) * 60e3 });
  process.stdout.write(p.stdout || ''); process.stderr.write(p.stderr || '');
  const code = p.status ?? 1, secs = Math.round((Date.now() - t0) / 1000);
  const tail = `${p.stderr || ''}${p.stdout || ''}`.trim().split('\n').slice(-2).join(' / ').slice(0, 200);
  const why = code === 0 ? `exit 0 in ${secs}s` : `${p.error ? p.error.code : `exit ${code}`} after ${secs}s${tail ? `: ${tail}` : ''}`;
  write({ type: 'run', helper, run, event: 'end', outcome: code === 0 ? 'done' : 'failed', why });
  say(`${name}: ${code === 0 ? 'done' : 'failed'} (${why}); logged`);
  process.exit(code);
}

// ── saas: tick a checklist item ─────────────────────────────────────────────────
const ITEM = /^- \[( |x)\] (.+?) \| every (\d+) days?(?: \| done (\d{4}-\d{2}-\d{2})(?: by (.+?))?)?\s*$/i;
const ti = args.indexOf('--tick');
if (ti >= 0) {
  const want = args[ti + 1], bi = args.indexOf('--by'), by = bi >= 0 ? args[bi + 1] : null;
  if (!want || want.startsWith('--')) die('name the item: --tick "<item>" [--by <name>]');
  for (const s of list.filter((x) => x.kind === 'saas' && x.checklist)) {
    const f = path.resolve(ROOT, s.checklist);
    if (!existsSync(f)) continue;
    const text = readFileSync(f, 'utf8').split('\n');
    const i = text.findIndex((l) => ITEM.exec(l)?.[2].trim().toLowerCase() === want.trim().toLowerCase());
    if (i < 0) continue;
    const m = ITEM.exec(text[i]);
    text[i] = `- [x] ${m[2].trim()} | every ${m[3]} days | done ${today()}${by ? ` by ${by}` : ''}`;
    writeFileSync(f, text.join('\n'));
    say(`ticked "${m[2].trim()}" done ${today()}${by ? ` by ${by}` : ''} in ${s.checklist}`);
    process.exit(0);
  }
  die(`no checklist item "${want}" in a saas surface's checklist`);
}

// ── The checks ──────────────────────────────────────────────────────────────────
const runs = lines().filter((e) => e.type === 'run' && e.event === 'end');
function scripts(s, fault, fine) {
  if (!(s.steps || []).length) return fault('lists no steps: add steps [{ name, command, everyHours }]');
  for (const st of s.steps) {
    const helper = `script-${slug(st.name)}`, every = Number(st.everyHours) || 24;
    const last = runs.filter((e) => e.helper === helper).sort((a, b) => Date.parse(b.time) - Date.parse(a.time))[0];
    if (!last) fault(`${st.name} has never run through the wrapper (surfaces.mjs --run "${st.name}"), so nobody would see it fail`);
    else if (last.outcome !== 'done') fault(`${st.name} failed on its last run (${last.time.slice(0, 16)}Z): ${last.why}`);
    else if (Date.now() - Date.parse(last.time) > every * 36e5) fault(`${st.name} last ran ${Math.round((Date.now() - Date.parse(last.time)) / 36e5)}h ago; it should run every ${every}h`);
    else fine(`${st.name} ran ${last.time.slice(0, 16)}Z`);
  }
}
function saas(s, fault, fine) {
  if (!s.checklist) return fault('has no checklist: set "checklist" to a file under harness/surfaces/');
  const f = path.resolve(ROOT, s.checklist);
  if (!existsSync(f)) return fault(`its checklist ${s.checklist} does not exist`);
  const items = readFileSync(f, 'utf8').split('\n').filter((l) => /^- \[[ x]\]/i.test(l));
  if (!items.length) fault(`${s.checklist} has no items ("- [ ] <item> | every <n> days")`);
  const t = Date.parse(today());
  for (const l of items) {
    const m = ITEM.exec(l);
    if (!m) { fault(`"${l.replace(/^- \[[ x]\]\s*/i, '')}" has no interval: write "| every <n> days"`); continue; }
    const [, , item, every, done] = m;
    if (!done) { fault(`"${item}" has never been ticked done`); continue; }
    const age = Math.round((t - Date.parse(done)) / DAY);
    if (age > Number(every)) fault(`"${item}" is overdue: last done ${done}, ${age} days ago; it is due every ${every} days`);
    else fine(`"${item}" done ${done}`);
  }
  for (const c of s.checks || []) {
    const p = spawnSync(c.command, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: (Number(c.timeoutSeconds) || 120) * 1000 });
    const tail = `${p.stdout || ''}${p.stderr || ''}`.trim().split('\n').pop()?.slice(0, 160);
    if (p.status === 0) fine(`${c.name} ok`); else fault(`the outside check "${c.name}" failed (${p.error ? p.error.code : `exit ${p.status}`})${tail ? `: ${tail}` : ''}`);
  }
}
function lowcode(s, fault, fine) {
  if (!s.flow) return fault('has no flow: set "flow" to the exported flow JSON');
  const flow = readJson(s.flow);
  if (!flow) return fault(`its flow ${s.flow} is missing or not JSON: export the flow again`);
  const owners = s.owners || {};
  const n8n = Array.isArray(flow.nodes);
  const steps = n8n ? flow.nodes.filter((n) => !/stickyNote/i.test(n.type || '')) : flow.steps || [];
  if (!steps.length) return fault(`${s.flow} has no steps (an n8n export's nodes, or steps [])`);
  const errorFlow = n8n && flow.settings?.errorWorkflow;
  for (const st of steps) {
    const name = st.name || st.id;
    const owner = owners[name] || st.owner || (/owner:\s*([^\n]+)/i.exec(st.notes || '') || [])[1]?.trim();
    let errorPath = null, swallowed = false;
    if (n8n) {
      if (st.onError === 'continueErrorOutput' && (flow.connections?.[name]?.main?.[1] || []).length) errorPath = 'its error output';
      else if (errorFlow) errorPath = 'the error workflow';
      swallowed = st.onError === 'continueRegularOutput' || st.continueOnFail === true;
    } else errorPath = st.onError || st.errorPath || null;
    if (!owner) fault(`step "${name}" has no owner: name who fixes it (owners in harness/surfaces.json, or "owner: <name>" in its notes)`);
    if (!errorPath) fault(`step "${name}" has no error path${swallowed ? ': it continues on error, so a failure passes silently' : ''}: give it an error output that leads somewhere, or set the flow's error workflow`);
    if (owner && errorPath) fine(`${name}: ${owner}, errors to ${errorPath}`);
  }
}
const KINDS = { scripts, saas, lowcode };
let bad = 0;
for (const s of list) {
  const name = s.name || s.kind || 'surface', faults = [], fine = [];
  if (!KINDS[s.kind]) faults.push(`kind "${s.kind || ''}" is not one of scripts, saas, lowcode`);
  else KINDS[s.kind](s, (t) => faults.push(t), (t) => fine.push(t));
  write({ type: 'surface', surface: name, kind: s.kind, ok: !faults.length, faults });
  if (!faults.length) say(`${name} (${s.kind}): all well: ${fine.join('; ')}`);
  for (const f of faults) say(`${name} (${s.kind}): ${f}`);
  bad += faults.length;
}
if (bad) die(`${bad} fault${bad === 1 ? '' : 's'} across ${list.length} surface${list.length === 1 ? '' : 's'}`);
say(`all ${list.length} surface${list.length === 1 ? '' : 's'} well`);
