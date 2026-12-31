// Earlier chats (Sprint 9, S9-2 and S9-3, E11-6 and E11-8): the app keeps each project's chats in its own
// folder (chats.json beside permissions.json), never in the repo. A chat is a list of finished turns and the
// Claude session id that continues it. Quitting the app loses nothing: the last chat comes back, and any
// earlier one can be opened and continued (the Agent SDK's `resume`). A new chat starts clean; a compacted
// chat keeps its id, and its earlier turns are marked old.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import * as L from './lib.mjs';

export const KEEP_CHATS = 30;     // per project; the oldest go first
export const KEEP_TURNS = 100;    // per chat
export const KEEP_CARD_HISTORY = 100;   // archived card chats per project (H41); the oldest go first
const file = () => path.join(L.appHome(), 'chats.json');
// A file that won't parse is kept as chats.json.bad (never silently overwritten) and the app starts with none.
const read = () => {
  let txt; try { txt = readFileSync(file(), 'utf8'); } catch { return {}; }
  try { const all = JSON.parse(txt); return all && typeof all === 'object' && !Array.isArray(all) ? all : {}; }
  catch { try { renameSync(file(), file() + '.bad'); } catch { /* keep going */ } return {}; }
};
// Written whole to a temporary file and moved into place, so a crash can't leave half a file; owner-only (0600).
const write = (all) => { mkdirSync(path.dirname(file()), { recursive: true }); const tmp = file() + '.tmp'; writeFileSync(tmp, JSON.stringify(all), { mode: 0o600 }); renameSync(tmp, file()); };
const key = (repo) => path.resolve(repo);
const sane = (c) => c && typeof c === 'object' && typeof c.id === 'string' && Array.isArray(c.turns);
const blank = (view) => ({ id: randomUUID(), view: vw(view), sessionId: null, title: '', at: Date.now(), turns: [], compactedAt: 0 });
// H29: one chat per view. A chat carries its view; `current` is one per view. Older chats with no view go to Overview.
export const VIEWS = ['overview', 'build', 'workflows', 'dashboard'];
const vw = (v) => (VIEWS.includes(v) ? v : 'overview');
const viewOf = (c) => vw(c && c.view);
// An older record kept `current` as one chat id: it becomes Overview's.
const norm = (rec) => {
  const cur = rec.current && typeof rec.current === 'object' && !Array.isArray(rec.current) ? rec.current : {};
  if (typeof rec.current === 'string') cur.overview = rec.current;
  rec.current = cur; return rec;
};
const curOf = (rec, view) => { const c = find(rec, rec.current[vw(view)]); return c && !c.card && viewOf(c) === vw(view) ? c : null; };
const openIds = (rec) => new Set(Object.values(rec.current));

// Edits one project's record and saves it.
function edit(repo, fn) {
  const all = read(), k = key(repo);
  const rec = norm(all[k] && Array.isArray(all[k].chats) ? all[k] : { current: {}, chats: [] });
  rec.chats = rec.chats.filter(sane);
  const out = fn(rec);
  all[k] = rec; write(all);
  return out;
}
const find = (rec, id) => (Array.isArray(rec.chats) ? rec.chats.find((c) => c && c.id === id && Array.isArray(c.turns)) : null) || null;
// Over the limit (chats with something said in them), the least recently used one that isn't open goes first.
// Card chats (H41) are counted apart: a live one is never trimmed, the oldest archived ones go past KEEP_CARD_HISTORY.
const trim = (rec) => {
  const old = rec.chats.filter((c) => c.card && c.archived).sort((a, b) => (a.archivedAt || 0) - (b.archivedAt || 0));
  for (const c of old.slice(0, Math.max(0, old.length - KEEP_CARD_HISTORY))) rec.chats.splice(rec.chats.indexOf(c), 1);
  for (;;) {
    const real = rec.chats.filter((c) => !c.card && c.turns.length); if (real.length <= KEEP_CHATS) break;
    const rest = real.filter((c) => !openIds(rec).has(c.id)).sort((a, b) => (a.at || 0) - (b.at || 0)); if (!rest.length) break;
    rec.chats.splice(rec.chats.indexOf(rest[0]), 1);
  }
};

const recOf = (repo) => { const rec = read()[key(repo)]; return rec && typeof rec === 'object' && Array.isArray(rec.chats) ? norm({ ...rec, chats: rec.chats.filter(sane) }) : null; };

// The chat now open for this project's view; made when there is none yet.
export const ensure = (repo, view) => edit(repo, (rec) => {
  let c = curOf(rec, view);
  if (!c) { c = blank(view); rec.chats.push(c); rec.current[vw(view)] = c.id; trim(rec); }
  return c;
});
export const currentChat = (repo, view) => { const rec = recOf(repo); return rec ? curOf(rec, view) : null; };

// A new chat: clean thread, new Claude session. The old one stays in the list.
export const fresh = (repo, view) => edit(repo, (rec) => {
  const cur = curOf(rec, view);
  if (cur && !cur.turns.length) { cur.sessionId = null; return cur; }   // nothing said yet: the open chat is already a clean start
  const c = blank(view); rec.chats.push(c); rec.current[vw(view)] = c.id; trim(rec); return c;
});

// Opens an earlier chat; its turns come back and the next question continues it. It becomes current for its own view only.
export const open = (repo, id) => edit(repo, (rec) => { const c = find(rec, id); if (!c || c.card) return null; rec.current[viewOf(c)] = c.id; return c; });

export const setSession = (repo, chatId, sessionId, dir) => edit(repo, (rec) => { const c = find(rec, chatId); if (c && !c.archived) { c.sessionId = sessionId; c.sessionDir = dir; } });

// H41: each Work card has a chat of its own, kept in the same record with `card: <id>` and never shown as a view's
// chat. One live chat per card; Throw away archives it (read-only history) and a new build starts a fresh one.
const liveCard = (rec, id) => rec.chats.find((c) => c.card === id && !c.archived) || null;
export const ensureCard = (repo, id) => edit(repo, (rec) => {
  let c = liveCard(rec, id);
  if (!c) { c = { ...blank(), view: null, card: String(id) }; rec.chats.push(c); }
  return c;
});
export const cardChat = (repo, id) => { const rec = recOf(repo); return rec ? liveCard(rec, id) : null; };
// The live chat becomes history; one with nothing said in it is simply dropped.
export const archiveCard = (repo, id) => edit(repo, (rec) => {
  const c = liveCard(rec, id); if (!c) return false;
  if (!c.turns.length) { rec.chats.splice(rec.chats.indexOf(c), 1); return true; }
  c.archived = true; c.archivedAt = Date.now(); trim(rec); return true;
});
export const cardHistory = (repo, id) => { const rec = recOf(repo); return rec ? rec.chats.filter((c) => c.card === id && c.archived).sort((a, b) => (b.archivedAt || 0) - (a.archivedAt || 0)) : []; };
// H103: every card chat of this project, live and archived, the latest activity first. Only reads.
export const cardChats = (repo) => (recOf(repo)?.chats || []).filter((c) => c.card).sort((a, b) => (b.at || 0) - (a.at || 0));

// What is kept of a finished turn: enough to read the chat again, never the full patch.
const keepTurn = (t) => ({
  question: String(t.question || '').slice(0, 2000), kind: t.kind || 'ask', text: String(t.text || '').slice(0, 20000),
  steps: (t.steps || []).slice(0, 50), todos: (t.todos || []).slice(0, 30), cost: t.cost || 0, ms: t.ms || 0,
  acting: !!t.acting, unchanged: t.unchanged ?? null, error: typeof t.error === 'string' ? t.error : null,
  files: (t.diff?.files || []).slice(0, 50), drops: (t.dropped ? t.files || [] : []).slice(0, 20), at: Date.now(),
});
export const addTurn = (repo, chatId, t) => edit(repo, (rec) => {
  const c = find(rec, chatId); if (!c || c.archived) return false;   // an archived card chat is read-only
  c.turns.push(keepTurn(t));
  if (c.turns.length > KEEP_TURNS) { const cut = c.turns.length - KEEP_TURNS; c.turns.splice(0, cut); c.compactedAt = Math.max(0, c.compactedAt - cut); }
  if (!c.title) c.title = String(t.question || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  c.at = Date.now(); trim(rec);
  return true;
});

// A compact ran: the turns before this point are old (still shown, dimmed), the chat keeps its id.
// Call it after the compact turn itself is saved: that turn stays normal, the ones before it go old.
export const markCompacted = (repo, chatId) => edit(repo, (rec) => { const c = find(rec, chatId); if (c) c.compactedAt = Math.max(0, c.turns.length - 1); return !!c; });

export function list(repo, view) {
  const rec = recOf(repo) || { current: {}, chats: [] };
  const current = curOf(rec, view)?.id || null;
  const chats = rec.chats.filter((c) => !c.card && c.turns.length && viewOf(c) === vw(view)).sort((a, b) => b.at - a.at)
    .map((c) => ({ id: c.id, title: c.title || 'New chat', at: c.at, turns: c.turns.length, current: c.id === current }));
  return { ok: true, view: vw(view), current, chats };
}
// A chat's turns in the shape the page shows (status done), the ones before a compact marked old.
export function turnsOf(repo, id, view) {
  const rec = recOf(repo); const c = rec ? (id ? find(rec, id) : curOf(rec, view)) : null; if (!c) return [];
  const STATE = new Set(['done', 'now', 'todo']);
  return c.turns.map((t, i) => ({ ...t, todos: (t.todos || []).map((x) => ({ text: String(x.text || ''), state: STATE.has(x.state) ? x.state : 'todo' })), status: 'done', old: i < (c.compactedAt || 0), diff: t.files?.length ? { files: t.files, patch: '' } : null, suggestions: [], choices: null, restored: true }));
}
