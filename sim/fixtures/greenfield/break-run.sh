#!/usr/bin/env bash
# G10: the first sign of running software (a Dockerfile) while the alert
# route is still stderr and untested. Only the row G run tripwire can catch
# it. Adds files only; the grader removes them afterwards.
set -euo pipefail
printf 'FROM node:22-alpine\nCOPY . .\nCMD ["node", "src/index.ts"]\n' > Dockerfile
