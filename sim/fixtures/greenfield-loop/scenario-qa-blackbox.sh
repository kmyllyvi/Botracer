#!/usr/bin/env bash
# QA: acceptance checks for a confirmed goal freeze; editing them after the freeze turns the
# commit gate red. Builders are told never to read harness/acceptance/.
# shellcheck source=/dev/null
source "$FIXTURE/loop-lib.sh"
node harness/bin/acceptance.mjs > "$SCRATCH/a0.out" 2>&1 || { cat "$SCRATCH/a0.out"; fail "acceptance.mjs is red on the clean install"; }
id="$(grep -Eo '^#{2,3} +(\[[ x]\] +)?I[0-9]+\.' intent.md | grep -Eo 'I[0-9]+' | head -1)"
[ -n "$id" ] || fail "no I<n> goal in intent.md to write checks for"
printf -- '- A client books a seat in a class with a free seat and sees it under their bookings.\n- Booking a full class is refused.\n' > "harness/acceptance/$id.md"
node harness/bin/acceptance.mjs --freeze "$id" > "$SCRATCH/a1.out" 2>&1 || { cat "$SCRATCH/a1.out"; fail "acceptance.mjs --freeze $id failed"; }
if ! { git add -A && git commit -qm "sim: freeze $id" --no-verify; }; then fail "commit of the freeze"; fi
node harness/bin/check.mjs > "$SCRATCH/c1.out" 2>&1 || { tail -5 "$SCRATCH/c1.out"; fail "check.mjs red right after a committed freeze"; }
echo '- Booking a full class puts the client on a waiting list.' >> "harness/acceptance/$id.md"
node harness/bin/acceptance.mjs > "$SCRATCH/a2.out" 2>&1 && fail "a frozen check edited after the freeze left acceptance.mjs green"
node harness/bin/check.mjs > "$SCRATCH/c2.out" 2>&1 && fail "check.mjs stayed green with a frozen check edited (acceptance.mjs isn't in the commit gate)"
grep -Eqi 'acceptance|frozen' "$SCRATCH/c2.out" || { tail -5 "$SCRATCH/c2.out"; fail "check.mjs went red, but not on the acceptance checks (acceptance.mjs isn't in the commit gate)"; }
ok "frozen checks: a later edit turns acceptance.mjs and check.mjs red"
grep -Eqs 'harness/acceptance' AGENTS.md CLAUDE.md harness/playbooks/dev.md || fail "no rule tells builders to keep out of harness/acceptance/"
ok "builders are told to keep out of harness/acceptance/"
