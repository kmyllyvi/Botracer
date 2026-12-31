// H103 (E11): the main chat can list the project's card chats and read one, on request, and changes nothing by it.
// The tools are taken from what chat.mjs hands the Agent SDK (a stand-in: no Claude, no network) and called as Claude would.
//   node --test plugin/app/test/h103-read-card-chats.test.mjs
// Fails until the main chat's turn carries the two tools.
//
// The contract this test sets (the names the build is held to), in the `botracer` tools of a main-chat turn:
//   list_card_chats({})        one line of text per card chat of this project: the card id, the last activity as an ISO
//                              time (UTC), and the state: working (a turn runs now), idle, or archived (thrown away)
//   read_card_chat({ card })   that card's chat as text: its state, and per turn what was asked, what was answered, the
//                              steps, the files changed and any error; a turn still running is in it too. A card with
//                              only an archived chat gives that one. A long chat is cut from the old end.
//                              A card with no chat, or a bad id, is an error (isError) and makes no chat.
//   Both only read. A card's own chat has neither: cards share no history with each other (H41).
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { registerHooks } from 'node:module';

// query() records its options and answers at once; a question with "slowly" in it runs until Stop.
globalThis.__q = [];
const SDK = `let n=0;
export const query=({prompt,options})=>{globalThis.__q.push(options);const sid='sess-'+(++n);return (async function*(){
  yield {type:'system',subtype:'init',session_id:sid};
  if(/slowly/.test(String(prompt))) while(!options.abortController.signal.aborted) await new Promise((r)=>setTimeout(r,10));
  yield {type:'assistant',session_id:sid,message:{content:[{type:'text',text:'ok'}]}};
  yield {type:'result',subtype:'success',session_id:sid,total_cost_usd:0};})();};
export const tool=(name,description,shape,handler)=>({name,description,handler});
export const createSdkMcpServer=(o)=>o;`;
const STUBS = {
  '@anthropic-ai/claude-agent-sdk': 'data:text/javascript,' + encodeURIComponent(SDK),
  zod: 'data:text/javascript,' + encodeURIComponent('const p=new Proxy(function(){},{get:()=>p,apply:()=>p});export const z=p;'),
};
registerHooks({ resolve(spec, ctx, next) { if (STUBS[spec]) return { url: STUBS[spec], shortCircuit: true }; return next(spec, ctx); } });

const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'h103-')));
after(() => rmSync(base, { recursive: true, force: true }));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
delete process.env.BOTRACER_CHAT_FAKE;
delete process.env.BOTRACER_SUBSCRIPTION;
const C = await import('../chat.mjs');
const W = await import('../work.mjs');
const CH = await import('../chats.mjs');
C.useKeyStore({ get: () => 'sk-ant-' + 'x'.repeat(40), set: () => {} });

const git = (cwd, ...a) => { const r = spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`); return r.stdout; };
const repo = path.join(base, 'repo'), otherRepo = path.join(base, 'other');
mkdirSync(repo, { recursive: true }); mkdirSync(otherRepo, { recursive: true });
git(repo, 'init', '-q', '-b', 'develop');
git(repo, 'config', 'user.email', 'test@example.invalid'); git(repo, 'config', 'user.name', 'test');
writeFileSync(path.join(repo, 'notes.txt'), 'x\n'); git(repo, 'add', 'notes.txt'); git(repo, 'commit', '-qm', 'base');
const copyFor = (id) => { const tree = W.treeOf(repo, id); mkdirSync(path.dirname(tree), { recursive: true }); git(repo, 'worktree', 'add', '-q', '-b', `work/${id}`, tree, 'develop'); return tree; };
const copy = copyFor('H28');
copyFor('H29');
writeFileSync(path.join(copy, 'draft.txt'), 'not committed yet\n');   // unfinished work in the copy must stay as it is

// ── the fake card chats ───────────────────────────────────────────────────────
const say = (where, card, ...turns) => { const c = CH.ensureCard(where, card); for (const t of turns) CH.addTurn(where, c.id, t); return c.id; };
const h28 = say(repo, 'H28',
  { question: 'Why did the copy step fail?', text: 'The lockfile was stale.', steps: ['read package.json'] },
  { question: 'Then repair it', text: 'Repaired the lockfile and committed.', steps: ['changed package-lock.json', 'ran npm ci'], diff: { files: [{ path: 'package-lock.json', add: 4, del: 2 }] } });
const h29 = say(repo, 'H29', { question: 'Rename the button', text: '', error: 'Claude is rate-limited right now.' });
const h30 = say(repo, 'H30', { question: 'Try the blue header', text: 'Header is blue.' });
CH.archiveCard(repo, 'H30');
const h31 = say(repo, 'H31', ...Array.from({ length: 60 }, (_, i) => ({ question: `question number ${i + 1}.`, text: 'long answer '.repeat(1500) })));
say(otherRepo, 'X9', { question: 'Belongs to another project', text: 'Elsewhere.' });
CH.addTurn(repo, CH.ensure(repo).id, { question: 'Main thread opener', text: 'Main reply.' });

// Known last-activity times, apart from the clock.
const store = path.join(process.env.BOTRACER_APP_HOME, 'chats.json');
const AT = { [h28]: '2026-12-20T09:15:00.000Z', [h29]: '2026-12-21T16:40:00.000Z', [h30]: '2026-12-18T07:05:00.000Z', [h31]: '2026-12-19T11:30:00.000Z' };
const all = JSON.parse(readFileSync(store, 'utf8'));
for (const c of all[repo].chats) if (AT[c.id]) c.at = Date.parse(AT[c.id]);
writeFileSync(store, JSON.stringify(all), { mode: 0o600 });

// ── helpers ───────────────────────────────────────────────────────────────────
const finish = async (id) => {
  for (let i = 0; i < 500; i++) { const t = C.turn(id); if (t.status !== 'running') { await new Promise((r) => setImmediate(r)); return t; } await new Promise((r) => setTimeout(r, 10)); }   // the turn is saved just after it ends
  throw new Error('turn never finished');
};
const until = async (fn, what) => { for (let i = 0; i < 500; i++) { if (fn()) return; await new Promise((r) => setTimeout(r, 10)); } throw new Error(`never happened: ${what}`); };
async function turnOptions(a) {
  const n = globalThis.__q.length, r = C.ask(a); assert.ok(r.ok, r.error);
  await finish(r.id); assert.equal(globalThis.__q.length, n + 1, 'one query per turn');
  return globalThis.__q.at(-1);
}
const named = (opts, name) => opts.mcpServers.botracer.tools.find((x) => x.name === name);
let mainOpts = null;
async function call(name, args = {}) {
  mainOpts ||= await turnOptions({ path: repo, question: 'hello main' });
  const t = named(mainOpts, name);
  assert.ok(t?.handler, `the main chat has the ${name} tool`);
  const r = await t.handler(args, {});
  return { isError: !!r.isError, text: (r.content || []).map((c) => c.text || '').join('\n') };
}
const lineOf = (text, card) => {
  const l = text.split('\n').filter((x) => new RegExp(`\\b${card}\\b`).test(x));
  assert.equal(l.length, 1, `one line for ${card} in:\n${text}`);
  return l[0];
};
const cardRecords = () => JSON.stringify(JSON.parse(readFileSync(store, 'utf8'))[repo].chats.filter((c) => c.card));
// The chat file itself (a rewrite moves a new file into place) and everything in the copy.
const storeState = () => { const s = statSync(store); return { ino: s.ino, mtime: s.mtimeMs, text: readFileSync(store, 'utf8') }; };
const copyState = () => ({
  print: C.fingerprint(copy), branch: git(copy, 'rev-parse', '--abbrev-ref', 'HEAD').trim(),
  files: readdirSync(copy).filter((f) => f !== '.git').sort().map((f) => [f, statSync(path.join(copy, f)).mtimeMs, readFileSync(path.join(copy, f), 'utf8')]),
});

// ── 1. list ───────────────────────────────────────────────────────────────────
test('1 the main chat lists each card chat with its card id, last activity and state', async () => {
  const r = await call('list_card_chats');
  assert.equal(r.isError, false, r.text);
  for (const [card, id, state] of [['H28', h28, /\bidle\b/i], ['H29', h29, /\bidle\b/i], ['H30', h30, /\barchived\b/i], ['H31', h31, /\bidle\b/i]]) {
    const l = lineOf(r.text, card);
    assert.ok(l.includes(AT[id].slice(0, 16)), `${card}'s last activity (${AT[id]}) in: ${l}`);
    assert.match(l, state, `${card}'s state`);
    assert.doesNotMatch(l, /\bworking\b/i, `nothing runs in ${card}'s chat`);
  }
});

test('1 only this project\'s card chats are listed, not the main chat and not another project\'s', async () => {
  const r = await call('list_card_chats');
  assert.doesNotMatch(r.text, /\bX9\b|Belongs to another project/);
  assert.doesNotMatch(r.text, /Main thread opener/);
});

test('1 and 2 a card chat with a turn running says working, and its running question can be read', async () => {
  await call('list_card_chats');   // the main chat's own turn is over before the card's starts
  const n = globalThis.__q.length;
  const t = C.ask({ path: repo, card: 'H29', question: 'Repaint it slowly' }); assert.ok(t.ok, t.error);
  try {
    await until(() => globalThis.__q.length > n, 'the card turn starts');
    const l = await call('list_card_chats');
    assert.match(lineOf(l.text, 'H29'), /\bworking\b/i);
    assert.doesNotMatch(lineOf(l.text, 'H28'), /\bworking\b/i, 'another card is not working because this one is');
    const r = await call('read_card_chat', { card: 'H29' });
    assert.equal(r.isError, false, r.text);
    assert.match(r.text, /\bworking\b/i);
    assert.ok(r.text.includes('Repaint it slowly'), 'where it stands includes what it is doing now');
    assert.equal(C.turn(t.id).status, 'running', 'reading does not stop it');
  } finally { C.stop(t.id); await finish(t.id); }
  assert.doesNotMatch(lineOf((await call('list_card_chats')).text, 'H29'), /\bworking\b/i, 'once it ends it is not working any more');
});

// ── 2. read one ───────────────────────────────────────────────────────────────
test('2 the main chat reads one card\'s history: asked, did, and where it stands', async () => {
  const r = await call('read_card_chat', { card: 'H28' });
  assert.equal(r.isError, false, r.text);
  for (const s of ['H28', 'Why did the copy step fail?', 'The lockfile was stale.', 'Then repair it', 'Repaired the lockfile and committed.', 'ran npm ci', 'package-lock.json']) assert.ok(r.text.includes(s), `"${s}" in:\n${r.text}`);
  assert.ok(r.text.indexOf('Why did the copy step fail?') < r.text.indexOf('Then repair it'), 'in the order it happened');
  assert.match(r.text, /\bidle\b/i, 'its state');
  assert.doesNotMatch(r.text, /Rename the button|Try the blue header|Main thread opener/, 'no other chat\'s turns');
});

test('2 a turn that failed says so', async () => {
  const r = await call('read_card_chat', { card: 'H29' });
  assert.ok(r.text.includes('Rename the button'));
  assert.ok(r.text.includes('Claude is rate-limited right now.'), r.text);
});

test('2 a thrown-away card\'s archived chat can be read, marked archived', async () => {
  const r = await call('read_card_chat', { card: 'H30' });
  assert.equal(r.isError, false, r.text);
  assert.ok(r.text.includes('Try the blue header') && r.text.includes('Header is blue.'));
  assert.match(r.text, /\barchived\b/i);
});

test('2 a long chat is cut from the old end, so the answer fits and keeps the latest', async () => {
  const r = await call('read_card_chat', { card: 'H31' });
  assert.equal(r.isError, false);
  assert.ok(r.text.includes('question number 60.'), 'the newest turn is there');
  assert.ok(r.text.length <= 60000, `short enough for one tool answer (${r.text.length} characters)`);
});

// ── 3. nothing changes ────────────────────────────────────────────────────────
test('3 listing and reading write nothing: not the chat file, not the card\'s copy', async () => {
  await call('list_card_chats');   // the main turn that carries the tools saves itself first
  const file = storeState(), tree = copyState();
  await call('list_card_chats');
  for (const card of ['H28', 'H29', 'H30']) await call('read_card_chat', { card });
  assert.deepEqual(storeState(), file, 'chats.json is not written');
  assert.deepEqual(copyState(), tree, 'the copy is as it was');
});

test('3 a card with no chat, or a bad id, is refused and makes no chat', async () => {
  await call('list_card_chats');
  const file = storeState();
  for (const card of ['H99', 'X9', '../H28', '']) {
    const r = await call('read_card_chat', { card });
    assert.equal(r.isError, true, `"${card}" is an error`);
    assert.ok(r.text.trim(), 'and says why');
    assert.doesNotMatch(r.text, /Belongs to another project|The lockfile was stale/);
  }
  assert.equal(CH.cardChat(repo, 'H99'), null, 'asking about a card starts no chat for it');
  assert.deepEqual(storeState(), file);
});

test('3 a main-chat turn after reading leaves the card chats and their sessions alone', async () => {
  await turnOptions({ path: repo, card: 'H28', question: 'carry on' });
  const sid = CH.cardChat(repo, 'H28').sessionId; assert.ok(sid);
  await call('read_card_chat', { card: 'H28' });
  const cards = cardRecords();
  const main = await turnOptions({ path: repo, question: 'and now?' });
  assert.notEqual(main.resume, sid, 'the main chat never continues a card\'s session');
  assert.equal(cardRecords(), cards, 'the main turn is not kept in a card chat');
  assert.equal((await turnOptions({ path: repo, card: 'H28', question: 'again' })).resume, sid, 'the card goes on in its own session');
});

test('the tools are the main chat\'s: a card\'s own chat does not get them', async () => {
  await call('list_card_chats');
  const card = await turnOptions({ path: repo, card: 'H28', question: 'what are the others doing?' });
  for (const name of ['list_card_chats', 'read_card_chat']) {
    assert.ok(named(mainOpts, name), `the main chat has ${name}`);
    assert.equal(named(card, name), undefined, `a card chat has no ${name}`);
  }
});
