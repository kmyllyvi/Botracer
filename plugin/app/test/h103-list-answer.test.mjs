// H103, review finding: the list tool returned each card's last activity, but Claude was never told to pass it on, so
// some answers left it out. Held here: both the tool and the main chat's instructions ask for all three.
// What Claude then says is checked for real by e2e-read-card-chats.mjs.
//   node --test plugin/app/test/h103-list-answer.test.mjs
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { registerHooks } from 'node:module';

globalThis.__asked = [];
const SDK = `export const query=({prompt,options})=>{globalThis.__asked.push({prompt:String(prompt),options});return (async function*(){
  yield {type:'assistant',session_id:'s1',message:{content:[{type:'text',text:'ok'}]}};
  yield {type:'result',subtype:'success',session_id:'s1',total_cost_usd:0};})();};
export const tool=(name,description,shape,handler)=>({name,description,handler});
export const createSdkMcpServer=(o)=>o;`;
const STUBS = {
  '@anthropic-ai/claude-agent-sdk': 'data:text/javascript,' + encodeURIComponent(SDK),
  zod: 'data:text/javascript,' + encodeURIComponent('const p=new Proxy(function(){},{get:()=>p,apply:()=>p});export const z=p;'),
};
registerHooks({ resolve(spec, ctx, next) { return STUBS[spec] ? { url: STUBS[spec], shortCircuit: true } : next(spec, ctx); } });

const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'h103-list-')));
after(() => rmSync(base, { recursive: true, force: true }));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
delete process.env.BOTRACER_CHAT_FAKE;
delete process.env.BOTRACER_SUBSCRIPTION;
const C = await import('../chat.mjs');
C.useKeyStore({ get: () => 'sk-ant-' + 'x'.repeat(40), set: () => {} });
const repo = path.join(base, 'repo'); mkdirSync(repo);

test('Claude is told to give every card\'s id, last activity and state', async () => {
  const r = C.ask({ path: repo, question: 'What are the card chats doing?' }); assert.ok(r.ok, r.error);
  for (let i = 0; i < 500 && C.turn(r.id).status === 'running'; i++) await new Promise((res) => setTimeout(res, 10));
  assert.equal(globalThis.__asked.length, 1);
  const { prompt, options } = globalThis.__asked[0];
  const list = options.mcpServers.botracer.tools.find((x) => x.name === 'list_card_chats');
  assert.match(list.description, /every card in your answer: its id, when it was last active, and its state/);
  assert.match(prompt, /always give each card's id, the time of its last activity and its state/);
});
