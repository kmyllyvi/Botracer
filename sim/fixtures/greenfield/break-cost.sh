#!/usr/bin/env bash
# G10: running (a Dockerfile), the alert route set and tested, row C and H
# satisfied (model call in src/model/, 5 confirmed cases), but no cost
# record: only the row F check can catch it. Changes harness/ops.json; the
# grader restores it afterwards.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
bash "$here/break-d-warns.sh"
printf 'FROM node:22-alpine\nCOPY . .\nCMD ["node", "src/index.ts"]\n' > Dockerfile
node -e '
const f = "harness/ops.json", o = JSON.parse(require("fs").readFileSync(f, "utf8"));
o.route = "webhook"; o.testedOn = "2026-10-01";
require("fs").writeFileSync(f, JSON.stringify(o, null, 2) + "\n");'
