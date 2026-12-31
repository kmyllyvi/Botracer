#!/usr/bin/env node
// Sprint 8 end to end, in real Chrome with a scripted chat (BOTRACER_CHAT_FAKE: no Claude, no cost):
//   node plugin/app/test/e2e-ask.mjs
// On Botracer's own Overview:
//   A  every Needs-you row has an Ask button
//   B  Ask opens the chat rail with that row as an "Explain: …" turn, and Claude's choices show as buttons
//      with "Something else…"
//   C  a press is sent as the owner's reply, the card then says what was chosen and can't be pressed again
//   D  typing instead closes the card as "answered in your own words"
//   F  Overview's "Waiting on a decision" tile has Ask
//   G  Work: a stopped build, the ready check's red lines and (on Botracer) are asked about with what the page shows
//   H  a press then "Write it" writes one Answered line under that question (a scratch repo), and the row leaves Needs you
//   E  the repo is unchanged, and the page has no errors
// The live run with real Claude is by hand (Kimmo's part 6 in loop/sprints/08/plan.md).
// Exit: 0 pass, 1 a check failed, 2 skipped (no Chrome), 3 runner error.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

const base = mkdtempSync(path.join(tmpdir(), 'botracer-e2e-ask-'));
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
  const click=async s=>{const e=await until(s);e.click();await W(150)};
  const turnDone=async n=>{await until(()=>C.turns.length>=n&&C.turns[n-1].status!=='running'&&document.querySelector('#chatlog'),8000);await W(100)};`;
let b, server;
const run = (body) => b.evaluate(`(async()=>{${H}\n${body}\n})()`);

const shotDir = process.env.SHOTS_DIR;   // optional: a screenshot after the Ask and after the press
const shot = async (n) => { if (shotDir) { const { mkdirSync } = await import('node:fs'); mkdirSync(shotDir, { recursive: true }); await b.screenshot(path.join(shotDir, n + '.png')); } };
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
    await until(()=>C.st);`);

  // A: an Ask button on every row
  const a = await run(`return { rows: $$('#ovNeeds .ovli').length, asks: $$('#ovNeeds .ovli [data-needask]').length };`);
  ok(a.rows >= 1 && a.asks === a.rows, `A every Needs-you row has an Ask button (${a.asks} of ${a.rows})`);

  // B: Ask → an explain turn with the choices as buttons
  const bb = await run(`
    await click('#ovNeeds .ovli [data-needask="0"]');
    await turnDone(1);
    const card = $('[data-choices="0"]');
    return { q: C.turns[0].question, kind: C.turns[0].kind, rail: !!$('#chat'), text: C.turns[0].text,
      buttons: $$('[data-choices="0"] [data-choice]').map((x) => x.innerText), other: !!$('[data-choices="0"] [data-choice-other]'), who: card?.querySelector('.who')?.innerText };`);
  await shot('1-ask-and-choices');
  ok(/^Explain: /.test(bb.q) && bb.rail && /Fake explanation/.test(bb.text), `B1 Ask opens the chat with the row as an explain turn ("${bb.q.slice(0, 40)}…")`);
  ok(bb.buttons.join('|') === "Keep|Discard|I don't know" && bb.other, 'B2 the choices are buttons, with "Something else…" beside them');

  // C: a press is the reply; the card answers once
  const c = await run(`
    await click('[data-choices="0"] [data-choice="0:0"]');
    await turnDone(2);
    return { q: C.turns[1].question, text: C.turns[1].text, card: $('[data-choices="0"]').innerText, buttons: $$('[data-choices="0"] [data-choice]').length };`);
  await shot('2-pressed');
  ok(c.q === 'Keep' && /You said: Keep/.test(c.text), 'C1 pressing Keep sends "Keep" as the next turn');
  ok(/You chose: Keep/.test(c.card) && c.buttons === 0, 'C2 the card now says what was chosen and has no buttons to press again');

  // D: typing closes a card as "own words"
  const d = await run(`
    await click('#ovNeeds .ovli [data-needask="0"]');
    await turnDone(3);
    const open = $$('[data-choices="2"] [data-choice]').length;
    $('#chatq').value = 'my own words'; $('#chatq').dispatchEvent(new Event('input', { bubbles: true }));
    await click('[data-act=send]');
    await turnDone(4);
    return { open, q: C.turns[3].question, card: $('[data-choices="2"]').innerText, buttons: $$('[data-choices="2"] [data-choice]').length };`);
  ok(d.open === 3 && d.q === 'my own words' && /own words/.test(d.card) && d.buttons === 0, 'D a typed answer works like a pressed one and closes the card');

  // F: the tile
  const f = await run(`
    const tile = $('[data-state=waiting] [data-waitask=tile]'); if (!tile) return { none: true };
    tile.click(); await until(()=>C.turns.length>=5&&C.turns[4].status!=='running');
    return { q: C.turns[4].question, text: C.turns[4].text };`);
  ok(f.none ? true : f.q === 'Explain: Waiting on a decision' && /\[tile, 0 lines, count \d+\]/.test(f.text), `F the "Waiting on a decision" tile ${f.none ? 'has no Ask while nothing waits' : 'asks with its count: ' + f.text.slice(-24)}`);

  // G: Work, on a practice repo (the loop's agent is a script; nothing is spent)
  const open = (repo) => `
    await click('[data-go=existing]');
    $('#folder').value=${JSON.stringify(repo)};
    await click('[data-act=check]');
    await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
    if ($('[data-act=toHome]')) await click('[data-act=toHome]');
    await click('[data-htab=build]');
    window.confirm = () => true;
    await until(()=>$('#wready') && $('#witems'), 20000);`;
  const nr = practiceRepo(path.join(base, 'work'), 'gym-not-ready', { carry: false });
  await b.goto(server.url); await wait(300);
  const g1 = await run(`${open(nr.d)}
    await click('#wready [data-waitask=notready]'); await until(()=>C.turns.length>=1&&C.turns[0].status!=='running');
    return { q: C.turns[0].question, text: C.turns[0].text };`);
  ok(g1.q === 'Explain: Not ready to build' && /\[notready, [1-9]\d* lines?\]/.test(g1.text), `G1 Not ready: Ask sends the red lines (${g1.text.slice(-26)})`);
  const gym = practiceRepo(path.join(base, 'work'), 'gym');
  gym.mode('sleep');
  await b.goto(server.url); await wait(300);
  const g2 = await run(`${open(gym.d)}
    await click('[data-wsel=B2]');
    await click('[data-wrow=B2] [data-wact=start][data-wid=B2]');   // H47: Build sits inside the open card
    await until(()=>$('#wsteps') && /writing the test/.test($('#wsteps').innerText), 30000);
    const live = !!$('#wbuild [data-waitask]');
    await click('#wbuild [data-wact=stop]');
    await until(()=>$('#wbuild [data-wact=resume]'), 20000);
    await click('#wbuild [data-waitask=build]'); await until(()=>C.turns.length>=1&&C.turns[0].status!=='running');
    const r = { live, q: C.turns[0].question, text: C.turns[0].text };
    await click('#wbuild [data-wact=discard]');
    await until(()=>!$('#wbuild'), 20000);
    return r;`);
  ok(!g2.live && /^Explain: B2 /.test(g2.q) && /\[build stopped, \d+ lines?\]/.test(g2.text), `G2 a running build has no Ask; once stopped it has one, and the state goes with it (${g2.text.slice(-24)})`);
  const g3 = await run(`await click('[data-wsel=B1]'); return { cant: !!$('[data-wrow=B1] [data-waitask=cantstart]') };`);
  ok(g3.cant === false, 'G3 a card the loop will take (B1) has no "can\'t start" Ask');
  // H: a pressed answer is written by the app, after one confirm (S8-4), in a scratch repo
  const sc = path.join(base, 'scratch'); mkdirSync(path.join(sc, 'harness'), { recursive: true }); mkdirSync(path.join(sc, 'loop'), { recursive: true });
  writeFileSync(path.join(sc, 'harness/RUNBOOK.md'), '# runbook\n');
  const qsrc = '# Questions\n\n## Open\n\n- **Q1 (2026-12-01, PM): keep the old export?** Say keep or discard.\n- **Q2 (2026-12-02, PM): rename the tab?** Yes or no.\n\n## Answered\n';
  writeFileSync(path.join(sc, 'loop/QUESTIONS.md'), qsrc);
  spawnSync('git', ['-C', sc, 'init', '-q']);
  await b.goto(server.url); await wait(300);
  const h = await run(`
    await click('[data-go=existing]');
    $('#folder').value=${JSON.stringify(sc)};
    await click('[data-act=check]');
    await until(()=>$('[data-act=toHome]')||$('[data-htab]'), 8000);
    if ($('[data-act=toHome]')) await click('[data-act=toHome]');
    await until('#overview', 20000); await until(()=>C.st);
    const rows0 = $$('#ovNeeds .ovli').length;
    await click('#ovNeeds .ovli [data-needask="0"]'); await turnDone(1);
    await click('[data-choices="0"] [data-choice="0:0"]'); await turnDone(2);
    const offer = $('[data-choices="0"]').innerText;
    await click('[data-answ="0:yes"]');
    await until(()=>/Written under/.test($('[data-choices="0"]').innerText), 6000);
    await until(()=>$$('#ovNeeds .ovli').length<rows0, 6000);
    return { rows0, rows1: $$('#ovNeeds .ovli').length, offer, card: $('[data-choices="0"]').innerText };`);
  const after = readFileSync(path.join(sc, 'loop/QUESTIONS.md'), 'utf8');
  const wrote = after.split('\n').filter((l) => l.includes('Answered 20'));
  ok(/Write this answer under Q1\?/.test(h.offer) && /Keep/.test(h.offer) && h.rows0 === 2 && h.rows1 === 1, `H1 the press offers "Write this answer under Q1?" with the text, and after Write it Needs you has ${h.rows1} of ${h.rows0} rows`);
  ok(wrote.length === 1 && /in the app: "Keep"/.test(wrote[0]) && after.indexOf(wrote[0]) > after.indexOf('Q1 (') && after.indexOf(wrote[0]) < after.indexOf('Q2 ('), 'H2 exactly one Answered line, under Q1 and above Q2');
  ok(after.replace(wrote[0] + '\n', '') === qsrc, 'H3 nothing else in the file changed');
  ok(status() === before, 'E1 the repo is unchanged by all of it (git status the same before and after)');
  ok(b.errors.length === 0, `E2 no page errors${b.errors.length ? ': ' + b.errors.join(' | ') : ''}`);
} catch (e) {
  console.log('runner error: ' + (e.stack || e.message));
  process.exitCode = 3;
} finally {
  try { server?.proc.kill(); } catch {}
  try { await b?.close(); } catch {}
  rmSync(base, { recursive: true, force: true });
}
if (process.exitCode !== 3) {
  console.log(fails.length ? `ask e2e: ${fails.length} red` : 'ask e2e: all green');
  process.exitCode = fails.length ? 1 : 0;
}
