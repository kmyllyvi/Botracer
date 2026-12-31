#!/usr/bin/env node
// Chat intake and approvals (Intake module, Slack card: parts `chat-intent` and `chat-approval`;
// INSTALL.md G8 and G3 row D). Over Slack's Web API. Shipped to installs as it is; Node only.
//   node harness/bin/chat.mjs --intake             read requests and thread replies; print what it would do (a dry run)
//   node harness/bin/chat.mjs --intake --write     the same, and do it: a new request becomes a proposed intent entry and
//                                                  a backlog item, and the reading goes back to its thread; a reply ✅
//                                                  from the asker confirms the entry, any other reply from them corrects it
//   node harness/bin/chat.mjs --ask <id> "<question>" [--approver <user id>]   post an approval request to the approver
//   node harness/bin/chat.mjs --check <id>         read that thread: exit 0 only when the named approver wrote an approve
//                                                  word after the ask; record the answer in harness/DECISIONS.md
// Settings: harness/connections.json → chat: {
//   kind: "slack", channel: "C…"                  where the team asks for work
//   request: { emoji: "ticket", mention: true }    a top-level message asks for work when it carries :ticket: (typed or
//                                                  as a reaction) or mentions the bot
//   confirmers: ["U…"]                             who may confirm or correct besides the person who asked
//   approvals: "C…"                                where approvals are asked (a channel or a direct message; default channel)
//   approvers: { "<id>": "U…" }, approver: "U…"   the named approver: by decision id, then the id's part before the
//                                                  first "-" (S2 for S2-refund-41), then the default
//   lookbackDays: 14, apiUrl: "https://slack.com/api" }   SLACK_API_URL overrides apiUrl (a local proof)
// The token is read from SLACK_BOT_TOKEN by name and never printed or written (bot scopes: channels:history, chat:write,
// users:read; groups:history or im:history for a private or direct approvals channel). Goals go to intent.md and items to
// the backlog where harness/choices.json names them (else intent.md / backlog.md at the root, then under harness/); a key
// C-<hash of the message> in both is the dedup. Nothing is built from a request until the asker confirms it: its backlog
// item waits on the confirmation. Every step is logged to the run log (OPS_LOG, else harness/ops.json → log, else
// logs/ops.jsonl) as type "chat", with the KPIs { type: "kpi", kpi: "readback-corrected" | "decisions-open", value }.
// No chat settings, no token, or no channel is red.
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { where as backlogWhere } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`chat: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const read = (f) => (f && existsSync(path.join(ROOT, f)) ? readFileSync(path.join(ROOT, f), 'utf8') : null);
const today = () => new Date().toISOString().slice(0, 10);
const flag = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };

const cfg = readJson('harness/connections.json')?.chat;
if (!cfg) die('no chat settings: add "chat" to harness/connections.json (the channel where the team asks for work; INSTALL.md G8)');
if ((cfg.kind || 'slack') !== 'slack') die(`chat kind "${cfg.kind}" has no adapter yet; only slack is built`);
const TOKEN = process.env.SLACK_BOT_TOKEN;
if (!TOKEN) die('SLACK_BOT_TOKEN is not set: a person sets the bot token in the environment (it is never written in a file)');
const API = (process.env.SLACK_API_URL || cfg.apiUrl || 'https://slack.com/api').replace(/\/$/, '');

const ops = readJson('harness/ops.json') || {};
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : path.resolve(ROOT, ops.log || 'logs/ops.jsonl');
const log = (e) => { mkdirSync(path.dirname(LOG), { recursive: true }); appendFileSync(LOG, `${JSON.stringify({ time: new Date().toISOString(), type: 'chat', ...e })}\n`); };
const logLines = () => (existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);

// ── Slack's Web API ─────────────────────────────────────────────────────────────
const HINT = {
  not_authed: 'SLACK_BOT_TOKEN is missing or wrong', invalid_auth: 'SLACK_BOT_TOKEN is not a valid token', token_revoked: 'the token was revoked; make a new one',
  not_in_channel: 'invite the bot to the channel', channel_not_found: 'the channel id in harness/connections.json → chat is wrong, or the bot cannot see it',
};
async function slack(method, params = {}, post = false) {
  let res;
  for (let attempt = 0; ; attempt++) {
    const url = new URL(`${API}/${method}`);
    const opt = { headers: { authorization: `Bearer ${TOKEN}` }, signal: AbortSignal.timeout(15000) };
    if (post) Object.assign(opt, { method: 'POST', body: JSON.stringify(params), headers: { ...opt.headers, 'content-type': 'application/json; charset=utf-8' } });
    else for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v));
    try { res = await fetch(url, opt); } catch (e) { die(`Slack did not answer ${method} (${e.cause?.code || e.name})`); }
    if (res.status === 429 && attempt < 2) { await new Promise((ok) => setTimeout(ok, Math.min(Number(res.headers.get('retry-after')) || 1, 30) * 1000)); continue; }
    break;
  }
  const body = await res.json().catch(() => null);
  if (!body?.ok) {
    const e = body?.error || `HTTP ${res.status}`;
    die(`Slack refused ${method}: ${e}${HINT[e] ? ` (${HINT[e]})` : e === 'missing_scope' ? ` (the bot needs the ${body.needed} scope)` : ''}`);
  }
  return body;
}
async function pages(method, params, key = 'messages') {
  const all = []; let cursor;
  for (let i = 0; i < 20; i++) {
    const b = await slack(method, { ...params, limit: 200, cursor });
    all.push(...(b[key] || []));
    cursor = b.response_metadata?.next_cursor;
    if (!b.has_more || !cursor) break;
  }
  return all;
}
const names = new Map();
async function nameOf(user) {
  if (!user) return 'someone';
  if (!names.has(user)) {
    let n = user;
    try {
      const r = await fetch(`${API}/users.info?user=${encodeURIComponent(user)}`, { headers: { authorization: `Bearer ${TOKEN}` }, signal: AbortSignal.timeout(15000) }).then((x) => x.json());
      if (r?.ok) n = r.user?.profile?.display_name || r.user?.real_name || r.user?.profile?.real_name || r.user?.name || user;
    } catch { /* the id stands in for the name */ }
    names.set(user, n);
  }
  return names.get(user);
}
const link = async (channel, ts) => (await slack('chat.getPermalink', { channel, message_ts: ts })).permalink;
const post = (channel, text, thread) => slack('chat.postMessage', { channel, text, ...(thread ? { thread_ts: thread } : {}), unfurl_links: false }, true);
const tsNum = (ts) => Number(ts) || 0;
const isBot = (m, bot) => Boolean(m.bot_id || m.subtype === 'bot_message' || (bot && m.user === bot));

// ── The owner's files ───────────────────────────────────────────────────────────
const files = readJson('harness/choices.json')?.modules?.intake?.backlog?.files || {};
const INTENT = [files.intent, 'intent.md', 'harness/intent.md'].find((f) => f && existsSync(path.join(ROOT, f)));
const BACKLOG = backlogWhere(ROOT, files.backlog);
const DECISIONS = 'harness/DECISIONS.md';
const save = (f, text) => writeFileSync(path.join(ROOT, f), text);
// The block of an entry: from its heading to the next heading of the same or a higher level.
function block(text, re) {
  const m = re.exec(text); if (!m) return null;
  const level = /^#+/.exec(m[0])[0].length;
  const rest = text.slice(m.index + m[0].length);
  const end = new RegExp(`^#{1,${level}}\\s`, 'm').exec(rest);
  return { start: m.index, end: m.index + m[0].length + (end ? end.index : rest.length), head: m[0] };
}
const setField = (body, k, v) => (new RegExp(`^- \\*\\*${k}\\*\\*:.*$`, 'm').test(body)
  ? body.replace(new RegExp(`^- \\*\\*${k}\\*\\*:.*$`, 'm'), `- **${k}**: ${v}`) : `${body.replace(/\s*$/, '')}\n- **${k}**: ${v}\n`);
const next = (text, letter) => 1 + Math.max(0, ...[...(text || '').matchAll(new RegExp(`^#{2,3}\\s+(?:\\[[ x]\\]\\s+)?${letter}(\\d+)\\.`, 'gm'))].map((m) => Number(m[1])));

// ════ Intake ════════════════════════════════════════════════════════════════════
async function intake() {
  const write = args.includes('--write');
  if (!cfg.channel) die('no channel: set chat.channel in harness/connections.json to the channel where the team asks for work');
  if (!INTENT) die('no intent.md to draft goals in (or the path in harness/choices.json): tick Intent and backlog first');
  if (!BACKLOG) die('no backlog file to file items in (backlog.md, or the path in harness/choices.json): tick Backlog first');
  const bot = (await slack('auth.test')).user_id;
  const req = cfg.request || {};
  const emoji = String(req.emoji ?? 'ticket').replace(/:/g, ''), mention = req.mention !== false;
  const marked = (m) => (emoji && (m.text?.includes(`:${emoji}:`) || (m.reactions || []).some((r) => r.name === emoji)))
    || (mention && bot && m.text?.includes(`<@${bot}>`));
  const clean = (t) => String(t || '').replace(/<@[A-Z0-9]+>/g, '').replace(new RegExp(`:${emoji}:`, 'g'), '')
    .replace(/<(https?:[^|>]+)\|([^>]+)>/g, '$2').replace(/<(https?:[^>]+)>/g, '$1').replace(/\s+/g, ' ').trim();
  const confirms = (t) => /✅|✔️|:white_check_mark:|:heavy_check_mark:/.test(t || '') || /^\s*(yes,?\s*)?confirm(ed)?\s*[.!]?\s*$/i.test(t || '');
  const oldest = (Date.now() - (Number(cfg.lookbackDays) || 14) * 864e5) / 1000;
  const keyOf = (ts) => `C-${createHash('sha1').update(`${cfg.channel}\n${ts}`).digest('hex').slice(0, 8)}`;
  const stamp = `${today()}`;
  let intent = read(INTENT), backlog = read(BACKLOG);
  const done = { filed: 0, confirmed: 0, corrected: 0, waiting: 0 };

  // 1. New requests: top-level messages from people that carry the marker and aren't filed yet.
  const history = await pages('conversations.history', { channel: cfg.channel, oldest: oldest.toFixed(6) });
  const asks = history.filter((m) => !isBot(m, bot) && !m.subtype && (!m.thread_ts || m.thread_ts === m.ts) && marked(m))
    .sort((a, b) => tsNum(a.ts) - tsNum(b.ts));
  for (const m of asks) {
    const key = keyOf(m.ts);
    if (intent.includes(key) || backlog.includes(key)) continue;
    const text = clean(m.text);
    if (!text) continue;
    const who = await nameOf(m.user);
    const title = text.split(/(?<=[.!?])\s/)[0].split(' ').slice(0, 10).join(' ').replace(/[.!?,;:]+$/, '').slice(0, 80);
    const iN = `I${next(intent, 'I')}`, bN = `B${next(backlog, 'B')}`;
    say(`new request from ${who}: "${text}" → ${iN} (proposed) and ${bN}${write ? '' : ' (dry run: nothing written or posted)'}`);
    if (!write) { intent += `\n## ${iN}. x\n`; backlog += `\n## [ ] ${bN}. x\n`; continue; } // keep the numbering right for the next one
    const url = await link(cfg.channel, m.ts);
    intent = `${intent.replace(/\s*$/, '\n')}\n## ${iN}. ${title}\n- **outcome**: ${text}\n- **done when**: to ask (shaped with ${who} before it is built)\n`
      + `- **source**: chat, asked by ${who} on ${stamp}, ${url} (${key})\n- **confirmed**: not yet (proposed from chat; ${who} confirms in the thread)\n`;
    const item = `## [ ] ${bN}. ${title} (${iN})\n- **why**: asked in chat by ${who} (${iN})\n- **done when**: ${iN}'s done when, once ${who} has confirmed it and it is shaped\n`
      + `- **who**: a session, after ${iN} is confirmed\n- **source**: chat, **ref**: ${key}\n`;
    const build = block(backlog, /^# Build\s*$/m);
    backlog = build ? `${backlog.slice(0, build.end).replace(/\s*$/, '\n')}\n${item}\n${backlog.slice(build.end)}` : `${backlog.replace(/\s*$/, '\n')}\n# Build\n\n${item}`;
    save(INTENT, intent); save(BACKLOG, backlog);
    await post(cfg.channel, `Here is what I understood, <@${m.user}>: *${title}*. ${text}\nI noted it as goal ${iN} (proposed) and backlog item ${bN}. Nothing is built until you confirm. Reply ✅ to confirm or correct me.`, m.ts);
    log({ event: 'filed', key, intent: iN, item: bN, channel: cfg.channel, ts: m.ts, user: m.user });
    done.filed++;
  }

  // 2. Replies to the read-backs: ✅ from the asker (or a confirmer) confirms; anything else they write corrects.
  const filed = new Map();
  for (const e of logLines().filter((x) => x.type === 'chat' && x.event === 'filed' && x.key)) filed.set(e.key, e);
  for (const f of filed.values()) {
    const ent = block(intent, new RegExp(`^#{2,3}\\s+${f.intent}\\.\\s.*$`, 'm'));
    if (!ent || !intent.slice(ent.start, ent.end).includes(f.key)) continue;
    const body = intent.slice(ent.start, ent.end);
    if (!/^- \*\*confirmed\*\*:\s*not yet/m.test(body)) continue;
    const thread = await pages('conversations.replies', { channel: f.channel, ts: f.ts });
    const backs = thread.filter((m) => m.ts !== f.ts && isBot(m, bot)).sort((a, b) => tsNum(a.ts) - tsNum(b.ts));
    const last = backs[backs.length - 1];
    if (!last) { done.waiting++; continue; }
    const may = new Set([f.user, ...(cfg.confirmers || [])]);
    const after = thread.filter((m) => tsNum(m.ts) > tsNum(last.ts) && !isBot(m, bot)).sort((a, b) => tsNum(a.ts) - tsNum(b.ts));
    for (const m of after.filter((x) => !may.has(x.user))) say(`${f.intent}: ${await nameOf(m.user)} replied, but only the person who asked can confirm or correct it`);
    const theirs = after.filter((m) => may.has(m.user));
    const corrections = theirs.filter((m) => !confirms(m.text)).map((m) => clean(m.text)).filter(Boolean);
    const ticked = theirs.find((m) => confirms(m.text)) || ((last.reactions || []).some((r) => /^(white_check_mark|heavy_check_mark)$/.test(r.name) && (r.users || []).some((u) => may.has(u))) && { user: (last.reactions.find((r) => (r.users || []).some((u) => may.has(u))).users || []).find((u) => may.has(u)) });
    if (corrections.length) {
      const by = await nameOf(theirs.find((m) => !confirms(m.text)).user), fix = corrections.join(' ');
      say(`${f.intent} corrected by ${by}: "${fix}"${write ? '; read back again' : ' (dry run)'}`);
      done.corrected++;
      if (!write) continue;
      let b = setField(body, 'outcome', fix);
      b = setField(b, 'correction', `"${fix}" (${by} in chat, ${stamp}); their correction outranks the first reading`);
      b = setField(b, 'confirmed', `not yet (corrected in chat on ${stamp}; read back again)`);
      intent = intent.slice(0, ent.start) + b.replace(/\s*$/, '\n') + (intent.slice(ent.end) ? `\n${intent.slice(ent.end).replace(/^\s*/, '')}` : '');
      save(INTENT, intent);
      await post(f.channel, `Thanks <@${f.user}>, corrected. Now I understand: ${fix}\nReply ✅ to confirm or correct me again.`, f.ts);
      log({ event: 'corrected', key: f.key, intent: f.intent, by: theirs.find((m) => !confirms(m.text)).user });
    } else if (ticked) {
      const by = await nameOf(ticked.user);
      say(`${f.intent} confirmed by ${by}${write ? '' : ' (dry run)'}`);
      done.confirmed++;
      if (!write) continue;
      const b = setField(body, 'confirmed', `${by} (in chat), ${stamp}`);
      intent = intent.slice(0, ent.start) + b.replace(/\s*$/, '\n') + (intent.slice(ent.end) ? `\n${intent.slice(ent.end).replace(/^\s*/, '')}` : '');
      save(INTENT, intent);
      const it = block(backlog, new RegExp(`^#{2,3}\\s+\\[[ x]\\]\\s+${f.item}\\.\\s.*$`, 'm'));
      if (it) { backlog = backlog.slice(0, it.start) + backlog.slice(it.start, it.end).replace(/^- \*\*who\*\*:.*$/m, '- **who**: a session, once its done when is written') + backlog.slice(it.end); save(BACKLOG, backlog); }
      await post(f.channel, `Confirmed by ${by}: goal ${f.intent} is confirmed, and ${f.item} can be built once its done when is written.`, f.ts);
      log({ event: 'confirmed', key: f.key, intent: f.intent, by: ticked.user });
    } else done.waiting++;
  }

  // KPI: how often the first reading was corrected (requests corrected at least once, of those read back).
  const all = logLines().filter((x) => x.type === 'chat');
  const total = new Set(all.filter((x) => x.event === 'filed').map((x) => x.key)).size;
  const corr = new Set(all.filter((x) => x.event === 'corrected').map((x) => x.key)).size;
  if (write && total) log({ type: 'kpi', kpi: 'readback-corrected', corrected: corr, total, value: Math.round((corr / total) * 100) / 100 });
  say(`kpi readback-corrected ${corr}/${total}`);
  say(`${asks.length} request${asks.length === 1 ? '' : 's'} seen; ${done.filed} filed, ${done.confirmed} confirmed, ${done.corrected} corrected, ${done.waiting} waiting for the asker${write ? '' : '; dry run (--write does it)'}`);
}

// ════ Approvals ═════════════════════════════════════════════════════════════════
const APPROVE = /\b(approve|approved|approving)\b/i;
const NEG = /\b(not|don't|dont|do not|never|no|can't|cannot|won't)\b[^.!?\n]{0,20}\bapprov/i;
const DENY = /\b(deny|denied|reject|rejected|refuse|refused|decline|declined)\b/i;
const verdict = (t) => (DENY.test(t || '') || NEG.test(t || '') ? 'denied' : APPROVE.test(t || '') ? 'approved' : null);
const approverOf = (id) => flag('--approver') || cfg.approvers?.[id] || cfg.approvers?.[id.split('-')[0]] || cfg.approver;
const heading = (id) => `## ${id}: approval asked in chat`;
function record(id, fields) {
  let text = read(DECISIONS) || '# Decisions\n\n> The owner\'s decisions. An entry whose Decision is "not decided" is open.\n';
  const b = block(text, new RegExp(`^${heading(id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'm'));
  let body = b ? text.slice(b.start, b.end) : `${heading(id)}\n`;
  for (const [k, v] of Object.entries(fields)) {
    body = new RegExp(`^- \\*\\*${k}:\\*\\*.*$`, 'm').test(body) ? body.replace(new RegExp(`^- \\*\\*${k}:\\*\\*.*$`, 'm'), `- **${k}:** ${v}`) : `${body.replace(/\s*$/, '')}\n- **${k}:** ${v}\n`;
  }
  text = b ? text.slice(0, b.start) + body.replace(/\s*$/, '\n') + (text.slice(b.end) ? `\n${text.slice(b.end).replace(/^\s*/, '')}` : '') : `${text.replace(/\s*$/, '\n')}\n${body}`;
  mkdirSync(path.join(ROOT, 'harness'), { recursive: true });
  save(DECISIONS, text);
}
function decisionsOpen() {
  const d = read(DECISIONS) || '';
  const open = d.split(/^## /m).slice(1).filter((e) => /\*\*Decision:\*\*\s*(not decided|$)/im.test(e)
    || (/accept the risk/i.test(e) && !/\*\*Revisit:\*\*\s*\d{4}-\d{2}-\d{2}/.test(e)));
  log({ type: 'kpi', kpi: 'decisions-open', value: open.length });
  say(`kpi decisions-open ${open.length}`);
}
const idArg = (v, f) => { if (!/^[\w.-]+$/.test(v || '')) die(`${f} needs a decision id, e.g. ${f} S2-refund-41`); return v; };

async function ask(id) {
  const question = args[args.indexOf('--ask') + 2];
  if (!question || question.startsWith('--')) die('say what is to be approved: --ask <id> "<question>"');
  const approver = approverOf(id);
  if (!approver) die(`no approver named for ${id}: set chat.approvers["${id}"] or chat.approver in harness/connections.json, or pass --approver <user id>`);
  const channel = cfg.approvals || cfg.channel;
  if (!channel) die('no channel: set chat.approvals (or chat.channel) in harness/connections.json');
  await slack('auth.test');
  const r = await post(channel, `<@${approver}>, your approval is needed: ${question}\nReply *approve* to go ahead or *deny* to stop it. Only your answer counts.`);
  const url = await link(channel, r.ts), who = await nameOf(approver);
  log({ event: 'ask', id, channel, ts: r.ts, approver, question });
  record(id, { Question: question, Approver: `${who} (${approver})`, Asked: `${today()}, ${url}`, Decision: 'not decided', By: '-' });
  say(`asked ${who} to approve ${id}; waiting for their answer in the thread (${url})`);
  decisionsOpen();
}

async function check(id) {
  const a = logLines().filter((e) => e.type === 'chat' && e.event === 'ask' && e.id === id).pop();
  if (!a) die(`no approval was asked for ${id}: ask first (chat.mjs --ask ${id} "<question>")`);
  await slack('auth.test');
  const who = await nameOf(a.approver);
  const thread = await pages('conversations.replies', { channel: a.channel, ts: a.ts });
  const after = thread.filter((m) => tsNum(m.ts) > tsNum(a.ts) && !isBot(m)).sort((x, y) => tsNum(x.ts) - tsNum(y.ts));
  for (const m of after.filter((x) => x.user !== a.approver && verdict(x.text))) say(`${await nameOf(m.user)} answered "${verdict(m.text)}", but only ${who} can decide this; it does not count`);
  const last = after.filter((m) => m.user === a.approver && verdict(m.text)).pop();
  const result = last ? verdict(last.text) : 'waiting';
  log({ event: 'check', id, result, by: last?.user });
  if (result === 'approved') {
    record(id, { Decision: 'approved', By: `${who}, ${new Date(tsNum(last.ts) * 1000).toISOString().slice(0, 10)}, in chat ("${String(last.text).slice(0, 80)}")` });
    say(`${id} approved by ${who}`); decisionsOpen(); process.exit(0);
  }
  if (result === 'denied') {
    record(id, { Decision: 'denied', By: `${who}, ${new Date(tsNum(last.ts) * 1000).toISOString().slice(0, 10)}, in chat ("${String(last.text).slice(0, 80)}")` });
    decisionsOpen(); die(`${id} was denied by ${who}: do not go ahead`);
  }
  decisionsOpen();
  die(`${id} is not approved yet: waiting for ${who} to answer in the thread`);
}

if (args.includes('--intake')) await intake();
else if (args.includes('--ask')) await ask(idArg(flag('--ask'), '--ask'));
else if (args.includes('--check')) await check(idArg(flag('--check'), '--check'));
else die('say what to do: --intake [--write], --ask <id> "<question>", or --check <id>');
