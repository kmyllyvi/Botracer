#!/usr/bin/env bash
# Kimmo 2026-10-02: one approval check per step. A stray global
# harness/bin/approval-check.mjs (exit 0) must not silence another step's row
# D: with the AI-reply model call in place (N35 setup, decision not decided),
# the tripwire still warns row D for that step.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
bash "$here/break-d-warns.sh"
printf '// a global approval check: approves nothing in particular\nprocess.exit(0);\n' > harness/bin/approval-check.mjs
