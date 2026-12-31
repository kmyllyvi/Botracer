// H110, the real run: the app's server, real Chrome, a practice repo. The Work board draws a Testing column; its card
// says what is left to try and has a Done button; pressing it ticks the card in git and moves it to the Done pile.
//   node --test plugin/app/test/h110-testing-browser.test.mjs      (skipped when there is no Chrome)
//
// The contract with the page: the column is [data-wblock=testing], drawn open and headed "Testing", with the cards as
// everywhere ([data-wrow=<id>]); what is left to try is on the card before it is opened; the button is
// [data-wact=wstatus][data-wid="done|<id>"], reading Done, on the folded or the opened card. No other card has one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch } from '../../../designer/tests/golden/cdp.mjs';
import { fakeGh, practiceRepo } from './practice.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const chrome = findChrome();
const TRY = 'a test install shows the slow requests in its log';
const BACKLOG = `# Backlog

# Harden

## [ ] H1. Log slow requests
- **state**: testing
- **done when**: a unit test covers the threshold; ${TRY}
- **who**: a session

## [ ] H2. Rotate the slow log
- **done when**: a unit test covers the rotation
- **who**: a session
`;

test('H110: a Testing card shows what is left to try, and Done ticks it, in real Chrome', { skip: !chrome && 'no Chrome', timeout: 120000 }, async () => {
  const base = mkdtempSync(path.join(tmpdir(), 'botracer-h110-page-'));
  const gh = fakeGh(path.join(base, 'work'));
  const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1' };
  const gym = practiceRepo(path.join(base, 'work'), 'gym');
  const g = (...a) => spawnSync('git', ['-C', gym.d, ...a], { encoding: 'utf8' });
  writeFileSync(path.join(gym.d, 'backlog.md'), BACKLOG);
  g('commit', '-qam', 'H110 fixture'); g('push', '-q', 'origin', 'main');

  let server, b;
  try {
    server = await new Promise((res, rej) => {
      const p = spawn(process.execPath, [path.join(ROOT, 'plugin/app/server.mjs'), '--port', '0'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
      let buf = '';
      const t = setTimeout(() => { p.kill(); rej(new Error('server gave no URL in 10 s: ' + buf)); }, 10000);
      p.stdout.on('data', (d) => { buf += d; const m = buf.match(/http:\/\/127\.0\.0\.1:\d+\//); if (m) { clearTimeout(t); res({ proc: p, url: m[0] }); } });
      p.stderr.on('data', (d) => { buf += d; });
      p.on('exit', (c) => { clearTimeout(t); rej(new Error('server exited ' + c + ': ' + buf)); });
    });
    b = await launch(chrome);
    await b.goto(server.url);
    const H = `const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],W=ms=>new Promise(r=>setTimeout(r,ms));
      const until=async(s,ms=8000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(40)}throw new Error('timed out waiting for '+s)};
      const click=async s=>{const e=await until(s);e.click();await W(200)};
      const card=(id)=>$('[data-wrow="'+id+'"]');
      const doneBtn=(id)=>$('[data-wact=wstatus][data-wid="done|'+id+'"]');`;
    const run = async (body) => {
      const r = await b.evaluate(`(async()=>{${H}\ntry{${body}\n}catch(e){return {__err:e.message}}})()`);
      if (r && r.__err) throw new Error(r.__err);
      return r;
    };

    const seen = await run(`
      await click('[data-go=existing]');
      $('#folder').value=${JSON.stringify(gym.d)};
      await click('[data-act=check]');
      await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
      if ($('[data-act=toHome]')) await click('[data-act=toHome]');
      await click('[data-htab=build]');
      window.confirm = () => true;
      await until(()=>$('#wready') && $('[data-wepic="none"]'), 30000);
      if ($('[data-wepic="none"]').getAttribute('aria-expanded')!=='true') await click('[data-wepic="none"]');   // the group the cards are in
      await until(()=>card('H2'));
      const col=$('[data-wblock=testing]');
      return { col: col ? col.innerText : null, h1: !!$('[data-wblock=testing] [data-wrow="H1"]'), h2: !!$('[data-wblock=testing] [data-wrow="H2"]'), inBacklog: !!$('[data-wblock=backlog] [data-wrow="H1"]') };`);
    assert.ok(seen.col !== null, 'the board draws a Testing column');
    assert.match(seen.col, /testing/i, 'headed Testing');
    assert.ok(seen.h1 && !seen.inBacklog, `H1 is in it, not in the Backlog (${JSON.stringify(seen)})`);
    assert.equal(seen.h2, false, 'H2 is not in it');
    assert.ok(seen.col.includes(TRY), `the card says what is left to try:\n${seen.col}`);

    const btn = await run(`
      if(!doneBtn('H1')) card('H1').click();
      const e=await until(()=>doneBtn('H1'));
      const out={ text: e.innerText, off: e.disabled };
      card('H2').click(); await W(300);
      return { ...out, h2: !!doneBtn('H2') };`);
    assert.match(btn.text, /^\s*done\s*$/i, 'the button reads Done');
    assert.equal(btn.off, false, 'and can be pressed');
    assert.equal(btn.h2, false, 'a card not in Testing has no Done button');

    const after = await run(`
      (await until(()=>doneBtn('H1'))).click();
      await until(()=>!$('[data-wblock=testing] [data-wrow="H1"]') && /Done \\(1\\)/i.test($('#wdone').innerText), 20000);
      if($('#wdone').getAttribute('aria-expanded')!=='true') await click('#wdone');
      await until(()=>card('H1'));
      return { rows: $$('[data-wrow="H1"]').length, btn: !!doneBtn('H1') };`);
    assert.deepEqual(after, { rows: 1, btn: false }, 'H1 is in the Done pile, once, with no Done button left');
    assert.match(g('show', 'HEAD:backlog.md').stdout, /^## \[x\] H1\. Log slow requests$/m, 'the tick is committed');
    assert.equal(g('status', '--porcelain', 'backlog.md').stdout, '', 'nothing is left uncommitted');
    assert.deepEqual(b.errors, [], 'no page errors');
  } finally {
    try { server?.proc.kill(); } catch {}
    try { await b?.close(); } catch {}
    rmSync(base, { recursive: true, force: true });
  }
});
