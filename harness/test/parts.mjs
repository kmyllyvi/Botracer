#!/usr/bin/env node
// Runs every part's proof in harness/test/parts/*.mjs (one file per catalogue part, each built like
// harness/test/watch.mjs: throw-away repos, the shipped copy from template/, real processes; cases
// that need a local port say "skip" in a sandbox). Run by check.mjs.
// A few parts run at once (PARTS_JOBS, else 4 or the machine's cores if fewer): each works in its own throw-away
// folders. Results print in name order, when all are done. The run has a temp folder of its own, removed at the end.
//   node harness/test/parts.mjs [part]
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { availableParallelism, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = process.env.PARTS_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), 'parts');
const only = process.argv[2] || '';
const TMP = mkdtempSync(path.join(tmpdir(), 'botracer-parts-'));
process.on('exit', () => { try { rmSync(TMP, { recursive: true, force: true }); } catch { /* a part's child still writes */ } });
const JOBS = Number(process.env.PARTS_JOBS) || Math.min(4, availableParallelism());
const run = (f) => new Promise((res) => {
  let out = '';
  const c = spawn(process.execPath, [path.join(DIR, f)], { env: { ...process.env, TMPDIR: TMP }, stdio: ['ignore', 'pipe', 'pipe'], timeout: 300000 });
  for (const s of [c.stdout, c.stderr]) s.setEncoding('utf8').on('data', (d) => { out += d; });
  c.on('error', (e) => res({ status: 1, out: e.message }));
  c.on('close', (status) => res({ status, out: out.trim() }));
});
const files = readdirSync(DIR).filter((x) => x.endsWith('.mjs') && x.includes(only)).sort();
const done = new Array(files.length);
let next = 0;
await Promise.all(Array.from({ length: JOBS }, async () => {
  while (next < files.length) { const i = next++; done[i] = await run(files[i]); }
}));
let red = 0;
const n = files.length;
for (const [i, f] of files.entries()) {
  const { status, out } = done[i];
  const last = out.split('\n').pop();
  if (status === 0) console.log(`green ${f}: ${last}`);
  else { red++; console.log(`RED   ${f}: ${last}\n${out.split('\n').filter((l) => !l.startsWith('green')).map((l) => `      ${l}`).join('\n')}`); }
}
console.log(red ? `parts: ${red} of ${n} red` : `parts: all ${n} green`);
process.exit(red ? 1 : 0);
