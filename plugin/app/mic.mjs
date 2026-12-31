// H70 (E15-1): the chat's mic button. Speak, and the words land in the chat box to read and send.
// This file is only the button's logic: no DOM, no Electron, so a test drives it with a fake recognizer.
// The hearing is done on the Mac, on-device, by the native helper (native/mic.swift) that main.cjs runs;
// the page reaches it as window.botracer.mic (preload.cjs). Nothing here touches the network.
//
//   createMic({ recognizer, getDraft, setDraft, onState, send?, silenceMs? }) -> { press(), state, message }
//   view(state) -> { label, pressed }
//   chooseLocale(dictation, available) -> a locale the recognizer can do on the Mac

const SILENCE_MS = 2000;     // about 2 s with no new words stops listening
const FIRST_WORD_MS = 8000;  // before the first word, give the owner a little longer to start

const OFF = {
  microphone: 'The microphone is off for this app. To switch it on, open System Settings → Privacy & Security → Microphone and turn on Botracer Installer (Electron, if you started it from a terminal). Then press the mic again.',
  speech: 'Speech recognition is off for this app. To switch it on, open System Settings → Privacy & Security → Speech Recognition and turn on Botracer Installer (Electron, if you started it from a terminal). Then press the mic again.',
};
const UNAVAILABLE = 'Speaking into the chat works in the Botracer Mac app, not in a browser.';
const STOPPED = 'Listening stopped on its own. What was heard is in the box.';
const NO_HELPER = 'Speaking into the chat could not start on this Mac. It needs Apple\'s command line tools once (xcode-select --install in Terminal).';

const granted = (p) => p?.microphone === 'granted' && p?.speech === 'granted';
const refused = (p) => p?.microphone === 'denied' ? OFF.microphone : p?.speech === 'denied' ? OFF.speech : '';

// The spoken words go after what is already typed, with one space between.
const joinDraft = (base, text) => {
  const b = String(base || '').replace(/\s+$/, ''), t = String(text || '').trim();
  return b && t ? `${b} ${t}` : b || t;
};

export function createMic({ recognizer, getDraft = () => '', setDraft = () => {}, onState = () => {}, silenceMs = SILENCE_MS } = {}) {
  // `send` may be given but is never called: the owner reads the words and presses Send.
  const mic = { state: 'idle', message: '', press };
  let session = null;   // the listening now running: { live, timer }

  const set = (state, message = '') => { mic.state = state; mic.message = message; onState(state); };

  function arm(s, ms) {
    clearTimeout(s.timer);
    s.timer = setTimeout(() => { if (session === s) stop(); }, ms);
  }

  function end(s, message = '') {
    clearTimeout(s.timer);
    s.live = false;
    if (session === s) { session = null; set('idle', message); }
  }

  function stop() {
    const s = session; if (!s) return;
    clearTimeout(s.timer);
    session = null;              // the button is idle at once; late final words still land (s.live)
    set('idle');
    try { recognizer.stop(); } catch { s.live = false; }
  }

  async function press() {
    if (mic.state === 'listening') return stop();
    if (mic.state === 'asking') return;
    if (!recognizer) return set('unavailable', UNAVAILABLE);
    let perm;
    try { perm = await recognizer.status(); } catch { return set('unavailable', UNAVAILABLE); }
    if (perm?.unavailable) return set('unavailable', NO_HELPER);
    if (refused(perm)) return set('denied', refused(perm));   // macOS asks only once; after a no, only Settings helps
    if (!granted(perm)) {
      set('asking');
      try { perm = await recognizer.ask(); } catch { perm = null; }
      if (!granted(perm)) return set('denied', refused(perm) || (perm?.microphone !== 'granted' ? OFF.microphone : OFF.speech));
    }
    listen();
  }

  function listen() {
    const base = getDraft();
    const s = { live: true, timer: null, heard: false };
    session = s;
    set('listening');
    arm(s, Math.max(silenceMs, FIRST_WORD_MS));
    try {
      recognizer.start({
        onText(text) {
          if (!s.live) return;
          setDraft(joinDraft(base, text));
          s.heard = true;
          if (session === s) arm(s, silenceMs);
        },
        onEnd() { end(s); },
        onError() { end(s, s.heard ? STOPPED : ''); },
      });
    } catch { end(s, UNAVAILABLE); }
  }

  return mic;
}

export function view(state) {
  switch (state) {
    case 'listening': return { label: 'Listening… press to stop', pressed: true };
    case 'asking': return { label: 'Asking the Mac for the microphone…', pressed: false };
    case 'denied': return { label: 'Speaking is switched off', pressed: false };
    case 'unavailable': return { label: 'Speaking works in the Mac app', pressed: false };
    default: return { label: 'Speak instead of typing', pressed: false };
  }
}

// macOS writes fi_FI where the recognizer says fi-FI: the same language.
const norm = (l) => String(l || '').replace(/_/g, '-').toLowerCase();
const lang = (l) => norm(l).split('-')[0];

export function chooseLocale(dictation = [], available = []) {
  const avail = (available || []).filter(Boolean);
  for (const d of dictation || []) {
    const exact = avail.find((a) => norm(a) === norm(d));
    if (exact) return exact;
    const same = avail.find((a) => lang(a) === lang(d));
    if (same) return same;
  }
  return avail.find((a) => norm(a) === 'en-us') || avail.find((a) => lang(a) === 'en') || avail[0] || 'en-US';
}
