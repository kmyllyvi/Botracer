#!/usr/bin/env bash
# N107: an alert must leave a line in the ops log, or the weekly report's
# alert count is always 0. Sends one alert with no route set (stderr), then
# reads the count back through report.mjs.
set -uo pipefail
fail() { echo "FAIL $*"; exit 1; }
ok() { echo "ok $*"; }
[ -f src/ops/alert.ts ] || fail "src/ops/alert.ts missing"
[ -f harness/bin/report.mjs ] || fail "harness/bin/report.mjs missing"
export OPS_LOG="$SCRATCH/ops.jsonl"
unset ALERT_WEBHOOK
cat > "$SCRATCH/zz-alert.ts" <<TS
import { alert } from "$PWD/src/ops/alert.ts";
await alert("sim: the nightly booking export failed");
TS
node "$SCRATCH/zz-alert.ts" > /dev/null 2>&1 || fail "alert() from src/ops/alert.ts did not run"
grep -q 'nightly booking export' "$OPS_LOG" 2>/dev/null || fail "alert() wrote no line to the ops log (OPS_LOG)"
ok "alert leaves an ops-log line"
node harness/bin/report.mjs > "$SCRATCH/report.out" 2>&1 || fail "report.mjs exited non-zero"
{ grep -Eiq '(^|[^0-9.])1 alerts?\b|\balerts?:?[[:space:]]*1\b' "$SCRATCH/report.out" || grep -iA1 '^## alerts' "$SCRATCH/report.out" | grep -Eq '^1\b'; } || fail "report doesn't count the alert: $(grep -i alert "$SCRATCH/report.out" | head -2 | tr '\n' ' ')"
ok "report counts it"
