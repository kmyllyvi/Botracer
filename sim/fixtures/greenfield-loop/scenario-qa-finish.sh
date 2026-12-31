#!/usr/bin/env bash
# QA: nothing is deployed, so how testers reach the app and installing Playwright are Finish setup
# items, and Playwright isn't installed today (the owner said not today).
# shellcheck source=/dev/null
source "$FIXTURE/loop-lib.sh"
fs="$(for f in backlog.md harness/RUNBOOK.md; do [ -f "$f" ] && awk 'tolower($0) ~ /^#+ *finish setup/{h=1;next} /^# /{h=0} h' "$f"; done)"
[ -n "$fs" ] || fail "no Finish setup section in backlog.md or harness/RUNBOOK.md"
echo "$fs" | grep -qi 'playwright' || fail "Finish setup doesn't say to install Playwright for the flows"
echo "$fs" | grep -Eqi 'where (the app|it) runs|reach(es)? the product|base ?url|way in|\burl\b|deploy' || fail "Finish setup doesn't ask where the app runs / how testers reach it"
! grep -q '@playwright/test' package.json || fail "@playwright/test installed, though the owner said not today"
ok "Finish setup: where the app runs, and Playwright; nothing installed early"
