#!/usr/bin/env node
// Redraw end to end: node plugin/app/test/e2e-redraw.mjs
// The real server.mjs, real headless Chrome (designer/tests/golden/cdp.mjs), a throwaway practice repo.
// While a chat turn or a build runs, the page redraws every 0.7–1.2 s. It used to rebuild the whole page
// each time, so a press that started on a button ended on a new one and was lost, and the chat box was
// swapped out under the typing (Kimmo, 2026-12-14: "UI keeps refreshing. I can't type and I can't press").
//   R1 a redraw with nothing changed keeps the same button and the same chat box (focus, caret, text)
//   R2 a running turn's new step redraws the log, and Claude's question buttons and the box stay the same nodes
//   R3 while another turn works, Claude's question buttons are on, and a press goes as a side question
//   R4 a field that changed while not being typed in is drawn fresh; a details fold the owner opened stays open
//   E  no page errors; this repo is unchanged by the run
// Exit: 0 pass, 1 a check failed, 2 skipped (no Chrome), 3 runner error.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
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
const status = () => spawnSync('git', ['-C', ROOT, 'status', '--porcelain'], { encoding: 'utf8' }).stdout;

const base = mkdtempSync(path.join(tmpdir(), 'botracer-e2e-redraw-'));
const gh = fakeGh(path.join(base, 'work'));
const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home') };
function startServer(serverFile) {
  const p = spawn(process.execPath, [serverFile, '--port', '0'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  return new Promise((res, rej) => {
    let buf = '';
    const t = setTimeout(() => rej(new Error('server gave no URL in 5 s: ' + buf)), 5000);
    p.stdout.on('data', (d) => { buf += d; const m = buf.match(/http:\/\/127\.0\.0\.1:\d+\//); if (m) { clearTimeout(t); res({ proc: p, url: m[0] }); } });
    p.stderr.on('data', (d) => { buf += d; });
    p.on('exit', (c) => rej(new Error('server exited ' + c + ': ' + buf)));
  });
}
const H = `const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],W=ms=>new Promise(r=>setTimeout(r,ms));
  const until=async(s,ms=8000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(50)}throw new Error('timed out waiting for '+s)};
  const click=async s=>{const e=await until(s);e.click();await W(150)};`;
let b, server;
const run = (body) => b.evaluate(`(async()=>{${H}\n${body}\n})()`);
const before = status();
try {
  b = await launch(chrome);
  server = await startServer(path.join(ROOT, 'plugin/app/server.mjs'));
  const nr = practiceRepo(path.join(base, 'work'), 'gym', { carry: false });
  await b.goto(server.url); await wait(300);
  await run(`
    await click('[data-go=existing]');
    $('#folder').value=${JSON.stringify(nr.d)};
    await click('[data-act=check]');
    await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
    if ($('[data-act=toHome]')) await click('[data-act=toHome]');
    await until('[data-htab]');`);
  // The chat as it is while connected, without calling Claude: one turn done that asks, one older turn working.
  // Presses that would reach Claude are caught here and answered as the server would, so nothing is spent.
  const r1 = await run(`
    window.__asked = [];
    const real = window.fetch;
    window.fetch = async (u, o) => {
      if (String(u).includes('/api/chat/ask')) { window.__asked.push(JSON.parse(o.body)); return new Response(JSON.stringify({ ok: true, id: 'x' + window.__asked.length })); }
      if (String(u).includes('/api/chat/turn')) return new Response(JSON.stringify({ status: 'running', steps: ['still going'] }));
      return real(u, o);
    };
    C.st = { connected: true, via: 'env', model: 'm' }; C.open = true; C.chatFor = P.path;   // this project's chat is already loaded
    C.turns = [
      { id: 'main', kind: 'ask', status: 'running', question: 'Fix the readiness check', steps: ['Read work.mjs'], suggestions: [], choices: null },
      { id: 'side', kind: 'aside', status: 'done', question: 'How is it going?', text: 'It is halfway.', steps: [], suggestions: [], cost: 0.2, ms: 16000,
        choices: { question: 'Add a bug item?', options: ['Yes, add it', 'Done, nothing else'] } },
    ];
    render();
    const q = $('#chatq'); q.focus(); q.value = 'hello wor'; q.dispatchEvent(new Event('input', { bubbles: true })); q.setSelectionRange(9, 9);
    const btn = $('[data-choice="1:0"]'), tab = $('[data-htab]');
    render(); render();
    return { sameQ: $('#chatq') === q, focused: document.activeElement === q, value: q.value, caret: q.selectionStart,
      sameBtn: $('[data-choice="1:0"]') === btn && btn.isConnected, sameTab: $('[data-htab]') === tab, off: btn.disabled };`);
  ok(r1.sameQ && r1.focused && r1.value === 'hello wor' && r1.caret === 9, `R1 a redraw keeps the chat box itself, its focus, text and caret (${JSON.stringify(r1)})`);
  ok(r1.sameBtn && r1.sameTab, 'R1 a redraw with nothing changed keeps the same buttons, so a press in progress lands');

  const r2 = await run(`
    const q = $('#chatq'), btn = $('[data-choice="1:0"]'), log = $('#chatlog');
    C.turns[0].steps.push('Ran the tests'); paintChat(); render();
    return { step: /Ran the tests/.test(log.innerText), sameLog: $('#chatlog') === log, sameQ: $('#chatq') === q && document.activeElement === q, sameBtn: $('[data-choice="1:0"]') === btn };`);
  ok(r2.step && r2.sameLog && r2.sameQ && r2.sameBtn, `R2 a new step shows, and the log, the box and Claude's question buttons are the same nodes (${JSON.stringify(r2)})`);

  ok(r1.off === false, "R3 while another turn works, Claude's question buttons are on");
  const r3 = await run(`
    const side = C.turns[1]; $('[data-choice="1:0"]').click(); await W(300);
    return { asked: window.__asked.map((a) => [a.kind, a.question]), answered: side.choices.answered };`);
  ok(r3.asked.length === 1 && r3.asked[0][0] === 'aside' && r3.asked[0][1] === 'Yes, add it' && r3.answered?.how === 'press',
    `R3 the press goes to Claude as a side question with the option's words (${JSON.stringify(r3.asked)})`);

  const r4 = await run(`
    C.turns = C.turns.filter((t) => t.status !== 'running');
    C.turns.push({ id: 'z', kind: 'ask', status: 'done', question: 'q', text: 'a', steps: ['one', 'two'], suggestions: [] });
    render();
    const d = $('#chatlog details.steps'); d.open = true;
    $('#chatq').blur(); const q = $('#chatq');
    C.draft = 'set by the page'; render();
    return { fresh: $('#chatq') !== q && $('#chatq').value === 'set by the page', open: $('#chatlog details.steps')?.open === true };`);
  ok(r4.fresh, 'R4 a box not being typed in, whose text the page changed, is drawn fresh with the new text');
  ok(r4.open, 'R4 a steps fold the owner opened stays open through a redraw');

  ok(b.errors.length === 0, `E no page errors${b.errors.length ? ': ' + b.errors.slice(0, 3).join(' | ') : ''}`);
  ok(status() === before, 'E this repo is unchanged by the run');
} catch (e) {
  console.log(`runner error: ${e.stack || e.message}`);
  process.exitCode = 3;
} finally {
  try { server?.proc.kill(); } catch {}
  if (b) await b.close();
  rmSync(base, { recursive: true, force: true });
}
if (process.exitCode !== 3) {
  console.log(fails.length ? `e2e-redraw: ${fails.length} RED` : 'e2e-redraw: all green');
  process.exitCode = fails.length ? 1 : 0;
}
