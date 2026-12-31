// H41 (E11): each Work card has its own chat, working in the card's copy. The store and the scripted chat,
// without Chrome and without Claude (BOTRACER_CHAT_FAKE).   node --test plugin/app/test/card-chat.test.mjs
// Fails until chats.mjs keys chats by project plus card and chat.mjs runs a card's turns in its copy.
//
// The contract this test sets (the names the build is held to):
//   chats.mjs  ensureCard(repo, id)   the card's live chat, made when there is none; it carries `card: id`
//              cardChat(repo, id)     the card's live chat, or null
//              archiveCard(repo, id)  the live chat becomes read-only history (`archived: true`)
//              cardHistory(repo, id)  the card's archived chats
//              list/currentChat for a view never show a card chat; addTurn on an archived chat refuses (false)
//   chat.mjs   ask({ path, card, question })  a turn in the card's chat, working in work.treeOf(repo, card);
//                                             works in the working repo while the card has no copy
//              busyFor(path, card)            a turn is running in that card's chat (the main chat apart)
//              chats({ path, card })          that card's chat and turns
//              MAX_CARD_CHATS                 card chats running at once, apart from work.MAX_RUNNING (builds)
//   work.mjs   discard({ path, id })          Throw away also archives the card's chat
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { registerHooks } from 'node:module';

// The scripted chat never calls the Agent SDK; where plugin/app has no `npm install` a stand-in answers the import.
const STUBS = {
  '@anthropic-ai/claude-agent-sdk': 'data:text/javascript,' + encodeURIComponent('export const query=()=>{throw new Error("no Agent SDK in this test")};export const tool=()=>({});export const createSdkMcpServer=()=>({});'),
  zod: 'data:text/javascript,' + encodeURIComponent('const p=new Proxy(function(){},{get:()=>p,apply:()=>p});export const z=p;'),
};
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (STUBS[spec]) return { url: STUBS[spec], shortCircuit: true }; throw e; } } });

const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'card-chat-')));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
process.env.BOTRACER_CHAT_FAKE = '1';
process.env.BOTRACER_FAKE_TODO_MS = '20';
const CH = await import('../chats.mjs');
const C = await import('../chat.mjs');
const W = await import('../work.mjs');

const git = (cwd, ...a) => { const r = spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`); return r.stdout; };
const repo = path.join(base, 'repo');
mkdirSync(repo, { recursive: true });
git(repo, 'init', '-q', '-b', 'develop');
git(repo, 'config', 'user.email', 'test@example.invalid'); git(repo, 'config', 'user.name', 'test');
writeFileSync(path.join(repo, 'notes.txt'), 'the working repo\n');
git(repo, 'add', 'notes.txt'); git(repo, 'commit', '-qm', 'base');

// A card's copy, as a build leaves it: a worktree on work/<id> at treeOf, and the build's record beside it.
function copyFor(id) {
  const tree = W.treeOf(repo, id);
  if (!existsSync(tree)) { mkdirSync(path.dirname(tree), { recursive: true }); git(repo, 'worktree', 'add', '-q', '-b', `work/${id}`, tree, 'develop'); }
  writeFileSync(path.join(W.workDir(repo), `${id}.json`), JSON.stringify({ id, title: `card ${id}`, repo, base: 'develop', branch: `work/${id}`, tree, status: 'ended', state: 'done', steps: [], log: [], started: Date.now() - 1000, ended: Date.now() }));
  return tree;
}
const finish = async (id) => { for (let i = 0; i < 500; i++) { const t = C.turn(id); if (t.status !== 'running') return t; await new Promise((r) => setTimeout(r, 10)); } throw new Error('turn never finished'); };

// ── the store ─────────────────────────────────────────────────────────────────
test('1 a card has a chat of its own, apart from the main chat and from other cards', () => {
  const main = CH.ensure(repo, 'build');
  CH.addTurn(repo, main.id, { question: 'main question', text: 'main answer' });
  const a = CH.ensureCard(repo, 'H28');
  assert.equal(a.card, 'H28', 'the chat knows its card');
  assert.notEqual(a.id, main.id);
  assert.equal(a.turns.length, 0, 'a card chat starts empty: no history from the main chat');
  CH.addTurn(repo, a.id, { question: 'fix the copy', text: 'done' });
  const b = CH.ensureCard(repo, 'H29');
  assert.notEqual(b.id, a.id, 'another card, another chat');
  assert.equal(b.turns.length, 0, 'and no history from the first card');
  assert.equal(CH.ensureCard(repo, 'H28').id, a.id, 'asking again gives the same chat');
  assert.equal(CH.cardChat(repo, 'H28').turns[0].question, 'fix the copy');
});

test('1 card chats stay out of the view chats', () => {
  const card = CH.cardChat(repo, 'H28');
  for (const v of CH.VIEWS) {
    assert.ok(!CH.list(repo, v).chats.some((c) => c.id === card.id), `a card chat is not listed under ${v}`);
    assert.notEqual(CH.currentChat(repo, v)?.id, card.id, `a card chat is never ${v}'s current chat`);
  }
  assert.equal(CH.currentChat(repo, 'build').turns[0].question, 'main question', 'the main chat keeps its own thread');
});

test('1 a card chat survives quitting the app (read again from chats.json)', async () => {
  const again = await import('../chats.mjs?reload=h41');
  assert.equal(again.cardChat(repo, 'H28')?.turns[0]?.question, 'fix the copy');
  assert.equal(again.cardChat(repo, 'H29')?.turns.length, 0);
});

test('4 an archived card chat is read-only history; the card can start a fresh one', () => {
  const old = CH.ensureCard(repo, 'H30');
  CH.addTurn(repo, old.id, { question: 'before throw away', text: 'kept' });
  CH.archiveCard(repo, 'H30');
  assert.equal(CH.cardChat(repo, 'H30'), null, 'no live chat after archiving');
  const hist = CH.cardHistory(repo, 'H30');
  assert.ok(hist.some((c) => c.id === old.id && c.archived === true), 'the chat is kept as archived history');
  assert.equal(CH.turnsOf(repo, old.id)[0].question, 'before throw away', 'its turns can still be read');
  assert.equal(CH.addTurn(repo, old.id, { question: 'late', text: 'x' }), false, 'nothing is added to an archived chat');
  const next = CH.ensureCard(repo, 'H30');
  assert.notEqual(next.id, old.id, 'a new build of the card starts a fresh chat');
  assert.equal(next.turns.length, 0);
});

// ── the chat ──────────────────────────────────────────────────────────────────
test('the card-chat limit is its own, apart from the 3-build limit', () => {
  assert.equal(typeof C.MAX_CARD_CHATS, 'number');
  assert.ok(Number.isInteger(C.MAX_CARD_CHATS) && C.MAX_CARD_CHATS >= 2, 'at least two card chats may run at once');
  assert.equal(W.MAX_RUNNING, 3, 'the build limit is unchanged');
});

test('a card with no copy still has its chat: it works in the working repo, and starts a new session once built', async () => {
  const a = C.ask({ path: repo, card: 'H77', question: 'hello' });
  assert.ok(a.ok, a.error); await finish(a.id); await new Promise((r) => setImmediate(r));   // the turn is saved just after it ends
  const chat = CH.cardChat(repo, 'H77');
  assert.equal(chat?.turns.at(-1)?.question, 'hello', 'kept in the card\'s own chat');
  assert.equal(chat.sessionDir, repo);
  const copy = copyFor('H77');
  const b = C.ask({ path: repo, card: 'H77', question: 'hello again' });
  assert.ok(b.ok, b.error); await finish(b.id); await new Promise((r) => setImmediate(r));
  const after = CH.cardChat(repo, 'H77');
  assert.equal(after.id, chat.id, 'the same chat, with its turns');
  assert.equal(after.turns.length, 2);
  assert.equal(after.sessionDir, copy, 'a Claude session belongs to one folder, so the copy gets its own');
});

test('one chat at a time in the working repo: the main chat and cards with no copy take turns (review of #109)', async () => {
  const refused = (r, what) => { if (r.ok) C.stop(r.id); assert.equal(r.ok, false, what); assert.match(r.error, /checkout/); };
  const main = C.ask({ path: repo, question: 'slow main' }); assert.ok(main.ok, main.error);
  try { refused(C.ask({ path: repo, card: 'H78', question: 'hello' }), 'a card with no copy waits for the main chat'); }
  finally { C.stop(main.id); await finish(main.id); }
  const card = C.ask({ path: repo, card: 'H78', question: 'slow card' }); assert.ok(card.ok, card.error);
  try {
    refused(C.ask({ path: repo, question: 'hello' }), 'the main chat waits for that card');
    refused(C.ask({ path: repo, card: 'H79', question: 'hello' }), 'and so does another card with no copy');
  } finally { C.stop(card.id); await finish(card.id); }
});

test('3 a card chat edits the card\'s copy, not the working repo', async () => {
  const copy = copyFor('H28');
  const r = C.ask({ path: repo, card: 'H28', question: 'edit notes.txt' });
  assert.ok(r.ok, r.error);
  const t = await finish(r.id);
  assert.equal(t.status, 'done', t.error || '');
  assert.match(readFileSync(path.join(copy, 'notes.txt'), 'utf8'), /edited by the chat/, 'the edit landed in the copy');
  assert.equal(readFileSync(path.join(repo, 'notes.txt'), 'utf8'), 'the working repo\n', 'the working repo is untouched');
  assert.equal(t.chatId, CH.cardChat(repo, 'H28').id, 'the turn belongs to the card\'s chat');
  assert.equal(CH.cardChat(repo, 'H28').turns.at(-1).question, 'edit notes.txt', 'and is kept there');
  assert.ok(!CH.currentChat(repo, 'overview')?.turns.some((x) => x.question === 'edit notes.txt'), 'not in the main chat');
});

test('3 a card chat\'s write outside its copy is refused', async () => {
  const copy = copyFor('H28');
  const r = C.ask({ path: repo, card: 'H28', question: 'edit ../outside.txt' });
  assert.ok(r.ok, r.error);
  await finish(r.id);
  assert.ok(!existsSync(path.join(copy, '..', 'outside.txt')), 'nothing written beside the copy');
  assert.ok(!existsSync(path.join(repo, 'outside.txt')), 'nothing written in the working repo');
});

test('the main chat and a card chat keep their own Claude sessions', async () => {
  const m = C.ask({ path: repo, question: 'hello main' }); assert.ok(m.ok, m.error); await finish(m.id);
  const main = CH.currentChat(repo, 'overview'), card = CH.cardChat(repo, 'H28');
  assert.ok(main?.sessionId, 'the main chat has a session');
  assert.ok(card?.sessionId, 'the card chat has a session of its own');
  assert.notEqual(card.sessionId, main.sessionId, 'never the same session');
});

test('chats({ path, card }) hands the page that card\'s chat only', () => {
  const r = C.chats({ path: repo, card: 'H28' });
  assert.equal(r.current, CH.cardChat(repo, 'H28').id);
  assert.ok(r.turns.some((x) => x.question === 'edit notes.txt'));
  assert.ok(!r.turns.some((x) => x.question === 'hello main'), 'no main-chat turns');
  assert.ok(!C.chats({ path: repo }).turns.some((x) => x.question === 'edit notes.txt'), 'and the main chat shows none of the card\'s');
});

test('2 the main chat and card chats run at the same time, up to the card-chat limit', async () => {
  const ids = Array.from({ length: C.MAX_CARD_CHATS + 1 }, (_, i) => `H5${i}`);
  ids.forEach(copyFor);
  const started = [];
  try {
    const main = C.ask({ path: repo, question: 'slow main' }); assert.ok(main.ok, main.error); started.push(main.id);
    assert.equal(C.busyFor(repo), true, 'the main chat is busy');
    assert.equal(C.busyFor(repo, ids[0]), false, 'a card chat is not busy because the main chat is');
    for (const id of ids.slice(0, -1)) {
      const r = C.ask({ path: repo, card: id, question: 'slow card' });
      assert.ok(r.ok, `card ${id} starts beside the others: ${r.error}`); started.push(r.id);
      assert.equal(C.turn(r.id).kind, 'ask', 'a card turn is its own turn, not an aside to the main one');
      assert.equal(C.turn(r.id).status, 'running');
      assert.equal(C.busyFor(repo, id), true);
    }
    assert.equal(C.turn(main.id).status, 'running', 'the main turn still runs');
    const over = C.ask({ path: repo, card: ids.at(-1), question: 'slow card' });
    if (over.ok) started.push(over.id);
    assert.equal(over.ok, false, `card chat ${C.MAX_CARD_CHATS + 1} waits: the limit is ${C.MAX_CARD_CHATS}`);
    assert.match(over.error, /\d/, 'the refusal says the limit');
    assert.equal(C.busyFor(repo, ids.at(-1)), false);
  } finally {
    for (const id of started) C.stop(id);
    for (const id of started) await finish(id);
  }
  const again = C.ask({ path: repo, card: ids.at(-1), question: 'hello' });
  assert.ok(again.ok, 'once the others end, it starts');
  await finish(again.id);
});

test('4 Throw away archives the card\'s chat with its copy', async () => {
  copyFor('H28');
  const chatId = CH.cardChat(repo, 'H28').id;
  const r = W.discard({ path: repo, id: 'H28' });
  assert.ok(r.ok, r.error);
  assert.ok(!existsSync(W.treeOf(repo, 'H28')), 'the copy is gone');
  assert.equal(CH.cardChat(repo, 'H28'), null, 'no live chat for the card');
  assert.ok(CH.cardHistory(repo, 'H28').some((c) => c.id === chatId && c.archived), 'its chat is archived, not deleted');
  assert.ok(CH.turnsOf(repo, chatId).some((x) => x.question === 'edit notes.txt'), 'and can still be read');
});

test('4 Throw away waits while a turn works in the card\'s chat (review of #88)', async () => {
  copyFor('H61');
  const t = C.ask({ path: repo, card: 'H61', question: 'slow card' }); assert.ok(t.ok, t.error);
  try {
    const r = W.discard({ path: repo, id: 'H61' });
    assert.equal(r.ok, false, 'refused while the chat works');
    assert.match(r.error, /Stop it first/);
    assert.ok(existsSync(W.treeOf(repo, 'H61')), 'the copy stays');
  } finally { C.stop(t.id); await finish(t.id); }
  assert.ok(W.discard({ path: repo, id: 'H61' }).ok, 'once it ends, Throw away goes ahead');
});

test('1 after Throw away, a rebuilt card\'s chat starts a fresh session (review of #88)', async () => {
  copyFor('H62');
  const a = C.ask({ path: repo, card: 'H62', question: 'hello' }); assert.ok(a.ok, a.error); await finish(a.id);
  const old = CH.cardChat(repo, 'H62');
  assert.ok(old?.sessionId);
  assert.ok(W.discard({ path: repo, id: 'H62' }).ok);
  copyFor('H62');
  const b = C.ask({ path: repo, card: 'H62', question: 'hello again' }); assert.ok(b.ok, b.error); await finish(b.id);
  const fresh = CH.cardChat(repo, 'H62');
  assert.notEqual(fresh.id, old.id, 'a new chat');
  assert.ok(fresh.sessionId, 'with a session of its own');
  assert.notEqual(fresh.sessionId, old.sessionId, 'not the thrown-away one');
});
