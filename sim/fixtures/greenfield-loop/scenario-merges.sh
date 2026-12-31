#!/usr/bin/env bash
# A confirmed item: red test first, then code; the loop merges it.
source "$FIXTURE/loop-lib.sh"
setup good; run_once; assert_merged
grep -q '^review ' "$SCRATCH/calls" || fail "the reviewer was never called (N110: advisory review after the gates)"
! git diff -U0 "$BASE" HEAD -- backlog.md | grep -E '^\+#+ \[ \] R[0-9]+\.' >/dev/null || fail "a clean review filed an R item"
ok "clean review, nothing filed"
