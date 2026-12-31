#!/usr/bin/env node
// The installer app's server (IN-9a). Serves index.html and a small JSON API over lib.mjs.
//   node plugin/app/server.mjs [--port 4318]      → open the printed URL in a browser
// The Mac window (main.cjs, IN-9b) starts the same server in process with start().
// Listens on 127.0.0.1 only; same-origin requests only. No dependencies.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as L from './lib.mjs';
import { overview } from './overview.mjs';
import { answerQuestion } from './needs.mjs';
import { watcher } from './selfcode.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CODE = watcher(HERE);   // H48: the app's own code as it was when this server started

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
};

// One route per thing the page does. Every body is JSON.
const ROUTES = {
  'GET /api/boot': () => ({ today: L.today(), home: L.tilde(homedir()), modules: L.manifests(), recent: L.recent(), parentGuess: L.parentGuess(), laterOk: L.LATER_OK, installFake: !!process.env.BOTRACER_INSTALL_FAKE }),
  // H48: has the app's own code changed since it started? (page only: reload the page; else restart)
  'GET /api/app/code': () => CODE.state(),
  'POST /api/folder/check': (b) => L.checkFolder(b.path),
  'POST /api/folder/create': (b) => L.createProject(b.parent, b.name, { gitInit: b.gitInit !== false, makeParent: b.makeParent === true }),
  'POST /api/folder/git-init': (b) => L.gitInit(b.path),
  'POST /api/recent/add': (b) => L.remember(b.path, { mode: b.mode, stage: b.stage || 'picking' }),
  'POST /api/setup/load': (b) => ({ setup: L.loadSetup(b.path) }),
  'POST /api/setup/save': (b) => L.saveSetup(b.path, b.setup || {}),
  'POST /api/pretick': (b) => L.pretick(b.setup, b.folder),
  'POST /api/choices/preview': (b) => {
    const choices = L.buildChoices(b);
    return { choices, blockers: L.blockers(choices, b.rows || []) };
  },
  'POST /api/choices/write': (b) => L.writeChoices(b.path, L.buildChoices(b), b.rows || []),
  // Look around (Q58): the whole offer, no folder, nothing written.
  'GET /api/look': () => L.lookAround(),
  // Home (IN-9d S9, Q55): an installed repo's harness, from the files its own scripts write.
  'POST /api/home/data': (b) => L.homeData(b.path),
  'POST /api/home/refresh': (b) => L.refreshHome(b.path),
  'POST /api/home/overview': (b) => { const repo = L.expand(b.path); if (!L.homeData(repo).ok) return { ok: false, error: 'No Botracer harness is installed here.' }; const refreshing = L.freshEffort(repo); return { ...overview(repo, { window: ['today', 'week', 'sprint'].includes(b.window) ? b.window : 'week' }), refreshing }; },   // answers from what is on disk; the agent-time record remakes in the background (refreshing: true)
  // Workflows (Q57): the designer's project file in the repo (project.botracer), read and written whole.
  // Private files (private/*.botracer, git-ignored) hold client work beside it; `file` names which one.
  'POST /api/designer/state': (b) => { const p = L.readProject(b.path, b.file || L.PROJECT_FILE); return p.ok ? { ok: true, file: p.file, hash: p.hash, exists: p.exists, broken: p.broken || null } : p; },
  'POST /api/designer/save': (b) => { const r = L.saveProject(b.path, b); if (r.ok && r.file === L.PROJECT_FILE) commitSoon(b.path, b.commit === true); return r; },
  // The chat (IN-9c). Loaded on first use, so the walk still runs where `npm install` hasn't been.
  // S8-4: the owner's pressed answer, written by the app after a confirm (no confirm: only the line is returned).
  'POST /api/needs/answer': (b) => { const repo = L.expand(b.path); return L.homeData(repo).ok ? answerQuestion(repo, { id: b.id, text: b.text, confirm: b.confirm === true }) : { ok: false, error: 'No Botracer harness is installed here.' }; },
  'GET /api/chat/status': async () => (await chat()).status(),
  'POST /api/chat/key': async (b) => (await chat()).setKey(b.key),
  'POST /api/chat/use': async (b) => (await chat()).choose(b.use),
  'POST /api/chat/ask': async (b) => (await chat()).ask(b),
  'POST /api/chat/turn': async (b) => (await chat()).turn(b.id),
  'POST /api/chat/decide': async (b) => (await chat()).decide(b.id, b.ask, b.how),
  'POST /api/chat/stop': async (b) => (await chat()).stop(b.id),
  'POST /api/chat/chats': async (b) => (await chat()).chats(b),
  'POST /api/chat/open': async (b) => (await chat()).openChat(b),
  'POST /api/chat/changes': async (b) => (await commitM()).changes(b),
  'POST /api/chat/commit': async (b) => ((await chat()).busyFor(b.path) ? { ok: false, error: 'Claude is working in this project. Stop it or wait for it to finish, then commit.' } : (await commitM()).commit(b)),
  'POST /api/chat/pr': async (b) => ((await chat()).busyFor(b.path) ? { ok: false, error: 'Claude is working in this project. Stop it or wait for it to finish first.' } : (await commitM()).pullRequest(b)),
  'POST /api/chat/mode': async (b) => (await chat()).mode(b),
  'POST /api/chat/new': async (b) => (await chat()).newChat(b),
  'POST /api/chat/permissions': async (b) => { const c = await chat(); const repo = L.expand(b.path); return b.forget ? c.forgetPermission(repo, String(b.forget)) : c.permissions(repo); },
  // Install (S7, IN-9d bridge): the same install a terminal would run, shown on the page.
  'POST /api/install/start': async (b) => (await inst()).start(b),
  'POST /api/install/get': async (b) => (b.id ? (await inst()).get(b.id) : { run: (await inst()).latest(b.path) }),
  'POST /api/install/answer': async (b) => (await inst()).answer(b),
  'POST /api/install/stop': async (b) => (await inst()).stop(b),
  'POST /api/install/hook': async (b) => (await inst()).switchHook(b),
  // Build (Sprint 6, S6-4, Work Q65): one item to a pushed work/<id> branch and a pull request.
  'POST /api/work/ready': async (b) => (await work()).ready(b),
  'POST /api/work/items': async (b) => (await work()).items(b),
  'POST /api/work/board': async (b) => (await work()).board(b),
  'POST /api/work/start': async (b) => (await work()).start(b),
  'POST /api/work/resume': async (b) => (await work()).start({ ...b, resume: true }),
  'POST /api/work/get': async (b) => (await work()).get(b),
  'POST /api/work/edit': async (b) => (await work()).editCard(b),
  'POST /api/work/status': async (b) => (await work()).setStatus(b),
  'POST /api/work/confirm': async (b) => (await work()).confirmCard(b),
  'POST /api/work/move': async (b) => (await work()).moveCard(b),
  'POST /api/work/moveepic': async (b) => (await work()).moveEpic(b),   // H116: an epic above or below another
  'POST /api/work/folds': async (b) => (await work()).saveFolds(b),     // H116: which epics are open, on this Mac
  'POST /api/work/refine': async (b) => (await work()).refine(b),   // H67: the PM fills an incomplete card; one Confirm
  'POST /api/work/refineget': async (b) => (await work()).refineGet(b),
  'POST /api/work/refineanswer': async (b) => (await work()).refineAnswer(b),
  'POST /api/work/refineconfirm': async (b) => (await work()).refineConfirm(b),
  'POST /api/work/refinediscard': async (b) => (await work()).refineDiscard(b),
  'POST /api/work/stop': async (b) => (await work()).stop(b),
  'POST /api/work/discard': async (b) => (await work()).discard(b),
  // H43: a person's Merge press, and Hold (a green build waits for that press instead of merging on its own).
  'POST /api/work/merge': async (b) => (await work()).merge(b),
  'POST /api/work/hold': async (b) => (await work()).hold(b),
  // H35: one press builds the next N ready cards (caps.itemsPerRun), one after another.
  'POST /api/work/batch': async (b) => (await work()).batchStart(b),
  'POST /api/work/batchget': async (b) => (await work()).batchGet(b),
  'POST /api/work/batchstop': async (b) => (await work()).batchStop(b),
  // H51: Close sprint (the sprint close in the chat), then Merge and close (Kimmo's merge into develop).
  'POST /api/work/closestate': async (b) => (await work()).closeState(b),
  'POST /api/work/mergeclose': async (b) => (await work()).mergeAndClose(b),
  // H81: the review on Work, answered there (each press a commit); Done for a sprint merged by hand.
  'POST /api/work/reviewview': async (b) => (await work()).reviewView(b),
  'POST /api/work/reviewanswer': async (b) => (await work()).reviewAnswer(b),
  'POST /api/work/reviewacceptall': async (b) => (await work()).reviewAcceptAll(b),
  'POST /api/work/sprintdone': async (b) => (await work()).sprintDone(b),
};
// project.botracer is committed a while after the last save (or at once when the page is closed), so
// a burst of edits is one commit and a stash or reset can't drop them.
const commitTimers = new Map();
function commitSoon(repoPath, now) {
  const repo = L.expand(repoPath);
  clearTimeout(commitTimers.get(repo));
  const go = () => { commitTimers.delete(repo); const r = L.commitProject(repo); if (!r.ok) console.error(`project.botracer not committed: ${r.error}`); };
  if (now) return go();
  const t = setTimeout(go, 20000); t.unref?.(); commitTimers.set(repo, t);
}
let commitMod = null;
const commitM = async () => (commitMod ||= await import('./commit.mjs'));
let workMod = null;
const work = async () => (workMod ||= await import('./work.mjs'));
let instMod = null;
const inst = async () => {
  if (!instMod) {
    try { instMod = await import('./install.mjs'); } catch (e) {
      const why = /Cannot find (package|module)/.test(e.message) ? 'Install needs the app\'s packages: cd plugin/app && npm install' : e.message;
      const no = () => ({ ok: false, error: why });
      return { start: no, get: () => ({ status: 'gone' }), latest: () => null, answer: no, stop: no };
    }
  }
  return instMod;
};
let chatMod = null;
export const chat = async () => {
  if (!chatMod) {
    try { chatMod = await import('./chat.mjs'); } catch (e) {
      const why = /Cannot find (package|module)/.test(e.message) ? 'The chat needs its packages: cd plugin/app && npm install' : e.message;
      return { status: () => ({ connected: false, missing: why }), setKey: () => ({ ok: false, error: why }), choose: () => ({ ok: false, error: why }), ask: () => ({ ok: false, error: why }), turn: () => ({ status: 'gone' }), decide: () => ({ ok: false, error: why }), stop: () => ({ ok: false, error: why }), chats: () => ({ ok: false, error: why }), permissions: () => ({ ok: true, always: [] }), forgetPermission: () => ({ ok: true, always: [] }) };
    }
  }
  return chatMod;
};

export function start({ port = 4318, quiet = false } = {}) {
  const server = createServer((req, res) => {
    const origin = req.headers.origin;
    const own = `http://127.0.0.1:${server.address().port}`;
    if (origin && origin !== own) return send(res, 403, { error: 'other origin' });
    try {
      if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
        const page = readFileSync(path.join(HERE, 'index.html'), 'utf8');
        CODE.served('index.html');   // H48: the page now shown is the current one
        return send(res, 200, page, 'text/html; charset=utf-8');
      }
      // H70: the chat mic's logic, loaded by the page as a module (the same file the tests drive).
      if (req.method === 'GET' && req.url === '/mic.mjs') return send(res, 200, readFileSync(path.join(HERE, 'mic.mjs'), 'utf8'), 'text/javascript; charset=utf-8');
      if (req.method === 'GET' && req.url === '/drop.mjs') return send(res, 200, readFileSync(path.join(HERE, 'drop.mjs'), 'utf8'), 'text/javascript; charset=utf-8');   // H102: the chat's file drop
      // Home's two generated pages (the dashboard and the weekly report), shown in a frame on Home.
      if (req.method === 'GET' && req.url.startsWith('/home/page?')) {
        const q = new URL(req.url, 'http://x').searchParams;
        const html = L.homePage(q.get('path'), q.get('which'));
        return html ? send(res, 200, html, 'text/html; charset=utf-8') : send(res, 404, 'Not generated yet.', 'text/plain');
      }
      // The designer (Q57), served for one repo with its project file in the page.
      if (req.method === 'GET' && req.url.startsWith('/designer?')) {
        const html = L.designerPage(new URL(req.url, 'http://x').searchParams.get('path'));
        return html ? send(res, 200, html, 'text/html; charset=utf-8') : send(res, 404, 'No such folder.', 'text/plain');
      }
      const route = ROUTES[`${req.method} ${req.url}`];
      if (!route) return send(res, 404, { error: 'not found' });
      if (req.method === 'GET') return Promise.resolve(route({})).then((v) => send(res, 200, v), (e) => send(res, 500, { error: e.message }));
      let body = '';
      const limit = req.url === '/api/designer/save' ? 32e6 : 512e3;   // a project file holds every design
      req.on('data', (d) => { body += d; if (body.length > limit) req.destroy(); });
      req.on('end', () => {
        let b;
        try { b = body ? JSON.parse(body) : {}; } catch { return send(res, 400, { error: 'not JSON' }); }
        Promise.resolve().then(() => route(b)).then((v) => send(res, 200, v), (e) => send(res, 500, { error: e.message }));
      });
    } catch (e) {
      send(res, 500, { error: e.message });
    }
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const url = `http://127.0.0.1:${server.address().port}/`;
      if (!quiet) console.log(`installer app: ${url}`); // the first line names the URL (read by main.cjs and checks)
      resolve({ server, url });
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--port');
  start({ port: i > 0 ? Number(process.argv[i + 1]) : 4318 }).catch((e) => { console.error(e.message); process.exit(1); });
}
