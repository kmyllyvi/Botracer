#!/usr/bin/env node
// Proof for the Map-import part (card `wfd-import`; INSTALL.md Step 1, *When a design was handed
// over*). Each case builds a throw-away repo in a temp folder with a real Workflow Designer map
// copied from designer/pipelines/ (read only), real child processes and real files; no mocks. It
// runs the shipped copy from template/harness/bin/ there and checks its exit code, output and files.
//   node harness/test/parts/wfd-import.mjs [filter]
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0, skipped = 0;

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-wfd-'));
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

// Real maps, as the designer ships them: a Scrum crawl design (sprints of 2 weeks, 12 runs a sprint,
// €72 an hour, 5 seats at €100) and the same process's baseline.
const CRAWL = readFileSync(path.join(ROOT, 'designer/pipelines/04-scrum-sdlc-crawl.json'), 'utf8');
const BASE = readFileSync(path.join(ROOT, 'designer/pipelines/02-scrum-sdlc-baseline.json'), 'utf8');
const sha = (t) => createHash('sha256').update(t).digest('hex');
const approved = (text) => ({ file: 'plan.json', sha256: sha(text), approvedBy: 'Sam Rivera', role: 'owner, holds the budget', date: '2026-10-05' });
const handed = (extra = {}) => repo({ 'design/plan.json': CRAWL, 'design/approved.json': approved(CRAWL), ...extra });
const project = () => repo({ 'project.botracer': { format: 'botracer-project/1', project: 'shop', workflows: [{ id: 'wf-crawl', updatedAt: '2026-11-30', ...JSON.parse(CRAWL) }, { id: 'wf-base', updatedAt: '2026-11-30', ...JSON.parse(BASE) }] } });
const proposed = (d) => JSON.parse(readFileSync(path.join(d, 'harness/import/proposed.json'), 'utf8'));
const summary = (d) => readFileSync(path.join(d, 'harness/import/summary.md'), 'utf8');
const step = (d, id) => proposed(d).steps.find((s) => s.id === id);

await check('wfd-import: no map is red, with what to pass', () => script('wfd-import.mjs', repo()), { code: 1, match: /no map to import: pass the path of a Designer map/ });
await check('wfd-import: a file that is not a designer map is red', () => script('wfd-import.mjs', repo({ 'plan.json': { hello: 1 } })), { code: 1, match: /plan\.json is not a Designer map/ });
await check('wfd-import: an export with no approved.json is a draft: steps listed, nothing pre-filled', async () => {
  const d = repo({ 'design/plan.json': CRAWL }); const r = await script('wfd-import.mjs', d, ['design/plan.json']);
  const p = proposed(d);
  return { code: r.code, out: `${r.out}status=${p.status} keys=${Object.keys(p.steps[0]).join(',')}\n${summary(d)}` };
}, { code: 0, match: [/24 steps from design\/plan\.json \(a draft: no approved\.json beside it\)/, /status=draft keys=id,title,who\n/, /This design is a draft/], not: /Rows A/ });
await check('wfd-import: an export changed after approval is a draft', () => script('wfd-import.mjs', handed({ 'design/plan.json': CRAWL.replace('"runs": 12', '"runs": 40') }), ['design/plan.json']), { code: 0, match: /a draft: approved\.json does not match this file/ });
await check('wfd-import: a draft cannot be confirmed as pre-fill', async () => {
  const d = repo({ 'design/plan.json': CRAWL }); await script('wfd-import.mjs', d, ['design/plan.json']);
  return script('wfd-import.mjs', d, ['--confirm', 'Sam Rivera']);
}, { code: 1, match: /a draft design is not pre-fill/ });

// The arithmetic, worked by hand from the map's own fields (not from the script):
//   per month = count a sprint × sprints a month = count × (52 weeks / 12 months) / 2 weeks a sprint
//     12 runs a sprint → 12 × 4.3333 / 2 = 26;  support 6 a sprint → 13;  regression 0.5 → 1.08
//   cost a run: story-approve gate 20 min × €72/60 = €24; regression-review 70 min × 2 people × €72/60 = €168;
//     support agent on the API at €1 a run = €1; implement on a subscription = €0 a run
//   model spend a month: seats 5 × €100 = €500, plus the API steps: story-write 0.2×26 = 5.2,
//     pr-prereview 0.5×26 = 13, qa-test 2×26 = 52, regression 10×1.0833 = 10.83, release-brief
//     0.5×1.0833 = 0.54, support 1×13 = 13 → 94.57; total €594.57 (≥ €200, so row H fires on model steps)
//   prod-deploy: customer-facing + irreversible, and its connection to the output skips every gate →
//     not attended → rows A D G. support: personal-data, followed by the incident-decision gate → A B C E H.
await check('wfd-import: an approved export pre-fills steps, who, marks, attended, volume and cost per run', async () => {
  const d = handed(); const r = await script('wfd-import.mjs', d, ['design/plan.json']);
  const p = proposed(d); const g = (id) => step(d, id);
  return { code: r.code, out: [r.out,
    `status=${p.status} budget=${p.budget} subs=${p.subscriptions}`,
    `story-approve=${g('story-approve').who}/${g('story-approve').perMonth}/${g('story-approve').costPerRun}`,
    `regression-review=${g('regression-review').perMonth}/${g('regression-review').costPerRun}`,
    `support=${g('support').who}/${g('support').marks}/${g('support').attended}/${g('support').perMonth}/${g('support').costPerRun}/${g('support').rows.join('')}`,
    `implement=${g('implement').costPerRun} ci=${g('ci').who}`,
    `prod-deploy=${g('prod-deploy').attended}/${g('prod-deploy').rows.join('')}`,
    `triggerOrOutput=${p.steps.some((s) => ['sprint-start', 'increment'].includes(s.id))}`,
  ].join('\n') };
}, { code: 0, match: [/24 steps from design\/plan\.json \(approved by Sam Rivera, owner, holds the budget, 2026-10-05\)/, /proposed, not confirmed/,
  /status=proposed budget=594\.57 subs=500/, /story-approve=person\/26\/24/, /regression-review=1\.08\/168/,
  /support=agent\/personal-data\/true\/13\/1\/ABCEH/, /implement=0 ci=script/, /prod-deploy=false\/ADG/, /triggerOrOutput=false/] });
await check('wfd-import: what the map cannot say is still asked: row L on every model step, the worst break, marks left unstated', async () => {
  const d = handed(); await script('wfd-import.mjs', d, ['design/plan.json']);
  const sw = step(d, 'story-write'), rv = step(d, 'review');
  const p = proposed(d);
  return { code: 0, out: [`L=${p.steps.filter((s) => s.modelCall).every((s) => s.toAsk.some((q) => /^L: does a person's free-text request reach the model/.test(q)))}`,
    `Lpeople=${p.steps.filter((s) => !s.modelCall).some((s) => s.toAsk.some((q) => q.startsWith('L:')))}`,
    `break=${p.steps.every((s) => s.toAsk.some((q) => q.startsWith('worst silent break')))}`,
    `unmarked=${sw.marksStated}/${/^marks: the map states none/.test(sw.toAsk[0])}/${rv.marksStated}`, summary(d)].join('\n') };
}, { code: 0, match: [/L=true/, /Lpeople=false/, /break=true/, /unmarked=false\/true\/false/, /story-write\*\*, .*marks not stated \(asked\).*Rows A B C H so far/, /\*\*Still asked\*\*/, /Confirm or correct, in one answer/] });
await check('wfd-import: a project file with several workflows asks which one', () => script('wfd-import.mjs', project()), { code: 1, match: /project\.botracer has 2 workflows; say which one with --workflow <id>: wf-crawl \(Scrum SDLC — crawl/ });
await check('wfd-import: a project file workflow is pre-filled as the project\'s own design', async () => {
  const d = project(); const r = await script('wfd-import.mjs', d, ['--workflow', 'wf-crawl']);
  return { code: r.code, out: `${r.out}workflow=${proposed(d).source.workflow} n=${proposed(d).steps.length}` };
}, { code: 0, match: [/24 steps from project\.botracer \(the project's own design file \(project\.botracer\)\)/, /workflow=wf-crawl n=24/] });
await check('wfd-import: --confirm records the owner, recomputes rows from corrections and lists them as disagreements', async () => {
  const d = handed(); await script('wfd-import.mjs', d, ['design/plan.json']);
  const p = proposed(d);
  // The owner: "a release manager checks every production deploy" and "the review step touches none of the four marks".
  p.steps.find((s) => s.id === 'prod-deploy').attended = true;
  p.steps.find((s) => s.id === 'review').marksStated = true;
  writeFileSync(path.join(d, 'harness/import/proposed.json'), JSON.stringify(p, null, 2));
  const r = await script('wfd-import.mjs', d, ['--confirm', 'Sam Rivera']);
  const q = proposed(d);
  return { code: r.code, out: `${r.out}status=${q.status} by=${q.confirmedBy} on=${q.confirmedOn} prod=${step(d, 'prod-deploy').rows.join('')} n=${q.corrections.length}\n${summary(d)}` };
}, { code: 0, match: [/confirmed by Sam Rivera: 24 steps; 2 corrections, kept as design and reality disagree/, /prod-deploy attended: design false, owner true/, /review marksStated: design false, owner true/,
  new RegExp(`status=confirmed by=Sam Rivera on=${new Date().toISOString().slice(0, 10)} prod=A n=2`), /Design and reality disagree/, /review\*\*, .*touches none of the four/], not: /Confirm or correct/ });
await check('wfd-import: only a name in CONFIRMERS may confirm, where the install has that list', async () => {
  const d = handed({ 'harness/bin/cases.mjs': "export const CONFIRMERS = ['Sam Rivera'];\n" }); await script('wfd-import.mjs', d, ['design/plan.json']);
  const a = await script('wfd-import.mjs', d, ['--confirm', 'Coding Agent']);
  const b = await script('wfd-import.mjs', d, ['--confirm', 'Sam Rivera']);
  return { code: a.code === 1 ? b.code : `agent confirm exit ${a.code}`, out: a.out + b.out };
}, { code: 0, match: [/Coding Agent is not among the people who confirm \(CONFIRMERS: Sam Rivera\)/, /confirmed by Sam Rivera/] });
await check('wfd-import: a map changed after the proposal cannot be confirmed', async () => {
  const d = handed(); await script('wfd-import.mjs', d, ['design/plan.json']);
  writeFileSync(path.join(d, 'design/plan.json'), CRAWL.replace('"rate": 72', '"rate": 90'));
  return script('wfd-import.mjs', d, ['--confirm', 'Sam Rivera']);
}, { code: 1, match: /the map design\/plan\.json changed since this proposal/ });
await check('wfd-import: a confirmed proposal is not overwritten by a new import', async () => {
  const d = handed(); await script('wfd-import.mjs', d, ['design/plan.json']); await script('wfd-import.mjs', d, ['--confirm', 'Sam Rivera']);
  const r = await script('wfd-import.mjs', d, ['design/plan.json']);
  return { code: r.code, out: `${r.out}still=${proposed(d).status}` };
}, { code: 1, match: [/already confirmed/, /still=confirmed/] });
await check('wfd-import: the map itself is never written', async () => {
  const d = handed(); await script('wfd-import.mjs', d, ['design/plan.json']); await script('wfd-import.mjs', d, ['--confirm', 'Sam Rivera']);
  return { code: 0, out: `same=${readFileSync(path.join(d, 'design/plan.json'), 'utf8') === CRAWL} extra=${existsSync(path.join(d, 'design/plan.json.tmp'))}` };
}, { code: 0, match: /same=true extra=false/ });

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `wfd-import: ${bad} of ${ran} red${sk}` : `wfd-import: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
