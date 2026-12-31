// Gives the page four native things: the macOS folder picker, a restart of the app when its own code
// changed (H48), the chat's mic (H70: speech to text on this Mac, see native/mic.swift), and the full path
// of a file dragged from Finder onto the chat (H102: webUtils.getPathForFile; the file itself stays where it
// is). Nothing else crosses over.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

// The mic: the recognizer mic.mjs expects. One listening at a time; its handlers get the helper's events.
// Each listening has an id that main.cjs puts on every event, so the last words and the end of a stopped
// listening (its helper can take up to 3 s to finish) never land in the one started after it.
let micH = null, micId = 0;
ipcRenderer.on('mic-event', (_e, m) => {
  const h = micH; if (!h || m?.id !== micId) return;
  if (typeof m.text === 'string') h.onText?.(m.text, !!m.final);
  else if (m.error) { micH = null; h.onError?.(new Error(m.error)); }
  else if (m.end) { micH = null; h.onEnd?.(); }
});
const mic = {
  status: () => ipcRenderer.invoke('mic-status'),
  ask: () => ipcRenderer.invoke('mic-ask'),
  start: (h) => { micH = h; ipcRenderer.invoke('mic-start', ++micId); },
  stop: () => { ipcRenderer.invoke('mic-stop'); },
};

contextBridge.exposeInMainWorld('botracer', {
  pickFolder: (typed) => ipcRenderer.invoke('pick-folder', typed),
  relaunch: () => ipcRenderer.invoke('relaunch'),
  mic,
  pathFor: (file) => { try { return webUtils.getPathForFile(file) || ''; } catch { return ''; } },
});
