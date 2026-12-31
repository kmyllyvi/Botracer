// Overview (Kimmo, 2026-12-25: the layout has holes, "Ask/explain buttons are disabled for no obvious
// reason"), the real run: the app's server, real Chrome, a scratch repo, a scripted chat (no Claude, no spend).
//   node --test plugin/app/test/overview-ask-busy-browser.test.mjs      (skipped when there is no Chrome)
//   1  while a chat turn works, every Ask and Explain on the Overview can still be pressed
//   2  a press then is answered beside the running turn, which goes on
//   3  the reply to that explanation carries what was explained (the main chat never saw it)
//   4  while a side question is being answered the buttons are off, and the page says why
//   5  a tall "Needs you" leaves no hole: in each column a box starts one gap below the one above it
//   6  no sideways scroll at 900, 1100, 1440 and 1920; one column when narrow, Needs you right after Backlog
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch } from '../../../designer/tests/golden/cdp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const chrome = findChrome();
// The scripted chat never calls the Agent SDK (nor zod, used only in its tool shapes); where plugin/app has no `npm install` (CI, a fresh worktree) the
// server gets a stand-in module for that import, so the chat still opens. The real SDK is used when it is there.
const STUBS = {
  '@anthropic-ai/claude-agent-sdk': 'data:text/javascript,' + encodeURIComponent('export const query=()=>{throw new Error("no Agent SDK in this test")};export const tool=()=>({});export const createSdkMcpServer=()=>({});'),
  zod: 'data:text/javascript,' + encodeURIComponent('const p=new Proxy(function(){},{get:()=>p,apply:()=>p});export const z=p;'),
};
const HOOK = 'data:text/javascript,' + encodeURIComponent(`import { registerHooks } from 'node:module'; registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { const S = ${JSON.stringify(STUBS)}; if (S[spec]) return { url: S[spec], shortCircuit: true }; throw e; } } });`);
const questions = Array.from({ length: 10 }, (_, i) => `- **Q${i + 1} (2026-12-01, PM): keep the old \`export\` number ${i + 1}, or drop it?** Say keep or discard.`).join('\n');
const kpis = ['a', 'b', 'c', 'd'].map((id) => ({ id, question: `Is ${id} fine?`, group: 'g', now: '1', target: '2', status: 'off track', series: [] }));

test('Overview: Ask works while a turn runs, and the boxes leave no holes', { skip: !chrome && 'no Chrome', timeout: 120000 }, async () => {
  const base = mkdtempSync(path.join(tmpdir(), 'botracer-overview-'));
  const repo = path.join(base, 'repo');
  for (const d of ['harness/dashboard', 'loop']) mkdirSync(path.join(repo, d), { recursive: true });
  writeFileSync(path.join(repo, 'harness/RUNBOOK.md'), '# runbook\n');
  writeFileSync(path.join(repo, 'loop/QUESTIONS.md'), `# Questions\n\n## Open\n\n${questions}\n\n## Answered\n`);
  writeFileSync(path.join(repo, 'backlog.md'), '# Backlog\n\n## [x] B1. One\n- **why**: x\n\n## [ ] B2. Two (Q1)\n- **why**: Q1\n\n## [ ] B3. (BUG) Seats go missing\n- **why**: x\n');
  writeFileSync(path.join(repo, 'harness/dashboard/measures.json'), JSON.stringify({ measuredAt: '2026-12-20T10:00:00Z', commit: 'abc', kpis }));
  spawnSync('git', ['-C', repo, 'init', '-q']);
  const env = { ...process.env, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1' };
  const proc = spawn(process.execPath, ['--import', HOOK, path.join(HERE, '..', 'server.mjs'), '--port', '0'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let b;
  try {
    const url = await new Promise((res, rej) => {
      let buf = ''; const t = setTimeout(() => rej(new Error('no URL: ' + buf)), 10000);
      const on = (d) => { buf += d; const m = buf.match(/http:\/\/127\.0\.0\.1:\d+\//); if (m) { clearTimeout(t); res(m[0]); } };
      proc.stdout.on('data', on); proc.stderr.on('data', on);
    });
    b = await launch(chrome);
    await b.goto(url);
    const run = (body) => b.evaluate(`(async()=>{const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],W=ms=>new Promise(r=>setTimeout(r,ms));
      const until=async(f,ms=10000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof f==='function'?f():$(f);if(e)return e;await W(40)}throw new Error('timed out: '+f)};
      const click=async s=>{(await until(s)).click();await W(150)};
      const BTN='#overview [data-needask],#overview [data-explain],#overview [data-waitask],#overview [data-act=ovExplain]';
      ${body}\n})()`);
    await run(`await W(300); await click('[data-go=existing]'); $('#folder').value=${JSON.stringify(repo)};
      await click('[data-act=check]'); await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
      if($('[data-act=toHome]')) await click('[data-act=toHome]'); await until('#ovNeeds'); await until(()=>C.st);`);

    // H106: the Quality box, the list behind a figure, and no made-up zero
    const q = await run(`const b=$('#ovQuality'), t=b.innerText; $('[data-qlist=bugs] summary').click(); await W(50); return { t, list: $('[data-qlist=bugs]').innerText };`);
    assert.match(q.t, /Open bugs \(1\)/); assert.match(q.list, /B3 Seats go missing/);

    // H109: the figures on top; this repo has no commit, so no trend is claimed. A press opens the list behind it.
    const top = await run(`const T=id=>$('[data-top='+id+']').innerText; $('[data-qlist=bugs]').removeAttribute('open'); const r={ first:$('#overview').firstElementChild.id, bugs:T('bugs'), open:T('open'), done:T('done'), checks:T('first') };
      $('[data-top=bugs]').click(); await W(50); return { ...r, opened:$('[data-qlist=bugs]').open };`);
    assert.equal(top.first, 'ovTop'); assert.ok(top.opened);
    assert.match(top.bugs, /OPEN BUGS\s+1\s+no record from 7 days ago/i); assert.match(top.open, /OPEN BACKLOG ITEMS\s+2\s+no record/i);
    assert.match(top.done, /nothing to compare with yet/); assert.match(top.checks, /not measured yet/);

    // 1, 2: a turn that runs until Stop, then Ask
    const r1 = await run(`askClaude('ask','slow work'); await until(()=>C.turns[0]?.status==='running'); await W(200);
      return { n: $$(BTN).length, off: $$(BTN).filter(x=>x.disabled).length };`);
    assert.equal(r1.n, 16, 'What happened, the waiting tile, 10 questions, 4 measures');
    assert.equal(r1.off, 0, `${r1.off} of ${r1.n} Ask/Explain buttons are disabled while a turn runs`);
    const r2 = await run(`await click('[data-needask="0"]'); await until(()=>C.turns[1]&&C.turns[1].status!=='running'); await W(200);
      return { main: C.turns[0].status, q: C.turns[1].question, text: C.turns[1].text, choices: $$('[data-choice]').length };`);
    assert.equal(r2.main, 'running');
    assert.match(r2.q, /^Explain: Q1 /); assert.match(r2.text, /Fake explanation/); assert.equal(r2.choices, 3);

    // 3: the press after it, with the main turn finished: an ordinary turn, told what was explained
    const r3 = await run(`await click('[data-stop="0"]'); await until(()=>C.turns[0].status!=='running'); await W(300);
      await click('[data-choice="1:0"]'); await until(()=>C.turns[2]&&C.turns[2].status!=='running'); return C.turns[2].text;`);
    assert.match(r3, /You said: Keep/); assert.match(r3, /about: Explain: Q1 /);

    // 4: one side question at a time, said on the page
    const r4 = await run(`askClaude('ask','slow work'); await until(()=>C.turns[3]?.status==='running'); await W(200);
      C.turns.push({ kind:'need', side:true, status:'running', question:'Explain: Q9', steps:[], suggestions:[] }); render();
      const r={ off:$$(BTN).every(x=>x.disabled), why:$('#ovNeeds').innerText, why2:$('#ovMeasures').innerText }; C.turns.pop(); render();
      await click('[data-stop="3"]'); await until(()=>C.turns[3].status!=='running'); return r;`);
    assert.ok(r4.off); assert.match(r4.why, /answering .*Q9/); assert.match(r4.why2, /answering .*Q9/);

    // 5, 6: the layout, with the chat closed
    await run(`C.open=false; render();`);
    for (const w of [900, 1100, 1440, 1920]) {
      await b.viewport(w, 1000);
      const l = await run(`await W(150); const o=$('#overview'), m=o.closest('.main');
        return { wide: m.scrollWidth-m.clientWidth, all: $$('#overview .ovbox').map(e=>{const r=e.getBoundingClientRect();return{id:e.id,l:Math.round(r.left),t:Math.round(r.top),b:Math.round(r.bottom)}}) };`);
      if (process.env.SHOTS_DIR) { mkdirSync(process.env.SHOTS_DIR, { recursive: true }); await b.screenshot(path.join(process.env.SHOTS_DIR, `overview-${w}.png`)); }
      const cols = Map.groupBy(l.all, (x) => x.l);
      for (const c of cols.values()) { c.sort((p, q) => p.t - q.t); for (let i = 1; i < c.length; i++) if (!['ovTop', 'ovHappened'].includes(c[i - 1].id)) assert.ok(c[i].t - c[i - 1].b <= 24, `at ${w}: ${c[i].t - c[i - 1].b}px empty between ${c[i - 1].id} and ${c[i].id}`); }
      assert.ok(l.wide <= 0, `at ${w}: scrolls sideways by ${l.wide}px`);
      if (cols.size === 1) assert.equal(l.all.sort((p, q) => p.t - q.t).map((x) => x.id).slice(0, 4).join(), 'ovTop,ovHappened,ovBacklog,ovNeeds');
      if (w === 900) assert.equal(cols.size, 1, 'one column when narrow');
      if (w === 1920) assert.equal(cols.size, 2, 'two columns when there is room');
    }
    assert.ok(!(await run(`return $('#ovNeeds').innerText`)).includes('`'), 'no raw backticks in the rows');
    assert.equal(b.errors.length, 0, b.errors.join(' | '));
  } finally {
    try { await b?.close(); } catch { /* already gone */ }
    proc.kill(); rmSync(base, { recursive: true, force: true });
  }
});
