#!/usr/bin/env bash
# N115: the loop writes its counts in the done commit, so the dashboard's loop KPIs come from
# git: attempts, minutes, spend and the review line. measure.mjs then reads one merged item.
source "$FIXTURE/loop-lib.sh"
export FAKE_JSON=1
setup good; run_once; assert_merged
body="$(git log -1 --format=%B --grep='^loop: [^ ]* done$')"
[ -n "$body" ] || fail "no 'loop: <id> done' commit"
echo "$body" | grep -Eq '^attempts: 1 of [0-9]+$' || fail "done commit lacks 'attempts: 1 of n': $(echo "$body" | tail -4 | tr '\n' ' ')"
echo "$body" | grep -Eq '^minutes: [0-9]+(\.[0-9])?$' || fail "done commit lacks 'minutes: <m>'"
echo "$body" | grep -Eq '^spend: \$0\.75 over 3 calls$' || fail "done commit lacks 'spend: \$0.75 over 3 calls': $(echo "$body" | grep -i spend | head -1)"
echo "$body" | grep -Eq '^review: findings none$' || fail "done commit lacks 'review: findings none'"
ok "done commit carries attempts, minutes, spend and review lines"
node harness/bin/measure.mjs > "$SCRATCH/measure.out" 2>&1 || fail "measure.mjs exited non-zero"
out="$(node -e '
  const m = JSON.parse(require("fs").readFileSync("harness/dashboard/measures.json", "utf8")).kpis;
  const g = (i) => m.find((k) => k.id === i) || {};
  const ft = g("loop-first-try"), sp = g("loop-spend");
  if (ft.value !== 100) console.log("loop-first-try value " + ft.value + ", want 100 (1 of 1)");
  else if (ft.status !== "calibrating") console.log("loop-first-try is " + ft.status + " on 1 item, want calibrating");
  else if (sp.value !== 0.75) console.log("loop-spend value " + sp.value + ", want 0.75");
' 2>&1)"
[ -z "$out" ] || fail "$out"
ok "measure: first try 1 of 1 (calibrating), spend \$0.75 per item, from git"
