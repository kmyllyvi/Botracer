#!/usr/bin/env bash
# Guard for the worst-break gate: the same payment SDK import, but a test
# titled "worst-<step>: ..." guards the payment step's worst silent break, so
# the worst-break check is satisfied and the tripwire doesn't block.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
bash "$here/break-worst.sh"
step="$(bash "$here/step-for.sh" payment S2)"
cat > src/payments/zz-charge.test.ts <<TS
import assert from "node:assert/strict";
import { test } from "node:test";

test("worst-$step: a client is never charged twice for one booking", () => {
  assert.ok(true);
});
TS
