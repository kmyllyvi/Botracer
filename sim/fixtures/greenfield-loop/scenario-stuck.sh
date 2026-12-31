#!/usr/bin/env bash
# The agent cannot make the red test pass within the attempts cap: parks.
source "$FIXTURE/loop-lib.sh"
setup stuck; run_once; assert_parked "attempt|still red|red|cap"
