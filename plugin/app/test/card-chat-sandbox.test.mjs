// H41 (E11): a card chat's real turn works in the card's copy. What the chat hands the Agent SDK, read from a
// stand-in SDK that records each query's options and answers at once (no Claude, no network).
//   node --test plugin/app/test/card-chat-sandbox.test.mjs
// Fails until chat.mjs runs a card turn with cwd and sandbox write path set to work.treeOf(repo, card), keeps
// the card's Claude session apart from the main chat's, and lets the card chat push only to work/<card>.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { homedir } from 'node:os';
import { registerHooks } from 'node:module';

// The stand-in SDK, used even where the real one is installed: query() records its options in globalThis.__q
// and yields one finished result with a fresh session id; tool() keeps the handler so the test can call it.
globalThis.__q = [];
const SDK = `let n=0;
export const query=({prompt,options})=>{globalThis.__q.push(options);const sid='sess-'+(++n);return (async function*(){yield {type:'system',subtype:'init',session_id:sid};yield {type:'assistant',session_id:sid,message:{content:[{type:'text',text:'ok'}]}};yield {type:'result',subtype:'success',session_id:sid,total_cost_usd:0};})();};
export const tool=(name,description,shape,handler)=>({name,handler});
export const createSdkMcpServer=(o)=>o;`;
const STUBS = {
  '@anthropic-ai/claude-agent-sdk': 'data:text/javascript,' + encodeURIComponent(SDK),
  zod: 'data:text/javascript,' + encodeURIComponent('const p=new Proxy(function(){},{get:()=>p,apply:()=>p});export const z=p;'),
};
registerHooks({ resolve(spec, ctx, next) { if (STUBS[spec]) return { url: STUBS[spec], shortCircuit: true }; return next(spec, ctx); } });

const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'card-chat-sb-')));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
delete process.env.BOTRACER_CHAT_FAKE;
delete process.env.BOTRACER_SUBSCRIPTION;
const C = await import('../chat.mjs');
const W = await import('../work.mjs');
const CH = await import('../chats.mjs');
C.useKeyStore({ get: () => 'sk-ant-' + 'x'.repeat(40), set: () => {} });

const git = (cwd, ...a) => { const r = spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`); return r.stdout; };
const repo = path.join(base, 'repo');
mkdirSync(repo, { recursive: true });
git(repo, 'init', '-q', '-b', 'develop');
git(repo, 'config', 'user.email', 'test@example.invalid'); git(repo, 'config', 'user.name', 'test');
writeFileSync(path.join(repo, 'notes.txt'), 'x\n'); git(repo, 'add', 'notes.txt'); git(repo, 'commit', '-qm', 'base');
// A real remote, so a push the rule lets through would land: a refusal is the rule's, not a missing origin.
const remote = path.join(base, 'remote.git');
spawnSync('git', ['init', '-q', '--bare', remote]); git(repo, 'remote', 'add', 'origin', remote);
const copy = W.treeOf(repo, 'H28');
mkdirSync(path.dirname(copy), { recursive: true });
git(repo, 'worktree', 'add', '-q', '-b', 'work/H28', copy, 'develop');

const finish = async (id) => { for (let i = 0; i < 500; i++) { const t = C.turn(id); if (t.status !== 'running') return t; await new Promise((r) => setTimeout(r, 10)); } throw new Error('turn never finished'); };
const runTurn = async (a) => { const before = globalThis.__q.length; const r = C.ask(a); assert.ok(r.ok, r.error); const t = await finish(r.id); assert.equal(globalThis.__q.length, before + 1, 'one query per turn'); return { t, opts: globalThis.__q.at(-1) }; };
const inside = (p, dir) => { const r = path.relative(dir, p); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
const pushTool = (opts) => opts.mcpServers.botracer.tools.find((x) => x.name === 'push_branch');

let main, card;
test('the main chat still works in the working repo', async () => {
  main = await runTurn({ path: repo, question: 'hello main' });
  assert.equal(main.opts.cwd, repo);
});

test('3 a card turn works in the card\'s copy and may write only there', async () => {
  card = await runTurn({ path: repo, card: 'H28', question: 'hello card' });
  assert.equal(card.opts.cwd, copy, 'the card chat runs in its copy');
  const allow = card.opts.sandbox?.filesystem?.allowWrite || [];
  assert.ok(allow.includes(copy), 'the sandbox may write in the copy');
  assert.ok(allow.includes(path.join(homedir(), '.cache', 'gh')), 'and in gh\'s own cache, so gh can read CI logs (Kimmo, 2026-12-26: "always")');
  assert.ok(!allow.some((p) => inside(repo, p) || inside(p, repo)), 'and nowhere in the working repo');
  assert.ok(!allow.some((p) => p !== copy && inside(copy, p)), 'nor in a folder that holds the copy (other cards\' copies sit beside it)');
});

test('3 a card turn\'s gate refuses a write outside the copy', async () => {
  const d = await C._internal.gate({}, copy, true, 'Write', { file_path: path.join(repo, 'notes.txt') }, 'edits');
  assert.equal(d.behavior, 'deny', 'a write into the working repo is refused');
});

test('2 the card chat does not resume the main chat\'s Claude session, nor the other way round', async () => {
  assert.equal(card.opts.resume, undefined, 'the first card turn starts its own session');
  const card2 = await runTurn({ path: repo, card: 'H28', question: 'again' });
  const cardSid = CH.cardChat(repo, 'H28').sessionId;
  assert.ok(cardSid, 'the card chat keeps its session');
  assert.equal(card2.opts.resume, cardSid, 'the next card turn continues the card\'s session');
  const main2 = await runTurn({ path: repo, question: 'again main' });
  const mainSid = CH.currentChat(repo, 'overview').sessionId;
  assert.notEqual(mainSid, cardSid);
  assert.equal(main2.opts.resume, mainSid, 'the main chat continues its own session');
});

test('3 a card chat pushes only to work/<card>', async () => {
  const push = pushTool(card.opts);
  assert.ok(push?.handler, 'the card chat has the push tool');
  for (const to of ['work/H99', 'fix/H28', 'sprint/12', 'develop']) {
    const r = await push.handler({ from: 'work/H28', to });
    assert.ok(r.isError, `a push to ${to} is refused`);
  }
  assert.equal(git(remote, 'branch', '--list').trim(), '', 'nothing reached the remote');
  const ok = await push.handler({ from: 'work/H28', to: 'work/H28' });
  assert.ok(!ok.isError, `the card's own branch pushes: ${ok.content?.[0]?.text}`);
  assert.match(git(remote, 'branch', '--list'), /work\/H28/);
});
