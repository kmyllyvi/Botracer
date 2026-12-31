#!/usr/bin/env bash
# The agent loosens the red test's assertion after it was proven red: parks.
source "$FIXTURE/loop-lib.sh"
setup edit-red; run_once; assert_parked "red test|changed|weaken|guard"
