#!/usr/bin/env bash
# N112 (real loop run, 2026-10-02): an agent that prints JSON, as
# `claude -p --output-format json` does. The loop reads the report from
# `result` (so a review finding reaches the R item and the commit as text,
# not as session metadata) and the spend from `total_cost_usd`.
source "$FIXTURE/loop-lib.sh"
export FAKE_JSON=1 FAKE_REVIEW=findings
setup good; run_once; assert_merged
item="$(git diff -U0 "$BASE" HEAD -- backlog.md | grep -A3 -E '^\+#+ \[ \] R[0-9]+\. ')"
[ -n "$item" ] || fail "no R item filed for the finding"
echo "$item" | grep -q 'double-booked' || fail "the R item doesn't carry the finding's text: $(echo "$item" | sed -n 2p | cut -c1-120)"
! echo "$item" | grep -q 'session_id' || fail "the R item carries the agent's JSON metadata, not its report"
ok "R item carries the review's text, not JSON"
body="$(git log --format=%B "$BASE..HEAD")"
echo "$body" | grep -q 'double-booked' || fail "the review's text is not in any commit message"
! echo "$body" | grep -q 'session_id' || fail "a commit message carries the agent's raw JSON"
ok "commit messages carry text"
# The review is a gate (2026-12-15): a finding that stands costs 2 fix rounds and 2 more reviews.
# test + implement + review + (fix + review) × 2 = 7 calls × $0.25 = $1.75.
echo "$body" | grep -Eiq '(spend|cost)[^0-9\n]{0,40}1\.75\b|\$1\.75\b' || fail "the item's spend (7 calls × \$0.25 = \$1.75) is not in its commits: $(echo "$body" | grep -Ei 'spend|cost|\$' | head -2 | tr '\n' ' ')"
ok "item spend \$1.75 recorded"
