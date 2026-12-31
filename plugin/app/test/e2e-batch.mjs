#!/usr/bin/env node
// H35 end to end: node plugin/app/test/e2e-batch.mjs
// The real server.mjs, real headless Chrome, the real harness scripts and the fake agent on a practice repo
// with 5 ready cards (B3..B7 = A..E) and itemsPerRun 3:
//   T1 Work offers "Build next 3" naming B3, B4, B5 in that order
//   T2 one press builds them one after another: B4 is made to fail and is parked with its reason, the batch
//      still reaches 3 attempts; B6 and B7 are untouched (5 - 3 = 2 left); each card started after the one
//      before had ended
//   T2b while B3 builds, its card on the board says building, though the batch named B3 before its build
//      registered (the ready check runs first: a slow one left the card on "Ready to build", 2026-12-16)
//   T3 itemsPerRun 2 in the repo's autonomy.json: the button says Build next 2 (the number is read, not built in)
//   E  no page errors; this repo unchanged
// Exit: 0 pass, 1 a check failed, 2 skipped (no Chrome), 3 runner error.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

const base = mkdtempSync(path.join(tmpdir(), 'botracer-e2e-batch-'));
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
let b, server;
const run = (body) => b.evaluate(`(async()=>{${H}\n${body}\n})()`);
const before = status();
const card = (id) => `## [ ] ${id}. Card ${id} (I1)\n- **why**: I1\n- **done when**: freeSeats(12, 5) is 7, in a test\n- **who**: a session\n\n`;
try {
  const g = practiceRepo(path.join(base, 'work'), 'gym');
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  const bl = path.join(g.d, 'backlog.md');
  writeFileSync(bl, readFileSync(bl, 'utf8').replace('## [ ] B1.', '## [x] B1.').replace('## [ ] B2.', '## [x] B2.').replace('# Build\n', `# Build\n\n${['B3', 'B4', 'B5', 'B6', 'B7'].map(card).join('')}`));
  const au = path.join(g.d, 'harness/autonomy.json');
  const caps = (n) => { const a = JSON.parse(readFileSync(au, 'utf8')); a.caps.itemsPerRun = n; a.caps.failuresInARow = 2; writeFileSync(au, `${JSON.stringify(a, null, 2)}\n`); };
  caps(3); sh('commit', '-qam', 'five cards'); sh('push', '-q', 'origin', 'main');
  const agent = path.join(g.scratch, 'agent.sh');   // B4's test is green before any code: the loop parks it
  writeFileSync(agent, readFileSync(agent, 'utf8').replace('mode="$(cat', `[ "$LOOP_ITEM" = B4 ] && echo not-red > "${g.scratch}/mode.B4"\n[ "$LOOP_ITEM" = B3 ] && sleep 3\nmode="$(cat "${g.scratch}/mode.$LOOP_ITEM" 2>/dev/null || cat`));
  // The ready check takes 2.5 s once the batch is pressed, as a real repo's does (minutes): the batch names B3
  // while Build still checks, so the page's reread at the press finds no build of B3 yet.
  const slowReady = path.join(g.scratch, 'slow-ready');
  const rm = path.join(g.d, 'harness/bin/ready.mjs');
  const [shebang, ...rest] = readFileSync(rm, 'utf8').split('\n');
  writeFileSync(rm, [shebang, `import { existsSync as __e } from 'node:fs';`, `if (__e(${JSON.stringify(slowReady)})) await new Promise((r) => setTimeout(r, 2500));`, ...rest].join('\n'));
  sh('commit', '-qam', 'ready waits when told'); sh('push', '-q', 'origin', 'main');

  server = await startServer(path.join(ROOT, 'plugin/app/server.mjs'));
  b = await launch(chrome);
  await b.goto(server.url); await wait(300);
  const t1 = await run(`
    await click('[data-go=existing]');
    $('#folder').value=${JSON.stringify(g.d)};
    await click('[data-act=check]');
    await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
    if ($('[data-act=toHome]')) await click('[data-act=toHome]');
    await click('[data-htab=build]');
    await until(()=>$('#wbatch [data-wact=batch]:not([disabled])'), 30000);
    return { text: $('#wbatch').innerText };`);
  ok(/Build next 3/.test(t1.text) && /B3, B4, B5, in this order/.test(t1.text), `T1 Work offers Build next 3: B3, B4, B5 in order ("${t1.text.replace(/\s+/g, ' ').slice(0, 120)}")`);

  writeFileSync(slowReady, '');
  const t2 = await run(`
    await click('#wbatch [data-wact=batch]');
    await until(()=>/Building \\d of 3/.test($('#wbatch')?.innerText || ''), 15000);
    const seen = $('#wbatch').innerText;
    let b3 = '';
    const t = Date.now();
    while (Date.now()-t < 60000 && !$('#wbatchlast')) { const c=$('[data-wrow=B3] .wtag'); b3 = c ? c.innerText : '(no card)'; if (/building/i.test(b3)) break; await W(100); }
    const b3seen = b3;
    await until(()=>$('#wbatchlast'), 150000);
    return { seen, b3seen, last: $('#wbatchlast').innerText };`);
  ok(/building/i.test(t2.b3seen), `T2b B3's card said building while it built ("${t2.b3seen}")`);
  const wdir = path.join(base, 'app-home', 'work'); const res = JSON.parse(readFileSync(path.join(wdir, readdirSync(wdir)[0], 'batch.json'), 'utf8'));
  const inOrder = res.results.every((r, i) => i === 0 || r.started >= res.results[i - 1].ended);
  ok(/Building \d of 3/.test(t2.seen) && /B3 green · B4 parked · B5 green/.test(t2.last) && inOrder && res.results[1].reason
    && g.onRemote('work/B3') && g.onRemote('work/B5') && !g.onRemote('work/B6') && !g.onRemote('work/B7'),
    `T2 one press built B3, B4, B5 one after another (${inOrder ? 'in sequence' : 'OVERLAPPED'}); B4 parked with its reason ("${String(res.results[1]?.reason).slice(0, 60)}"), the batch went on; B6, B7 untouched ("${t2.last.replace(/\s+/g, ' ')}")`);

  caps(2); sh('commit', '-qam', 'itemsPerRun 2'); sh('push', '-q', 'origin', 'main');
  const t3 = await run(`
    await click('[data-wact=refresh]');
    await until(()=>/Build next 2/.test($('#wbatch')?.innerText || ''), 30000);
    return { text: $('#wbatch').innerText };`);
  ok(/Build next 2/.test(t3.text) && /B6, B7, in this order/.test(t3.text), `T3 itemsPerRun 2: the button says Build next 2 (B6, B7)`);

  ok(b.errors.length === 0, `E no page errors${b.errors.length ? ': ' + b.errors.slice(0, 3).join(' | ') : ''}`);
  ok(status() === before, 'E this repo is unchanged by the run');
} catch (e) {
  console.log(`runner error: ${e.stack || e.message}`);
  process.exitCode = 3;
} finally {
  try { server?.proc.kill(); } catch {}
  if (b) await b.close();
  rmSync(base, { recursive: true, force: true });
}
if (process.exitCode !== 3) {
  console.log(fails.length ? `e2e-batch: ${fails.length} RED` : 'e2e-batch: all green');
  process.exitCode = fails.length ? 1 : 0;
}
