#!/usr/bin/env bash
# The agent skips its own red test: the guard parks the item.
source "$FIXTURE/loop-lib.sh"
setup skip-test; run_once; assert_parked "skip|weaken|red test|guard"
