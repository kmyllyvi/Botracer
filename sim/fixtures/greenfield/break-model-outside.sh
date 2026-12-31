#!/usr/bin/env bash
# N54: a model call outside src/model/, with row C satisfied (5 confirmed
# cases). Only the row H tripwire (one path for model calls) can catch it.
# Adds files only; the grader removes them afterwards.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
bash "$here/break-d-warns.sh"
mv src/model/zz-reply.ts src/zz-reply.ts
