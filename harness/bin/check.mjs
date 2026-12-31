#!/usr/bin/env node
// The commit gate: one green/red signal. Fails closed (INSTALL.md rule 6).
//   1. private names: none in any tracked or staged file (worst break of B1)
//   2. ratchet: no new shellcheck findings, every Node script parses (row I)
//   3. replay: no confirmed case red on the current installer (row C, free mode)
//   4. modules: every catalogue part, card and G-step in exactly one module (docs/MODULES.md, IN-1)
//   5. siblings: a check id shared across fixtures matches, or says why not (LESSONS, L9)
//   7. shipped: the page scripts an install copies match the ones Botracer runs (template/harness/bin/)
//   8. coming: what still says "coming" can only go down (BE-DONE, Sprint 4 S4-0)
//   8b. wordcaps: the lessons file and the installed rules block under their word caps, a cap only going down (H93)
//   8c. ticked: no commit on the branch says a card is done and leaves it `## [ ]` in backlog.md (L32)
//  10. qa: the QA module's shipped scripts pass their tests on throw-away repos (harness/test/qa.mjs)
//  11. watch: the Watch module's shipped scripts pass their tests on throw-away repos (harness/test/watch.mjs)
//  12. parts: every other part's proof in harness/test/parts/ passes (harness/test/parts.mjs)
//  13. tests: every tracked *.test.mjs outside sim/fixtures/, designer/ and template/ passes under node --test,
//      so a test the loop or a session adds is checked from then on (Sprint 7, S7-1; L21 proposed)
//   9. plan: on a sprint/NN branch, loop/sprints/NN/plan.md exists and is confirmed (LESSONS, L12)
// Time limits (Kimmo, 2026-12-14: "tests definitely need a timeout ... A simple ticket cannot take more than
// 30min"): each part below is stopped after 3 minutes and goes red as too slow (CHECK_GATE_MS changes it);
// a whole check over 6 minutes warns, so a loop attempt keeps most of its 60 minutes (caps.minutesPerStep) for the work.
// Every run is logged to harness/dashboard/checks.jsonl by checklog.mjs (CONSOLE-1): each gate's id and result.
// The same code already checked green is not checked again (S7-2, checklog.mjs seenGreen): the same staged
// tree and branch, a clean folder, the same carried files, under 12 hours. CHECK_FRESH=1 runs it anyway.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { ROOT, patterns, scanTree } from './names.mjs';
import { logRun, seenGreen } from './checklog.mjs';

let red = 0;
const gates = [];
// Each gate's time is the time since the previous mark (harness overhead, 2026-12-15; checklog.mjs reads it).
let lastMark = Date.now();
const mark = (id, ok) => { const now = Date.now(); gates.push({ id, result: ok ? 'green' : 'red', ms: now - lastMark }); lastMark = now; if (!ok) red++; };
// A run that throws before the end still blocks the commit, so it is logged too, as red.
let logged = false;
process.on('exit', () => { if (!logged) logRun(ROOT, [...gates, { id: 'crashed', result: 'red' }]); });
// A git hook runs this with GIT_DIR, GIT_INDEX_FILE and friends set. In a worktree GIT_DIR is an absolute
// path, so a test that runs git in a throw-away repo would commit into this branch instead (2026-12-02:
// two "init"/"harness" commits and a lost index). Every check below runs without them; git still finds
// this repo from its folder. names.mjs runs in this process and keeps the hook's index.
// CHECK_FRESH and CHECK_GATE_MS are this run's own switches; a part's test that runs check.mjs or checklog
// itself must not inherit them (CHECK_FRESH=1 turned 2 of checklog's 17 red, 2026-12-14).
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && k !== 'CHECK_FRESH' && k !== 'CHECK_GATE_MS'));
// Everything run below gets one temp folder, removed at the end: tests left 17,220 folders, 16 GB, behind (2026-12-26).
ENV.TMPDIR = mkdtempSync(path.join(tmpdir(), 'botracer-check-'));
process.on('exit', () => { try { rmSync(ENV.TMPDIR, { recursive: true, force: true }); } catch { /* a test's child still writes */ } });

const GATE_MS = Number(process.env.CHECK_GATE_MS) || 3 * 60000;
const BUDGET_MS = 6 * 60000; const T0 = Date.now();
const LIMIT = GATE_MS >= 60000 ? `${+(GATE_MS / 60000).toFixed(1)} min` : `${Math.round(GATE_MS / 1000)} s`;
// One part of the check, stopped at GATE_MS. Output goes to a file, not a pipe: a test's own child left
// running would hold a pipe open and keep spawnSync waiting past its limit (seen 2026-12-14, qa.mjs).
function timed(cmd, args) {
  const f = path.join(tmpdir(), `check-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.log`);
  const fd = openSync(f, 'w');
  const r = spawnSync(cmd, args, { cwd: ROOT, env: ENV, stdio: ['ignore', fd, fd], timeout: GATE_MS, killSignal: 'SIGKILL' });
  closeSync(fd); const out = readFileSync(f, 'utf8'); rmSync(f, { force: true });
  if (r.error?.code === 'ETIMEDOUT' || r.signal === 'SIGKILL') return { status: 124, stdout: `${out}\ntoo slow: stopped after ${LIMIT} (the limit for one part of the check)`, stderr: '' };
  return { status: r.status, stdout: out, stderr: '' };
}
if (process.env.CHECK_FRESH !== '1') {
  const seen = seenGreen(ROOT);
  if (seen) {
    console.log(`green check: this code was checked green at ${seen.checkedAt} on ${seen.branch || 'no branch'}; not run again (CHECK_FRESH=1 runs it)`);
    logRun(ROOT, [{ id: 'reused', result: 'green' }], { checkedAt: seen.checkedAt }); logged = true;
    console.log('check: all green');
    process.exit(0);
  }
}
const pats = patterns();
// A public clone has no private/ folder at all, so it has no word list either: skip the gate with a
// note there. Where private/ exists, a missing list still fails closed (Q63, 2026-12-05).
const hasPrivate = existsSync(path.join(ROOT, 'private'));
if ((!pats || !pats.length) && !hasPrivate) {
  console.log('skip  names: no private/ folder (a public clone); add private/harness-names.txt to scan for your own names');
  // Not logged as a gate: the run log counts anything not green as red.
} else if (!pats || !pats.length) {
  console.log('RED   names: no word list at private/harness-names.txt; refusing to pass (RUNBOOK: Finish setup)');
  mark('names', false);
} else {
  const hits = scanTree(ROOT, pats);
  for (const h of hits) console.log(`RED   names: private name at ${h}`);
  mark('names', !hits.length);
  if (!hits.length) console.log(`green names: ${pats.length} patterns, no hits`);
}

for (const gate of ['ratchet.mjs', 'replay.mjs', 'modules.mjs', 'siblings.mjs', 'coming.mjs', 'skillwhen.mjs', 'wordcaps.mjs', 'ticked.mjs']) {
  const r = timed(process.execPath, [path.join(ROOT, 'harness/bin', gate)]);
  const last = `${r.stdout}${r.stderr}`.trim().split('\n').pop();
  mark(gate.replace(/\.mjs$/, ''), r.status === 0);
  if (r.status === 0) console.log(`green ${gate}: ${last}`);
  else console.log(`RED   ${gate}: ${last}`);
}

// Every installed skill says when to use it (S8-7): the step goes red on a bare description, and its test
// seeds one to prove that. Then the report-only look for lines that pull against each other (S8-8): it never fails.
{
  const t = timed(process.execPath, [path.join(ROOT, 'harness/test/skillwhen.mjs')]);
  mark('skillwhen-test', t.status === 0);
  console.log(t.status === 0 ? `green skillwhen-test: ${`${t.stdout}`.trim().split('\n').pop()}` : `RED   skillwhen-test: ${`${t.stdout}${t.stderr}`.trim().split('\n').pop()}; details: node harness/test/skillwhen.mjs`);
  const ct = timed(process.execPath, [path.join(ROOT, 'harness/test/clash.mjs')]);
  mark('clash-test', ct.status === 0);
  console.log(ct.status === 0 ? `green clash-test: ${`${ct.stdout}`.trim().split('\n').pop()}` : `RED   clash-test: ${`${ct.stdout}${ct.stderr}`.trim().split('\n').pop()}; details: node harness/test/clash.mjs`);
  const c = timed(process.execPath, [path.join(ROOT, 'harness/bin/clash.mjs')]);
  console.log(`info  ${`${c.stdout}`.trim().split('\n').pop()}; list them: node harness/bin/clash.mjs`);
  const cs = timed(process.execPath, [path.join(ROOT, 'harness/bin/commitsize.mjs')]);
  console.log(`info  ${`${cs.stdout}`.trim().split('\n').pop()} (L27, report only; list them: node harness/bin/commitsize.mjs)`);
}

// The page scripts the installer copies into an install (template/harness/bin/, INSTALL.md Step 2.5
// and G10) are the ones Botracer runs on itself: a copy that drifted is red. Fix by copying again.
{
  const { readdirSync, readFileSync, existsSync } = await import('node:fs');
  const dir = path.join(ROOT, 'template/harness/bin');
  const shipped = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.mjs')) : [];
  const drift = shipped.filter((f) => !existsSync(path.join(ROOT, 'harness/bin', f)) || !readFileSync(path.join(dir, f)).equals(readFileSync(path.join(ROOT, 'harness/bin', f))));
  mark('shipped', !drift.length);
  if (drift.length) { console.log(`RED   shipped: template/harness/bin/ differs from harness/bin/ in ${drift.join(', ')}; copy harness/bin/<file> over it`); }
  else console.log(`green shipped: ${shipped.length} page scripts match harness/bin/`);
}

// The QA module's shipped scripts (template/harness/bin/), run inside throw-away repos (docs/QA-MODULE.md).
{
  const r = timed(process.execPath, [path.join(ROOT, 'harness/test/qa.mjs')]);
  const last = `${r.stdout}${r.stderr}`.trim().split('\n').pop();
  mark('qa', r.status === 0);
  if (r.status === 0) console.log(`green qa: ${last}`);
  else { console.log(`RED   qa: ${last}; details: node harness/test/qa.mjs`); }
}

// The Watch module's shipped scripts (G14). Cases that need a local port say "skipped" in a sandbox.
{
  const r = timed(process.execPath, [path.join(ROOT, 'harness/test/watch.mjs')]);
  const last = `${r.stdout}${r.stderr}`.trim().split('\n').pop();
  mark('watch', r.status === 0);
  if (r.status === 0) console.log(`green watch: ${last}`);
  else { console.log(`RED   watch: ${last}; details: node harness/test/watch.mjs`); }
}

// Every other catalogue part's proof, one file per part (harness/test/parts/).
{
  const r = timed(process.execPath, [path.join(ROOT, 'harness/test/parts.mjs')]);
  const last = `${r.stdout}${r.stderr}`.trim().split('\n').pop();
  mark('parts', r.status === 0);
  if (r.status === 0) console.log(`green parts: ${last}`);
  else {   // name the red part and its own lines here: CI's fresh copy can go red where a rerun is green (2026-12-16)
    const redLines = `${r.stdout}${r.stderr}`.split('\n').filter((l) => /^RED /.test(l) || /^ {6}/.test(l)).slice(0, 40);
    console.log(`RED   parts: ${last}; details: node harness/test/parts.mjs${redLines.length ? `\n${redLines.join('\n')}` : ''}`);
  }
}

// The installer app writes harness/choices.json from the manifests (IN-9a); its logic test keeps
// a manifest change from silently breaking that file. Needs git; no port, no browser.
{
  const r = timed(process.execPath, [path.join(ROOT, 'plugin/app/test/run.mjs')]);
  const last = `${r.stdout}${r.stderr}`.trim().split('\n').pop();
  mark('app', r.status === 0);
  if (r.status === 0) console.log(`green app: ${last}`);
  else { console.log(`RED   app: ${last}`); }
}

// Every tracked test file runs (S7-1): a test added by the loop or a session is part of the check from then on.
{
  const ls = spawnSync('git', ['ls-files', '*.test.mjs'], { cwd: ROOT, encoding: 'utf8', env: ENV });
  const files = ls.stdout.split('\n').filter((f) => f && !/^(sim\/fixtures|designer|template)\//.test(f));
  if (!files.length) { mark('tests', true); console.log('green tests: no *.test.mjs files'); }
  else {
    const r = timed(process.execPath, ['--test', ...files]);
    mark('tests', r.status === 0);
    const out = `${r.stdout}${r.stderr}`;
    const fail = out.match(/^(?:# |ℹ )fail (\d+)/m)?.[1];
    // Name the files that failed, not every file run (a list of all 12 read as 12 broken, 2026-12-13).
    const bad = [...new Set([...out.matchAll(/^\s*test at (\S+?):\d+:\d+/gm)].map((m) => m[1]))];
    if (r.status === 0) console.log(`green tests: ${files.length} file(s) under node --test`);
    else if (r.status === 124) console.log(`RED   tests: too slow: stopped after ${LIMIT} (the limit for one part of the check)`);
    else {
      console.log(`RED   tests: ${fail || 'some'} failing in ${(bad.length ? bad : files).join(', ')}; run node --test <file>`);
      // Say which tests failed and why, so a red that only shows on CI can be read from its log (2026-12-23).
      const why = out.split(/^✖ failing tests:\s*$/m)[1];
      if (why) console.log(why.split('\n').filter((l) => l.trim()).slice(0, 40).map((l) => `      ${l}`).join('\n'));
    }
  }
}

// H36: a new card under Build or Harden carries acceptance criteria and a test plan. A warning only, never
// red, and not a gate: old cards (with a done when) are left alone until the PM next refines them.
try {
  const { cardWarnings } = await import('./cardshape.mjs');
  const { open: openBacklog } = await import('./backlog.mjs');
  const w = cardWarnings(openBacklog(ROOT).text());
  if (w.length) for (const x of w) console.log(`warn  cards: ${x.id} lacks ${x.missing.join(' and ')} (the PM adds them when it refines the card)`);
  else console.log('green cards: new cards carry acceptance criteria and a test plan');
} catch (e) { console.log(`warn  cards: not read (${e.message})`); }

// H39: every card in the current sprint is ready by the loop's own rule (`sprint.mjs --check`), or a person does it.
{
  const r = timed(process.execPath, [path.join(ROOT, 'harness/bin/sprint.mjs'), '--check']);
  const out = `${r.stdout}${r.stderr}`.trim().split('\n');
  mark('sprint-ready', r.status === 0);
  if (r.status === 0) console.log(`green sprint-ready: ${out.pop().replace(/^green\s+sprint:\s*/, '')}`);
  else console.log(out.filter((l) => /^RED\b/.test(l)).map((l) => l.replace(/^RED\s+/, 'RED   sprint-ready: ')).join('\n') || `RED   sprint-ready: ${out.pop()}`);
}

// L12: no work on a sprint branch without its confirmed plan. Off any sprint/NN branch, nothing to check.
{
  const b = spawnSync('git', ['branch', '--show-current'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
  const m = /^sprint\/(\d+)$/.exec(b);
  if (m) {
    const { readFileSync, existsSync } = await import('node:fs');
    const f = path.join(ROOT, 'loop/sprints', m[1].padStart(2, '0'), 'plan.md');
    const rel = path.relative(ROOT, f);
    if (!existsSync(f)) { mark('plan', false); console.log(`RED   plan: on ${b} with no ${rel}; write the plan first (/pm), Kimmo confirms it`); }
    else if (!/^confirmedOn:[ \t]*\S/m.test(readFileSync(f, 'utf8'))) { mark('plan', false); console.log(`RED   plan: ${rel} isn't confirmed (confirmedBy/confirmedOn empty); Kimmo confirms it first`); }
    else { mark('plan', true); console.log(`green plan: ${rel} confirmed`); }
  }
}

{ const ms = Date.now() - T0; if (ms > BUDGET_MS) console.log(`warn  time: the check took ${(ms / 60000).toFixed(1)} min, over its ${BUDGET_MS / 60000}-min budget; a building step of the loop has 60 min in all`); }
logRun(ROOT, gates); logged = true;
console.log(red ? `check: ${red} red` : 'check: all green');
process.exit(red ? 1 : 0);
