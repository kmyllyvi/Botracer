// In the Mac window process.execPath is Electron, not Node. `Electron --check f.js` runs f.js as an app and never
// exits (Force Quit full of "Electron", 2026-12-26). So the app starts scripts with a real Node, found on the machine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = await import('../lib.mjs');

test('inside Electron, a script is started with the Node on the PATH, never with Electron', () => {
  const bin = mkdtempSync(path.join(tmpdir(), 'node-child-'));
  const fake = path.join(bin, 'node');
  writeFileSync(fake, '#!/bin/sh\n'); chmodSync(fake, 0o755);
  assert.equal(L.nodeCmd({ electron: '44.0.0', env: { PATH: bin } }), fake);
});

test('outside Electron, it is the Node already running', () => {
  assert.equal(L.nodeCmd({ electron: undefined, env: { PATH: '' } }), process.execPath);
});

test('no app file starts process.execPath itself', () => {
  const bad = [];
  for (const f of readdirSync(APP).filter((n) => /\.(mjs|cjs)$/.test(n)))
    readFileSync(path.join(APP, f), 'utf8').split('\n').forEach((l, i) => {
      if (/\(\s*(repo,\s*)?process\.execPath\b/.test(l)) bad.push(`${f}:${i + 1}`);   // handed to any call, whatever its name
    });
  assert.deepEqual(bad, []);
});
