// H70 (E15-1): a mic button in the chat. Speak, and the words land in the box (not sent).
// Speech becomes text on the Mac (Apple's speech recognition through a small native helper), so no
// audio leaves the Mac. The browser's own speech feature is not used: it doesn't work in Electron.
//   node --test plugin/app/test/mic.test.mjs
//
// The contract these tests set for the build:
//   plugin/app/mic.mjs   the button's logic, with no DOM and no Electron, so a fake recognizer drives it:
//     createMic({ recognizer, getDraft, setDraft, onState, send?, silenceMs? }) -> { press(), state, message }
//       state: 'idle' | 'asking' | 'listening' | 'denied' | 'unavailable'
//       press() returns a promise; it starts listening, or stops when already listening.
//       A pause of about 2 s (silenceMs, default ~2000) with no new words stops it too.
//     view(state) -> { label, pressed }   what the button shows (pressed and "Listening" while listening)
//     chooseLocale(dictation, available) -> the first of the Mac's dictation languages the recognizer
//       can do on the Mac, so English and Finnish both work as the owner has set them.
//   The recognizer the page gets from Electron (window.botracer.mic, through preload.cjs and main.cjs):
//     status() / ask() -> Promise<{ microphone, speech }>, each 'granted' | 'denied' | 'unknown'
//     start({ onText(text, final), onEnd(), onError(err) })   onText carries the whole transcript so far
//     stop()
//   A native helper under plugin/app/native/ (Swift) does the hearing, on-device only.
// The real run (in the app on Kimmo's Mac, English and Finnish, offline) is the test plan's second half.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(HERE, '..');
const read = (f) => readFileSync(path.join(APP, f), 'utf8');
const M = existsSync(path.join(APP, 'mic.mjs')) ? await import('../mic.mjs') : null;
const need = () => assert.ok(M, 'plugin/app/mic.mjs does not exist yet (the mic button\'s logic)');

// A stand-in for the Mac's recognizer: records calls; the test speaks through it.
function fakeRecognizer({ microphone = 'granted', speech = 'granted', afterAsk } = {}) {
  const r = {
    perm: { microphone, speech },
    calls: { status: 0, ask: 0, start: 0, stop: 0 },
    h: null,
    async status() { r.calls.status++; return { ...r.perm }; },
    async ask() { r.calls.ask++; r.perm = { ...(afterAsk || { microphone: 'granted', speech: 'granted' }) }; return { ...r.perm }; },
    start(h) { r.calls.start++; r.h = h; },
    stop() { r.calls.stop++; const h = r.h; r.h = null; h?.onEnd?.(); },
    say(text, final = false) { r.h?.onText?.(text, final); },
  };
  return r;
}
function rig(rec, draft = '') {
  const box = { value: draft };
  const states = [];
  const sent = [];
  const mic = M.createMic({
    recognizer: rec,
    getDraft: () => box.value,
    setDraft: (v) => { box.value = v; },
    onState: (s) => states.push(s),
    send: (q) => sent.push(q),
  });
  return { mic, box, states, sent };
}
const tick = () => new Promise((r) => setImmediate(r));

test('1: pressing starts listening and shows it; pressing again stops and leaves the words in the box, not sent', async () => {
  need();
  const rec = fakeRecognizer();
  const { mic, box, states, sent } = rig(rec);
  assert.equal(mic.state, 'idle');
  await mic.press();
  assert.equal(mic.state, 'listening', 'after the first press the mic is listening');
  assert.ok(states.includes('listening'), 'the page was told it is listening');
  assert.equal(rec.calls.start, 1);
  rec.say('what is next');
  rec.say('what is next in the backlog', true);
  await mic.press();
  await tick();
  assert.equal(rec.calls.stop, 1, 'the second press stops the recognizer');
  assert.equal(mic.state, 'idle');
  assert.equal(box.value.trim(), 'what is next in the backlog', 'the spoken words are in the box');
  assert.deepEqual(sent, [], 'nothing is sent: the owner reads it and presses Send');
});

test('1: words go after what is already typed in the box', async () => {
  need();
  const rec = fakeRecognizer();
  const { mic, box } = rig(rec, 'Plan this:');
  await mic.press();
  rec.say('a booking page', true);
  await mic.press();
  await tick();
  assert.match(box.value, /^Plan this:\s+a booking page\s*$/, `box reads "${box.value}"`);
});

test('1: a pause of about 2 s stops listening on its own; new words restart the wait', async (t) => {
  need();
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const rec = fakeRecognizer();
  const { mic, box, sent } = rig(rec);
  await mic.press();
  rec.say('hello');
  t.mock.timers.tick(1500);
  assert.equal(mic.state, 'listening', 'still listening 1.5 s after the last word');
  rec.say('hello there');
  t.mock.timers.tick(1500);
  assert.equal(mic.state, 'listening', 'a new word restarts the 2 s wait');
  t.mock.timers.tick(1200);
  await tick();
  assert.equal(rec.calls.stop, 1, 'about 2 s of quiet stops the recognizer');
  assert.equal(mic.state, 'idle');
  assert.equal(box.value.trim(), 'hello there');
  assert.deepEqual(sent, [], 'a pause stops listening; it does not send');
});

test('1: view() shows the listening state on the button', () => {
  need();
  const on = M.view('listening');
  const off = M.view('idle');
  assert.equal(on.pressed, true);
  assert.equal(off.pressed, false);
  assert.match(on.label, /listening/i, `listening label is "${on.label}"`);
  assert.notEqual(on.label, off.label);
});

test('2: the first press asks for microphone and speech permission once', async () => {
  need();
  const rec = fakeRecognizer({ microphone: 'unknown', speech: 'unknown' });
  const { mic } = rig(rec);
  await mic.press();
  assert.equal(rec.calls.ask, 1, 'the Mac is asked once');
  assert.equal(mic.state, 'listening');
  await mic.press(); await tick();
  await mic.press();
  assert.equal(rec.calls.ask, 1, 'not asked again once granted');
  assert.equal(mic.state, 'listening');
});

test('2: a refused microphone: the button says so in plain words and how to switch it on', async () => {
  need();
  const rec = fakeRecognizer({ microphone: 'unknown', speech: 'unknown', afterAsk: { microphone: 'denied', speech: 'granted' } });
  const { mic, states } = rig(rec);
  await mic.press();
  assert.equal(mic.state, 'denied');
  assert.ok(states.includes('denied'));
  assert.equal(rec.calls.start, 0, 'nothing listens without permission');
  assert.match(mic.message, /microphone/i, `message: "${mic.message}"`);
  assert.match(mic.message, /System Settings/, 'says where to switch it on');
  assert.match(mic.message, /Privacy/, 'names Privacy & Security');
  assert.doesNotMatch(mic.message, /TCC|NSMicrophone|AVAudio|SFSpeech|error|undefined/i, 'plain words, no internals');
});

test('2: a refused speech recognition says so too, and the Mac is not asked again', async () => {
  need();
  const rec = fakeRecognizer({ microphone: 'granted', speech: 'denied' });
  const { mic } = rig(rec);
  await mic.press();
  assert.equal(mic.state, 'denied');
  assert.match(mic.message, /speech recognition/i, `message: "${mic.message}"`);
  assert.match(mic.message, /System Settings/);
  assert.equal(rec.calls.ask, 0, 'macOS will not ask again once refused, so the app does not try');
  assert.equal(rec.calls.start, 0);
});

test('no recognizer (the page in a plain browser, not the app): the button says it is unavailable', async () => {
  need();
  const { mic } = rig(null);
  await mic.press();
  assert.equal(mic.state, 'unavailable');
  assert.ok(mic.message && mic.message.length < 200, 'a short plain message');
});

test('a recognizer error stops listening, keeps what was heard, and sends nothing', async () => {
  need();
  const rec = fakeRecognizer();
  const { mic, box, sent } = rig(rec);
  await mic.press();
  rec.say('half a sentence');
  rec.h.onError(new Error('audio engine stopped'));
  await tick();
  assert.notEqual(mic.state, 'listening');
  assert.equal(box.value.trim(), 'half a sentence');
  assert.deepEqual(sent, []);
});

test('3: the language follows the Mac\'s dictation languages (English and Finnish)', () => {
  need();
  const avail = ['en-US', 'en-GB', 'fi-FI', 'sv-SE'];
  assert.equal(M.chooseLocale(['fi-FI', 'en-US'], avail), 'fi-FI');
  assert.equal(M.chooseLocale(['en-GB', 'fi-FI'], avail), 'en-GB');
  assert.equal(M.chooseLocale(['fi_FI'], avail), 'fi-FI', 'macOS writes fi_FI; same language');
  assert.equal(M.chooseLocale(['xx-YY', 'fi-FI'], avail), 'fi-FI', 'skips one the Mac cannot do');
  assert.ok(avail.includes(M.chooseLocale([], avail)), 'no dictation language set: still a working one');
});

test('4: nothing goes over the network for speech', () => {
  need();
  const src = read('mic.mjs');
  assert.doesNotMatch(src, /\bfetch\(|XMLHttpRequest|WebSocket|https?:\/\//, 'mic.mjs reaches the network');
  const dir = path.join(APP, 'native');
  const swift = existsSync(dir) ? readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith('.swift')) : [];
  assert.ok(swift.length, 'no native helper (plugin/app/native/*.swift) yet');
  const helper = swift.map((f) => readFileSync(path.join(dir, String(f)), 'utf8')).join('\n');
  assert.match(helper, /SFSpeechRecognizer/, 'the helper uses Apple\'s speech recognition');
  assert.match(helper, /requiresOnDeviceRecognition\s*=\s*true/, 'recognition must be on-device only');
  assert.doesNotMatch(helper, /URLSession|URLRequest|https?:\/\//, 'the helper reaches the network');
});

test('the browser\'s speech feature is not used (it does not work in Electron)', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /webkitSpeechRecognition|\bSpeechRecognition\s*\(/);
  if (M) assert.doesNotMatch(read('mic.mjs'), /webkitSpeechRecognition|\bSpeechRecognition\s*\(/);
});

test('the page has a mic button next to Send, and the app wires it to the Mac', () => {
  const html = read('index.html');
  const box = html.match(/<div class="chat-box">[\s\S]*?data-act="send"/);
  assert.ok(box, 'chat box with a Send button not found');
  assert.match(box[0], /<button[^>]*data-act="mic"[^>]*>/, 'no mic button (data-act="mic") in the chat box before Send');
  assert.match(box[0].match(/<button[^>]*data-act="mic"[^>]*>/)?.[0] || '', /aria-label="[^"]+"/, 'the mic button needs a label');
  assert.match(html, /mic\.mjs/, 'the page does not load mic.mjs (the logic tested here)');
  assert.match(read('server.mjs'), /mic\.mjs/, 'the server does not serve mic.mjs');
  assert.match(read('preload.cjs'), /\bmic\b/, 'preload.cjs gives the page no mic');
  assert.match(read('main.cjs'), /ipcMain\.(handle|on)\(\s*['"]mic/, 'main.cjs has no mic handler');
});
