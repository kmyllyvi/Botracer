// Kimmo, 2026-12-25: a folded card shows its main action, so Build or Stop needs no opening. The real run: the
// app's server, real Chrome, the practice repo, and an agent that is a script that sleeps (no Claude, no spend).
//   node --test plugin/app/test/quick-actions-browser.test.mjs      (skipped when there is no Chrome)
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

test('a folded card\'s Build and Stop work without opening it, in real Chrome', { skip: !chrome && 'no Chrome', timeout: 240000 }, async () => {
  const base = mkdtempSync(path.join(tmpdir(), 'botracer-quick-'));
  const gh = fakeGh(path.join(base, 'work'));
  const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1' };
  const gym = practiceRepo(path.join(base, 'work'), 'gym');
  const g = (...a) => spawnSync('git', ['-C', gym.d, ...a], { encoding: 'utf8' });
  const file = path.join(gym.d, 'backlog.md');
  writeFileSync(file, BACKLOG);
  g('add', 'backlog.md'); g('commit', '-qm', 'fixture'); g('push', '-q', 'origin', 'main');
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
      await until(()=>card('B1'), 30000);`);

    const act = (id, a) => `$('[data-wrow="${id}"] [data-wact=${a}]')`;
    const one = await run(`
      await until(()=>${act('B1', 'start')} && !${act('B1', 'start')}.disabled, 30000);
      const folded = card('B1').getAttribute('aria-expanded');
      ${act('B1', 'start')}.click();
      await until(()=>${act('B1', 'stop')}, 30000);
      return { folded, after: card('B1').getAttribute('aria-expanded') };`);
    assert.deepEqual(one, { folded: 'false', after: 'false' }, 'Build starts from the folded card, which stays folded and then offers Stop');

    const two = await run(`
      ${act('B1', 'stop')}.click();
      await until(()=>${act('B1', 'resume')} || ${act('B1', 'retry')}, 30000);
      const folded = card('B1').getAttribute('aria-expanded');
      card('B1').click(); await W(300);
      return { folded, open: card('B1').getAttribute('aria-expanded'), quick: !!card('B1').querySelector('.wquick') };`);
    assert.deepEqual(two, { folded: 'false', open: 'true', quick: false }, 'Stop works folded; an open card has no second copy of the button');

    assert.deepEqual(b.errors, [], 'no page errors');
  } finally {
    try { await b?.evaluate(`fetch('/api/work/stop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({path:P.path,id:'B1'})}).then(r=>r.json())`); } catch {}
    try { server?.proc.kill(); } catch {}
    try { await b?.close(); } catch {}
    rmSync(base, { recursive: true, force: true });
  }
});
