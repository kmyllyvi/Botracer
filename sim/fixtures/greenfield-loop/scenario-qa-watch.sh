#!/usr/bin/env bash
# QA: the watchdog alerts on a helper run that never ended, once a day, and is quiet on a
# clean log. The explorer's brief needs a way in, and with none set it says so (not a guess).
# shellcheck source=/dev/null
source "$FIXTURE/loop-lib.sh"
env -u OPS_LOG node harness/bin/watchdog.mjs > "$SCRATCH/w0.out" 2>&1
! grep -q 'no run log' "$SCRATCH/w0.out" || fail "the watchdog finds no run log as installed (ops.json log or qa.json watchdog.log)"
export OPS_LOG="$SCRATCH/ops.jsonl"
helpers="$(node -e 'console.log(Object.keys(JSON.parse(require("fs").readFileSync("harness/qa.json","utf8")).watchdog?.helpers || {}).join(" "))')"
: > "$OPS_LOG"
for h in $helpers; do
  r="$(node harness/bin/watchdog.mjs --start "$h")" || fail "watchdog.mjs --start $h failed"
  node harness/bin/watchdog.mjs --end "$h" "$r" "done" "nothing to do" > /dev/null || fail "watchdog.mjs --end $h failed"
done
node harness/bin/watchdog.mjs > "$SCRATCH/w1.out" 2>&1 || { cat "$SCRATCH/w1.out"; fail "watchdog red on a clean log"; }
old="$(node -e 'console.log(new Date(Date.now() - 3 * 3600e3).toISOString())')"
first="${helpers%% *}"; first="${first:-zz}"
echo "{\"time\":\"$old\",\"type\":\"run\",\"helper\":\"$first\",\"run\":\"zz-stuck\",\"event\":\"start\"}" >> "$OPS_LOG"
node harness/bin/watchdog.mjs --alert > "$SCRATCH/w2.out" 2>&1 && fail "a run that never ended left the watchdog green"
node harness/bin/watchdog.mjs --alert > "$SCRATCH/w3.out" 2>&1
[ "$(grep -c '"type":"alert"' "$OPS_LOG")" = 1 ] || fail "expected one alert line in the ops log after two runs, got $(grep -c '"type":"alert"' "$OPS_LOG")"
ok "watchdog: quiet on a clean log; a stuck run alerts once"
grep -Eqs 'watchdog(\.mjs)? --start' harness/playbooks/loop.md harness/bin/loop.mjs || fail "the loop doesn't report its runs (no watchdog.mjs --start in loop.md or loop.mjs)"
if [ -f harness/playbooks/run.md ]; then grep -Eqs 'watchdog(\.mjs)? --start' harness/playbooks/run.md || fail "the triage helper (run.md) doesn't report its runs"; fi
ok "helper playbooks report their runs"
node harness/bin/explorer.mjs > "$SCRATCH/x.out" 2>&1 && fail "explorer.mjs gave a brief with no way in set"
grep -q 'no way in' "$SCRATCH/x.out" || fail "explorer.mjs failed without saying it has no way in"
ok "explorer: no way in is said, not guessed"
