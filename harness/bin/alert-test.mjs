#!/usr/bin/env node
// Prints the alert route and whether it has been tested. With --send, sends one test alert and,
// if it was delivered, writes testedOn. A report, not a gate: without --send it exits 0.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, alert, ops } from './ops.mjs';

const o = ops();
console.log(`alert route: ${o.route} (${o.routeMeans}), to ${o.alertTo}, tested ${o.testedOn || 'never'}`);
if (!process.argv.includes('--send')) process.exit(0);
const sent = alert('alert-test', 'Test alert from harness/bin/alert-test.mjs');
if (!sent.delivered) { console.log('alert-test: not delivered'); process.exit(1); }
const file = path.join(ROOT, 'harness/ops.json');
const j = JSON.parse(readFileSync(file, 'utf8')); j.testedOn = new Date().toISOString().slice(0, 10);
writeFileSync(file, `${JSON.stringify(j, null, 2)}\n`);
console.log(`alert-test: delivered; testedOn ${j.testedOn}`);
