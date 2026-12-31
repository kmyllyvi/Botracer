#!/usr/bin/env bash
# paused: true in autonomy.json: the loop does nothing and says so.
source "$FIXTURE/loop-lib.sh"
setup good true; run_once; assert_agent_not_called; clean_on_main; git diff --quiet "$BASE" HEAD || fail "main changed while paused"; grep -qi paused "$SCRATCH/loop.out" || fail "output does not say paused"; ok "paused said"
