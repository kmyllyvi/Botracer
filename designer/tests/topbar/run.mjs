#!/usr/bin/env node
// Top-bar layout test (H18): node designer/tests/topbar/run.mjs [--shots <dir>]
// Measures the bounding boxes of the designer's header controls in real Chrome, two ways:
//   embedded   the designer in the installer app's Workflows tab (plugin/app/server.mjs on a free port, a throwaway
//              repo, the iframe the app lays over the tab), at window widths 1000, 1280, 1440 and 1920
//              (1000 is the app's own narrow case, the screenshot Kimmo sent was about that wide);
//   standalone designer/index.html from file:// (the demo), at viewport widths 1000, 1280, 1440 and 1920.
// Per case it checks: Project, Workflow, Level, Undo, Redo, Layout, Level menu and File boxes do not intersect each
// other; each caption sits above its own select and inside its box (one stacked label + control pair); the three
// captions share one row and the three selects share one row; nothing is clipped (each box inside the header, inside
// the viewport, and no horizontal overflow). It does not check that text inside a select is uncut, or that controls
// are centred. `--widths 1300,1358,1360,1364` runs other widths (the boundary of the 1360px wrap point).
// Exit 0 all pass, 1 a check failed, 2 skipped (no Chrome), 3 runner error.
// Chrome does not start inside the Bash sandbox: run it outside it.
import { pathToFileURL, fileURLToPath } from "node:url";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { findChrome, launch } from "../golden/cdp.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const si = process.argv.indexOf("--shots");
const shots = si > 0 ? path.resolve(process.argv[si + 1]) : null;
if (shots) mkdirSync(shots, { recursive: true });
const wi = process.argv.indexOf("--widths");
const WIDTHS = wi > 0 ? process.argv[wi + 1].split(",").map(Number) : [1000, 1280, 1440, 1920];
const chrome = findChrome();
if (!chrome) { console.error("skipped: no Chrome"); process.exit(2); }

const base = mkdtempSync(path.join(tmpdir(), "topbar-"));
process.env.BOTRACER_APP_HOME = path.join(base, "app-home");
const repo = path.join(base, "quote-flow");
mkdirSync(path.join(repo, "harness"), { recursive: true });
spawnSync("git", ["init", "-q", repo]);
writeFileSync(path.join(repo, "harness/RUNBOOK.md"), "# Runbook\n");
const app = await (await import(pathToFileURL(root + "plugin/app/server.mjs").href)).start({ port: 0, quiet: true });

// Runs in the designer's document: measure everything the checks need.
const MEASURE = `(function(doc){
  const R = (el) => { const r = el.getBoundingClientRect(); return { l:r.left, t:r.top, r:r.right, b:r.bottom, w:r.width, h:r.height }; };
  const q = (s) => doc.querySelector(s);
  const ids = { Project:'#projectSelect', Workflow:'#workflowSelect', Level:'#levelNav', Undo:'#btnUndo', Redo:'#btnRedo',
                Layout:'#btnLayoutMenu', 'Level menu':'#btnLevelMenu', File:'#btnFileMenu' };
  const boxes = {}; for (const k in ids) boxes[k] = R(q(ids[k]));
  const caps = { Project:R(q('.crumb-project .crumb-cap')), Workflow:R(q('.crumb-workflow .crumb-cap')), Level:R(q('.crumb-level .crumb-cap')) };
  const crumbs = { Project:R(q('.crumb-project')), Workflow:R(q('.crumb-workflow')), Level:R(q('.crumb-level')) };
  const bar = q('.topbar-row1'), de = doc.documentElement, w = doc.defaultView;
  return { boxes, caps, crumbs, bar:R(bar), view:{ w:de.clientWidth }, scrollW:de.scrollWidth, barScrollW:bar.scrollWidth, barClientW:bar.clientWidth,
           children:[...bar.children].filter(c=>!c.hidden && c.offsetParent!==null).map(c=>({ cls:c.id||c.className, ...R(c) })) };
})`;

function check(m) {
  const out = []; const bad = (msg) => out.push(msg);
  const names = Object.keys(m.boxes);
  const hit = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++)
    if (hit(m.boxes[names[i]], m.boxes[names[j]])) bad(`${names[i]} and ${names[j]} boxes intersect`);
  // the label of one control must not run under another control either
  for (const c of Object.keys(m.caps)) for (const n of names) if (n !== c && hit(m.caps[c], m.boxes[n])) bad(`${c} caption runs under ${n}`);
  for (const c of Object.keys(m.caps)) {
    const cap = m.caps[c], sel = m.boxes[c];
    if (!(cap.b <= sel.t + 1)) bad(`${c} caption is not above its select`);
    if (cap.l < sel.l - 1 || cap.r > sel.r + 1) bad(`${c} caption is outside its select's width`);
  }
  const caps = Object.values(m.caps), sels = ["Project", "Workflow", "Level"].map((k) => m.boxes[k]);
  if (Math.max(...caps.map((c) => c.t)) - Math.min(...caps.map((c) => c.t)) > 1) bad("the three captions are not on one row");
  if (Math.max(...sels.map((c) => c.t)) - Math.min(...sels.map((c) => c.t)) > 1) bad("the three selects are not on one row");
  const line = ["Undo", "Redo", "Layout", "Level menu", "File"].map((k) => m.boxes[k]);
  const cy = line.map((x) => (x.t + x.b) / 2);
  if (Math.max(...cy) - Math.min(...cy) > 3) bad("Undo, Redo, Layout, Level menu and File are not on one line");
  for (const k of Object.keys(m.caps)) if (m.caps[k].t < m.bar.t - 0.5 || m.boxes[k].b > m.bar.b + 0.5) bad(`${k} caption + select pair is outside the header`);
  for (const n of names) {
    const b = m.boxes[n];
    if (b.w < 20 || b.h < 10) bad(`${n} has no usable size (${Math.round(b.w)}x${Math.round(b.h)})`);
    if (b.l < -0.5 || b.r > m.view.w + 0.5) bad(`${n} is outside the viewport (${Math.round(b.l)}..${Math.round(b.r)} of ${m.view.w})`);
    if (b.t < m.bar.t - 0.5 || b.b > m.bar.b + 0.5) bad(`${n} is outside the header row`);
  }
  for (const c of m.children) if (c.r > m.view.w + 0.5) bad(`header part ${c.cls} runs past the right edge (${Math.round(c.r)} > ${m.view.w})`);
  if (m.scrollW > m.view.w + 1) bad(`the page scrolls sideways (${m.scrollW} > ${m.view.w})`);
  if (m.barScrollW > m.barClientW + 1) bad(`the header row overflows its own box (${m.barScrollW} > ${m.barClientW})`);
  return out;
}

const b = await launch(chrome);
const rows = []; let fatal = null;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const H = `const $=s=>document.querySelector(s),W=ms=>new Promise(r=>setTimeout(r,ms));
  const until=async(s,ms=8000)=>{const t=Date.now();while(Date.now()-t<ms){const e=typeof s==='function'?s():$(s);if(e)return e;await W(40)}throw new Error('timed out waiting for '+s)};
  const click=async s=>{const e=await until(s);e.click();await W(150)};`;
const run = (body) => b.evaluate(`(async()=>{${H}\n${body}\n})()`);
try {
  // Standalone: the demo, from file://, browser storage.
  const fileUrl = pathToFileURL(root + "designer/index.html").href;
  for (const w of WIDTHS) {
    await b.viewport(w, 900); await b.goto(fileUrl); await b.evaluate("localStorage.clear()"); await b.goto(fileUrl); await wait(500);
    const m = await b.evaluate(`(${MEASURE})(document)`);
    if (shots) await b.screenshot(path.join(shots, `standalone-${w}.png`));
    rows.push({ mode: "standalone", w, view: m.view.w, fails: check(m) });
  }
  // Embedded: the real app, the real iframe.
  for (const w of WIDTHS) {
    await b.viewport(w, 900);
    await b.goto("about:blank"); await b.goto(app.url); await wait(300);
    await run(`await click('[data-go=existing]'); $('#folder').value=${JSON.stringify(repo)}; await click('[data-act=check]');
      await until(()=>$('[data-act=toHome]')||$('[data-htab]')); if ($('[data-act=toHome]')) await click('[data-act=toHome]');
      await click('[data-htab=workflows]'); const f = await until('iframe.dframe');
      await until(()=>f.contentWindow.botracerFlush && f.contentDocument.querySelector('#btnPasteJson'), 10000); await W(600);`);
    const m = await b.evaluate(`(function(){ const f=document.querySelector('iframe.dframe'); return (${MEASURE})(f.contentDocument); })()`);
    if (shots) await b.screenshot(path.join(shots, `embedded-${w}.png`));
    rows.push({ mode: "embedded", w, view: m.view.w, fails: check(m) });
  }
  if (b.errors.length) throw new Error("page errors: " + b.errors.join(" | "));
} catch (e) { fatal = e; }
await b.close(); try { await app.close?.(); } catch {} rmSync(base, { recursive: true, force: true });
if (fatal) { console.error("runner error: " + (fatal.stack || fatal)); process.exit(3); }
let failed = 0;
for (const r of rows) {
  console.log(`${r.fails.length ? "RED  " : "green"} ${r.mode.padEnd(10)} window ${r.w} (designer ${r.view}px)${r.fails.length ? "\n       - " + r.fails.join("\n       - ") : ""}`);
  failed += r.fails.length ? 1 : 0;
}
console.log(failed ? `${failed} of ${rows.length} cases failed` : `all ${rows.length} cases pass`);
process.exit(failed ? 1 : 0);
