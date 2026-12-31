#!/usr/bin/env node
// Golden runner: node designer/tests/golden/run.mjs
// Pastes each golden document into the designer as the Botracer app serves it (Q57: plugin/app/server.mjs on a free
// port, a throwaway repo, so every paste is saved to its project.botracer), reads the figures the page displays and
// compares them with expected.json (transcribed from loop/publish/WFD-golden-cases.md, never from the page).
// `--file` runs the plain-file page instead (designer/index.html from file://, browser storage: the demo).
// Round 1 = expected.json (WFD-golden-cases.md); round 2 = expected-round2.json (WFD-golden-cases-2.md).
// Default runs both; `--round 1` or `--round 2` runs one. GOLDEN_EXPECTED=<file> runs just that file.
// Exit codes: 0 all match, 1 drift, 2 skipped (no Chrome), 3 runner/page error.
import { pathToFileURL, fileURLToPath } from "node:url";
import { readFileSync, mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { findChrome, launch } from "./cdp.mjs";

const here = new URL(".", import.meta.url);
const root = fileURLToPath(new URL("../../../", here));
const roundArg = process.argv.includes("--round") ? process.argv[process.argv.indexOf("--round") + 1] : "all";
const files = process.env.GOLDEN_EXPECTED ? [process.env.GOLDEN_EXPECTED]
  : [["1", "expected.json"], ["2", "expected-round2.json"]].filter(([r]) => roundArg === "all" || roundArg === r)
      .map(([, f]) => fileURLToPath(new URL(f, here)));
const expected = { cases: files.flatMap((f) => JSON.parse(readFileSync(f, "utf8")).cases) };
const served = !process.argv.includes("--file");
const repo = served ? mkdtempSync(path.join(tmpdir(), "golden-repo-")) : null;
const app = served ? await (await import(pathToFileURL(root + "plugin/app/server.mjs").href)).start({ port: 0, quiet: true }) : null;
const pageUrl = served ? `${app.url}designer?path=${encodeURIComponent(repo)}` : pathToFileURL(root + "designer/index.html").href;
const projectFile = served ? path.join(repo, "project.botracer") : null;

const chrome = findChrome();
if (!chrome) { console.error("skipped: no Chrome (looked for /Applications/Google Chrome.app, CHROME_BIN, google-chrome, chromium)"); process.exit(2); }

const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const clip = (s, n = 200) => (s.length > n ? s.slice(0, n) + "…" : s);

// Runs inside the page: paste one document, return what the page displays.
const readInPage = (json) => `(async()=>{
  const $=s=>document.querySelector(s), wait=ms=>new Promise(r=>setTimeout(r,ms));
  $('#btnPasteJson').click(); $('#pasteInput').value=${JSON.stringify(json)}; $('#btnPasteLoad').click(); await wait(300);
  const o={ pasteMsg:$('#pasteMsg').textContent, planOpen:!$('#importPlanSheet').hidden, warnCount:$('#pasteMsg').querySelectorAll('li').length };
  o.summary=$('#savingsSummary').innerText; o.verdict=$('#verdictRow').innerText;
  $('[data-view=analysis]').click(); await wait(250);
  o.header=$('#analysisHeader').innerText;
  document.querySelectorAll('details.analysis-sec').forEach(d=>d.open=true);
  o.risks=$('details[data-section=risks]')?$('details[data-section=risks]').innerText:'';
  o.flow=$('details[data-section=flow]')?$('details[data-section=flow]').innerText:'';
  const A=(sel)=>[...document.querySelectorAll(sel)];
  o.flowItems=A('details[data-section=flow] .risk-item').map(e=>({item:e.dataset.item,step:e.dataset.step,level:e.dataset.level}));
  o.riskItems=A('details[data-section=risks] .risk-item').map(e=>({item:e.dataset.item,step:e.dataset.step,level:e.dataset.level}));
  o.chain=A('details[data-section=flow] .flow-chain-line > strong').map(e=>e.textContent.trim());
  o.ledger=A('.ledger-row').map(e=>({step:e.dataset.nodeId,cat:(e.querySelector('.ledger-cat-pill')||{}).textContent,lever:(e.querySelector('.ledger-bar-row-ghost .ledger-bar-amt')||{}).textContent||null}));
  o.matrix=A('tr.oversight-row').map(e=>{const t=[...e.querySelectorAll('td')].map(x=>x.textContent.trim());return {step:e.dataset.nodeId,before:t[t.length-3],output:t[t.length-2]};});
  $('[data-view=workflow]').click(); await wait(150);
  o.inspector=$('#inspectorBody').innerText;
  return o; })()`;

const euros = (s) => (s == null ? null : Number(String(s).replace(/[^\d.]/g, "")));

// Structured check kinds (round 2). Each returns { want, got, ok } from what the page displays.
// Level wire names on flow items: alert = Alert, look = Attention, ok = Nothing flagged.
const KINDS = {
  flowLevel: (r, k) => { const it = r.flowItems.find((i) => i.step === k.step && i.item !== "rework"); const got = it ? it.level : "(no item)"; return { want: k.value, got, ok: got === k.value }; },
  flowItemCount: (r, k) => { const got = r.flowItems.filter((i) => i.item === k.item).length; return { want: k.value, got, ok: got === k.value }; },
  chain: (r, k) => { const got = r.chain.join("/"); const want = k.value.join("/"); return { want, got, ok: got === want }; },
  ledger: (r, k) => { const row = r.ledger.find((l) => l.step === k.step); const got = row ? `${norm(row.cat)}` : "(no row)"; return { want: k.value, got, ok: got.toLowerCase() === k.value.toLowerCase() }; },
  lever: (r, k) => { const row = r.ledger.find((l) => l.step === k.step); const e = row ? euros(row.lever) : "(no row)"; const got = e === null ? "none" : e; return { want: k.value, got, ok: got === k.value }; },
  riskItemCount: (r, k) => { const got = r.riskItems.filter((i) => i.item === k.item).length; return { want: k.value, got, ok: got === k.value }; },
  matrix: (r, k) => { const row = r.matrix.find((m) => m.step === k.step); const got = row ? `${row.before} / ${row.output}` : "(no row)"; return { want: k.value, got, ok: got === k.value }; },
  warnings: (r, k) => ({ want: k.value, got: r.warnCount, ok: r.warnCount === k.value }),
};

function statValue(headerText, label) {
  const lines = headerText.split("\n").map((l) => l.trim()).filter(Boolean);
  const i = lines.findIndex((l) => l.toUpperCase().startsWith(label.toUpperCase()));
  if (i < 0) return null;
  const v = lines.slice(i + 1).find((l) => /^\d/.test(l));
  return v ? (v.match(/^[\d.,]+/)?.[0] ?? v) : null;
}

const b = await launch(chrome);
const results = []; let fatal = null;
try {
  const read = {};
  async function fresh() {
    if (served) { // an empty project for each case: leave the page first, so no save lands after the file is gone
      await b.goto("about:blank"); await new Promise((r) => setTimeout(r, 150)); rmSync(projectFile, { force: true });
    }
    await b.goto(pageUrl); await b.evaluate("localStorage.clear()"); await b.goto(pageUrl);
  }
  const byId = Object.fromEntries(expected.cases.map((c) => [c.id, c]));
  for (const c of expected.cases) {
    await fresh();
    for (const pre of c.preload || []) {
      const r = await b.evaluate(readInPage(readFileSync(root + byId[pre].file, "utf8")));
      if ((r.pasteMsg && !byId[pre].expectWarnings) || r.planOpen) throw new Error(`${c.id}: preload ${pre} did not load cleanly (${r.pasteMsg || "import sheet opened"})`);
    }
    const r = await b.evaluate(readInPage(readFileSync(root + c.file, "utf8")));
    // A legacy file loads with notes by design (expectWarnings): the sheet text is read, not treated as a failure.
    if ((r.pasteMsg && !c.expectWarnings) || r.planOpen) throw new Error(`${c.id}: document did not load cleanly (${r.pasteMsg || "import sheet opened"})`);
    read[c.id] = r;
    for (const k of c.checks) {
      if (k.kind) {
        const x = KINDS[k.kind](r, k);
        results.push({ c: c.id, what: `${k.what} [${k.kind}${k.step ? " " + k.step : ""}]`, want: x.want, got: x.got, ok: x.ok, row: c.row });
      } else if (k.stat) {
        const got = statValue(r.header, k.stat);
        results.push({ c: c.id, what: `${k.what} [header ${k.stat}]`, want: k.value, got: got ?? "(stat not found)", ok: got === k.value, row: c.row });
      } else {
        const hay = norm(r[k.where]).toLowerCase();
        const ok = hay.includes(norm(k.has).toLowerCase());
        results.push({ c: c.id, what: `${k.what} [${k.where}]`, want: `contains "${k.has}"`, got: ok ? "found" : `not found in: "${clip(norm(r[k.where]))}"`, ok, row: c.row });
      }
    }
  }
  if (b.errors.length) throw new Error("page errors: " + b.errors.join(" | "));
  if (served) { // the last paste reached the repo: the page saved it to project.botracer through the app's server
    await new Promise((r) => setTimeout(r, 800));
    const f = existsSync(projectFile) ? JSON.parse(readFileSync(projectFile, "utf8")) : null;
    if (!f || f.format !== "botracer-project/1" || !(f.workflows || []).length) throw new Error("the served page did not save project.botracer");
  }
} catch (e) { fatal = e; }
await b.close();
if (served) { app.server.close(); rmSync(repo, { recursive: true, force: true }); }

if (fatal) { console.error("runner error: " + fatal.message); process.exit(3); }
let cur = "";
for (const r of results) {
  if (r.c !== cur) { cur = r.c; console.log(`\n${r.c}  (${r.row})`); }
  console.log(`  ${r.ok ? "ok  " : "FAIL"} ${r.what}: ${r.ok ? r.want : `expected ${r.want}, page shows ${r.got}`}`);
}
const bad = results.filter((r) => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} figures match`);
if (bad.length) { console.log(`DRIFT in ${bad.length} figure(s):`); for (const r of bad) console.log(`  ${r.c}  ${r.what}\n    expected: ${r.want}\n    page:     ${r.got}\n    table row: ${r.row}`); process.exit(1); }
console.log("golden cases: all match");
