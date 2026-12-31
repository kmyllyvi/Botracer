#!/usr/bin/env bash
# QA: the smoke gate is green as installed, and a red test turns it red (with no smoke set
# picked yet, the whole suite is the gate, and it says so). CI's release job runs it.
# shellcheck source=/dev/null
source "$FIXTURE/loop-lib.sh"
node harness/bin/smoke.mjs > "$SCRATCH/s1.out" 2>&1 || { cat "$SCRATCH/s1.out"; fail "smoke.mjs is red on the clean install"; }
ok "smoke gate green as installed"
# Every existing test gets a failing case, so whatever the smoke set is, it fails.
mapfile -t tests < <(git ls-files 'src/*.test.ts' | sort -u)
[ "${#tests[@]}" -gt 0 ] || fail "no src/**/*.test.ts in the skeleton to break"
for t in "${tests[@]}"; do printf '\nimport { test as zzTest } from "node:test";\nzzTest("zz smoke: a seat is charged once", () => { throw new Error("charged twice"); });\n' >> "$t"; done
node harness/bin/smoke.mjs > "$SCRATCH/s2.out" 2>&1; code=$?
git checkout -q -- "${tests[@]}"
[ "$code" != 0 ] || { cat "$SCRATCH/s2.out"; fail "a failing test left the smoke gate green"; }
grep -q 'smoke: RED' "$SCRATCH/s2.out" || fail "smoke.mjs failed without saying smoke: RED"
ok "a red test turns the smoke gate red"
grep -Eqs 'smoke\.mjs' .github/workflows/*.y*ml || fail "no CI workflow runs harness/bin/smoke.mjs (the release gate isn't wired)"
grep -Eqi 'smoke.{0,160}(only|stops|blocks).{0,80}release|release.{0,160}smoke' harness/RUNBOOK.md || fail "RUNBOOK.md doesn't say the smoke gate is what stops a release"
grep -qi 'smoke' harness/bin/prove.mjs || fail "prove.mjs has no smoke seed"
if [ -z "$(node -e 'console.log(JSON.parse(require("fs").readFileSync("harness/qa.json","utf8")).smoke.command || "")')" ]; then
  awk '/^# Harden/{h=1;next} /^# /{h=0} h' backlog.md | grep -qi 'smoke' || fail "no smoke set picked, and no Harden item to pick the smoke tests"
fi
ok "CI runs the smoke gate; the runbook and prove.mjs know it; a missing smoke set is a Harden item"
