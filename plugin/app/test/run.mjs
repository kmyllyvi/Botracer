#!/usr/bin/env node
// IN-9a's check: node plugin/app/test/run.mjs
// Tests the app's logic (lib.mjs) on throwaway folders, with no port and no browser:
//   A  folder check: missing, a plain folder (not git), an empty git repo, a dirty repo with code,
//      one with a harness already installed
//   B  Start fresh: creates the folder and git-inits it; refuses an existing folder and a bad name
//   C  setup answers → pre-ticks (unattended → Alerts needed; level 2 → workflow; Slack → backlog item)
//   D  Confirm: blocked without an owner and while a needed part is off with no waiver; with them,
//      the file passes harness/bin/modules.mjs --choices and nothing else in the target changes
//   E  app state lives under BOTRACER_APP_HOME, never in the repo
//   G  the chat's rules without calling Claude: the prompt, the repo fingerprint, the key check
//   I  Install (S7): the prompt, refused without choices.json, a fake run with a question, Stop
//   H  Home (S9, Q55): read from the repo's generated files, Refresh runs its own scripts, Explain's prompt
//   W  Workflows (Q57): the designer page served for a repo, project.botracer read, saved whole, conflicts refused
//   L  Look around (Q58): the routes and parts from map.json, three first, no folder
//   O  Overview (CONSOLE-3): each figure equals a count taken a second way; no records reads "not measured yet"
// Exit: 0 pass, 1 a check failed, 3 runner error.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-app-test-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const L = await import('../lib.mjs');

const fails = [];
const ok = (cond, msg) => { console.log(`${cond ? 'green' : 'RED  '} ${msg}`); if (!cond) fails.push(msg); };
const sh = (cwd, ...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' });
const gitRepo = (p) => { mkdirSync(p, { recursive: true }); sh(p, 'init', '-q'); sh(p, 'config', 'user.email', 't@example.com'); sh(p, 'config', 'user.name', 't'); };
const snapshot = (dir) => { const out = {}; const walk = (d) => { for (const f of readdirSync(d)) { if (f === '.git') continue; const p = path.join(d, f); if (statSync(p).isDirectory()) walk(p); else out[path.relative(dir, p)] = createHash('sha1').update(readFileSync(p)).digest('hex'); } }; walk(dir); return out; };
const later = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

try {
  // A — folder check
  const missing = L.checkFolder(path.join(base, 'nope'));
  ok(missing.exists === false, 'A1 a missing folder is reported as missing');
  const plain = path.join(base, 'plain'); mkdirSync(plain); writeFileSync(path.join(plain, 'notes.txt'), 'x');
  const p = L.checkFolder(plain);
  ok(p.git === false && p.files === 1 && p.mode === 'brownfield', 'A2 a plain folder: not under git, 1 file, existing code');
  const empty = path.join(base, 'empty'); gitRepo(empty);
  const e = L.checkFolder(empty);
  ok(e.git === true && e.empty === true && e.mode === 'greenfield' && e.dirty.length === 0, 'A3 an empty git repo: greenfield, clean');
  const shop = path.join(base, 'shop'); gitRepo(shop);
  mkdirSync(path.join(shop, 'src')); mkdirSync(path.join(shop, '.github', 'workflows'), { recursive: true });
  writeFileSync(path.join(shop, 'package.json'), '{"name":"shop"}'); writeFileSync(path.join(shop, 'src', 'a.ts'), 'export {}');
  writeFileSync(path.join(shop, '.github', 'workflows', 'ci.yml'), 'on: push');
  sh(shop, 'add', '.'); sh(shop, 'commit', '-qm', 'init');
  writeFileSync(path.join(shop, 'src', 'a.ts'), 'export const x = 1');
  const s = L.checkFolder(shop);
  ok(s.git && s.files === 3 && s.dirty.length === 1 && s.dirty[0] === 'src/a.ts', 'A4 a repo with code: 3 files tracked, 1 uncommitted change named');
  ok(s.ci === true && s.signals.includes('package.json') && s.harness === null, 'A5 it sees CI and package.json, and no harness');
  const fresh = path.join(base, 'fresh'); gitRepo(fresh); writeFileSync(path.join(fresh, 'package.json'), '{}');
  const fr = L.checkFolder(fresh);
  ok(fr.files === 1 && fr.empty === false && fr.mode === 'brownfield', 'A7 a new repo with files but no commit is not empty (counts untracked files)');
  ok(fr.nested === false, 'A8 a repo at its own root is not reported as nested (symlinked temp dirs included)');
  const done = path.join(base, 'done'); gitRepo(done); mkdirSync(path.join(done, 'harness')); writeFileSync(path.join(done, 'harness', 'RUNBOOK.md'), '# r');
  ok(L.checkFolder(done).harness === 'installed', 'A6 a repo with harness/RUNBOOK.md is reported as installed (goes to the project home)');

  // B — Start fresh
  const c = L.createProject(base, 'field-notes');
  ok(c.ok && existsSync(path.join(base, 'field-notes', '.git')), 'B1 Start fresh creates the folder and runs git init');
  ok(readdirSync(path.join(base, 'field-notes')).join() === '.git', 'B2 and writes nothing else into it');
  ok(!L.createProject(base, 'field-notes').ok, 'B3 it refuses a folder that already exists');
  ok(!L.createProject(base, '../escape').ok && !L.createProject(base, '').ok, 'B4 it refuses a name with a path in it, or none');
  const miss = L.createProject(path.join(base, 'projects'), 'botski');
  ok(!miss.ok && miss.code === 'noParent' && !existsSync(path.join(base, 'projects')), 'B6 a missing parent folder is reported, and nothing is created');
  ok(L.createProject(path.join(base, 'projects'), 'botski', { makeParent: true }).ok && existsSync(path.join(base, 'projects', 'botski', '.git')), 'B7 "create it too" makes the parent and the project');
  ok(L.gitInit(plain).ok && L.checkFolder(plain).git === true, 'B5 git init on a plain folder, when asked');

  // C — setup → pre-ticks
  const pre = L.pretick({ unattended: 'yes', level: 2, talk: 'slack', tracker: 'Sentry' }, { ci: true });
  ok(['backlog', 'pm', 'dev', 'reviewer', 'kpis', 'alerts', 'workflow', 'tracker', 'report', 'ci'].every((x) => pre.on.includes(x)), 'C1 unattended + level 2 + Slack + Sentry + CI → Essentials, Alerts, workflow, tracker, report, CI');
  ok(pre.rows.join() === 'F,G' && pre.later.join() === 'slack', 'C2 rows F and G fire; Slack is offered as a backlog item');
  const quiet = L.pretick({ unattended: 'no', level: 1, talk: 'none', tracker: 'none' });
  ok(!quiet.on.includes('alerts') && !quiet.on.includes('workflow') && quiet.rows.length === 0, 'C3 nothing unattended, level 1, no channel → no Alerts, no workflow, no rows');
  ok(L.pretick({ unattended: 'idk' }).rows.join() === 'F,G', 'C4 "I don\'t know" about unattended runs keeps Watch needed');

  // D — Confirm
  const before = snapshot(shop);
  const setup = { unattended: 'yes', level: 2, talk: 'slack', tracker: 'Sentry', review: 'human', backlog: 'file', team: '3-5' };
  const rows = ['F', 'G'];
  const noOwner = L.buildChoices({ mode: 'brownfield', owner: '', setup, picks: { on: pre.on }, rows });
  ok(!L.writeChoices(shop, noOwner, rows).ok, 'D1 no owner named → nothing written');
  const noAlerts = L.buildChoices({ mode: 'brownfield', owner: 'Robin', setup, picks: { on: pre.on.filter((x) => !['alerts', 'tracker', 'triage', 'report'].includes(x)) }, rows });
  ok(L.blockers(noAlerts, rows).some((b) => b.startsWith('Alerts')), 'D2 Alerts off on an unattended repo with no waiver → blocked');
  const pastWaiver = L.buildChoices({ mode: 'brownfield', owner: 'Robin', setup, picks: { on: pre.on.filter((x) => !['alerts', 'tracker', 'triage', 'report'].includes(x)), waivers: { alerts: { by: 'Robin', reason: 'Fly pages us', revisit: '2020-01-01' } } }, rows });
  ok(L.blockers(pastWaiver, rows).length === 1, 'D3 a waiver with a past date still blocks');
  ok(!existsSync(path.join(shop, 'harness')), 'D4 nothing was written while blocked');
  const good = L.buildChoices({ mode: 'brownfield', owner: 'Robin', setup, picks: { on: pre.on, later: ['slack', 'blackbox'] }, rows });
  const w = L.writeChoices(shop, good, rows);
  ok(w.ok, 'D5 owner named, Alerts on → harness/choices.json written' + (w.ok ? '' : ': ' + w.out));
  const r = spawnSync(process.execPath, [path.join(L.ROOT, 'harness/bin/modules.mjs'), '--choices', path.join(shop, 'harness/choices.json')], { encoding: 'utf8' });
  ok(r.status === 0, 'D6 the written file passes modules.mjs --choices');
  const ch = JSON.parse(readFileSync(path.join(shop, 'harness/choices.json'), 'utf8'));
  ok(!ch.modules.intake.slack.backlogItem && ch.modules.intake.slack.on === pre.on.includes('slack') && !ch.modules.qa.blackbox.backlogItem, 'D7 with every part built, a "later" pick makes no backlog item: Slack is a normal card, on only when ticked');
  ok(ch.modules.build.workflow.paused === true && ch.modules.build.reviewer.humanGate === true && ch.modules.watch.alerts.route === 'slack', 'D8 setup lands in the file: workflow paused, human review gate, alerts to Slack');
  {   // 2026-12-16 (Kimmo: installs get "Same as Botracer"): "I don't know" takes No, and only an explicit Yes keeps a person
    const pick = (review) => L.buildChoices({ mode: 'brownfield', owner: 'Robin', setup: { ...setup, review }, picks: { on: pre.on, later: [] }, rows }).modules.build.reviewer.humanGate;
    ok(pick('idk') === false && pick('agent') === false && pick('human') === true, 'D8b "I don\'t know" and No leave no person gate; only Yes keeps one');
  }
  const after = snapshot(shop);
  const changed = Object.keys({ ...before, ...after }).filter((f) => before[f] !== after[f]);
  ok(changed.join() === 'harness/choices.json', 'D9 nothing else in the target changed (' + changed.join(', ') + ')');
  const waived = L.buildChoices({ mode: 'brownfield', owner: 'Robin', setup, picks: { on: pre.on.filter((x) => !['alerts', 'tracker', 'triage', 'report'].includes(x)), waivers: { alerts: { by: 'Robin', reason: 'Fly pages us', revisit: later(30) } } }, rows });
  ok(L.blockers(waived, rows).length === 0 && L.checkChoices(waived).ok, 'D10 Alerts left out with who, why and a later date → allowed, and the file passes the check');

  // R — who reviews (Q49): the review is needed, who does it is the owner's pick
  ok(ch.modules.build.reviewer.tool === 'botracer' && ch.modules.build.reviewer.playbook === true && !ch.modules.build.reviewer.reviewMd, 'R1 no pick → Botracer\'s reviewer, playbook written, no REVIEW.md');
  const level1 = pre.on.filter((x) => x !== 'workflow');
  const ship = L.buildChoices({ mode: 'brownfield', owner: 'Robin', setup: { ...setup, level: 1, reviewBy: 'claude-ship' }, picks: { on: level1 }, rows }).modules.build.reviewer;
  ok(ship.tool === 'claude-ship' && ship.reviewMd === true && ship.playbook === false, 'R2 Claude Ship, workflow off → REVIEW.md, no reviewer playbook');
  const shipLoop = L.buildChoices({ mode: 'brownfield', owner: 'Robin', setup: { ...setup, reviewBy: 'claude-ship' }, picks: { on: pre.on }, rows }).modules.build.reviewer;
  ok(shipLoop.reviewMd === true && shipLoop.playbook === true, 'R3 Claude Ship with the dev session workflow on → both: the loop reviews before any PR exists');
  const own = L.buildChoices({ mode: 'brownfield', owner: 'Robin', setup: { ...setup, level: 1, reviewBy: 'own' }, picks: { on: level1 }, rows });
  ok(own.modules.build.reviewer.tool === 'own' && !own.modules.build.reviewer.reviewMd && own.modules.build.reviewer.playbook === false && !('by' in own.modules.build.reviewer) && own.setup.reviewBy === 'own' && L.checkChoices(own).ok, 'R4 your own PR review → names nobody, writes nothing more; the file passes the check');
  ok(L.buildChoices({ mode: 'brownfield', owner: 'Robin', setup: { ...setup, reviewBy: 'made-up' }, picks: { on: pre.on }, rows }).modules.build.reviewer.tool === 'botracer', 'R5 an unknown pick falls back to Botracer\'s reviewer');
  const noReview = L.buildChoices({ mode: 'brownfield', owner: 'Robin', setup, picks: { on: pre.on.filter((x) => !['reviewer', 'workflow'].includes(x)) }, rows: [] });
  ok(L.blockers(noReview, []).some((b) => b.startsWith('Reviewer is needed')), 'R6 Reviewer off with no waiver → blocked, even when nothing runs unattended');
  const reviewWaived = L.buildChoices({ mode: 'brownfield', owner: 'Robin', setup, picks: { on: pre.on.filter((x) => !['reviewer', 'workflow'].includes(x)), waivers: { reviewer: { by: 'Robin', reason: 'pair programming on every change', revisit: later(30) } } }, rows: [] });
  ok(L.blockers(reviewWaived, []).length === 0 && L.checkChoices(reviewWaived).ok, 'R7 Reviewer left out with who, why and a later date → allowed');

  // E — app state
  L.saveSetup(shop, setup);
  ok(L.loadSetup(shop)?.talk === 'slack' && existsSync(path.join(process.env.BOTRACER_APP_HOME, 'projects.json')), 'E1 setup answers are kept in the app\'s own folder');
  ok(!readdirSync(path.join(shop, 'harness')).some((f) => f !== 'choices.json'), 'E2 and not in the repo');
  ok(L.recent().some((x) => x.name === 'shop' && x.stage === 'confirmed') && L.recent().some((x) => x.name === 'field-notes'), 'E3 recent projects lists both, with their stage');

  // G — the chat's rules, without calling Claude (the live run is test/e2e-chat.mjs)
  let C = null;
  process.env.BOTRACER_SUBSCRIPTION = 'on';   // the suite tests the subscription path; the SG cases test the staged default
  try { C = await import('../chat.mjs'); } catch (err) { console.log('skip  G the chat needs `npm install` in plugin/app (' + err.message.split('\n')[0] + ')'); }
  if (C) {
    const sp = C._internal.systemPrompt('~/shop');
    const builtIds = L.manifests().flatMap((m) => m.cards).filter((c) => c.state === 'v1').map((c) => c.id);
    ok(builtIds.every((id) => sp.includes(`- ${id} · `)) && !/coming; cannot be installed yet/.test(sp), 'G1 the prompt carries every built part, and none is marked coming');
    ok(/never invent a number/.test(sp) && /You can only read/.test(sp) && /nothing changes until they press it/.test(sp), 'G2 the prompt says: read only, suggest only, no invented prices');
    const spa = C._internal.systemPrompt('~/shop', true);
    ok(/work like Claude Code/.test(spa) && /never push to develop, main or master, and never merge into main or master/.test(spa) && !/You can only read/.test(spa) && /nothing changes until they press it/.test(spa), 'G2b with a project open the prompt lets it act inside the repo, keeps the harness rules and the setup cards');
    const f0 = C.fingerprint(shop), f0b = C.fingerprint(shop);
    writeFileSync(path.join(shop, 'src/a.ts'), readFileSync(path.join(shop, 'src/a.ts'), 'utf8') + '\n// edit');
    const f1 = C.fingerprint(shop);
    writeFileSync(path.join(shop, 'new-untracked.txt'), 'x');
    const f2 = C.fingerprint(shop);
    rmSync(path.join(shop, 'new-untracked.txt'));
    ok(f0 === f0b && f0 !== f1 && f1 !== f2 && f2 !== C.fingerprint(shop) && f1 === C.fingerprint(shop), 'G3 the repo fingerprint holds still, and changes on an edit, a new file and a removed file');
    ok(C.setKey('nope').ok === false && C.setKey('sk-ant-' + 'x'.repeat(30)).via === 'key' && C.setKey(null).ok, 'G4 a key must look like sk-ant-…; set and cleared in memory');
    ok(C.ask({ path: shop, kind: 'ask', question: '  ' }).ok === false, 'G5 an empty question is refused before any call');
    { C.setKey('sk-ant-' + 'y'.repeat(30));
      const k = C.choose('key'), sub = C.choose('subscription'), bad = C.choose('both'), back = C.choose('key');
      ok(k.via === 'key' && sub.use === 'subscription' && sub.via !== 'key' && sub.via !== 'env' && bad.ok === false && back.via === 'key'
        && existsSync(path.join(process.env.BOTRACER_APP_HOME, 'claude-use.json')) && C.status().use === 'key',
        'G6 subscription or API key: switches both ways, kept in the app folder, a key never used on the subscription');
      C.setKey(null); }
    // T — the to-do list and the steps (Sprint 9, S9-1, E11-4): what Claude is doing, without calling Claude
    { const { applyBlock } = C._internal; const repoT = '/tmp/shop';
      const t = { steps: [], todos: [] };
      applyBlock(t, { type: 'tool_use', name: 'TodoWrite', input: { todos: [{ content: 'Read the plan', status: 'in_progress', activeForm: 'Reading the plan' }, { content: 'Change notes.txt', status: 'pending' }, { content: 'Run the checks', status: 'pending' }] } }, repoT);
      const first = JSON.stringify(t.todos);
      applyBlock(t, { type: 'tool_use', name: 'TodoWrite', input: { todos: [{ content: 'Read the plan', status: 'completed' }, { content: 'Change notes.txt', status: 'in_progress' }, { content: 'Run the checks', status: 'pending' }] } }, repoT);
      ok(JSON.parse(first).map((x) => x.state).join() === 'now,todo,todo' && t.todos.map((x) => x.state).join() === 'done,now,todo' && t.todos[0].text === 'Read the plan',
        'T1 a to-do list replaces the last one each time, and each item is done, now or todo');
      const t0 = { steps: [], todos: [] };
      applyBlock(t0, { type: 'tool_use', name: 'mcp__botracer__set_todos', input: { todos: [{ content: 'Write notes.txt', status: 'in_progress' }, { content: 'Say so', status: 'pending' }] } }, repoT);
      ok(t0.todos.map((x) => x.state).join() === 'now,todo' && t0.steps.length === 0, 'T1b the app\'s own set_todos tool (the real Claude has no TodoWrite) fills the same list, and is not a step line');
      applyBlock(t, { type: 'tool_use', name: 'Read', input: { file_path: '/tmp/shop/loop/plan.md' } }, repoT);
      applyBlock(t, { type: 'tool_use', name: 'Edit', input: { file_path: '/tmp/shop/notes.txt' } }, repoT);
      applyBlock(t, { type: 'tool_use', name: 'Bash', input: { command: 'node harness/bin/check.mjs --all' } }, repoT);
      applyBlock(t, { type: 'tool_use', name: 'WebFetch', input: { url: 'https://example.com/a/b' } }, repoT);
      applyBlock(t, { type: 'tool_use', name: 'Skill', input: { skill: 'pm' } }, repoT);
      ok(t.steps.join(' | ') === 'read loop/plan.md | changed notes.txt | ran node harness/bin/check.mjs --all | fetched example.com | used the pm skill',
        `T2 steps say what Claude read, changed and ran, a page it fetched and a skill it used (${t.steps.join(' | ')})`);
      const t2 = { steps: [], todos: [] };
      applyBlock(t2, { type: 'tool_use', name: 'TodoWrite', input: { todos: 'nope' } }, repoT);
      applyBlock(t2, { type: 'tool_use', name: 'TodoWrite', input: { todos: [{ content: '', status: 'pending' }, { content: 'x'.repeat(500), status: 'weird' }, ...Array.from({ length: 60 }, (_, i) => ({ content: 'n' + i, status: 'pending' }))] } }, repoT);
      applyBlock(t2, { type: 'tool_use', name: 'Bash', input: { command: 'echo ' + 'y'.repeat(500) } }, repoT);
      applyBlock(t2, { type: 'tool_use', name: 'Bash', input: { command: 'API_KEY=abc123 curl -H sk-ant-abcdefghijk x' } }, repoT);
      ok(t2.steps.at(-1) === 'ran API_KEY=… curl -H sk-… x', `T4 a key typed in a command is not shown (${t2.steps.at(-1)})`);
      ok(t2.todos.length === 30 && t2.todos[0].text.length === 200 && t2.todos[0].state === 'todo' && t2.steps[0].length <= 120,
        'T3 a bad list is ignored, empty items dropped, an odd status is a todo, long text cut, at most 30 items, a command cut at 100');
    }
    // SG — the staged subscription sign-in (Kimmo, 2026-12-07; H19): shown to everyone, working only where this Mac's setting is on
    { const sgHome = process.env.BOTRACER_APP_HOME; const keep = process.env.BOTRACER_SUBSCRIPTION; const prevFake = process.env.BOTRACER_CHAT_FAKE; delete process.env.BOTRACER_CHAT_FAKE;
      const setFile = (v) => { if (v === null) { try { rmSync(path.join(sgHome, 'settings.json')); } catch { /* none */ } } else writeFileSync(path.join(sgHome, 'settings.json'), JSON.stringify({ subscription: v })); };
      const envKey = process.env.ANTHROPIC_API_KEY; delete process.env.ANTHROPIC_API_KEY;   // a key in the shell (a Terminal push) would count as "a key" in SG7-SG8
      delete process.env.BOTRACER_SUBSCRIPTION; setFile(null);
      ok(C.subscriptionMode() === 'coming', 'SG1 with no setting the subscription sign-in is "coming": the public default');
      setFile('on'); ok(C.subscriptionMode() === 'on', 'SG2 the setting file in the app folder turns it on for this Mac');
      process.env.BOTRACER_SUBSCRIPTION = 'coming'; ok(C.subscriptionMode() === 'coming', 'SG3 the environment overrides the file, in either direction'); delete process.env.BOTRACER_SUBSCRIPTION;
      setFile('nonsense'); ok(C.subscriptionMode() === 'coming', 'SG4 a value that is not on or coming counts as coming');
      setFile('coming');
      const sc = C.status(), ch = C.choose('subscription');
      ok(sc.subscriptionMode === 'coming' && sc.use === 'key' && sc.have.subscription === null && sc.via !== 'claudeCode', 'SG5 while coming: the status says so, uses the key, and never reports the Claude Code login');
      ok(!ch.ok && /coming/.test(ch.error || ''), 'SG6 while coming: choosing the subscription is refused, with the reason');
      C.setKey('sk-ant-' + 'g'.repeat(30)); const withKey = C.status();
      ok(withKey.connected === true && withKey.via === 'key' && withKey.subscriptionMode === 'coming', 'SG7 while coming: the API key still connects the chat');
      C.setKey(null);
      ok(C.status().connected === false, 'SG8 while coming and with no key: not connected, even if this Mac has a Claude Code login');
      if (envKey !== undefined) process.env.ANTHROPIC_API_KEY = envKey;
      setFile(null); if (keep === undefined) delete process.env.BOTRACER_SUBSCRIPTION; else process.env.BOTRACER_SUBSCRIPTION = keep; if (prevFake !== undefined) process.env.BOTRACER_CHAT_FAKE = prevFake; }
    // RC — earlier chats, clear and compact (Sprint 9, S9-2 and S9-3, E11-6 and E11-8), the stub chat, no Claude
    { const proj = path.join(base, 'chatproj'); mkdirSync(proj, { recursive: true });
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const done = async (r, n) => { for (let i = 0; i < 100; i++) { await wait(20); const k = C.chats({ path: proj }); if (turn_(r).status === 'done' && k.chats.some((c) => c.turns >= n)) return true; } return false; };
      const turn_ = (r) => C.turn(r.id);
      const prevFake = process.env.BOTRACER_CHAT_FAKE; process.env.BOTRACER_CHAT_FAKE = '1'; C.setKey('sk-ant-' + 'r'.repeat(30));
      C._internal.reset();
      ok(C.chats({ path: proj }).chats.length === 0 && !C.ask({ path: proj, kind: 'compact' }).ok && /nothing to compact/.test(C.ask({ path: proj, kind: 'compact' }).error), 'RC1 a new project has no earlier chats, and Compact with nothing said yet is refused');
      const a1 = C.ask({ path: proj, question: 'what is waiting?' }); await done(a1, 1);
      const l1 = C.chats({ path: proj }), chat1 = l1.current;
      ok(l1.chats.length === 1 && l1.chats[0].title === 'what is waiting?' && l1.chats[0].turns === 1 && l1.turns.length === 1 && l1.turns[0].text === 'You said: what is waiting?', 'RC2 a finished turn is saved into the open chat: title from the first question, its turn comes back');
      const sess1 = C._internal.session(proj)?.id; C._internal.reset();
      ok(sess1 === 'fake-' + chat1 && C._internal.session(proj)?.id === sess1, 'RC3 after the app is quit (memory cleared) the chat still remembers its Claude session, so the next turn resumes it');
      const a2 = C.ask({ path: proj, question: 'and then?' }); await done(a2, 2);
      ok(C.chats({ path: proj }).current === chat1 && C.chats({ path: proj }).chats[0].turns === 2, 'RC4 the next question continues the same chat');
      const cp = C.ask({ path: proj, kind: 'compact' }); await done(cp, 3);
      const lc = C.chats({ path: proj });
      ok(cp.ok && lc.current === chat1 && lc.turns.length === 3 && lc.turns.map((t) => !!t.old).join() === 'true,true,false' && /Compacted/.test(lc.turns[2].text) && C._internal.session(proj).id === sess1, 'RC5 Compact keeps the chat and its session, saves the compact turn, and marks the turns before it old');
      const nc = C.newChat({ path: proj }); const afterNew = C.chats({ path: proj });
      ok(nc.ok && nc.turns.length === 0 && afterNew.current === nc.id && nc.id !== chat1 && C._internal.session(proj) === null && afterNew.chats.length === 1 && afterNew.chats[0].id === chat1, 'RC6 New chat clears the thread and the session; the old chat stays in the list; the empty new one is not listed yet');
      const a3 = C.ask({ path: proj, question: 'something else' }); await done(a3, 1);
      const two = C.chats({ path: proj });
      ok(two.chats.length === 2 && two.chats[0].title === 'something else' && two.chats[0].current && C._internal.session(proj).id === 'fake-' + nc.id && sess1 !== C._internal.session(proj).id, 'RC7 the new chat gets its own title and its own session');
      const op = C.openChat({ path: proj, id: chat1 });
      ok(op.ok && op.turns.length === 3 && C.chats({ path: proj }).current === chat1 && C._internal.session(proj).id === sess1, 'RC8 opening an earlier chat brings back its turns and its session');
      ok(!C.openChat({ path: proj, id: 'nope' }).ok && !C.chats({ path: '' }).ok && !C.newChat({}).ok, 'RC9 an id that is not in the list, or no project, is refused');
      for (let i = 0; i < 34; i++) await (async () => { C.newChat({ path: proj }); const r = C.ask({ path: proj, question: 'chat ' + i }); await done(r, 1); })();
      ok(C.chats({ path: proj }).chats.length <= 30 && C.chats({ path: proj }).chats[0].title === 'chat 33', 'RC10 at most 30 chats are kept per project, the newest first');
      ok(!existsSync(path.join(proj, 'chats.json')) && existsSync(path.join(process.env.BOTRACER_APP_HOME, 'chats.json')), 'RC11 the chats are kept in the app folder, never in the repo');
      // New chat pressed again and again does not push the real history out; a corrupt or odd chats.json does not take it all down
      const keep = C.chats({ path: proj }).chats.map((c) => c.id).join(); const e1 = C.newChat({ path: proj }).id; for (let i = 0; i < 40; i++) C.newChat({ path: proj });
      ok(C.newChat({ path: proj }).id === e1 && C.chats({ path: proj }).chats.map((c) => c.id).join() === keep, 'RC12 New chat on an empty chat reuses it: 40 presses add nothing and no earlier chat is lost');
      const cf = path.join(process.env.BOTRACER_APP_HOME, 'chats.json'), good = readFileSync(cf, 'utf8');
      ok((statSync(cf).mode & 0o077) === 0, 'RC15 the chat file is readable by the owner only');
      const odd = JSON.parse(good); odd[path.resolve(proj)].chats.push({ id: 'broken' }, null, 7); writeFileSync(cf, JSON.stringify(odd));
      ok(C.chats({ path: proj }).ok && C.chats({ path: proj }).chats.length === keep.split(',').filter(Boolean).length, 'RC13 a chat entry without turns, a null and a number in the file are skipped, the rest still lists');
      writeFileSync(cf, '{ not json'); const after = C.chats({ path: proj });
      ok(after.ok && after.chats.length === 0 && existsSync(cf + '.bad') && readFileSync(cf + '.bad', 'utf8') === '{ not json', 'RC14 a chats.json that will not parse is kept as chats.json.bad and the chat starts clean, not overwritten silently');
      // a commit is refused while Claude works in the project
      const sl = C.ask({ path: proj, question: 'slow' }); await wait(120);
      const busyWhile = C.busyFor(proj); C.stop(sl.id); for (let i = 0; i < 50 && C.busyFor(proj); i++) await wait(20);
      ok(busyWhile === true && C.busyFor(proj) === false && C.busyFor('') === false, 'RC16 a project with a turn running says so (the server refuses a commit then), and stops saying so once it ends');
      C.setKey(null); if (prevFake === undefined) delete process.env.BOTRACER_CHAT_FAKE; else process.env.BOTRACER_CHAT_FAKE = prevFake; C._internal.reset();
    }
    // PM — the chat's permission mode (Sprint 9, S9-8, E11-9): fewer presses, the hard stops in every mode
    { const gr = path.join(base, 'gaterepo'); mkdirSync(gr, { recursive: true }); const gr2 = path.join(base, 'gaterepo2'); mkdirSync(gr2, { recursive: true });
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      // asks: did the rules put a card up (the turn waits on the owner) or decide on their own?
      const probe = async (mode, name, input, repo = gr) => { const t = { ask: null, stopped: false }; const p = C.gate(t, repo, true, name, input, mode); const r = await Promise.race([p, wait(40).then(() => 'waiting')]);
        if (r === 'waiting') { t.ask.resolve('deny'); await p; return { asked: true }; } return { asked: false, behavior: r.behavior }; };
      ok(C.mode({ path: gr }).mode === 'edits' && C.mode({ path: gr }).modes.join() === 'ask,edits', 'PM1 the default is Accept edits, and the modes are ask and edits (no bypass)');
      ok(C.mode({ path: gr, mode: 'ask' }).mode === 'ask' && C.mode({ path: gr2 }).mode === 'edits' && C.mode({ path: gr }).mode === 'ask', 'PM2 a mode is kept per repo: setting it on one leaves the other');
      ok(!C.mode({ path: gr, mode: 'bypass' }).ok && !C.mode({ path: gr, mode: 'auto' }).ok && C.mode({ path: gr }).mode === 'ask' && !C.mode({}).ok, 'PM3 bypass, auto and no project are refused, and the mode stays');
      ok(existsSync(path.join(process.env.BOTRACER_APP_HOME, 'modes.json')) && !existsSync(path.join(gr, 'modes.json')), 'PM4 the mode is kept in the app folder beside permissions.json, never in the repo');
      const E = { file_path: path.join(gr, 'notes.txt') };
      const a1 = await probe('edits', 'Edit', E), a2 = await probe('edits', 'Bash', { command: 'ls' }), a3 = await probe('edits', 'WebFetch', { url: 'https://example.com' }), a4 = await probe('ask', 'Edit', E);
      ok(!a1.asked && a1.behavior === 'allow', 'PM5 Accept edits: an edit inside the repo passes with no card');
      ok(a2.asked && a3.asked, 'PM6 Accept edits: a command and a web fetch still ask');
      ok(a4.asked, 'PM7 Ask: the same edit asks');
      // a repo reached through a symlink (macOS: /var is /private/var), and a link inside the repo that points out of it
      { const { symlinkSync, realpathSync } = await import('node:fs'); const real = path.join(base, 'realrepo'); mkdirSync(real, { recursive: true }); const link = path.join(base, 'linkrepo'); symlinkSync(real, link); const outside = path.join(base, 'outside-dir'); mkdirSync(outside, { recursive: true }); symlinkSync(outside, path.join(real, 'escape'));
        const viaReal = await probe('edits', 'Write', { file_path: path.join(realpathSync(real), 'new.txt') }, link), viaLink = await probe('edits', 'Write', { file_path: path.join(link, 'new.txt') }, real), out = await probe('edits', 'Write', { file_path: path.join(real, 'escape', 'x.txt') }, real);
        ok(viaReal.behavior === 'allow' && viaLink.behavior === 'allow', 'PM9 the same folder reached by its real path or through a symlink counts as inside the repo (Claude\'s first write was once refused for this)');
        ok(!out.asked && out.behavior === 'deny', 'PM10 a link inside the repo that points outside it is outside: the write is refused');
        ok(C._internal.step({ name: 'Write', input: { file_path: path.join(realpathSync(real), 'sub/a.txt') } }, link) === 'changed sub/a.txt', 'PM11 a step line shows the path from the repo, not a ../../ climb'); }
      // the spellings of a push, a skipped hook and sudo: all refused, in both modes; ordinary git still runs
      { const { hardStop } = await import('../rules.mjs');
        const stops = ['git push', 'git push origin main', 'git -C . push', 'git -c x=y push', 'git --no-pager push', 'command git push', 'env FOO=1 git push', 'git "push"', 'git pu""sh', 'echo hi && git push', '(git push)', "bash -c 'git push'", 'sh -c "sudo ls"', 'eval git push', 'git -c alias.p=push p', 'git -c core.hooksPath=/dev/null commit -m x', 'git commit -n -m x', 'git commit -nm x', 'git commit -am x --no-verify', 'git commit --no-verif -m x', 'git commit --no-v -m x', 'X=1 git commit --no-verify', 'git $SUB', 'sudo ls', '/usr/bin/sudo ls', 'echo `git push`', 'ls; git -C ../x push --force', 'git config core.hooksPath /tmp/h', 'git rebase --no-verify main', 'FOO=$(git push)'];
        const goes = ['git status', 'git log -n 5', 'git diff --stat', 'git commit -m "fix: x"', 'git commit -am "pushing on"', 'echo "git push"', 'ls -la', 'npm test', 'node harness/bin/check.mjs', 'git -C sub status', 'git log --oneline | head -3', 'git commit -m "no --no-verify here"', 'git stash && git stash pop', 'grep -rn push src'];
        const missed = stops.filter((c) => !hardStop(c)), wrong = goes.filter((c) => hardStop(c));
        ok(missed.length === 0, `PM12 ${stops.length} spellings of a push, a skipped hook and sudo are all caught${missed.length ? ' · MISSED: ' + missed.join(' | ') : ''}`);
        ok(wrong.length === 0, `PM13 ${goes.length} ordinary commands are not mistaken for one${wrong.length ? ' · WRONGLY STOPPED: ' + wrong.join(' | ') : ''}`);
        const viaGate = []; for (const mode of ['ask', 'edits']) for (const c of ['git -C . push', 'git commit -n -m x', 'git commit --no-verif -m x']) viaGate.push((await probe(mode, 'Bash', { command: c })).behavior === 'deny');
        ok(viaGate.every(Boolean), 'PM14 through the gate, in both modes, the same spellings are refused with no card'); }
      // Accept edits still asks for the files that guard the rules: git's folder, hooks, the agent's settings, the checks
      { const guards = ['.git/config', '.git/hooks/pre-commit', '.claude/settings.json', '.husky/pre-commit', 'harness/bin/check.mjs', 'AGENTS.md', 'CLAUDE.md']; const asked = [];
        for (const f of guards) asked.push((await probe('edits', 'Write', { file_path: path.join(gr, f) })).asked);
        const plain = await probe('edits', 'Write', { file_path: path.join(gr, 'src/app.ts') });
        ok(asked.every(Boolean) && !plain.asked && plain.behavior === 'allow', `PM15 Accept edits still asks for ${guards.length} files that guard the rules (${guards.join(', ')}); an ordinary source file passes`); }
      // a link inside the repo whose target doesn't exist yet: a write would create the target outside
      { const { symlinkSync } = await import('node:fs'); const rr = path.join(base, 'danglerepo'); mkdirSync(rr, { recursive: true }); const away = path.join(base, 'away-not-yet'); symlinkSync(away, path.join(rr, 'dangling'));
        const d = await probe('edits', 'Write', { file_path: path.join(rr, 'dangling') }, rr), d2 = await probe('edits', 'Write', { file_path: path.join(rr, 'dangling', 'x.txt') }, rr);
        ok(!d.asked && d.behavior === 'deny' && !d2.asked && d2.behavior === 'deny', 'PM16 a link in the repo to a place that does not exist yet counts as outside: a write through it is refused'); }
      for (const mode of ['ask', 'edits']) {
        const hard = [['git push', 'Bash', { command: 'git push origin main' }], ['--no-verify', 'Bash', { command: 'git commit --no-verify -m x' }], ['sudo', 'Bash', { command: 'sudo ls' }], ['a write outside the repo', 'Edit', { file_path: '/etc/botracer-test.txt' }], ['a write up and out', 'Write', { file_path: path.join(gr, '..', 'escape.txt') }]];
        const res = []; for (const [label, name, input] of hard) res.push([label, await probe(mode, name, input)]);
        ok(res.every(([, r]) => !r.asked && r.behavior === 'deny'), `PM8-${mode} in ${mode} mode these are refused without a card: ${res.map(([l, r]) => l + ' ' + (r.asked ? 'ASKED' : r.behavior)).join(', ')}`);
      }
    }
    // gh in the chat: the Mac's certificate list is set, so gh reaches GitHub from the sandbox (2026-12-11)
    { const { claudeEnv } = await import('../chat.mjs'); const e = claudeEnv();
      ok(!existsSync('/etc/ssl/cert.pem') || e.SSL_CERT_FILE, `GH1 the chat's tools get SSL_CERT_FILE (${e.SSL_CERT_FILE})`); }
    // H27 — Build's base is the checked-out branch, not the configured develop; never a work/* branch
    { const { baseOf } = await import('../work.mjs');
      const sh = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8' });
      const rp = path.join(base, 'h27repo'); mkdirSync(path.join(rp, 'harness'), { recursive: true });
      sh(rp, 'init', '-q', '-b', 'develop'); sh(rp, 'config', 'user.email', 't@example.com'); sh(rp, 'config', 'user.name', 'T');
      writeFileSync(path.join(rp, 'harness/autonomy.json'), '{"base":"develop"}\n'); sh(rp, 'add', '.'); sh(rp, 'commit', '-q', '-m', 'a');
      sh(rp, 'checkout', '-q', '-b', 'sprint/10');
      ok(baseOf(rp) === 'sprint/10', `H27 Build starts from the checked-out sprint/10, not develop (${baseOf(rp)})`);
      sh(rp, 'checkout', '-q', '-b', 'work/H1');
      ok(baseOf(rp) === null, `H27 a work/* branch is never a base, and Build says so instead of falling back (${baseOf(rp)})`);
    }
    // CM — commit and pull request from the chat (Sprint 9, S9-5, E11-7), on a scratch repo with a bare remote and a fake gh
    { const CM = await import('../commit.mjs'); const { fakeGh } = await import('./practice.mjs');
      const sh = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8' });
      const rp = path.join(base, 'cmrepo'), remote = path.join(base, 'cmremote.git'), ghd = path.join(base, 'cmgh');
      mkdirSync(path.join(rp, 'harness/bin'), { recursive: true }); mkdirSync(ghd, { recursive: true });
      sh(base, 'init', '-q', '--bare', remote); sh(rp, 'init', '-q', '-b', 'develop'); sh(rp, 'config', 'user.email', 't@example.com'); sh(rp, 'config', 'user.name', 'T');
      writeFileSync(path.join(rp, 'harness/bin/check.mjs'), "import { existsSync } from 'node:fs'; if (existsSync('red')) { console.log('RED: a seeded failure'); process.exit(1); } console.log('check: all green');\n");
      writeFileSync(path.join(rp, 'harness/bin/tripwire.mjs'), "import { existsSync } from 'node:fs'; if (existsSync('leak')) { console.log('RED: a private name'); process.exit(1); } console.log('tripwire: green');\n");
      writeFileSync(path.join(rp, 'a.txt'), 'a\n'); sh(rp, 'add', '-A'); sh(rp, 'commit', '-q', '-m', 'start'); sh(rp, 'remote', 'add', 'origin', remote);
      const count = () => Number(sh(rp, 'rev-list', '--count', 'HEAD').stdout.trim());
      const remoteRefs = () => sh(remote, 'for-each-ref').stdout;
      const n0 = count();
      writeFileSync(path.join(rp, 'a.txt'), 'a2\n'); writeFileSync(path.join(rp, 'b.txt'), 'b\n'); writeFileSync(path.join(rp, 'c.txt'), 'c\n');
      const ch = CM.changes({ path: rp });
      ok(ch.ok && ch.branch === 'develop' && ch.hasChecks && ch.files.map((f) => f.path + ':' + f.state).sort().join() === 'a.txt:changed,b.txt:new,c.txt:new', `CM1 the changed files are listed with their state (${ch.files.map((f) => f.path + ':' + f.state).join()})`);
      writeFileSync(path.join(rp, 'red'), '');
      const red = await CM.commit({ path: rp, files: ['b.txt'], message: 'add b' });
      ok(!red.ok && red.blocked === 'check' && /seeded failure/.test(red.output) && count() === n0 && sh(rp, 'diff', '--cached', '--name-only').stdout.trim() === '', 'CM2 a red check blocks the commit: no commit, nothing staged, and the output says why');
      rmSync(path.join(rp, 'red')); writeFileSync(path.join(rp, 'leak'), '');
      const leak = await CM.commit({ path: rp, files: ['b.txt'], message: 'add b' });
      ok(!leak.ok && leak.blocked === 'tripwire' && count() === n0, 'CM3 a red tripwire blocks it too');
      rmSync(path.join(rp, 'leak'));
      const bad = [await CM.commit({ path: rp, files: ['b.txt'], message: '  ' }), await CM.commit({ path: rp, files: [], message: 'm' }), await CM.commit({ path: rp, files: ['../escape.txt'], message: 'm' }), await CM.commit({ path: rp, files: ['nothing.txt'], message: 'm' })];
      ok(bad.every((x) => !x.ok && !x.blocked) && count() === n0, 'CM4 no message, no files, a path outside the project and a file that is not changed are all refused before the checks run');
      const good = await CM.commit({ path: rp, files: ['b.txt'], message: 'add b only' });
      ok(good.ok && good.files === 1 && good.left === 2 && count() === n0 + 1 && sh(rp, 'show', '--name-only', '--format=%s', 'HEAD').stdout.trim() === 'add b only\n\nb.txt' && sh(rp, 'status', '--porcelain').stdout.includes(' M a.txt') && sh(rp, 'status', '--porcelain').stdout.includes('?? c.txt'), 'CM5 both green: only the ticked file is committed, by name; the other two changes stay as they were');
      ok(remoteRefs() === '', 'CM6 committing never pushes: the remote has no refs');
      // something staged before the owner opened Commit stays out of the commit; odd names are taken literally
      writeFileSync(path.join(rp, 'pre.txt'), 'pre\n'); sh(rp, 'add', 'pre.txt'); writeFileSync(path.join(rp, 'd.txt'), 'd\n');
      const nPre = count(); const c11 = await CM.commit({ path: rp, files: ['d.txt'], message: 'add d only' });
      ok(c11.ok && count() === nPre + 1 && sh(rp, 'show', '--name-only', '--format=', 'HEAD').stdout.trim() === 'd.txt' && sh(rp, 'diff', '--cached', '--name-only').stdout.trim() === 'pre.txt', 'CM11 a file staged earlier is not swept into the commit: only the ticked file goes, the other stays staged');
      sh(rp, 'commit', '-q', '-m', 'pre'); writeFileSync(path.join(rp, '*'), 'star\n'); writeFileSync(path.join(rp, 'Käyttö ohje.md'), 'ohje\n'); writeFileSync(path.join(rp, '-x.txt'), 'x\n'); writeFileSync(path.join(rp, 'e1.txt'), 'e\n');
      const odd = CM.changes({ path: rp }).files.map((f) => f.path);
      ok(['*', 'Käyttö ohje.md', '-x.txt', 'e1.txt'].every((n) => odd.includes(n)), `CM12 names with accents, spaces, a star or a leading dash are listed as they are (${odd.filter((n) => !/^[ac]\.txt$/.test(n)).join(' | ')})`);
      const nStar = count(); const c12 = await CM.commit({ path: rp, files: ['*'], message: 'add the star file' });
      ok(c12.ok && count() === nStar + 1 && sh(rp, 'show', '--name-only', '--format=', 'HEAD').stdout.trim() === '*' && sh(rp, 'status', '--porcelain').stdout.includes('e1.txt'), 'CM13 a file called * is that file only: it does not stage everything the star would match');
      const c13 = await CM.commit({ path: rp, files: ['Käyttö ohje.md', '-x.txt'], message: 'accents and a dash' });
      ok(c13.ok && sh(rp, '-c', 'core.quotepath=false', 'show', '--name-only', '--format=', 'HEAD').stdout.trim().split('\n').sort().join('|') === '-x.txt|Käyttö ohje.md', 'CM14 an accented name with a space and a name starting with a dash commit, and only those two');
      const nochk = path.join(base, 'cmnochk'); mkdirSync(nochk, { recursive: true }); sh(nochk, 'init', '-q'); writeFileSync(path.join(nochk, 'x.txt'), 'x');
      ok(/no harness\/bin\/check\.mjs/.test((await CM.commit({ path: nochk, files: ['x.txt'], message: 'm' })).error || '') && !CM.changes({ path: path.join(base, 'not-a-repo') }).ok, 'CM7 a project with no check and tripwire is not committed for, and a folder that is not a repo is refused');
      // the pull request
      const gh = fakeGh(ghd); const oldPath = process.env.PATH; process.env.PATH = `${gh.bin}${path.delimiter}${oldPath}`;
      const onBase = await CM.pullRequest({ path: rp });
      ok(!onBase.ok && /on develop/.test(onBase.error), 'CM8 on the base branch there is nothing to open a pull request for');
      sh(rp, 'switch', '-q', '-c', 'feature/x');
      const np = await CM.pullRequest({ path: rp });
      ok(!np.ok && np.needsPush && np.command === 'git push -u origin feature/x' && gh.calls().length === 0 && remoteRefs() === '', 'CM9 a branch that is not on the remote says the push command and does not push; gh is not called');
      sh(rp, 'push', '-q', 'origin', 'feature/x');   // the owner's own step
      const pr = await CM.pullRequest({ path: rp });
      ok(pr.ok && /^https?:\/\//.test(pr.url) && gh.calls().length === 1 && /pr[\s\S]*create/.test(gh.calls()[0]) && /--head[\s\S]*feature\/x/.test(gh.calls()[0]) && /--base[\s\S]*develop/.test(gh.calls()[0]), `CM10 once the owner has pushed, Open pull request goes through gh with the branch and the base (${pr.url})`);
      process.env.PATH = oldPath;
    }
    // SK — the repo's skills and commands as buttons (Sprint 9, S9-4, E11-5), without calling Claude
    { const rp = path.join(base, 'skillrepo'); for (const d of ['.claude/skills/pm', '.claude/skills/nodesc', '.claude/skills/bad name', '.claude/commands']) mkdirSync(path.join(rp, d), { recursive: true });
      writeFileSync(path.join(rp, '.claude/skills/pm/SKILL.md'), '---\nname: pm\ndescription: "Plans a sprint. Use when the owner has an idea."\n---\n\nFollow the playbook.\n');
      writeFileSync(path.join(rp, '.claude/skills/nodesc/SKILL.md'), '# Nodesc\n\nDoes a thing in one line.\n');
      writeFileSync(path.join(rp, '.claude/skills/bad name/SKILL.md'), '---\ndescription: x\n---\n');
      writeFileSync(path.join(rp, '.claude/commands/ship.md'), '---\ndescription: Ship it\n---\nDo it.\n');
      writeFileSync(path.join(rp, '.claude/commands/notes.txt'), 'not a command');
      const k = C._internal.skillsOf(rp);
      ok(k.map((x) => x.name + ':' + x.kind).join() === 'nodesc:skill,pm:skill,ship:command', `SK1 skills and commands are listed by name, each with its kind (${k.map((x) => x.name).join()}); a name with a space and a non-markdown file are left out`);
      ok(k.find((x) => x.name === 'pm').description === 'Plans a sprint. Use when the owner has an idea.' && k.find((x) => x.name === 'nodesc').description === 'Does a thing in one line.' && k.find((x) => x.name === 'ship').description === 'Ship it', 'SK2 the line comes from the front matter, else the first line of the file');
      ok(C._internal.skillsOf(path.join(base, 'no-such-repo')).length === 0, 'SK3 a repo with no skills folder lists nothing, no error');
      C.setKey('sk-ant-' + 's'.repeat(30));
      ok(/starts with/.test(C.ask({ path: rp, kind: 'slash', question: 'pm' }).error || '') && /starts with/.test(C.ask({ path: rp, kind: 'slash', question: '/ ' }).error || ''), 'SK4 a command must start with / and a name');
      ok(/not one of this project/.test(C.ask({ path: rp, kind: 'slash', question: '/login' }).error || '') && /not one of this project/.test(C.ask({ path: rp, kind: 'slash', question: '/compact' }).error || ''), 'SK5 the server runs only the project\'s own skills and commands as a slash: /login and the built-ins are refused');
      C.setKey(null); C._internal.reset();
    }
    // S — Ask and choices (Sprint 8, Q71): the Needs-you explain request and the choice card, without calling Claude
    { const { needOf, offerChoices, NEED, systemPrompt } = { ...C, ...C._internal };
      const rows = [{ kind: 'question', id: 'Q7', title: 'Q7 · which database', detail: 'holds 1 backlog item' }, { kind: 'sprint', title: 'look at the design', detail: 'from the sprint plan' }, { kind: 'anomaly', title: '2 anomaly proposals to read', detail: 'your reading' }];
      ok(rows.every((r) => needOf(r)?.kind === r.kind) && needOf(rows[0]).id === 'Q7' && needOf(rows[1]).id === null,
        'S1 each of the three Needs-you kinds (question, sprint, anomaly) makes an explain request; only a question keeps its Q-id');
      ok(needOf({ kind: 'file', title: 'x' }) === null && needOf({ kind: 'question', title: '   ' }) === null && needOf(null) === null && needOf({ kind: 'question', id: '../etc', title: 't' }).id === null && needOf({ kind: 'sprint', title: 'x'.repeat(900) }).title.length === 300,
        'S2 an unknown kind, an empty title and a made-up id are refused or dropped; a long title is cut at 300');
      const src = { question: /loop\/QUESTIONS\.md/, sprint: /loop\/sprints\/NN\/plan\.md/, anomaly: /harness\/PATTERNS\.md/ };
      ok(rows.every((r) => { const t = NEED(needOf(r)); return t.includes(JSON.stringify(r.title)) && t.includes(`"kind": "${r.kind}"`) && src[r.kind].test(t) && /Never show file paths/.test(t) && /You change nothing/.test(t) && /offer_choices/.test(t); }),
        'S3 each kind\'s request carries its row and names its source (the question list, the sprint plan, the anomaly files), forbids file paths and changes, and invites offer_choices');
      C.setKey('sk-ant-' + 'z'.repeat(30));
      ok(/not in Needs you/.test(C.ask({ path: shop, kind: 'need', context: { need: { kind: 'bogus', title: 'x' } } }).error || '') && /not in Needs you/.test(C.ask({ path: shop, kind: 'need' }).error || ''),
        'S4 asking about a row that isn\'t a Needs-you kind, or with no row, is refused before any call');
      C.setKey(null);
      const t1 = { choices: null }, r1 = offerChoices(t1, { question: 'Keep it?', choices: ['Keep', 'Discard', 'Keep', "I don't know"] });
      ok(r1.ok && t1.choices.options.join('|') === "Keep|Discard|I don't know" && t1.choices.question === 'Keep it?', 'S5 offer_choices makes one card with the answers once each (a repeat is dropped)');
      ok(!offerChoices({ choices: null }, { question: 'q', choices: ['only one'] }).ok && !offerChoices({ choices: null }, { question: 'q', choices: ['a', 'b', 'c', 'd', 'e'] }).ok && !offerChoices(t1, { question: 'q', choices: ['a', 'b'] }).ok && t1.choices.options.length === 3,
        'S6 one answer or five is refused, and a second card in the same turn is refused without touching the first');
      { const { waitOf, WAIT } = { ...C, ...C._internal };
        const ws = [{ kind: 'tile', title: 'Waiting on a decision', count: 3 }, { kind: 'build', id: 'H1', title: 'H1 tilde()', state: 'stopped', reason: 'Stopped.', lines: ['x'] }, { kind: 'notready', title: 'Not ready to build', lines: ['gh is not signed in'] }, { kind: 'cantstart', id: 'B7', title: "B7 can't start", reason: 'not in the loop\'s list' }];
        ok(ws.every((w) => waitOf(w)?.kind === w.kind) && waitOf(ws[1]).id === 'H1' && waitOf(ws[0]).count === 3 && waitOf(ws[1]).state === 'stopped',
          'S9 each waiting state (tile, build, not ready, can\'t start) makes an explain request that keeps its kind, id, state and count');
        ok(waitOf({ kind: 'delete', title: 'x' }) === null && waitOf({ kind: 'tile', title: ' ' }) === null && waitOf({ kind: 'build', id: '../x', title: 't' }).id === null
          && waitOf({ kind: 'notready', title: 't', lines: Array(30).fill('l'.repeat(900)) }).lines.length === 10 && waitOf({ kind: 'notready', title: 't', lines: ['l'.repeat(900)] }).lines[0].length === 300,
          'S10 an unknown kind, an empty title and a made-up id are refused or dropped; at most 10 lines, each cut at 300');
        ok(ws.every((w) => { const t = WAIT(waitOf(w)); return t.includes(JSON.stringify(w.title)) && t.includes(`"kind": "${w.kind}"`) && /Never show file paths/.test(t) && /You change nothing/.test(t) && /offer_choices/.test(t) && /Retry and Resume are buttons/.test(t); }),
          'S11 every request carries its state, says what each kind means, forbids file paths and changes, and says the buttons are the owner\'s to press');
        C.setKey('sk-ant-' + 'z'.repeat(30));
        ok(/not something the app can explain/.test(C.ask({ path: shop, kind: 'wait', context: { wait: { kind: 'x', title: 'y' } } }).error || '') && /not something the app can explain/.test(C.ask({ path: shop, kind: 'wait' }).error || ''),
          'S12 asking about an unknown waiting state, or none, is refused before any call');
        C.setKey(null); }
      ok(offerChoices({ choices: null }, { question: 'q', choices: ['a'.repeat(200), 'b'] }).ok && /offer_choices/.test(systemPrompt('~/shop')) && /only replies to you/.test(systemPrompt('~/shop')),
        'S7 the system prompt tells Claude to offer buttons for a pick and that a press only replies; a long answer is cut');
      { const tp = { text: 'Changed two files.', error: 'Reached maximum number of turns (12)', choices: { question: 'old', options: ['a', 'b'] } };
        C.pauseTurn(tp, 'error_max_turns');
        const tb = { text: '', error: null, choices: null }; C.pauseTurn(tb, 'error_max_budget_usd');
        ok(tp.error === null && tp.paused === 'error_max_turns' && tp.text.startsWith('Changed two files.') && /Paused: .*steps/.test(tp.text) && tp.choices.options.join('|') === 'Carry on|Stop here'
          && /spending stop/.test(tb.text) && tb.choices.options[0] === 'Carry on',
          'S18 a turn that hits the step or spending stop is paused, not an error: its text is kept and Carry on is offered');
        const src = readFileSync(new URL('../chat.mjs', import.meta.url), 'utf8');
        ok(/acting && t\.kind !== 'read' \? \{\} : \{ maxTurns: MAX_READ_TURNS \}/.test(src) && !/maxTurns: t\.kind === 'read' \? 30 : 12/.test(src),
          'S19 a turn that acts has no step cap (E11); only the read-only turns keep one'); }
    }
  }

  // I — Install (S7 bridge), with the fake run: the same steps, question and finish, no Claude
  if (C) {
    process.env.BOTRACER_INSTALL_FAKE = '1';
    const I = await import('../install.mjs');
    const sp = I.systemPrompt('~/shop');
    ok(sp.includes(path.join(L.ROOT, 'plugin', 'v0', 'INSTALL.md')) && /harness\/choices\.json in the repo is the result, and it is the truth/.test(sp)
      && /Never push\. Never use --no-verify/.test(sp) && /call ask_owner/.test(sp) && /don't ask them again/.test(sp),
      'I1 the install prompt: follow the playbook, choices.json is the truth, no push, no --no-verify, questions through ask_owner');
    const bare = path.join(base, 'bare'); gitRepo(bare);
    ok(I.start({ path: bare }).ok === false, 'I2 Install is refused when harness/choices.json is missing');
    const wait = async (id, until) => { for (let i = 0; i < 100; i++) { const g = I.get(id); if (until(g)) return g; await new Promise((r) => setTimeout(r, 50)); } return I.get(id); };
    const s1 = I.start({ path: shop });
    const asking = await wait(s1.id, (g) => g.status === 'asking');
    ok(s1.ok && asking.question?.answers.length === 3 && asking.steps.some((x) => x.state === 'done') && I.start({ path: shop }).id === s1.id,
      'I3 a run shows its steps, stops on a question with buttons, and a second Install joins the same run');
    ok(I.answer({ id: s1.id, qid: 'nope', value: 'Later' }).ok === false && I.answer({ id: s1.id, qid: asking.question.id, value: 'Maybe' }).ok === false,
      'I4 an answer to a closed question, or one that isn\'t offered, is refused');
    ok(I.answer({ id: s1.id, qid: asking.question.id, value: 'Later' }).ok, 'I5 the owner\'s press answers the question');
    const done = await wait(s1.id, (g) => !['running', 'asking'].includes(g.status));
    ok(done.status === 'done' && done.steps.every((x) => x.state === 'done') && done.steps.at(-1).note.includes('Later') && done.changed.some((c) => c.file === 'harness/RUNBOOK.md') && done.text,
      'I6 the run finishes: every step done, the answer used, the changed files listed from git');
    {
      const t = readFileSync(path.join(shop, 'harness', 'time.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
      ok(t.length === 1 && t[0].source === 'app' && t[0].what === 'attended install (done)' && t[0].minutes >= 0.1 && !Object.keys(t[0]).some((k) => /who|name|person|user/.test(k)),
        'I11 the attended install is recorded as the owner\'s time in harness/time.jsonl (no name), for effort.mjs');
    }
    ok(L.recent().some((x) => x.name === 'shop' && x.stage === 'installed') && I.latest(shop)?.id === s1.id, 'I7 the project shows as installed, and its last run can be found again');
    {
      const iw = L.readChoices(shop)?.installedWith;
      const head = spawnSync('git', ['-C', L.ROOT, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
      ok(iw && /^installer-v|^none$/.test(iw.installer) && iw.rev.startsWith(head) && iw.on === L.today() && L.readChoices(shop).version === 2,
        'I10 the install records which installer wrote it (choices.json installedWith: tag, commit, date); the owner\'s choices stay');
    }
    ok(done.hook?.on === false && I.switchHook({ path: shop }).hook?.on === true && sh(shop, 'config', 'core.hooksPath').stdout.trim() === 'harness/hooks' && I.switchHook({ path: bare }).ok === false,
      'I9 the commit check waits for the owner\'s press, then git runs harness/hooks; refused where the install wrote no hook');
    rmSync(path.join(shop, 'harness', 'RUNBOOK.md'));
    const s2 = I.start({ path: shop }); await wait(s2.id, (g) => g.status === 'asking');
    ok(I.stop({ id: s2.id }).ok && (await wait(s2.id, (g) => g.status === 'stopped')).status === 'stopped' && I.stop({ id: s2.id }).ok === false,
      'I8 Stop ends a run waiting on a question; stopping it again is refused');
    delete process.env.BOTRACER_INSTALL_FAKE;
  }

  // H — Home (IN-9d S9, Q55): read from the repo's own generated files; Refresh runs its own scripts
  {
    const home = path.join(base, 'home'); gitRepo(home);
    ok(L.homeData(home).ok === false, 'H1 a repo with no harness has no Home');
    mkdirSync(path.join(home, 'harness', 'bin'), { recursive: true }); mkdirSync(path.join(home, 'harness', 'dashboard'));
    writeFileSync(path.join(home, 'harness', 'RUNBOOK.md'), '# Runbook\n');
    writeFileSync(path.join(home, '.gitignore'), 'harness/dashboard/measures.json\nharness/dashboard/index.html\n');
    // A stand-in measure.mjs: what an installed one does, in a few lines (writes measures.json only).
    const kpi = { id: 'lessons-gated', group: 'discipline', question: 'Do lessons become gates?', target: '>= 80%', now: '2 (1 gated)', status: 'off track', action: 'give a lesson a gate', series: [{ at: '2026-11-20T10:00:00Z', value: 40 }, { at: '2026-11-27T10:00:00Z', value: 50 }] };
    writeFileSync(path.join(home, 'harness', 'bin', 'measure.mjs'), `import { writeFileSync } from 'node:fs';\nwriteFileSync('harness/dashboard/measures.json', JSON.stringify({ measuredAt: new Date().toISOString(), commit: 'abc1234', level: 'L1', kpis: [${JSON.stringify(kpi)}] }));\nconsole.log('1 off track');\n`);
    sh(home, 'add', '-A'); sh(home, 'commit', '-qm', 'harness');
    const h0 = L.homeData(home);
    ok(h0.ok && h0.measures === null && h0.pages.dashboard === null && h0.canRefresh, 'H2 installed but not measured yet: Home says so and offers Refresh');
    const before = sh(home, 'status', '--porcelain').stdout;
    const r = L.refreshHome(home);
    ok(r.ok && r.measures?.kpis?.[0]?.id === 'lessons-gated' && /1 off track/.test(r.out) && sh(home, 'status', '--porcelain').stdout === before,
      'H3 Refresh runs the repo\'s measure.mjs; the KPIs come back and git sees no change (its outputs are ignored)');
    ok(L.homePage(home, 'dashboard') === null && L.homePage(home, '../RUNBOOK.md') === null && L.homePage(home, 'runbook') === null,
      'H4 Home shows only the two generated pages, and only once they exist');
    writeFileSync(path.join(home, 'harness', 'dashboard', 'index.html'), '<!doctype html><title>x</title>');
    ok(/<title>x<\/title>/.test(L.homePage(home, 'dashboard') || '') && L.homeData(home).pages.dashboard?.file === 'harness/dashboard/index.html', 'H5 a generated page is served once it is there');
    if (C) {
      const k = C.kpiOf(home, 'lessons-gated');
      ok(k && k.status === 'off track' && k.lastValues.length === 2 && C.kpiOf(home, 'nope') === null, 'H6 Explain reads the KPI from the repo\'s measures.json, not from the page; an unknown one is refused');
      const ep = C._internal.EXPLAIN(k);
      ok(/Do lessons become gates\?/.test(ep) && /You change nothing/.test(ep) && /don't call suggest_tick or suggest_answer/.test(ep) && /STATUS\.md/.test(ep),
        'H7 the Explain prompt carries the KPI, names the files behind it, and changes nothing');
    }
  }

  // W — Workflows (Q57): the designer served for a repo, and the repo's one project file
  {
    const repo = path.join(base, 'wf'); gitRepo(repo);
    const fresh = L.readProject(repo);
    ok(fresh.ok && fresh.exists === false && fresh.hash === 'none' && fresh.workflows.length === 0 && !existsSync(path.join(repo, 'project.botracer')),
      'W1 a repo without project.botracer reads as empty, and reading writes nothing');
    const page = L.designerPage(repo);
    const boot = JSON.parse(/window\.BOTRACER=(.*?);<\/script>/.exec(page)[1]);
    ok(page.startsWith('<meta charset="utf-8">\n<script>window.BOTRACER=') && boot.repo === repo && boot.hash === 'none' && /id="readme"/.test(page),
      'W2 the designer page is served with the project in it, ahead of the page\'s own script');
    const w1 = { id: 'p1', name: 'Close the month', nodes: [{ id: 'a', type: 'gate', x: 1, y: 2, config: {} }], conns: [] };
    const s1 = L.saveProject(repo, { base: 'none', workflows: [w1], services: {}, legend: { format: 'x' } });
    const f = JSON.parse(readFileSync(path.join(repo, 'project.botracer'), 'utf8'));
    ok(s1.ok && f.format === 'botracer-project/1' && f.project === 'wf' && f.workflows[0].id === 'p1' && f.botracer.install === null && !existsSync(path.join(repo, 'project.botracer.tmp')),
      'W3 the first save writes project.botracer whole: format, project name, workflows; no temp file left');
    const stale = L.saveProject(repo, { base: 'none', workflows: [w1, { ...w1, id: 'p2' }] });
    ok(stale.ok === false && stale.conflict === true && L.readProject(repo).workflows.length === 1,
      'W4 a save from a page that read an older file is refused as a conflict, and the file is unchanged');
    const forced = L.saveProject(repo, { base: 'none', force: true, workflows: [w1, { ...w1, id: 'p2' }] });
    ok(forced.ok && L.readProject(repo).workflows.length === 2 && JSON.parse(readFileSync(path.join(repo, 'project.botracer'), 'utf8')).legend.format === 'x',
      'W5 "Keep mine" writes over it; the legend and the project name are kept from the file');
    ok(L.saveProject(repo, { base: forced.hash, workflows: [w1, w1] }).ok === false && L.saveProject(repo, { base: forced.hash, workflows: [{ id: 'x' }] }).ok === false,
      'W6 a list with a repeated id or a workflow without nodes is refused');
    writeFileSync(path.join(repo, 'project.botracer'), '{ "format": "botracer-project/1", "workflows": [ ');
    const broken = L.readProject(repo);
    const kept = readFileSync(path.join(repo, 'project.botracer'), 'utf8');
    ok(broken.ok && /valid JSON/.test(broken.broken) && broken.workflows.length === 0 && L.saveProject(repo, { base: broken.hash.replace(/./, 'z'), workflows: [w1] }).conflict === true && readFileSync(path.join(repo, 'project.botracer'), 'utf8') === kept,
      'W7 a file that can\'t be read comes back as broken with no workflows, and a stale save does not write over it');
    ok(L.designerPage(path.join(base, 'nope')) === null, 'W8 no page for a folder that does not exist');
  }
  // W9-W13 — private files (Kimmo, 2026-12-15): client work in private/*.botracer, shown and saved, never pushed;
  // project.botracer committed by the app so a stash or reset can't drop it
  {
    const repo = path.join(base, 'wfp'); gitRepo(repo);
    const w = (id, project) => ({ id, project, process: 'Report', level: 'baseline', nodes: [], conns: [] });
    mkdirSync(path.join(repo, 'private'), { recursive: true });
    writeFileSync(path.join(repo, 'private', 'client.botracer'), JSON.stringify({ format: 'botracer-project/1', project: 'client', workflows: [w('c1', 'Client A')] }));
    writeFileSync(path.join(repo, 'private', 'loose.botracer'), JSON.stringify({ format: 'botracer-project/1', workflows: [w('c2', 'Client B')] }));
    ok(L.readPrivateProjects(repo).length === 0, 'W9 a private file git does not ignore is not shown (it would be pushed)');
    writeFileSync(path.join(repo, '.gitignore'), 'private/\n');
    const boot = JSON.parse(/window\.BOTRACER=(.*?);<\/script>/.exec(L.designerPage(repo))[1]);
    ok(boot.privates.length === 2 && boot.privates[0].file === 'private/client.botracer' && boot.privates[0].workflows[0].id === 'c1',
      'W10 with private/ ignored, the designer page carries each private file and its workflows beside project.botracer');
    const priv = L.readProject(repo, 'private/client.botracer');
    const sp = L.saveProject(repo, { file: 'private/client.botracer', base: priv.hash, workflows: [w('c1', 'Client A'), w('c3', 'Client A')] });
    ok(sp.ok && sp.file === 'private/client.botracer' && L.readProject(repo, 'private/client.botracer').workflows.length === 2 && !existsSync(path.join(repo, 'project.botracer')),
      'W11 a private file saves back to itself, and project.botracer is not touched');
    ok(L.saveProject(repo, { file: '../x.botracer', base: 'none', workflows: [] }).ok === false && L.saveProject(repo, { file: 'private/a/b.botracer', base: 'none', workflows: [] }).ok === false,
      'W12 only project.botracer or a file directly in private/ can be written');
    sh(repo, 'commit', '-q', '--allow-empty', '-m', 'start');
    sh(repo, 'branch', '-M', 'main');
    L.saveProject(repo, { base: 'none', workflows: [w('p0', 'Ours')] });
    const onMain = L.commitProject(repo);
    ok(onMain.committed === false && /person's merge/.test(onMain.why) && sh(repo, 'rev-list', '--count', 'HEAD').stdout.trim() === '1',
      'W14 on main (or develop, master) the app saves project.botracer but does not commit it');
    sh(repo, 'switch', '-q', '-c', 'work/designs');
    L.saveProject(repo, { base: L.readProject(repo).hash, workflows: [w('p1', 'Ours')] });
    const c1 = L.commitProject(repo);
    const log = sh(repo, 'log', '--format=%s', '--name-only', '-1');
    const c2 = L.commitProject(repo);
    ok(c1.committed === true && /Workflows: designer edits\s+project\.botracer\s*$/.test(log.stdout || log) && c2.committed === false,
      'W13 the app commits project.botracer alone, and does nothing when it has not changed');
  }
  // L — Look around (Q58): the whole offer with no folder, from the same map.json as the component map
  {
    const lk = L.lookAround();
    ok(lk.ok && lk.routes.slice(0, 3).map((r) => r.id).join() === L.ROUTES_FIRST.join() && lk.routes.filter((r) => r.first).length === 3,
      'L1 the three first routes come first, in order (an idea becomes code, an error comes back, a release passes the testers)');
    ok(lk.routes.every((r) => r.steps.length && r.steps.every((st) => lk.parts[st.from] && lk.parts[st.to] && st.text)),
      'L2 every step of every route names parts the map has, with a sentence');
    ok(lk.routes.every((r) => !r.coming) && Object.values(lk.parts).every((p) => p.coming === false) && lk.parts['chat-intent'] && lk.parts.retro,
      'L3 every route and every part is built: none says coming (the new parts too)');
    const bad = Object.values(lk.parts).filter((p) => !p.title || !p.short || p.short.length > 80 || !p.runs || !p.examples || !p.who.length || p.who.some((w) => !['person', 'agent', 'machine'].includes(w)));
    ok(!bad.length && lk.parts.ops.title === 'Alerts and run log' && lk.parts.ops.who.join() === 'machine' && lk.parts.ops.tells && lk.routes.every((r) => r.steps.every((st) => st.label !== 'reportError')),
      `L5 every part has the owner's name, a short line, when it runs, example tools and its actors; a person only told is under "Who is told" (ops: a script that alerts a person)${bad.length ? ': ' + bad.map((p) => p.id).join(', ') : ''}`);
    if (C) ok(C.ask({ path: null, kind: 'ask', question: 'hi' }).error === 'Open a project first.' && C.ask({ path: null, kind: 'read', context: { looking: true } }).error === 'Open a project first.',
      'L4 with no folder the chat only answers a question asked while looking around; it never reads a repo');
  }
  // O — the Overview tab (CONSOLE-3, S5-3): every figure from a record, counted here a second way
  {
    const { overview } = await import('../overview.mjs');
    const now = Date.parse('2026-12-10T12:00:00Z');
    const pj = path.join(base, 'proj'); gitRepo(pj); sh(pj, 'checkout', '-qb', 'sprint/03');
    const put = (f, t) => { mkdirSync(path.dirname(path.join(pj, f)), { recursive: true }); writeFileSync(path.join(pj, f), t); };
    const commitAt = (iso, msg) => { const env = { ...process.env, GIT_AUTHOR_DATE: iso, GIT_COMMITTER_DATE: iso }; spawnSync('git', ['-C', pj, 'add', '-A'], { env }); spawnSync('git', ['-C', pj, 'commit', '-qm', msg], { env }); };
    const todo = (a4, b2) => `# Todo\n\n- [x] **A-1: old done**\n- [ ] **A-2: in the sprint**\n- [ ] **A-3: waits** on Q7,\n      the database question\n- [${a4}] **A-4: was ready**\n- [ ] **A-5: ready too** (the plan names it only under Not in this sprint)\n`;
    put('harness/RUNBOOK.md', '# Runbook\n');
    const bl = (a4, b2) => `${todo(a4, ' ')}\n- [x] **B-1: done long ago**\n- [${b2}] **B-2: later**\n`;   // the one backlog
    put('backlog.md', bl(' ', ' '));
    commitAt('2026-11-20T10:00:00Z', 'start');                                  // 2 already done: outside both windows
    put('backlog.md', bl('x', ' ')); commitAt('2026-12-04T10:00:00Z', 'A-4 done');   // in the week and the 2 weeks
    put('backlog.md', bl('x', 'x')); commitAt('2026-12-09T10:00:00Z', 'B-2 done');
    put('loop/QUESTIONS.md', `# Questions\n\n## Open\n\n- **Q8 (2026-12-08, owner): pick a colour.** Blue or green.\n\n- **Q7 (2026-12-01): which database?** Two options.\n\n- **Q6 (2026-11-30): a name.** Short.\n  **Answered 2026-12-05**: yes.\n\n- **Q5 (2026-11-29, owner): the build order.** The owner chose. **Open for the PM:** the order.\n\n## Answered\n\n- **Q2 (2026-11-01): old.** **Answered 2026-11-02**.\n`);
    put('loop/sprints/03/plan.md', `# Sprint 3 plan\n\nconfirmedBy: owner\nconfirmedOn: 2026-12-02\n\n| S3-1 | A-2 built |\n\n## Not in this sprint\n\n- A-5, later.\n\n## Kimmo's part\n\n1. **~5 min, done 2026-12-02:** confirm the plan.\n2. **~10 min:** look at the design (design/x/y.md). Then build.\n\n## Risks\n\nNone.\n`);
    const J = (xs) => xs.map((x) => JSON.stringify(x)).join('\n') + '\n';
    put('harness/dashboard/checks.jsonl', J([
      { time: '2026-11-01T09:00:00Z', tree: 't0', result: 'green' },
      { time: '2026-12-05T09:00:00Z', tree: 't1', result: 'red' }, { time: '2026-12-05T09:05:00Z', tree: 't1', result: 'green' },
      { time: '2026-12-09T09:00:00Z', tree: 't2', result: 'green' }]));
    put('harness/dashboard/effort.jsonl', J([
      { kind: 'agent', end: '2026-11-01T10:00:00Z', activeMinutes: 99, costUsd: 9 },
      { kind: 'agent', end: '2026-12-06T10:00:00Z', activeMinutes: 30, costUsd: 1.5 }, { kind: 'agent', end: '2026-12-09T10:00:00Z', activeMinutes: 15.4, costUsd: null }]));
    put('harness/time.jsonl', J([{ time: '2026-11-01T10:00:00Z', minutes: 5, what: 'long ago', source: 'status' }, { time: '2026-12-07T10:00:00Z', minutes: 20, what: 'read the review', source: 'status' }]));
    put('harness/dashboard/measures.json', JSON.stringify({ measuredAt: '2026-12-09T10:00:00Z', kpis: [
      { id: 'k1', status: 'on track', question: 'Do the gates pass?' }, { id: 'k2', status: 'not yet needed', question: 'Later' }, { id: 'k3', status: 'off track', question: 'Do lessons become gates?' }] }));
    put('STATUS.md', '| time | event |\n|---|---|\n| 2026-12-08 10:00 | A-4 done |\n| 2026-12-09 10:00 | B-2 done |\n');
    const o = overview(pj, { now });
    // The second route: plain counts over the same files, written for this test only.
    const lines = (f) => readFileSync(path.join(pj, f), 'utf8').split('\n');
    const boxes = (re) => ['backlog.md'].reduce((n, f) => n + lines(f).filter((l) => re.test(l)).length, 0);
    ok(o.backlog.done === boxes(/^- \[x\]/) && o.backlog.total === boxes(/^- \[[ x]\]/) && o.backlog.done === 4 && o.backlog.total === 7,
      `O1 backlog done (${o.backlog.done}) and total (${o.backlog.total}) equal the - [x] and checkbox lines counted in backlog.md`);
    {   // The Work view's sprint block is found in the repo, not configured (Kimmo, 2026-12-08)
      const { sprintBlock } = await import('../work.mjs');
      const sp2 = path.join(base, 'sprintblk'); mkdirSync(path.join(sp2, 'loop/sprints/03'), { recursive: true }); mkdirSync(path.join(sp2, 'loop/sprints/04'), { recursive: true });
      writeFileSync(path.join(sp2, 'loop/sprints/03/plan.md'), '# Sprint 3 plan\n\nconfirmedBy: Kimmo\nconfirmedOn: 2026-12-01\n\n## Sprint goal\n\n**Do three things.**\n\n| Id | Card | Item |\n|---|---|---|\n| S3-1 | H1 (E1) | **One.** | must |\n| S3-2 | H2 | **Two.** | must |\n');
      writeFileSync(path.join(sp2, 'loop/sprints/04/plan.md'), '# Sprint 4 plan\n\nconfirmedBy: (not confirmed: Kimmo\'s call)\n\n## Sprint goal\n\n**Next batch.**\n\n| S4-1 | H3 | **Three.** | must |\n');
      const cols = { backlog: [{ id: 'H2' }], doing: [], review: [], done: [{ id: 'H1' }] };
      const on = sprintBlock(sp2, cols, 'sprint/03'), off = sprintBlock(sp2, cols, 'develop');
      ok(on.n === 3 && on.current && on.confirmed && on.goal === 'Do three things.' && on.items.map((x) => `${x.card}:${x.col}`).join() === 'H1:done,H2:backlog' && on.next?.n === 4 && !on.next.confirmed && on.next.items[0].col === 'backlog',
        `WS1 on sprint/03 the block is Sprint 3 (goal, two items with their columns) and the unconfirmed Sprint 4 follows as next: ${JSON.stringify(on).slice(0, 160)}`);
      ok(off.n === 4 && !off.current && !off.next, 'WS2 on develop the block is the highest-numbered plan, with no next');
    }
    {   // A backlog written as cards counts the cards, not the checkbox bullets in its history (Kimmo, 2026-12-08)
      const cp = path.join(base, 'cards'); gitRepo(cp);
      mkdirSync(cp, { recursive: true });
      writeFileSync(path.join(cp, 'backlog.md'), '# Backlog\n\n# Harden\n\n## [x] H1. Done one\n- **why**: x\n\n## [ ] H2. Open one\n- **confirmed**: Kimmo\n\n## [ ] H3. Idea\n- **kind**: `needs-human`\n\n# Plan and history\n\n- [ ] **E0: old**\n  - [ ] sub a\n  - [ ] sub b\n  - [x] sub c\n');
      const oc = overview(cp, { now });
      ok(oc.backlog.total === 3 && oc.backlog.done === 1 && oc.backlog.ready === 1 && oc.backlog.waiting === 1,
        `O1b a card backlog counts its three cards (done 1, ready 1, needs-human waiting 1), not the history bullets: ${JSON.stringify(oc.backlog)}`);
    }
    ok(o.backlog.progress === 1 && o.backlog.waiting === 1 && o.backlog.ready === 1 && o.backlog.done + o.backlog.progress + o.backlog.waiting + o.backlog.ready === o.backlog.total,
      'O2 open items split once each: in the sprint (the plan\'s item table names A-2), waiting (A-3 names Q7, still open), ready (A-5: named only under Not in this sprint)');
    ok(o.figures.itemsDone === 2 && o.backlog.pace === 1 && o.backlog.doneBy === '2026-12-31',
      `O3 items done this week from git (A-4 on 4 Dec, B-2 on 9 Dec: 2); pace 2 in 2 weeks = 1 a week; 3 open at 1 a week = 21 days after 10 Dec → 2026-12-31 (got ${o.figures.itemsDone}, ${o.backlog.pace}, ${o.backlog.doneBy})`);
    ok(o.figures.checkRuns?.runs === 3 && o.figures.checkRuns.trees === 2 && o.figures.checkRuns.greenFirst === 1 && o.backlog.greenFirst.trees === 3 && o.backlog.greenFirst.green === 2,
      'O4 check runs this week 3 (the 1 Nov run is older); green first time 1 of 2 trees (t1 red first, t2 green); all time 2 of 3');
    ok(o.figures.agentMinutes === 45 && o.figures.agentSessions === 2 && o.figures.costUsd === 1.5 && o.figures.yourMinutes === 20,
      'O5 agent time this week 30 + 15.4 = 45 min over 2 sessions, $1.50 where cost was logged; your time 20 min as recorded');
    ok(o.figures.questions?.waiting === 2 && o.figures.questions.asked === 1 && o.figures.questions.answered === 1,
      'O6 questions: Q7 and Q8 wait on the owner (Q6 answered under Open, Q5 open for the PM, Q2 under Answered); Q8 asked this week; Q6 answered this week');
    ok(o.needs.map((n) => n.kind).join() === 'question,sprint,question' && o.needs[0].title.startsWith('Q7') && /holds 1 backlog item/.test(o.needs[0].detail) && /look at the design/.test(o.needs[1].title) && !/\//.test(o.needs.map((n) => n.title + n.detail).join(' ')),
      'O7 needs you, oldest first: Q7 (1 Dec, holds A-3), the plan\'s open ask (2 Dec; the done one is left out), Q8 (8 Dec); no file paths in what the owner reads');
    ok(o.needs.filter((n) => n.kind === 'question').every((n) => /^Q\d+$/.test(n.id)) && o.needs.filter((n) => n.kind !== 'question').every((n) => n.id === undefined),
      'S8 a question row carries its Q-id (so Ask can name the source); a sprint ask or an anomaly row has none');
    {   // S13–S17: the app writes a pressed answer (S8-4), after a confirm, and only that one line
      const { answerQuestion } = await import('../needs.mjs');
      const qf = path.join(pj, 'loop/QUESTIONS.md'), keep = readFileSync(qf, 'utf8');
      const pre = answerQuestion(pj, { id: 'Q7', text: 'Keep', today: '2026-12-10' });
      ok(pre.ok && pre.written === false && /^  \*\*Answered 2026-12-10\*\* \(Kimmo, in the app: "Keep"\)$/.test(pre.line) && readFileSync(qf, 'utf8') === keep,
        'S13 without a confirm the reply carries the exact line and nothing is written');
      const w = answerQuestion(pj, { id: 'Q7', text: 'Keep', confirm: true, today: '2026-12-10' });
      const after = readFileSync(qf, 'utf8'), a = keep.split('\n'), b = after.split('\n');
      const added = b.length - a.length;
      const at = b.indexOf(w.line), q7 = b.findIndex((l) => /^- \*\*Q7\b/.test(l)), nextQ = b.findIndex((l, i) => i > q7 && /^- \*\*Q\d/.test(l));
      ok(w.ok && w.written && added === 1 && at > q7 && (nextQ < 0 || at < nextQ) && b.filter((l) => l !== w.line).join('\n') === keep,
        'S14 a confirmed press adds exactly one line, under Q7 and before the next question, and changes nothing else');
      const o2 = overview(pj, { now });
      ok(!o2.needs.some((n) => n.id === 'Q7') && o2.needs.some((n) => n.id === 'Q8'),
        'S15 Q7 leaves Needs you after it is written; Q8 stays');
      ok(/not waiting on you any more|already answered/.test(answerQuestion(pj, { id: 'Q7', text: 'again', confirm: true }).error || '') && readFileSync(qf, 'utf8') === after,
        'S16 answering Q7 a second time is refused and writes nothing');
      writeFileSync(qf, keep);
      const bad = [{ id: 'Q5', text: 'x' }, { id: 'Q2', text: 'x' }, { id: 'Q99', text: 'x' }, { id: '../x', text: 'x' }, { id: 'Q7', text: '  ' }].map((x) => answerQuestion(pj, { ...x, confirm: true }));
      ok(bad.every((r) => !r.ok) && readFileSync(qf, 'utf8') === keep && answerQuestion(pj, { id: 'Q7', text: 'say "no" ' + 'x'.repeat(400) }).line.length < 400 && !/"no"/.test(answerQuestion(pj, { id: 'Q7', text: 'say "no"' }).line.replace(/\(Kimmo, in the app: "/, '')),
        'S17 a question waiting on the PM, one already answered, one that is not there, a made-up id and an empty answer are refused with nothing written; quotes inside the answer are softened and the text is cut at 300');
    }
    ok(o.kpis.map((k) => k.id).join() === 'k3,k1' && o.latest[0].event === 'B-2 done',
      'O8 measures worst first, "not yet needed" left out; latest status row first');
    ok(o.happened.join(' ').includes('2 backlog items were ticked done') && o.happened.join(' ').includes('1 of 2 changes passed on the first try'),
      'O9 What happened says the same figures in sentences');
    const early = overview(pj, { now: Date.parse('2026-12-08T06:00:00'), window: 'today' });
    ok(early.figures.questions.asked === 1 && early.figures.yourMinutes === 0,
      'O13 Today at 6 in the morning: Q8, asked today, counts; your time with a record but nothing today is 0, not "not measured yet"');
    const sp = overview(pj, { now, window: 'sprint' });
    ok(sp.since.startsWith('2026-12-0') && sp.figures.itemsDone === 2 && Date.parse(sp.since) <= Date.parse('2026-12-02T00:00:00Z') + 864e5,
      'O10 This sprint starts at the plan\'s confirmedOn (2 Dec)');
    // No records: a repo with a backlog but no check log, effort record or person time.
    for (const f of ['harness/dashboard/checks.jsonl', 'harness/dashboard/effort.jsonl', 'harness/time.jsonl']) rmSync(path.join(pj, f));
    const n0 = overview(pj, { now });
    ok(n0.figures.checkRuns === null && n0.figures.agentMinutes === null && n0.figures.yourMinutes === null && n0.backlog.greenFirst === null
      && ['Check runs are not measured yet.', 'Agent time is not measured yet.', 'Your time is not measured yet.'].every((s) => n0.happened.includes(s)),
      'O11 with no checks.jsonl, effort.jsonl or time.jsonl, those figures are null and say "not measured yet", never 0');
    ok(n0.recordedAt && n0.recordedAt.effort === null && n0.recordedAt.checks === null,
      'O11b with no records, recordedAt says null (the page shows "never"), not a made-up time');
    // effort.jsonl is git-ignored: a fresh copy (Build's work/<id>) has none, and then null is the right answer.
    const effAt = overview(L.ROOT).recordedAt?.effort;
    ok((existsSync(path.join(L.ROOT, 'harness/dashboard/effort.jsonl')) ? /^\d{4}-\d{2}-\d{2}T/.test(effAt || '') : effAt === null) && readFileSync(path.join(import.meta.dirname, '..', 'index.html'), 'utf8').includes('id="ovStamp"'),
      'O11c on Botracer, recordedAt.effort is the effort record\'s file time, and the page has the "last refreshed" line');
    // On Botracer itself: the backlog's done count against grep. A public clone has neither backlog.md nor
    // private/ (Q63), so O12 and O14 have nothing of our own to count there.
    if (existsSync(path.join(L.ROOT, 'backlog.md')) || existsSync(path.join(L.ROOT, 'private'))) {
    const ob = overview(L.ROOT);
    const g = (re) => ['backlog.md'].filter((f) => existsSync(path.join(L.ROOT, f)))
      .reduce((n, f) => n + Number(spawnSync('grep', ['-cE', re, path.join(L.ROOT, f)], { encoding: 'utf8' }).stdout.trim() || 0), 0);
    // H91: a cancelled card (a `- **cancelled**:` line under it) is in no count, so grep's figures leave those out too.
    const cx = (done) => readFileSync(path.join(L.ROOT, 'backlog.md'), 'utf8').split(/^(?=#{2,3} \[[ xX]\] [A-Za-z0-9_-]+\.)/m)
      .filter((c) => /^- \*\*cancelled\*\*:\s*\S/m.test(c) && (done == null || /^#{2,3} \[[xX]\]/.test(c) === done)).length;
    ok(ob.backlog.done === g('^#{2,3} \\[[xX]\\] [A-Za-z0-9_-]+\\.') - cx(true) && ob.backlog.total === g('^#{2,3} \\[[ xX]\\] [A-Za-z0-9_-]+\\.') - cx(),
      `O12 on Botracer, done ${ob.backlog.done} of ${ob.backlog.total} equals grep over its backlog files`);
    {
      // Items done in the window = card ids [x] in the committed backlog now and not at the window's start, by git and grep in a shell.
      const sinceS = Math.floor(Date.parse(ob.since) / 1000), nowS = Math.floor(Date.parse(ob.now) / 1000);
      const idsAt = (t) => `for r in HEAD $(git -C "$1" rev-parse --abbrev-ref @{u} 2>/dev/null); do c=$(git -C "$1" rev-list -1 --before=@${t} $r); [ -n "$c" ] && git -C "$1" show $c:backlog.md | grep -oE '^#{2,3} \\[[xX]\\] [A-Za-z0-9_-]+\\.' | grep -oE '[A-Za-z0-9_-]+\\.$'; done | sort -u`;
      const lines = (cmd) => new Set(spawnSync('sh', ['-c', cmd, 'sh', L.ROOT], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean));
      const doneNow = lines(idsAt(nowS)), doneThen = lines(idsAt(sinceS));
      const added = [...doneNow].filter((x) => !doneThen.has(x)).length;
      const cf = path.join(L.ROOT, 'harness/dashboard/checks.jsonl');
      const runs = existsSync(cf) ? readFileSync(cf, 'utf8').split('\n').filter((l) => { const m = /"time":"([^"]+)"/.exec(l); return m && m[1] >= ob.since && m[1] <= ob.now; }).length : null;
      ok(ob.figures.itemsDone === added && (runs === null ? ob.figures.checkRuns === null : ob.figures.checkRuns.runs === runs),
        `O14 on Botracer this week: items done ${ob.figures.itemsDone} against git+grep (${added} cards ticked since the window began); check runs ${ob.figures.checkRuns?.runs ?? 'none'} against the log's time strings (${runs ?? 'no log'})`);
    }
    }
  }
  // K — Build (Sprint 6, S6-4, Work Q65): a practice repo shaped like an install, the shipped loop,
  // guard and ready check, the greenfield-loop fixture's fake agent (no model, no spend), a remote on
  // disk under a github.com/ folder and a fake `gh` that records its arguments.
  {
    const { practiceRepo, fakeGh } = await import('./practice.mjs');
    const kb = path.join(base, 'work'); const gh = fakeGh(kb);
    process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
    process.env.CLAUDE_CODE_ENTRYPOINT = 'test'; process.env.ANTHROPIC_API_KEY = 'sk-test'; process.env.GH_TOKEN = 'gh-test'; process.env.OPENAI_API_KEY = 'sk-other';
    const W = await import('../work.mjs');
    W.lookTools(true);   // an earlier section (H27) loaded work.mjs before the fake gh was on PATH: look again
    const practice = (name, o) => practiceRepo(kb, name, o);
    const until = async (f, ms = 120000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) return null; await new Promise((r) => setTimeout(r, 150)); } };
    const ended = (d, id, ms) => until(() => { const b = W.get({ path: d, id }); return b.status === "ended" && b; }, ms);
    const userSide = (d) => ({ head: sh(d, 'rev-parse', 'HEAD').stdout, branch: sh(d, 'rev-parse', '--abbrev-ref', 'HEAD').stdout, files: JSON.stringify(snapshot(d)) });
    const onRemote = (p, b) => p.onRemote(b);
    const ghCalls = gh.calls;
    const prCreate = () => ghCalls().filter((c) => /^pr\ncreate\n/.test(c));

    // K1 ready red turns Build off, with the reason, and nothing is made
    const nc = practice('nocarry', { carry: false });
    const rd = await W.ready({ path: nc.d });
    const refused = await W.start({ path: nc.d, id: 'B1' });
    ok(rd.ready === false && rd.checks.some((c) => c.level === 'red' && /local\.env is missing/.test(c.text)) && !refused.ok && refused.ready?.ready === false
      && !existsSync(W.treeOf(nc.d, 'B1')) && !sh(nc.d, 'rev-parse', '--verify', '--quiet', 'work/B1').stdout, 'K1 a red ready check (a carried file missing) refuses Build with the reason; no copy, no branch');

    // K2 the list is the loop's own dry run
    const g1 = practice('green');
    const before = userSide(g1.d);
    const it = await W.items({ path: g1.d });
    ok(it.ok && it.items.find((i) => i.id === 'B1')?.pick && it.items.find((i) => i.id === 'H1')?.reasons.join().includes('nice-to-have: not confirmed') && (await W.ready({ path: g1.d })).ready,
      'K2 items come from the loop\'s dry run: B1 and B2 buildable, H1 not, with the loop\'s reason; ready is green');

    // K3 green: built, pushed, a pull request
    ok((await W.start({ path: g1.d, id: 'B1' })).ok, 'K3a Build B1 starts');
    ok((await W.start({ path: g1.d, id: 'B1' })).already === true, 'K3b a second press while it runs starts nothing new');
    const gb = await ended(g1.d, 'B1');
    const order = ['making a separate copy', 'getting the copy ready', 'writing the test', 'test is red', 'building (attempt 1', 'checking', 'reviewing', 'landing on work/B1', 'checking the result', 'pushing work/B1', 'opening the pull request'];
    const texts = (gb?.steps || []).map((s) => s.text);
    const idx = order.map((o) => texts.findIndex((t) => t.startsWith(o)));
    // H43: the last step is the merge; this fake gh can't show the pull request, so it waits for a person.
    ok(gb?.state === 'green' && idx.every((x, i) => x >= 0 && (i === 0 || x > idx[i - 1])) && gb.steps.slice(0, -1).every((s) => s.state === 'done') && gb.steps.at(-1).text === 'not merged yet',
      `K3c green: every step shown, in order, all done (${texts.length} steps)`);
    const gc = ghCalls().filter((c) => /^pr\ncreate\n/.test(c));
    ok(gb?.pushed && onRemote(g1, 'work/B1') && gb.pr === 'https://github.com/acme/shop/pull/7' && gc.length === 1 && /--repo\nacme\/green\n--base\nmain\n--head\nwork\/B1\n/.test(gc[0]) && !gc[0].includes('--draft'),
      'K3d work/B1 is on the remote and the pull request is opened on that repo against main, not as a draft');
    ok(JSON.stringify(userSide(g1.d)) === JSON.stringify(before) && sh(g1.d, 'show', 'work/B1:backlog.md').stdout.includes('## [x] B1.'),
      "K3e the user's checkout is untouched (same branch, commit, files); B1 is [x] on work/B1 only");
    ok(gb?.spend === null && /attempts: 1 of 2/.test(gb?.reason || '') && /review: findings none/.test(gb?.reason || ''), 'K3f the end line comes from the loop\'s done commit (attempts), spend not reported by the fake agent');

    // K4 finished with gaps: the loop landed it, check.mjs is red in the copy afterwards
    const gp = practice('gaps', { gaps: true });
    await W.start({ path: gp.d, id: 'B1' });
    const gpb = await ended(gp.d, 'B1');
    ok(gpb?.state === 'gaps' && gpb.gaps.some((g) => /CHANGES\.md/.test(g)) && gpb.pushed && prCreate().pop()?.includes('--draft') && /\[gaps\] B1/.test(prCreate().pop()),
      'K4 finished with gaps: done by the loop but check.mjs red in the copy; the red line shown, a draft pull request marked [gaps]');

    // K5 needs an answer: the loop parked it
    // H32: parked with nothing built (only the loop's parked commit) opens no pull request (parked-no-pr.test.mjs).
    const pk = practice('parked'); pk.mode('not-red'); const prsBefore = prCreate().length;
    await W.start({ path: pk.d, id: 'B1' });
    const pkb = await ended(pk.d, 'B1');
    ok(pkb?.state === 'answer' && /not red first/.test(pkb.reason) && prCreate().length === prsBefore && !pkb.pr,
      `K5 needs an answer: parked by the loop, its reason shown ("${(pkb?.reason || '').slice(0, 50)}"), and no pull request, since nothing was built`);

    // K6-K8 Stop, Resume, Throw away
    const st = practice('stop'); st.mode('sleep');
    await W.start({ path: st.d, id: 'B1' });
    await until(() => W.get({ path: st.d, id: 'B1' }).steps?.some((s) => s.text === 'writing the test'));
    ok(W.stop({ path: st.d, id: 'B1' }).ok, 'K6a Stop while the agent works');
    const stb = await ended(st.d, 'B1', 20000);
    ok(stb?.state === 'stopped' && sh(st.d, 'rev-parse', '--verify', '--quiet', 'work/B1').stdout && existsSync(W.treeOf(st.d, 'B1')) && !onRemote(st, 'work/B1') && !stb.pushed,
      'K6b stopped within seconds: the branch and the copy are kept, nothing pushed');
    st.mode('good');
    ok((await W.start({ path: st.d, id: 'B1', resume: true })).ok, 'K7a Resume starts again from the branch');
    const rsb = await ended(st.d, 'B1');
    ok(rsb?.state === 'green' && rsb.pushed && onRemote(st, 'work/B1'), 'K7b the resumed build ends green and pushed');
    const tw = W.discard({ path: st.d, id: 'B1' });
    ok(tw.ok && !existsSync(W.treeOf(st.d, 'B1')) && !sh(st.d, 'rev-parse', '--verify', '--quiet', 'work/B1').stdout && W.get({ path: st.d, id: 'B1' }).status === 'gone'
      && /still on the remote/.test(tw.note) && onRemote(st, 'work/B1'), 'K8 Throw away removes the copy, the branch and the record; the pushed branch stays on the remote and the answer says so');
    // A run the app lost (quit, sleep): saved as running, no process here
    mkdirSync(W.workDir(st.d), { recursive: true });
    writeFileSync(path.join(W.workDir(st.d), 'B2.json'), JSON.stringify({ id: 'B2', status: 'running', steps: [{ text: 'building (attempt 1 of 2)', state: 'now' }] }));
    const lost = W.get({ path: st.d, id: 'B2' });
    ok(lost.state === 'stopped' && /quit or sleep/.test(lost.reason), 'K9 a build saved as running with no process (the app quit or slept) shows as stopped, with Resume');

    // K10 two builds at once don't touch each other or the user's checkout
    const two = practice('two'); const tb = userSide(two.d);
    ok((await W.start({ path: two.d, id: 'B1' })).ok && (await W.start({ path: two.d, id: 'B2' })).ok, 'K10a B1 and B2 start together');
    const [b1, b2] = [await ended(two.d, 'B1'), await ended(two.d, 'B2')];
    const bl = (b) => sh(two.d, 'show', `${b}:backlog.md`).stdout;
    ok(b1?.state === 'green' && b2?.state === 'green' && /## \[x\] B1\./.test(bl('work/B1')) && /## \[ \] B2\./.test(bl('work/B1')) && /## \[x\] B2\./.test(bl('work/B2')) && /## \[ \] B1\./.test(bl('work/B2'))
      && JSON.stringify(userSide(two.d)) === JSON.stringify(tb) && sh(two.d, 'branch', '--list', 'loop/*').stdout === '', "K10b both green, each branch has only its own item done, the user's checkout untouched, no loop/ branch left");

    // K11 what the agent actually got: no Claude keys, no tokens; the tools looked up
    const ag = two.agentEnv();
    ok(ag.includes('LOOP_STEP=') && !/^ANTHROPIC_API_KEY=/m.test(ag) && !/^CLAUDE_CODE_ENTRYPOINT=/m.test(ag) && !/^GH_TOKEN=/m.test(ag) && !/^OPENAI_API_KEY=/m.test(ag)
      && W.childEnv({}, { agent: false }).GH_TOKEN === 'gh-test' && W.childEnv().PATH.split(path.delimiter).includes(path.dirname(W.lookTools().git.path)),
      'K11 the agent ran without inherited Claude keys or tokens (its own env, as recorded); push and gh keep GH_TOKEN');

    // K12 a person's loop/<id> or work/<id> is never touched
    const hand = practice('hand');
    sh(hand.d, 'checkout', '-q', '-b', 'loop/B1'); writeFileSync(path.join(hand.d, 'half.txt'), 'left for a person\n'); sh(hand.d, 'add', 'half.txt'); sh(hand.d, 'commit', '-qm', 'half done'); sh(hand.d, 'checkout', '-q', 'main');
    const handSha = sh(hand.d, 'rev-parse', 'loop/B1').stdout;
    const hs = await W.start({ path: hand.d, id: 'B1' });
    const hd = W.discard({ path: hand.d, id: 'B1' });
    ok(!hs.ok && /loop\/B1 already exists/.test(hs.error) && !hd.ok && sh(hand.d, 'rev-parse', 'loop/B1').stdout === handSha && !existsSync(W.treeOf(hand.d, 'B1')),
      'K12 a loop/B1 left by a hand run: Build refuses and says why, Throw away with no build of its own refuses; the branch keeps its commit');

    // K13 Stop while the copy is being got ready, then Resume: the copy step runs again
    const ins = practice('install', { install: true }); ins.installMode('slow');
    await W.start({ path: ins.d, id: 'B1' });
    await until(() => W.get({ path: ins.d, id: 'B1' }).steps?.some((s) => s.text === 'getting the copy ready'));
    await new Promise((res) => setTimeout(res, 500));
    W.stop({ path: ins.d, id: 'B1' });
    const insStopped = await ended(ins.d, 'B1', 20000);
    ins.installMode('fast');
    await W.start({ path: ins.d, id: 'B1', resume: true });
    const insb = await ended(ins.d, 'B1');
    ok(insStopped?.state === 'stopped' && insb?.state === 'green' && insb.steps.some((s) => s.text === 'getting the copy ready') && existsSync(path.join(W.treeOf(ins.d, 'B1'), 'node_modules/.installed')),
      'K13 stopped while installing, Resume gets the copy ready again (dependencies installed) and ends green');

    // K14 stopped after the change landed but before the loop's done commit
    const mid = practice('midland'); mid.mode('sleep');
    await W.start({ path: mid.d, id: 'B1' });
    await until(() => W.get({ path: mid.d, id: 'B1' }).steps?.some((s) => s.text === 'writing the test'));
    W.stop({ path: mid.d, id: 'B1' }); await ended(mid.d, 'B1', 20000);
    const mt = W.treeOf(mid.d, 'B1');
    sh(mt, 'reset', '-q', '--hard'); sh(mt, 'clean', '-qfd'); sh(mt, 'checkout', '-q', '-f', 'work/B1'); sh(mt, 'commit', '-q', '--allow-empty', '-m', 'loop: B1: Show free seats in a class (I1)');
    mid.mode('good');
    await W.start({ path: mid.d, id: 'B1', resume: true });
    const midb = await ended(mid.d, 'B1');
    ok(midb?.state === 'answer' && /before the loop marked B1 done/.test(midb.reason), 'K14 Resume after a stop between landing and "done": needs an answer that says so, not a "not red first" park');

    // K15 the end state is the loop's newest verdict, not an older commit an agent forged
    const fg = practice('forged'); fg.mode('forge-done');
    await W.start({ path: fg.d, id: 'B1' });
    const fgb = await ended(fg.d, 'B1');
    const subj = sh(fg.d, 'log', '--format=%s', 'main..work/B1').stdout.split('\n');
    ok(subj[0] === 'loop: B1 parked' && subj.includes('loop: B1 done') && fgb?.state === 'answer', `K15 a forged "loop: B1 done" under the loop's "parked": needs an answer, not green (${fgb?.state})`);

    // K16 the API takes item ids only
    writeFileSync(path.join(W.workDir(g1.d), '..', 'secret.json'), JSON.stringify({ status: 'ended', secret: 'outside' }));
    ok(W.get({ path: g1.d, id: '../secret' }).status === 'gone' && !W.stop({ path: g1.d, id: '../x' }).ok && !W.discard({ path: g1.d, id: '../x' }).ok,
      'K16 an id with a path in it is refused by get, stop and discard');

    // K17-K20 the board (W2): every card where git puts it, read only
    const bd = practice('board');
    const col = (b, c) => (b.columns?.[c] || []).map((x) => x.id).join(',');
    const pushSide = (b) => { sh(bd.d, 'branch', '-q', b, 'main'); sh(bd.d, 'push', '-q', 'origin', b); sh(bd.d, 'branch', '-q', '-D', b); };
    // Done on the base: B3 is [x] on main (a person's commit); H1 is open but the loop won't take it.
    writeFileSync(path.join(bd.d, 'backlog.md'), readFileSync(path.join(bd.d, 'backlog.md'), 'utf8') + '\n## [x] B3. Opening hours page\n- **done**: 2026-12-01\n');
    sh(bd.d, 'commit', '-qam', 'B3 done by hand'); sh(bd.d, 'push', '-q', 'origin', 'main');
    const bdBefore = userSide(bd.d);
    const bv0 = await W.board({ path: bd.d });
    ok(bv0.ok && col(bv0, 'backlog') === 'B1,B2,H1' && col(bv0, 'done') === 'B3' && !col(bv0, 'doing') && !col(bv0, 'review')
      && bv0.columns.backlog.find((c) => c.id === 'B1').pick && /nice-to-have: not confirmed/.test(bv0.columns.backlog.find((c) => c.id === 'H1').reasons.join()),
      `K17 nothing started: Backlog B1, B2, H1 (H1 with the loop's reason), Done B3 (${JSON.stringify(bv0.columns && Object.fromEntries(Object.entries(bv0.columns).map(([k, v]) => [k, v.map((x) => x.id)])))})`);
    // B1 built here and opened as a pull request; B2 pushed by someone else, no pull request yet.
    await W.start({ path: bd.d, id: 'B1' }); const bb1 = await ended(bd.d, 'B1');
    pushSide('work/B2');
    gh.prs([{ number: 7, headRefName: 'work/B1', title: 'B1 Show free seats in a class (I1)', url: 'https://github.com/acme/board/pull/7', isDraft: false }]);
    const bv1 = await W.board({ path: bd.d });
    const rB1 = bv1.columns?.review.find((c) => c.id === 'B1'); const dB2 = bv1.columns?.doing.find((c) => c.id === 'B2');
    ok(bb1?.state === 'green' && col(bv1, 'review') === 'B1' && rB1.state === 'green' && rB1.pr.number === 7 && col(bv1, 'doing') === 'B2' && dB2.pushed && !dB2.here && col(bv1, 'backlog') === 'H1' && col(bv1, 'done') === 'B3',
      'K18 a pull request from work/B1 → Review (green); work/B2 on the remote with no pull request → Doing (pushed, not from this Mac)');
    // A draft marked "needs an answer" → Review, Needs help; a closed one whose branch is gone → back in Backlog.
    gh.prs([{ number: 7, headRefName: 'work/B1', title: 'B1 Show free seats in a class (I1)', url: 'https://github.com/acme/board/pull/7', isDraft: false },
      { number: 8, headRefName: 'work/B2', title: '[needs an answer] B2 Cancel a booking (I2)', url: 'https://github.com/acme/board/pull/8', isDraft: true }]);
    const bv2 = await W.board({ path: bd.d });
    const hB2 = bv2.columns?.review.find((c) => c.id === 'B2');
    gh.prs([{ number: 7, headRefName: 'work/B1', title: 'B1 Show free seats in a class (I1)', url: 'https://github.com/acme/board/pull/7', isDraft: false }]);
    sh(bd.d, 'push', '-q', 'origin', '--delete', 'work/B2');
    const bv3 = await W.board({ path: bd.d });
    ok(hB2?.state === 'help' && hB2.pr.draft && col(bv3, 'backlog') === 'B2,H1' && col(bv3, 'review') === 'B1',
      'K19 a draft "[needs an answer]" pull request → Review, Needs help; closed and its branch deleted → back in Backlog');
    // Merged on GitHub, branch deleted there, nobody has pulled: Done all the same (the board reads the
    // remote's base); the board changed nothing in the checkout (local main still has B1 open).
    sh(bd.d, 'push', '-q', 'origin', 'work/B1:main'); sh(bd.d, 'push', '-q', 'origin', '--delete', 'work/B1'); gh.prs([]);
    const bv4 = await W.board({ path: bd.d });
    const after = userSide(bd.d);
    ok(col(bv4, 'done') === 'B1,B3' && !col(bv4, 'review') && after.branch === bdBefore.branch && bv4.notes.length === 0,
      `K20 merged on the remote and not pulled → Done; the checkout is untouched (still on its branch, B1 open in its own backlog), no notes (${bv4.notes.join('; ')})`);
    ok(/## \[ \] B1\./.test(readFileSync(path.join(bd.d, 'backlog.md'), 'utf8')), 'K20b the local backlog still has B1 open: the board fetched, it did not pull');
    ok(typeof bv4.branch === 'string' && bv4.branch.length > 0 && /\//.test(bv4.ref || '') , `K20c the board says the checked-out branch (${bv4.branch}) and the ref it read (${bv4.ref})`);

    // K21 built here and pushed, then its pull request closed and the branch deleted: back in Backlog, saying so.
    await W.start({ path: bd.d, id: 'B2' }); const bb2 = await ended(bd.d, 'B2');
    const k21a = await W.board({ path: bd.d });
    sh(bd.d, 'push', '-q', 'origin', '--delete', 'work/B2');
    const k21b = await W.board({ path: bd.d });
    const cB2 = k21b.columns?.backlog.find((c) => c.id === 'B2');
    ok(bb2?.pushed && col(k21a, 'doing') === 'B2' && cB2 && /no open pull request/.test(cB2.closed) && !col(k21b, 'doing'),
      'K21 B2 built here and pushed is in Doing; once its branch is gone with no open pull request it is back in Backlog, and says why');

    // K22 gh fails (signed out): the board says so, it doesn't quietly move Review cards to Doing.
    gh.fail(true); const k22 = await W.board({ path: bd.d }); gh.fail(false);
    ok(k22.ok && k22.notes.some((n) => /Pull requests not read \(gh\): .*gh auth login/.test(n)), `K22 gh failing is said under the board (${k22.notes.join('; ')})`);

    // K23 the loop's dry run fails: the board still shows from git, with the loop's error as a note.
    const lp = path.join(bd.d, 'harness/bin/loop.mjs'); const lpText = readFileSync(lp, 'utf8');
    writeFileSync(lp, 'throw new Error("broken on purpose")\n'); const k23 = await W.board({ path: bd.d }); writeFileSync(lp, lpText);
    ok(k23.ok && col(k23, 'done') === 'B1,B3' && k23.notes.some((n) => /dry run failed/.test(n)), `K23 a failing dry run keeps the board, with a note (${k23.notes.join('; ').slice(0, 120)})`);

    // K24 the card's state is the checked-out branch's, even when it is the base (Kimmo, 2026-12-11): H1 ticked
    // and H2 written in a local commit on main, not pushed → H1 Done, H2 in Backlog marked as on main only.
    const bl24 = path.join(bd.d, 'backlog.md');
    writeFileSync(bl24, readFileSync(bl24, 'utf8').replace(/^(#{2,3}) \[ \] H1\./m, '$1 [x] H1.') + '\n## [ ] H2. Written here, not pushed\n');
    sh(bd.d, 'commit', '-qam', 'H1 done, H2 written, not pushed');
    const k24 = await W.board({ path: bd.d });
    const h2 = k24.columns?.backlog.find((c) => c.id === 'H2');
    ok(k24.ok && k24.base === k24.branch && col(k24, 'done').split(',').includes('H1') && !col(k24, 'backlog').split(',').includes('H1') && h2?.only === k24.branch,
      `K24 on the base branch a local tick is Done and a local card is in Backlog, though the remote is behind (${JSON.stringify(k24.columns && Object.fromEntries(Object.entries(k24.columns).map(([k, v]) => [k, v.map((x) => x.id)])))})`);

    // K25 a card id written twice in the backlog is one card on the board (H44 showed twice, 2026-12-11)
    writeFileSync(bl24, readFileSync(bl24, 'utf8') + '\n## [ ] H2. Written here, not pushed\n');
    sh(bd.d, 'commit', '-qam', 'H2 written twice');
    const k25 = await W.board({ path: bd.d });
    const all25 = Object.values(k25.columns || {}).flat().map((c) => c.id);
    ok(k25.ok && all25.filter((i) => i === 'H2').length === 1, `K25 a card written twice in the backlog shows once (${all25.filter((i) => i === 'H2').length}x)`);
    delete process.env.ANTHROPIC_API_KEY; delete process.env.CLAUDE_CODE_ENTRYPOINT; delete process.env.GH_TOKEN; delete process.env.OPENAI_API_KEY;
  }
} catch (err) {
  console.error('runner error:', err);
  rmSync(base, { recursive: true, force: true });
  process.exit(3);
}
rmSync(base, { recursive: true, force: true });
console.log(fails.length ? `app: ${fails.length} red` : 'app: all green');
process.exit(fails.length ? 1 : 0);
