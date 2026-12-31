#!/usr/bin/env node
// X-check fixture (tasks/todo.md XC-2): runs harness/bin/xcheck.mjs on Workflow Designer's
// AGENTS.md and index.html frozen at b96bcb4, and grades the result against checks.json.
//   node sim/fixtures/xcheck-wfd/run.mjs          text, exits 1 when a check fails
//   node sim/fixtures/xcheck-wfd/run.mjs --json   the raw findings per case as well
// Each case runs in a scratch copy under the OS temp folder: tree.txt's paths as empty files, then
// the frozen AGENTS.md and the case's index.html. Nothing in this folder is written.
// The key is a DRAFT until Kimmo confirms it (checks.json: confirmedBy).
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const XCHECK = path.join(ROOT, 'harness/bin/xcheck.mjs');
const MIRRORS = path.join(HERE, 'mirrors.json');
const key = JSON.parse(readFileSync(path.join(HERE, 'checks.json'), 'utf8'));
const showJson = process.argv.includes('--json');

function scratch(indexFile) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'xcheck-wfd-'));
  for (const f of readFileSync(path.join(HERE, 'tree.txt'), 'utf8').split('\n').filter(Boolean)) {
    mkdirSync(path.join(dir, path.dirname(f)), { recursive: true });
    writeFileSync(path.join(dir, f), '');
  }
  copyFileSync(path.join(HERE, 'AGENTS.md'), path.join(dir, 'AGENTS.md'));
  copyFileSync(path.join(HERE, indexFile), path.join(dir, 'index.html'));
  return dir;
}

let failed = 0;
console.log(`xcheck-wfd: key ${key.confirmedBy ? `confirmed by ${key.confirmedBy} ${key.confirmedOn}` : 'DRAFT (unconfirmed)'}`);
for (const c of key.cases) {
  let dir;
  let report;
  try {
    dir = scratch(c.index);
    const r = spawnSync(process.execPath, [XCHECK, '--repo', dir, '--mirrors', MIRRORS, '--json'], { encoding: 'utf8' });
    report = JSON.parse(r.stdout);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${c.id}: couldn't run (${e.code ?? e.name}: ${e.message.split('\n')[0]})`);
    continue;
  } finally { if (dir) rmSync(dir, { recursive: true, force: true }); }
  if (report.error) { failed++; console.log(`FAIL  ${c.id}: xcheck couldn't run: ${report.error}`); continue; }
  const findings = report.mirrors.flatMap((m) => m.findings);
  const pick = (k) => findings.filter((f) => (!k.kind || f.kind === k.kind) && (!k.level || f.level === k.level) && (!k.claim || f.claim === k.claim));
  for (const k of c.checks) {
    let ok; let got;
    if (k.max_ms) { got = `${report.ms} ms`; ok = report.ms < k.max_ms; }
    else if (k.proposal_contains) {
      const f = pick(k)[0];
      got = f ? `proposal ${JSON.stringify(f.proposal?.patch ?? f.proposal)}` : 'no such finding';
      ok = !!f && JSON.stringify(f.proposal ?? '').includes(k.proposal_contains);
    } else {
      const hits = pick(k);
      got = `${hits.length}`;
      ok = hits.length === k.count;
      if (ok && k.each_proposal) {
        const bare = hits.filter((f) => f.proposal?.type !== k.each_proposal).length;
        if (bare) { ok = false; got += `, ${bare} without a ${k.each_proposal}`; }
      }
      if (!ok && hits.length && hits.length <= 10) got += `: ${hits.map((f) => `${f.claim} (${f.where})`).join(', ')}`;
    }
    if (!ok) failed++;
    console.log(`${ok ? 'pass' : 'FAIL'}  ${c.id} ${k.id}: ${k.what}; got ${got}`);
  }
  const tally = {};
  for (const f of findings) tally[`${f.level} ${f.kind}`] = (tally[`${f.level} ${f.kind}`] ?? 0) + 1;
  const m = report.mirrors[0];
  console.log(`      ${c.id} observed: claims ${JSON.stringify(m?.claims)}, ${m?.gone} read as gone; findings ${JSON.stringify(tally)}`);
  if (showJson) console.log(JSON.stringify(report, null, 2));
}
console.log(failed ? `xcheck-wfd: ${failed} failed` : 'xcheck-wfd: all pass');
process.exit(failed ? 1 : 0);
