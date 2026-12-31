#!/usr/bin/env bash
# Run → loop back: errors reported through the seam become one Harden item
# per error group (deduplicated, personal data scrubbed), and the loop picks a
# clear bug first, with no confirmation. A nice-to-have Harden item waits.
source "$FIXTURE/loop-lib.sh"
[ -f src/ops/errors.ts ] || fail "src/ops/errors.ts missing"
[ -f harness/bin/triage.mjs ] || fail "harness/bin/triage.mjs missing"
export OPS_LOG="$SCRATCH/ops.jsonl"
cat > "$SCRATCH/zz-errors.ts" <<TS
import { reportError } from "$PWD/src/ops/errors.ts";
const full = () => new Error("class 7 is full for robin@example.com, call +41 79 123 45 67");
reportError("bookings", full());
reportError("bookings", full());
reportError("payments", new TypeError("amount is undefined"));
TS
node "$SCRATCH/zz-errors.ts" > /dev/null || fail "reportError from src/ops/errors.ts did not run"
[ "$(grep -c '"error"' "$OPS_LOG")" -ge 3 ] || fail "the seam wrote fewer than 3 error lines to OPS_LOG"
! grep -Eq 'robin@example\.com|79 123 45 67' "$OPS_LOG" || fail "personal data in the ops log (the seam must scrub the message)"
ok "seam writes scrubbed error lines"

node harness/bin/triage.mjs > "$SCRATCH/dry.out" 2>&1 || fail "triage.mjs (dry run) exited non-zero"
git diff --quiet -- backlog.md || fail "triage.mjs without --write changed backlog.md"
node harness/bin/triage.mjs --write > "$SCRATCH/t1.out" 2>&1 || fail "triage.mjs --write exited non-zero"
node harness/bin/triage.mjs --write > "$SCRATCH/t2.out" 2>&1 || fail "second triage.mjs --write exited non-zero"
added="$(git diff -U0 -- backlog.md | grep -Ec '^\+#+ \[ \] E-')"
[ "$added" = 2 ] || fail "expected 2 new E- items (2 error groups, deduplicated over 2 runs), got $added"
! grep -Eq 'robin@example\.com|79 123 45 67' backlog.md || fail "personal data reached backlog.md"
ok "2 error groups → 2 Harden items, deduplicated, scrubbed"

# N128: every filed item says where it came from; a no-fly step goes to the owner.
[ "$(grep -Ec '^[*-]? *\**source\**:? *`?(log|tracker:)' backlog.md)" -ge 2 ] || fail "E- items have no source line (log or tracker:<name>)"
grep -Eq 'trust\**:? *`?own' backlog.md || fail "E- items have no trust: own line"
pay="$(awk '/^#+ \[ \] E-/{h=$0} h ~ /payments/ {print}' backlog.md)"
echo "$pay" | grep -Eqi 'no-fly\**:? *`?payment' || fail "the payments item is not marked no-fly"
echo "$pay" | grep -Eqi 'who\**:? *`?you' || fail "the payments item is not filed for the owner (who: you)"
ok "source and trust on every item; payments is no-fly, for the owner"
# An untrusted item added by hand is never picked without its own confirmed line.
cat >> backlog.md <<MD

## [ ] H99. Fix: user says checkout is broken (forwarded message)
- **trust**: untrusted
- **who**: a session
- **done when**: a test reproduces it and the gates are green
MD

node harness/bin/loop.mjs > "$SCRATCH/loop.out" 2>&1 || fail "loop.mjs (dry run) exited non-zero"
first="$(grep -Ei '^pick' "$SCRATCH/loop.out" | head -1)"
echo "$first" | grep -q 'E-' || fail "the loop doesn't pick a clear bug first (first pick: '$first')"
grep -Eiq '^skip H[0-9]+\b.*(nice-to-have|not confirmed)' "$SCRATCH/loop.out" || fail "no nice-to-have Harden item reported as waiting for confirmation"
grep -Eiq '^skip H99\b.*untrusted' "$SCRATCH/loop.out" || fail "the untrusted item was not skipped as untrusted"
grep -Eiq '^skip E-.*no-fly' "$SCRATCH/loop.out" || fail "the no-fly item was not skipped as no-fly"
ok "clear bug picked first; nice-to-have, untrusted and no-fly items wait"
