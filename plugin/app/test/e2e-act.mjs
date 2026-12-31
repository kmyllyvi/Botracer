#!/usr/bin/env node
// E11-1..3 end to end, in real Chrome with a scripted chat (BOTRACER_CHAT_FAKE: no Claude, no cost):
//   node plugin/app/test/e2e-act.mjs
// On a scratch repo, the chat is asked "edit notes.txt":
//   P  it waits on an Allow / Allow always / Deny card; Deny changes nothing; Allow always writes and is remembered
//      (listed, and not asked again); forgetting it asks again
//   D  the changed file is shown as a diff under the reply, with its +/- counts
//   S  Stop ends a running turn and keeps what was written
// The real Claude run is by hand: the same card and Stop sit on the real canUseTool and abortController.
// Exit: 0 pass, 1 a check failed, 2 skipped (no Chrome), 3 runner error.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch } from '../../../designer/tests/golden/cdp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const chrome = findChrome();
if (!chrome) { console.log('skipped: no Chrome'); process.exit(2); }

const fails = [];
const ok = (cond, msg) => { console.log(`${cond ? 'green' : 'RED  '} ${msg}`); if (!cond) fails.push(msg); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const status = () => spawnSync('git', ['-C', ROOT, 'status', '--porcelain'], { encoding: 'utf8' }).stdout;

const base = mkdtempSync(path.join(tmpdir(), 'botracer-e2e-act-'));
const env = { ...process.env, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_CHAT_FAKE: '1', BOTRACER_FAKE_TODO_MS: '1000' };
function startServer() {
  const p = spawn(process.execPath, [path.join(ROOT, 'plugin/app/server.mjs'), '--port', '0'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  return new Promise((res, rej) => {
    let buf = '';
    const t = setTimeout(() => rej(new Error('server gave no URL in 5 s: ' + buf)), 5000);
    p.stdout.on('data', (d) => { buf += d; const m = buf.match(/http:\/\/127\.0\.0\.1:\d+\//); if (m) { clearTimeout(t); res({ proc: p, url: m[0] }); } });
    p.stderr.on('data', (d) => { buf += d; });
    p.on('exit', (c) => rej(new Error('server exited ' + c + ': ' + buf)));
  });
}
const H = `const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],W=ms=>new Promise(r=>setTimeout(r,ms));
  const until=async(s,ms=6000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(40)}throw new Error('timed out waiting for '+s)};
  const click=async s=>{const e=await until(s);e.click();await W(150)};
  const turnDone=async n=>{await until(()=>C.turns.length>=n&&C.turns[n-1].status!=='running'&&document.querySelector('#chatlog'),8000);await W(100)};`;
let b, server;
const run = (body) => b.evaluate(`(async()=>{${H}\n${body}\n})()`);
const send = (q) => `$('#chatq').value=${JSON.stringify(q)}; $('#chatq').dispatchEvent(new Event('input',{bubbles:true})); await click('[data-act=send]');`;
const edits = (f) => readFileSync(f, 'utf8').split('\n').filter((l) => /edited/.test(l)).length;

// A scratch repo with a harness folder and one open question, so the app opens it as a project.
const sc = path.join(base, 'scratch');
mkdirSync(path.join(sc, 'harness'), { recursive: true }); mkdirSync(path.join(sc, 'loop'), { recursive: true });
writeFileSync(path.join(sc, 'harness/RUNBOOK.md'), '# runbook\n');
mkdirSync(path.join(sc, '.claude/skills/pm'), { recursive: true }); mkdirSync(path.join(sc, '.claude/commands'), { recursive: true });
writeFileSync(path.join(sc, '.claude/skills/pm/SKILL.md'), '---\nname: pm\ndescription: Plans a sprint.\n---\n'); writeFileSync(path.join(sc, '.claude/commands/ship.md'), '---\ndescription: Ship it\n---\n');
writeFileSync(path.join(sc, 'loop/QUESTIONS.md'), '# Questions\n\n## Open\n\n- **Q1 (2026-12-01, PM): keep it?** Yes or no.\n\n## Answered\n');
spawnSync('git', ['-C', sc, 'init', '-q']); spawnSync('git', ['-C', sc, 'config', 'user.email', 't@example.com']); spawnSync('git', ['-C', sc, 'config', 'user.name', 'T']);
mkdirSync(path.join(sc, 'harness/bin'), { recursive: true });
writeFileSync(path.join(sc, 'harness/bin/check.mjs'), "import { existsSync } from 'node:fs'; if (existsSync('red')) { console.log('RED: a seeded failure'); process.exit(1); } console.log('check: all green');\n");
writeFileSync(path.join(sc, 'harness/bin/tripwire.mjs'), "console.log('tripwire: green');\n");
const notes = path.join(sc, 'notes.txt');
const before = status();
try {
  server = await startServer();
  b = await launch(chrome);
  await b.goto(server.url); await wait(300);
  await run(`
    await click('[data-go=existing]');
    $('#folder').value=${JSON.stringify(sc)};
    await click('[data-act=check]');
    await until(()=>$('[data-act=toHome]')||$('[data-htab]'), 8000);
    if ($('[data-act=toHome]')) await click('[data-act=toHome]');
    await until('#overview', 20000); await until(()=>C.st);
    await click('[data-act=chatToggle]');`);

  // P1, P2: the card, then Deny
  await run(`await click('[data-mode=ask]'); await until(()=>C.mode==='ask');`);   // the default is Accept edits; these cases are about asking
  const p1 = await run(`${send('edit notes.txt')}
    await until('.perm', 6000);
    const r = { card: $('.perm').innerText, buttons: $$('.perm [data-perm]').map((x) => x.dataset.perm.split(':')[1]), stop: !!$('[data-stop]') };
    await click('.perm [data-perm$=":deny"]'); await turnDone(1);
    return { ...r, text: C.turns[0].text, gone: !$('.perm') };`);
  ok(/Change notes\.txt\?/.test(p1.card) && p1.buttons.join() === 'allow,always,deny' && p1.stop, 'P1 an edit waits on an Allow / Allow always / Deny card, with Stop beside it');
  ok(!existsSync(notes) && /Left notes\.txt alone/.test(p1.text) && p1.gone, 'P2 Deny leaves the file unwritten and the card goes');

  // P3, P4, P5, D1: Allow always writes, remembers, and shows the diff
  const p3 = await run(`${send('edit notes.txt')}
    await until('.perm', 6000); await click('.perm [data-perm$=":always"]'); await turnDone(2);
    const folded = !$('.always')?.innerText.includes('Always allowed in this project'); await click('[data-act=alwaysList]');
    const d = $('#chatlog .diffs');
    return { text: C.turns[1].text, diff: d?.innerText || '', files: C.turns[1].diff?.files, always: $('.always')?.innerText || '', folded, foot: [...$$('.turn .tf')].pop()?.innerText };`);
  ok(existsSync(notes) && edits(notes) === 1, 'P3 Allow writes the file');
  ok(/notes\.txt/.test(p3.diff) && p3.files?.length === 1 && p3.files[0].add === 1 && p3.files[0].del === 0 && /1 file changed/.test(p3.foot), `D1 the turn shows the changed file with +1 −0 (${p3.foot})`);
  const d2 = await run(`await click('#chatlog .diffs summary'); return $('#chatlog .diffs pre').innerText;`);
  ok(/\+\/\/ edited by the chat/.test(d2), 'D2 opening the file shows its added line');
  ok(p3.folded, 'P4a the always-allowed list stays folded until asked for');
  ok(/Always allowed in this project: Edit/.test(p3.always), 'P4 "always" is listed in the chat once opened');
  ok(JSON.stringify(Object.values(JSON.parse(readFileSync(path.join(base, 'app-home/permissions.json'), 'utf8')))) === '[["Edit"]]', 'P5 it is kept per repo in the app folder, and only that');

  // P6, P7: not asked again; forgetting asks again
  const p6 = await run(`${send('edit notes.txt')}
    await turnDone(3);
    const asked = !!$('.perm');
    await click('[data-forget=Edit]');
    const listed = !!$('.always');
    ${send('edit notes.txt')}
    await until('.perm', 6000); await click('.perm [data-perm$=":deny"]'); await turnDone(4);
    return { asked, listed, text: C.turns[2].text };`);
  ok(!p6.asked && /Changed notes\.txt/.test(p6.text) && edits(notes) === 2, 'P6 a remembered Edit is not asked again');
  ok(!p6.listed, 'P7 forgetting it empties the list, and the card came back on the next edit');

  // S1, S2: Stop
  const s = await run(`${send('slow')}
    await until('[data-stop]', 6000); await click('[data-stop]'); await turnDone(5);
    return { text: C.turns[4].text, status: C.turns[4].status, stopBtn: !!$('[data-stop]') };`);
  ok(s.status === 'done' && /Stopped/.test(s.text) && !s.stopBtn, 'S1 Stop ends a running turn and the button goes');
  ok(edits(notes) === 2, 'S2 what was written before Stop is kept');
  // Q1: a question typed while a turn works is answered apart, and the working turn carries on (Kimmo, 2026-12-11)
  const as = await run(`${send('slow')}
    await until('[data-stop]', 6000);
    const open = !$('[data-act=send]').disabled;
    ${send('how far are you?')}
    await until(() => C.turns[6]?.status === 'done', 6000);
    const mainStill = C.turns[5].status;
    await click('[data-stop]'); await until(() => C.turns[5].status !== 'running', 6000); await W(100);
    return { open, aside: C.turns[6].text, mainStill, n: C.turns.length };`);
  ok(as.open && /how far are you/.test(as.aside) && as.mainStill === 'running', `Q1 send stays open while a turn works, and the question is answered while it carries on (${as.aside})`);
  // Q2: a message sent while a turn works is not read-only: an edit asked as a side message is made (Kimmo, 2026-12-13)
  const q2 = await run(`await click('[data-mode=edits]'); await until(()=>C.mode==='edits'); ${send('slow')}
    await until('[data-stop]', 6000);
    const n = C.turns.length; ${send('edit notes.txt')}
    await until(() => C.turns[n]?.status === 'done', 6000);
    const side = C.turns[n];
    await click('[data-stop]'); await until(() => C.turns[n - 1].status !== 'running', 6000); await W(100);
    return { kind: side.kind, text: side.text, acting: side.acting, main: C.turns[n - 1].status };`);
  ok(q2.kind === 'aside' && q2.acting === true && /Changed notes\.txt/.test(q2.text) && edits(notes) >= 1, `Q2 a message sent while a turn runs can change a file, it is not read-only (${q2.text})`);
  // T1, T2, T3: the to-do list ticks off while the turn runs, and the steps are a readable list (S9-1, E11-4)
  const td = await run(`${send('todo')}
    const seen = [], at = Date.now();
    while (Date.now() - at < 20000 && C.turns[9]?.status !== 'done') { const e = $('[data-todos]'); const x = e ? $$('[data-todo]').map((y) => y.dataset.todo[0] + ':' + y.innerText.trim()).join(' | ') : ''; if (x && seen[seen.length - 1] !== x) seen.push(x); await new Promise((r) => setTimeout(r, 40)); }
    await turnDone(10);
    const last = $('[data-todos]');
    return { seen, final: last ? $$('[data-todo]').map((x) => x.dataset.todo).join() : '', title: last?.innerText || '', steps: C.turns[9].steps };`);
  ok(td.seen.length >= 3 && /^n:Read the plan/.test(td.seen[0]) && /^d:Read the plan/.test(td.seen[1]), `T1 the list shows while the turn runs and updates (${td.seen.length} different states seen)`);
  ok(td.final === 'done,done,done' && /3 of 3 done/.test(td.title), `T2 it ends with all three ticked (${td.final})`);
  ok(td.steps.join(' | ') === 'read plan.md | changed notes.txt | ran node harness/bin/check.mjs', `T3 the steps say what it read, changed and ran (${td.steps.join(' | ')})`);
  // T4: Stop on a running plan leaves the list unfinished and says Stopped
  const tstop = await run(`${send('todo')}
    await until('[data-stop]', 6000); await until(() => C.turns[10]?.todos?.length, 6000); await click('[data-stop]'); await turnDone(11);
    return { final: $$('[data-todo]').map((x) => x.dataset.todo).join(), text: C.turns[10].text };`);
  ok(/Stopped/.test(tstop.text) && !/done,done,done$/.test(tstop.final), `T4 Stop on a running plan leaves its list unfinished (${tstop.final})`);
  // K1 to K4: the repo's skills as buttons, and / completes them (S9-4, E11-5)
  const sk = await run(`
    const n0 = C.turns.length;
    await click('[data-act=skillList]');
    const names = $$('[data-skill]').map((x) => x.dataset.skill).join();
    await click('[data-skill=pm]'); await until(()=>C.turns.length===n0+1&&C.turns[n0].status==='done'&&document.querySelector('#chatlog'),8000); await W(150);
    const pressed = { q: C.turns[n0].question, text: C.turns[n0].text, steps: C.turns[n0].steps.join() };
    const q = $('#chatq'); q.value = '/sh'; q.dispatchEvent(new Event('input', { bubbles: true })); await W(100);
    const offered = $$('[data-slashpick]').map((x) => x.dataset.slashpick).join();
    await click('[data-slashpick=ship]'); const drafted = $('#chatq').value;
    $('#chatq').value = '/pm plan the sprint'; $('#chatq').dispatchEvent(new Event('input', { bubbles: true })); await click('[data-act=send]');
    await until(()=>C.turns.length===n0+2&&C.turns[n0+1].status==='done'&&document.querySelector('#chatlog'),8000); await W(150);
    return { names, pressed, offered, drafted, typed: { q: C.turns[n0 + 1].question, text: C.turns[n0 + 1].text } };`);
  ok(sk.names === 'pm,ship', `K1 the repo's skill and command are buttons (${sk.names})`);
  ok(sk.pressed.q === '/pm' && sk.pressed.text === 'Ran /pm' && sk.pressed.steps === 'used the pm skill', `K2 pressing /pm starts that skill in a turn (${sk.pressed.text}; steps: ${sk.pressed.steps})`);
  ok(sk.offered === 'ship' && sk.drafted === '/ship ', `K3 typing /sh offers /ship, and a pick fills the box (${sk.offered}; "${sk.drafted}")`);
  ok(sk.typed.q === '/pm plan the sprint' && sk.typed.text === 'Ran /pm plan the sprint', `K4 a typed /pm with words after it runs as that skill with them (${sk.typed.text})`);
  // M1 to M4: Commit and pull request from the chat (S9-5, E11-7): a red check blocks, a green one commits the ticked file only
  const gsc = (...a) => spawnSync('git', ['-C', sc, ...a], { encoding: 'utf8' });
  const cm1 = await run(`
    await click('[data-act=commitOpen]'); await until('[data-commit] [data-cmfile]');
    const listed = $$('[data-cmfile]').map((x) => x.dataset.cmfile);
    $$('[data-cmfile]').forEach((x) => { x.checked = x.dataset.cmfile === 'notes.txt'; });
    $('#cmmsg').value = 'add the notes';
    return { listed, branch: $('[data-commit] .meta').innerText };`);
  ok(cm1.listed.includes('notes.txt') && cm1.listed.length > 1 && /check and tripwire run first/.test(cm1.branch), `M1 Commit lists the changed files (${cm1.listed.length}) and says the checks run first`);
  writeFileSync(path.join(sc, 'red'), '');
  const cm2 = await run(`await click('[data-act=commitGo]'); await until('[data-cmres]', 60000); return { res: $('[data-cmres]').innerText };`);
  ok(/check is red/.test(cm2.res) && /seeded failure/.test(cm2.res) && gsc('rev-parse', '--verify', '-q', 'HEAD').status !== 0, 'M2 a red check blocks the commit in the page: it says so with the output, and the project has no commit');
  rmSync(path.join(sc, 'red'));
  const cm3 = await run(`
    $$('[data-cmfile]').forEach((x) => { x.checked = x.dataset.cmfile === 'notes.txt'; }); $('#cmmsg').value = 'add the notes';
    await click('[data-act=commitGo]'); await until(()=>$('[data-cmres]')&&/Committed/.test($('[data-cmres]').innerText),60000); return { res: $('[data-cmres]').innerText };`);
  ok(/Committed/.test(cm3.res) && /your own step/.test(cm3.res) && gsc('show', '--name-only', '--format=%s', 'HEAD').stdout.trim() === 'add the notes\n\nnotes.txt', 'M3 both green: the ticked file is committed by name, and the page says pushing is your own step');
  const cm4 = await run(`await click('[data-act=prGo]'); await until(()=>$('[data-cmres]')&&!/Committed/.test($('[data-cmres]').innerText),20000); return { res: $('[data-cmres]').innerText };`);
  ok(/branch of its own|not on origin/.test(cm4.res), `M4 Open pull request without a branch on the remote says what to do and pushes nothing (${cm4.res.split('\n')[0].slice(0, 70)})`);
  // C1 to C6: Compact, New chat, earlier chats, and a restart (S9-2, S9-3, E11-6, E11-8)
  const cc = await run(`
    const n0 = C.turns.length;
    const bar = !!$('[data-chatbar]') && !!$('[data-act=chatNew]') && !$('[data-act=chatCompact]').disabled;
    await click('[data-act=chatCompact]'); await until(()=>C.turns.length===n0+1&&C.turns[n0].status==='done'&&document.querySelector('#chatlog'),8000); await W(200);
    const oldN = $$('.turn.old').length, compactQ = C.turns[n0].question, one = C.chats.length;
    await click('[data-act=chatNew]'); await until(()=>C.turns.length===0&&C.chats.length>=1,6000); await W(100);
    const cleared = { turns: C.turns.length, shown: $$('#chatlog .turn').length, listBtn: !!$('[data-act=chatList]') };
    await click('[data-act=chatList]'); const rows = $$('[data-chat]').length;
    await click('[data-chat]'); await until(()=>C.turns.length===n0+1,6000); await W(100);
    return { bar, oldN, compactQ, one, cleared, rows, back: C.turns.length, n0, oldAgain: $$('.turn.old').length };`);
  ok(cc.bar, 'C1 the chat has New chat and Compact once there is something said');
  ok(cc.compactQ === 'Compact this chat' && cc.oldN === cc.n0 && cc.one === 1, `C2 Compact adds its own turn, keeps the one chat (${cc.one}) and dims the ${cc.oldN} earlier turns`);
  ok(cc.cleared.turns === 0 && cc.cleared.shown === 0 && cc.cleared.listBtn && cc.rows === 1, 'C3 New chat empties the thread and the old chat is in Earlier chats');
  ok(cc.back === cc.n0 + 1 && cc.oldAgain === cc.n0, `C4 opening the earlier chat brings back its ${cc.back} turns, the old ones still dimmed`);
  const nBefore = cc.back;
  // the app is quit and started again: same app folder, a new server and page
  server.proc.kill(); await wait(300); server = await startServer();
  await b.goto(server.url); await wait(300);
  await run(`
    await click('[data-go=existing]');
    $('#folder').value=${JSON.stringify(sc)};
    await click('[data-act=check]');
    await until('[data-act=toHome]',8000).catch(()=>null);
    if ($('[data-act=toHome]')) await click('[data-act=toHome]');
    await until('#overview', 20000); await until(()=>C.st);
    await click('[data-act=chatToggle]'); await until(()=>C.turns.length>0,6000);`);
  const rs = await run(`
    const back = C.turns.length, first = C.turns[0]?.question;
    ${send('after the restart')}
    await until(()=>C.turns.length===back+1&&C.turns[back].status==='done'&&document.querySelector('#chatlog'),8000); await W(200);
    return { back, first, now: C.turns.length, chats: C.chats.length, last: C.turns[back].text };`);
  ok(rs.back === nBefore && rs.first, `C5 after the app is started again the last chat is back (${rs.back} turns)`);
  ok(rs.now === nBefore + 1 && rs.chats === 1 && /after the restart/.test(rs.last), `C6 the next question continues the same chat, still one chat in the list (${rs.chats})`);
  // A1 to A5: the permission mode (S9-8, E11-9): Accept edits passes an edit, a command still asks, the hard stops hold
  const am = await run(`
    const seg = $('[data-modebar]').innerText.replace(/\\s+/g, ' ');
    await click('[data-mode=edits]'); await until(()=>C.mode==='edits'); await W(100);
    const n0 = C.turns.length, on = $('[data-mode=edits]').getAttribute('aria-current');
    ${send('edit notes.txt')}
    await until(()=>C.turns.length===n0+1&&C.turns[n0].status==='done'&&document.querySelector('#chatlog'),8000); await W(150);
    const edit = { asked: !!C.turns[n0].asked, text: C.turns[n0].text, card: !!$('.perm'), foot: $$('.turn .tf').pop()?.innerText || '' };
    ${send('run ls -la')}
    await until('.perm', 6000); const cmdCard = $('.perm').innerText; await click('.perm [data-perm$=":deny"]'); await until(()=>C.turns.length===n0+2&&C.turns[n0+1].status==='done'&&document.querySelector('#chatlog'),8000);
    const denied = C.turns[n0 + 1].text;
    const hard = [];
    for (const [i, c] of ['git push origin main', 'git commit --no-verify -m x', 'sudo ls'].entries()) {
      $('#chatq').value = 'run ' + c; $('#chatq').dispatchEvent(new Event('input', { bubbles: true })); await click('[data-act=send]');
      await until(()=>C.turns.length===n0+3+i&&C.turns[n0+2+i].status==='done'&&document.querySelector('#chatlog'),8000); await W(100);
      hard.push({ text: C.turns[n0 + 2 + i].text, card: !!$('.perm') });
    }
    return { seg, on, edit, cmdCard, denied, hard };`);
  ok(/Ask first/.test(am.seg) && /Accept edits/.test(am.seg) && am.on === 'true', 'A1 the chat shows the mode switch, and the pressed mode is the one marked');
  ok(!am.edit.card && /Changed notes\.txt/.test(am.edit.text) && /1 file changed/.test(am.edit.foot), `A2 in Accept edits an edit goes through with no card and still shows its diff (${am.edit.foot})`);
  ok(/Run a command/.test(am.cmdCard) && /ls -la/.test(am.cmdCard) && /Refused/.test(am.denied), 'A3 in Accept edits a command still waits on a card, and Deny refuses it');
  ok(am.hard.every((h) => !h.card && /Refused: No push, no --no-verify, no sudo/.test(h.text)), `A4 push, --no-verify and sudo are refused with no card in Accept edits (${am.hard.map((h) => h.text.slice(0, 12)).join(' | ')})`);
  // G1 to G4: the staged sign-in (H19): the subscription option is there for the public but disabled and says coming; the note shows on Claude Code only
  const sg = await run(`
    await click('[data-act=switchOpen]'); await until('[data-use=key]');
    const opt = $('[data-use=subscription]');
    const coming = { there: !!opt, disabled: opt?.disabled, flagged: opt?.hasAttribute('data-coming'), text: opt?.innerText.replace(/\\s+/g, ' ') || '', pressed: opt?.getAttribute('aria-checked') };
    opt?.click(); await W(200);
    const afterClick = C.st.use;
    const keep = C.st;
    C.st = { ...keep, subscriptionMode: 'on', connected: true, via: 'claudeCode', use: 'subscription', have: { subscription: 'max', key: null }, plan: 'max' };
    const onBox = connectBox();
    C.st = { ...keep, subscriptionMode: 'on', connected: true, via: 'key', use: 'key', have: { subscription: 'max', key: 'saved' } };
    const keyBox = connectBox();
    C.st = { ...keep, subscriptionMode: 'coming', connected: false, use: 'key', have: { subscription: null, key: null } };
    const comingBox = connectBox();
    C.st = keep;
    return { coming, afterClick, onNote: onBox.includes('data-signin-note') && /your own Claude Code on this Mac/.test(onBox), onEnabled: /data-use="subscription" role="radio" aria-checked="true"/.test(onBox), keyNote: keyBox.includes('data-signin-note'), comingNote: comingBox.includes('data-signin-note') };`);
  ok(sg.coming.there && sg.coming.disabled && sg.coming.flagged && /coming/i.test(sg.coming.text) && /Anthropic's OK/.test(sg.coming.text) && sg.coming.pressed === 'false', `G1 for the public the subscription option is there, disabled, and says coming (${sg.coming.text})`);
  ok(sg.afterClick === 'key', 'G2 pressing it does nothing: the chat stays on the key');
  ok(sg.onNote && sg.onEnabled, 'G3 where it is on, the option is live and the plain line about your own Claude Code and the terms shows');
  ok(!sg.keyNote && !sg.comingNote, 'G4 the line does not show when connected by key, or while coming');
  ok(status() === before, 'E1 Botracer\'s own repo is unchanged');
  ok(b.errors.length === 0, `E2 no page errors${b.errors.length ? ': ' + b.errors.join(' | ') : ''}`);
} catch (e) {
  console.log('runner error:', e); process.exitCode = 3;
} finally {
  try { await b?.close(); } catch { /* closed */ }
  try { server?.proc.kill(); } catch { /* gone */ }
  rmSync(base, { recursive: true, force: true });
}
if (process.exitCode !== 3) { console.log(fails.length ? `\nact e2e: ${fails.length} RED` : '\nact e2e: all green'); process.exitCode = fails.length ? 1 : 0; }
