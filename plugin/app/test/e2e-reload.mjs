#!/usr/bin/env node
// H48 end to end: node plugin/app/test/e2e-reload.mjs
// The real server.mjs, real headless Chrome (designer/tests/golden/cdp.mjs), throwaway folders.
//   F  Work's one Refresh: a card added to the backlog and a ready check fixed on disk both show after one
//      press; Check again and Read git again are gone
//   U  the app's own code changes under it (a copy of plugin/app, so this repo is never touched):
//      U1 no banner at start; U2 the page changes: the banner says so, Reload shows the new page and the
//      banner goes; U3 a server file changes: the banner asks for a restart, and in a plain browser
//      (no Mac window to restart) Reload is off and says how
//   E  no page errors
// The Mac window's restart itself (main.cjs: app.relaunch) needs Electron; it is tried in the app.
// Exit: 0 pass, 1 a check failed, 2 skipped (no Chrome), 3 runner error.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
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

const base = mkdtempSync(path.join(tmpdir(), 'botracer-e2e-reload-'));
const gh = fakeGh(path.join(base, 'work'));
const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home') };
function startServer(serverFile) {
  const p = spawn(process.execPath, [serverFile, '--port', '0'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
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
let b, server, copySrv;
const run = (body) => b.evaluate(`(async()=>{${H}\n${body}\n})()`);
const before = status();
try {
  b = await launch(chrome);

  // ── F: one Refresh on Work ──
  server = await startServer(path.join(ROOT, 'plugin/app/server.mjs'));
  const nr = practiceRepo(path.join(base, 'work'), 'gym', { carry: false });
  await b.goto(server.url); await wait(300);
  const f0 = await run(`
    await click('[data-go=existing]');
    $('#folder').value=${JSON.stringify(nr.d)};
    await click('[data-act=check]');
    await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
    if ($('[data-act=toHome]')) await click('[data-act=toHome]');
    await click('[data-htab=build]');
    await until(()=>$('#wready') && $('[data-wblock=backlog]'), 20000);
    return { ready: $('#wready').innerText, b3: !!$('[data-wrow=B3]'), refresh: $$('[data-wact=refresh]').length,
      old: $$('[data-wact=recheck],[data-wact=reboard]').length + $$('button').filter((x)=>/Check again|Read git again/.test(x.innerText)).length };`);
  ok(/Not ready: 1 thing/i.test(f0.ready) && !f0.b3 && f0.refresh === 1 && f0.old === 0,
    `F1 Work has one Refresh and no Check again or Read git again (${f0.refresh} Refresh, ${f0.old} old); not ready, no B3 yet`);
  // On disk, while the page shows: the missing file is put back, and a card is committed to the backlog.
  writeFileSync(path.join(nr.d, 'local.env'), 'gaps=0\n');
  const bl = path.join(nr.d, 'backlog.md');
  writeFileSync(bl, readFileSync(bl, 'utf8').replace('# Build\n', '# Build\n\n## [ ] B3. Show the class name (I1)\n- **why**: I1\n- **done when**: a test\n- **who**: a session\n'));
  spawnSync('git', ['-C', nr.d, 'commit', '-qam', 'B3'], { encoding: 'utf8' });
  const f1 = await run(`
    await click('[data-wact=refresh]');
    await until(()=>$('#wready') && /Ready to build/.test($('#wready').innerText) && $('[data-wrow=B3]'), 20000);
    return { ready: $('#wready').innerText, b3: $('[data-wrow=B3]').innerText };`);
  ok(/Ready to build/.test(f1.ready) && /B3/.test(f1.b3), 'F2 one press of Refresh shows the fixed ready check (Ready to build) and the new card B3');
  server.proc.kill(); server = null;

  // ── U: the app's own code changes ──
  // A copy of the app under a root whose other folders point at this repo's, so nothing here changes.
  const root = path.join(base, 'root');
  mkdirSync(path.join(root, 'plugin'), { recursive: true });
  for (const n of readdirSync(ROOT)) if (!['plugin', '.git', 'node_modules'].includes(n)) symlinkSync(path.join(ROOT, n), path.join(root, n));
  for (const n of readdirSync(path.join(ROOT, 'plugin'))) if (n !== 'app') symlinkSync(path.join(ROOT, 'plugin', n), path.join(root, 'plugin', n));
  const app = path.join(root, 'plugin', 'app');
  cpSync(path.join(ROOT, 'plugin', 'app'), app, { recursive: true, filter: (s) => !/[\\/](node_modules|test)([\\/]|$)/.test(path.relative(ROOT, s)) });
  copySrv = await startServer(path.join(app, 'server.mjs'));
  await b.goto(copySrv.url); await wait(300);
  const u1 = await run(`await W(6000); return { bar: !!$('#codebar') };`);
  ok(!u1.bar, 'U1 nothing changed: no banner after a poll');

  const page = path.join(app, 'index.html');
  writeFileSync(page, readFileSync(page, 'utf8').replace('<title>', '<meta name="e2e-new" content="2"><title>'));
  const u2 = await run(`
    const bar = await until('#codebar', 9000);
    return { text: bar.innerText, on: !$('#codebar [data-act=appReload]').disabled, meta: !!$('meta[name=e2e-new]') };`);
  ok(/The app was updated/.test(u2.text) && /page changed/i.test(u2.text) && u2.on && !u2.meta, `U2a the page changed: the banner says so and Reload is on ("${u2.text.replace(/\s+/g, ' ')}")`);
  const reloaded = new Promise((r) => setTimeout(r, 1500));
  await b.evaluate(`document.querySelector('#codebar [data-act=appReload]').click(); true`).catch(() => {});
  await reloaded;
  const u2b = await run(`await W(6000); return { meta: !!$('meta[name=e2e-new]'), bar: !!$('#codebar') };`);
  ok(u2b.meta && !u2b.bar, 'U2b Reload shows the new page, and the banner is gone after the next poll');

  const work = path.join(app, 'work.mjs');
  writeFileSync(work, readFileSync(work, 'utf8') + '\n// changed by e2e-reload\n');
  const u3 = await run(`
    const bar = await until('#codebar', 9000);
    return { text: bar.innerText, off: $('#codebar [data-act=appReload]').disabled };`);
  ok(/The app was updated/.test(u3.text) && /server changed/i.test(u3.text) && /start it again/i.test(u3.text) && u3.off,
    `U3 a server file changed: in a plain browser Reload is off and the banner says to restart the server ("${u3.text.replace(/\s+/g, ' ')}")`);

  ok(b.errors.length === 0, `E no page errors${b.errors.length ? ': ' + b.errors.slice(0, 3).join(' | ') : ''}`);
  ok(status() === before, 'E this repo is unchanged by the run');
} catch (e) {
  console.log(`runner error: ${e.stack || e.message}`);
  process.exitCode = 3;
} finally {
  try { server?.proc.kill(); } catch {}
  try { copySrv?.proc.kill(); } catch {}
  if (b) await b.close();
  rmSync(base, { recursive: true, force: true });
}
if (process.exitCode !== 3) {
  console.log(fails.length ? `e2e-reload: ${fails.length} RED` : 'e2e-reload: all green');
  process.exitCode = fails.length ? 1 : 0;
}
