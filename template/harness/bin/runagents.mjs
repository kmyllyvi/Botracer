#!/usr/bin/env node
// Run agents (Watch module, card `runagents`; playbook harness/playbooks/watch.md). The scheduler side of four
// watchers that read the live system and file items, never act: a cost watcher, a connection health watcher, a
// model-upgrade tester and an improvement proposer. Shipped to installs as it is; Node only.
//   node harness/bin/runagents.mjs [--due]                              which watcher is due now, by its schedule
//   node harness/bin/runagents.mjs --record <watcher> <done|parked|stalled|failed> "<why>" [--claim "filed as W-…"]
//                                                                       a watcher's run, logged as the watchdog logs one
//   node harness/bin/runagents.mjs --file <watcher> "<title>" "<what it saw>" [--write]
//                                                                       a finding becomes one backlog item under # Harden
//                                                                       (a dry run unless --write; a key W-… is the dedup)
// Settings: harness/ops.json → runagents: { watchers: { <name>: { everyHours, playbook, section } } }; playbook defaults
// to harness/playbooks/watch.md and section to the heading that names the watcher in backticks (## Cost watcher (`cost`)).
// Before a watcher is listed as due, recorded or allowed to file, its playbook section is read: a sentence that tells it
// to change code or settings (edit the config, commit, deploy, rotate a key, switch the model …) refuses the watcher, red.
// Watchers report; a person or a session acts on what they file. Runs go to the run log (OPS_LOG, else
// harness/ops.json → log, else logs/ops.jsonl) as { type: "run", helper: "watch-<name>", run, event, outcome, why },
// the watchdog's own lines, so a watcher that goes quiet or never ends is the watchdog's to catch. No settings, or no
// watchers, is red.
import { createHash, randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { where as backlogWhere } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`runagents: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const read = (f) => (existsSync(path.join(ROOT, f)) ? readFileSync(path.join(ROOT, f), 'utf8') : null);
const ops = readJson('harness/ops.json') || {};
const watchers = ops.runagents?.watchers;
if (!watchers) die('no watchers: add "runagents": { "watchers": { … } } to harness/ops.json (INSTALL.md G14)');
if (!Object.keys(watchers).length) die('runagents in harness/ops.json lists no watchers');
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : path.resolve(ROOT, ops.log || 'logs/ops.jsonl');
const write = (e) => { mkdirSync(path.dirname(LOG), { recursive: true }); appendFileSync(LOG, `${JSON.stringify({ time: new Date().toISOString(), ...e })}\n`); };
const lines = () => (existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);

// ── The never-act lint ──────────────────────────────────────────────────────────
// A sentence that tells the watcher to change something. A sentence that says it never does is fine.
const NEG = /\b(never|not|no|don't|doesn't|do not|does not|nor|without|instead of)\b/i;
const VERB = '(?:edit|change|modify|update|rewrite|overwrite|delete|remove|commit|push|merge|deploy|redeploy|restart|rotate|apply|revert|roll back|switch|upgrade|downgrade|install|uninstall|set|raise|lower|disable|enable|turn off|turn on|bump)';
const THING = '(?:config|configuration|settings?|code|source|files?|keys?|secrets?|tokens?|models?|branch(?:es)?|fix(?:es)?|patch(?:es)?|\\.env|production|prod|deployments?|limits?|budgets?|dependenc(?:y|ies)|schedules?|connections?|workflows?|ops\\.json|connections\\.json|prompts?)';
const ACT = [new RegExp(`\\b${VERB}\\b(?:\\s+[\\w'.-]+){0,3}?\\s+${THING}\\b`, 'i'), /\bgit\s+(commit|push|merge|reset|rebase)\b/i, /\b(commit|push|merge|deploy)\b\s+(it|them|the change|the fix)\b/i];
function section(name, w) {
  const file = w.playbook || 'harness/playbooks/watch.md';
  const text = read(file);
  if (!text) return { error: `its playbook ${file} is missing` };
  const heads = [...text.matchAll(/^(#{2,3})\s+(.+)$/gm)];
  const i = heads.findIndex((h) => (w.section ? h[2].trim() === w.section : h[2].includes(`\`${name}\``)));
  if (i < 0) return { error: `${file} has no section for it (a heading ${w.section ? `"${w.section}"` : `naming \`${name}\``})` };
  const level = heads[i][1].length;
  const end = heads.slice(i + 1).find((h) => h[1].length <= level);
  return { file, title: heads[i][2].trim(), body: text.slice(heads[i].index + heads[i][0].length, end ? end.index : text.length) };
}
function lint(name) {
  const w = watchers[name];
  const s = section(name, w || {});
  if (s.error) return s;
  const sentences = s.body.replace(/`[^`]*`/g, (c) => c.replace(/[.!?;]/g, ' ')).split(/(?<=[.!?;:])\s+|\n\s*[-*]\s+|\n{2,}/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  for (const t of sentences) {
    if (NEG.test(t)) continue;
    const m = ACT.map((re) => re.exec(t)).find(Boolean);
    if (m) return { ...s, act: m[0], sentence: t };
  }
  return s;
}
const refusal = (name, l) => (l.error ? `${name}: ${l.error}` : `${name} is refused: its playbook (${l.file}, ${l.title}) tells it to "${l.act}" ("${l.sentence.slice(0, 120)}"). A watcher reports and files items; it never changes code or settings. Rewrite that line as something to file`);
const named = (v) => { if (!watchers[v]) die(`no watcher "${v || ''}" in harness/ops.json → runagents.watchers (${Object.keys(watchers).join(', ')})`); const l = lint(v); if (l.error || l.act) die(refusal(v, l)); return v; };

// ── --record: a watcher's run, in the watchdog's run lines ─────────────────────
const OUTCOMES = ['done', 'parked', 'stalled', 'failed'];
const ri = args.indexOf('--record');
if (ri >= 0) {
  const [name, outcome, why] = args.slice(ri + 1, ri + 4);
  named(name);
  if (!OUTCOMES.includes(outcome)) die(`the outcome is one of ${OUTCOMES.join(', ')}, not "${outcome || ''}"`);
  if (!why || why.startsWith('--')) die('say why, in a few words: a run ends with its reason');
  const claims = args.flatMap((a, i) => (a === '--claim' && args[i + 1] ? [args[i + 1]] : []));
  const run = `watch-${name}-${randomBytes(4).toString('hex')}`;
  write({ type: 'run', helper: `watch-${name}`, run, event: 'start' });
  write({ type: 'run', helper: `watch-${name}`, run, event: 'end', outcome, why, ...(claims.length ? { claims } : {}) });
  say(`${name} ran: ${outcome} (${why})`);
  process.exit(0);
}

// ── --file: one finding, one backlog item, filed for a person to act on ────────
const fi = args.indexOf('--file');
if (fi >= 0) {
  const [name, title, saw] = args.slice(fi + 1, fi + 4);
  named(name);
  if (!title || !saw || title.startsWith('--') || saw.startsWith('--')) die('give a title and what the watcher saw: --file <watcher> "<title>" "<what it saw>"');
  const key = `W-${createHash('sha1').update(`${name}\n${title}`).digest('hex').slice(0, 8)}`;
  const files = readJson('harness/choices.json')?.modules?.intake?.backlog?.files || {};
  const backlog = backlogWhere(ROOT, files.backlog);
  const have = backlog ? read(backlog) : '';
  if (have.includes(key)) { say(`${key} is already filed: ${title}`); process.exit(0); }
  say(`${key} new: ${title}: ${saw}`);
  if (!args.includes('--write')) { say('dry run, nothing filed (--write files it)'); process.exit(0); }
  if (!backlog) die('no backlog file to write to (backlog.md, or the path in harness/choices.json). To fix: tick Backlog, or run without --write');
  const item = [`## [ ] ${key}. ${title}`, `- **why**: the ${w2(name)} saw: ${saw} (${new Date().toISOString().slice(0, 10)})`,
    '- **done when**: a person decided: fixed (the change made by a person or a session, gates green) or not worth it (the reason written here)',
    '- **who**: you (a watcher found it and changed nothing)', `- **source**: watch, **ref**: ${key}`].join('\n');
  let text = have.replace(/\s*$/, '\n');
  text = /^# Harden[ \t]*$/m.test(text) ? text.replace(/^# Harden[ \t]*$/m, (h) => `${h}\n\n${item}\n`) : `${text}\n# Harden\n\n${item}\n`;
  writeFileSync(path.join(ROOT, backlog), text);
  say(`filed ${key} under # Harden in ${backlog}`);
  process.exit(0);
}
function w2(name) { return section(name, watchers[name]).title?.replace(/\s*\(`[^`]*`\)\s*$/, '').toLowerCase() || `${name} watcher`; }

// ── --due (the default): which watcher runs now ────────────────────────────────
const now = Date.now();
const runs = lines().filter((e) => e.type === 'run' && e.event === 'end');
const due = [], refused = [];
for (const [name, w] of Object.entries(watchers)) {
  const l = lint(name);
  if (l.error || l.act) { refused.push(refusal(name, l)); continue; }
  const every = Number(w?.everyHours);
  if (!(every > 0)) { refused.push(`${name}: no schedule (set everyHours in harness/ops.json → runagents.watchers.${name})`); continue; }
  const last = runs.filter((e) => e.helper === `watch-${name}`).map((e) => Date.parse(e.time)).filter(Number.isFinite).sort((a, b) => b - a)[0];
  const when = last ? `last run ${new Date(last).toISOString().slice(0, 16)}Z` : 'never run';
  if (!last || now - last >= every * 3600e3) { due.push(name); say(`due ${name} (${when}; every ${every}h)`); }
  else say(`not due ${name} (${when}; next in ${Math.ceil((last + every * 3600e3 - now) / 3600e3)}h)`);
}
for (const r of refused) say(`REFUSED ${r}`);
say(`due: ${due.length ? due.join(' ') : 'none'}`);
if (refused.length) die(`${refused.length} watcher${refused.length === 1 ? '' : 's'} refused or not set up; the others are listed above`);
