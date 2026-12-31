#!/usr/bin/env node
// H103 end to end, with Claude for real: the main chat lists the card chats and reads one, and changes nothing by it.
//   node plugin/app/test/e2e-read-card-chats.mjs
// Costs a little real usage (two main-chat turns), so it isn't part of check.mjs. The real server.mjs, real headless
// Chrome, a practice repo and two card chats written beforehand. The questions are typed as the owner would.
// The practice folder is left in the system's temporary folder, and its path is printed.
// Exit: 0 pass, 1 a check failed, 2 skipped (no Chrome), 3 runner error.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch } from '../../../designer/tests/golden/cdp.mjs';
import { fakeGh, practiceRepo } from './practice.mjs';

const SERVER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.mjs');
const chrome = findChrome();
if (!chrome) { console.log('skipped: no Chrome'); process.exit(2); }
const fails = [];
const ok = (cond, msg) => { console.log(`${cond ? 'green' : 'RED  '} ${msg}`); if (!cond) fails.push(msg); };
const base = mkdtempSync(path.join(tmpdir(), 'botracer-e2e-readcards-'));
console.log(`      practice folder: ${base}`);
const gh = fakeGh(path.join(base, 'work')), home = path.join(base, 'app-home');
const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: home, BOTRACER_SUBSCRIPTION: process.env.BOTRACER_SUBSCRIPTION || 'on' };
delete env.BOTRACER_CHAT_FAKE;
const gym = practiceRepo(path.join(base, 'work'), 'gym');

process.env.BOTRACER_APP_HOME = home;
const CH = await import('../chats.mjs');
const say = (card, ...turns) => { const c = CH.ensureCard(gym.d, card); for (const t of turns) CH.addTurn(gym.d, c.id, t); };
say('B1', { question: 'Make the header blue', text: 'The header is blue now.', steps: ['changed header.css'] });
say('B2', { question: 'Why did the copy step fail?', text: 'The lockfile was stale.', steps: ['read package.json'] },
  { question: 'Repair it', text: 'I repaired the lockfile, but the login test still fails: it needs the TEST_REGION setting.', steps: ['changed package-lock.json', 'ran npm test'] });
const cards = () => JSON.stringify(JSON.parse(readFileSync(path.join(home, 'chats.json'), 'utf8'))[path.resolve(gym.d)].chats.filter((c) => c.card));
const files = () => spawnSync('git', ['-C', gym.d, 'status', '--porcelain'], { encoding: 'utf8' }).stdout;

let server, b;
try {
  const cardsBefore = cards(), filesBefore = files();
  const url = await new Promise((res, rej) => {
    server = spawn(process.execPath, [SERVER, '--port', '0'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let buf = ''; const t = setTimeout(() => rej(new Error('server gave no URL in 10 s: ' + buf)), 10000);
    const on = (d) => { buf += d; const m = buf.match(/http:\/\/127\.0\.0\.1:\d+\//); if (m) { clearTimeout(t); res(m[0]); } };
    server.stdout.on('data', on); server.stderr.on('data', on);
  });
  b = await launch(chrome);
  const run = (body) => b.evaluate(`(async()=>{const $=s=>document.querySelector(s),W=ms=>new Promise(r=>setTimeout(r,ms));
    const until=async(s,ms=20000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(50)}throw new Error('timed out waiting for '+s)};
    const click=async s=>{(await until(s)).click();await W(150)};
    ${body}})()`);
  await b.goto(url);
  const st = await run(`await until(()=>C.st); return C.st;`);
  if (!st.connected) throw new Error('Claude is not connected: sign in to Claude Code or set ANTHROPIC_API_KEY');
  await run(`await click('[data-go=existing]'); $('#folder').value=${JSON.stringify(gym.d)}; await click('[data-act=check]');
    await until(()=>$('[data-act=toHome]')||$('[data-htab]')); if ($('[data-act=toHome]')) await click('[data-act=toHome]');
    await until('[data-htab]'); if (!$('#chatq')) await click('[data-act=chatToggle]'); await until('#chatq');`);
  const askMain = async (n, q) => {
    await run(`const e=$('#chatq'); e.value=${JSON.stringify(q)}; e.dispatchEvent(new Event('input',{bubbles:true})); await W(80);
      $('#chatq').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));`);
    let t = null;
    for (const t0 = Date.now(); !t && Date.now() - t0 < 180e3;) {   // Claude answers at its own pace
      await new Promise((r) => setTimeout(r, 500));
      t = await run(`const t=C.turns.at(-1); return C.turns.length>=${n} && t.status!=='running' ? { text: t.text, error: t.error, steps: t.steps, cost: t.cost, shown: $('#chatlog').innerText } : null;`);
    }
    if (!t) throw new Error(`no answer in 3 minutes: ${q}`);
    console.log(`      asked: ${q}\n      steps: ${JSON.stringify(t.steps)}, $${(t.cost || 0).toFixed(2)}\n      said:  ${(t.text || t.error || '').replace(/\n/g, '\n             ')}`);
    return t;
  };
  const l = await askMain(1, 'What are the card chats doing?');
  ok(/\bB1\b/.test(l.text) && /\bB2\b/.test(l.text) && /idle|not (running|working)|nothing.{0,20}running/i.test(l.text), '1 the main chat names each card chat and its state');
  ok(/\d{1,2}[:.]\d{2}|today|ago|\d{4}-\d{2}-\d{2}/i.test(l.text), '1 and its last activity');
  const r = await askMain(2, 'Where does the chat of B2 stand?');
  ok(/lockfile/i.test(r.text) && /TEST_REGION|login test/i.test(r.text), '2 asked about B2, it sums up what was done and where it stands');
  ok(/TEST_REGION|login test/i.test(r.shown), '2 and the page shows it');
  ok(cards() === cardsBefore, '3 the card chats are unchanged');
  ok(files() === filesBefore, '3 the working repo is unchanged');
} catch (e) { console.error('runner error: ' + (e.stack || e.message)); process.exitCode = 3; }
finally { try { await b?.close(); } catch { /* gone */ } server?.kill(); }
if (!process.exitCode) { console.log(fails.length ? `\n${fails.length} failed` : '\nall green'); process.exitCode = fails.length ? 1 : 0; }
