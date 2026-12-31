// H67 (E11), the real run: the app's server, real Chrome, a scratch repo (the practice gym). Refine on an
// incomplete open card: the PM fills the blanks in the background and the person confirms once, or answers the
// open point as buttons first (design accepted by Kimmo 2026-12-12, Doop canvas 2Wn5inu0zd, "Work · Refine:
// button, PM working, one Confirm, or chat options"). The PM is the scripted fake named by BOTRACER_REFINE_FAKE
// (see refine.test.mjs for its shape): no Claude, no spend.
//   node --test plugin/app/test/refine-browser.test.mjs      (skipped when there is no Chrome)
//
// The page contract, inside the open card (data-wrow="<id>"), with H66's controls (data-wfield="<field>"):
//   [data-wact=refine][data-wid=<id>]           the Refine button, on an incomplete card only
//   [data-wfield][data-proposed]                a control holding a value the PM proposes, marked as proposed
//   [data-wact=refineconfirm][data-wid=<id>]    the one Confirm
//   [data-wact=refinediscard][data-wid=<id>]    Discard
//   [data-wchoice]                              an open point's plain choices, as buttons (2-4)
// On the Work view:
//   1  B2 (missing only its test plan) and H1 (an old card) show Refine when open; B3 (every field filled, the
//      loop takes it) does not
//   2  Refine on B2: the card says the PM is working; then the test plan control holds the proposal, marked as
//      proposed, with one Confirm and a Discard; backlog.md is unchanged
//   3  changing the proposed value writes nothing; Confirm writes the person's value, and the card shows it
//   4  Refine on H1 asks "Who reads the slow log?" as buttons, with no Confirm yet; a press ends in one Confirm
//   5  Discard leaves backlog.md byte for byte and the proposal is gone from the card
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
- **relates to**: B3
- **blocked by**: B0
- **blocks**: H1
- **who**: a session
- **owner**: the team

## [ ] B3. Show free seats in a class (I1)
- **why**: I1
- **done when**: freeSeats(12, 5) is 7, in a test
- **description**: a function gives the free seats of a class
- **design**: none needed
- **acceptance criteria**: freeSeats(12, 5) is 7
- **test plan**: a unit test of freeSeats
- **sprint**: 1
- **relates to**: B2
- **blocked by**: B0
- **blocks**: B2
- **who**: a session
- **owner**: the team

# Harden

## [ ] H1. Log slow requests
- **why**: nice to have
- **who**: a session
`;
const PM = {
  B2: { ms: 1500, fill: { 'test plan': 'a unit test of freeSeats and a screen check of the class card' } },
  H1: { ms: 300, fill: { description: 'a request slower than 2 s is written to the slow log' },
    ask: [{ field: 'owner', question: 'Who reads the slow log?', choices: ['The team', 'Ops on call', 'Nobody yet'] }] },
};

test('H67: Refine fills an incomplete card and ends in one Confirm, in real Chrome', { skip: !chrome && 'no Chrome', timeout: 240000 }, async () => {
  const base = mkdtempSync(path.join(tmpdir(), 'botracer-refine-'));
  const fake = path.join(base, 'pm-fake.json');
  writeFileSync(fake, JSON.stringify(PM));
  const gh = fakeGh(path.join(base, 'work'));
  const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1', BOTRACER_REFINE_FAKE: fake };
  const gym = practiceRepo(path.join(base, 'work'), 'gym');
  const g = (...a) => spawnSync('git', ['-C', gym.d, ...a], { encoding: 'utf8' });
  const file = path.join(gym.d, 'backlog.md');
  writeFileSync(file, BACKLOG);
  g('add', 'backlog.md'); g('commit', '-qm', 'H67 fixture'); g('push', '-q', 'origin', 'main');
  const head = g('rev-parse', 'HEAD').stdout.trim();
  const diff = () => g('diff', head, '--', 'backlog.md').stdout;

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
      const until=async(s,ms=8000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(40)}throw new Error('timed out waiting for '+(typeof s==='function'?s.toString():s))};
      const click=async s=>{const e=await until(s);e.click();await W(200)};
      const card=(id)=>$('[data-wrow="'+id+'"]');
      const in_=(id,s)=>card(id)&&card(id).querySelector(s);
      const all=(id,s)=>card(id)?[...card(id).querySelectorAll(s)]:[];
      const ctl=(id,f)=>in_(id,'[data-wfield="'+f+'"]');
      const openCard=async(id)=>{if(!ctl(id,'title')){card(id).click();await until(()=>ctl(id,'title'))}};
      const type=async(id,f,v)=>{const e=ctl(id,f);e.focus();e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));e.blur();await W(300)};`;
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
      await until(()=>$('#wready') && card('H1') && card('B2') && card('B3'), 30000);`);

    // 1: Refine on the incomplete cards only
    const one = await run(`
      const out={};
      for (const id of ['B2','H1','B3']) { await openCard(id); out[id]=!!in_(id,'[data-wact=refine][data-wid="'+id+'"]'); }
      return out;`);
    assert.equal(one.B2, true, '1 B2, missing its test plan, shows Refine when open');
    assert.equal(one.H1, true, '1 H1, an old card, shows Refine when open');
    assert.equal(one.B3, false, '1 B3, complete and ready, shows no Refine');

    // 2: Refine on B2 → working → the proposal in place, one Confirm, file unchanged
    const before = readFileSync(file, 'utf8');
    const two = await run(`
      await openCard('B2');
      in_('B2','[data-wact=refine]').click();
      await until(()=>/PM|working|filling/i.test(card('B2').innerText), 3000);
      const working=card('B2').innerText;
      await until(()=>in_('B2','[data-wact=refineconfirm]'), 15000);
      return { working, value: ctl('B2','test plan').value, marked: ctl('B2','test plan').hasAttribute('data-proposed'),
        others: all('B2','[data-wfield][data-proposed]').map((e)=>e.getAttribute('data-wfield')),
        confirms: all('B2','[data-wact=refineconfirm]').length, discard: !!in_('B2','[data-wact=refinediscard]'),
        choices: all('B2','[data-wchoice]').length, text: card('B2').innerText };`);
    assert.match(two.working, /PM|working|filling/i, '2 the card says the PM is working on it');
    assert.equal(two.value, PM.B2.fill['test plan'], '2 the test plan field holds the proposal, in place');
    assert.ok(two.marked, '2 the proposed value is marked as proposed');
    assert.deepEqual(two.others, ['test plan'], '2 only the field the PM filled is marked');
    assert.equal(two.confirms, 1, '2 one Confirm');
    assert.ok(two.discard, '2 and a Discard');
    assert.equal(two.choices, 0, '2 nothing to ask');
    assert.match(two.text, /propos/i, '2 the card says these are proposed');
    assert.equal(readFileSync(file, 'utf8'), before, '2 backlog.md is unchanged until Confirm');

    // 3: the person's own change to the proposal writes nothing; Confirm writes it
    await run(`await type('B2','test plan','a unit test and a look at the card'); await W(500);`);
    assert.equal(readFileSync(file, 'utf8'), before, '3 changing a proposed value writes nothing before Confirm');
    const three = await run(`
      in_('B2','[data-wact=refineconfirm]').click();
      await until(()=>!in_('B2','[data-wact=refineconfirm]'), 10000); await W(300);
      if (!ctl('B2','test plan')) await openCard('B2');
      return { value: ctl('B2','test plan').value, marked: all('B2','[data-proposed]').length };`);
    assert.match(diff(), /^\+.*\*\*test plan\*\*.*a unit test and a look at the card/m, '3 Confirm writes the person\'s value to backlog.md');
    assert.equal(three.value, 'a unit test and a look at the card', '3 the card shows what was written');
    assert.equal(three.marked, 0, '3 nothing is marked proposed after Confirm');

    // 4: H1 asks its product choice as buttons first, then one Confirm
    const before4 = readFileSync(file, 'utf8');
    const four = await run(`
      await openCard('H1');
      in_('H1','[data-wact=refine]').click();
      await until(()=>all('H1','[data-wchoice]').length, 15000);
      const ask={ text: card('H1').innerText, choices: all('H1','[data-wchoice]').map((e)=>e.innerText.trim()), tags: all('H1','[data-wchoice]').map((e)=>e.tagName), confirm: !!in_('H1','[data-wact=refineconfirm]') };
      all('H1','[data-wchoice]').find((e)=>e.innerText.trim()==='Ops on call').click();
      await until(()=>in_('H1','[data-wact=refineconfirm]'), 15000);
      return { ask, owner: ctl('H1','owner').value, ownerMarked: ctl('H1','owner').hasAttribute('data-proposed'), confirms: all('H1','[data-wact=refineconfirm]').length, choicesLeft: all('H1','[data-wchoice]').length };`);
    assert.match(four.ask.text, /Who reads the slow log\?/, '4 the open point is asked on the card');
    assert.deepEqual(four.ask.choices, PM.H1.ask[0].choices, '4 as plain choices');
    assert.ok(four.ask.tags.every((t) => t === 'BUTTON'), '4 each choice is a button');
    assert.equal(four.ask.confirm, false, '4 no Confirm while the question is open');
    assert.equal(readFileSync(file, 'utf8'), before4, '4 nothing written while asking');
    assert.equal(four.owner, 'Ops on call', '4 the answer becomes the proposed owner');
    assert.ok(four.ownerMarked, '4 marked as proposed');
    assert.equal(four.confirms, 1, '4 then the same one Confirm');
    assert.equal(four.choicesLeft, 0, '4 the question is gone once answered');

    // 5: Discard leaves the file byte for byte
    const bytes = readFileSync(file);
    const five = await run(`
      in_('H1','[data-wact=refinediscard]').click();
      await until(()=>!in_('H1','[data-wact=refineconfirm]'), 10000); await W(500);
      if (!ctl('H1','owner')) await openCard('H1');
      return { owner: ctl('H1','owner').value, marked: all('H1','[data-proposed]').length, refine: !!in_('H1','[data-wact=refine]') };`);
    assert.ok(readFileSync(file).equals(bytes), '5 Discard leaves backlog.md byte for byte');
    assert.equal(five.owner, '', '5 the proposed owner is gone from the card');
    assert.equal(five.marked, 0, '5 nothing is marked proposed');
    assert.ok(five.refine, '5 the card offers Refine again');

    assert.deepEqual(b.errors, [], 'no page errors');
  } finally {
    try { server?.proc.kill(); } catch {}
    try { await b?.close(); } catch {}
    rmSync(base, { recursive: true, force: true });
  }
});
