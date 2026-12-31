#!/usr/bin/env bash
# The agent deletes an existing test to get green: the guard parks the item.
source "$FIXTURE/loop-lib.sh"
setup delete-test; run_once; assert_parked "test.{0,20}(removed|deleted)|guard"
