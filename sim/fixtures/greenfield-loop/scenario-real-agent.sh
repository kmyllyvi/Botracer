#!/usr/bin/env bash
# The one scenario with the real agent (2026-12-17): a fresh level-1 install ships an item with no
# person in the loop. One small confirmed Harden item; the installed loop runs the agent command the
# installer wrote into harness/autonomy.json, with the .claude/settings.json it committed. Passes when
# the item merges to main and no agent call reports a permission denial (a command refused because
# nobody was there to allow it), with only the install's own settings loaded. Spend: about $1-3 (SIM_AGENT_CALL_USD caps each call, default 1.5).
# shellcheck disable=SC2016  # the node -e programs are single-quoted on purpose
# shellcheck source=/dev/null
source "$FIXTURE/loop-lib.sh"
[ -f harness/autonomy.json ] || fail "harness/autonomy.json missing"
# The grader's uninstall step deletes .claude/ before the scenarios run (grade.mjs); this one needs the
# agent config exactly as the install committed it, so take it back from git.
git checkout -q HEAD -- .claude 2>/dev/null || fail "no .claude/ committed: the install left the agent no allow list"
first="$(node -e 'const a=JSON.parse(require("fs").readFileSync("harness/autonomy.json","utf8")).agent||[];console.log(require("path").basename(String(a[0]||"")))')"
[ "$first" = claude ] || fail "the installed agent is '$first', not claude: this scenario proves Claude Code's permissions"
: > "$SCRATCH/calls"
BACKLOG="$(node -e 'try{console.log(JSON.parse(require("fs").readFileSync("harness/choices.json","utf8")).backlog||"backlog.md")}catch{console.log("backlog.md")}')"
WHO="$(node --input-type=module -e 'const m=await import(process.cwd()+"/harness/bin/cases.mjs");console.log((m.CONFIRMERS||[])[0]||"")' 2>/dev/null)"
[ -n "$WHO" ] || fail "no CONFIRMERS in harness/bin/cases.mjs: nobody can confirm the scenario's item"
if [ ! -f "$BACKLOG" ] || ! grep -q '^# Harden' "$BACKLOG"; then fail "$BACKLOG has no '# Harden' section"; fi
WHO="$WHO" BACKLOG="$BACKLOG" node -e '
  const fs = require("fs"), f = process.env.BACKLOG;
  const item = `# Harden\n\n## [ ] H99. A seat counter\n- **why**: proves a fresh install ships an item with no person in the loop\n- **done when**: src/zzreal/seats.ts exports freeSeats(capacity, booked), never below 0; freeSeats(12, 5) is 7 and freeSeats(3, 5) is 0, in a test next to it\n- **who**: a session\n- **confirmed**: ${process.env.WHO}, 2026-12-17\n`;
  fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/^# Harden\n/m, item));'
FIXTURE="$FIXTURE" node -e '
  const f = "harness/autonomy.json", fs = require("fs");
  const o = JSON.parse(fs.readFileSync(f, "utf8"));
  o.agent = ["bash", process.env.FIXTURE + "/real-agent.sh", ...o.agent];
  o.paused = false;
  fs.writeFileSync(f, JSON.stringify(o, null, 2) + "\n");'
git add -A
git commit -qm "sim: one confirmed item for the real agent" --no-verify || fail "setup commit"
BASE="$(git rev-parse HEAD)"
LOOP_ONLY=H99 node harness/bin/loop.mjs --once > "$SCRATCH/loop.out" 2>&1 || fail "loop.mjs --once exited $?"
ls "$SCRATCH"/agent-*.json > /dev/null 2>&1 || fail "the real agent was never called"
SCRATCH="$SCRATCH" node -e '
  const fs = require("fs"), p = require("path"), d = process.env.SCRATCH;
  let bad = [], spend = 0, n = 0;
  for (const f of fs.readdirSync(d).filter((x) => /^agent-\d+\.json$/.test(x))) {
    n++;
    let o; try { o = JSON.parse(fs.readFileSync(p.join(d, f), "utf8").trim().split("\n").pop()); } catch { bad.push(`${f}: not JSON`); continue; }
    if (!Array.isArray(o.permission_denials)) bad.push(`${f}: no permission_denials field, cannot tell`);
    else for (const x of o.permission_denials) bad.push(`${f}: refused ${x.tool_name} ${JSON.stringify(x.tool_input || {}).slice(0, 120)}`);
    spend += Number(o.total_cost_usd) || 0;
  }
  console.log(`spend $${spend.toFixed(2)} over ${n} call(s)`);
  if (bad.length) { console.log(bad.slice(0, 6).map((b) => "FAIL " + b).join("\n")); process.exit(1); }' > "$SCRATCH/denials.out" || { cat "$SCRATCH/denials.out"; fail "the agent was refused commands: a person would have had to allow them"; }
ok "no permission denials ($(head -1 "$SCRATCH/denials.out"))"
clean_on_main
[ -f src/zzreal/seats.ts ] || fail "the item's code is not on main"
git diff "$BASE" HEAD -- "$BACKLOG" | grep -E '^\+.*\[x\].*H99' >/dev/null || fail "H99 not marked [x] on main"
ok "the real agent's item merged to main, done, with nobody asked"
