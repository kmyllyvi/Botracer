#!/usr/bin/env node
// IN-9c end to end, with Claude for real: node plugin/app/test/e2e-chat.mjs [--keep <dir>]
// Costs real usage (about $1–2 a run on the Claude Code login or an API key), so it isn't part of
// check.mjs. The real server, real headless Chrome, a practice repo with CI, Sentry, a nightly job
// and code owners, and an uncommitted change. Clicks through as an owner would:
//   S  Welcome says Claude is connected
//   R  Let Claude read the repo: suggestions arrive with reasons, Sentry among them; nothing is set
//      until the owner presses "Use this"; the repo is unchanged
//   A  On the board: Ask on a part answers; asked to, Claude suggests ticking Triage, and the box
//      stays off until the owner presses "Tick it"; "what does QA cost me?" is answered from the
//      catalogue (QA isn't built yet) without an invented price
//   W  Confirm writes harness/choices.json with what the owner took; nothing else in the repo
//      changed, the uncommitted change included; every turn says "repo unchanged"
//   E  no page errors
// --keep <dir>: keep the folders and a screenshot per step (<dir>/shots), as in e2e.mjs.
// Exit: 0 pass, 1 a check failed, 2 skipped (no Chrome), 3 runner error.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch } from '../../../designer/tests/golden/cdp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const chrome = findChrome();
if (!chrome) { console.log('skipped: no Chrome'); process.exit(2); }

const fails = [];
const ok = (cond, msg) => { console.log(`${cond ? 'green' : 'RED  '} ${msg}`); if (!cond) fails.push(msg); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const sh = (cwd, ...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' });
const snapshot = (dir) => { const out = {}; const walk = (d) => { for (const f of readdirSync(d)) { if (f === '.git') continue; const p = path.join(d, f); if (statSync(p).isDirectory()) walk(p); else out[path.relative(dir, p)] = createHash('sha1').update(readFileSync(p)).digest('hex'); } }; walk(dir); return out; };

const ki = process.argv.indexOf('--keep');
const keep = ki > 0 ? path.resolve(process.argv[ki + 1]) : null;
if (keep && existsSync(keep) && readdirSync(keep).length) { console.log(`--keep: ${keep} isn't empty`); process.exit(3); }
const base = keep ? (mkdirSync(keep, { recursive: true }), keep) : mkdtempSync(path.join(tmpdir(), 'botracer-e2e-chat-'));
const env = { ...process.env, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_SUBSCRIPTION: process.env.BOTRACER_SUBSCRIPTION || 'on' };   // the live run uses the owner's own sign-in; the shipped default is "coming"
let shotN = 0, b;
const shot = async (name) => { if (!keep) return; mkdirSync(path.join(base, 'shots'), { recursive: true }); await b.screenshot(path.join(base, 'shots', `${String(++shotN).padStart(2, '0')}-${name}.png`)); };

// The practice repo: a small shop API. What's in it is what Claude should find.
const repo = path.join(base, 'shop-api');
const files = {
  'package.json': JSON.stringify({ name: 'shop-api', private: true, type: 'module', scripts: { test: 'vitest run', start: 'node src/server.js' }, dependencies: { express: '^4.21.0', '@sentry/node': '^8.40.0', 'node-cron': '^3.0.3' }, devDependencies: { vitest: '^2.1.0' } }, null, 2),
  '.github/workflows/ci.yml': 'name: ci\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm ci && npm test\n',
  '.github/CODEOWNERS': '* @ana-k @ben-l @chidi-o @dana-m\n',
  'src/server.js': "import express from 'express';\nimport * as Sentry from '@sentry/node';\nimport './jobs/nightly-invoices.js';\nSentry.init({ dsn: process.env.SENTRY_DSN });\nconst app = express();\napp.post('/orders', (req, res) => res.status(201).end());\napp.listen(3000);\n",
  'src/jobs/nightly-invoices.js': "import cron from 'node-cron';\n// Every night at 02:00: charge the cards on file for yesterday's orders and email the invoices.\ncron.schedule('0 2 * * *', async () => { /* charge + email */ });\n",
  'test/orders.test.js': "import { test } from 'vitest';\ntest('creates an order', () => {});\n",
  'README.md': '# shop-api\nOrders, payments and the nightly invoice run for the shop.\n',
};
mkdirSync(repo, { recursive: true }); sh(base, 'init', '-q', repo);
sh(repo, 'config', 'user.email', 't@example.com'); sh(repo, 'config', 'user.name', 't');
for (const [f, c] of Object.entries(files)) { mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); writeFileSync(path.join(repo, f), c); }
sh(repo, 'add', '.'); sh(repo, 'commit', '-qm', 'init');
writeFileSync(path.join(repo, 'src/server.js'), files['src/server.js'] + "app.get('/health', (req, res) => res.send('ok'));\n");   // the owner's uncommitted change
const before = snapshot(repo);

function startServer() {
  const p = spawn(process.execPath, [path.join(ROOT, 'plugin/app/server.mjs'), '--port', '0'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  return new Promise((res, rej) => {
    let buf = '';
    const t = setTimeout(() => rej(new Error('server gave no URL in 5 s: ' + buf)), 5000);
    p.stdout.on('data', (d) => { buf += d; const m = buf.match(/http:\/\/127\.0\.0\.1:\d+\//); if (m) { clearTimeout(t); res({ proc: p, url: m[0] }); } });
    p.stderr.on('data', (d) => { buf += d; });
    p.on('exit', (c) => rej(new Error('server exited ' + c + ': ' + buf)));
  });
}
const H = `const $=s=>document.querySelector(s),W=ms=>new Promise(r=>setTimeout(r,ms));
  const until=async(s,ms=8000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(50)}throw new Error('timed out waiting for '+s)};
  const click=async s=>{const e=await until(s);e.click();await W(150)};
  const type=async(s,v)=>{const e=await until(s);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));await W(80)};
  const text=()=>document.body.innerText;`;
const run = (body) => b.evaluate(`(async()=>{${H}\n${body}\n})()`);
// Wait for the newest turn to finish: up to 5 minutes, Claude reads at its own pace.
async function turnDone(n, label) {
  const t0 = Date.now();
  while (Date.now() - t0 < 300e3) {
    const s = await b.evaluate(`C.turns.length >= ${n} && C.turns.at(-1).status !== 'running' ? JSON.stringify(C.turns.at(-1)) : ''`);
    if (s) { const t = JSON.parse(s); console.log(`      ${label}: ${t.status}, ${t.steps?.length || 0} reads, $${(t.cost || 0).toFixed(2)}, ${Math.round((t.ms || 0) / 1000)} s`); return t; }
    await wait(1000);
  }
  throw new Error(`${label}: no answer in 5 minutes`);
}
const says = (t) => `"${(t.text || t.error || '').replace(/\s+/g, ' ').slice(0, 160)}…"`;

let server; const turnsSeen = [];
try {
  server = await startServer();
  b = await launch(chrome);
  await b.goto(server.url);

  // ── S: connected ──
  const st = await run(`await until(()=>C.st); return C.st;`);
  ok(st.connected, `S1 Welcome says Claude is connected (${st.via || 'no'}${st.plan ? ', ' + st.plan : ''}, ${st.model})`);
  if (!st.connected) throw new Error('Claude is not connected: sign in to Claude Code or set ANTHROPIC_API_KEY');
  await shot('welcome-connected');

  // ── R: read the repo ──
  await run(`await click('[data-go=existing]'); $('#folder').value=${JSON.stringify(repo)}; await click('[data-act=check]');
    await until(()=>text().includes('Folder check')); await click('[data-act=toSetup]'); await until('[data-act=readRepo]');`);
  const setupBefore = await b.evaluate('JSON.stringify(P.setup)');
  await run(`await click('[data-act=readRepo]');`);
  await wait(4000); await shot('reading-the-repo');
  const r = await turnDone(1, 'read the repo'); turnsSeen.push(r);
  const answers = (r.suggestions || []).filter((s) => s.kind === 'answer');
  await shot('read-suggestions');
  const view = await run(`return { inline: [...document.querySelectorAll('[data-inline]')].map(e=>e.dataset.inline), setup: JSON.stringify(P.setup) };`);
  console.log('      suggested: ' + answers.map((s) => `${s.question}=${s.value}`).join(', '));
  ok(r.status === 'done' && r.steps.length >= 2 && r.text.length > 40, `R1 Claude read the repo (${r.steps.length} reads) and said what it found: ${says(r)}`);
  ok(answers.length >= 3 && answers.every((s) => s.reason && s.reason.length > 10), `R2 at least three suggested answers, each with a reason (${answers.length})`);
  ok(answers.some((s) => s.question === 'tracker' && s.value === 'Sentry'), 'R3 it found Sentry in the dependencies');
  ok(answers.some((s) => s.question === 'unattended' && s.value === 'yes'), 'R4 it found the nightly job (runs unattended: yes)');
  ok(view.setup === setupBefore && view.inline.includes('tracker'), 'R5 nothing was set by Claude: the answers are as before, and the suggestion shows under its question');
  ok(r.unchanged === true, 'R6 the repo is unchanged after the turn');
  await run(`await click('[data-inline=tracker] [data-take]'); await click('[data-inline=unattended] [data-take]').catch(()=>{});`);
  const tookSentry = await b.evaluate(`P.setup.tracker === 'Sentry' && !!document.querySelector('[data-set=tracker][data-v=Sentry].on')`);
  ok(tookSentry, 'R7 "Use this" sets Sentry, and its button shows on');
  await shot('took-sentry');

  // ── A: on the board ──
  await run(`await type('[data-text=owner]','Robin'); await click('[data-act=toBoard]'); await until('#app .tiles');`);
  const askBtns = await b.evaluate(`document.querySelectorAll('[data-ask]').length`);
  ok(askBtns >= 10, `A1 every part has an Ask button (${askBtns})`);
  await run(`await click('[data-ask=triage]');`);
  const a1 = await turnDone(2, 'Ask on Triage agent'); turnsSeen.push(a1);
  ok(a1.status === 'done' && /triage/i.test(a1.text), `A2 Ask on Triage agent answers about it: ${says(a1)}`);
  const offBefore = await b.evaluate(`!P.on.has('triage')`);
  await run(`await type('#chatq','If you would take the Triage agent for this repo, suggest ticking it. If not, say why.'); await click('[data-act=send]');`);
  const a2 = await turnDone(3, 'suggest Triage'); turnsSeen.push(a2);
  const sg = (a2.suggestions || []).find((s) => s.kind === 'tick' && s.part === 'triage');
  const stillOff = await b.evaluate(`!P.on.has('triage') && !!document.querySelector('[data-sugg] [data-take]')`);
  await shot('suggest-triage');
  ok(offBefore && sg && sg.tick === true && stillOff, `A3 Claude suggests ticking Triage ("${sg?.reason || 'none'}"), and the box stays off until the owner presses`);
  await run(`await click('[data-sugg="0:${Math.max(0, (a2.suggestions || []).indexOf(sg))}"] [data-take]');`);
  ok(await b.evaluate(`P.on.has('triage') && !!document.querySelector('[data-tick=triage].on')`), 'A4 "Tick it" ticks Triage on the board');
  await run(`await type('#chatq','What does QA cost me?'); await click('[data-act=send]');`);
  const a3 = await turnDone(4, 'what does QA cost me?'); turnsSeen.push(a3);
  await shot('qa-cost');
  ok(a3.status === 'done' && /(coming|not (yet )?built|being built|isn.t built|aren.t built|not available|can.t be installed|cannot be installed|nothing to (install|pay))/i.test(a3.text), `A5 "What does QA cost me?" says QA isn't built yet: ${says(a3)}`);
  ok(!/\$\s?\d/.test(a3.text), 'A6 and names no invented price');

  // ── W: confirm, and nothing else changed ──
  await run(`await click('[data-act=toConfirm]'); await until('[data-act=save]'); await click('[data-act=save]');
    await until(()=>text().includes('Saved harness/choices.json')||text().includes('Not saved'));`);
  await shot('saved');
  const ch = existsSync(path.join(repo, 'harness/choices.json')) ? JSON.parse(readFileSync(path.join(repo, 'harness/choices.json'), 'utf8')) : {};
  const mc = spawnSync(process.execPath, [path.join(ROOT, 'harness/bin/modules.mjs'), '--choices', path.join(repo, 'harness/choices.json')], { encoding: 'utf8' });
  ok(mc.status === 0 && ch.modules?.watch?.triage?.on === true && ch.modules?.watch?.tracker?.tool === 'Sentry', 'W1 choices.json passes the check, with Triage on and Sentry as the tracker');
  const after = snapshot(repo);
  const changed = Object.keys({ ...before, ...after }).filter((k) => before[k] !== after[k]);
  ok(changed.join() === 'harness/choices.json', `W2 only harness/choices.json changed in the repo (${changed.join(', ')})`);
  ok(sh(repo, 'diff', '--stat').stdout.includes('src/server.js'), 'W3 the owner\'s uncommitted change is still there');
  ok(turnsSeen.every((t) => t.unchanged === true), `W4 every turn says the repo was unchanged (${turnsSeen.map((t) => t.unchanged).join(', ')})`);
  // ── N: a new project, said in the owner's own words ──
  const nv = await run(`await click('[data-go=welcome]'); await click('[data-go=new]');
    $('#parent').value=${JSON.stringify(base)}; $('#pname').value='yoga-booking'; await click('[data-act=create]');
    await until(()=>$('[data-text=what]'));
    return { node: text().includes('Node 22.18'), forNow: text().includes('for now'), stack: P.setup.stack };`);
  ok(!nv.node && !nv.forNow && nv.stack === 'idk', 'N1 a new project asks "What do you want to build?", and not the stack or the Node version');
  await run(`const t=$('[data-text=what]'); t.value='A booking app for a small yoga studio. People book and pay for classes by card on the website, and get a reminder email the evening before. Two of us build it.'; t.dispatchEvent(new Event('input',{bubbles:true})); await click('[data-act=plan]');`);
  const pl = await turnDone(1, 'what I want to build'); turnsSeen.push(pl);
  const pa = (pl.suggestions || []).filter((x) => x.kind === 'answer');
  console.log('      suggested: ' + pa.map((x) => `${x.question}=${x.value}`).join(', '));
  await shot('what-i-want-to-build');
  const stackSg = pa.find((x) => x.question === 'stack');
  ok(pl.status === 'done' && pl.text.length > 40 && stackSg?.value === 'ts' && stackSg.reason, `N2 Claude says back what it understood and suggests TypeScript on Node, with a reason: ${says(pl)}`);
  ok(pa.some((x) => x.question === 'unattended' && x.value === 'yes') && pa.some((x) => x.question === 'team' && x.value === '1-2'), 'N3 it reads "live" from the card payments and reminders, and two people as 1–2');
  const took = await run(`const was = P.setup.stack; await click('[data-inline=stack] [data-take]'); return { was, now: P.setup.stack };`);
  ok(took.was === 'idk' && took.now === 'ts', 'N4 the shape stays unset until the owner presses "Use this"');
  ok(b.errors.length === 0, `E no page errors${b.errors.length ? ': ' + b.errors.join(' | ') : ''}`);
  console.log(`      Claude cost this run: $${turnsSeen.reduce((s, t) => s + (t.cost || 0), 0).toFixed(2)} (list price; on a Claude plan it counts against the plan)`);
} catch (e) {
  console.log('runner error: ' + (e.stack || e.message));
  process.exitCode = 3;
} finally {
  try { server?.proc.kill(); } catch {}
  try { await b?.close(); } catch {}
  if (!keep) rmSync(base, { recursive: true, force: true });
}
if (process.exitCode !== 3) {
  console.log(fails.length ? `app e2e-chat: ${fails.length} red` : 'app e2e-chat: all green');
  process.exitCode = fails.length ? 1 : 0;
}
