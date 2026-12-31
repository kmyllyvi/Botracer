// H67, review of the second build: the PM works on a card in the background, so the person may leave the Work
// view while it does. Coming back, the card must move on to its Confirm (or its question), not say "the PM is
// filling the blanks" for good. Real server, real Chrome, the practice gym; the PM is the scripted fake.
//   node --test plugin/app/test/refine-return.test.mjs      (skipped when there is no Chrome)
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

## [x] B0. Landing page
- **why**: I1
- **who**: a session

## [ ] B2. Show free seats on the class card (I1)
- **why**: I1
- **description**: the class card shows the free seats
- **design**: none needed
- **acceptance criteria**: the class card says how many seats are left
- **sprint**: 1
- **relates to**: B0
- **blocked by**: B0
- **blocks**: B0
- **who**: a session
- **owner**: the team
`;
const PM = { B2: { ms: 2500, fill: { 'test plan': 'a unit test of freeSeats' } } };

test('H67: leaving the Work view while the PM works, the card still ends in its Confirm on return', { skip: !chrome && 'no Chrome', timeout: 120000 }, async () => {
  const base = mkdtempSync(path.join(tmpdir(), 'botracer-refine-return-'));
  const fake = path.join(base, 'pm-fake.json');
  writeFileSync(fake, JSON.stringify(PM));
  const gh = fakeGh(path.join(base, 'work'));
  const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1', BOTRACER_REFINE_FAKE: fake };
  const gym = practiceRepo(path.join(base, 'work'), 'gym');
  const g = (...a) => spawnSync('git', ['-C', gym.d, ...a], { encoding: 'utf8' });
  const file = path.join(gym.d, 'backlog.md');
  writeFileSync(file, BACKLOG);
  g('add', 'backlog.md'); g('commit', '-qm', 'H67 fixture'); g('push', '-q', 'origin', 'main');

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
    const H = `const $=s=>document.querySelector(s),W=ms=>new Promise(r=>setTimeout(r,ms));
      const until=async(s,ms=8000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(40)}throw new Error('timed out waiting for '+(typeof s==='function'?s.toString():s))};
      const click=async s=>{const e=await until(s);e.click();await W(200)};
      const card=(id)=>$('[data-wrow="'+id+'"]');
      const in_=(id,s)=>card(id)&&card(id).querySelector(s);
      const ctl=(id,f)=>in_(id,'[data-wfield="'+f+'"]');
      const openCard=async(id)=>{if(!ctl(id,'title')){card(id).click();await until(()=>ctl(id,'title'))}};`;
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
      await until(()=>$('#wready') && card('B2'), 30000);`);

    const before = readFileSync(file, 'utf8');
    const out = await run(`
      await openCard('B2');
      in_('B2','[data-wact=refine]').click();
      await until(()=>/PM|working|filling/i.test(card('B2').innerText), 3000);
      await click('[data-htab=overview]');
      await W(${PM.B2.ms + 1500});
      await click('[data-htab=build]');
      await until(()=>card('B2'), 15000);
      if (!ctl('B2','title')) await openCard('B2');
      await until(()=>in_('B2','[data-wact=refineconfirm]'), 10000);
      return { value: ctl('B2','test plan').value, marked: ctl('B2','test plan').hasAttribute('data-proposed'), working: /filling the blanks/i.test(card('B2').innerText) };`);
    assert.equal(out.value, PM.B2.fill['test plan'], 'back on the Work view, the proposal is in place');
    assert.ok(out.marked, 'marked as proposed');
    assert.equal(out.working, false, 'the card no longer says the PM is working');
    assert.equal(readFileSync(file, 'utf8'), before, 'nothing written before Confirm');
    assert.deepEqual(b.errors, [], 'no page errors');
  } finally {
    try { server?.proc.kill(); } catch {}
    try { await b?.close(); } catch {}
    rmSync(base, { recursive: true, force: true });
  }
});
