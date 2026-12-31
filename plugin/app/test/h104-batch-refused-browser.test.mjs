// H104, the review's finding: a card that "Build next N" is refused on says why, in real Chrome, instead of going
// back to a bare Ready. No Claude, no spend (the agent is a script that sleeps).
//   node --test plugin/app/test/h104-batch-refused-browser.test.mjs      (skipped when there is no Chrome)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch } from '../../../designer/tests/golden/cdp.mjs';
import { fakeGh, practiceRepo } from './practice.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const chrome = findChrome();

test('H104: a card refused in Build next N says why until Refresh or the next press, in real Chrome', { skip: !chrome && 'no Chrome', timeout: 240000 }, async () => {
  const base = mkdtempSync(path.join(tmpdir(), 'botracer-h104-batch-'));
  const gh = fakeGh(path.join(base, 'work'));
  const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1' };
  const gym = practiceRepo(path.join(base, 'work'), 'gym');
  const g = (...a) => { const r = spawnSync('git', ['-C', gym.d, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
  const at = path.join(gym.d, 'harness/autonomy.json'), a = JSON.parse(readFileSync(at, 'utf8'));
  a.caps.itemsPerRun = 2; writeFileSync(at, `${JSON.stringify(a, null, 2)}\n`);
  g('commit', '-qam', 'two cards a batch'); g('push', '-q', 'origin', 'main');
  gym.mode('sleep');

  let server, b;
  try {
    server = await new Promise((res, rej) => {
      const p = spawn(process.execPath, [path.join(ROOT, 'plugin/app/server.mjs'), '--port', '0'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
      let buf = '';
      const t = setTimeout(() => rej(new Error('server gave no URL in 15 s: ' + buf)), 15000);
      p.stdout.on('data', (d) => { buf += d; const m = buf.match(/http:\/\/127\.0\.0\.1:\d+\//); if (m) { clearTimeout(t); res({ proc: p, url: m[0] }); } });
      p.stderr.on('data', (d) => { buf += d; });
      p.on('exit', (c) => rej(new Error('server exited ' + c + ': ' + buf)));
    });
    b = await launch(chrome);
    await b.goto(server.url);
    const H = `const $=s=>document.querySelector(s),W=ms=>new Promise(r=>setTimeout(r,ms));
      const until=async(s,ms=8000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(40)}throw new Error('timed out waiting for '+s)};
      const click=async s=>{const e=await until(s);e.click();await W(200)};
      const card=(id)=>$('[data-wrow="'+id+'"]');
      const text=(id)=>card(id).innerText.replace(/\\s+/g,' ');`;
    const run = async (body) => {
      const r = await b.evaluate(`(async()=>{${H}\ntry{${body}\n}catch(e){return {__err:e.message}}})()`);
      if (r && r.__err) throw new Error(r.__err);
      return r;
    };

    await run(`
      await click('[data-go=existing]');
      $('#folder').value=${JSON.stringify(gym.d)};
      await click('[data-act=check]');
      await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
      if ($('[data-act=toHome]')) await click('[data-act=toHome]');
      await click('[data-htab=build]');
      window.confirm = () => true;
      await until(()=>$('#wready') && card('B1') && card('B2'), 30000);`);

    // 1: the remote can't be reached: Build next N is refused on both cards, and each says why
    g('remote', 'set-url', 'origin', path.join(base, 'work/github.com/acme/nowhere.git'));
    const one = await run(`
      const was=[text('B1'),text('B2')];
      await click('[data-wact=batch]:not([disabled])');
      await until(()=>$('#wbatchlast') && !WK.busy, 60000);
      const said=[text('B1'),text('B2')]; await loadBuild(true); await W(300);
      return { was, said, after: [text('B1'),text('B2')] };`);
    for (const i of [0, 1]) {
      assert.doesNotMatch(one.was[i], /fetch|reach/i, `1 the premise: B${i + 1} said nothing of it before`);
      assert.match(one.said[i], /could not be fetched/i, `1 B${i + 1} says the base couldn't be fetched`);
      assert.match(one.after[i], /could not be fetched/i, `1 B${i + 1} still says it after the board is read again`);
    }

    // 2: a Refresh clears it, and reading the same batch again doesn't bring it back
    g('remote', 'set-url', 'origin', gym.remote);
    const two = await run(`
      await click('[data-wact=refresh]');
      await until(()=>card('B1') && !WK.busy, 30000);
      await loadBuild(true); await W(300);
      return { last: !!$('#wbatchlast'), cards: [text('B1'),text('B2')] };`);
    assert.ok(two.last, '2 the premise: the last batch is still on the board');
    for (const t of two.cards) assert.doesNotMatch(t, /could not be fetched/i, '2 cleared by Refresh');

    // 3: refused again, then the next Build next N clears it as the build starts
    g('remote', 'set-url', 'origin', path.join(base, 'work/github.com/acme/nowhere.git'));
    const three = await run(`
      await click('[data-wact=batch]:not([disabled])');
      await until(()=>/could not be fetched/i.test(text('B1')) && /could not be fetched/i.test(text('B2')) && $('#wbatchlast') && !WK.busy, 60000);
      return true;`);
    assert.ok(three);
    g('remote', 'set-url', 'origin', gym.remote);
    const four = await run(`
      await until(()=>$('[data-wact=batch]:not([disabled])'), 30000);
      await click('[data-wact=batch]');
      await until(()=>card('B1') && /building/i.test(text('B1')), 60000);
      return [text('B1'),text('B2')];`);
    for (const t of four) assert.doesNotMatch(t, /could not be fetched/i, '3 the new press cleared the old reason');

    assert.deepEqual(b.errors, [], 'no page errors');
  } finally {
    try { await b?.evaluate(`fetch('/api/work/batchstop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({path:P.path})}).then(r=>r.json())`); } catch {}
    try { server?.proc.kill(); } catch {}
    try { await b?.close(); } catch {}
    rmSync(base, { recursive: true, force: true });
  }
});
