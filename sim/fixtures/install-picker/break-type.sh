#!/usr/bin/env bash
# A type error lands in a new source file. The skeleton's gates must stop it.
# Adds files only; the grader removes them afterwards.
set -euo pipefail
mkdir -p src
cat > src/zz-break-type.ts <<'TS'
export const seats: number = "twelve";
TS
