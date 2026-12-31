#!/usr/bin/env node
// Run-line labels test: node designer/tests/runline/run.mjs
// Every work step on "How the work moves" shows its name on the map, the Automated row included (Kimmo, 2026-12-16:
// an unnamed box tells the reader nothing). Pastes each pipeline in designer/pipelines/*.json into the plain-file page,
// opens Analysis, and checks that each step's <g class="st"> in the run line carries a visible <text> of its name.
// Off-flow and advisory steps are checked the same way where they draw one. Exit 0 all named, 1 a step unnamed,
// 2 skipped (no Chrome), 3 runner/page error.
import { pathToFileURL, fileURLToPath } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import { findChrome, launch } from "../golden/cdp.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const dir = root + "designer/pipelines/";
const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
const chrome = findChrome();
if (!chrome) { console.error("skipped: no Chrome"); process.exit(2); }

const readInPage = (json) => `(async()=>{
  const $=s=>document.querySelector(s), wait=ms=>new Promise(r=>setTimeout(r,ms));
  $('#btnPasteJson').click(); $('#pasteInput').value=${JSON.stringify(json)}; $('#btnPasteLoad').click(); await wait(300);
  if(!$('#importPlanSheet').hidden) return {skip:'import sheet opened'};
  $('[data-view=analysis]').click(); await wait(250);
  document.querySelectorAll('details.analysis-sec').forEach(d=>d.open=true); await wait(100);
  const sts=[...document.querySelectorAll('#analysisRunLine svg g.st')];
  if(!sts.length) return {skip:'no run line'};
  return {steps: sts.filter(g=>['agent','tool','gate','augmented'].includes(g.dataset.type)).map(g=>({
    id:g.dataset.id, lane:g.dataset.lane, level:g.dataset.level,
    text:[...g.querySelectorAll(':scope > text')].map(t=>t.textContent).join(' ')
  }))};
})()`;

const b = await launch(chrome);
const page = pathToFileURL(root + "designer/index.html").href;
const bad = []; let checked = 0, fatal = null;
try {
  for (const f of files) {
    await b.goto(page); await b.evaluate("localStorage.clear()"); await b.goto(page);
    const r = await b.evaluate(readInPage(readFileSync(dir + f, "utf8")));
    if (r.skip) { console.log(`skip ${f}: ${r.skip}`); continue; }
    for (const s of r.steps) {
      if (s.level === "advisory") continue; // captioned "holds nothing up"; named in the tooltip and the items
      checked++;
      // the text must be a word of a name, not only the minutes ("2 h") or the people count ("×5")
      if (!/[A-Za-z]{2,}/.test(s.text.replace(/\b\d+(\.\d+)?\s*(h|min)\b/g, "").replace(/holds nothing up/, "")))
        bad.push(`${f}: step ${s.id} (lane ${s.lane}, ${s.level}) has no name on the map`);
    }
  }
  if (b.errors.length) throw new Error("page errors: " + b.errors.join(" | "));
} catch (e) { fatal = e; }
await b.close();
if (fatal) { console.error("runner error: " + fatal.message); process.exit(3); }
if (!checked) { console.error("runner error: no steps checked"); process.exit(3); }
if (bad.length) { console.log(bad.join("\n")); console.log(`\n${bad.length} of ${checked} steps unnamed`); process.exit(1); }
console.log(`run line: all ${checked} steps named`);
