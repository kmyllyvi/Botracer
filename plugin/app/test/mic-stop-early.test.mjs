// H70 review fix: pressing the mic again right after starting it, while main.cjs is still asking the
// helper for the Mac's languages (about 0.35 s). The stop must cancel that start: the helper must never
// be started to listen, or the mic stays on while the button shows idle.
//   node --test plugin/app/test/mic-stop-early.test.mjs
// Loads the real main.cjs with stand-ins for Electron and for starting processes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const realRequire = createRequire(path.join(APP, 'main.cjs'));

function loadMain() {
  const handlers = {}, spawned = [], pendingLocales = [];
  const home = mkdtempSync(path.join(os.tmpdir(), 'mic-stop-'));
  // a helper newer than its source, so main.cjs doesn't try to build it
  mkdirSync(path.join(home, 'mic'), { recursive: true });
  writeFileSync(path.join(home, 'mic', 'botracer-mic'), '');
  const electron = {
    app: { requestSingleInstanceLock: () => true, on() {}, whenReady: () => new Promise(() => {}), getPath: () => home },
    BrowserWindow: { getAllWindows: () => [] }, dialog: {}, safeStorage: {}, shell: {},
    ipcMain: { handle: (ch, fn) => { handlers[ch] = fn; } },
  };
  const child = {
    execFile: (_bin, args, _o, cb) => {
      if (args[0] === 'locales') pendingLocales.push(() => cb(null, JSON.stringify({ dictation: ['en-US'], available: ['en-US'] }) + '\n'));
      else cb(new Error('not in this test'));
    },
    spawn: (bin, args) => {
      const p = { args, killed: false, stdin: { end() {} }, stdout: { on() {} }, on() {}, kill() { p.killed = true; } };
      spawned.push(p); return p;
    },
  };
  const req = (m) => m === 'electron' ? electron : m === 'node:child_process' ? child : realRequire(m);
  const src = readFileSync(path.join(APP, 'main.cjs'), 'utf8');
  new Function('require', '__dirname', src)(req, APP);
  const sent = [];
  const sender = { isDestroyed: () => false, send: (_ch, m) => sent.push(m) };
  const answerLocales = async () => { while (!pendingLocales.length) await new Promise((r) => setTimeout(r, 5)); pendingLocales.shift()(); };
  return { handlers, spawned, sent, sender, answerLocales };
}

test('a stop while the start is still finding the language: the mic is never opened', async () => {
  const { handlers, spawned, sender, answerLocales } = loadMain();
  const started = handlers['mic-start']({ sender }, 1);
  handlers['mic-stop']();
  await answerLocales();
  await started;
  assert.equal(spawned.length, 0, 'the helper was started to listen after the owner stopped it');
});

test('without a stop, the start still opens the mic', async () => {
  const { handlers, spawned, sender, answerLocales } = loadMain();
  const started = handlers['mic-start']({ sender }, 1);
  await answerLocales();
  await started;
  assert.equal(spawned.length, 1);
  assert.equal(spawned[0].args[0], 'listen');
});

test('stop, then a new start before the first finished: only the new one listens', async () => {
  const { handlers, spawned, sender, answerLocales } = loadMain();
  const first = handlers['mic-start']({ sender }, 1);
  handlers['mic-stop']();
  const second = handlers['mic-start']({ sender }, 2);
  await answerLocales(); await answerLocales();
  await first; await second;
  assert.equal(spawned.length, 1);
});
