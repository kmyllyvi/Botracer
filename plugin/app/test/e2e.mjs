#!/usr/bin/env node
// IN-9a end to end: node plugin/app/test/e2e.mjs
// The real server.mjs on a free port, real headless Chrome (designer/tests/golden/cdp.mjs, no
// dependencies), real folders in a throwaway place. Clicks through the app as an owner would:
//   K  Look around (Q58): no folder; a study board (the picking board, nothing saved) and a Map tab
//      (three routes first, every part, the rest on a click); writes nothing
//   F  Start fresh into a parent folder that doesn't exist: offered "Create both"; afterwards the
//      new folder holds only .git; the stage bar reads "What's planned"
//   P  setup → board → untick Alerts (needed) → Confirm stays off → waiver filled → on → Confirm
//      writes harness/choices.json, which passes modules.mjs --choices; nothing else in the repo
//   X  Existing folder with code and an uncommitted change: the check names it; the flow ends in
//      choices.json and nothing else in that repo changed
//   D  Workflows (Q57): the designer on Home for an installed repo; edits land in project.botracer;
//      a redraw keeps it; a change on disk is read again, or asked about when the page has an edit
//   O  Overview (CONSOLE-3) on Botracer itself: the tiles equal overview.mjs; screenshots at 1440 and 390
//   B  Build (Sprint 6, S6-4): a practice repo with the fake agent and a remote on disk; ready gates
//      Build, B1 builds live to green with a pull request (fake gh), Stop and Throw away on B2; a repo
//      that isn't ready shows why and Build stays off; B6 the board, one stack (H28): Review from gh in Now, fits at 1440 and 390
//   R  Welcome lists both projects afterwards
//   E  no page errors
// --keep <dir>: run in <dir> (made fresh), keep the folders, and save a screenshot of each step
//   as <dir>/shots/NN-name.png. Then BOTRACER_APP_HOME=<dir>/app-home node plugin/app/server.mjs
//   opens the same app state.
// Exit: 0 pass, 1 a check failed, 2 skipped (no Chrome), 3 runner error.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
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
const later = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
const sh = (cwd, ...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' });
const snapshot = (dir) => { const out = {}; const walk = (d) => { for (const f of readdirSync(d)) { if (f === '.git') continue; const p = path.join(d, f); if (statSync(p).isDirectory()) walk(p); else out[path.relative(dir, p)] = createHash('sha1').update(readFileSync(p)).digest('hex'); } }; walk(dir); return out; };
const modulesCheck = (repo) => spawnSync(process.execPath, [path.join(ROOT, 'harness/bin/modules.mjs'), '--choices', path.join(repo, 'harness/choices.json')], { encoding: 'utf8' });

const ki = process.argv.indexOf('--keep');
const keep = ki > 0 ? path.resolve(process.argv[ki + 1]) : null;
if (keep && existsSync(keep) && readdirSync(keep).length) { console.log(`--keep: ${keep} isn't empty`); process.exit(3); }
const base = keep ? (mkdirSync(keep, { recursive: true }), keep) : mkdtempSync(path.join(tmpdir(), 'botracer-e2e-'));
let shotN = 0;
const shot = async (name) => { if (!keep) return; mkdirSync(path.join(base, 'shots'), { recursive: true }); await b.screenshot(path.join(base, 'shots', `${String(++shotN).padStart(2, '0')}-${name}.png`)); };
const gh = fakeGh(path.join(base, 'work'));   // Build's pull request, recorded (B)
const env = { ...process.env, PATH: `${gh.bin}${path.delimiter}${process.env.PATH}`, BOTRACER_APP_HOME: path.join(base, 'app-home'), BOTRACER_INSTALL_FAKE: '1' };   // Install runs its scripted fake: no Claude here (the live run is by hand)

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

// In-page helpers: wait for a selector, click it, type into a field.
const H = `const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],W=ms=>new Promise(r=>setTimeout(r,ms));
  const until=async(s,ms=4000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(40)}throw new Error('timed out waiting for '+s)};
  const click=async s=>{const e=await until(s);e.click();await W(150)};
  const type=async(s,v)=>{const e=await until(s);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));await W(80)};
  const text=()=>document.body.innerText;
  const confirmBtn=()=>$('[data-act=toConfirm]');`;
const run = (b, body) => b.evaluate(`(async()=>{${H}\n${body}\n})()`);

let server, b;
try {
  server = await startServer();
  b = await launch(chrome);
  await b.goto(server.url); await wait(300);

  // ── K: Look around (Q58) ──
  await shot('welcome');
  const before = readdirSync(base).sort().join();
  const k = await run(b, `
    const cards = $$('.bigcard').length;
    await click('[data-go=look]'); await until('[data-ltab=board].on');
    // the study board: the picking board itself, every tick works, nothing is saved
    const sb = { tiles: $$('.tiles .tile').length, presets: $$('[data-preset]').length, tabs: $$('#ltabs button').map(e=>e.innerText).join(' | '), ess: !!$('[data-preset=essentials].on'), on0: $$('.part button.box.on').length };
    await click('[data-preset=all]'); sb.all = $$('.part button.box.on').length; sb.allCount = $('b.mono').innerText;
    await click('[data-tick=alerts]'); sb.waiver = !!$('[data-waiver=alerts]'); sb.note = $('#pulls')?.innerText || '';
    await click('[data-preset=basic]'); sb.basic = $$('.part button.box.on').map(e=>e.dataset.tick).sort().join(',');
    const picks = sb.tiles;
    await click('[data-ltab=map]'); await until('#lmap #mp-pm');
    const routes = $$('.jbar button').map(e=>e.innerText), sel = $('.jbar .on')?.innerText;
    const lit = $$('.mpart.on').length, wires = $$('#wires > path').length, badges = $$('#badges g').length, steps = $$('.jdet li').length;
    const mapParts = $$('.mpart').length;
    const noProject = !$('.ctx'), closed = !$('#chat');
    await click('[data-act=chatToggle]'); const chat = closed && !!$('#chat'); await click('[data-act=chatToggle]'); await until('#lmap #mp-pm');
    const cols = $$('#lmap > .col').map(c=>c.dataset.lane).join(' '), un = $('#lmap > .under'), mb = $('#lmap').getBoundingClientRect();
    const under = un ? { lane: un.dataset.lane, below: $$('#lmap > .col').every(c=>un.getBoundingClientRect().top >= c.getBoundingClientRect().top + 40), wide: un.getBoundingClientRect().width > mb.width * 0.95 } : null;
    await click('[data-route=chat]');
    const coming = $$('.jdet li.soon').length, relWires = $$('#wires > path').length;
    $('[data-lstep="1"]').click(); await W(150);
    const bold = $$('#wires > path').filter(p=>p.getAttribute('stroke-width')==='3').length;
    $('[data-lpart=guard]').click(); await W(150);
    const read = $('.jdet')?.innerText || '', wiresOff = $$('#wires > path').length;
    await click('[data-route=idea]');
    return { sb, cols, under, cards, routes, sel, lit, wires, badges, steps, mapParts, picks, noProject, chat, coming, relWires, bold, read, wiresOff, nothing: text().includes('Nothing is written') };`);
  await shot('look-around-map');
  await run(b, `await click('[data-ltab=board]'); await click('[data-preset=essentials]');`); await shot('look-around-study-board');
  ok(k.cards === 3 && k.routes.slice(0, 3).join(' | ') === 'An idea becomes code | An error comes back | A release passes the testers' && k.routes.length === 11 && k.sel === 'An idea becomes code',
    `K1 the welcome screen has a third card; Look around opens on "An idea becomes code", the three routes first of ${k.routes.length}`);
  ok(k.mapParts === JSON.parse(readFileSync(new URL('../../../template/harness/dashboard/map.json', import.meta.url), 'utf8')).parts.length && k.lit >= 6 && k.steps === 8 && k.wires === 8 && k.badges === 8 && k.picks >= 4 && k.noProject && k.chat && k.nothing,
    `K2 the map tab: every part in its lane, the route's parts lit, one numbered wire per step, the chat closed until Ask Claude opens it (${k.mapParts} parts, ${k.lit} lit, ${k.wires} wires; ${k.picks} modules on the study board)`);
  ok(k.sb.tabs === 'Study board | Map' && k.sb.ess && k.sb.on0 > 0 && k.sb.presets === 3 && k.sb.all > k.sb.on0 && k.sb.waiver && /Alerts/.test(k.sb.note) && k.sb.basic === 'backlog,dev,pm,reviewer,workflow',
    `K6 Look around opens on the study board, the picking board itself: Essentials ticked (${k.sb.on0}), All ticks more (${k.sb.all}), unticking a needed part asks for a waiver, Basic is the ship loop: PM, Backlog, Developer, Reviewer, workflow (${k.sb.basic})`);
  ok(k.coming === 0 && k.relWires > 0 && k.bold === 1 && /Guard/.test(k.read) && k.wiresOff === 0,
    `K3 another route redraws with every part built (none says coming), a step lights its wire, a part opens what it does (${k.coming} coming, ${k.relWires} wires)`);
  await run(b, `await click('.ro [data-go=welcome]'); await until('[data-go=look]');`);
  ok(readdirSync(base).sort().join() === before, 'K4 looking around wrote nothing');
  ok(k.cols === 'intent build verify run' && k.under?.lane === 'learn' && k.under.below && k.under.wide,
    `K5 the lanes run intent, build, verify, run left to right; learn is a full-width row under them all (${k.cols}; under: ${JSON.stringify(k.under)})`);

  // ── F: Start fresh into a missing parent ──
  const parent = path.join(base, 'projects');            // doesn't exist yet
  const f0 = await run(b, `
    await click('[data-go=new]');
    await type('#parent', ${JSON.stringify(parent)}); $('#parent').value=${JSON.stringify(parent)};
    $('#pname').value='botski';
    await click('[data-act=create]');
    return { offered: !!$('[data-act=createBoth]'), msg: text().includes("doesn't exist yet") };`);
  await shot('start-fresh-missing-parent');
  const f = await run(b, `
    await click('[data-act=createBoth]');
    await until(()=>$('[data-text=owner]'));
    return { stage: $('.stages .now').innerText, tag: $('.ktag').innerText };`);
  Object.assign(f, f0);
  await shot('setup-new-project');
  const repoF = path.join(parent, 'botski');
  ok(f.offered && f.msg, 'F1 a missing parent folder is named, with a "Create both" button');
  ok(existsSync(path.join(repoF, '.git')) && readdirSync(repoF).join() === '.git', 'F2 Create both made the folder with only .git in it');
  ok(/What's planned/.test(f.stage) && f.tag === 'NEW PROJECT', `F3 the stage bar reads "What's planned" and the tag NEW PROJECT (got "${f.stage}", "${f.tag}")`);

  // ── P: setup → board → waiver → confirm ──
  await run(b, `await type('[data-text=owner]','Robin'); await click('[data-set=unattended][data-v=yes]');`);
  await shot('setup-questions');
  const sc = await run(b, `const m = $('.main'); m.scrollTop = 300; const before = m.scrollTop;
    await click('[data-set=talk][data-v=teams]'); await click('[data-set=talk][data-v=slack]'); return { before, after: $('.main').scrollTop };`);
  ok(sc.before > 0 && sc.after === sc.before, `S1 picking an answer keeps the page where it was (scrolled ${sc.before}, after ${sc.after})`);
  const count0 = await run(b, `await click('[data-act=toBoard]'); await until('#app .tiles'); return $('b.mono').innerText;`);
  await shot('board-essentials');
  const p = await run(b, `
    await click('[data-tick=alerts]');
    const waiverForm = !!$('[data-waiver=alerts]'); const off1 = confirmBtn().disabled;
    await type('[data-waiver=alerts] [data-w=reason]','our host pages us');
    const off2 = confirmBtn().disabled;
    await type('[data-waiver=alerts] [data-w=revisit]','${later}');
    const off3 = confirmBtn().disabled;
    $('[data-waiver=alerts]').scrollIntoView({block:'center'});
    return { waiverForm, off1, off2, off3 };`);
  await shot('board-alerts-waiver');
  // Who reviews (Q49): the review is needed, who does it is a choice on the Reviewer card.
  p.who = await run(b, `
    const box = $('[data-who=reviewer]');
    const r = { block: !!box, needed: !!box && box.innerText.includes("someone who didn't write it"), mark: !!$('[data-tick=reviewer]')?.parentElement.querySelector('.mark'),
      three: $$('[data-set=reviewBy]').length, defaultOn: !!$('[data-set=reviewBy][data-v=botracer].on') };
    await click('[data-set=reviewBy][data-v=claude-ship]');
    const t = $('[data-who=reviewer]').innerText;
    r.shipOn = !!$('[data-set=reviewBy][data-v=claude-ship].on'); r.loopLimit = t.includes('before any pull request exists'); r.findingsLimit = t.includes('Lesson agent');
    $('[data-who=reviewer]').scrollIntoView({block:'center'});
    return r;`);
  await shot('board-who-reviews-ship');
  Object.assign(p, { count0 }, await run(b, `
    await click('[data-act=toConfirm]');
    await until('[data-act=save]');
    return { waiverLine: text().includes('our host pages us'), whoLine: text().includes('Claude Code Review / Ship. The install writes REVIEW.md') };`));
  await shot('confirm');
  p.saved = await run(b, `
    await click('[data-act=save]');
    await until(()=>text().includes('Saved harness/choices.json')||text().includes('Not saved'));
    return text().includes('Saved harness/choices.json');`);
  await shot('saved');
  ok(/modules · \d+ parts/.test(p.count0), `P1 the board opens with a count (${p.count0})`);
  const allParts = JSON.parse(readFileSync(new URL('../../../template/harness/dashboard/map.json', import.meta.url), 'utf8')).parts.length;
  ok(k.sb.allCount.includes(`· ${allParts} parts`), `P1b All counts every part of map.json, as the component map does (${k.sb.allCount}; map.json has ${allParts})`);
  ok(p.waiverForm && p.off1 && p.off2, 'P2 unticking Alerts opens the waiver; Confirm stays off without a reason and a date');
  ok(!p.off3, 'P3 with who, why and a later date, Confirm turns on');
  ok(p.waiverLine && p.saved, 'P4 Confirm lists the waiver, and Save says it saved');
  ok(p.who.block && p.who.needed && p.who.mark && p.who.three === 3 && p.who.defaultOn, 'W1 the Reviewer card says it is needed, offers three ways to review, Botracer\'s ticked by default');
  ok(p.who.shipOn && p.who.loopLimit && p.who.findingsLimit, 'W2 picking Claude Ship shows both limits: the workflow still needs our reviewer, findings stay PR comments');
  ok(p.whoLine, 'W3 Confirm says who reviews and that REVIEW.md is written');
  const chF = existsSync(path.join(repoF, 'harness/choices.json')) ? JSON.parse(readFileSync(path.join(repoF, 'harness/choices.json'), 'utf8')) : {};
  ok(modulesCheck(repoF).status === 0, 'P5 the written file passes modules.mjs --choices');
  ok(chF.mode === 'greenfield' && chF.decidedBy === 'Robin' && chF.modules?.watch?.alerts?.waiver?.reason === 'our host pages us', 'P6 greenfield, decided by Robin, the waiver recorded');
  ok(Object.keys(snapshot(repoF)).join() === 'harness/choices.json', 'P7 nothing else was written into the new repo before Install');
  const rv = chF.modules?.build?.reviewer || {};
  ok(rv.tool === 'claude-ship' && rv.reviewMd === true && rv.playbook === true && chF.setup?.reviewBy === 'claude-ship', 'W4 choices.json: Claude Ship, REVIEW.md, and the playbook kept for the workflow');

  // ── N: Install (S7), the scripted run: no terminal step left ──
  const n = await run(b, `
    const r = { noTerminal: !text().includes('later slice'), label: $('[data-act=install]')?.innerText || '' };
    await click('[data-act=install]');
    await until('[data-ans]', 6000);
    r.stage = $('.stages .now').innerText; r.q = $('#iq').innerText; r.steps = $('#isteps')?.innerText || ''; r.stop = !!$('[data-act=stopInstall]');
    return r;`);
  await shot('install-question');
  const n2 = await run(b, `
    await click('[data-ans="Later"]');
    await until(()=>text().includes('What changed in the repo'), 6000);
    const r = { head: $('.h1').innerText, changed: $('#ichanged')?.innerText || '', sum: $('#isum')?.innerText || '', stop: !!$('[data-act=stopInstall]'), hookAsk: !!$('[data-act=hookOn]') };
    await click('[data-act=hookOn]'); await until(()=>text().includes('The commit check is on'));
    r.hookOn = true; return r;`);
  await shot('install-done');
  ok(n.noTerminal && /^Install \d+ parts$/.test(n.label), `N1 after Save, Confirm offers "Install N parts", not a terminal step (got "${n.label}")`);
  ok(/Install/.test(n.stage) && n.q.includes('Switch on the commit hook now?') && n.steps.includes('Read the playbook') && n.stop, 'N2 Install shows its steps, asks with buttons, and can be stopped');
  ok(n2.hookAsk && n2.hookOn && sh(repoF, 'config', 'core.hooksPath').stdout.trim() === 'harness/hooks', 'N4 the commit check is switched on only by the owner\'s press');
  ok(n2.head === 'Installed' && n2.changed.includes('harness/RUNBOOK.md') && n2.sum.includes('Left for you') && !n2.stop, 'N3 after the answer it finishes: Installed, the changed files from git, what\'s left for the owner');

  // ── X: Existing folder ──
  const repoX = path.join(base, 'shop-api');
  mkdirSync(path.join(repoX, 'src'), { recursive: true }); sh(base, 'init', '-q', repoX);
  sh(repoX, 'config', 'user.email', 't@example.com'); sh(repoX, 'config', 'user.name', 't');
  writeFileSync(path.join(repoX, 'package.json'), '{"name":"shop"}'); writeFileSync(path.join(repoX, 'src/a.ts'), 'export {}');
  sh(repoX, 'add', '.'); sh(repoX, 'commit', '-qm', 'init');
  sh(repoX, 'remote', 'add', 'origin', 'https://gitlab.com/acme/shop-api.git');
  writeFileSync(path.join(repoX, 'src/a.ts'), 'export const x = 1');
  const beforeX = snapshot(repoX);
  await b.goto(server.url); await wait(300);
  await run(b, `
    await click('[data-go=existing]');
    $('#folder').value=${JSON.stringify(repoX)};
    await click('[data-act=check]');
    await until(()=>text().includes('Folder check'));
    window.__t = text();`);
  await shot('existing-folder-check');
  const x = await run(b, `
    const t = window.__t;
    await click('[data-act=toSetup]');
    await until('[data-text=owner]');
    const stage = $('.stages .now').innerText, tag = $('.ktag').innerText;
    await type('[data-text=owner]','Robin');
    await click('[data-act=toBoard]'); await until('#app .tiles');
    const shipOff = !!$('[data-set=reviewBy][data-v=claude-ship]')?.disabled;
    await click('[data-act=toConfirm]'); await until('[data-act=save]');
    await click('[data-act=save]');
    await until(()=>text().includes('Saved harness/choices.json')||text().includes('Not saved'));
    return { git: t.includes('A git repo'), dirty: t.includes('1 file with uncommitted changes'), fresh: t.includes('No Botracer harness yet'), stage, tag, shipOff, saved: text().includes('Saved harness/choices.json') };`);
  ok(x.git && x.dirty && x.fresh, 'X1 the folder check names git, the one uncommitted change, and no harness yet');
  ok(/Get to know/.test(x.stage) && x.tag === 'EXISTING CODE', `X2 an existing repo reads "Get to know", EXISTING CODE (got "${x.stage}", "${x.tag}")`);
  ok(x.saved && modulesCheck(repoX).status === 0, 'X3 Essentials saved, and the file passes the check');
  ok(x.shipOff, 'W5 a repo on GitLab: Claude Ship is offered but can\'t be picked');
  const afterX = snapshot(repoX);
  const changed = Object.keys({ ...beforeX, ...afterX }).filter((k) => beforeX[k] !== afterX[k]);
  ok(changed.join() === 'harness/choices.json', `X4 only harness/choices.json changed in the existing repo (${changed.join(', ')})`);
  ok(sh(repoX, 'diff', '--stat').stdout.includes('src/a.ts') && readFileSync(path.join(repoX, 'src/a.ts'), 'utf8') === 'export const x = 1', 'X5 the owner\'s uncommitted change is untouched');

  // ── D: Workflows (Q57): the designer in the app, saving to the repo's project.botracer ──
  const repoD = path.join(base, 'quote-flow');
  mkdirSync(path.join(repoD, 'harness'), { recursive: true }); sh(base, 'init', '-q', repoD);
  writeFileSync(path.join(repoD, 'harness/RUNBOOK.md'), '# Runbook\n');
  const pf = path.join(repoD, 'project.botracer');
  const readPf = () => (existsSync(pf) ? JSON.parse(readFileSync(pf, 'utf8')) : null);
  const golden = (f) => readFileSync(path.join(ROOT, 'loop/publish/golden', f), 'utf8');
  // In the designer frame: paste one document, as the golden runner does.
  const paste = (json) => `const f=$('iframe.dframe'); const d=f.contentDocument;
    d.querySelector('#btnPasteJson').click(); d.querySelector('#pasteInput').value=${JSON.stringify(json)}; d.querySelector('#btnPasteLoad').click();`;
  await b.goto(server.url); await wait(300);
  const d1 = await run(b, `
    await click('[data-go=existing]');
    $('#folder').value=${JSON.stringify(repoD)};
    await click('[data-act=check]');
    await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
    if ($('[data-act=toHome]')) await click('[data-act=toHome]');
    await click('[data-htab=workflows]');
    const f = await until('iframe.dframe');
    await until(()=>f.contentWindow.botracerFlush && f.contentDocument.querySelector('#btnPasteJson'), 8000);
    const r = f.getBoundingClientRect();
    return { w: r.width, h: r.height, shown: getComputedStyle(f).display, boot: !!f.contentWindow.BOTRACER, src: f.getAttribute('src') };`);
  await shot('workflows-open');
  ok(d1.shown === 'block' && d1.w > 500 && d1.h > 400 && d1.boot && d1.src.includes(encodeURIComponent(repoD)) && !existsSync(pf),
    `D1 Workflows shows the designer for this repo, and opening it writes nothing (${Math.round(d1.w)}x${Math.round(d1.h)})`);
  await run(b, `${paste(golden('G1-one-person.json'))} await W(900);`);
  const pf1 = readPf();
  ok(pf1 && pf1.format === 'botracer-project/1' && pf1.project === 'quote-flow' && pf1.workflows.length === 2,
    `D2 an edit is saved to project.botracer at the repo root (${pf1 ? pf1.workflows.length : 0} workflows: the blank one and the paste)`);
  const d3 = await run(b, `const f=$('iframe.dframe'); f.contentWindow.__kept=1;
    await click('[data-htab=overview]'); const hidden=getComputedStyle(f).display; await click('[data-htab=workflows]');
    return { hidden, same: $('iframe.dframe')===f && f.contentWindow.__kept===1 };`);
  ok(d3.hidden === 'none' && d3.same, 'D3 changing tabs hides the designer and keeps it as it was: a redraw never reloads it');
  // An agent changes the file on disk while the page is idle: the page reads it again when it gets focus.
  const ext = readPf(); ext.workflows.push({ ...ext.workflows[1], id: 'p-from-agent', name: 'From an agent' });
  writeFileSync(pf, JSON.stringify(ext, null, 2));
  const d4 = await run(b, `const f=$('iframe.dframe'); f.contentWindow.dispatchEvent(new Event('focus'));
    await until(()=>f.contentWindow.__kept!==1 && f.contentWindow.BOTRACER && f.contentDocument.querySelector('#btnPasteJson'), 6000);
    return f.contentWindow.BOTRACER.workflows.map(w=>w.id);`);
  ok(d4.includes('p-from-agent'), 'D4 a change on disk (an agent, a checkout) is read again when the designer gets focus');
  // The same while the page has an edit not yet saved: nothing is written; the bar asks.
  await run(b, `${paste(golden('G2-seats-breakeven.json'))}`);
  const ext2 = readPf(); ext2.project = 'renamed by hand'; writeFileSync(pf, JSON.stringify(ext2, null, 2));
  await wait(900);
  const d5b = await run(b, `const f=$('iframe.dframe'); const bar=f.contentDocument.querySelector('#appBar'); return bar && !bar.hidden ? bar.innerText : '';`);
  ok(/changed on disk/.test(d5b) && readPf().project === 'renamed by hand' && readPf().workflows.length === 3,
    'D5 an edit made after the file changed on disk is not written over it; the designer asks which to keep');
  await run(b, `const f=$('iframe.dframe'); f.contentDocument.querySelector('[data-app=keep]').click(); await W(600);`);
  const pf5 = readPf();
  ok(pf5.workflows.length === 4 && pf5.project === 'renamed by hand', 'D6 "Keep mine" writes the edit; the name changed by hand stays');
  // An edit made just before leaving the project is saved on the way out.
  await run(b, `${paste(golden('G3-walk-iteration.json'))} await click('[data-go=welcome]'); await W(700);
    if ($('iframe.dframe')) throw new Error('the designer frame stayed after leaving the project');`);
  ok(readPf().workflows.length === 5, 'D7 an edit made just before leaving the project is saved, and the frame closes');
  ok(sh(repoD, 'status', '--porcelain').stdout.trim().split('\n').sort().join() === ['?? harness/', '?? project.botracer'].join(),
    'D8 in the repo only project.botracer is new (beside the test\'s own harness folder)');


  // ── O: the Overview tab (CONSOLE-3) on Botracer itself, in real Chrome, desktop and phone width ──
  {
    const { overview } = await import('../overview.mjs');
    await b.goto(server.url); await wait(300);
    const o1 = await run(b, `
      await click('[data-go=existing]');
      $('#folder').value=${JSON.stringify(ROOT)};
      await click('[data-act=check]');
      await until(()=>$('[data-act=toHome]')||$('[data-htab]'), 8000);
      if ($('[data-act=toHome]')) await click('[data-act=toHome]');
      await until('#overview', 20000);
      const n = (s) => Number(($(s)?.innerText || '').trim());
      return { tab: $('[data-htab].on')?.dataset.htab, first: $('[data-htab]')?.dataset.htab,
        done: n('[data-state=done] b'), progress: n('[data-state=progress] b'), ready: n('[data-state=ready] b'), waiting: n('[data-state=waiting] b'),
        you: $('[data-fig=you]').innerText, say: $('#ovSay').innerText, needs: $$('#ovNeeds .ovli').length, kpis: $$('#ovMeasures .ovm').length, latest: $$('#ovLatest .ovli').length };`);
    const want = overview(ROOT);
    ok(o1.first === 'overview' && o1.tab === 'overview', 'O1 Home opens on Overview, the first tab');
    ok(o1.done === want.backlog.done && o1.progress === want.backlog.progress && o1.ready === want.backlog.ready && o1.waiting === want.backlog.waiting,
      `O2 the page's backlog tiles equal overview.mjs on the same repo (${o1.done} done, ${o1.progress} in the sprint, ${o1.ready} ready, ${o1.waiting} waiting)`);
    ok(o1.needs === want.needs.length && o1.kpis === Math.min(4, want.kpis.length) && o1.latest === want.latest.length && o1.say.includes(want.happened[0]),
      `O3 needs you (${o1.needs}), worst measures (${o1.kpis}), latest (${o1.latest}) and the first sentence are the records' own`);
    ok(want.figures.yourMinutes !== null || /not measured yet/.test(o1.you), 'O4 your time with nothing recorded reads "not measured yet"');
    // Screenshots: the whole Overview at 1440 and at 390 (a phone). Kept under plugin/app/test/runs/ (git-ignored).
    const dir = keep ? path.join(base, 'shots') : path.join(HERE, 'runs', new Date().toISOString().slice(0, 10));
    mkdirSync(dir, { recursive: true });
    for (const [w, name] of [[1440, 'overview-desktop'], [390, 'overview-phone']]) {
      await b.viewport(w, 900, w < 500); await wait(400);
      const h = await run(b, `const m=$('.main'); return document.documentElement.scrollHeight - m.clientHeight + m.scrollHeight;`);
      await b.viewport(w, Math.min(h, 6000), w < 500); await wait(400);
      const wide = await run(b, `return document.documentElement.scrollWidth;`);
      const over = wide > w + 1 ? await run(b, `return $$('body *').filter(e=>e.getBoundingClientRect().right>${w}+1&&!e.closest('.htabs')).slice(0,6).map(e=>e.tagName+'.'+e.className);`) : [];
      await b.screenshot(path.join(dir, `${name}.png`));
      ok(wide <= w + 1, `O5 ${name}: the page fits ${w} px wide with no sideways scroll (${wide} px${over.length ? ': ' + over.join(' ') : ''}); screenshot ${path.relative(ROOT, path.join(dir, name + '.png'))}`);
    }
    await b.viewport(0, 0);
  }

  // ── B: Build (Sprint 6, S6-4): one item to a pushed work/<id> and a pull request ──
  {
    const gym = practiceRepo(path.join(base, 'work'), 'gym');
    const open = (repo) => `
      await click('[data-go=existing]');
      $('#folder').value=${JSON.stringify(repo)};
      await click('[data-act=check]');
      await until(()=>$('[data-act=toHome]')||$('[data-htab]'));
      if ($('[data-act=toHome]')) await click('[data-act=toHome]');
      await click('[data-htab=build]');
      window.confirm = () => true;
      await until(()=>$('#wready') && $('#witems'), 20000);`;
    await b.goto(server.url); await wait(300);
    const b1 = await run(b, `${open(gym.d)}
      const row = (id) => $('[data-wrow=' + id + ']');
      await click('[data-wsel=B1]');
      return { ready: $('#wready').innerText, b1: !!$('[data-wrow=B1] [data-wact=start][data-wid=B1]:not([disabled])'), h1: row('H1')?.innerText || '' };`);
    await shot('build-list');
    ok(/Ready to build/i.test(b1.ready) && b1.b1 && /not confirmed yet/.test(b1.h1), 'B1 the Work tab: ready is green, B1 opened has Build, H1\'s card says why the loop won\'t take it');
    gym.mode('slow');
    const b2 = await run(b, `
      await click('[data-wrow=B1] [data-wact=start][data-wid=B1]');   // H47: Build sits inside the open card
      await until(()=>$('#wbuild') && /Building/i.test($('#wbuild').innerText) && $('#wsteps .st.doing'), 20000);
      const live = $('#wbuild').innerText;
      // typing while it builds: the 1.2 s poll redraws the page; the field keeps focus, caret and text
      if (!$('#chat')) await click('.ro [data-act=chatToggle]');
      const f = await until(()=>$('#chatq')||$('#apikey')), fid = f.id;
      f.focus(); f.value = 'half a wor'; f.dispatchEvent(new Event('input',{bubbles:true})); f.setSelectionRange(4, 4);
      const t0 = Date.now(); while (Date.now()-t0 < 4000) { if (!$('#wsteps .st.doing')) break; await W(100); }
      const g = document.activeElement, typing = { fid, held: g?.id === fid, caret: g?.selectionStart, val: g?.value, stillBuilding: !!$('#wsteps .st.doing') };
      g?.blur();
      await until(()=>$('#wpr a'), 120000);
      return { typing, live, end: $('#wbuild').innerText, pr: $('#wpr a').href, steps: $$('#wsteps tr').map((r)=>r.innerText.replace(/\\s+/g,' ')) , label: $('[data-wrow=B1]').innerText };`);
    await shot('build-green');
    const order = ['making a separate copy', 'getting the copy ready', 'writing the test', 'test is red', 'building (attempt 1', 'checking', 'reviewing', 'landing on work/B1', 'checking the result', 'pushing work/B1', 'opening the pull request'];
    const ix = order.map((o) => b2.steps.findIndex((t) => t.includes(o)));
    ok(/Building/i.test(b2.live) && /Stop/.test(b2.live), 'B2 pressing Build shows the steps live, with Stop');
    ok(b2.typing.held && b2.typing.caret === 4 && b2.typing.val === 'half a wor',
      `B2 typing in the chat (#${b2.typing.fid}) while it builds: the redraws keep focus, caret and text (${JSON.stringify(b2.typing)})`);
    ok(/green/i.test(b2.label) && /checks are green/i.test(b2.end) && b2.pr === 'https://github.com/acme/shop/pull/7' && ix.every((x, i) => x >= 0 && (i === 0 || x > ix[i - 1])) && gym.onRemote('work/B1'),
      `B3 it ends green: ${b2.steps.length} steps in order, work/B1 pushed, the pull request linked`);
    gym.mode('sleep');
    const b4 = await run(b, `
      await click('[data-wsel=B2]');
      // H47: B1 stays open above with its own build; B2's build is the one inside B2's card
      const wb = (s = '') => $('[data-wrow=B2] #wbuild' + (s ? ' ' + s : ''));
      await click('[data-wrow=B2] [data-wact=start][data-wid=B2]');
      await until(()=>wb('#wsteps') && /writing the test/.test(wb('#wsteps').innerText), 30000);
      await click('[data-wrow=B2] #wbuild [data-wact=stop]');
      await until(()=>wb('[data-wact=resume]'), 20000);
      const stopped = wb().innerText;
      await click('[data-wrow=B2] #wbuild [data-wact=discard]');
      await until(()=>!wb() && $('[data-wrow=B2] [data-wact=start][data-wid=B2]') && $('[data-wblock=backlog] [data-wrow=B2]'), 20000);
      return { stopped };`);
    await shot('build-thrown-away');
    ok(/stopped/i.test(b4.stopped) && /Throw away/i.test(b4.stopped) && !gym.onRemote('work/B2') && !sh(gym.d, 'rev-parse', '--verify', '--quiet', 'work/B2').stdout,
      'B4 Stop on B2 offers Resume and Throw away; Throw away removes it and Build is back');
    // B6 the board (H28, Kimmo 2026-12-11): one stack, top block, Backlog, Done (collapsed); B1's pull request read from
    // gh keeps it in the top block's Now area, tagged in review, green with its PR; at 1440 and 390, no sideways scroll.
    gh.prs([{ number: 7, headRefName: 'work/B1', title: 'B1 Show free seats in a class (I1)', url: 'https://github.com/acme/shop/pull/7', isDraft: false }]);
    mkdirSync(path.join(gym.d, 'loop/sprints/01'), { recursive: true });   // the sprint block is read from the repo's own plan
    writeFileSync(path.join(gym.d, 'loop/sprints/01/plan.md'), '# Sprint 1 plan\n\nconfirmedBy: owner\n\n## Sprint goal\n\n**Ship the shop basics.**\n\n| Id | Card | Item |\n|---|---|---|\n| S1-1 | B1 | **Free seats.** | must |\n| S1-2 | B2 | **Second thing.** | must |\n');
    const b6 = await run(b, `
      await click('[data-wact=refresh]');
      await until(()=>/PR 7/.test($('[data-wblock=top] [data-wrow=B1]')?.innerText || ''), 20000);
      $$('.wcard.open').forEach((c)=>{ if (c.dataset.wrow !== 'B1') c.click(); }); await W(200);   // H47: fold the others, to compare folded heights
      const blk = (k) => $$('[data-wblock=' + k + '] [data-wrow]').map((c)=>c.dataset.wrow).join(',');
      const order = $$('[data-wblock]').map((e)=>e.dataset.wblock).join(' ');
      const lines = $$('[data-wblock=backlog] [data-wrow], #wsprint [data-wrow]').map((c)=>c.offsetHeight);
      return { sprint: $('#wsprint')?.innerText || '', order, oneCol: !$('[data-wcol]') && !$('.wtabs'), same: new Set(lines).size <= 1, backlog: blk('backlog'), top: blk('top'), done: blk('done'), pile: $('#wdone').innerText, b1: $('[data-wblock=top] [data-wrow=B1]').innerText };`);
    const bdir = keep ? path.join(base, 'shots') : path.join(HERE, 'runs', new Date().toISOString().slice(0, 10));
    mkdirSync(bdir, { recursive: true });
    const fits = [];
    for (const [w, name] of [[1440, 'board-desktop'], [390, 'board-phone']]) {
      await b.viewport(w, 900, w < 500); await wait(400);
      const h = await run(b, `const m=$('.main'); return document.documentElement.scrollHeight - m.clientHeight + m.scrollHeight;`);
      await b.viewport(w, Math.min(h, 6000), w < 500); await wait(400);
      const wide = await run(b, `return document.documentElement.scrollWidth;`);
      await b.screenshot(path.join(bdir, `${name}.png`));
      fits.push(`${name} ${wide}px`); if (wide > w + 1) fits.push('TOO WIDE');
    }
    ok(/Sprint 1 plan/i.test(b6.sprint) && /Ship the shop basics/.test(b6.sprint) && /B1/.test(b6.sprint) && /B2/.test(b6.sprint) && !/S1-1/.test(b6.sprint), `B6b the sprint block is above the board, from the repo's own plan: ${b6.sprint.replace(/\s+/g, ' ').slice(0, 120)}`);
    await b.viewport(0, 0);
    ok(b6.order === 'top backlog done' && b6.oneCol && b6.same && b6.top.split(',')[0] === 'B1' && b6.top.split(',').includes('B2') && /in review/i.test(b6.b1) && /green/i.test(b6.b1) && /PR 7/.test(b6.b1) && /Done \(0\)/.test(b6.pile) && b6.done === '' && b6.backlog.split(',').includes('H1') && !b6.backlog.split(',').includes('B2') && !fits.includes('TOO WIDE'),
      `B6 the board is one stack (${b6.order}), no second column: B1 in the top block's Now (in review, green, PR 7) once gh lists it, B2 a card in the sprint block and not in Backlog as well (H47), H1 a card in Backlog, all one folded height, Done (0) collapsed; fits at 1440 and 390 (${fits.join(', ')}); screenshots board-desktop, board-phone`);
    // B6c (Kimmo, 2026-12-25/26): a folded card shows its main action; a card closed or merged elsewhere is not an
    // error and offers Throw away, never Merge now, folded and open.
    const b6c1 = await run(b, `
      const c = $('[data-wrow=B2]'); if (c.classList.contains('open')) { c.click(); await W(200); }
      return { build: !!$('[data-wrow=B2]:not(.open) .wst [data-wact=start]') };`);
    gh.prs([]); sh(gym.d, 'push', '-q', 'origin', '--delete', 'work/B1');
    const b6c = await run(b, `
      await click('[data-wact=refresh]');
      await until(()=>/closed/i.test($('[data-wrow=B1] .wst')?.innerText || ''), 20000);
      const c = $('[data-wrow=B1]'); if (c.classList.contains('open')) { c.click(); await W(200); }
      const f = $('[data-wrow=B1]'), tag = f.querySelector('.wst .wtag');
      const folded = { red: f.classList.contains('warn') || tag.classList.contains('o') || !!f.querySelector('.wst .hot'), discard: !!f.querySelector('.wst [data-wact=discard]'), merge: !!f.querySelector('[data-wact=merge]') };
      await click('[data-wsel=B1]'); await until(()=>$('[data-wrow=B1].open'), 5000);
      const o = $('[data-wrow=B1]');
      return { folded, open: { discard: !!o.querySelector('#wbuild [data-wact=discard]'), merge: !!o.querySelector('[data-wact=merge]') } };`);
    ok(b6c1.build && !b6c.folded.red && b6c.folded.discard && !b6c.folded.merge && b6c.open.discard && !b6c.open.merge,
      `B6c a folded ready card shows Build; B1 closed elsewhere reads neutral and offers Throw away, not Merge now, folded and open (${JSON.stringify({ b6c1, b6c })})`);
    gh.prs([]);
    const nr = practiceRepo(path.join(base, 'work'), 'gym-not-ready', { carry: false });
    await b.goto(server.url); await wait(300);
    const b5 = await run(b, `${open(nr.d)}
      await click('[data-wsel=B1]');
      return { ready: $('#wready').innerText, off: !!$('[data-wrow=B1] [data-wact=start][data-wid=B1][disabled]') };`);
    await shot('build-not-ready');
    ok(/Not ready: 1 thing/i.test(b5.ready) && /local\.env is missing/.test(b5.ready) && b5.off, 'B5 a repo that isn\'t ready says what to fix, and Build is off');
  }

  // ── R: recent projects ──
  await b.goto(server.url); await wait(300);
  const r = await run(b, `await until(()=>text().includes('Recent projects')); return text();`);
  await shot('welcome-recent');
  ok(r.includes('botski') && r.includes('shop-api'), 'R1 Welcome lists both projects');

  ok(b.errors.length === 0, `E no page errors${b.errors.length ? ': ' + b.errors.join(' | ') : ''}`);
} catch (e) {
  console.log('runner error: ' + (e.stack || e.message));
  process.exitCode = 3;
} finally {
  try { server?.proc.kill(); } catch {}
  try { await b?.close(); } catch {}
  if (!keep) rmSync(base, { recursive: true, force: true });
}
if (process.exitCode !== 3) {
  console.log(fails.length ? `app e2e: ${fails.length} red` : 'app e2e: all green');
  process.exitCode = fails.length ? 1 : 0;
}
// L16 (Sprint 4 retro): a test that runs outside the sandbox leaves its result where a gate can read it.
writeFileSync(path.join(HERE, '.last-e2e.json'), JSON.stringify({ rev: sh(ROOT, 'rev-parse', 'HEAD').stdout.trim(), dirty: sh(ROOT, 'status', '--porcelain', '--', 'plugin/app').stdout.trim().split('\n').filter(Boolean).length, exit: process.exitCode, red: fails, at: new Date().toISOString() }, null, 2) + '\n');
