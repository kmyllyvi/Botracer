#!/usr/bin/env node
// Proof for the part `chat-intent` (Intake, Slack card): chat.mjs --intake. Each case builds a throw-away
// repo in a temp folder (real files, real child processes) and runs the shipped copy from
// template/harness/bin/ there as an install would, against a local HTTP server that speaks Slack's Web API
// JSON (auth.test, conversations.history, conversations.replies, chat.postMessage, chat.getPermalink,
// users.info). The live Slack is proven later, at a client.
//   node harness/test/parts/chat-intent.mjs [filter]
// The cases that need a local port say "skipped" when the sandbox has none; run the file outside it.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0, skipped = 0;

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-chat-'));
  made.push(d);
  for (const [f, v] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`);
  }
  return d;
}
const script = (name, cwd, a = [], env = {}) => new Promise((resolve) => {
  mkdirSync(path.join(cwd, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, name), path.join(cwd, 'harness/bin', name));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(cwd, 'harness/bin/backlog.mjs'));   // the door (H13)
  const p = spawn(process.execPath, [path.join('harness/bin', name), ...a], { cwd, env: { ...process.env, ALERT_WEBHOOK: '', OPS_LOG: '', SLACK_BOT_TOKEN: '', SLACK_API_URL: '', ...env } });
  let out = ''; p.stdout.on('data', (b) => { out += b; }); p.stderr.on('data', (b) => { out += b; });
  const t = setTimeout(() => p.kill(), 60000);
  p.on('close', (code) => { clearTimeout(t); resolve({ code, out }); });
});
async function check(name, fn, expect) {
  if (only && !name.includes(only)) return;
  let r;
  try { r = await fn(); } catch (e) { r = { code: 'threw', out: e.stack }; }
  if (r === 'skip') { skipped++; console.log(`skip  ${name}: no local port here`); return; }
  ran++;
  const why = [];
  if (expect.code !== undefined && r.code !== expect.code) why.push(`exit ${r.code}, wanted ${expect.code}`);
  for (const m of [].concat(expect.match || [])) if (!m.test(r.out)) why.push(`output lacks ${m}`);
  for (const m of [].concat(expect.not || [])) if (m.test(r.out)) why.push(`output has ${m}`);
  if (why.length) { bad++; console.log(`RED   ${name}: ${why.join('; ')}\n${String(r.out).split('\n').map((l) => `      ${l}`).join('\n')}`); }
  else console.log(`green ${name}`);
}
const listen = (srv) => new Promise((ok) => { srv.once('error', () => ok(null)); srv.listen(0, '127.0.0.1', () => ok(srv.address().port)); });
const file = (d, f) => (existsSync(path.join(d, f)) ? readFileSync(path.join(d, f), 'utf8') : '');

// A local server that answers like Slack's Web API: HTTP 200 with { ok, ... }, bearer token, threads by thread_ts.
const TOKEN = 'xoxb-proof-token';
const S = { ch: {}, seq: Math.floor(Date.now() / 1000) - 3600, users: { U1: 'Ana', U2: 'Ben', U3: 'Cy' } };
const say = (channel, user, text, extra = {}) => { const m = { type: 'message', user, text, ts: `${S.seq++}.000100`, ...extra }; (S.ch[channel] ||= []).push(m); return m; };
const reply = (channel, parent, user, text) => say(channel, user, text, { thread_ts: parent.ts });
const posts = (channel) => (S.ch[channel] || []).filter((m) => m.bot_id === 'BBOT');
const srv = createServer(async (q, s) => {
  const u = new URL(q.url, 'http://x'); let raw = ''; for await (const c of q) raw += c;
  const p = q.method === 'POST' ? JSON.parse(raw || '{}') : Object.fromEntries(u.searchParams);
  const send = (o) => { s.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }); s.end(JSON.stringify(o)); };
  if (q.headers.authorization !== `Bearer ${TOKEN}`) return send({ ok: false, error: 'invalid_auth' });
  const all = S.ch[p.channel] || [];
  switch (u.pathname.split('/').pop()) {
    case 'auth.test': return send({ ok: true, user_id: 'UBOT', bot_id: 'BBOT', team: 'proof' });
    case 'conversations.history': return send({ ok: true, has_more: false, messages: all.filter((m) => (!m.thread_ts || m.thread_ts === m.ts) && Number(m.ts) >= Number(p.oldest || 0)).reverse() });
    case 'conversations.replies': {
      const parent = all.find((m) => m.ts === p.ts);
      if (!parent) return send({ ok: false, error: 'thread_not_found' });
      return send({ ok: true, has_more: false, messages: [parent, ...all.filter((m) => m.thread_ts === p.ts && m.ts !== p.ts)] });
    }
    case 'chat.postMessage': {
      if (!p.channel || !p.text) return send({ ok: false, error: 'no_text' });
      const m = say(p.channel, 'UBOT', p.text, { bot_id: 'BBOT', ...(p.thread_ts ? { thread_ts: p.thread_ts } : {}) });
      return send({ ok: true, channel: p.channel, ts: m.ts, message: m });
    }
    case 'chat.getPermalink': return send({ ok: true, channel: p.channel, permalink: `https://proof.slack.com/archives/${p.channel}/p${String(p.message_ts).replace('.', '')}` });
    case 'users.info': return S.users[p.user] ? send({ ok: true, user: { id: p.user, name: S.users[p.user].toLowerCase(), real_name: S.users[p.user], profile: { display_name: S.users[p.user] } } }) : send({ ok: false, error: 'user_not_found' });
    default: return send({ ok: false, error: 'unknown_method' });
  }
});
const port = await listen(srv);
const env = port ? { SLACK_BOT_TOKEN: TOKEN, SLACK_API_URL: `http://127.0.0.1:${port}` } : {};

const OWNER_INTENT = '# Intent\n\nA booking app for a small yoga studio.\n\n## I1. Book a class\n- **outcome**: a client books a seat\n- **done when**: a booking shows on the class list\n- **confirmed**: Ana, 2026-11-20\n';
const OWNER_BACKLOG = '# Finish setup\n\n- [ ] set the alert route\n\n# Build\n\n## [ ] B1. Book a seat (I1)\n- **who**: a session\n\n# Harden\n\n## [ ] H1. Guard double booking\n';
let n = 0;
const studio = (chat = {}) => { const ch = `C${++n}`; return { ch, d: repo({ 'harness/connections.json': { connections: [], chat: { kind: 'slack', channel: ch, ...chat } }, 'harness/ops.json': { log: 'logs/ops.jsonl' }, 'intent.md': OWNER_INTENT, 'backlog.md': OWNER_BACKLOG }) }; };
const intake = (d, w = true) => script('chat.mjs', d, ['--intake', ...(w ? ['--write'] : [])], env);

// ── No port needed ───────────────────────────────────────────────────────────
await check('chat-intent: no chat settings is red, saying what to add', () => script('chat.mjs', repo({ 'harness/connections.json': { connections: [] } }), ['--intake']), { code: 1, match: /no chat settings: add "chat" to harness\/connections.json/ });
await check('chat-intent: no token is red and names the variable, never a value', () => script('chat.mjs', studio().d, ['--intake']), { code: 1, match: /SLACK_BOT_TOKEN is not set/ });
await check('chat-intent: a chat tool with no adapter is red', () => script('chat.mjs', studio({ kind: 'teams' }).d, ['--intake'], { SLACK_BOT_TOKEN: 'x' }), { code: 1, match: /chat kind "teams" has no adapter yet; only slack is built/ });
await check('chat-intent: no intent file is red', () => { const { d } = studio(); rmSync(path.join(d, 'intent.md')); return script('chat.mjs', d, ['--intake'], { SLACK_BOT_TOKEN: 'x' }); }, { code: 1, match: /no intent.md to draft goals in/ });

// ── Against the local Slack ──────────────────────────────────────────────────
await check('chat-intent: a wrong token is red with Slack\'s own error', () => (port ? script('chat.mjs', studio().d, ['--intake'], { ...env, SLACK_BOT_TOKEN: 'xoxb-wrong' }) : 'skip'), { code: 1, match: /Slack refused auth.test: invalid_auth \(SLACK_BOT_TOKEN is not a valid token\)/, not: /xoxb-wrong/ });

await check('chat-intent: a hand-started run is a dry run: it lists the request, writes and posts nothing', async () => {
  if (!port) return 'skip';
  const { ch, d } = studio();
  say(ch, 'U1', ':ticket: Clients should get a reminder the evening before their class.');
  const r = await intake(d, false);
  return { code: r.code, out: `${r.out}intent-same=${file(d, 'intent.md') === OWNER_INTENT} backlog-same=${file(d, 'backlog.md') === OWNER_BACKLOG} posts=${posts(ch).length}` };
}, { code: 0, match: [/new request from Ana: "Clients should get a reminder the evening before their class\." → I2 \(proposed\) and B2 \(dry run/, /intent-same=true backlog-same=true posts=0/] });

await check('chat-intent: --write drafts a proposed goal and a waiting item, and reads back in the thread', async () => {
  if (!port) return 'skip';
  const { ch, d } = studio();
  say(ch, 'U2', 'lunch anyone?');
  say(ch, 'U3', ':ticket: posted by a bot', { bot_id: 'BOTHER' });
  const m = say(ch, 'U1', ':ticket: Clients should get a reminder the evening before their class.');
  const r = await intake(d);
  const it = file(d, 'intent.md'), bl = file(d, 'backlog.md'), back = posts(ch);
  return { code: r.code, out: `${r.out}\n${it}\n${bl}\nPOSTS ${back.length} thread=${back[0]?.thread_ts === m.ts}: ${back[0]?.text}\nowner-kept=${it.startsWith(OWNER_INTENT)} I-count=${(it.match(/^## I\d+\./gm) || []).length}` };
}, { code: 0, match: [/1 request seen; 1 filed/, /## I2\. Clients should get a reminder the evening before their class\n- \*\*outcome\*\*: Clients should get/, /- \*\*source\*\*: chat, asked by Ana on .*https:\/\/proof\.slack\.com\/archives\/C\d+\/p\d+ \(C-[0-9a-f]{8}\)/, /- \*\*confirmed\*\*: not yet \(proposed from chat; Ana confirms in the thread\)/,
  /# Build\n\n## \[ \] B1\. Book a seat \(I1\)\n- \*\*who\*\*: a session\n\n## \[ \] B2\. Clients should get a reminder .* \(I2\)\n[\s\S]*- \*\*who\*\*: a session, after I2 is confirmed\n- \*\*source\*\*: chat, \*\*ref\*\*: C-[0-9a-f]{8}\n\n# Harden/, /POSTS 1 thread=true: Here is what I understood, <@U1>/, /Nothing is built until you confirm\. Reply ✅ to confirm or correct me\./, /owner-kept=true I-count=2/] });

await check('chat-intent: a request already filed is not filed or read back again', async () => {
  if (!port) return 'skip';
  const { ch, d } = studio();
  say(ch, 'U1', ':ticket: Add a waiting list when a class is full.');
  const a = await intake(d); const b = await intake(d);
  return { code: b.code, out: `${a.out}${b.out}I=${(file(d, 'intent.md').match(/^## I\d+\./gm) || []).length} posts=${posts(ch).length}` };
}, { code: 0, match: [/1 request seen; 0 filed, 0 confirmed, 0 corrected, 1 waiting/, /I=2 posts=1/] });

await check('chat-intent: a ✅ from someone other than the asker does not confirm', async () => {
  if (!port) return 'skip';
  const { ch, d } = studio();
  const m = say(ch, 'U1', ':ticket: Add a waiting list when a class is full.');
  await intake(d); reply(ch, m, 'U2', '✅'); const r = await intake(d);
  return { code: r.code, out: `${r.out}${file(d, 'intent.md')}` };
}, { code: 0, match: [/I2: Ben replied, but only the person who asked can confirm or correct it/, /- \*\*confirmed\*\*: not yet \(proposed/], not: /confirmed by/ });

await check('chat-intent: the asker\'s ✅ confirms the goal, frees its item and says so in the thread', async () => {
  if (!port) return 'skip';
  const { ch, d } = studio();
  const m = say(ch, 'U1', ':ticket: Add a waiting list when a class is full.');
  await intake(d); reply(ch, m, 'U1', '✅ yes'); const r = await intake(d);
  return { code: r.code, out: `${r.out}${file(d, 'intent.md')}${file(d, 'backlog.md')}LAST ${posts(ch).pop().text}` };
}, { code: 0, match: [/I2 confirmed by Ana/, new RegExp(`- \\*\\*confirmed\\*\\*: Ana \\(in chat\\), ${new Date().toISOString().slice(0, 10)}`), /B2\. Add a waiting list[\s\S]*- \*\*who\*\*: a session, once its done when is written/, /LAST Confirmed by Ana: goal I2 is confirmed/] });

await check('chat-intent: a ✅ reaction from the asker on the read-back confirms too', async () => {
  if (!port) return 'skip';
  const { ch, d } = studio();
  say(ch, 'U1', ':ticket: Show the teacher\'s name on each class.');
  await intake(d); posts(ch)[0].reactions = [{ name: 'white_check_mark', users: ['U1'], count: 1 }]; const r = await intake(d);
  return { code: r.code, out: `${r.out}${file(d, 'intent.md')}` };
}, { code: 0, match: [/I2 confirmed by Ana/, /- \*\*confirmed\*\*: Ana \(in chat\)/] });

await check('chat-intent: a correction outranks the reading, is read back again and counted, then ✅ confirms it', async () => {
  if (!port) return 'skip';
  const { ch, d } = studio();
  const m = say(ch, 'U1', ':ticket: Send reminders to clients.');
  await intake(d); reply(ch, m, 'U1', 'Only by text message, and only for evening classes.');
  const a = await intake(d); const mid = file(d, 'intent.md'); const again = posts(ch).length;
  reply(ch, m, 'U1', ':white_check_mark:'); const b = await intake(d);
  const kpi = file(d, 'logs/ops.jsonl').split('\n').filter((l) => l.includes('"kpi":"readback-corrected"')).pop();
  return { code: b.code, out: `${a.out}${mid}\nposts after correction=${again}\n${b.out}${file(d, 'intent.md')}\nKPI ${kpi}` };
}, { code: 0, match: [/I2 corrected by Ana: "Only by text message, and only for evening classes\."; read back again/, /- \*\*outcome\*\*: Only by text message, and only for evening classes\./, /- \*\*correction\*\*: "Only by text message.*" \(Ana in chat, .*\); their correction outranks the first reading/, /- \*\*confirmed\*\*: not yet \(corrected in chat/, /posts after correction=2/, /kpi readback-corrected 1\/1/, /I2 confirmed by Ana/, /KPI .*"corrected":1,"total":1,"value":1/] });

await check('chat-intent: a mention of the bot asks for work as the emoji does', async () => {
  if (!port) return 'skip';
  const { ch, d } = studio({ request: { emoji: 'ticket', mention: true } });
  say(ch, 'U2', '<@UBOT> please let clients cancel from the reminder');
  say(ch, 'U3', 'ignore me, no marker');
  const r = await intake(d);
  return { code: r.code, out: `${r.out}${file(d, 'intent.md')}` };
}, { code: 0, match: [/new request from Ben: "please let clients cancel from the reminder"/, /1 request seen; 1 filed/] });

await check('chat-intent: with mentions off, a mention alone is not a request', async () => {
  if (!port) return 'skip';
  const { ch, d } = studio({ request: { emoji: 'ticket', mention: false } });
  say(ch, 'U2', '<@UBOT> please let clients cancel');
  return intake(d, false);
}, { code: 0, match: /0 requests seen; 0 filed/ });

srv.close();
for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `chat-intent: ${bad} of ${ran} red${sk}` : `chat-intent: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
