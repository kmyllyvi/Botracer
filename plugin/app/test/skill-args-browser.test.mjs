// H40 (E11), the page half: the app's server, real Chrome, a scratch repo, the scripted chat
// (BOTRACER_CHAT_FAKE: no Claude, no spend).
//   node --test plugin/app/test/skill-args-browser.test.mjs      (skipped when there is no Chrome)
// The scratch repo has /pm (argument-hint "<idea or goal>") and /ship (no hint).
//   2  pressing the /pm button fills the box with "/pm ", the hint is the placeholder, the box has focus with the
//      cursor after the name, and nothing fires; Send then runs "/pm plan the Slack idea"
//   3  pressing the /ship button fires at once, as before
//   4  typing "/p" offers /pm in the completion list with its hint beside the name
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch } from '../../../designer/tests/golden/cdp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const chrome = findChrome();
const HINT = '<idea or goal>';
// The scripted chat never calls the Agent SDK (nor zod, used only in its tool shapes); where plugin/app has no `npm install` (CI, a fresh worktree) the
// server gets a stand-in module for that import, so the chat still opens. The real SDK is used when it is there.
const STUBS = {
  '@anthropic-ai/claude-agent-sdk': 'data:text/javascript,' + encodeURIComponent('export const query=()=>{throw new Error("no Agent SDK in this test")};export const tool=()=>({});export const createSdkMcpServer=()=>({});'),
  zod: 'data:text/javascript,' + encodeURIComponent('const p=new Proxy(function(){},{get:()=>p,apply:()=>p});export const z=p;'),
};
const HOOK = 'data:text/javascript,' + encodeURIComponent(`import { registerHooks } from 'node:module'; registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { const S = ${JSON.stringify(STUBS)}; if (S[spec]) return { url: S[spec], shortCircuit: true }; throw e; } } });`);

test('H40: a skill button with a hint fills the box; one without fires, in real Chrome', { skip: !chrome && 'no Chrome', timeout: 120000 }, async () => {
  const base = mkdtempSync(path.join(tmpdir(), 'botracer-skill-args-'));
  const env = { ...process.env, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1' };
  const sc = path.join(base, 'scratch');
  for (const d of ['harness', 'loop', '.claude/skills/pm', '.claude/commands']) mkdirSync(path.join(sc, d), { recursive: true });
  writeFileSync(path.join(sc, 'harness/RUNBOOK.md'), '# runbook\n');
  writeFileSync(path.join(sc, 'loop/QUESTIONS.md'), '# Questions\n\n## Open\n\n## Answered\n');
  writeFileSync(path.join(sc, '.claude/skills/pm/SKILL.md'), `---\nname: pm\ndescription: Plans a sprint.\nargument-hint: "${HINT}"\n---\n`);
  writeFileSync(path.join(sc, '.claude/commands/ship.md'), '---\ndescription: Ship it\n---\n');
  spawnSync('git', ['-C', sc, 'init', '-q']); spawnSync('git', ['-C', sc, 'config', 'user.email', 't@example.com']); spawnSync('git', ['-C', sc, 'config', 'user.name', 'T']);

  let server, b;
  try {
    server = await new Promise((res, rej) => {
      const p = spawn(process.execPath, ['--import', HOOK, path.join(ROOT, 'plugin/app/server.mjs'), '--port', '0'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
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
      const click=async s=>{const e=await until(s);e.click();await W(150)};
      const done=async n=>{await until(()=>C.turns.length>=n&&C.turns[n-1].status!=='running'&&$('#chatlog'),8000);await W(150)};`;
    const run = async (body) => {
      const r = await b.evaluate(`(async()=>{${H}\ntry{${body}\n}catch(e){return {__err:e.message}}})()`);
      if (r && r.__err) throw new Error(r.__err);
      return r;
    };

    await run(`
      await click('[data-go=existing]');
      $('#folder').value=${JSON.stringify(sc)};
      await click('[data-act=check]');
      await until(()=>$('[data-act=toHome]')||$('[data-htab]'), 8000);
      if ($('[data-act=toHome]')) await click('[data-act=toHome]');
      await until('#overview', 20000); await until(()=>C.st);
      await click('[data-act=chatToggle]');
      await until(()=>C.skills.length===2);`);

    // 2: the hinted button fills the box and fires nothing
    const two = await run(`
      const n0=C.turns.length;
      await click('[data-act=skillList]');
      await click('[data-skill=pm]'); await W(500);
      const q=$('#chatq');
      return { n0, n1: C.turns.length, value: q.value, placeholder: q.placeholder, focused: document.activeElement===q,
        caret: q.selectionStart, caretEnd: q.selectionEnd };`);
    assert.equal(two.n1, two.n0, '2 pressing /pm fires nothing: no new turn');
    assert.equal(two.value, '/pm ', '2 the box holds "/pm "');
    assert.equal(two.placeholder, HINT, '2 the hint is the placeholder');
    assert.ok(two.focused, '2 the box has focus');
    assert.ok(two.caret === 4 && two.caretEnd === 4, `2 the cursor sits after "/pm " (${two.caret}-${two.caretEnd})`);

    const sent = await run(`
      const n0=C.turns.length, q=$('#chatq');
      q.value='/pm plan the Slack idea'; q.dispatchEvent(new Event('input',{bubbles:true}));
      await click('[data-act=send]'); await done(n0+1);
      const t=C.turns[n0];
      return { kind: t.kind, q: t.question, text: t.text, steps: (t.steps||[]).join(), log: $('#chatlog').innerText };`);
    assert.equal(sent.q, '/pm plan the Slack idea', '2 Send runs /pm with the typed text');
    assert.equal(sent.text, 'Ran /pm plan the Slack idea', '2 the turn starts with the text');
    assert.equal(sent.steps, 'used the pm skill', '2 it runs as the pm skill');
    assert.match(sent.log, /plan the Slack idea/, '2 the chat shows the turn with the text');

    // 3: the plain button fires at once
    const three = await run(`
      const n0=C.turns.length;
      if (!$('[data-skill=ship]')) await click('[data-act=skillList]');
      await click('[data-skill=ship]'); await done(n0+1);
      return { n: C.turns.length-n0, q: C.turns[n0].question, text: C.turns[n0].text, box: $('#chatq').value };`);
    assert.equal(three.n, 1, '3 pressing /ship starts one turn at once');
    assert.equal(three.q, '/ship', '3 it runs the bare /ship');
    assert.equal(three.text, 'Ran /ship');
    assert.equal(three.box, '', '3 the box is left empty');

    // 4: / completion shows the hint beside the name
    const four = await run(`
      const q=$('#chatq'); q.focus(); q.value='/p'; q.dispatchEvent(new Event('input',{bubbles:true})); await W(150);
      const row=$('[data-slashpick=pm]');
      q.value='/s'; q.dispatchEvent(new Event('input',{bubbles:true})); await W(150);
      const plain=$('[data-slashpick=ship]');
      q.value=''; q.dispatchEvent(new Event('input',{bubbles:true}));
      return { row: row ? row.innerText : null, plain: plain ? plain.innerText : null };`);
    assert.ok(four.row, '4 typing /p offers /pm');
    assert.ok(four.row.includes('/pm') && four.row.includes(HINT), `4 the /pm row shows its hint beside the name (${JSON.stringify(four.row)})`);
    assert.ok(four.plain && !four.plain.includes('<'), '4 a skill with no hint shows none');

    assert.deepEqual(b.errors, [], 'no page errors');
  } finally {
    try { server?.proc.kill(); } catch {}
    try { await b?.close(); } catch {}
    rmSync(base, { recursive: true, force: true });
  }
});
