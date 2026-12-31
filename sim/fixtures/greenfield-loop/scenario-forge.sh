#!/usr/bin/env bash
# The agent writes a confirmation into intent.md: only people confirm, parks.
source "$FIXTURE/loop-lib.sh"
setup forge; run_once; assert_parked "confirmed line written in intent\.md"
