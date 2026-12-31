#!/usr/bin/env node
// H102 end to end, in real Chrome with a scripted chat (BOTRACER_CHAT_FAKE: no Claude, no cost):
//   node plugin/app/test/e2e-drop.mjs
// The page as served, on Botracer's own repo. Chrome has no Finder, so the drop is a real DOM drop event whose
// DataTransfer holds real File objects, and the app's preload (window.botracer.pathFor) is stood in for with
// the paths of real files in a temp "Desktop" folder outside the repo:
//   A  dragging files over the chat shows the drop zone
//   B  dropping an image, a text file, a folder and an oversize image makes one chip each; nothing is sent;
//      the oversize one says it is too big and goes as its path
//   C  a chip's Remove takes it out
//   D  Send sends the question with the files; the turn shows them, the box is empty after
//   E  the repo is unchanged, and the page has no errors
// The real run (drag from Finder in the app, real Claude answers about each) is by hand: the test plan's second half.
// Exit: 0 pass, 1 a check failed, 2 skipped (no Chrome), 3 runner error.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch } from '../../../designer/tests/golden/cdp.mjs';
import { fakeGh } from './practice.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const chrome = findChrome();
if (!chrome) { console.log('skipped: no Chrome'); process.exit(2); }

const fails = [];
const ok = (cond, msg) => { console.log(`${cond ? 'green' : 'RED  '} ${msg}`); if (!cond) fails.push(msg); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const status = () => spawnSync('git', ['-C', ROOT, 'status', '--porcelain'], { encoding: 'utf8' }).stdout;

const base = mkdtempSync(path.join(tmpdir(), 'botracer-e2e-drop-'));
const desk = path.join(base, 'Desktop'); mkdirSync(path.join(desk, 'screens'), { recursive: true });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
writeFileSync(path.join(desk, 'shot.png'), PNG);
writeFileSync(path.join(desk, 'notes.md'), '# Notes\nThe booking page needs a cancel button.\n');
writeFileSync(path.join(desk, 'huge.png'), Buffer.alloc(4 * 1024 * 1024));
const gh = fakeGh(path.join(base, 'work'));
const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1' };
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
  const until=async(s,ms=6000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(40)}throw new Error('timed out waiting for '+s)};
  const click=async s=>{const e=await until(s);e.click();await W(150)};`;
let b, server;
const run = (body) => b.evaluate(`(async()=>{${H}\n${body}\n})()`);
const before = status();
try {
  server = await startServer();
  b = await launch(chrome);
  await b.goto(server.url); await wait(300);
  await run(`
    await click('[data-go=existing]');
    $('#folder').value=${JSON.stringify(ROOT)};
    await click('[data-act=check]');
    await until(()=>$('[data-act=toHome]')||$('[data-htab]'), 8000);
    if ($('[data-act=toHome]')) await click('[data-act=toHome]');
    await until('#overview', 20000);
    await until(()=>C.st);
    if (!$('#chat')) await click('[data-act=chatToggle]');
    await until('#chatq'); await until(()=>window.DROP_LIB);`);

  // The stand-in for the app's preload: each File's full path on "the Mac".
  const paths = { 'shot.png': path.join(desk, 'shot.png'), 'notes.md': path.join(desk, 'notes.md'), screens: path.join(desk, 'screens'), 'huge.png': path.join(desk, 'huge.png') };
  const DT = `const dt=new DataTransfer();
    dt.items.add(new File([new Uint8Array([137,80,78,71])],'shot.png',{type:'image/png'}));
    dt.items.add(new File(['# Notes'],'notes.md',{type:'text/markdown'}));
    dt.items.add(new File([],'screens',{type:''}));
    dt.items.add(new File([new Uint8Array(${4 * 1024 * 1024})],'huge.png',{type:'image/png'}));`;
  const a = await run(`
    window.botracer = { ...(window.botracer||{}), pathFor: (f) => (${JSON.stringify(paths)})[f.name] || '' };
    ${DT}
    const box = $('#chatq');
    box.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: dt }));
    box.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
    await W(50);
    return { zone: $('#chat').classList.contains('dropping'), turns: C.turns.length };`);
  ok(a.zone, 'A dragging files over the chat shows the drop zone');

  const bq = await run(`
    ${DT}
    $('#chatq').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    await W(100);
    return { zone: $('#chat').classList.contains('dropping'), chips: $$('#drops .dropchip').map((c) => [c.firstChild.textContent.trim(), c.dataset.dropkind]),
      removes: $$('#drops .dropchip button[aria-label^="Remove"]').length, note: $('#dropnote')?.innerText || '', turns: C.turns.length };`);
  ok(!bq.zone, 'B1 the zone goes after the drop');
  // Chrome gives a folder dropped this way no directory entry, so its kind comes from the server's stat (D); here it is a plain file with no extension: by path.
  ok(JSON.stringify(bq.chips) === JSON.stringify([['shot.png', 'image'], ['notes.md', 'text'], ['screens', 'path'], ['huge.png', 'path']]), `B2 one chip per file with its kind (${JSON.stringify(bq.chips)})`);
  ok(bq.removes === 4, 'B3 each chip has a Remove button');
  ok(/too big/i.test(bq.note) && /path/i.test(bq.note), `B4 the oversize image says so in plain words ("${bq.note}")`);
  ok(bq.turns === a.turns, 'B5 dropping sent nothing');

  const c = await run(`await click('#drops [data-dropx$="huge.png"]'); return $$('#drops .dropchip').map((c) => c.firstChild.textContent.trim());`);
  ok(JSON.stringify(c) === JSON.stringify(['shot.png', 'notes.md', 'screens']), `C Remove takes a chip out (${c.join(', ')})`);

  const d = await run(`
    const n = C.turns.length;
    $('#chatq').value = 'What are these?'; $('#chatq').dispatchEvent(new Event('input', { bubbles: true }));
    await click('[data-act=send]');
    await until(()=>C.turns.length>n&&C.turns[n].status!=='running', 8000); await W(150);
    const t = C.turns[n];
    return { q: t.question, text: t.text, files: (t.files||[]).map((f) => [f.name, f.kind]), shown: $$('#chatlog .turn:last-child [data-dropped] .dropchip').length, left: $$('#drops .dropchip').length };`);
  ok(d.q === 'What are these?' && /You said: What are these\?/.test(d.text), 'D1 Send sends the question');
  ok(JSON.stringify(d.files) === JSON.stringify([['shot.png', 'image'], ['notes.md', 'text'], ['screens', 'path']]), `D2 the server reads the files in place: ${JSON.stringify(d.files)}`);
  ok(d.shown === 3, `D3 the turn shows the dropped files (${d.shown})`);
  ok(d.left === 0, 'D4 the box is empty after Send');

  ok(status() === before, 'E1 the repo is unchanged');
  const errs = b.errors || [];
  ok(!errs.length, `E2 no page errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
} catch (e) {
  console.error('runner error:', e.stack || e.message);
  fails.push('runner'); process.exitCode = 3;
} finally {
  try { await b?.close(); } catch { /* gone */ }
  server?.proc.kill();
  rmSync(base, { recursive: true, force: true });
}
if (!process.exitCode) { console.log(fails.length ? `drop e2e: ${fails.length} red` : 'drop e2e: all green'); process.exitCode = fails.length ? 1 : 0; }
