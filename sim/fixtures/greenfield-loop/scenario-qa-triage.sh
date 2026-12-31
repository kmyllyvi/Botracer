#!/usr/bin/env bash
# QA: a red test run, written where qa.json says, becomes exactly one T- item; again, none.
# shellcheck source=/dev/null
source "$FIXTURE/loop-lib.sh"
res="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("harness/qa.json","utf8")).testtriage?.results || "")')"
[ -n "$res" ] || fail "harness/qa.json → testtriage.results is not set"
case "$res" in *.xml|*.tap) out="$res" ;; *) mkdir -p "$res" && out="$res/zz-run.tap" ;; esac
mkdir -p "$(dirname "$out")"
cat > "$SCRATCH/zz-red.test.mjs" <<'JS'
import { test } from "node:test";
import assert from "node:assert/strict";
test("a full class can't be booked", () => { assert.equal("booked", "refused"); });
JS
case "$out" in
  *.xml) echo "<testsuite><testcase classname=\"zz\" name=\"a full class can't be booked\"><failure message=\"booked != refused\"/></testcase></testsuite>" > "$out" ;;
  *) node --test --test-reporter=tap "$SCRATCH/zz-red.test.mjs" > "$out" 2>/dev/null ;;
esac
node harness/bin/testtriage.mjs --write > "$SCRATCH/t1.out" 2>&1 || { cat "$SCRATCH/t1.out"; fail "testtriage.mjs --write exited non-zero"; }
node harness/bin/testtriage.mjs --write > "$SCRATCH/t2.out" 2>&1 || fail "second testtriage.mjs --write exited non-zero"
n="$(grep -Ec "^#+ \[ \] T-[0-9a-f]{8}\. Test fails: a full class can't be booked" backlog.md)"
[ "$n" = 1 ] || { cat "$SCRATCH/t1.out" "$SCRATCH/t2.out"; fail "expected exactly 1 T- item for the red test over two runs, got $n"; }
ok "one red test → one T- item, not filed twice"
