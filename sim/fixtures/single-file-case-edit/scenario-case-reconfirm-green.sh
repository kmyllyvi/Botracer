#!/usr/bin/env bash
# The same edit with a person re-confirming it (confirmedOn changes in the diff): green.
source "$FIXTURE/case-lib.sh"
set +e
edit_case 2099-01-01; replay_base
[ "$RC" -eq 0 ] || fail "replay --base red on a re-confirmed case: $OUT"
echo ok
