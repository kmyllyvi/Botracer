// H116 (E11), the real run: the app's server, real Chrome, a scratch repo. The Backlog is grouped by epic; the
// person drags an epic or a ticket, or moves the focused one with Alt+Up / Alt+Down. No agent runs, no spend.
//   node --test plugin/app/test/backlog-epics-browser.test.mjs      (skipped when there is no Chrome)
//
// The page contract, inside the Work view's Backlog block ([data-wblock=backlog]):
//   - each epic has a row [data-wepic="<E15 | none>"], focusable, with its name, "<n> done" (or "<n> of <m> done")
//     and "<n> ready"; its grip is a [data-wgrip] with draggable="true" inside that row
//   - a click on the epic's row folds it open or shut; aria-expanded on the row says which
//   - its tickets are rows [data-wrow="<id>"] below the epic's row and outside it, in the page only while it is
//     open, each with its own [data-wgrip], ready or not; a triage error is a row above the first epic, with no grip
//   - drag and drop is H34's (dragstart on the grip; dragover and drop on a row; the top half is above, the
//     bottom half below); an epic is dropped on another epic's row
//   - a refusal is one line in [data-wmovenote]; focus stays on the row that was moved with the keys
//   - WK.moving is true while a move is being saved, as in H34
//   - at first only the top epic with a ready ticket is open; what the person folds is kept over a page reload
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { findChrome, launch } from '../../../designer/tests/golden/cdp.mjs';
import { fakeGh, practiceRepo } from './practice.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const chrome = findChrome();

const card = (id, title, { done = false, who = 'a session', more = [] } = {}) =>
  [`## [${done ? 'x' : ' '}] ${id}. ${title}`, `- **why**: fixture ${id}`, ...more, `- **who**: ${who}`, '- **confirmed**: Robin Keller, 2026-12-01', '', ''].join('\n');
const ERR = 'E-abc123';
const B = {
  H0: card('H0', '(E1-1) Landing page', { done: true }),
  H1: card('H1', '(E1-2) Ready, and H3 waits on it'),
  H2: card('H2', '(E2-1) Ready'),
  H3: card('H3', '(E1-3) Blocked by H1', { more: ['- **blocked by**: H1'] }),
  H4: card('H4', 'Ready, in no epic'),
  H5: card('H5', '(E2-2) Waits on a person', { who: 'a person' }),
  H7: card('H7', '(E4-1) Waits on a person', { who: 'a person' }),
  [ERR]: card(ERR, 'An error from triage'),
};
const LINE = { E4: '- E4 Later', E2: '- E2 Voice chat', E1: '- E1 Booking', none: '- none' };
const fileOf = (epics, cards) => `${['# Backlog\n\n# Epics\n\n', `${epics.map((e) => LINE[e]).join('\n')}\n\n`, '# Build\n\n', ...cards.map((i) => B[i])].join('').trimEnd()}\n`;
const EPICS = ['E4', 'E2', 'E1', 'none'];

test('H116: epics and their tickets are folded, dragged and moved with Alt+arrows, in real Chrome', { skip: !chrome && 'no Chrome', timeout: 240000 }, async () => {
  const base = mkdtempSync(path.join(tmpdir(), 'botracer-backlog-epics-'));
  const gh = fakeGh(path.join(base, 'work'));
  const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1' };
  const gym = practiceRepo(path.join(base, 'work'), 'gym');
  const g = (...a) => spawnSync('git', ['-C', gym.d, ...a], { encoding: 'utf8' });
  const file = path.join(gym.d, 'backlog.md');
  const text = () => readFileSync(file, 'utf8');
  writeFileSync(file, fileOf(EPICS, ['H0', 'H1', 'H2', 'H3', 'H4', 'H5', 'H7', ERR]));
  g('add', 'backlog.md'); g('commit', '-qm', 'H116 fixture'); g('push', '-q', 'origin', 'main');
  const head = g('rev-parse', 'HEAD').stdout.trim();

  let server, b;
  try {
    server = await new Promise((res, rej) => {
      const p = spawn(process.execPath, [path.join(ROOT, 'plugin/app/server.mjs'), '--port', '0'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
      let buf = '';
      const t = setTimeout(() => { p.kill(); rej(new Error('server gave no URL in 15 s: ' + buf)); }, 15000);
      p.stdout.on('data', (d) => { buf += d; const m = buf.match(/http:\/\/127\.0\.0\.1:\d+\//); if (m) { clearTimeout(t); res({ proc: p, url: m[0] }); } });
      p.stderr.on('data', (d) => { buf += d; });
      p.on('exit', (c) => { clearTimeout(t); rej(new Error('server exited ' + c + ': ' + buf)); });
    });
    b = await launch(chrome);
    const H = `const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],W=ms=>new Promise(r=>setTimeout(r,ms));
      const until=async(s,ms=8000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(40)}throw new Error('timed out waiting for '+s)};
      const click=async s=>{const e=await until(s);e.click();await W(200)};
      const blk=()=>$('[data-wblock=backlog]');
      const row=(id)=>{const e=blk().querySelector('[data-wrow="'+id+'"]');if(!e)throw new Error('no row for '+id);return e};
      const epic=(id)=>{const e=blk().querySelector('[data-wepic="'+id+'"]');if(!e)throw new Error('no epic row for '+id);return e};
      const view=()=>[...blk().querySelectorAll('[data-wepic],[data-wrow]')].map((e)=>e.getAttribute('data-wepic')||e.getAttribute('data-wrow'));
      const isOpen=(id)=>epic(id).getAttribute('aria-expanded')==='true';
      const note=()=>{const e=$('[data-wmovenote]');return e?e.innerText.trim():''};
      const settled=async()=>{await W(100);await until(()=>!WK.moving,30000);await W(100)};
      const drag=async(from,onto,half)=>{
        const grip=from.querySelector('[data-wgrip]'); if(!grip) throw new Error('no grip');
        const r=onto.getBoundingClientRect(), x=r.left+r.width/2, y=half==='top'?r.top+r.height*0.25:r.top+r.height*0.75;
        const q=grip.getBoundingClientRect(), dt=new DataTransfer();
        const fire=(el,type,cx,cy)=>el.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:dt,clientX:cx,clientY:cy}));
        fire(grip,'dragstart',q.left+2,q.top+2); await W(50);
        fire(onto,'dragenter',x,y); fire(onto,'dragover',x,y); await W(50);
        fire(onto,'drop',x,y); fire(grip,'dragend',x,y); await settled();
      };
      const key=async(e,k)=>{e.focus();e.dispatchEvent(new KeyboardEvent('keydown',{key:k,code:k,altKey:true,bubbles:true,cancelable:true}));await settled()};
      const focused=()=>{const e=document.activeElement&&document.activeElement.closest('[data-wrow],[data-wepic]');return e?e.getAttribute('data-wepic')||e.getAttribute('data-wrow'):''};`;
    const run = async (body) => {
      const r = await b.evaluate(`(async()=>{${H}\ntry{${body}\n}catch(e){return {__err:e.message}}})()`);
      if (r && r.__err) throw new Error(r.__err);
      return r;
    };
    const openWork = async () => {
      await b.goto(server.url);
      await run(`
        await click('[data-go=existing]');
        $('#folder').value=${JSON.stringify(gym.d)};
        await click('[data-act=check]');
        await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
        if ($('[data-act=toHome]')) await click('[data-act=toHome]');
        await click('[data-htab=build]');
        await until(()=>$('#wready') && blk(), 30000);`);
    };
    await openWork();

    // At first: the error on top, the epics in their order, only the top one with a ready ticket open
    const one = await run(`
      const texts=Object.fromEntries(['E4','E2','E1','none'].map((id)=>[id,epic(id).innerText.replace(/\\s+/g,' ')]));
      return { view: view(), texts, errGrip: !!row('${ERR}').querySelector('[data-wgrip]'),
        epicGrip: epic('E2').querySelector('[data-wgrip]')?.getAttribute('draggable'), open: ['E4','E2','E1','none'].filter(isOpen) };`);
    assert.deepEqual(one.view, [ERR, 'E4', 'E2', 'H2', 'H5', 'E1', 'none'], 'E4 has no ready ticket, so E2 is the open one');
    assert.deepEqual(one.open, ['E2']);
    assert.equal(one.errGrip, false, 'an error from triage has no grip');
    assert.equal(one.epicGrip, 'true', 'an epic has a grip');
    for (const [id, name, done, ready] of [['E4', /Later/i, 0, 0], ['E2', /Voice chat/i, 0, 1], ['E1', /Booking/i, 1, 1], ['none', /No epic/i, 0, 1]]) {
      assert.match(one.texts[id], name);
      assert.match(one.texts[id], new RegExp(`\\b${done} (of \\d+ )?done`, 'i'), `${id}'s done count`);
      assert.match(one.texts[id], new RegExp(`\\b${ready} ready`, 'i'), `${id}'s ready count`);
    }

    // Folding: a click opens E1; each ticket is on the page once, with a grip, ready or not
    const two = await run(`
      epic('E1').click(); await until(()=>isOpen('E1'));
      return { view: view(), grips: ['H1','H2','H3','H5'].filter((id)=>row(id).querySelector('[data-wgrip][draggable=true]')), h1: $$('[data-wrow="H1"]').length };`);
    assert.deepEqual(two.view, [ERR, 'E4', 'E2', 'H2', 'H5', 'E1', 'H1', 'H3', 'none']);
    assert.deepEqual(two.grips, ['H1', 'H2', 'H3', 'H5']);
    assert.equal(two.h1, 1);

    // The mouse: an epic with its tickets, a ticket in its epic, a refused drop
    assert.deepEqual(await run(`await drag(epic('E1'),epic('E2'),'top'); return view();`), [ERR, 'E4', 'E1', 'H1', 'H3', 'E2', 'H2', 'H5', 'none']);
    assert.equal(text(), fileOf(['E4', 'E1', 'E2', 'none'], ['H0', 'H1', 'H2', 'H3', 'H4', 'H5', 'H7', ERR]), 'only the epic\'s line moved');
    const shown = [ERR, 'E4', 'E1', 'H3', 'H1', 'E2', 'H2', 'H5', 'none'];
    assert.deepEqual(await run(`await drag(row('H3'),row('H1'),'top'); return view();`), shown);
    const moved = fileOf(['E4', 'E1', 'E2', 'none'], ['H0', 'H3', 'H1', 'H2', 'H4', 'H5', 'H7', ERR]);
    assert.equal(text(), moved, 'only the ticket\'s block moved');
    for (const onto of [`row('H2')`, `epic('E2')`]) {
      const r = await run(`await drag(row('H1'),${onto},'bottom'); return { view: view(), note: note() };`);
      assert.deepEqual(r.view, shown, `H1 dropped on ${onto} is back in its place`);
      assert.match(r.note, /\bE1\b|Booking/, `the line names H1's own epic (${r.note})`);
      assert.ok(!r.note.includes('\n'), 'one line');
      assert.equal(text(), moved, 'nothing is written');
    }

    // The keys: the end of an epic, then a ticket and an epic one place
    const keys = await run(`
      await key(row('H1'),'ArrowDown'); const end={ view: view(), note: note() };
      await key(row('H1'),'ArrowUp'); const ticket={ view: view(), at: focused() };
      await key(epic('E2'),'ArrowUp'); return { end, ticket, epic: { view: view(), at: focused() } };`);
    assert.deepEqual(keys.end.view, shown, 'the last ticket of E1 stays');
    assert.ok(keys.end.note.length > 0, 'and the line says so');
    assert.deepEqual(keys.ticket, { view: [ERR, 'E4', 'E1', 'H1', 'H3', 'E2', 'H2', 'H5', 'none'], at: 'H1' });
    assert.deepEqual(keys.epic, { view: [ERR, 'E4', 'E2', 'H2', 'H5', 'E1', 'H1', 'H3', 'none'], at: 'E2' });
    const cards = ['H0', 'H1', 'H3', 'H2', 'H4', 'H5', 'H7', ERR];
    assert.equal(text(), fileOf(EPICS, cards));

    // A last move and a fold, then the page is loaded again: the order and the folds hold
    await run(`await drag(epic('none'),epic('E4'),'top'); epic('E2').click(); await until(()=>!isOpen('E2'));`);
    await openWork();
    assert.deepEqual(await run('return view();'), [ERR, 'none', 'E4', 'E2', 'E1', 'H1', 'H3'], 'E1 open, E2 shut, No epic on top');
    assert.equal(text(), fileOf(['none', 'E4', 'E2', 'E1'], cards));

    // git log: five moves, each a commit of backlog.md alone that takes out exactly the lines it puts back
    const commits = g('log', '--format=%H', `${head}..HEAD`).stdout.split('\n').filter(Boolean);
    assert.equal(commits.length, 5, 'one commit for each move, none for a refusal or a fold');
    for (const c of commits) {
      assert.equal(g('show', '--name-only', '--format=', c).stdout.trim(), 'backlog.md');
      const d = g('show', '--format=', c).stdout.split('\n');
      const side = (s, hd) => d.filter((l) => l.startsWith(s) && !l.startsWith(hd)).map((l) => l.slice(1)).sort();
      assert.deepEqual(side('+', '+++ '), side('-', '--- '), 'only moved lines');
    }
    assert.deepEqual(b.errors, [], 'no page errors');
  } finally {
    try { server?.proc.kill(); } catch {}
    try { await b?.close(); } catch {}
    rmSync(base, { recursive: true, force: true });
  }
});
