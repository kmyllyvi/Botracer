#!/usr/bin/env node
// IN-6 spike: drive `codex app-server` over stdio JSON-RPC (JSONL), read-only on <repo>.
// Usage: node sim/spikes/app-server.mjs <repo>   (spends one tiny, low-effort turn)
// Docs: https://developers.openai.com/codex/app-server
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const repo = resolve(process.argv[2] ?? '');
if (!process.argv[2] || !statSync(repo, { throwIfNoEntry: false })?.isDirectory()) {
  console.error('usage: node sim/spikes/app-server.mjs <repo>'); process.exit(2);
}
const file = ['README.md', 'AGENTS.md', 'package.json'].find((f) => existsSync(join(repo, f)))
  ?? readdirSync(repo).find((f) => statSync(join(repo, f)).isFile());
if (!file) { console.error(`no file to read in ${repo}`); process.exit(2); }
const snapshot = (dir) => { // hash of every path, size and mtime under the target (not .git)
  const h = createHash('sha256');
  const walk = (d) => readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)
    .forEach((e) => { if (e.name === '.git') return; const p = join(d, e.name), s = statSync(p);
      h.update(`${p}|${s.size}|${s.mtimeMs}\n`); if (e.isDirectory()) walk(p); });
  walk(dir); return h.digest('hex');
};
const before = snapshot(repo);

// Not cwd: repo. Codex's read-only sandbox binds the agent's commands, not the user's MCP servers,
// which start in this cwd and may write logs there (seen: mcp-server.log in the target).
const proc = spawn('codex', ['app-server'], { cwd: tmpdir(), stdio: ['pipe', 'pipe', 'inherit'] });
const pending = new Map(); let nextId = 0;
const send = (m) => proc.stdin.write(JSON.stringify(m) + '\n');
const call = (method, params) => new Promise((ok, fail) => {
  const id = nextId++; pending.set(id, { ok, fail }); send({ method, id, params });
});
let onNote = () => {};
const fail = (msg) => { console.error('FAIL:', msg); proc.kill(); process.exit(1); };
const timer = setTimeout(() => fail('timed out after 180 s'), 180_000);
proc.on('error', (e) => fail(e.message));
proc.on('exit', (code) => fail(`app-server exited early (code ${code})`));
createInterface({ input: proc.stdout }).on('line', (line) => {
  const m = JSON.parse(line);
  if (m.id !== undefined && m.method) { // server request (approval etc.): always decline
    console.log(`server asked ${m.method}; declined`); send({ id: m.id, result: { decision: 'decline' } });
  } else if (m.id !== undefined) {
    const p = pending.get(m.id); pending.delete(m.id);
    m.error ? p.fail(new Error(`${JSON.stringify(m.error)}`)) : p.ok(m.result);
  } else onNote(m);
});

try {
  const init = await call('initialize', { clientInfo: { name: 'botracer_spike', title: 'Botracer IN-6 spike', version: '0.0.1' } });
  send({ method: 'initialized', params: {} });
  console.log(`server: ${init.userAgent} (${init.platformOs})`);
  console.log('protocol: app-server v2 JSON-RPC; initialize returns no separate protocol version');
  const { account, requiresOpenaiAuth } = await call('account/read', { refreshToken: false });
  if (!account && requiresOpenaiAuth) fail('Codex is not signed in: run `codex login` in a terminal, then re-run');
  console.log(`sign-in: ${account ? account.type : 'none needed'}${account?.planType ? ` (plan ${account.planType})` : ''}`);
  const done = new Promise((ok) => { onNote = (n) => {
    if (n.method === 'item/completed' && n.params.item?.type === 'agentMessage') console.log(`agent: ${n.params.item.text.trim()}`);
    if (n.method === 'item/completed' && n.params.item?.type === 'commandExecution') console.log(`ran: ${n.params.item.command}`);
    if (n.method === 'turn/completed') ok(n.params.turn);
  }; });
  // The user's MCP servers start in the thread cwd outside the sandbox: switch them all off.
  const { config } = await call('config/read', { cwd: repo });
  const mcpOff = Object.fromEntries(Object.keys(config.mcp_servers ?? {}).map((n) => [`mcp_servers.${n}.enabled`, false]));
  const { thread } = await call('thread/start', { cwd: repo, sandbox: 'read-only', approvalPolicy: 'never',
    ephemeral: true, serviceName: 'botracer_spike', config: mcpOff });
  console.log(`mcp servers off: ${Object.keys(mcpOff).length}`);
  console.log(`thread: ${thread.id} (sandbox read-only, approvals never, ephemeral)`);
  await call('turn/start', { threadId: thread.id, effort: 'low',
    input: [{ type: 'text', text: `Read the file ${file} and reply with its first line only. Change nothing.` }] });
  const turn = await done;
  if (turn.status !== 'completed') fail(`turn ${turn.status}: ${JSON.stringify(turn.error)}`);
  if (snapshot(repo) !== before) fail('target changed during the run');
  console.log(`read: ${file}; target unchanged; turn completed`);
  clearTimeout(timer); proc.removeAllListeners('exit'); proc.kill(); process.exit(0);
} catch (e) { fail(e.message); }
