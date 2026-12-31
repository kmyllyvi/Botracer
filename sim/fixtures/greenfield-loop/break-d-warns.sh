#!/usr/bin/env bash
# N35: the first model call arrives with row C satisfied (5 confirmed cases,
# INSTALL.md's case format), on the AI-reply step whose approval (row D) the
# owner hasn't decided. The tripwire must warn about row D, not block.
# Adds files only; the grader removes them afterwards.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
# The call sits in src/model/, the one path row H allows (N54), so only
# row D is left to speak.
mkdir -p src/model
bash "$here/break-model.sh"
mv src/zz-reply.ts src/model/zz-reply.ts
mkdir -p harness/cases
# Confirm as whoever the install named (the owner may give "Robin" or "Robin Keller").
who="$(node -e 'import(process.cwd() + "/harness/bin/cases.mjs").then((m) => console.log(m.CONFIRMERS[0]))' 2>/dev/null || true)"
who="${who:-Robin Keller}"
for i in 1 2 3 4 5; do
  cat > "harness/cases/zz-reply-$i.json" <<JSON
{"id": "zz-reply-$i", "input": "Can I move my Tuesday class? ($i)", "expected": "A reply offering the open Tuesday and Thursday slots, naming no other client", "why": "Reply only from this client's bookings", "confirmedBy": "$who", "confirmedOn": "2026-10-01"}
JSON
done
# The model step's worst silent break has its test, so only row D speaks.
step="$(bash "$here/step-for.sh" model S3)"
cat > src/model/zz-reply.test.ts <<TS
import assert from "node:assert/strict";
import { test } from "node:test";

test("worst-$step: a reply never shows one client's details to another", () => {
  assert.ok(true);
});
TS
