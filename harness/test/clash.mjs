#!/usr/bin/env node
// S8-8's proof: two lines that pull against each other are named with file and line; lines that agree are not.
// On a throw-away folder. node harness/test/clash.mjs
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { clashes, installedLines } from '../bin/clash.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const fails = [];
const ok = (c, m) => { console.log(`${c ? 'green' : 'RED  '} ${m}`); if (!c) fails.push(m); };
const d = mkdtempSync(path.join(tmpdir(), 'clash-'));
const put = (f, t) => { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), t); };
const run = () => spawnSync(process.execPath, [path.join(ROOT, 'harness/bin/clash.mjs')], { encoding: 'utf8', env: { ...process.env, CLASH_ROOT: d } });
try {
  put('AGENTS.md', '# Agents\n\n- Always comment as you go in the code, a short why on each change.\n- Run the checks before every commit.\n');
  put('harness/playbooks/dev.md', '# Dev\n\n1. Read the item.\n2. Never leave comments in the code; the names say it.\n3. Run the checks before every commit.\n');
  const r = run();
  ok(r.status === 0 && /AGENTS\.md:3 .*Always comment/.test(r.stdout) && /harness\/playbooks\/dev\.md:4 .*Never leave comments/.test(r.stdout) && /about: .*comment/.test(r.stdout) && /1 candidate pair /.test(r.stdout),
    'X1 "Always comment as you go" against "Never leave comments" is named with both files and lines, and the matching "run the checks" lines are not');
  put('harness/playbooks/dev.md', '# Dev\n\n1. Read the item.\n2. Keep comments to one short line on a change, and say why.\n3. Run the checks before every commit.\n');
  ok(/0 candidate pairs/.test(run().stdout) && run().status === 0, 'X2 once the two lines agree, no pair is reported; the step never fails (report only)');
  put('harness/playbooks/dev.md', '# Dev\n\n```\n- Never leave comments in the code at all.\n```\n---\n');
  ok(installedLines(d).every((l) => !/Never leave comments/.test(l.text)), 'X3 a code fence is not a rule line');
  ok(clashes(installedLines(ROOT)).length < 40, 'X4 on the repo the report stays short enough to read (under 40 pairs)');
} finally { rmSync(d, { recursive: true, force: true }); }
console.log(fails.length ? `clash: ${fails.length} red` : 'clash: all green');
process.exit(fails.length ? 1 : 0);
