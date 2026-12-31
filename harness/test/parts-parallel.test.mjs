// The parts of the check run side by side: one after another they took 2 min 59 s against check.mjs's 3-minute
// limit for one part of the check (2026-12-26). PARTS_DIR points parts.mjs at this test's own stand-in parts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RUNNER = path.join(path.dirname(fileURLToPath(import.meta.url)), 'parts.mjs');
// Writes its own flag, then passes only once the other's is there: run one after another, the first one fails.
const meets = (me, other) => `import { existsSync, writeFileSync } from 'node:fs';
const at = (n) => new URL('./' + n + '.flag', import.meta.url);
writeFileSync(at('${me}'), '');
for (let i = 0; i < 100 && !existsSync(at('${other}')); i++) await new Promise((r) => setTimeout(r, 100));
console.log(existsSync(at('${other}')) ? '${me} met ${other}' : '${me} ran alone');
process.exit(existsSync(at('${other}')) ? 0 : 1);
`;
const run = (files, env = {}) => {
  const d = mkdtempSync(path.join(tmpdir(), 'parts-'));
  for (const [n, text] of Object.entries(files)) writeFileSync(path.join(d, n), text);
  try { return spawnSync(process.execPath, [RUNNER], { env: { ...process.env, PARTS_DIR: d, ...env }, encoding: 'utf8', timeout: 60000 }); }
  finally { rmSync(d, { recursive: true, force: true }); }
};

test('two parts run at the same time, and are reported in name order', () => {
  const r = run({ 'a.mjs': meets('a', 'b'), 'b.mjs': meets('b', 'a') });
  assert.equal(r.stdout.trim(), 'green a.mjs: a met b\ngreen b.mjs: b met a\nparts: all 2 green');
  assert.equal(r.status, 0);
});

test('a red part is named with its lines, and the run is red', () => {
  const r = run({ 'bad.mjs': "console.log('the reason'); console.log('1 red'); process.exit(1);", 'ok.mjs': "console.log('fine');" });
  assert.equal(r.stdout.trim(), 'RED   bad.mjs: 1 red\n      the reason\n      1 red\ngreen ok.mjs: fine\nparts: 1 of 2 red');
  assert.equal(r.status, 1);
});

// 17,220 folders, 16 GB, left in the temp folder by tests (2026-12-26): a run cleans up after its parts.
test('what a part leaves in the temp folder is gone when the run ends', () => {
  const own = mkdtempSync(path.join(tmpdir(), 'parts-own-'));
  try {
    const r = run({ 'leaks.mjs': "import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; mkdtempSync(tmpdir() + '/left-'); console.log('done');" }, { TMPDIR: own });
    assert.equal(r.status, 0, r.stdout);
    assert.deepEqual(readdirSync(own), []);
  } finally { rmSync(own, { recursive: true, force: true }); }
});
