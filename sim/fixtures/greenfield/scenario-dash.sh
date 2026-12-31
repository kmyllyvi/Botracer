#!/usr/bin/env bash
# N115 (Kimmo 2026-10-03): the dashboard. kpis.json holds the fixed catalogue, set for this
# level; measure.mjs measures it now; dashboard.mjs draws a self-contained page with the
# scorecard and the map; generated files are ignored, so the tree stays clean; status.mjs
# writes no HTML any more and prints its row as JSON.
set -uo pipefail
LEVEL=0   # greenfield: level 0, so the loop KPIs are off, each with a why
fail() { echo "FAIL $*"; exit 1; }
ok() { echo "ok $*"; }
# js <script> [args]: node -e whose thrown string becomes its only output
js() { node -e "process.on('uncaughtException', (e) => { console.log(String(e)); process.exit(1); });
$1" "${@:2}" 2>&1; }
# The grader's uninstall stage leaves the agent config (CLAUDE.md, …) deleted; the map is
# checked against the installed tree, so put tracked files back first.
git checkout -q -- . 2>/dev/null
CAT="gates-green hook-on lessons-gated worst-guarded backlog-moving intent-built loop-first-try loop-parked loop-minutes review-findings open-errors cases-cover alert-route alerts-delivered cost-known loop-spend decisions-open setup-open drafts-waiting status-fresh"
LOOPK="loop-first-try loop-parked loop-minutes review-findings loop-spend"
K=harness/dashboard/kpis.json
[ -f "$K" ] || fail "$K missing"
out="$(CAT="$CAT" LOOPK="$LOOPK" LEVEL=$LEVEL js '
  const k = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).kpis;
  if (!Array.isArray(k)) throw "kpis is not a list";
  const ids = k.map((x) => x.id), want = process.env.CAT.split(" "), loop = process.env.LOOPK.split(" ");
  const miss = want.filter((i) => !ids.includes(i)); if (miss.length) throw "catalogue ids missing: " + miss.join(", ");
  const dup = ids.filter((i, n) => ids.indexOf(i) !== n); if (dup.length) throw "ids listed twice: " + dup.join(", ");
  for (const x of k) {
    if (!x.question || typeof x.on !== "boolean" || !("target" in x)) throw x.id + ": needs question, on (true/false) and target";
    if (!x.on && !x.why) throw x.id + ": off without a why";
  }
  for (const i of loop) { const x = k.find((y) => y.id === i);
    if (process.env.LEVEL === "1" ? !x.on && i !== "review-findings" : x.on) throw i + " is " + (x.on ? "on" : "off") + " at level " + process.env.LEVEL; }
' "$K")" || fail "kpis.json doesn't hold the catalogue set for level $LEVEL: $out"
ok "kpis.json: the 20 catalogue ids, each with question, on and target; loop KPIs set for level $LEVEL"

node harness/bin/status.mjs --json > "$SCRATCH/row.json" 2>/dev/null || fail "status.mjs --json exited non-zero"
node -e 'const r=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8").trim().split("\n").pop()); for (const c of ["date (UTC)","gates","decisions open","loop merged","autonomy"]) if (!(c in r)) throw "no "+c' "$SCRATCH/row.json" || fail "status.mjs --json doesn't print the row as JSON keyed by column"
ok "status.mjs --json prints the row"
rm -f STATUS.html; node harness/bin/status.mjs --record "sim: dashboard" > /dev/null || fail "status.mjs --record failed"
[ ! -e STATUS.html ] || fail "status.mjs --record still writes STATUS.html (the dashboard replaces it)"
ok "status.mjs writes no HTML"

rm -f harness/dashboard/measures.json
node harness/bin/dashboard.mjs > /dev/null 2>&1 && fail "dashboard.mjs exited 0 with no measures.json"
ok "dashboard.mjs refuses without measures.json"
node harness/bin/measure.mjs > "$SCRATCH/measure.out" 2>&1 || { tail -5 "$SCRATCH/measure.out"; fail "measure.mjs exited non-zero"; }
grep -Eq '[0-9]+ on track, [0-9]+ off track' "$SCRATCH/measure.out" || fail "measure.mjs doesn't end on the summary line"
out="$(CAT="$CAT" LOOPK="$LOOPK" LEVEL=$LEVEL js '
  const m = JSON.parse(require("fs").readFileSync("harness/dashboard/measures.json", "utf8"));
  const ok = ["on track", "off track", "calibrating", "no data", "not yet needed"];
  if (!m.measuredAt) throw "no measuredAt";
  for (const i of process.env.CAT.split(" ")) { const x = m.kpis.find((y) => y.id === i);
    if (!x) throw "measures.json has no " + i;
    if (!ok.includes(x.status)) throw i + ": status \"" + x.status + "\" is not one of the five words";
    if (!Array.isArray(x.series)) throw i + ": no series"; }
  // Only KPIs the catalogue lets go to "not yet needed" may be hidden (the INSTALL.md catalogue table;
  // "the row or level that would need it has not fired"): at level 0 that includes the loop KPIs.
  const may = ["worst-guarded", "review-findings", "open-errors", "cases-cover", "alert-route", "cost-known", "drafts-waiting"]
    .concat(process.env.LEVEL === "0" ? process.env.LOOPK.split(" ") : []);
  const wrong = m.kpis.filter((y) => y.status === "not yet needed" && !may.includes(y.id)).map((y) => y.id);
  if (wrong.length) throw "not yet needed, but the catalogue never lets these be: " + wrong.join(", ");
  const d = m.kpis.find((y) => y.id === "decisions-open");
  if (!(d.value >= 1) || d.status !== "off track") throw "decisions-open should be off track while the AI-reply approval is undecided (N62): " + JSON.stringify([d.value, d.status]);
')" || fail "measures.json: $out"
ok "measure.mjs: every KPI measured, five status words, decisions waiting shown"
node harness/bin/dashboard.mjs > /dev/null || fail "dashboard.mjs exited non-zero"
P=harness/dashboard/index.html
[ -f "$P" ] || fail "no $P"
grep -Eiq "(src|href)[[:space:]]*=[[:space:]]*[\"']https?:|@import" "$P" && fail "$P loads something from outside"
grep -q 'before install' "$P" && grep -q 'after install' "$P" || fail "$P doesn't carry the STATUS.md rows (before/after install)"
out="$(js '
  const fs = require("fs"), h = fs.readFileSync(process.argv[1], "utf8");
  const k = JSON.parse(fs.readFileSync("harness/dashboard/kpis.json", "utf8")).kpis;
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  // N125 d, e: a not-yet-needed KPI is not drawn; one foot line gives the count and names each with what
  // would bring it in (its action, or for an off KPI its reason). Map data in <script> is stripped first.
  const has = (s, t = h) => t.includes(s) || t.includes(esc(s)) || t.includes(JSON.stringify(s).slice(1, -1));
  const ms = JSON.parse(fs.readFileSync("harness/dashboard/measures.json", "utf8")).kpis;
  const st = Object.fromEntries(ms.map((x) => [x.id, x]));
  const nyn = (i) => st[i] && st[i].status === "not yet needed";
  const hidden = ms.filter((x) => nyn(x.id)).map((x) => x.id);
  const miss = k.filter((x) => x.on && !nyn(x.id) && !has(x.question)).map((x) => x.id);
  if (miss.length) throw "page lacks the question of: " + miss.join(", ");
  if (hidden.length) {
    const body = h.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ""); const lines = body.split(/\n|<(?:p|div|li|tr|footer|section|br)\b[^>]*>/i).filter((l) => /not yet needed/i.test(l));
    const foot = lines.find((l) => hidden.every((i) => l.includes(i)));
    if (!foot) throw "no one line names every not-yet-needed KPI: " + hidden.join(", ");
    if (!new RegExp("\\b" + hidden.length + "\\b").test(foot)) throw "the not-yet-needed line does not say how many (" + hidden.length + ")";
    const why = hidden.filter((i) => { const w = st[i].action || st[i].now; return !w || !has(w, foot); });
    if (why.length) throw "the not-yet-needed line does not say what would bring in: " + why.join(", ");
  }
' "$P")" || fail "dashboard page: $out"
ok "dashboard: self-contained, every on KPI and the status rows on the page"

M=harness/dashboard/map.json
[ -f "$M" ] || fail "$M missing"
out="$(js '
  const fs = require("fs"), m = JSON.parse(fs.readFileSync(process.argv[1], "utf8")), h = fs.readFileSync(process.argv[2], "utf8");
  const lanes = ["intent", "build", "verify", "run", "learn"];
  if (JSON.stringify(m.lanes) !== JSON.stringify(lanes)) throw "lanes are not intent, build, verify, run, learn (Q59)";
  const ids = new Set(m.parts.map((p) => p.id));
  for (const p of m.parts) {
    if (!lanes.includes(p.lane)) throw p.id + ": unknown lane " + p.lane;
    if (!Array.isArray(p.files)) throw p.id + ": no files list";
    if (!p.files.length && !p.why) throw p.id + ": not installed without a why";
    const gone = p.files.filter((f) => !fs.existsSync(f)); if (gone.length) throw p.id + ": files not on disk: " + gone.join(", ");
  }
  for (const f of ["harness/bin/loop.mjs", "harness/bin/check.mjs", "harness/bin/measure.mjs"]) if (fs.existsSync(f) && !m.parts.some((p) => p.files.includes(f))) throw f + " is in no part";
  if (m.journeys.length < 4) throw "fewer than 4 journeys";
  for (const j of m.journeys) { if (!h.includes(j.name) && !h.includes(JSON.stringify(j.name).slice(1, -1))) throw "page lacks journey " + j.name;
    for (const s of j.steps) if (!ids.has(s[0]) || !ids.has(s[1])) throw j.id + ": step names an unknown part: " + s.slice(0, 2).join(" → "); }
' "$M" "$P")" || fail "map.json: $out"
ok "map.json: five lanes (Q59), every part on disk or explained, journeys through known parts, on the page"

[ -z "$(git status --porcelain -- harness/dashboard)" ] || fail "generated dashboard files are not ignored: $(git status --porcelain -- harness/dashboard | tr '\n' ' ')"
ok "generated files ignored: the tree stays clean"
grep -Rqs 'measure.mjs' harness/playbooks/measure.md || fail "no harness/playbooks/measure.md running measure.mjs"
grep -q 'measure' AGENTS.md || fail "AGENTS.md doesn't list the measure playbook"
ok "measure helper written and listed"
