// H66 (E11), the real run: the app's server, real Chrome, a scratch repo (the practice gym). The open card's
// fields can be changed and each change is saved to backlog.md at once (design accepted by Kimmo 2026-12-12,
// Doop canvas 2Wn5inu0zd: "every field editable" and "Open card states: refused edit, locked while building,
// old card with gaps"). The agent is a script that sleeps (no Claude, no spend).
//   node --test plugin/app/test/card-edit-browser.test.mjs      (skipped when there is no Chrome)
//
// The page contract: each field of the shape is a control (input, textarea or select) inside the open card
// carrying data-wfield="<field key as written in backlog.md>"; a change is saved on the control's change event.
// On the Work view:
//   1  H1, an old-shape card, opens with a control for every field of the shape (title, description, design,
//      acceptance criteria, test plan, sprint, relates to, blocked by, blocks, who, owner) under the owner's
//      label; those the card lacks are empty. Nothing the app derives (state, branch, pull request) is a control.
//   2  a change to H1's test plan is in backlog.md (git diff) at once, and the card shows it after Refresh
//   3  B1, being built, opens read-only: no control can be changed, and the card says why (the build)
//   4  a change made after the file changed underneath is refused with a plain line on the card; what was
//      typed stays in the field; backlog.md keeps the other write
//   5  a card id that doesn't exist (blocked by Z99) is refused with a line naming it; the typed value stays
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

## [ ] B2. Show free seats on the class card (I1)
- **why**: I1
- **acceptance criteria**: the class card says how many seats are left
- **test plan**: a unit test of freeSeats
- **who**: a session

# Harden

## [ ] H1. Log slow requests
- **why**: nice to have
- **who**: a session
`;
const SHAPE = ['title', 'description', 'design', 'acceptance criteria', 'test plan', 'sprint', 'relates to', 'blocked by', 'blocks', 'who', 'owner'];
const LABELS = ['Title', 'Description', 'Design', 'Acceptance criteria', 'Test plan', 'Sprint', 'Relates to', 'Blocked by', 'Blocks', 'Who', 'Owner'];

test('H66: the open card\'s fields are editable and saved to git, in real Chrome', { skip: !chrome && 'no Chrome', timeout: 240000 }, async () => {
  const base = mkdtempSync(path.join(tmpdir(), 'botracer-card-edit-'));
  const gh = fakeGh(path.join(base, 'work'));
  const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1' };
  const gym = practiceRepo(path.join(base, 'work'), 'gym');
  const g = (...a) => spawnSync('git', ['-C', gym.d, ...a], { encoding: 'utf8' });
  const file = path.join(gym.d, 'backlog.md');
  writeFileSync(file, BACKLOG);
  g('add', 'backlog.md'); g('commit', '-qm', 'H66 fixture'); g('push', '-q', 'origin', 'main');
  const head = g('rev-parse', 'HEAD').stdout.trim();
  const diff = () => g('diff', head, '--', 'backlog.md').stdout;
  gym.mode('sleep');   // B1's build stays running for the whole test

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
      const ctl=(id,f)=>card(id)&&card(id).querySelector('[data-wfield="'+f+'"]');
      const openCard=async(id)=>{if(!ctl(id,'title')){card(id).click();await until(()=>ctl(id,'title'))}};
      const type=async(id,f,v)=>{const e=ctl(id,f);e.focus();e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));e.blur();await W(300)};`;
    const run = async (body) => {
      const r = await b.evaluate(`(async()=>{${H}\ntry{${body}\n}catch(e){return {__err:e.message}}})()`);
      if (r && r.__err) throw new Error(r.__err);
      return r;
    };
    const waitFor = async (fn, what, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail(`timed out: ${what}`); };

    await run(`
      await click('[data-go=existing]');
      $('#folder').value=${JSON.stringify(gym.d)};
      await click('[data-act=check]');
      await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
      if ($('[data-act=toHome]')) await click('[data-act=toHome]');
      await click('[data-htab=build]');
      window.confirm = () => true;
      await until(()=>$('#wready') && card('H1'), 30000);
      const r = await api('/api/work/start', { path: P.path, id: 'B1' });
      if (!r.ok) throw new Error('B1 did not start: ' + (r.error || ''));
      await loadBuild(true);
      await until(()=>card('B1') && /building/i.test(card('B1').innerText), 30000);`);

    // 1: every field a control, empty where the card lacks it; nothing derived is a control
    const one = await run(`
      await openCard('H1');
      const c=card('H1'), ctls=[...c.querySelectorAll('[data-wfield]')];
      return { keys: ctls.map((e)=>e.getAttribute('data-wfield')), tags: ctls.map((e)=>e.tagName),
        values: Object.fromEntries(ctls.map((e)=>[e.getAttribute('data-wfield'), e.value])),
        editable: ctls.every((e)=>!e.disabled && !e.readOnly), text: c.innerText, tag: !!c.querySelector('.wtag') };`);
    assert.deepEqual([...new Set(one.keys)].sort(), [...SHAPE].sort(), `1 H1's open card has one control per field of the shape (got ${one.keys.join(', ')})`);
    assert.ok(one.tags.every((t) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(t)), '1 each field is an input, a textarea or a select');
    assert.ok(one.editable, '1 every control on a backlog card can be changed');
    assert.equal(one.values.title, 'Log slow requests', '1 the title control holds the title');
    assert.equal(one.values.who, 'a session', '1 a field the card has holds its value');
    for (const f of ['description', 'design', 'acceptance criteria', 'test plan', 'sprint', 'relates to', 'blocked by', 'blocks', 'owner']) assert.equal(one.values[f], '', `1 ${f}, missing on the old card, is an empty field`);
    for (const l of LABELS) assert.ok(one.text.includes(l), `1 the open card labels "${l}" in the owner's words`);
    assert.ok(one.tag, '1 the state tag is still shown, not as a control');

    // 2: a change is in git at once, and the card shows it after Refresh
    await run(`await type('H1','test plan','a unit test with a fake clock');`);
    await waitFor(() => /^\+.*\*\*test plan\*\*.*a unit test with a fake clock/m.test(diff()), '2 git diff shows H1\'s new test plan');
    const two = await run(`
      const before=$('#wready');
      await click('[data-wact=refresh]');
      await until(()=>$('#wready') && $('#wready')!==before && card('H1'), 30000); await W(300);
      await openCard('H1');
      return ctl('H1','test plan').value;`);
    assert.equal(two, 'a unit test with a fake clock', '2 after Refresh the card shows what git now says');

    // 3: B1, being built, is read-only and says why
    const three = await run(`
      await (async()=>{ if(!card('B1').querySelector('[data-wfield]')){ card('B1').click(); await until(()=>card('B1').querySelector('[data-wfield]')); } })();
      const c=card('B1'), ctls=[...c.querySelectorAll('[data-wfield]')];
      return { n: ctls.length, locked: ctls.every((e)=>e.disabled || e.readOnly), text: c.innerText };`);
    assert.ok(three.n > 0, '3 B1 opens with its fields shown');
    assert.ok(three.locked, '3 no field of a card being built can be changed');
    assert.match(three.text, /(read-only|locked|can.t be (changed|edited)).*build|build.*(read-only|locked|can.t be (changed|edited))/is, '3 the card says it is read-only because it is being built');
    const before3 = readFileSync(file, 'utf8');
    await run(`const e=ctl('B1','test plan'); e.value='mine'; e.dispatchEvent(new Event('change',{bubbles:true})); await W(500);`);
    assert.equal(readFileSync(file, 'utf8'), before3, '3 nothing is written for a card being built');

    // 4: the file changed underneath → refused, typed value kept, the other write stands
    const elsewhere = readFileSync(file, 'utf8').replace(/(\*\*test plan\*\*: )a unit test with a fake clock/, '$1written elsewhere');
    assert.notEqual(elsewhere, readFileSync(file, 'utf8'), '4 (setup) H1\'s test plan is in the file to overwrite');
    writeFileSync(file, elsewhere);
    const four = await run(`await type('H1','test plan','my own words'); await W(500);
      return { value: ctl('H1','test plan').value, text: card('H1').innerText };`);
    assert.equal(four.value, 'my own words', '4 what was typed stays in the field');
    assert.match(four.text, /changed/i, '4 the card says the backlog changed underneath');
    assert.equal(readFileSync(file, 'utf8'), elsewhere, '4 backlog.md keeps the other write, nothing merged');

    // 5: a card id that doesn't exist
    const before5 = readFileSync(file, 'utf8');
    const five = await run(`await type('H1','blocked by','Z99'); await W(500);
      return { value: ctl('H1','blocked by').value, text: card('H1').innerText };`);
    assert.equal(five.value, 'Z99', '5 the typed id stays in the field');
    assert.match(five.text, /Z99/, '5 the refusal names the id that does not exist');
    assert.equal(readFileSync(file, 'utf8'), before5, '5 nothing is written');

    assert.deepEqual(b.errors, [], 'no page errors');
  } finally {
    try { await b?.evaluate(`fetch('/api/work/stop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({path:P.path,id:'B1'})}).then(r=>r.json())`); } catch {}
    try { server?.proc.kill(); } catch {}
    try { await b?.close(); } catch {}
    rmSync(base, { recursive: true, force: true });
  }
});
