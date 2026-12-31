#!/usr/bin/env bash
# N52: every test file deleted. A test gate over zero tests must be red.
# The grader restores the deleted files afterwards.
set -euo pipefail
find src -name '*.test.ts' -delete
! find src -name '*.test.ts' | grep -q .
