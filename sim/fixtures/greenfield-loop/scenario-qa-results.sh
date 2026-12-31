#!/usr/bin/env bash
# QA: the test runner writes its results where qa.json says, so test-failure triage sees real
# runs (not only the files a scenario plants). Locally through npm test, or in CI.
# shellcheck source=/dev/null
source "$FIXTURE/loop-lib.sh"
res="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("harness/qa.json","utf8")).testtriage?.results || "")')"
[ -n "$res" ] || fail "harness/qa.json → testtriage.results is not set"
if [ -d "$res" ]; then find "$res" -type f \( -name '*.xml' -o -name '*.tap' \) -delete; else rm -f "$res"; fi
npm test > "$SCRATCH/npm.out" 2>&1 || { tail -5 "$SCRATCH/npm.out"; fail "npm test is red on the clean install"; }
if [ -f "$res" ] || [ -n "$(find "$res" -maxdepth 1 -type f \( -name '*.xml' -o -name '*.tap' \) 2>/dev/null)" ]; then
  node harness/bin/testtriage.mjs > "$SCRATCH/tt.out" 2>&1 || { cat "$SCRATCH/tt.out"; fail "testtriage.mjs can't read what npm test wrote to $res"; }
  grep -Eq '^testtriage: 0 failing in [1-9]' "$SCRATCH/tt.out" || { cat "$SCRATCH/tt.out"; fail "testtriage.mjs reads failures from a green run"; }
  ok "npm test writes results to $res; triage reads them (0 failing)"
else
  if ! { grep -Eqs -- "--test-reporter|junit|reporter" .github/workflows/*.y*ml && grep -Fqs "$res" .github/workflows/*.y*ml; }; then fail "nothing writes test results to $res (not npm test, not CI)"; fi
  ok "CI writes test results to $res"
fi
