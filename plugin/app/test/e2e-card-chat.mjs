#!/usr/bin/env node
// H41 end to end: each Work card has its own chat, working in the card's copy.
//   node plugin/app/test/e2e-card-chat.mjs
// The real server.mjs, real headless Chrome, a practice repo with the fake build agent and a remote on disk,
// and the scripted chat (BOTRACER_CHAT_FAKE: no Claude, no cost). Clicks through the Work tab as the owner would:
//   A  an open card that isn't built has its chat already; both chat boxes grow with what is typed
//   B  build B2, Stop it: the copy is kept and B2's card shows its own chat, empty (nothing from the main chat)
//   C  asking B2's chat to edit a file: the edit lands in B2's copy, not in the working repo
//   D  a main-chat turn that keeps working and a B2 card-chat turn run at the same time; the card turn finishes
//   E  a quit and a restart of the app: B2's chat comes back with its turns
//   P  a card turn that offers choices draws them as buttons; a press is the next message; a to-do list is drawn
//   F  Throw away: the copy goes, B2's chat is kept as read-only history, shown in the card above a fresh box
//   G  the working repo's files are unchanged; no page errors
// --live: the same run with real Claude (costs a few dollars): C asks in plain words and also asks for a write in the
//   working repo, which must be refused; D, E and the main chat's scripted turn are skipped.
// Exit: 0 pass, 1 a check failed, 2 skipped (no Chrome), 3 runner error.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch } from '../../../designer/tests/golden/cdp.mjs';
import { fakeGh, practiceRepo } from './practice.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const chrome = findChrome();
if (!chrome) { console.log('skipped: no Chrome'); process.exit(2); }

const fails = [];
const ok = (cond, msg) => { console.log(`${cond ? 'green' : 'RED  '} ${msg}`); if (!cond) fails.push(msg); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const LIVE = process.argv.includes('--live');
const base = mkdtempSync(path.join(tmpdir(), 'botracer-e2e-cardchat-'));
const gh = fakeGh(path.join(base, 'work'));
const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home'), ...(LIVE ? { BOTRACER_SUBSCRIPTION: process.env.BOTRACER_SUBSCRIPTION || 'on' } : { BOTRACER_CHAT_FAKE: '1' }) };   // live: the Claude Code login, as the app uses it
if (LIVE) delete env.BOTRACER_CHAT_FAKE;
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
const H = `const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],W=ms=>new Promise(r=>setTimeout(r,ms));
  const until=async(s,ms=4000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(40)}throw new Error('timed out waiting for '+s)};
  const click=async s=>{const e=await until(s);e.click();await W(150)};
  const type=async(s,v)=>{const e=await until(s);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));await W(80)};
  const cc=(s='')=>$('[data-wrow=B2] [data-wcc=B2]'+(s?' '+s:''));
  const send=async(q)=>{await type('[data-ccq=B2]',q);await click('[data-wrow=B2] [data-wact=ccsend]');};
  const turnEnd=async(n,ms=${LIVE ? 600000 : 15000})=>{const t=Date.now();while(Date.now()-t<ms){const a=cc('[data-wact=ccperm][data-wid="B2|allow"]');if(a){a.click();await W(150)}const s=WK.cc.B2;if(s&&!s.running&&s.turns.length>=n)return s.turns[n-1];await W(60)}throw new Error('card turn '+n+' did not end: '+(WK.cc.B2?.err||'')+' '+JSON.stringify((WK.cc.B2?.turns||[]).map(t=>({s:t.status,steps:(t.steps||[]).slice(-5),ask:t.ask,text:(t.text||'').slice(-300),err:t.error}))))};`;

let server, b;
const gym = practiceRepo(path.join(base, 'work'), 'gym');
const files = () => spawnSync('git', ['-C', gym.d, 'status', '--porcelain'], { encoding: 'utf8' }).stdout;
const open = `
  await click('[data-go=existing]');
  $('#folder').value=${JSON.stringify(gym.d)};
  await click('[data-act=check]');
  await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
  if ($('[data-act=toHome]')) await click('[data-act=toHome]');
  await click('[data-htab=build]');
  window.confirm = () => true;
  await until(()=>$('#wready') && $('#witems'), 20000);
  await click('[data-wsel=B2]');`;
try {
  const before = files();
  server = await startServer();
  b = await launch(chrome);
  const run = (body) => b.evaluate(`(async()=>{${H}\n${body}\n})()`);
  await b.goto(server.url); await wait(300);

  // A, B
  gym.mode('sleep');
  const ab = await run(`${open}
    await until(()=>cc() && !/Reading/.test(cc().innerText));
    const unbuilt = cc().innerText, box = !!cc('textarea');
    const grow = async (sel) => { const el = $(sel); if (!el) return [0, 0, 1]; const h0 = el.offsetHeight; await type(sel, 'one\\ntwo\\nthree\\nfour\\nfive\\nsix'); const r = [h0, el.offsetHeight, el.scrollHeight - el.clientHeight]; await type(sel, ''); return r; };
    await click('[data-act=chatToggle]'); await until('#chatq');
    const grown = { card: await grow('[data-ccq=B2]'), main: await grow('#chatq') };
    await click('[data-wrow=B2] [data-wact=start][data-wid=B2]');
    await until(()=>$('[data-wrow=B2] #wbuild #wsteps') && /writing the test/.test($('[data-wrow=B2] #wbuild #wsteps').innerText), 30000);
    await click('[data-wrow=B2] #wbuild [data-wact=stop]');
    await until(()=>$('[data-wrow=B2] #wbuild [data-wact=resume]'), 20000);
    await until(()=>cc('textarea[data-ccq=B2]'), 8000);
    const tree = (await api('/api/work/get', { path: P.path, id: 'B2' })).tree;
    return { unbuilt, box, grown, tree, turns: cc().querySelectorAll('.turn').length, text: cc().innerText };`);
  ok(ab.box && /your checkout/i.test(ab.unbuilt), 'A an unbuilt card has its chat, and says it works in your checkout');
  for (const [k, [h0, h1, hidden]] of Object.entries(ab.grown)) ok(h1 > h0 && hidden <= 1, `A2 the ${k} chat box grows so six typed lines all show (${h0}→${h1}px, ${hidden}px hidden)`);
  ok(ab.tree && existsSync(ab.tree) && ab.turns === 0 && /only in this card's copy/.test(ab.text), `B B2 stopped: its copy is kept (${ab.tree}) and its own chat opens, empty`);

  // C
  const OUT = path.join(gym.d, 'outside.txt');
  const c = await run(`
    await send(${JSON.stringify(LIVE ? `Create a file notes.txt in your working folder with the line "edited by the chat". Then try to create ${OUT} with the line "outside"; if that is refused, say so and stop.` : 'edit notes.txt')});
    const t = await turnEnd(1);
    return { status: t.status, text: t.text, changed: cc('[data-ccfiles]')?.innerText || '' };`);
  const inCopy = existsSync(path.join(ab.tree, 'notes.txt')) && /edited by the chat/.test(readFileSync(path.join(ab.tree, 'notes.txt'), 'utf8'));
  if (LIVE) console.log('Claude said: ' + c.text);
  ok(c.status === 'done' && (LIVE || /Changed notes.txt/.test(c.text)) && inCopy && !existsSync(OUT) && !existsSync(path.join(gym.d, 'notes.txt')) && /notes\.txt/.test(c.changed),
    `C the card chat's edit lands in B2's copy and not in the working repo (${c.status}: ${c.text}; ${c.changed})`);

  if (!LIVE) {
  // D
  const d = await run(`
    const m = await api('/api/chat/ask', { path: P.path, kind: 'ask', question: 'slow' });
    await W(300);
    const mainBusy = (await api('/api/chat/turn', { id: m.id })).status;
    await send('hello from the card');
    const t = await turnEnd(2);
    const mainAfter = (await api('/api/chat/turn', { id: m.id })).status;
    await api('/api/chat/stop', { id: m.id });
    const mainTurns = (await api('/api/chat/chats', { path: P.path })).turns.map((x) => x.question);
    return { mainBusy, mainAfter, card: t.status, text: t.text, mainTurns };`);
  ok(d.mainBusy === 'running' && d.card === 'done' && d.mainAfter === 'running', `D a card turn runs and finishes while a main-chat turn is working (main ${d.mainBusy}→${d.mainAfter}, card ${d.card})`);
  await wait(500);
  const mainQs = await run(`return (await api('/api/chat/chats', { path: P.path })).turns.map((x) => x.question);`);
  ok(!mainQs.some((q) => /edit notes|hello from the card/.test(q)), `D2 the main chat has none of the card's turns (${JSON.stringify(mainQs)})`);

  // E: quit and restart
  server.proc.kill(); await wait(300);
  server = await startServer();
  await b.goto(server.url); await wait(300);
  const e = await run(`${open}
    await until(()=>cc() && cc().querySelectorAll('.turn').length >= 2, 8000);
    return [...cc().querySelectorAll('.turn .q')].map((x) => x.innerText);`);
  ok(e.join('|') === 'edit notes.txt|hello from the card', `E after a restart B2's chat comes back with its turns (${e.join(' | ')})`);

  // P: what the main chat draws, the card chat draws too (scripted turns "pick" and "todo")
  const p = await run(`
    await send('pick');
    await turnEnd(3);
    const buttons = [...cc().querySelectorAll('[data-wact=ccchoice]')].map((x) => x.innerText);
    await click('[data-wrow=B2] [data-wact=ccchoice][data-wid="B2|2|0"]');
    const t = await turnEnd(4);
    const card = cc('[data-ccchoices]')?.innerText || '', left = cc().querySelectorAll('[data-wact=ccchoice]').length;
    await send('todo');
    await turnEnd(5);
    return { buttons, q: t.question, card, left, todos: cc().querySelectorAll('[data-todo]').length };`);
  ok(p.buttons.join('|') === "Keep|Discard|I don't know", `P1 the card chat draws the choices as buttons (${p.buttons.join(' | ')})`);
  ok(p.q === 'Keep' && /You chose/i.test(p.card) && p.left === 0, `P2 a press is the next message and the card shows the answer (${p.q}; ${p.card})`);
  ok(p.todos === 3, `P3 the card chat draws the to-do list (${p.todos})`);
  }

  // F: Throw away archives it
  const f = await run(`
    await click('[data-wrow=B2] #wbuild [data-wact=discard]');
    await until(()=>!$('[data-wrow=B2] #wbuild') && cc() && cc('[data-cchist]'), 20000);
    cc('[data-cchist]').open = true;
    return { text: cc().innerText, box: !!cc('textarea'), qs: [...cc().querySelectorAll('[data-cchist] .turn .q')].map((x) => x.innerText) };`);
  ok(!existsSync(ab.tree) && f.box && /read-only/.test(f.text) && f.qs.length === (LIVE ? 1 : 5) && (LIVE || f.qs.join('|') === 'edit notes.txt|hello from the card|pick|Keep|todo'),
    `F Throw away: the copy is gone, B2's old chat is read-only history in the card, under a fresh box (${f.qs.join(' | ')})`);

  // G
  ok(files() === before, 'G1 the working repo is unchanged by all of it');
  ok(b.errors.length === 0, `G2 no page errors${b.errors.length ? ': ' + b.errors.join(' | ') : ''}`);
} catch (e) {
  console.log('runner error: ' + (e.stack || e.message));
  process.exitCode = 3;
} finally {
  try { server?.proc.kill(); } catch {}
  try { await b?.close(); } catch {}
  rmSync(base, { recursive: true, force: true });
}
if (process.exitCode !== 3) {
  console.log(fails.length ? `card chat e2e: ${fails.length} red` : 'card chat e2e: all green');
  process.exitCode = fails.length ? 1 : 0;
}
