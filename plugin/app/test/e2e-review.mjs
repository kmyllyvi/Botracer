#!/usr/bin/env node
// H81 end to end: node plugin/app/test/e2e-review.mjs
// The real server.mjs, real headless Chrome (designer/tests/golden/cdp.mjs), throwaway folders.
//   R1 a sprint with a review waiting: Work's sprint block shows the verdict, items and lessons (no file path in
//      the headings) in place of its cards, and Merge and close is off
//   R2 Accept / Reject / Adopt / Drop: each press is a commit on sprint/1; read again from scratch the page shows
//      the same answers; Merge and close turns on once every item has an answer
//   R3 merged into main by hand: Done closes it; the sprint block leaves Work; the Done pile lists Sprint 1 and
//      Sprint 0, newest first, and a line opens in place to its review, read-only (no answer buttons)
//   R4 at 340 px the review and the Done pile have no sideways scroll
//   E  no page errors; this repo is unchanged
// Exit: 0 pass, 1 a check failed, 2 skipped (no Chrome), 3 runner error.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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

const base = mkdtempSync(path.join(tmpdir(), 'botracer-e2e-review-'));
const gh = fakeGh(path.join(base, 'work'));
const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home') };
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
  const until=async(s,ms=8000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(50)}throw new Error('timed out waiting for '+s)};
  const click=async s=>{const e=await until(s);e.click();await W(150)};`;
let b, server;
const run = (body) => b.evaluate(`(async()=>{${H}\n${body}\n})()`);
const before = status();

const REVIEW = (n, word) => `# Sprint ${n} review

> Drafted by the PM, 2026-12-15.
> **Accepted?** waiting on the owner.

## Sprint goal

> Members see free seats.

**${word}.** Free seats show on the class page.

## Items

| Item | State | What shows it | PM decisions in it | Accepted? |
|---|---|---|---|---|
| S${n}-1 B1 free seats | done | abc123 | — | |
| S${n}-2 B2 waiting list | partly | def456 | — | |

## Not done, carried

- B2's last line, to the next planning.
`;
const RETRO = `# Sprint 1 retro

## Proposed lessons → rules → gates

| # | Lesson | Rule | Gate |
|---|---|---|---|
| L1 | from 1: a slow check parks real work | a time-out is not a failed card | the loop names it |
| L2 | from 1: retest after merge | tests run again | Build reruns them |
`;
try {
  b = await launch(chrome);
  server = await startServer();
  const r = practiceRepo(path.join(base, 'work'), 'gym', { carry: true });
  const g = (...a) => { const x = spawnSync('git', ['-C', r.d, ...a], { encoding: 'utf8' }); if (x.status !== 0) throw new Error(`git ${a.join(' ')}: ${x.stderr}`); return x.stdout.trim(); };
  const w = (f, t) => { mkdirSync(path.dirname(path.join(r.d, f)), { recursive: true }); writeFileSync(path.join(r.d, f), t); };
  // Sprint 0: closed long ago (on main); Sprint 1: its review waiting on sprint/1
  w('loop/sprints/00/plan.md', '# Sprint 0 plan\n\nconfirmedBy: Robin\n\n## Sprint goal\n\nSet up.\n');
  w('loop/sprints/00/review.md', REVIEW(0, 'Half met').replace('**Accepted?** waiting on the owner.', '**Accepted?** Robin accepted every item, 2026-12-01.').replace(/\| — \| \|/g, '| — | Robin |'));
  g('add', '-A'); g('commit', '-qm', 'sprint 0'); g('push', '-q', 'origin', 'main');
  g('checkout', '-q', '-b', 'sprint/1');
  w('loop/sprints/01/plan.md', '# Sprint 1 plan\n\nconfirmedBy: Robin\n\n## Sprint goal\n\nMembers see free seats.\n\n| S1-1 | B1 | free seats | must |\n| S1-2 | B2 | waiting list | must |\n');
  w('loop/sprints/01/review.md', REVIEW(1, 'Met')); w('loop/sprints/01/retro.md', RETRO); w('harness/LESSONS.md', '# Lessons\n');
  g('add', '-A'); g('commit', '-qm', 'sprint 1 review'); g('push', '-q', 'origin', 'sprint/1');

  await b.goto(server.url); await wait(300);
  const open = `
    await click('[data-go=existing]');
    $('#folder').value=${JSON.stringify(r.d)};
    await click('[data-act=check]');
    await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
    if ($('[data-act=toHome]')) await click('[data-act=toHome]');
    await click('[data-htab=build]');
    await until(()=>$('[data-wblock=backlog]'), 20000);`;
  const r1 = await run(`${open}
    const sp = await until('#wsprint .rv', 10000);
    return { text: sp.innerText, heads: [...$('#wsprint').querySelectorAll('.cap')].map((x)=>x.innerText).join(' | '),
      picks: $$('#wsprint [data-wact=ranswer]').length, merge: $('[data-wact=mergeclose]')?.disabled, cards: $$('#wsprint .wsrow, #wsprint .wcard').length };`);
  ok(/Met/.test(r1.text) && /Free seats show/.test(r1.text) && /S1-1 B1 free seats/.test(r1.text) && /L1/.test(r1.text) && /a time-out is not a failed card/.test(r1.text) && /B2's last line/.test(r1.text),
    'R1a the sprint block shows the verdict, the items, the lessons and what is carried');
  ok(r1.picks === 8 && r1.cards === 0, `R1b each item and lesson has its two answers (${r1.picks} buttons) in place of the cards (${r1.cards} card rows)`);
  ok(!/loop\/|\.md/.test(r1.heads), `R1c no file path in the headings (${r1.heads})`);
  ok(r1.merge === true, 'R1d Merge and close is off while answers wait');
  const r1e = await run(`await click('[data-wact=racceptall]'); await until(()=>$('[data-wact=mergeclose]') && !$('[data-wact=mergeclose]').disabled, 15000);
    const on = $$('#wsprint [data-wact=ranswer][aria-pressed=true]');
    return { n: on.length, text: on.map((x)=>x.innerText).join(','), green: getComputedStyle(on[0]).backgroundColor, all: !!$('[data-wact=racceptall]') };`);
  ok(r1e.n === 4 && /Accepted/.test(r1e.text) && /Adopted/.test(r1e.text) && r1e.green === 'rgb(30, 142, 90)' && !r1e.all,
    `R1e Accept all answers every item and lesson at once; a chosen answer reads as a green state (${r1e.text}, ${r1e.green}); the button goes once nothing is open`);
  g('revert', '--no-edit', 'HEAD'); g('push', '-q', 'origin', 'sprint/1');   // back to unanswered for the presses below
  await run(`await click('[data-wact=refresh]'); await until(()=>$('[data-wact=racceptall]'), 15000); return 1;`);
  await b.viewport(340, 1400, true); await wait(500);
  const narrow = await run(`return document.documentElement.scrollWidth;`);
  ok(narrow <= 341, `R4a at 340 px the review waiting for answers has no sideways scroll (${narrow} px)`);
  await b.viewport(0, 0); await wait(300);

  const commits0 = Number(g('rev-list', '--count', 'sprint/1'));
  for (const wid of ['item|accepted|S1-1 B1 free seats', 'lesson|adopted|L1', 'lesson|dropped|L2']) {
    await run(`await click('[data-wact=ranswer][data-wid=${JSON.stringify(wid)}]'); await until(()=>{const e=$('[data-wact=ranswer][data-wid=${JSON.stringify(wid)}]');return e&&e.getAttribute('aria-pressed')==='true'&&!e.disabled}, 15000); return 1;`);
  }
  const mid = await run(`return { merge: $('[data-wact=mergeclose]')?.disabled };`);
  ok(mid.merge === true, 'R2a one item still unanswered: Merge and close still off');
  await run(`await click('[data-wact=ranswer][data-wid="item|rejected|S1-2 B2 waiting list"]'); await until(()=>$('[data-wact=mergeclose]') && !$('[data-wact=mergeclose]').disabled, 15000); return 1;`);
  ok(Number(g('rev-list', '--count', 'sprint/1')) === commits0 + 4, `R2b each press is one commit on sprint/1 (${Number(g('rev-list', '--count', 'sprint/1')) - commits0} of 4)`);
  ok(g('status', '--porcelain') === '', 'R2c nothing left uncommitted in the checkout');
  ok(/L1; adopted in the app/.test(g('show', 'sprint/1:harness/LESSONS.md')) && /\| Rejected \|/.test(g('show', 'sprint/1:loop/sprints/01/review.md')), 'R2d the lesson is in the lessons file and the rejection in the review, in git');
  ok(g('rev-parse', 'origin/sprint/1') === g('rev-parse', 'sprint/1'), 'R2e the answers are pushed to the shared sprint branch');
  await b.goto(server.url); await wait(300);
  const r2 = await run(`${open}
    await until('#wsprint .rv', 10000);
    return { pressed: $$('#wsprint [data-wact=ranswer][aria-pressed=true]').map((x)=>x.dataset.wid).sort(), merge: $('[data-wact=mergeclose]')?.disabled };`);
  ok(JSON.stringify(r2.pressed) === JSON.stringify(['item|accepted|S1-1 B1 free seats', 'item|rejected|S1-2 B2 waiting list', 'lesson|adopted|L1', 'lesson|dropped|L2']) && r2.merge === false,
    `R2f opened again, the page shows the same answers and Merge and close is on (${r2.pressed.join(', ')})`);

  // merged into main by hand: Done closes it
  g('checkout', '-q', 'main'); g('merge', '-q', '--no-ff', '-m', 'Merge sprint/1 by hand', 'sprint/1'); g('push', '-q', 'origin', 'main'); g('checkout', '-q', 'sprint/1');
  const r3 = await run(`await click('[data-wact=refresh]'); const d = await until('[data-wact=sprintdone]', 20000); d.click();
    await until(()=>!$('#wsprint .rv') && !$('[data-wact=sprintdone]'), 20000);
    await click('#wdone');
    const lines = await until(()=>$$('#wsprints [data-wact=spview]').length ? $$('#wsprints [data-wact=spview]') : null);
    const text = lines.map((x)=>x.innerText.replace(/\\s+/g,' '));
    lines[0].click(); await until('#wsprints .rv', 10000);
    return { text, view: $('#wsprints .rv').innerText, picks: $$('#wsprints [data-wact=ranswer]').length, block: !!$('#wsprint') };`);
  ok(/Closed:/.test(g('show', 'sprint/1:loop/sprints/01/review.md')), 'R3a Done is written to the review on sprint/1');
  ok(!r3.block, 'R3b the closed sprint has left Work (no sprint block)');
  ok(r3.text.length === 2 && /Sprint 1/.test(r3.text[0]) && /goal met/.test(r3.text[0]) && /1 of 2 done/.test(r3.text[0]) && /Sprint 0/.test(r3.text[1]), `R3c the Done pile lists Sprint 1 then Sprint 0 (${r3.text.join(' / ')})`);
  ok(/Free seats show/.test(r3.view) && /rejected/i.test(r3.view) && /adopted/i.test(r3.view) && r3.picks === 0, `R3d a sprint line opens in place to its review, read-only (${r3.picks} buttons; ${r3.view.replace(/\s+/g, ' ').slice(0, 300)})`);

  await b.viewport(340, 1400, true); await wait(500);
  const wide = await run(`return document.documentElement.scrollWidth;`);
  await b.screenshot(path.join(base, 'done-340.png'));
  ok(wide <= 341, `R4b at 340 px the Done pile and an open review have no sideways scroll (${wide} px)`);
  await b.viewport(0, 0);

  ok(b.errors.length === 0, `E no page errors${b.errors.length ? ': ' + b.errors.slice(0, 3).join(' | ') : ''}`);
  ok(status() === before, 'E this repo is unchanged by the run');
} catch (e) {
  console.log(`runner error: ${e.stack || e.message}`);
  process.exitCode = 3;
} finally {
  try { server?.proc.kill(); } catch {}
  if (b) await b.close();
  if (!process.env.KEEP) rmSync(base, { recursive: true, force: true }); else console.log(`kept: ${base}`);
}
if (process.exitCode !== 3) {
  console.log(fails.length ? `e2e-review: ${fails.length} RED` : 'e2e-review: all green');
  process.exitCode = fails.length ? 1 : 0;
}
