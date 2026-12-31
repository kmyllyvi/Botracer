// H40 (E11): the chat's skills take arguments. The server half, without Chrome and without Claude.
//   node --test plugin/app/test/skill-args.test.mjs
// Fails until skillsOf reads `argument-hint` from a skill's (or command's) front matter.
//   1  skillsOf returns each skill's hint as `hint` (the page puts it in the box as the placeholder);
//      an empty string when the skill has none
//   5  a `/name text` slash still runs, with the text reaching the turn (scripted chat, BOTRACER_CHAT_FAKE);
//      an unknown name is still refused
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { registerHooks } from 'node:module';

// The scripted chat never calls the Agent SDK (nor zod, used only in its tool shapes); where plugin/app has no `npm install` (CI, a fresh worktree)
// a stand-in module answers the import, so the test runs everywhere. The real SDK is used when it is there.
const STUBS = {
  '@anthropic-ai/claude-agent-sdk': 'data:text/javascript,' + encodeURIComponent('export const query=()=>{throw new Error("no Agent SDK in this test")};export const tool=()=>({});export const createSdkMcpServer=()=>({});'),
  zod: 'data:text/javascript,' + encodeURIComponent('const p=new Proxy(function(){},{get:()=>p,apply:()=>p});export const z=p;'),
};
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (STUBS[spec]) return { url: STUBS[spec], shortCircuit: true }; throw e; } } });

const base = mkdtempSync(path.join(tmpdir(), 'skill-args-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
process.env.BOTRACER_CHAT_FAKE = '1';
const C = await import('../chat.mjs');

// A fixture repo: one skill with a hint (quoted), one without, one command with an unquoted bracket hint.
const repo = path.join(base, 'repo');
for (const d of ['.claude/skills/pm', '.claude/skills/lesson', '.claude/commands']) mkdirSync(path.join(repo, d), { recursive: true });
writeFileSync(path.join(repo, '.claude/skills/pm/SKILL.md'), '---\nname: pm\ndescription: Plans a sprint.\nargument-hint: "<idea or goal>"\n---\n\nFollow the playbook.\n');
writeFileSync(path.join(repo, '.claude/skills/lesson/SKILL.md'), '---\nname: lesson\ndescription: Writes a lesson.\n---\n\nWrite it.\n');
writeFileSync(path.join(repo, '.claude/commands/dev.md'), '---\ndescription: Builds an item\nargument-hint: [item id]\n---\nBuild it.\n');

const byName = (name) => C.skillsOf(repo).find((k) => k.name === name);

test('1 skillsOf returns a skill\'s argument-hint', () => {
  assert.equal(byName('pm')?.hint, '<idea or goal>', 'the quoted hint, without its quotes');
  assert.equal(byName('dev')?.hint, '[item id]', 'a command\'s hint too, brackets kept');
});

test('1 a skill with no argument-hint has an empty hint', () => {
  assert.equal(byName('lesson')?.hint, '', 'empty string, not undefined');
});

test('1 the hint does not change the name, kind or description', () => {
  const pm = byName('pm');
  assert.equal(pm.kind, 'skill');
  assert.equal(pm.description, 'Plans a sprint.');
  assert.equal(byName('dev').kind, 'command');
  assert.deepEqual(C.skillsOf(repo).map((k) => k.name), ['dev', 'lesson', 'pm']);
});

test('the open chat hands the page each skill with its hint', () => {
  const r = C.chats({ path: repo });
  assert.equal(r.skills.find((k) => k.name === 'pm')?.hint, '<idea or goal>');
  assert.equal(r.skills.find((k) => k.name === 'lesson')?.hint, '');
});

const finish = async (id) => {
  const t0 = Date.now();
  while (Date.now() - t0 < 5000) { const t = C.turn(id); if (t.status !== 'running') return t; await new Promise((r) => setTimeout(r, 20)); }
  throw new Error('the turn did not finish in 5 s');
};

test('5 a typed /name text still runs, and the text reaches the turn', async () => {
  const r = C.ask({ path: repo, kind: 'slash', question: '/pm plan the Slack idea' });
  assert.ok(r.ok, `the slash is taken (${r.error || ''})`);
  const t = await finish(r.id);
  assert.equal(t.status, 'done');
  assert.equal(t.question, '/pm plan the Slack idea');
  assert.equal(t.text, 'Ran /pm plan the Slack idea');
  assert.deepEqual(t.steps, ['used the pm skill']);
});

test('5 a hinted skill pressed bare still runs (the hint is a placeholder, not a requirement)', async () => {
  const r = C.ask({ path: repo, kind: 'slash', question: '/pm' });
  assert.ok(r.ok, `bare /pm is taken (${r.error || ''})`);
  assert.equal((await finish(r.id)).text, 'Ran /pm');
});

test('5 an unknown name is still refused', () => {
  const r = C.ask({ path: repo, kind: 'slash', question: '/nosuch some text' });
  assert.equal(r.ok, false);
  assert.match(r.error || '', /not one of this project/);
});
