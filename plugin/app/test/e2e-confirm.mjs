#!/usr/bin/env node
// Confirm end to end: node plugin/app/test/e2e-confirm.mjs (Kimmo, 2026-12-27: a card that waits only on a yes
// gets Confirm, which makes it ready). The real server.mjs, real headless Chrome, a throwaway practice repo.
//   C1 the card reads "not confirmed yet" in plain words, never "nice-to-have", and shows Confirm
//   C2 pressing Confirm commits the confirmed line, and the card turns Ready with Build
//   E  no page errors
// Exit: 0 pass, 1 a check failed, 2 skipped (no Chrome), 3 runner error.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch } from '../../../designer/tests/golden/cdp.mjs';
import { fakeGh, practiceRepo } from './practice.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const chrome = findChrome();
if (!chrome) { console.log('skipped: no Chrome'); process.exit(2); }
const fails = [];
const ok = (cond, msg) => { console.log(`${cond ? 'green' : 'RED  '} ${msg}`); if (!cond) fails.push(msg); };
const base = mkdtempSync(path.join(tmpdir(), 'botracer-e2e-confirm-'));
const gh = fakeGh(path.join(base, 'work'));
const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home') };
const startServer = () => new Promise((res, rej) => {
  const p = spawn(process.execPath, [path.join(ROOT, 'plugin/app/server.mjs'), '--port', '0'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let buf = ''; const t = setTimeout(() => rej(new Error('server gave no URL: ' + buf)), 5000);
  p.stdout.on('data', (d) => { buf += d; const m = buf.match(/http:\/\/127\.0\.0\.1:\d+\//); if (m) { clearTimeout(t); res({ proc: p, url: m[0] }); } });
  p.stderr.on('data', (d) => { buf += d; });
});
const H = `const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],W=ms=>new Promise(r=>setTimeout(r,ms));
  const until=async(s,ms=8000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(50)}throw new Error('timed out waiting for '+s)};
  const click=async s=>{const e=await until(s);e.click();await W(150)};`;
let b, server;
const run = (body) => b.evaluate(`(async()=>{${H}\n${body}\n})()`);
try {
  const g = practiceRepo(path.join(base, 'work'), 'gym', { carry: false });
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  writeFileSync(path.join(g.d, 'local.env'), 'gaps=0\n');
  const bl = path.join(g.d, 'backlog.md');
  writeFileSync(bl, `${readFileSync(bl, 'utf8').trimEnd()}\n\n# Harden\n\n## [ ] H7. Log slow requests\n- **done when**: a test\n- **who**: a session\n`);
  sh('config', 'user.name', 'Robin Keller'); sh('commit', '-qam', 'H7'); sh('push', '-q', 'origin', 'main');
  b = await launch(chrome);
  server = await startServer();
  await b.goto(server.url);
  const c1 = await run(`
    await click('[data-go=existing]');
    $('#folder').value=${JSON.stringify(g.d)};
    await click('[data-act=check]');
    await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
    if ($('[data-act=toHome]')) await click('[data-act=toHome]');
    await click('[data-htab=build]');
    const row = await until('[data-wrow=H7]', 20000); row.click(); await W(300);
    await until('[data-wact=wconfirm][data-wid=H7]');
    return { text: document.body.innerText };`);
  ok(/not confirmed yet/.test(c1.text) && !/nice-to-have/.test(c1.text), 'C1 the card says "not confirmed yet" in plain words and shows Confirm');
  const c2 = await run(`
    await click('[data-wact=wconfirm][data-wid=H7]');
    await until(()=>{ const r=$('[data-wrow=H7]'); return r && /Ready · builds from main/.test(r.innerText) && $('[data-wact=start][data-wid=H7]') && r; }, 20000);   // H104's wording
    return { build: !!$('[data-wact=start][data-wid=H7]'), confirm: !!$('[data-wact=wconfirm][data-wid=H7]') };`);
  const line = (readFileSync(bl, 'utf8').split('H7.')[1] || '').match(/\*\*confirmed\*\*: Robin Keller, \d{4}-\d\d-\d\d/);
  ok(!!line && /H7 confirmed/.test(sh('log', '-1', '--format=%s').stdout), 'C2a Confirm committed the confirmed line');
  ok(/H7 confirmed/.test(spawnSync('git', ['-C', g.remote, 'log', '-1', '--format=%s', 'main'], { encoding: 'utf8' }).stdout), 'C2c Confirm sent the line to main, where builds start (H104)');
  ok(c2.build && !c2.confirm, 'C2b the card is Ready: Build shows and Confirm is gone');
  ok(b.errors.length === 0, `E no page errors${b.errors.length ? ': ' + b.errors.slice(0, 3).join(' | ') : ''}`);
} catch (e) {
  console.log(`runner error: ${e.stack || e.message}`);
  process.exitCode = 3;
} finally {
  try { server?.proc.kill(); } catch {}
  if (b) await b.close();
  rmSync(base, { recursive: true, force: true });
}
if (process.exitCode !== 3) {
  console.log(fails.length ? `e2e-confirm: ${fails.length} RED` : 'e2e-confirm: all green');
  process.exitCode = fails.length ? 1 : 0;
}
