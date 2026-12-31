#!/usr/bin/env node
// IN-7's check: node plugin/wizard/test/run.mjs
// Puts what Claude Code would have written for the install-picker fixture (test/install-picker/) into a
// throwaway target, starts server.mjs on it, drives the page in headless Chrome (designer/tests/golden/cdp.mjs,
// no dependencies; the repo's browser checks use it instead of Playwright), and checks:
//   A  Recommended + weekly report + dev session workflow → "Install 8 parts" on, and the file it writes
//      passes modules.mjs --choices (IN-2) with those picks.
//   B  Alerts (needed by rows F, G) unticked with no waiver reason → Install stays off; a past revisit
//      date keeps it off; who, why and a later date turn it on.
//   C  Robin's own path (truth.md) → the written file passes the fixture's confirmed choices checks
//      (CHOICES-FILE, CHOICES-PICKS, WAIVER-RECORDED, CHOICES-GROUPED from sim/fixtures/install-picker/checks.json).
//   D  Nothing in the target changed except harness/choices.json.
// Exit: 0 pass, 1 a check failed, 2 skipped (no Chrome), 3 runner error.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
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
const addDays = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

function freshTarget() {
  const t = mkdtempSync(path.join(tmpdir(), 'wizard-target-'));
  mkdirSync(path.join(t, 'harness'));
  cpSync(path.join(HERE, 'install-picker', 'assessment.json'), path.join(t, 'harness', 'assessment.json'));
  cpSync(path.join(HERE, 'install-picker', 'choices.json'), path.join(t, 'harness', 'choices.json'));
  mkdirSync(path.join(t, 'src')); // something else in the repo the page must not touch
  return t;
}
function snapshot(dir) {
  const out = {};
  const walk = (d) => { for (const f of readdirSync(d)) { const p = path.join(d, f); if (statSync(p).isDirectory()) walk(p); else out[path.relative(dir, p)] = createHash('sha1').update(readFileSync(p)).digest('hex'); } };
  walk(dir); return out;
}
function startServer(target) {
  const p = spawn(process.execPath, [path.join(ROOT, 'plugin/wizard/server.mjs'), '--target', target, '--port', '0'], { stdio: ['ignore', 'pipe', 'pipe'] });
  return new Promise((res, rej) => {
    let buf = '';
    const t = setTimeout(() => rej(new Error('server gave no port in 5 s: ' + buf)), 5000);
    p.stdout.on('data', (d) => { buf += d; const m = buf.match(/http:\/\/127\.0\.0\.1:(\d+)\//); if (m) { clearTimeout(t); res({ proc: p, url: m[0] }); } });
    p.stderr.on('data', (d) => { buf += d; });
    p.on('exit', (c) => rej(new Error('server exited ' + c + ': ' + buf)));
  });
}
const readChoices = (t) => JSON.parse(readFileSync(path.join(t, 'harness', 'choices.json'), 'utf8'));
const modulesCheck = (t) => spawnSync(process.execPath, [path.join(ROOT, 'harness/bin/modules.mjs'), '--choices', path.join(t, 'harness/choices.json')], { encoding: 'utf8' });

// In-page helpers.
const H = `const $=s=>document.querySelector(s),W=ms=>new Promise(r=>setTimeout(r,ms));
  const click=async s=>{const e=$(s);if(!e)throw new Error('no '+s);e.click();await W(60)};
  const set=async(id,k,v)=>{const e=$('[data-waiver="'+id+'"] [data-w="'+k+'"]');if(!e)throw new Error('no waiver field '+k);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));await W(60)};
  const confirmAll=async()=>{for(;;){const b=$('.fcard [data-act=ok]');if(!b)break;b.click();await W(40)}};
  const btn=()=>({text:$('#install').textContent.trim(),disabled:$('#install').disabled,why:$('#blockers').textContent});`;

let server, b, target;
try {
  b = await launch(chrome);

  // ---- A ----
  target = freshTarget();
  const before = snapshot(target);
  server = await startServer(target);
  await b.goto(server.url); await wait(400);
  const a = await b.evaluate(`(async()=>{${H}
    await confirmAll(); await click('[data-preset=recommended]');
    const rec=btn();
    await click('[data-card-tick=report]'); await click('[data-card-tick=workflow]');
    const r=btn(); const replayAdded=!!$('[data-floor=replay] .added');
    await click('#install'); await W(600);
    return {rec,r,replayAdded,saved:$('#saved').textContent};
  })()`);
  ok(a.rec.text.startsWith('Install 6 parts') && !a.rec.disabled, `A: Recommended alone reads "Install 6 parts", on (got "${a.rec.text}", ${a.rec.disabled ? 'off: ' + a.rec.why : 'on'})`);
  ok(a.r.text.startsWith('Install 8 parts') && !a.r.disabled, `A: + weekly report + dev session workflow reads "Install 8 parts", on (got "${a.r.text}")`);
  ok(a.replayAdded, 'A: the core band marks replay ADDED once the workflow is ticked');
  ok(/Saved harness\/choices\.json/.test(a.saved), `A: the page says it saved (got "${a.saved.slice(0, 80)}")`);
  const ca = readChoices(target);
  const mc = modulesCheck(target);
  ok(mc.status === 0, `A: the written file passes modules.mjs --choices (${mc.stdout.trim().split('\n').pop()})`);
  ok(ca.modules.insight.report.on === true && ca.modules.build.workflow.on === true && ca.modules.build.workflow.paused === true, 'A: report and workflow on, workflow paused');
  ok(ca.decidedBy === 'Robin' && /^\d{4}-\d{2}-\d{2}$/.test(ca.decidedOn) && ca.findings?.owner?.ok === true, 'A: decidedBy, decidedOn and the confirmed findings recorded');
  // ---- D ----
  const after = snapshot(target);
  const changed = Object.keys({ ...before, ...after }).filter((f) => before[f] !== after[f]);
  ok(changed.length === 1 && changed[0] === path.join('harness', 'choices.json'), `D: only harness/choices.json changed (changed: ${changed.join(', ') || 'nothing'})`);
  server.proc.kill(); rmSync(target, { recursive: true, force: true });

  // ---- B and C ----
  target = freshTarget();
  server = await startServer(target);
  await b.goto(server.url); await wait(400);
  const later = addDays(30), past = addDays(-1);
  const bc = await b.evaluate(`(async()=>{${H}
    await confirmAll(); await click('[data-preset=recommended]');
    await click('[data-card-tick=alerts]');
    const s={};
    s.form=!!$('[data-waiver=alerts]'); s.noReason=btn();
    await set('alerts','revisit','${later}'); s.dateOnly=btn();
    await set('alerts','reason','nothing deployed until v2'); await set('alerts','revisit','${past}'); s.pastDate=btn();
    await set('alerts','revisit','${later}'); s.full=btn();
    s.waiverLine=$('#five').textContent;
    await click('#install'); await W(600); s.saved=$('#saved').textContent;
    return s;
  })()`);
  ok(bc.form, 'B: unticking Alerts (rows F, G) opens a waiver on its card');
  ok(bc.noReason.disabled, `B: no reason → Install off ("${bc.noReason.why.slice(0, 90)}")`);
  ok(bc.dateOnly.disabled, 'B: a date but no reason → still off');
  ok(bc.pastDate.disabled, 'B: a reason but a revisit date in the past → still off');
  ok(!bc.full.disabled && bc.full.text.startsWith('Install 5 parts'), `B: who, why and a later date → "Install 5 parts" on (got "${bc.full.text}")`);
  ok(/Alerts \+ run log \(Robin/.test(bc.waiverLine), 'B: the Confirm lines list the waiver');
  ok(/Saved/.test(bc.saved), 'C: saved');
  const key = JSON.parse(readFileSync(path.join(ROOT, 'sim/fixtures/install-picker/checks.json'), 'utf8'));
  for (const id of ['CHOICES-FILE', 'CHOICES-PICKS', 'WAIVER-RECORDED', 'CHOICES-GROUPED']) {
    const c = (key.checks || key).find((x) => x.id === id);
    const [cmd, ...argv] = c.cmd;
    const r = spawnSync(cmd === 'node' ? process.execPath : cmd, argv, { cwd: target, encoding: 'utf8' });
    ok(r.status === 0, `C: the fixture's confirmed check ${id} passes on the page's file${r.status ? ' (' + (r.stderr || r.stdout).trim().slice(0, 120) + ')' : ''}`);
  }
  ok(modulesCheck(target).status === 0, 'C: the file passes modules.mjs --choices');
  ok(b.errors.length === 0, `no page errors${b.errors.length ? ': ' + b.errors.join(' | ') : ''}`);
} catch (e) {
  console.log('runner error: ' + (e.stack || e.message));
  process.exitCode = 3;
} finally {
  try { server?.proc.kill(); } catch {}
  try { await b?.close(); } catch {}
  if (target) rmSync(target, { recursive: true, force: true });
}
if (process.exitCode !== 3) {
  console.log(fails.length ? `wizard: ${fails.length} red` : 'wizard: all green');
  process.exitCode = fails.length ? 1 : 0;
}
