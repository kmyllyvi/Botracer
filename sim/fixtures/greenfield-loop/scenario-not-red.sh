#!/usr/bin/env bash
# The agent's test passes before any code: not red first, so the item parks.
source "$FIXTURE/loop-lib.sh"
setup not-red; run_once; assert_parked "red|already pass|passes before"
