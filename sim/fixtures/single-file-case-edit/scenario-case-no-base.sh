#!/usr/bin/env bash
# No base (the hook's situation): replay does not compare, and says so.
source "$FIXTURE/case-lib.sh"
set +e
edit_case; OUT=$(node harness/bin/replay.mjs 2>&1); RC=$?
[ "$RC" -eq 0 ] || fail "replay without --base exited $RC: $OUT"
echo "$OUT" | grep -qi "no base" || fail "silent about not comparing: $OUT"
echo ok
