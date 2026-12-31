// H47 (E11), the real run: the app's server, real Chrome, a scratch repo (the practice gym, with a sprint
// plan naming B2 and B2's fields written out). The agent is a script that sleeps (no Claude, no spend).
//   node --test plugin/app/test/one-card-browser.test.mjs      (skipped when there is no Chrome)
// On the Work view:
//   1  one card in each place: B1 being built (Now), B2 in the sprint block, H1 in the Backlog; the three
//      have the same shape (tags and classes), apart from their id, title, status text, state tags (.wtag) and folded action (.wquick)
//   2  B2, a sprint card, is drawn once: not in the Backlog as well
//   3  pressing B2 opens it where it stands and pushes what is below it down; there is no panel and no
//      "Opened card"; Build is inside the open card
//   4  Enter on H1 opens it too (two open at once); its Ask is inside it
//   5  field labels are the owner's words (Acceptance criteria, Test plan), no markdown keys, no file paths
//      outside a "details" fold
//   6  Refresh rereads git and both cards stay open; pressing B2 again folds it
import { test } from 'node:test';
import assert from 'node:assert/strict';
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

const BACKLOG = `# Backlog

# Build

## [ ] B1. Show free seats in a class (I1)
- **why**: I1
- **done when**: freeSeats(12, 5) is 7, in a test
- **who**: a session

## [ ] B2. Show free seats on the class card (I1)
- **why**: I1
- **done when**: freeSeats(12, 5) is 7, in a test
- **acceptance criteria**: the class card says how many seats are left
- **test plan**: a unit test of freeSeats
- **who**: a session

# Harden

## [ ] H1. Log slow requests
- **why**: nice to have
- **who**: a session
`;
const PLAN = `# Sprint 1 plan

confirmedBy: Robin Keller, 2026-10-02

## Sprint goal

Show free seats

| # | Card | Title |
|---|---|---|
| S1-1 | B2 | Show free seats on the class card |
`;

test('H47: one card everywhere, folding open in place, in real Chrome', { skip: !chrome && 'no Chrome', timeout: 240000 }, async () => {
  const base = mkdtempSync(path.join(tmpdir(), 'botracer-one-card-'));
  const gh = fakeGh(path.join(base, 'work'));
  const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1' };
  const gym = practiceRepo(path.join(base, 'work'), 'gym');
  const g = (...a) => spawnSync('git', ['-C', gym.d, ...a], { encoding: 'utf8' });
  writeFileSync(path.join(gym.d, 'backlog.md'), BACKLOG);
  mkdirSync(path.join(gym.d, 'loop/sprints/01'), { recursive: true });
  writeFileSync(path.join(gym.d, 'loop/sprints/01/plan.md'), PLAN);
  g('add', 'backlog.md', 'loop/sprints/01/plan.md'); g('commit', '-qm', 'sprint 1, B2 fields'); g('push', '-q', 'origin', 'main');
  gym.mode('sleep');   // B1's build stays running for the whole test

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
      const card=(id)=>$('[data-wrow="'+id+'"]');
      const shape=(el)=>{const out=[];const walk=(n)=>{for(const c of n.children){if(c.classList.contains('wtag')||c.classList.contains('wquick'))continue;out.push(c.tagName);walk(c)}};walk(el);return (el.className.split(/\\s+/)[0]||'')+': '+out.join(' ')};
      const bare=(el)=>{const c=el.cloneNode(true);c.querySelectorAll('details').forEach((d)=>d.remove());return c.innerText};`;
    const run = async (body) => {
      const r = await b.evaluate(`(async()=>{${H}\ntry{${body}\n}catch(e){return {__err:e.message}}})()`);
      if (r && r.__err) throw new Error(r.__err);
      return r;
    };

    // Open the scratch repo's Work view and start B1 (it sleeps, so it stays under Now).
    await run(`
      await click('[data-go=existing]');
      $('#folder').value=${JSON.stringify(gym.d)};
      await click('[data-act=check]');
      await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
      if ($('[data-act=toHome]')) await click('[data-act=toHome]');
      await click('[data-htab=build]');
      window.confirm = () => true;
      await until(()=>$('#wready') && card('B2'), 30000);
      const r = await api('/api/work/start', { path: P.path, id: 'B1' });
      if (!r.ok) throw new Error('B1 did not start: ' + (r.error || ''));
      await loadBuild(true);
      await until(()=>card('B1') && /building/i.test(card('B1').innerText), 30000);`);

    // 1 and 2: one card in each place, same shape
    const one = await run(`
      const top=$('[data-wblock=top]'), bl=$('[data-wblock=backlog]'), sp=$('#wsprint');
      const now=[...top.querySelectorAll('[data-wrow="B1"]')].find((e)=>!sp || !sp.contains(e));
      const inSprint=sp && sp.querySelector('[data-wrow="B2"]'), inBacklog=bl.querySelector('[data-wrow="H1"]');
      return { now: !!now, inSprint: !!inSprint, inBacklog: !!inBacklog,
        shapes: [now, inSprint, inBacklog].map((e)=>e ? shape(e) : ''),
        b2Count: $$('[data-wrow="B2"]').length, b2InBacklog: !!bl.querySelector('[data-wrow="B2"]') };`);
    assert.ok(one.now, '1 B1, being built, is a card under Now (in the top block, outside the sprint block)');
    assert.ok(one.inSprint, '1 B2 is a card inside the sprint block');
    assert.ok(one.inBacklog, '1 H1 is a card in the Backlog block');
    assert.equal(one.shapes[1], one.shapes[0], '1 the sprint card has the same shape as the Now card');
    assert.equal(one.shapes[2], one.shapes[0], '1 the Backlog card has the same shape as the Now card');
    assert.equal(one.b2Count, 1, `2 B2 is drawn once (drawn ${one.b2Count} times)`);
    assert.equal(one.b2InBacklog, false, '2 B2, a sprint card, is not in the Backlog as well');

    // 3: pressing B2 opens it in place, no panel
    const three = await run(`
      const c0=card('B2'), h0=c0.getBoundingClientRect().height, below0=$('[data-wblock=backlog]').getBoundingClientRect().top;
      const parent0=c0.parentElement;
      c0.click(); await W(300);
      await until(()=>card('B2') && card('B2').querySelector('[data-wact=start]:not(.wquick)')); const c1=card('B2');   // until() returns the button, not the card
      return { h0, h1: c1.getBoundingClientRect().height, below0, below1: $('[data-wblock=backlog]').getBoundingClientRect().top,
        samePlace: !!$('#wsprint') && $('#wsprint').contains(c1), count: $$('[data-wrow="B2"]').length,
        panel: !!$('#wpanel, .wpanel, #widle'), opened: /Opened card/i.test(document.body.innerText),
        build: !!c1.querySelector('[data-wact=start]:not(.wquick)[data-wid="B2"]') };`);
    assert.ok(three.h1 > three.h0, `3 B2 grows where it stands when pressed (${three.h0}px → ${three.h1}px)`);
    assert.ok(three.below1 > three.below0, '3 what is below the open card is pushed down');
    assert.ok(three.samePlace && three.count === 1, '3 B2 stays in the sprint block, drawn once');
    assert.equal(three.panel, false, '3 there is no right-hand panel in the page');
    assert.equal(three.opened, false, '3 no "Opened card" heading anywhere');
    assert.ok(three.build, '3 Build is inside the open card');

    // 4: Enter on H1 opens it too; both open
    const four = await run(`
      const c=card('H1'); const focusable=c.tabIndex>=0; c.focus();
      c.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true}));
      await until(()=>card('H1') && card('H1').querySelector('[data-waitask]'));
      return { focusable, ask: !!card('H1').querySelector('[data-waitask]'), b2Open: !!card('B2').querySelector('[data-wact=start]:not(.wquick)') };`);
    assert.ok(four.focusable, '4 a card can take focus (for Enter)');
    assert.ok(four.ask, '4 Enter on H1 opens it, with its Ask inside');
    assert.ok(four.b2Open, '4 B2 stays open: more than one card can be open');

    // 5: owner words
    const five = await run(`return { b2: bare(card('B2')), h1: bare(card('H1')) };`);
    assert.match(five.b2, /Acceptance criteria/, '5 the open card labels "Acceptance criteria"');
    assert.match(five.b2, /Test plan/, '5 the open card labels "Test plan"');
    assert.match(five.b2, /the class card says how many seats are left/, '5 the open card shows the acceptance criteria');
    for (const [id, text] of [['B2', five.b2], ['H1', five.h1]]) {
      assert.doesNotMatch(text, /acceptance criteria|test plan|done when|\*\*/, `5 ${id}: no markdown keys as labels`);
      assert.doesNotMatch(text, /[\w.-]+\/[\w./-]+\.(md|mjs|js|json|ts)\b|\bbacklog\.md\b|\/(Users|private|tmp|var)\//, `5 ${id}: no file path outside the details fold`);
    }

    // 6: Refresh rereads git; both stay open. Then pressing B2 folds it.
    const six = await run(`
      const before=$('#wready');
      await click('[data-wact=refresh]');
      await until(()=>$('#wready') && $('#wready')!==before && card('B2') && card('H1'), 30000); await W(300);
      const r={ b2: !!card('B2').querySelector('[data-wact=start]:not(.wquick)'), h1: !!card('H1').querySelector('[data-waitask]') };
      const h=card('B2').getBoundingClientRect().height;
      card('B2').click(); await W(300);
      await until(()=>card('B2') && !card('B2').querySelector('[data-wact=start]:not(.wquick)'));
      return { ...r, hOpen: h, hFolded: card('B2').getBoundingClientRect().height, h1Still: !!card('H1').querySelector('[data-waitask]') };`);
    assert.ok(six.b2 && six.h1, '6 both cards stay open when the board rereads git');
    assert.ok(six.hFolded < six.hOpen, `6 pressing B2 again folds it (${six.hOpen}px → ${six.hFolded}px)`);
    assert.ok(six.h1Still, '6 folding B2 leaves H1 open');

    assert.deepEqual(b.errors, [], 'no page errors');
  } finally {
    try { await b?.evaluate(`fetch('/api/work/stop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({path:P.path,id:'B1'})}).then(r=>r.json())`); } catch {}
    try { server?.proc.kill(); } catch {}
    try { await b?.close(); } catch {}
    rmSync(base, { recursive: true, force: true });
  }
});
