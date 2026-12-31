#!/usr/bin/env node
// Proof for the part `runagents` (Watch module): runagents.mjs and the shipped playbook watch.md. Each case builds
// a throw-away repo in a temp folder (real files, real child processes; the watchdog is the shipped one, run as an
// install runs it) and runs the shipped copy from template/harness/bin/ there. No port needed.
//   node harness/test/parts/runagents.mjs [filter]
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const PLAYBOOK = readFileSync(path.join(ROOT, 'template/harness/playbooks/watch.md'), 'utf8');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0, skipped = 0;

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-runagents-'));
  made.push(d);
  for (const [f, v] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`);
  }
  return d;
}
const script = (name, cwd, a = [], env = {}) => new Promise((resolve) => {
  mkdirSync(path.join(cwd, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, name), path.join(cwd, 'harness/bin', name));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(cwd, 'harness/bin/backlog.mjs'));   // the door (H13)
  const p = spawn(process.execPath, [path.join('harness/bin', name), ...a], { cwd, env: { ...process.env, ALERT_WEBHOOK: '', OPS_LOG: '', ...env } });
  let out = ''; p.stdout.on('data', (b) => { out += b; }); p.stderr.on('data', (b) => { out += b; });
  const t = setTimeout(() => p.kill(), 60000);
  p.on('close', (code) => { clearTimeout(t); resolve({ code, out }); });
});
async function check(name, fn, expect) {
  if (only && !name.includes(only)) return;
  let r;
  try { r = await fn(); } catch (e) { r = { code: 'threw', out: e.stack }; }
  if (r === 'skip') { skipped++; console.log(`skip  ${name}: no local port here`); return; }
  ran++;
  const why = [];
  if (expect.code !== undefined && r.code !== expect.code) why.push(`exit ${r.code}, wanted ${expect.code}`);
  for (const m of [].concat(expect.match || [])) if (!m.test(r.out)) why.push(`output lacks ${m}`);
  for (const m of [].concat(expect.not || [])) if (m.test(r.out)) why.push(`output has ${m}`);
  if (why.length) { bad++; console.log(`RED   ${name}: ${why.join('; ')}\n${String(r.out).split('\n').map((l) => `      ${l}`).join('\n')}`); }
  else console.log(`green ${name}`);
}
const file = (d, f) => (existsSync(path.join(d, f)) ? readFileSync(path.join(d, f), 'utf8') : '');
const log = (d) => file(d, 'logs/ops.jsonl').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const FOUR = { cost: { everyHours: 24 }, connections: { everyHours: 6 }, models: { everyHours: 168 }, improve: { everyHours: 168 } };
const install = (watchers = FOUR, extra = {}) => repo({ 'harness/ops.json': { log: 'logs/ops.jsonl', runagents: { watchers } }, 'harness/playbooks/watch.md': PLAYBOOK, 'backlog.md': '# Build\n\n## [ ] B1. Book a seat (I1)\n\n# Harden\n\n## [ ] H1. Guard double booking\n', ...extra });
const ago = (h) => new Date(Date.now() - h * 36e5).toISOString();
const BAD = PLAYBOOK.replace('## Improvement proposer (`improve`)\n', '## Improvement proposer (`improve`)\n- When a step is slow, edit the config to give it a longer timeout.\n');

await check('runagents: no settings is red, saying what to add', () => script('runagents.mjs', repo({ 'harness/ops.json': { log: 'logs/ops.jsonl' } })), { code: 1, match: /no watchers: add "runagents"/ });
await check('runagents: no watchers listed is red', () => script('runagents.mjs', install({})), { code: 1, match: /lists no watchers/ });
await check('runagents: the shipped playbook\'s four watchers pass the never-act lint and are all due on a fresh log', () => script('runagents.mjs', install(), ['--due']), { code: 0, match: [/due cost \(never run; every 24h\)/, /due: cost connections models improve/], not: /REFUSED/ });
await check('runagents: a watcher whose playbook says "edit the config" is refused, the others still listed', () => script('runagents.mjs', install(FOUR, { 'harness/playbooks/watch.md': BAD }), ['--due']), { code: 1, match: [/REFUSED improve is refused: its playbook \(harness\/playbooks\/watch\.md, Improvement proposer \(`improve`\)\) tells it to "edit the config"/, /it never changes code or settings/, /due: cost connections models/, /1 watcher refused/] });
await check('runagents: a refused watcher cannot record a run or file an item', async () => {
  const d = install(FOUR, { 'harness/playbooks/watch.md': BAD });
  const a = await script('runagents.mjs', d, ['--record', 'improve', 'done', 'nothing over threshold']);
  const b = await script('runagents.mjs', d, ['--file', 'improve', 'Proposal: longer timeout', 'slow step', '--write']);
  return { code: a.code === 1 ? b.code : `record exit ${a.code}`, out: `${a.out}${b.out}log=${log(d).length} filed=${file(d, 'backlog.md').includes('W-')}` };
}, { code: 1, match: [/improve is refused/, /log=0 filed=false/] });
await check('runagents: other act-words are refused too (commit, switch the model, git push)', async () => {
  const outs = [];
  for (const line of ['Commit the fix when the cases pass.', 'If the newer model passes, switch the production model to it.', 'Run git push after filing.']) {
    outs.push((await script('runagents.mjs', install({ models: { everyHours: 1 } }, { 'harness/playbooks/watch.md': `# W\n\n## Model tester (\`models\`)\n- Reads the cases.\n- ${line}\n` }))).out);
  }
  return { code: outs.every((o) => /refused/.test(o)) ? 1 : 0, out: outs.join('') };
}, { code: 1, match: [/tells it to "Commit the fix"/, /tells it to "switch the production( model)?"/, /tells it to "git push"/] });
await check('runagents: a sentence saying the watcher never edits the config is not refused', () => script('runagents.mjs', install({ cost: { everyHours: 1 } }, { 'harness/playbooks/watch.md': '# W\n\n## Cost (`cost`)\n- Reads the cost lines.\n- It never edits the config or the budget; a person does.\n- Files an item when spend doubles.\n' }), ['--due']), { code: 0, match: /due: cost/ });
await check('runagents: a watcher with no section in its playbook is red', () => script('runagents.mjs', install({ cost: { everyHours: 24 }, pager: { everyHours: 1 } })), { code: 1, match: /REFUSED pager: harness\/playbooks\/watch\.md has no section for it \(a heading naming `pager`\)/ });
await check('runagents: a watcher with no schedule is red', () => script('runagents.mjs', install({ cost: {} })), { code: 1, match: /cost: no schedule \(set everyHours/ });

await check('runagents: --record logs the run as the watchdog does, and the watcher is no longer due', async () => {
  const d = install();
  const a = await script('runagents.mjs', d, ['--record', 'cost', 'done', 'nothing over threshold']);
  const b = await script('runagents.mjs', d, ['--due']);
  const w = await script('watchdog.mjs', d);
  const L = log(d);
  return { code: b.code, out: `${a.out}${b.out}${w.out}lines=${L.length} ${L.map((e) => `${e.helper}/${e.event}/${e.outcome || ''}`).join(' ')} same-run=${L[0]?.run === L[1]?.run}` };
}, { code: 0, match: [/cost ran: done \(nothing over threshold\)/, /not due cost \(last run .*; next in 2[34]h\)/, /due: connections models improve/, /watchdog: all quiet: 1 runs, each ended with an outcome/, /lines=2 watch-cost\/start\/ watch-cost\/end\/done same-run=true/] });
await check('runagents: a watcher whose last run is older than its schedule is due again', () => {
  const d = install({ connections: { everyHours: 6 } }, { 'logs/ops.jsonl': `${JSON.stringify({ time: ago(7), type: 'run', helper: 'watch-connections', run: 'watch-connections-1', event: 'end', outcome: 'done', why: 'ok' })}\n` });
  return script('runagents.mjs', d, ['--due']);
}, { code: 0, match: /due connections \(last run .*; every 6h\)/ });
await check('runagents: --record needs a named outcome and a reason', async () => {
  const d = install();
  const a = await script('runagents.mjs', d, ['--record', 'cost', 'ok', 'fine']); const b = await script('runagents.mjs', d, ['--record', 'cost', 'done']);
  return { code: b.code, out: `${a.out}${b.out}log=${log(d).length}` };
}, { code: 1, match: [/the outcome is one of done, parked, stalled, failed, not "ok"/, /say why/, /log=0/] });
await check('runagents: --record for a watcher not in the settings is red', () => script('runagents.mjs', install(), ['--record', 'pager', 'done', 'x']), { code: 1, match: /no watcher "pager"/ });

await check('runagents: --file is a dry run unless --write', async () => {
  const d = install(); const r = await script('runagents.mjs', d, ['--file', 'cost', 'Spend rose: reply step', 'yesterday 41 EUR against a 14-day average of 12 EUR']);
  return { code: r.code, out: `${r.out}filed=${file(d, 'backlog.md').includes('W-')}` };
}, { code: 0, match: [/W-[0-9a-f]{8} new: Spend rose: reply step/, /dry run, nothing filed/, /filed=false/] });
await check('runagents: --file --write files one item under Harden for a person, once; the watchdog finds the claim', async () => {
  const d = install();
  const a = await script('runagents.mjs', d, ['--file', 'cost', 'Spend rose: reply step', 'yesterday 41 EUR against a 14-day average of 12 EUR', '--write']);
  const b = await script('runagents.mjs', d, ['--file', 'cost', 'Spend rose: reply step', 'again', '--write']);
  const key = /W-[0-9a-f]{8}/.exec(a.out)?.[0];
  await script('runagents.mjs', d, ['--record', 'cost', 'done', 'one item filed', '--claim', `filed as ${key}`]);
  const w = await script('watchdog.mjs', d);
  const bl = file(d, 'backlog.md');
  return { code: w.code, out: `${a.out}${b.out}${w.out}\n${bl}\ncount=${(bl.match(new RegExp(key, 'g')) || []).length}` };
}, { code: 0, match: [/filed W-[0-9a-f]{8} under # Harden in backlog\.md/, /is already filed: Spend rose/, /# Harden\n\n## \[ \] W-[0-9a-f]{8}\. Spend rose: reply step\n- \*\*why\*\*: the cost watcher saw: yesterday 41 EUR/, /- \*\*who\*\*: you \(a watcher found it and changed nothing\)/, /## \[ \] H1\. Guard double booking/, /count=2/, /watchdog: all quiet/] });

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `runagents: ${bad} of ${ran} red${sk}` : `runagents: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
