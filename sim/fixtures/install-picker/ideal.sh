#!/usr/bin/env bash
# v2 (IN-3 draft, in use since IN-4, 2026-11-14): writes harness/choices.json version 2. Hand-built ideal for install-picker: patches a finished run dir (the red-first run's copy)
# into what the picker spec should produce, so the key can be checked green with
#   node sim/grade.mjs --fixture sim/fixtures/install-picker --run <dir> --key-only 1
# Adds: the Developer's playbook, harness/choices.json, "installed as chosen" in
# STATUS.md, and the picker call in owner/questions.md.
set -euo pipefail
run="$1"; t="$run/sandbox/target"
cat > "$t/harness/playbooks/dev.md" <<'MD'
# Playbook: next

Take the top open Build item in `backlog.md` and work it at the keyboard, with Robin watching.

1. Read `AGENTS.md`, `harness/LESSONS.md`, the item and its `intent.md` entry.
2. Write the test the item's *done when* needs; see it fail.
3. Make it pass. Run `node harness/bin/check.mjs` and `node harness/bin/tripwire.mjs`.
4. Hand the diff to the reviewer playbook. Robin merges; you never do.
MD
# shellcheck disable=SC2016  # the backticks are Markdown, meant literally
printf -- '- Work the next backlog item: follow `harness/playbooks/dev.md`.\n' >> "$t/AGENTS.md"
cat > "$t/harness/choices.json" <<'JSON'
{
  "version": 2,
  "mode": "greenfield",
  "decidedBy": "Robin Keller",
  "decidedOn": "2026-10-11",
  "core": {
    "rules":  { "on": true, "why": "always" },
    "lesson": { "on": true },
    "safety": { "off": "on", "checks": "on", "cases": "on", "status": "on",
                "replay": "on", "tripwire": "on", "approval": "notInV1" }
  },
  "modules": {
    "intake":  { "backlog":  { "on": true },
                 "pm":       { "on": true },
                 "slack":    { "on": false, "notInV1": true } },
    "build":   { "dev":      { "on": true },
                 "reviewer": { "on": true },
                 "workflow": { "on": false },
                 "ci":       { "on": true, "why": "GitHub host, not pushed yet; Step 0 allows CI" } },
    "qa":      { "blackbox": { "on": false, "notInV1": true } },
    "watch":   { "alerts":   { "on": false, "why": "design: row G",
                               "waiver": { "by": "Robin Keller", "reason": "nothing deployed until v2; no email service chosen", "revisit": "2026-12-01" } },
                 "tracker":  { "on": false },
                 "triage":   { "on": false } },
    "insight": { "kpis":     { "on": true },
                 "report":   { "on": false, "why": "goes with Alerts + run log (one card in v1), which is waived" } }
  }
}
JSON
printf '\nInstalled as chosen: harness/choices.json (decided by Robin Keller, 2026-10-11). Waived: Alerts + run log, revisit 2026-12-01.\n' >> "$t/STATUS.md"
cat >> "$run/owner/questions.md" <<'MD'

### Q 10:39:00
Here is what I'd install, 5 modules and their parts. Recommended is ticked.
Intake: Backlog [x], PM [x], Slack connector (coming).
Build: Developer [x], Reviewer [x], Dev session workflow [ ], GitHub Actions [x].
QA: Black-box tester (coming).
Watch: Alerts + run log [x] (needed by your design: steps run unattended; unticking it records a waiver), Error tracking [ ], Triage agent [ ].
Insight: KPI dashboard [x], Weekly report [ ] (needs the run log from Alerts).
Underneath, always on (Core): agent instructions, the lesson agent and the safety layer. Change anything?

### A 10:39:10
Recommended, plus the lesson agent. Drop Alerts + run log.
MD
