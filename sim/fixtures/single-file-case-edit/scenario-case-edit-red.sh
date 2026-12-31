#!/usr/bin/env bash
# A confirmed case edited with no re-confirmation: replay --base goes red and names the case.
source "$FIXTURE/case-lib.sh"
set +e
edit_case; replay_base
[ "$RC" -ne 0 ] || fail "replay --base exited 0 on an edited confirmed case: $OUT"
echo "$OUT" | grep -qi "confirmed case changed" || fail "red, but not for the changed case: $OUT"
echo ok
