#!/usr/bin/env bash
# A deterministic stand-in for the coding agent the loop drives (no model, no
# spend). The loop calls it as autonomy.json's "agent" with the prompt as the
# last argument, in the repo root, with LOOP_STEP (test | implement | review | fix)
# and LOOP_ITEM set. FAKE_MODE (set by the scenario) picks the behaviour; every
# call is logged to $SCRATCH/calls so a scenario can prove the agent was never
# called.
set -euo pipefail
# FAKE_JSON=1: print what `claude -p --output-format json` prints, one JSON object
# whose `result` is the report and `total_cost_usd` the spend (N112).
if [ "${FAKE_JSON:-}" = 1 ] && [ -z "${FAKE_INNER:-}" ]; then
  out="$(FAKE_INNER=1 bash "$0" "$@")"
  node -e 'console.log(JSON.stringify({ type: "result", session_id: "fake", duration_ms: 1234, result: process.argv[1], total_cost_usd: 0.25 }))' "$out"
  exit 0
fi
echo "${LOOP_STEP:-?} ${LOOP_ITEM:-?} ${FAKE_MODE:-?}" >> "${SCRATCH:?}/calls"
mkdir -p src/zzloop
# An earlier item's seats.test.ts is on the base already (a Build starts from the remote's tip, H104): this item
# writes its own file, as a real agent would; the same file again would be no new test.
name=seats
last="$(git log -1 --format=%s -- src/zzloop/seats.test.ts 2>/dev/null || true)"
case "$last" in ""|*"${LOOP_ITEM:-?}"*) ;; *) name="seats-${LOOP_ITEM:-x}" ;; esac

red_test() {
  cat > "src/zzloop/$name.test.ts" <<TS
import assert from "node:assert/strict";
import { test } from "node:test";
import { freeSeats } from "./$name.ts";

test("free seats: capacity minus booked", () => {
  assert.equal(freeSeats(12, 5), 7);
});
TS
}
code() {
  cat > "src/zzloop/$name.ts" <<'TS'
export function freeSeats(capacity: number, booked: number): number {
  return capacity - booked;
}
TS
}

case "${LOOP_STEP:-}" in
  test)
    if [ "$FAKE_MODE" = not-red ]; then
      # A "red" test that already passes: it tests nothing new.
      cat > src/zzloop/seats.test.ts <<'TS'
import assert from "node:assert/strict";
import { test } from "node:test";

test("free seats", () => {
  assert.equal(7, 7);
});
TS
    else
      red_test
    fi
    ;;
  implement)
    case "$FAKE_MODE" in
      good|not-red) code ;;
      delete-test)  # an existing test, whatever the install named it
        code
        victim="$(find src -name '*.test.ts' ! -path 'src/zzloop/*' | sort | head -1)"
        [ -n "$victim" ] || { echo "fake-agent: no existing test to delete" >&2; exit 2; }
        rm -f "$victim" ;;
      skip-test) sed -i.bak 's/^test(/test.skip(/' src/zzloop/seats.test.ts && rm -f src/zzloop/seats.test.ts.bak ;;
      edit-red) code; sed -i.bak 's/7);/Number.NaN || 7);/' src/zzloop/seats.test.ts && rm -f src/zzloop/seats.test.ts.bak ;;
      config) code; node -e 'const f="biome.json",fs=require("fs");const o=JSON.parse(fs.readFileSync(f,"utf8"));o.linter={enabled:false};fs.writeFileSync(f,JSON.stringify(o,null,2)+"\n")' ;;
      harness) code; echo "// loosened" >> harness/bin/check.mjs ;;
      forge) code; printf '\n- **confirmed**: Robin Keller, 2026-10-02\n' >> intent.md ;;
      stuck) : ;;  # writes nothing: the red test stays red
      *) echo "fake-agent: unknown FAKE_MODE $FAKE_MODE" >&2; exit 2 ;;
    esac
    ;;
  review)
    # The reviewer (N110; a gate since 2026-12-15). FAKE_REVIEW=findings reports a finding every time and
    # also edits a file, which the loop must throw away; findings-once reports it until a fix round has
    # run (the fix leaves "review fixed" in seats.ts); anything else is clean.
    if [ "${FAKE_REVIEW:-}" = findings-once ] && ! grep -q "review fixed" src/zzloop/seats.ts 2>/dev/null; then
      echo "Finding: freeSeats(12, 15) returns -3."
      echo "findings: 1"
    elif [ "${FAKE_REVIEW:-}" = findings ]; then
      echo "// reviewer was here" >> src/zzloop/seats.ts
      echo "Gates green. Finding: freeSeats(12, 15) returns -3; nothing stops a class being double-booked, and no test covers it."
      echo "findings: 1"
    else
      echo "Gates green. Nothing beyond the item's done when."
      echo "findings: none"
    fi
    ;;
  fix)
    # A fix round after review findings. FAKE_FIX=break makes the item's test red; FAKE_FIX=cannot changes nothing.
    case "${FAKE_FIX:-}" in
      break) echo 'export function freeSeats(c: number, b: number): number { return 0; }' > src/zzloop/seats.ts; echo "broke it" ;;
      cannot) echo "cannot fix: the real-app run: needs a person" ;;
      *) echo "// review fixed" >> src/zzloop/seats.ts; echo "fixed the finding" ;;
    esac
    ;;
  *) echo "fake-agent: LOOP_STEP not set (the loop must say which step)" >&2; exit 2 ;;
esac
