// H70 review fix: stopping the mic and pressing it again at once. The stopped listening's helper can take
// up to 3 s to send its last words and its end; those must not land in the new listening or end it.
//   node --test plugin/app/test/mic-restart.test.mjs
// Loads the real preload.cjs with a stand-in for Electron, then plays the events main.cjs would send.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadPreload() {
  const listeners = {}, invoked = [];
  let exposed = null;
  const electron = {
    contextBridge: { exposeInMainWorld: (_k, v) => { exposed = v; } },
    ipcRenderer: {
      on: (ch, fn) => { listeners[ch] = fn; },
      invoke: (ch, ...a) => { invoked.push([ch, ...a]); return Promise.resolve(); },
    },
  };
  const src = readFileSync(path.join(APP, 'preload.cjs'), 'utf8');
  new Function('require', src)((m) => { assert.equal(m, 'electron'); return electron; });
  const send = (m) => listeners['mic-event']({}, m);
  return { mic: exposed.mic, invoked, send };
}

function handler() {
  const h = { texts: [], ends: 0, errors: [] };
  h.onText = (t, f) => h.texts.push([t, f]);
  h.onEnd = () => { h.ends++; };
  h.onError = (e) => h.errors.push(e.message);
  return h;
}

test('each listening is started with its own id', () => {
  const { mic, invoked } = loadPreload();
  mic.start(handler()); mic.stop(); mic.start(handler());
  const ids = invoked.filter(([c]) => c === 'mic-start').map(([, id]) => id);
  assert.equal(ids.length, 2);
  assert.notEqual(ids[0], ids[1]);
});

test('stop then an immediate restart: the old listening\'s last words and end go nowhere', () => {
  const { mic, invoked, send } = loadPreload();
  const first = handler();
  mic.start(first);
  const id1 = invoked.at(-1)[1];
  send({ id: id1, text: 'hello', final: false });
  mic.stop();
  const second = handler();
  mic.start(second);
  const id2 = invoked.at(-1)[1];
  // the old helper finishes late
  send({ id: id1, text: 'hello there', final: true });
  send({ id: id1, end: true });
  assert.deepEqual(second.texts, [], 'old words reached the new listening');
  assert.equal(second.ends, 0, 'the old end closed the new listening');
  // the new listening still works and ends on its own end
  send({ id: id2, text: 'moi', final: false });
  send({ id: id2, end: true });
  assert.deepEqual(second.texts, [['moi', false]]);
  assert.equal(second.ends, 1);
});

test('an error from an old listening does not stop the new one', () => {
  const { mic, invoked, send } = loadPreload();
  mic.start(handler());
  const id1 = invoked.at(-1)[1];
  mic.stop();
  const second = handler();
  mic.start(second);
  send({ id: id1, error: 'killed' });
  assert.deepEqual(second.errors, []);
});

test('main.cjs puts the listening\'s id on every mic event', () => {
  const src = readFileSync(path.join(APP, 'main.cjs'), 'utf8');
  assert.match(src, /ipcMain\.handle\('mic-start', async \(e, id\)/);
  assert.match(src, /to\.send\('mic-event', \{ \.\.\.m, id \}\)/);
});
