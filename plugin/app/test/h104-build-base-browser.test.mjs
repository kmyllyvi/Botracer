// H104, the real run: the app's server, real Chrome, a practice repo whose folder is on a fix/ branch with an
// uncommitted change. No Claude, no spend (the agent is a script that sleeps).
//   node --test plugin/app/test/h104-build-base-browser.test.mjs      (skipped when there is no Chrome)
//
//   1  B1's card says "builds from develop" by its Build button, folded and open
//   2  once a sprint is open on the remote, a Refresh makes it "builds from sprint/12"
//   3  the remote can't be reached: pressing Build leaves one plain line on B1's card, not a bare Ready
//   4  the remote is back: pressing Build starts it, and the folder's branch and change are as before
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch } from '../../../designer/tests/golden/cdp.mjs';
import { fakeGh, practiceRepo } from './practice.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const chrome = findChrome();

test('H104: the card names the base, says why Build is refused, and builds from a side branch, in real Chrome', { skip: !chrome && 'no Chrome', timeout: 240000 }, async () => {
  const base = mkdtempSync(path.join(tmpdir(), 'botracer-h104-page-'));
  const gh = fakeGh(path.join(base, 'work'));
  const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1' };
  const gym = practiceRepo(path.join(base, 'work'), 'gym');
  const g = (...a) => { const r = spawnSync('git', ['-C', gym.d, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
  g('branch', '-m', 'main', 'develop');
  for (const f of ['harness/autonomy.json', 'harness/ready.json']) {
    const at = path.join(gym.d, f);
    writeFileSync(at, `${JSON.stringify({ ...JSON.parse(readFileSync(at, 'utf8')), base: 'develop' }, null, 2)}\n`);
  }
  g('commit', '-qam', 'base is develop'); g('push', '-q', '-u', 'origin', 'develop');
  g('checkout', '-qb', 'fix/side');
  writeFileSync(path.join(gym.d, 'intent.md'), `${readFileSync(path.join(gym.d, 'intent.md'), 'utf8')}\nnot finished\n`);
  const folder = () => ({ branch: g('symbolic-ref', '--short', 'HEAD'), head: g('rev-parse', 'HEAD'), diff: g('diff', 'HEAD'), status: g('status', '--porcelain') });
  const before = folder();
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
      const card=()=>$('[data-wrow="B1"]');
      const build=()=>$('[data-wact=start][data-wid="B1"]');
      const text=()=>card().innerText.replace(/\\s+/g,' ');
      const isOpen=()=>card().getAttribute('aria-expanded')==='true';
      const fold=async(on)=>{ if(isOpen()!==on){ $('.wopen[data-wsel="B1"]').click(); await until(()=>isOpen()===on); } };`;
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
      await until(()=>$('#wready') && card() && build(), 30000);`);

    // 1: the base by the Build button, folded and open
    const one = await run(`
      await fold(false); const folded={ build: !!build(), text: text() };
      await fold(true); const open={ build: !!build(), text: text() };
      await fold(false); return { folded, open };`);
    for (const k of ['folded', 'open']) {
      assert.ok(one[k].build, `1 the ${k} card has its Build button`);
      assert.match(one[k].text, /builds from develop\b/i, `1 the ${k} card names the base`);
    }

    // 2: a sprint opened on the remote is the base after a Refresh (pushed from another clone)
    const team = path.join(base, 'team');
    const t = (...a) => { const r = spawnSync('git', a, { encoding: 'utf8' }); assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`); };
    t('clone', '-q', '-b', 'develop', gym.remote, team);
    mkdirSync(path.join(team, 'loop/sprints/12'), { recursive: true });
    writeFileSync(path.join(team, 'loop/sprints/12/plan.md'), '# Sprint 12\n\nconfirmedBy: Robin Keller (2026-12-20)\n\n## Sprint goal\n\nMembers see free seats\n');
    t('-C', team, 'add', 'loop/sprints/12/plan.md');
    t('-C', team, '-c', 'user.email=t@example.com', '-c', 'user.name=t', 'commit', '-qm', 'plan 12');
    t('-C', team, 'push', '-q', 'origin', 'develop', 'develop:refs/heads/sprint/12');
    const two = await run(`
      await click('[data-wact=refresh]');
      const s=Date.now(); while(Date.now()-s<30000 && !(card() && /builds from sprint\\/12/i.test(text()))) await W(100);
      return text();`);
    assert.match(two, /builds from sprint\/12\b/i, '2 the open sprint is the base');

    // 3: the base can't be fetched: the reason is on the card, and stays when the board is read again
    g('remote', 'set-url', 'origin', path.join(base, 'work/github.com/acme/nowhere.git'));
    const three = await run(`
      const was=text();
      await until(()=>build() && !build().disabled, 15000);
      build().click();
      const s=Date.now(); while(Date.now()-s<30000 && !(card() && !WK.busy && /fetch|reach/i.test(text()))) await W(100);
      const said=text(); await loadBuild(true); await W(300);
      return { was, said, after: text() };`);
    assert.doesNotMatch(three.was, /fetch|reach/i, '3 the premise: the card said nothing of it before');
    assert.match(three.said, /fetch|reach/i, "3 the card says the base couldn't be fetched");
    assert.doesNotMatch(three.said, /fatal:/, "3 in plain words, not git's");
    assert.match(three.after, /fetch|reach/i, '3 the line stays after the board is read again');

    // 4: with the remote back, Build starts from the side branch and leaves the folder alone
    g('remote', 'set-url', 'origin', gym.remote);
    const four = await run(`
      await click('[data-wact=refresh]');
      await until(()=>build() && !build().disabled && !WK.busy, 30000);
      build().click();
      const s=Date.now(); while(Date.now()-s<60000 && !(card() && /building/i.test(text()))) await W(100);
      return text();`);
    assert.match(four, /building/i, '4 the build runs');
    assert.deepEqual(folder(), before, "4 the folder's branch and change are as before");

    assert.deepEqual(b.errors, [], 'no page errors');
  } finally {
    try { await b?.evaluate(`fetch('/api/work/stop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({path:P.path,id:'B1'})}).then(r=>r.json())`); } catch {}
    try { server?.proc.kill(); } catch {}
    try { await b?.close(); } catch {}
    rmSync(base, { recursive: true, force: true });
  }
});
