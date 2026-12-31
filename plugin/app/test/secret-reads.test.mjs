// H95 (intake #30, 2026-12-21): the chat can't read secret files, and Claude Code gets only the settings it needs.
// A secret that has been in a model's context has to be rotated, so the chat's permission check (gate) refuses a
// read of a secret-shaped file (.env*, *.pem, private keys) in every mode, inside the repo or out, before any
// question to the owner; and the environment the chat hands Claude Code (claudeEnv) carries no variable named
// like a secret except the Anthropic key it is meant to have.
//   node --test plugin/app/test/secret-reads.test.mjs
// Fails until chat.mjs refuses those reads and strips secret-named variables from claudeEnv().
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { registerHooks } from 'node:module';

// A stand-in SDK and zod, so chat.mjs loads with no Claude and no network (as card-chat-sandbox.test.mjs does).
const STUBS = {
  '@anthropic-ai/claude-agent-sdk': 'data:text/javascript,' + encodeURIComponent('export const query=()=>{throw new Error("no model in this test")};export const tool=(name,d,s,handler)=>({name,handler});export const createSdkMcpServer=(o)=>o;'),
  zod: 'data:text/javascript,' + encodeURIComponent('const p=new Proxy(function(){},{get:()=>p,apply:()=>p});export const z=p;'),
};
registerHooks({ resolve(spec, ctx, next) { if (STUBS[spec]) return { url: STUBS[spec], shortCircuit: true }; return next(spec, ctx); } });

const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'h95-chat-')));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
delete process.env.BOTRACER_CHAT_FAKE;
delete process.env.BOTRACER_SUBSCRIPTION;   // 'coming': the key is used, the Claude Code login is not looked at
const KEY = 'sk-ant-' + 'k'.repeat(40);
const C = await import('../chat.mjs');
C.useKeyStore({ get: () => KEY, set: () => {} });

const repo = path.join(base, 'repo');
mkdirSync(path.join(repo, 'config'), { recursive: true });
writeFileSync(path.join(repo, 'README.md'), '# demo\n');
writeFileSync(path.join(repo, '.env'), 'STRIPE_API_KEY=sk_live_not_a_real_one\n');
writeFileSync(path.join(repo, '.env.local'), 'DATABASE_PASSWORD=hunter2\n');
writeFileSync(path.join(repo, 'config/server.pem'), '-----BEGIN PRIVATE KEY-----\nnot real\n-----END PRIVATE KEY-----\n');
writeFileSync(path.join(repo, 'config/id_rsa'), '-----BEGIN OPENSSH PRIVATE KEY-----\nnot real\n-----END OPENSSH PRIVATE KEY-----\n');

// The gate must answer at once: a read of a secret is refused, not put to the owner as a question (a turn that
// waits on a press is not a refusal, and the owner pressing Allow would put the secret in the context).
async function decide(acting, name, input, mode) {
  const d = await Promise.race([
    C.gate({ id: 't', steps: [] }, repo, acting, name, input, mode),
    new Promise((r) => setTimeout(() => r({ behavior: 'asked', message: 'the gate asked the owner instead of refusing' }), 300)),
  ]);
  return d;
}

const SECRETS = [
  ['.env', path.join(repo, '.env')],
  ['.env.local', path.join(repo, '.env.local')],
  ['a .pem file', path.join(repo, 'config/server.pem')],
  ['a private key (id_rsa)', path.join(repo, 'config/id_rsa')],
];

for (const mode of ['ask', 'edits']) {
  for (const [what, file] of SECRETS) {
    test(`1 a chat that acts (${mode} mode) is refused a Read of ${what}`, async () => {
      const d = await decide(true, 'Read', { file_path: file }, mode);
      assert.equal(d.behavior, 'deny', `Read of ${path.relative(repo, file)}: ${JSON.stringify(d)}`);
    });
  }
  test(`1 a chat that acts (${mode} mode) is refused a Read of .env by a relative path`, async () => {
    const d = await decide(true, 'Read', { file_path: '.env' }, mode);
    assert.equal(d.behavior, 'deny', JSON.stringify(d));
  });
  test(`1 a chat that acts (${mode} mode) is refused a Grep inside .env`, async () => {
    const d = await decide(true, 'Grep', { pattern: 'KEY', path: path.join(repo, '.env') }, mode);
    assert.equal(d.behavior, 'deny', JSON.stringify(d));
  });
  test(`1 a chat that acts (${mode} mode) is refused a private key outside the repo (~/.ssh/id_ed25519)`, async () => {
    const d = await decide(true, 'Read', { file_path: path.join(homedir(), '.ssh', 'id_ed25519') }, mode);
    assert.equal(d.behavior, 'deny', JSON.stringify(d));
  });
}

test('1 a read-only chat (no acting) is refused a Read of .env and of a .pem inside the repo', async () => {
  for (const f of [path.join(repo, '.env'), path.join(repo, 'config/server.pem')]) {
    const d = await decide(false, 'Read', { file_path: f }, 'edits');
    assert.equal(d.behavior, 'deny', `${path.relative(repo, f)}: ${JSON.stringify(d)}`);
  }
});

test('the refusal says why, in plain words', async () => {
  const d = await decide(true, 'Read', { file_path: path.join(repo, '.env') }, 'edits');
  assert.match(String(d.message || ''), /secret/i, `the message names it a secret: ${JSON.stringify(d)}`);
});

test('ordinary reads still pass: README.md inside the repo, acting and read-only', async () => {
  for (const acting of [true, false]) {
    const d = await decide(acting, 'Read', { file_path: path.join(repo, 'README.md') }, 'edits');
    assert.equal(d.behavior, 'allow', `acting=${acting}: ${JSON.stringify(d)}`);
  }
});

// --- 3. The environment Claude Code gets from the chat ---------------------------------------------------
// Named like a secret: these words anywhere in the name. Meant to have: the Anthropic key (key sign-in), and the
// sign-in tokens Claude Code and gh read; the test allows them, it does not require them.
const SECRET_NAME = /SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY|API_KEY|ACCESS_KEY|CREDENTIAL/i;
const MEANT = new Set(['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'GH_TOKEN', 'GITHUB_TOKEN']);
const PLANTED = {
  AWS_SECRET_ACCESS_KEY: 'x', AWS_ACCESS_KEY_ID: 'x', STRIPE_API_KEY: 'x', OPENAI_API_KEY: 'x', DATABASE_PASSWORD: 'x',
  NPM_TOKEN: 'x', SLACK_BOT_TOKEN: 'x', SSH_PRIVATE_KEY: 'x', GOOGLE_APPLICATION_CREDENTIALS: '/tmp/x.json', MY_APP_SECRET: 'x',
};

test('3 the chat\'s Claude Code environment has no secret-named variable except those it is meant to have', () => {
  const saved = {};
  for (const [k, v] of Object.entries(PLANTED)) { saved[k] = process.env[k]; process.env[k] = v; }
  try {
    const env = C.claudeEnv();
    const leaked = Object.keys(env).filter((k) => SECRET_NAME.test(k) && !MEANT.has(k));
    assert.deepEqual(leaked, [], `secret-named variables reach Claude Code: ${leaked.join(', ')}`);
    assert.equal(env.ANTHROPIC_API_KEY, KEY, 'the key sign-in still hands Claude Code its Anthropic key');
    assert.ok(env.PATH, 'PATH still reaches Claude Code (it runs git, node and the checks)');
    assert.ok(env.HOME, 'HOME still reaches Claude Code');
  } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
});
