// H41 review: a card chat records its fix on work/<card>. The card's copy is a git worktree whose git data lives in the
// working repo's .git, which the card turn's sandbox may not write, so the chat commits through the app's commit_work.
//   node --test plugin/app/test/card-chat-commit.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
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

const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'card-chat-commit-')));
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

const commitTool = (opts) => opts.mcpServers.botracer.tools.find((x) => x.name === 'commit_work');

test('a card turn commits its fix on work/<card> through the app, not in the working repo', async () => {
  const { opts } = await runTurn({ path: repo, card: 'H28', question: 'fix notes' });
  const commit = commitTool(opts);
  assert.ok(commit?.handler, 'the card chat has the commit tool');
  const devBefore = git(repo, 'rev-parse', 'develop').trim();
  writeFileSync(path.join(copy, 'notes.txt'), 'fixed\n');
  const r = await commit.handler({ files: ['notes.txt'], message: 'fix notes' });
  assert.ok(!r.isError, r.content?.[0]?.text);
  assert.equal(git(repo, 'show', 'work/H28:notes.txt'), 'fixed\n', 'the fix is on work/H28');
  assert.equal(git(repo, 'rev-parse', 'develop').trim(), devBefore, 'develop is untouched');
  assert.equal(git(repo, 'status', '--porcelain').trim(), '', 'the working repo is untouched');
  const push = opts.mcpServers.botracer.tools.find((x) => x.name === 'push_branch');
  const p = await push.handler({ from: 'work/H28' });
  assert.ok(!p.isError, p.content?.[0]?.text);
  assert.equal(git(remote, 'show', 'work/H28:notes.txt'), 'fixed\n', 'and the push carries it');
});

test('the commit tool refuses files outside the copy and a copy on another branch', async () => {
  const { opts } = await runTurn({ path: repo, card: 'H28', question: 'again' });
  const commit = commitTool(opts);
  for (const f of [path.join(repo, 'notes.txt'), '../repo/notes.txt', '.git/config', '--all']) {
    const r = await commit.handler({ files: [f], message: 'x' });
    assert.ok(r.isError, `${f} is refused`);
  }
  git(copy, 'switch', '-q', '-c', 'work/H99');
  writeFileSync(path.join(copy, 'notes.txt'), 'other\n');
  const r = await commit.handler({ files: ['notes.txt'], message: 'x' });
  assert.ok(r.isError, 'a copy not on work/H28 is refused');
  git(copy, 'checkout', '-q', '--', 'notes.txt'); git(copy, 'switch', '-q', 'work/H28');
});

test('the main chat has no commit tool (it commits with git in its own repo)', async () => {
  const { opts } = await runTurn({ path: repo, question: 'hello main' });
  assert.equal(commitTool(opts), undefined);
});
