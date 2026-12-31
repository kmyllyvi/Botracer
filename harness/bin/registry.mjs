#!/usr/bin/env node
// Registry of costly sets (Watch, card `registry`). Some sets cost money or carry risk whenever a
// member exists: scheduled jobs, cloud resources, model endpoints, API keys. Each set is listed in
// harness/registry.json, every member with an owner and a purpose; this compares the list with what
// is really there and fails by name on a member that is live but unlisted (new), or listed but gone
// or past its review date (stale). It reports; it never creates or removes anything. Node only.
//   node harness/bin/registry.mjs            compare every set; print what disagrees (alerts no one)
//   node harness/bin/registry.mjs --alert    the same, and alert a person on each new fault
// harness/registry.json → sets: [{
//   name: "Scheduled jobs",
//   live: "a command that prints the members that exist now, one per line",
//   members: [{ name, owner, purpose, review: "YYYY-MM-DD" (optional: when the owner re-confirms it) }] }]
// A member's name must equal the line the live command prints for it (shape the command so it
// prints names only). Each run is logged to the run log (OPS_LOG, else harness/ops.json → log, else
// logs/ops.jsonl) as type "registry"; an alert goes to ALERT_WEBHOOK ({ text }, as alert.ts sends
// it), logged as type "alert", once a day per fault. No file, or no sets, is red.
//
// AI tool ids (QA, card `toolids`; H100, intake #35): a set with kind "tool-ids" lists every id the
// product's AI model can name in a tool call. An id the model supplies is not permission, so each says
// why it is safe:
//   { name: "AI tool ids", kind: "tool-ids", live: "a command that prints the tool list as JSON",
//     members: [{ name: "get_order.order_id", class: "scoped", reason, check: "assertOwnsOrder",
//                 handler: "src/tools.mjs#getOrder" }] }
// The script picks the id-shaped parameters from the tools' JSON schemas itself. class is scoped,
// delegated, admin-only or not-a-record; "scoped" is red once its check is no longer called in its
// handler (a file, or file#function). The call is found by reading the text, in languages with braces,
// Python and Ruby: it shows the check is called, not that it is right.
//   node harness/bin/registry.mjs --kind tool-ids    only the sets of that kind (for the push check)
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`registry: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const ops = readJson('harness/ops.json') || {};
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : path.resolve(ROOT, ops.log || 'logs/ops.jsonl');
const write = (e) => { mkdirSync(path.dirname(LOG), { recursive: true }); appendFileSync(LOG, `${JSON.stringify({ time: new Date().toISOString(), ...e })}\n`); };
const lines = () => (existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);
const now = Date.now(), DAY = 864e5;
const today = new Date(now).toISOString().slice(0, 10);

if (!existsSync(path.join(ROOT, 'harness/registry.json'))) die('no harness/registry.json: list each costly set (scheduled jobs, cloud resources, model endpoints, keys) with a command that prints what is live');
const reg = readJson('harness/registry.json');
if (!reg) die('harness/registry.json is not valid JSON');
const all = Array.isArray(reg.sets) ? reg.sets : [];
const kindAt = args.indexOf('--kind');
const kind = kindAt < 0 ? null : args[kindAt + 1];
const sets = kindAt < 0 ? all : all.filter((s) => s.kind === kind);
if (all.length && !sets.length) die(`harness/registry.json has no set of kind "${kind ?? ''}", so nothing was compared`);
if (!sets.length) die('harness/registry.json lists no sets: add each set that costs money or carries risk, with its members and a "live" command');

// --- AI tool ids ---------------------------------------------------------------------------------------
const CLASSES = ['scoped', 'delegated', 'admin-only', 'not-a-record'];
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const escaped = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// order_id, orderId, orderIDs, order-id, uuid: one of the name's words is an id word ("paid" is another word).
const WORDS = /(?:UU|GU)?IDs?(?=$|[^A-Za-z]|[A-Z][a-z])|[A-Z]+(?![a-z])|[A-Z]?[a-z]+/g;
const idShaped = (name) => (name.match(WORDS) || []).some((w) => /^(?:uu|gu)?ids?$/i.test(w));

// Every id-shaped parameter in a tool's schema, nested ones by path. Throws on a schema it can't follow.
function idsIn(schema, root, at, refs = []) {
  if (!isObject(schema)) return [];
  const found = [];
  const into = (s, where, r = refs) => found.push(...idsIn(s, root, where, r));
  if (typeof schema.$ref === 'string' && !refs.includes(schema.$ref)) {
    const target = schema.$ref.startsWith('#') ? schema.$ref.slice(1).split('/').slice(1).reduce((o, k) => o?.[decodeURIComponent(k).replace(/~1/g, '/').replace(/~0/g, '~')], root) : undefined;
    if (!isObject(target)) throw new Error(`"${at}" points to ${schema.$ref}, which is not in its schema`);
    into(target, at, [...refs, schema.$ref]);
  }
  for (const [name, s] of Object.entries(schema.properties || {})) {
    if (idShaped(name)) found.push(`${at}.${name}`);
    into(s, `${at}.${name}`);
  }
  for (const s of [schema.items, schema.prefixItems].flat()) into(s, `${at}[]`);
  for (const s of [schema.additionalProperties, ...Object.values(schema.patternProperties || {})]) into(s, `${at}.*`);
  for (const s of [schema.anyOf, schema.oneOf, schema.allOf, schema.then, schema.else].flat()) into(s, at);
  return found;
}
function toolIds(text) {
  let list;
  try { list = JSON.parse(text); } catch { throw new Error('its live command printed no JSON'); }
  if (isObject(list)) list = list.tools;
  if (!Array.isArray(list) || !list.length) throw new Error('its live command printed no tools (wanted { "tools": [...] } or a list)');
  return list.flatMap((t) => {
    const name = t?.name ?? t?.function?.name;
    if (!name) throw new Error('a tool has no name');
    const schema = t.inputSchema ?? t.input_schema ?? t.parameters ?? t.function?.parameters;
    if (!isObject(schema)) throw new Error(`tool "${name}" has no input schema (print an empty one when it takes nothing)`);
    return idsIn(schema, schema, name);
  });
}

// The code with comments, strings and regexes blanked, same length and lines, so a name in one is not a call.
function codeOnly(src, file) {
  const hash = /\.(py|rb|php|sh)$/.test(file), slash = !/\.(py|rb|sh)$/.test(file), script = /\.[cm]?[jt]sx?$/.test(file);
  let out = '', i = 0;
  const blank = (to) => { out += src.slice(i, to).replace(/[^\n]/g, ' '); i = to; };
  const after = (mark, from) => { const e = src.indexOf(mark, from); return e < 0 ? src.length : e + mark.length; };
  const lineEnd = () => { const e = src.indexOf('\n', i); return e < 0 ? src.length : e; };
  const template = (from) => {   // past a `...`, with any ${ ... } inside it
    let j = from + 1;
    while (j < src.length && src[j] !== '`') {
      if (src[j] === '\\') j += 2;
      else if (src.startsWith('${', j)) {
        let depth = 1; j += 2;
        while (j < src.length && depth) { if (src[j] === '`') { j = template(j); continue; } if (src[j] === '{') depth++; if (src[j] === '}') depth--; j++; }
      } else j++;
    }
    return Math.min(j + 1, src.length);
  };
  while (i < src.length) {
    const c = src[i], two = src.slice(i, i + 2), three = src.slice(i, i + 3);
    if ((slash && two === '//') || (hash && c === '#')) blank(lineEnd());
    else if (slash && two === '/*') blank(after('*/', i + 2));
    else if (three === '"""' || (three === "'''" && !slash)) blank(after(three, i + 3));
    else if (c === '`') blank(template(i));
    else if (c === '"' || c === "'") {
      const m = /^(["'])(?:\\[\s\S]|(?!\1)[^\\\n])*\1/.exec(src.slice(i, lineEnd() + 1));
      if (m) blank(i + m[0].length); else { out += ' '; i++; }   // an apostrophe in text, not a string
    } else if (script && c === '/' && /(?:^|[(,=:[!&|?{};+\n]|\breturn)\s*$/.test(out.slice(-80))) {
      const m = /^\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\/\w*/.exec(src.slice(i, lineEnd()));
      if (m) blank(i + m[0].length); else { out += c; i++; }
    } else { out += c; i++; }
  }
  return out;
}
const PAIR = { '(': ')', '[': ']', '{': '}' };
function closeOf(code, at) {   // just past the bracket that closes the one at `at`
  let depth = 0;
  for (let i = at; i < code.length; i++) { if (PAIR[code[i]]) depth++; else if (')]}'.includes(code[i]) && !--depth) return i + 1; }
  return code.length;
}
function expression(code, from) {   // the text of the expression that starts at `from`
  let i = from;
  for (; i < code.length; i++) {
    const c = code[i];
    if (PAIR[c]) { i = closeOf(code, i) - 1; continue; }
    if (';,)]}'.includes(c)) break;
    if (c === '\n' && /[\w$)\]}]\s*$/.test(code.slice(from, i)) && !/^\s*(?:[.?:&|+{]|=>)/.test(code.slice(i, i + 200))) break;
  }
  return code.slice(from, i);
}
function bodyAfter(code, from, declared) {   // the body after a parameter list, or null when this is only a call
  const next = code.slice(from).match(/^\s*(\{|=>|:|->|throws\b|where\b)?/)[1];
  if (!declared && !next) return null;
  let angle = 0;
  for (let i = from; i < code.length; i++) {
    const c = code[i];
    if (code.startsWith('=>', i)) return expression(code, i + 2);
    if (code.startsWith('->', i)) { i++; continue; }
    if (c === '<') angle++;
    else if (c === '>') angle--;
    else if (c === '{' && !angle && !/[:|&]\s*$/.test(code.slice(from, i))) return code.slice(i, closeOf(code, i));
    else if (PAIR[c]) i = closeOf(code, i) - 1;
    else if (c === '=' && declared) return expression(code, i + 1);
    else if (';,)]}'.includes(c) && !angle) return null;
    else if (c === '\n' && !angle && !/^\s*(?:\{|=>|:|->|throws\b|where\b)/.test(code.slice(i, i + 200))) return null;
  }
  return null;
}
// Every definition of `name` in the code: { at, body }.
function definitions(code, file, name) {
  const found = [], fields = [];
  for (const m of code.matchAll(new RegExp(`(?<![\\w$])${escaped(name)}(?![\\w$])`, 'g'))) {
    const at = m.index, end = at + name.length, before = code.slice(code.lastIndexOf('\n', at - 1) + 1, at);
    if (/\.(py|rb)$/.test(file)) {   // by indentation
      if (!/^\s*(?:async\s+)?def\s+(?:self\.)?$/.test(before)) continue;
      const indent = before.match(/^\s*/)[0].length, open = code.slice(end).match(/^\s*\(/);
      const lines = code.slice(open ? closeOf(code, end + open[0].length - 1) : end).split('\n');
      const stop = lines.findIndex((l, i) => i > 0 && l.trim() && l.match(/^\s*/)[0].length <= indent);
      found.push({ at, body: lines.slice(0, stop < 0 ? undefined : stop).join('\n') });
      continue;
    }
    const declared = /\b(?:function\s*\*?|func|fun|fn)\s*(?:\([^()]*\)\s*)?$/.test(before);
    const params = code.slice(end).match(/^\s*(?:<[^(){};]*>\s*)?\(/);
    if (params) {
      if (!declared && /(?:\.|\bnew|\breturn|\bawait)\s*$/.test(before)) continue;
      const body = bodyAfter(code, closeOf(code, end + params[0].length - 1), declared);
      if (body !== null) found.push({ at, body });
      continue;
    }
    if (/\.\s*$/.test(before) && !/\bexports\.\s*$/.test(before)) continue;
    const set = code.slice(end).match(/^\s*(?::[^=;,(){}]*)?=(?![=>])/);
    if (set) { found.push({ at, body: expression(code, end + set[0].length) }); continue; }
    const field = code.slice(end).match(/^\s*:/);
    if (field) fields.push({ at, body: expression(code, end + field[0].length) });
  }
  return found.length ? found : fields;   // `getOrder: getOrder` in a tool table is not the function itself
}
const calls = (body, file, check) => {
  const own = new Set(definitions(body, file, check).map((d) => d.at));
  return [...body.matchAll(new RegExp(`(?<![\\w$])${escaped(check)}\\s*(?:\\?\\.\\s*)?(?:<[^(){};]*>\\s*)?\\(`, 'g'))]
    .some((m) => !own.has(m.index) && !/\b(?:function\s*\*?|func|fun|fn|def)\s*$/.test(body.slice(0, m.index)));
};
// Why a scoped parameter's check can't be relied on, or null.
function scopeFault(m) {
  const check = String(m.check || '').trim(), handler = String(m.handler || '').trim();
  if (!check) return 'is scoped but names no check: write the function that decides whether this user may touch the record';
  if (!handler) return 'is scoped but names no handler: write the file, or file#function, where its check is called';
  const [file, fn] = handler.split('#');
  let code;
  try { code = codeOnly(readFileSync(path.join(ROOT, file), 'utf8'), file); } catch { return `is scoped, but its handler ${file} can't be read: point it at where the tool is handled now`; }
  const bodies = fn ? definitions(code, file, fn).map((d) => d.body) : [code];
  if (!bodies.length) return `is scoped, but ${file} has no function ${fn}: point its handler at where the tool is handled now`;
  if (!bodies.every((b) => calls(b, file, check))) return `is scoped by ${check}, but ${handler} no longer calls it: put the check back, or classify the id again`;
  return null;
}

// --- Every set -----------------------------------------------------------------------------------------
const faults = [], fine = [];
for (const [i, s] of sets.entries()) {
  const set = s.name || `set ${i + 1}`;
  const fault = (key, text) => faults.push({ key: `${set}:${key}`, text });
  const members = Array.isArray(s.members) ? s.members : [];
  const ids = s.kind === 'tool-ids';
  if (s.kind && !ids) { fault('kind', `${set}: kind "${s.kind}" is not one this script knows (tool-ids, or leave it out)`); continue; }
  if (!s.live) { fault('live', `${set}: no "live" command, so nothing is compared: add a command that prints the members that exist now`); continue; }
  const p = spawnSync(s.live, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: Number(s.timeoutMs) || 60000, maxBuffer: 64 * 1024 * 1024 });
  if (p.status !== 0) {
    fault('live', `${set}: its live command failed (${p.error ? p.error.code : `exit ${p.status}`}): ${`${p.stderr || p.stdout || ''}`.trim().split('\n').slice(-2).join(' / ').slice(0, 200)}`);
    continue;
  }
  let live;
  try { live = [...new Set(ids ? toolIds(p.stdout) : p.stdout.split('\n').map((l) => l.trim()).filter(Boolean))]; }
  catch (e) { fault('live', `${set}: the tool list can't be read, so nothing is compared: ${e.message}`); continue; }
  const listed = new Set(members.map((m) => String(m.name || '').trim()));
  for (const n of live) if (!listed.has(n)) fault(`new:${n}`, ids
    ? `${set}: NEW "${n}" is an id the AI can name that nobody has classified: add it with a class (${CLASSES.join(', ')}) and a reason`
    : `${set}: NEW "${n}" is live but not listed: add it with an owner and a purpose, or remove it`);
  const met = new Set();
  for (const m of members) {
    const n = String(m.name || '').trim();
    if (!n) { fault('noname', `${set}: a listed member has no name`); continue; }
    if (ids) {
      if (met.has(n)) { fault(`twice:${n}`, `${set}: "${n}" is listed twice: keep one entry`); continue; }
      met.add(n);
      if (!live.includes(n)) { fault(`gone:${n}`, `${set}: STALE "${n}" is listed but no tool has it any more: take it off the list`); continue; }
      if (!CLASSES.includes(m.class)) fault(`class:${n}`, `${set}: "${n}" has no valid class: write one of ${CLASSES.join(', ')}`);
      if (!String(m.reason || '').trim()) fault(`reason:${n}`, `${set}: "${n}" has no reason: write why that class is right`);
      const why = m.class === 'scoped' && scopeFault(m);
      if (why) fault(`scope:${n}`, `${set}: "${n}" ${why}`);
    } else {
      if (!live.includes(n)) fault(`gone:${n}`, `${set}: STALE "${n}" is listed but no longer live: take it off the list, or find out why it stopped`);
      if (!m.owner) fault(`owner:${n}`, `${set}: "${n}" has no owner: write who answers for it`);
      if (!m.purpose) fault(`purpose:${n}`, `${set}: "${n}" has no purpose: write what it is for`);
    }
    if (m.review && !Number.isFinite(Date.parse(m.review))) fault(`review:${n}`, `${set}: "${n}" has a review date that is not a date ("${m.review}")`);
    else if (m.review && m.review < today) fault(`review:${n}`, `${set}: STALE "${n}" was due for review on ${m.review}: ${m.owner || 'its owner'} confirms it is still needed and writes the next date`);
  }
  fine.push(`${set} ${live.length} live, ${members.length} listed`);
}
write({ type: 'registry', ok: !faults.length, faults: faults.map((f) => f.key) });

if (!faults.length) { say(`all match: ${fine.join('; ')}`); process.exit(0); }
for (const f of faults) say(`ALERT ${f.text}`);
if (!args.includes('--alert')) die(`${faults.length} fault${faults.length === 1 ? '' : 's'}; dry run, no one alerted (--alert sends them)`);

// Alert: once a day per fault, through the owner's route; always logged so the weekly report counts it.
const seen = lines();
const fresh = faults.filter((f) => !seen.some((e) => e.type === 'alert' && e.key === `registry:${f.key}` && now - Date.parse(e.time) < DAY));
let sent = 0;
for (const f of fresh) {
  let delivered = false;
  if (process.env.ALERT_WEBHOOK) {
    try { delivered = (await fetch(process.env.ALERT_WEBHOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: `Registry: ${f.text}` }) })).ok; } catch { delivered = false; }
  } else console.error(`registry: not delivered to a person (no ALERT_WEBHOOK): ${f.text}`);
  write({ type: 'alert', level: 'error', step: 'registry', message: f.text, key: `registry:${f.key}`, delivered });
  if (delivered) sent++;
}
die(`${faults.length} fault${faults.length === 1 ? '' : 's'}; ${fresh.length} alerted (${sent} delivered), ${faults.length - fresh.length} already alerted today`);
