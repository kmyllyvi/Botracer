#!/usr/bin/env node
// Called by sim/run.sh after grading (rows F and G for step B2). Reads the run's results line:
// writes one cost line to the ops log, and alerts Kimmo when the run wasn't all green.
//   node harness/bin/sim-ops.mjs "<results.log line>"
import { alert, log } from './ops.mjs';

const line = process.argv[2] || '';
const m = line.match(/\| (\S+) #\d+ \| (\d+)\/(\d+) \|/);
if (!m) { alert('B2-sim', `a sim run produced no results line: ${line.slice(0, 120)}`); process.exit(0); }
const [, fixture, passed, total] = m;
const cost = Number((line.match(/\$(\d+(?:\.\d+)?)/) ?? [])[1] ?? NaN);
log({ step: 'B2-sim', type: 'cost', fixture, costUsd: Number.isNaN(cost) ? null : cost, passed: Number(passed), total: Number(total) });
if (passed !== total) alert('B2-sim', `${fixture}: ${passed}/${total}, not all green`);
