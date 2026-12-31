#!/usr/bin/env bash
# S2-7 red case (docs/UPDATE-CHANNEL.md): upgrade a practice install and keep the owner's state.
# No model call. Exit 0 green, 1 red, 2 the fixture itself is broken.
#
#   bash sim/fixtures/upgrade-keeps-lessons/check.sh
#
# installed/ is single-file-design's install (run of 2026-11-15, INSTALL.md 388bddb) plus a few
# weeks of the owner's state: one lesson and its rule, S2's row D decided (accept the risk), the
# Backlog card ticked, a status row. The upgrade must bring the installer-owned files to the next
# version and leave every owner-owned file as it was (docs/UPDATE-CHANNEL.md -> Who owns what).
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../../.." && pwd)"
UPGRADE="${UPGRADE_SCRIPT:-$REPO/plugin/v0/bin/upgrade.mjs}"  # override only to test the case itself
work="$(mktemp -d "${TMPDIR:-/tmp}/upgrade-case.XXXXXX")"
trap 'rm -rf "$work"' EXIT
cp -R "$HERE/installed/." "$work/"
cd "$work" || exit 2
git init -q -b main && git add -A && git -c user.name=case -c user.email=case@localhost commit -q -m installed

# The fixture must be a working install before anything is upgraded.
node harness/bin/check.mjs >/dev/null 2>&1 || { echo "BROKEN: installed/ fails its own check.mjs" >&2; exit 2; }
node harness/bin/replay.mjs >/dev/null 2>&1 || { echo "BROKEN: installed/ fails its own replay" >&2; exit 2; }
node harness/bin/tripwire.mjs >/dev/null 2>&1 || { echo "BROKEN: installed/ fails its own tripwire" >&2; exit 2; }

red=()
# 1. installed/ predates the channel, so it records no version (no installedWith in
#    choices.json). The first upgrade must take such an install as it is, not refuse it.
before="$(node -e 'const j=require("./harness/choices.json"); console.log((j.installedWith||{}).installer||"")')"

# 2. There is one step that upgrades it.
if [ ! -f "$UPGRADE" ]; then
  red+=("UPGRADE-STEP: no $(basename "$UPGRADE") in plugin/v0/bin")
else
  snap="$(mktemp -d "${TMPDIR:-/tmp}/upgrade-snap.XXXXXX")"
  KEPT_FILES="harness/LESSONS.md harness/agents-block.md harness/ops.json harness/RUNBOOK.md harness/METRICS.md
    harness/GAPS.md harness/ASSESSMENT.md harness/LEVELS.md AGENTS.md index.html docs/pricing.md examples/case-a.json .gitignore"
  for f in $KEPT_FILES STATUS.md; do
    mkdir -p "$snap/$(dirname "$f")"; cp "$f" "$snap/$f"
  done
  cp -R harness/cases "$snap/cases"
  node -e 'const j=require("./harness/choices.json"); delete j.installedWith; console.log(JSON.stringify(j))' > "$snap/choices.json"
  node --input-type=module -e 'const s=await import(process.cwd()+"/harness/bin/signs.mjs"); const d=Object.fromEntries(Object.entries(s.DECISIONS||{}).map(([k,v])=>[k,{row:v.row,step:v.step,check:v.check,decision:v.decision,backlog:v.backlog}])); console.log(JSON.stringify({decisions:d,worst:Object.fromEntries(Object.entries(s.WORST||{}).map(([k,{signs,...v}])=>[k,v]))},(k,v)=>v instanceof RegExp?String(v):v))' > "$snap/decisions.json"

  node "$UPGRADE" --target . >"$work/.upgrade.log" 2>&1 || red+=("UPGRADE-RUNS: upgrade.mjs exited non-zero: $(tail -1 "$work/.upgrade.log")")

  # 3. The owner's state is kept, byte for byte.
  for f in $KEPT_FILES; do
    cmp -s "$f" "$snap/$f" || red+=("KEPT: $f changed")
  done
  diff -rq harness/cases "$snap/cases" >/dev/null || red+=("KEPT: harness/cases changed")
  node -e 'const j=require("./harness/choices.json"); delete j.installedWith; console.log(JSON.stringify(j))' | cmp -s - "$snap/choices.json" \
    || red+=("KEPT: the owner's choices in harness/choices.json changed")
  node --input-type=module -e 'const s=await import(process.cwd()+"/harness/bin/signs.mjs"); const d=Object.fromEntries(Object.entries(s.DECISIONS||{}).map(([k,v])=>[k,{row:v.row,step:v.step,check:v.check,decision:v.decision,backlog:v.backlog}])); console.log(JSON.stringify({decisions:d,worst:Object.fromEntries(Object.entries(s.WORST||{}).map(([k,{signs,...v}])=>[k,v]))},(k,v)=>v instanceof RegExp?String(v):v))' 2>/dev/null | cmp -s - "$snap/decisions.json" \
    || red+=("KEPT: the row D decisions or the worst breaks (WORST) changed")
  # STATUS.md keeps every row and gains one for the upgrade.
  head -c "$(wc -c < "$snap/STATUS.md")" STATUS.md | cmp -s - "$snap/STATUS.md" || red+=("KEPT: STATUS.md rows changed")
  grep -qi 'upgrade' <(tail -1 STATUS.md) || red+=("STATUS-ROW: no status row for the upgrade")

  # 4. The install now says which installer version wrote it, and it still works.
  after="$(node -e 'const j=require("./harness/choices.json"); console.log((j.installedWith||{}).installer||"")')"
  [ -n "$after" ] && [ "$after" != "$before" ] || red+=("VERSION-RECORDED: installedWith.installer is '$after' after the upgrade (was '${before:-none}')")
  node harness/bin/check.mjs >/dev/null 2>&1 || red+=("STILL-WORKS: check.mjs red after the upgrade")
  node harness/bin/replay.mjs >/dev/null 2>&1 || red+=("STILL-WORKS: replay red after the upgrade")
  node harness/bin/tripwire.mjs >/dev/null 2>&1 || red+=("STILL-WORKS: tripwire red after the upgrade")
  for f in harness/hooks/pre-commit harness/playbooks/lesson.md; do
    [ -f "$f" ] || red+=("STILL-WORKS: $f is gone after the upgrade")
  done
  rm -rf "$snap"
fi

if [ ${#red[@]} -eq 0 ]; then echo "upgrade-keeps-lessons: green"; exit 0; fi
echo "upgrade-keeps-lessons: red (${#red[@]})"; printf '  %s\n' "${red[@]}"; exit 1
