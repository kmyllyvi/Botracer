#!/usr/bin/env node
// Proof for the part `chat-approval` (Intake, Slack card): chat.mjs --ask and --check. Each case builds a throw-away
// repo in a temp folder (real files, real child processes) and runs the shipped copy from
// template/harness/bin/ there as an install would, against a local HTTP server that speaks Slack's Web API
// JSON (auth.test, conversations.history, conversations.replies, chat.postMessage, chat.getPermalink,
// users.info). The live Slack is proven later, at a client.
//   node harness/test/parts/chat-approval.mjs [filter]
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

const DECISIONS_OWNER = '# Decisions\n\n## S2 refunds: row D approval\n- **Step:** S2, refunds (money), unattended\n- **Decision:** add the control\n- **By:** Ana, 2026-11-20\n';
let n = 0;
const shop = (chat = {}) => { const ch = `D${++n}`; return { ch, d: repo({ 'harness/connections.json': { connections: [], chat: { kind: 'slack', channel: 'CREQ', approvals: ch, approvers: { S2: 'U1' }, ...chat } }, 'harness/ops.json': { log: 'logs/ops.jsonl' }, 'harness/DECISIONS.md': DECISIONS_OWNER }) }; };
const ask = (d, id = 'S2-refund-41', q = 'Refund 120 EUR to the client of booking 41?', extra = []) => script('chat.mjs', d, ['--ask', id, q, ...extra], env);
const chk = (d, id = 'S2-refund-41') => script('chat.mjs', d, ['--check', id], env);
const asked = (ch) => posts(ch).filter((m) => !m.thread_ts).pop();
const entry = (d) => (file(d, 'harness/DECISIONS.md').split(/^## /m).find((e) => e.startsWith('S2-refund-41')) || '(none)');

// ── No port needed ───────────────────────────────────────────────────────────
await check('chat-approval: --check with no ask before it is red', () => script('chat.mjs', shop().d, ['--check', 'S2-refund-41'], { SLACK_BOT_TOKEN: 'x' }), { code: 1, match: /no approval was asked for S2-refund-41: ask first/ });
await check('chat-approval: --ask with no named approver is red, saying where to name one', () => script('chat.mjs', shop({ approvers: {} }).d, ['--ask', 'S7-x', 'Delete the old accounts?'], { SLACK_BOT_TOKEN: 'x' }), { code: 1, match: /no approver named for S7-x: set chat.approvers\["S7-x"\] or chat.approver/ });
await check('chat-approval: --ask with no question is red', () => script('chat.mjs', shop().d, ['--ask', 'S2-refund-41'], { SLACK_BOT_TOKEN: 'x' }), { code: 1, match: /say what is to be approved/ });

// ── Against the local Slack ──────────────────────────────────────────────────
await check('chat-approval: --ask posts to the approver by name and records an open decision', async () => {
  if (!port) return 'skip';
  const { ch, d } = shop();
  const r = await ask(d);
  return { code: r.code, out: `${r.out}POST ${asked(ch)?.text}\nOWNER-KEPT ${file(d, 'harness/DECISIONS.md').startsWith(DECISIONS_OWNER)}\n${entry(d)}` };
}, { code: 0, match: [/asked Ana to approve S2-refund-41/, /POST <@U1>, your approval is needed: Refund 120 EUR to the client of booking 41\?\nReply \*approve\*/, /OWNER-KEPT true/, /- \*\*Approver:\*\* Ana \(U1\)/, /- \*\*Asked:\*\* \d{4}-\d{2}-\d{2}, https:\/\/proof\.slack\.com\/archives\/D\d+\/p\d+/, /- \*\*Decision:\*\* not decided/, /kpi decisions-open 1/] });

await check('chat-approval: no answer yet is not approved', async () => {
  if (!port) return 'skip';
  const { d } = shop(); await ask(d); return chk(d);
}, { code: 1, match: /S2-refund-41 is not approved yet: waiting for Ana to answer in the thread/ });

await check('chat-approval: anyone else\'s approve does not count', async () => {
  if (!port) return 'skip';
  const { ch, d } = shop(); await ask(d); reply(ch, asked(ch), 'U2', 'approve, go ahead'); const r = await chk(d);
  return { code: r.code, out: `${r.out}${entry(d)}` };
}, { code: 1, match: [/Ben answered "approved", but only Ana can decide this; it does not count/, /waiting for Ana/, /- \*\*Decision:\*\* not decided/] });

await check('chat-approval: the named approver\'s approve passes the check and is recorded', async () => {
  if (!port) return 'skip';
  const { ch, d } = shop(); await ask(d); reply(ch, asked(ch), 'U2', 'looks fine to me'); reply(ch, asked(ch), 'U1', 'Approved.'); const r = await chk(d);
  const kpi = file(d, 'logs/ops.jsonl').split('\n').filter((l) => l.includes('"kpi":"decisions-open"')).pop();
  return { code: r.code, out: `${r.out}${entry(d)}KPI ${kpi}` };
}, { code: 0, match: [/S2-refund-41 approved by Ana/, /- \*\*Decision:\*\* approved/, /- \*\*By:\*\* Ana, \d{4}-\d{2}-\d{2}, in chat \("Approved\."\)/, /kpi decisions-open 0/, /KPI .*"value":0/] });

await check('chat-approval: a ✅ or "ok" is not an explicit approve word', async () => {
  if (!port) return 'skip';
  const { ch, d } = shop(); await ask(d); reply(ch, asked(ch), 'U1', '✅'); reply(ch, asked(ch), 'U1', 'ok'); return chk(d);
}, { code: 1, match: /not approved yet: waiting for Ana/ });

await check('chat-approval: "I don\'t approve" is a refusal, not an approval', async () => {
  if (!port) return 'skip';
  const { ch, d } = shop(); await ask(d); reply(ch, asked(ch), 'U1', "I don't approve this one"); const r = await chk(d);
  return { code: r.code, out: `${r.out}${entry(d)}` };
}, { code: 1, match: [/S2-refund-41 was denied by Ana: do not go ahead/, /- \*\*Decision:\*\* denied/] });

await check('chat-approval: the approver\'s latest word wins (approve, then deny)', async () => {
  if (!port) return 'skip';
  const { ch, d } = shop(); await ask(d); reply(ch, asked(ch), 'U1', 'approve'); reply(ch, asked(ch), 'U1', 'wait, deny that, wrong client'); return chk(d);
}, { code: 1, match: /was denied by Ana/ });

await check('chat-approval: an approve from before a new ask does not count for it', async () => {
  if (!port) return 'skip';
  const { ch, d } = shop(); await ask(d); reply(ch, asked(ch), 'U1', 'approve'); const a = await chk(d);
  await ask(d, 'S2-refund-41', 'Refund 240 EUR to the client of booking 41 (the amount changed)?'); const b = await chk(d);
  return { code: a.code === 0 ? b.code : `first check ${a.code}`, out: `${a.out}${b.out}${entry(d)}ENTRIES ${(file(d, 'harness/DECISIONS.md').match(/^## S2-refund-41/gm) || []).length}` };
}, { code: 1, match: [/approved by Ana/, /not approved yet: waiting for Ana/, /- \*\*Question:\*\* Refund 240 EUR/, /- \*\*Decision:\*\* not decided/, /ENTRIES 1/] });

await check('chat-approval: the approver is found by the step part of the id', async () => {
  if (!port) return 'skip';
  const { ch, d } = shop(); await ask(d, 'S2-refund-77', 'Refund 30 EUR for booking 77?'); reply(ch, asked(ch), 'U1', 'approve'); return chk(d, 'S2-refund-77');
}, { code: 0, match: /S2-refund-77 approved by Ana/ });

srv.close();
for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `chat-approval: ${bad} of ${ran} red${sk}` : `chat-approval: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
