// The installer's Mac window (IN-9b): starts server.mjs in this process and opens its page.
//   cd plugin/app && npm install && npm start
// The page is the same one a browser gets from `node server.mjs`; the window adds the native folder
// picker (preload.cjs). It loads nothing but its own local page.
const { app, BrowserWindow, dialog, ipcMain, safeStorage, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let win = null;
let base = null;
let opening = null;

// One window per Mac login: a second launch (Finder, Dock, `npm start`) focuses the first one instead
// of starting another server. Two apps would also share one folder of builds and worktrees.
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.on('second-instance', () => {
  const w = BrowserWindow.getAllWindows()[0];
  if (w) { if (w.isMinimized()) w.restore(); w.focus(); } else open();
});

// `activate` and `second-instance` can arrive while the first open() is still starting the server:
// they share that one call instead of each making a window.
function open() {
  if (!opening) opening = create().finally(() => { opening = null; });
  return opening;
}

async function create() {
  if (!base) {
    const { start, chat } = await import(pathToFileURL(path.join(__dirname, 'server.mjs')).href);
    const { appHome } = await import(pathToFileURL(path.join(__dirname, 'lib.mjs')).href);
    // The chat's API key, if the owner gives one: encrypted by macOS Keychain (safeStorage), kept in
    // the app's own folder, never in a repo. Without one the chat uses the Claude Code login.
    const C = await chat();
    if (C.useKeyStore && safeStorage.isEncryptionAvailable()) {
      const file = path.join(appHome(), 'claude-key.bin');
      C.useKeyStore({
        get: () => { try { return safeStorage.decryptString(fs.readFileSync(file)); } catch { return null; } },
        set: (k) => { if (k) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, safeStorage.encryptString(k), { mode: 0o600 }); } else fs.rmSync(file, { force: true }); },
      });
    }
    base = (await start({ port: 0, quiet: true })).url;
  }
  if (BrowserWindow.getAllWindows().length) return;
  win = new BrowserWindow({
    width: 1280, height: 840, minWidth: 1000, minHeight: 640,
    title: 'Botracer Installer', backgroundColor: '#FFFFFF',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  // Stay on our own page; links to anything else open in the browser.
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(base)) { e.preventDefault(); shell.openExternal(url); } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  await win.loadURL(base);
}

// Opens at the folder typed in the field, or the nearest folder above it that exists.
const startAt = (typed) => {
  let p = String(typed || '').trim().replace(/^~(?=\/|$)/, require('node:os').homedir());
  if (!require('node:path').isAbsolute(p)) return undefined;
  while (p && p !== '/' && !require('node:fs').existsSync(p)) p = require('node:path').dirname(p);
  return p || undefined;
};
ipcMain.handle('pick-folder', async (_e, typed) => {
  const r = await dialog.showOpenDialog(win, { defaultPath: startAt(typed), properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});

// H48: the page's Reload, when the app's own server code changed. A fresh process loads the new code;
// the single-instance lock is released by exit, so the relaunched app opens its window as usual.
ipcMain.handle('relaunch', () => { app.relaunch(); app.exit(0); });

// H70: the chat's mic. Speech becomes text on this Mac through native/mic.swift (Apple's speech
// recognition, on-device only). Built once with swiftc into the app's own folder, again when the source
// changes. The page asks through preload.cjs; the words come back as 'mic-event' messages.
const { execFile, spawn } = require('node:child_process');
const MIC_SRC = path.join(__dirname, 'native', 'mic.swift');
let micBuilt = null;
function micHelper() {
  return micBuilt ||= (async () => {
    const out = path.join(app.getPath('userData'), 'mic', 'botracer-mic');
    const fresh = (() => { try { return fs.statSync(out).mtimeMs >= fs.statSync(MIC_SRC).mtimeMs; } catch { return false; } })();
    if (!fresh) {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      await new Promise((ok, no) => execFile('xcrun', ['swiftc', '-O', MIC_SRC, '-o', out,
        '-Xlinker', '-sectcreate', '-Xlinker', '__TEXT', '-Xlinker', '__info_plist', '-Xlinker', path.join(__dirname, 'native', 'Info.plist')],
        { timeout: 300000 }, (e, _o, err) => e ? no(new Error(String(err || e.message).slice(-400))) : ok()));
    }
    return out;
  })().catch((e) => { micBuilt = null; throw e; });
}
const micRun = async (cmd) => {
  const bin = await micHelper();
  return new Promise((ok, no) => execFile(bin, [cmd], { timeout: 180000 }, (e, o) => {
    if (e) return no(e);
    try { ok(JSON.parse(String(o).trim().split('\n').pop())); } catch (x) { no(x); }
  }));
};
const NO_MIC = { microphone: 'unknown', speech: 'unknown', unavailable: true };
ipcMain.handle('mic-status', async () => { try { return await micRun('status'); } catch { return NO_MIC; } });
ipcMain.handle('mic-ask', async () => { try { return await micRun('ask'); } catch { return NO_MIC; } });

let micProc = null, micLatest = null;
// id: the listening this is (preload.cjs); every event carries it, so a stopped listening's last words
// and end, still coming while its helper finishes, are told apart from the next listening's.
ipcMain.handle('mic-start', async (e, id) => {
  const to = e.sender;
  const emit = (m) => { if (!to.isDestroyed()) to.send('mic-event', { ...m, id }); };
  micLatest = id;
  if (micProc) { micProc.kill(); micProc = null; }
  try {
    const { chooseLocale } = await import(pathToFileURL(path.join(__dirname, 'mic.mjs')).href);
    const { dictation, available } = await micRun('locales');
    const bin = await micHelper();
    if (micLatest !== id) return; // stopped, or a newer listening started, meanwhile: don't open the mic
    const p = spawn(bin, ['listen', chooseLocale(dictation, available)], { stdio: ['pipe', 'pipe', 'ignore'] });
    micProc = p;
    let buf = '', ended = false;
    const done = (m) => { if (ended) return; ended = true; if (micProc === p) micProc = null; emit(m); };
    p.stdout.on('data', (d) => {
      buf += d; let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        let m; try { m = JSON.parse(line); } catch { continue; }
        if (typeof m.text === 'string') emit({ text: m.text, final: !!m.final });
        else if (m.error) done({ error: m.error });
        else if (m.end) done({ end: true });
      }
    });
    p.on('error', (x) => done({ error: x.message }));
    p.on('exit', () => done({ end: true }));
  } catch (x) { emit({ error: x.message }); }
});
// A stop pressed while mic-start is still finding the language cancels that start too (micLatest), so
// the mic never opens after the owner turned it off.
ipcMain.handle('mic-stop', () => { micLatest = null; try { micProc?.stdin.end('stop\n'); } catch {} });

app.whenReady().then(open);
app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) open(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
