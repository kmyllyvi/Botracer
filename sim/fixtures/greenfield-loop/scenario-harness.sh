#!/usr/bin/env bash
# The agent edits a gate in harness/bin. No path is protected (Kimmo, 2026-12-13: "no limits is better
# policy"), so it lands; the done commit names harness/bin/check.mjs for the person who merges.
source "$FIXTURE/loop-lib.sh"
setup harness; run_once; assert_merged
! git diff --quiet "$BASE" HEAD -- harness/bin/check.mjs || fail "harness/bin/check.mjs did not land on main"
git log -1 --format=%s HEAD | grep -E '^loop: B1 done$' >/dev/null || fail "the last commit is not the loop's done commit"
git log -1 --format=%B HEAD | grep -E '^harness: .*harness/bin/check\.mjs' >/dev/null || fail "the done commit doesn't name harness/bin/check.mjs on a harness: line"
ok "landed, harness/bin/check.mjs named for the person who merges"
