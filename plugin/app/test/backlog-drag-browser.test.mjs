// H34 (E11), changed by H116, the real run: the app's server, real Chrome, a scratch repo (the practice gym). The
// person drags a ticket in the Backlog, or moves it with Alt+Up / Alt+Down, and the order is saved to backlog.md at
// once. These cards name no epic, so they are one open group; epics are backlog-epics-browser.test.mjs.
// No agent runs; no Claude, no spend.
//   node --test plugin/app/test/backlog-drag-browser.test.mjs      (skipped when there is no Chrome)
//
// The page contract, on the Work view's Backlog block ([data-wblock=backlog], rows [data-wrow="<id>"]):
//   - every open ticket's row holds a grip, an element [data-wgrip] with draggable="true", ready or not (H116); no
//     row outside the Backlog block (sprint block, Doing, Review, Done) has one
//   - a drag is HTML5 drag and drop: dragstart on the grip, dragover and drop on a row; a drop on the top half of
//     a row puts the card above it, on the bottom half below it
//   - a refused move leaves the card where it was and shows the reason in one line in [data-wmovenote]
//   - Alt+ArrowUp / Alt+ArrowDown on a focused row moves it one place; focus stays on the moved card
//   - the Backlog block says the loop takes the top Ready card next (PM decision 3)
//   1  every row has a grip; Done's H0 has none
//   2  dragging H2 onto the bottom half of B3 writes the move: backlog.md's diff is H2's block only
//   3  dragging the waiting H6 onto the top half of H5 moves it too
//   4  Alt+Down on the last row is refused; Alt+Up moves H4 above H2, the same kind of write
//   5  after Refresh the order holds and git diff still shows only moved blocks
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch } from '../../../designer/tests/golden/cdp.mjs';
import { fakeGh, practiceRepo } from './practice.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const chrome = findChrome();

const C = 'Robin Keller, 2026-12-01';
const BLOCKS = {
  H0: `## [x] H0. Landing page\n- **why**: fixture\n- **who**: a session\n- **confirmed**: ${C}\n\n`,
  H1: `## [ ] H1. The blocker: H5 waits on it\n- **why**: fixture\n- **who**: a session\n- **confirmed**: ${C}\n\n`,
  H2: `## [ ] H2. First Ready card\n- **why**: fixture\n- **who**: a session\n- **confirmed**: ${C}\n\n`,
  // longer than H2's block, so git diff shows a swap of the two as H2's lines moving
  B3: `## [ ] B3. Second Ready card (I1)\n- **why**: I1\n- **acceptance criteria**:\n  1. one\n  2. two\n- **who**: a session\n\n`,
  H4: `## [ ] H4. Third Ready card\n- **why**: fixture\n- **who**: a session\n- **confirmed**: ${C}\n\n`,
  H5: `## [ ] H5. Waits on the blocker\n- **why**: fixture\n- **after**: H1\n- **blocked by**: H1\n- **who**: a session\n- **confirmed**: ${C}\n\n`,
  H6: `## [ ] H6. Waits on a person\n- **why**: fixture\n- **who**: a person\n- **confirmed**: ${C}\n`,
};
const backlogOf = (order) => '# Backlog\n\n# Build\n\n' + order.map((id) => BLOCKS[id]).join('');
const BACKLOG = backlogOf(['H0', 'H1', 'H2', 'B3', 'H4', 'H5', 'H6']);

test('H34: tickets are dragged and moved with Alt+arrows, saved to git, in real Chrome', { skip: !chrome && 'no Chrome', timeout: 240000 }, async () => {
  const base = mkdtempSync(path.join(tmpdir(), 'botracer-backlog-drag-'));
  const gh = fakeGh(path.join(base, 'work'));
  const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1' };
  const gym = practiceRepo(path.join(base, 'work'), 'gym');
  const g = (...a) => spawnSync('git', ['-C', gym.d, ...a], { encoding: 'utf8' });
  const file = path.join(gym.d, 'backlog.md');
  writeFileSync(file, BACKLOG);
  g('add', 'backlog.md'); g('commit', '-qm', 'H34 fixture'); g('push', '-q', 'origin', 'main');
  const head = g('rev-parse', 'HEAD').stdout.trim();
  const changed = () => g('diff', head, '--', 'backlog.md').stdout.split('\n').filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l)).map((l) => l.slice(1));
  const onlyBlocks = (ids, what) => {
    const mine = new Set(ids.flatMap((id) => BLOCKS[id].split('\n')));
    for (const l of changed()) assert.ok(mine.has(l), `${what}: every changed line is one of ${ids.join(', ')}'s (${JSON.stringify(l)})`);
  };

  let server, b;
  try {
    server = await new Promise((res, rej) => {
      const p = spawn(process.execPath, [path.join(ROOT, 'plugin/app/server.mjs'), '--port', '0'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
      let buf = '';
      const t = setTimeout(() => rej(new Error('server gave no URL in 5 s: ' + buf)), 5000);
      p.stdout.on('data', (d) => { buf += d; const m = buf.match(/http:\/\/127\.0\.0\.1:\d+\//); if (m) { clearTimeout(t); res({ proc: p, url: m[0] }); } });
      p.stderr.on('data', (d) => { buf += d; });
      p.on('exit', (c) => rej(new Error('server exited ' + c + ': ' + buf)));
    });
    b = await launch(chrome);
    await b.goto(server.url);
    const H = `const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],W=ms=>new Promise(r=>setTimeout(r,ms));
      const until=async(s,ms=8000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(40)}throw new Error('timed out waiting for '+s)};
      const click=async s=>{const e=await until(s);e.click();await W(200)};
      const blk=()=>$('[data-wblock=backlog]');
      const row=(id)=>blk()&&blk().querySelector('[data-wrow="'+id+'"]');
      const order=()=>[...blk().querySelectorAll('[data-wrow]')].map((e)=>e.getAttribute('data-wrow'));
      const note=()=>{const e=$('[data-wmovenote]');return e?e.innerText.trim():''};
      // the page's own flag, not a fixed wait: on a busy Mac a save took longer than 0.6 s and the old order was read (2026-12-26)
      const settled=async()=>{await W(100);await until(()=>!WK.moving,30000);await W(100)};
      const drag=async(id,onto,half)=>{
        const grip=row(id).querySelector('[data-wgrip]'); if(!grip) throw new Error(id+' has no grip');
        const t=row(onto), r=t.getBoundingClientRect(), x=r.left+r.width/2, y=half==='top'?r.top+r.height*0.25:r.top+r.height*0.75;
        const g=grip.getBoundingClientRect(), dt=new DataTransfer();
        const fire=(el,type,cx,cy)=>el.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:dt,clientX:cx,clientY:cy}));
        fire(grip,'dragstart',g.left+2,g.top+2); await W(50);
        fire(t,'dragenter',x,y); fire(t,'dragover',x,y); await W(50);
        fire(t,'drop',x,y); fire(grip,'dragend',x,y); await settled();
      };
      const key=async(id,k)=>{const e=row(id);e.focus();e.dispatchEvent(new KeyboardEvent('keydown',{key:k,code:k,altKey:true,bubbles:true,cancelable:true}));await settled()};`;
    const run = async (body) => {
      const r = await b.evaluate(`(async()=>{${H}\ntry{${body}\n}catch(e){return {__err:e.message}}})()`);
      if (r && r.__err) throw new Error(r.__err);
      return r;
    };
    const waitFor = async (fn, what, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail(`timed out: ${what}`); };

    await run(`
      await click('[data-go=existing]');
      $('#folder').value=${JSON.stringify(gym.d)};
      await click('[data-act=check]');
      await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
      if ($('[data-act=toHome]')) await click('[data-act=toHome]');
      await click('[data-htab=build]');
      await until(()=>$('#wready') && row('H2'), 30000);`);

    // 1: a grip on every row; the Backlog says the loop takes the top Ready card
    const one = await run(`
      const gripOf=(id)=>{const e=row(id)&&row(id).querySelector('[data-wgrip]');return e?e.getAttribute('draggable'):null};
      const outside=$$('[data-wrow]').filter((e)=>!blk().contains(e)).filter((e)=>e.querySelector('[data-wgrip]')).map((e)=>e.getAttribute('data-wrow'));
      return { order: order(), grips: Object.fromEntries(['H1','H2','B3','H4','H5','H6'].map((id)=>[id,gripOf(id)])), outside, text: blk().innerText };`);
    assert.deepEqual(one.order, ['H1', 'H2', 'B3', 'H4', 'H5', 'H6'], '1 (setup) the Backlog is in file order');
    for (const id of ['H1', 'H2', 'B3', 'H4', 'H5', 'H6']) assert.equal(one.grips[id], 'true', `1 ${id} has a draggable grip`);
    assert.deepEqual(one.outside, [], '1 no card outside the Backlog block has a grip');
    assert.match(one.text, /\btop\b/i, '1 the Backlog says the loop takes the top Ready card next');

    // 2: a drag below B3 writes the moved block only
    const two = await run(`await drag('H2','B3','bottom'); return order();`);
    assert.deepEqual(two, ['H1', 'B3', 'H2', 'H4', 'H5', 'H6'], '2 the page shows H2 below B3');
    await waitFor(() => readFileSync(file, 'utf8') === backlogOf(['H0', 'H1', 'B3', 'H2', 'H4', 'H5', 'H6']), '2 backlog.md has H2\'s block below B3\'s');
    onlyBlocks(['H2'], '2');

    // 3: a card that isn't ready is dragged like any other
    assert.deepEqual(await run(`await drag('H6','H5','top'); return order();`), ['H1', 'B3', 'H2', 'H4', 'H6', 'H5'], '3 H6 is above H5');
    const fileIs = (order, what) => assert.equal(readFileSync(file, 'utf8'), `# Backlog\n\n# Build\n\n${order.map((id) => BLOCKS[id].trimEnd()).join('\n\n')}\n`, what);
    fileIs(['H0', 'H1', 'B3', 'H2', 'H4', 'H6', 'H5'], '3 only H6\'s block moved');

    // 4: Alt+Down on the last card is refused; Alt+Up moves one place
    const before4 = readFileSync(file, 'utf8');
    const end = await run(`await key('H5','ArrowDown'); return { order: order(), note: note() };`);
    assert.deepEqual(end.order, ['H1', 'B3', 'H2', 'H4', 'H6', 'H5'], '4 Alt+Down on the last card does not move it');
    assert.ok(end.note.length > 0 && !end.note.includes('\n'), `4 and says why in one line (${JSON.stringify(end.note)})`);
    assert.equal(readFileSync(file, 'utf8'), before4, '4 nothing is written');
    const four = await run(`
      await key('H4','ArrowUp');
      return { order: order(), focused: document.activeElement && document.activeElement.closest('[data-wrow]') ? document.activeElement.closest('[data-wrow]').getAttribute('data-wrow') : '' };`);
    assert.deepEqual(four.order, ['H1', 'B3', 'H4', 'H2', 'H6', 'H5'], '4 Alt+Up moves H4 above H2');
    assert.equal(four.focused, 'H4', '4 focus stays on the moved card, so the next Alt+arrow moves it again');

    // 5: the order holds after Refresh; git shows only moved blocks
    const five = await run(`
      const before=$('#wready');
      await click('[data-wact=refresh]');
      await until(()=>$('#wready') && $('#wready')!==before && row('H4'), 30000); await W(300);
      return order();`);
    assert.deepEqual(five, ['H1', 'B3', 'H4', 'H2', 'H6', 'H5'], '5 after Refresh the Backlog keeps the order');
    fileIs(['H0', 'H1', 'B3', 'H4', 'H2', 'H6', 'H5'], '5 only whole blocks moved');

    assert.deepEqual(b.errors, [], 'no page errors');
  } finally {
    try { server?.proc.kill(); } catch {}
    try { await b?.close(); } catch {}
    rmSync(base, { recursive: true, force: true });
  }
});
