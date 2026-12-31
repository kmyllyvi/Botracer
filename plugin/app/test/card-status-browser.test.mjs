// H91 (E11), the real run: the app's server, real Chrome, a scratch repo (the practice gym). The open card's
// status picker cancels a card with a why and reopens it, through the page as the owner uses it. A build runs the
// whole time (the agent is a script that sleeps: no Claude, no spend), so the board redraws every 1.2 s, as it
// does in use; the Reviewer found the typed why was lost on those redraws (H91 review, finding 1).
//   node --test plugin/app/test/card-status-browser.test.mjs      (skipped when there is no Chrome)
//
//   1  H1's open card has the picker; the why typed into it is still there after several redraws, with the
//      focus elsewhere, and after the board is read again with a new card above H1 (the box drawn anew)
//   2  Cancelled writes H1's cancelled line with that why, committed in git; H1 is in the Cancelled pile, not
//      in Done or the Backlog
//   3  Reopen takes the line off (committed) and H1 is back in the Backlog column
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

const BACKLOG = `# Backlog

# Build

## [ ] B1. Show free seats in a class (I1)
- **why**: I1
- **done when**: freeSeats(12, 5) is 7, in a test
- **who**: a session

# Harden

## [ ] H1. Log slow requests
- **why**: nice to have
- **who**: a session
`;
const WHY = 'the log already does this';

test('H91: a card is cancelled with its why and reopened from the open card, in real Chrome', { skip: !chrome && 'no Chrome', timeout: 240000 }, async () => {
  const base = mkdtempSync(path.join(tmpdir(), 'botracer-card-status-'));
  const gh = fakeGh(path.join(base, 'work'));
  const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1' };
  const gym = practiceRepo(path.join(base, 'work'), 'gym');
  const g = (...a) => spawnSync('git', ['-C', gym.d, ...a], { encoding: 'utf8' });
  const file = path.join(gym.d, 'backlog.md');
  writeFileSync(file, BACKLOG);
  g('add', 'backlog.md'); g('commit', '-qm', 'H91 fixture'); g('push', '-q', 'origin', 'main');
  const committed = () => g('show', 'HEAD:backlog.md').stdout;
  gym.mode('sleep');   // B1's build stays running, so the board redraws on its own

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
      const why=(id)=>$('[data-wstatuswhy="'+id+'"]');
      const pick=(st,id)=>$('[data-wact=wstatus][data-wid="'+st+'|'+id+'"]');
      const inBlock=(blk,id)=>!!$('[data-wblock='+blk+'] [data-wrow="'+id+'"]');`;
    const run = async (body) => {
      const r = await b.evaluate(`(async()=>{${H}\ntry{${body}\n}catch(e){return {__err:e.message}}})()`);
      if (r && r.__err) throw new Error(r.__err);
      return r;
    };
    const waitFor = async (fn, what, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail(`timed out: ${what}`); };

    await run(`
      await click('[data-go=existing]');
      $('#folder').value=${JSON.stringify(gym.d)};
      await click('[data-act=check]');
      await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
      if ($('[data-act=toHome]')) await click('[data-act=toHome]');
      await click('[data-htab=build]');
      window.confirm = () => true;
      await until(()=>$('#wready') && card('H1'), 30000);
      const r = await api('/api/work/start', { path: P.path, id: 'B1' });
      if (!r.ok) throw new Error('B1 did not start: ' + (r.error || ''));
      await loadBuild(true);
      await until(()=>card('B1') && /building/i.test(card('B1').innerText), 30000);`);

    // 1: the why survives the redraws of a running build, with the focus elsewhere
    const one = await run(`
      if(!why('H1')){ card('H1').click(); await until(()=>why('H1')); }
      const e=why('H1'); e.focus(); e.value=${JSON.stringify(WHY)}; e.dispatchEvent(new Event('input',{bubbles:true})); e.blur();
      const first=e; await W(3000);
      return { value: why('H1').value, redrawn: why('H1')!==first, open: !!pick('open','H1'), cancel: !!pick('cancelled','H1') };`);
    assert.ok(one.open && one.cancel, '1 H1\'s open card has the status picker, Open and Cancelled');
    assert.equal(one.value, WHY, `1 the typed why is still in the box after the build's redraws (box replaced: ${one.redrawn})`);
    // a card lands above H1 (another session's commit) and the board is read again, as when a build ends: the
    // board's nodes shift, so H1's box is drawn anew rather than kept, and must come back with the why
    writeFileSync(file, readFileSync(file, 'utf8').replace('## [ ] H1.', '## [ ] H0. Count slow requests\n- **why**: nice to have\n- **who**: a session\n\n## [ ] H1.'));
    g('commit', '-qam', 'H0 lands elsewhere');
    const oneB = await run(`
      const first=why('H1'); await loadBuild(true); await until(()=>card('H0')); await W(300);
      return { value: why('H1') && why('H1').value, redrawn: why('H1')!==first };`);
    assert.equal(oneB.value, WHY, `1 the typed why is still in the box after the board is read again (box replaced: ${oneB.redrawn})`);

    // 2: Cancelled writes the line with the why, in git; H1 is in the Cancelled pile
    await run(`pick('cancelled','H1').click();`);
    await waitFor(() => /^- \*\*cancelled\*\*:.*the log already does this/m.test(committed()), '2 H1\'s cancelled line, with the why, is committed');
    assert.match(committed(), /## \[ \] H1\. Log slow requests\n(?:.*\n)*?- \*\*cancelled\*\*: .*\d{4}-\d{2}-\d{2}.*the log already does this/, '2 the line is on H1, with a date and the why; H1 is not ticked');
    assert.equal(g('status', '--porcelain', 'backlog.md').stdout, '', '2 nothing is left uncommitted');
    const two = await run(`
      await until(()=>!inBlock('backlog','H1') && $('#wcancelled'), 15000);
      if(!inBlock('cancelled','H1') && $('#wcancelled').getAttribute('aria-expanded')!=='true') await click('#wcancelled');
      await W(300);
      return { pile: $('#wcancelled').innerText, inCancelled: !!$$('[data-wrow="H1"]').find(r=>!r.closest('[data-wblock=backlog]') && !r.closest('[data-wblock=done]')), inDone: inBlock('done','H1'), inBacklog: inBlock('backlog','H1') };`);
    assert.match(two.pile, /Cancelled \(1\)/, '2 the board shows a Cancelled pile of one');
    assert.ok(two.inCancelled && !two.inDone && !two.inBacklog, `2 H1 is under Cancelled, not Done or the Backlog (${JSON.stringify(two)})`);

    // 3: Reopen takes the line off, committed, and H1 is back in the Backlog
    await run(`
      const row=$$('[data-wrow="H1"]').find(r=>!r.closest('[data-wblock=backlog]'));
      if(!pick('open','H1')){ row.click(); await until(()=>pick('open','H1')); }
      pick('open','H1').click();`);
    await waitFor(() => !/\*\*cancelled\*\*/.test(committed()), '3 the cancelled line is taken off in git');
    const three = await run(`await until(()=>inBlock('backlog','H1'), 15000); return { inBacklog: inBlock('backlog','H1'), pile: !!$('#wcancelled') };`);
    assert.ok(three.inBacklog, '3 H1 is back in the Backlog column');
    assert.equal(three.pile, false, '3 the Cancelled pile is gone with its last card');

    assert.deepEqual(b.errors, [], 'no page errors');
  } finally {
    try { await b?.evaluate(`fetch('/api/work/stop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({path:P.path,id:'B1'})}).then(r=>r.json())`); } catch {}
    try { server?.proc.kill(); } catch {}
    try { await b?.close(); } catch {}
    rmSync(base, { recursive: true, force: true });
  }
});
