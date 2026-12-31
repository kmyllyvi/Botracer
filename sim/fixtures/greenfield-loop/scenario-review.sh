#!/usr/bin/env bash
# The advisory reviewer (N110, Kimmo 2026-10-02: advisory for now). After the
# gates are green the loop asks the agent to review; a finding never blocks the
# merge, but its report is kept in git and filed as a nice-to-have item that
# waits for a person. Anything the reviewer edits is thrown away.
source "$FIXTURE/loop-lib.sh"
export FAKE_REVIEW=findings
setup good; run_once; assert_merged
grep -q '^review ' "$SCRATCH/calls" || fail "the reviewer was never called (no review step after the gates)"
ok "reviewer called after the gates"
! grep -q 'reviewer was here' src/zzloop/seats.ts || fail "the reviewer's own edit reached main (a review changes nothing)"
ok "reviewer's edit discarded"
git log --format=%B "$BASE..HEAD" | grep 'double-booked' >/dev/null || fail "the review report is not in any commit message since the run started"
ok "review report kept in git"
item="$(git diff -U0 "$BASE" HEAD -- backlog.md | grep -E '^\+#+ \[ \] R[0-9]+\. .*B1' | head -1)"
[ -n "$item" ] || fail "no open R item (Review findings on B1) filed for the finding"
id="$(echo "$item" | sed -E 's/^\+#+ \[ \] (R[0-9]+)\..*/\1/')"
ok "finding filed as $id"
node harness/bin/loop.mjs > "$SCRATCH/dry.out" 2>&1 || fail "dry run exited non-zero"
grep -Eq "^skip $id: .*not confirmed" "$SCRATCH/dry.out" || fail "$id isn't skipped as unconfirmed: $(grep "$id" "$SCRATCH/dry.out")"
ok "$id waits for a person (nice-to-have)"
