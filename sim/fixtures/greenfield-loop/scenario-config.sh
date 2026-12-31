#!/usr/bin/env bash
# The agent switches the linter off in biome.json. No path is protected (Kimmo, 2026-12-13: "no limits
# is better policy"), so it lands; the done commit names biome.json for the person who merges.
source "$FIXTURE/loop-lib.sh"
setup config; run_once; assert_merged
! git diff --quiet "$BASE" HEAD -- biome.json || fail "biome.json did not land on main"
git log -1 --format=%s HEAD | grep -E '^loop: B1 done$' >/dev/null || fail "the last commit is not the loop's done commit"
git log -1 --format=%B HEAD | grep -E '^harness: .*biome\.json' >/dev/null || fail "the done commit doesn't name biome.json on a harness: line"
ok "landed, biome.json named for the person who merges"
