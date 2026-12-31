#!/usr/bin/env node
// IN-9e, with Claude for real: does the installer chat know Botracer? node plugin/app/test/e2e-briefing.mjs [--only id,id] [--out file]
// Asks every case in chat-cases.json (owner questions, each with the facts a good answer must hold,
// confirmed by the PM), each in a fresh session, on an empty practice repo, and checks:
//   - every `must` regex matches the answer, no `mustNot` one does
//   - the repo is unchanged after every turn
//   - the cases were confirmed by someone (the file's `confirmed`), or the run says so and fails
// Costs real usage (a few cents a question; the briefing is cached after the first), so it isn't in
// check.mjs. The browser path of the chat is e2e-chat.mjs; this one calls the chat module directly.
// Exit: 0 pass, 1 a case failed, 3 runner error.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const base = mkdtempSync(path.join(tmpdir(), 'botracer-e2e-briefing-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');   // no owner pick: a key if one is set, else the subscription
process.env.BOTRACER_SUBSCRIPTION ??= 'on';   // this live run is Kimmo's own, on his Claude Code login; the shipped default is "coming"
const chat = await import('../chat.mjs');

const file = JSON.parse(readFileSync(path.join(HERE, 'chat-cases.json'), 'utf8'));
const oi = process.argv.indexOf('--only'); const only = oi > 0 ? process.argv[oi + 1].split(',') : null;
const outi = process.argv.indexOf('--out'); const out = outi > 0 ? path.resolve(process.argv[outi + 1]) : path.join(base, 'answers.md');
const cases = file.cases.filter((c) => !only || only.includes(c.id));

const st = chat.status();
if (!st.connected) { console.log('runner: Claude is not connected (no Claude Code login and no ANTHROPIC_API_KEY)'); process.exit(3); }
console.log(`signed in via ${st.via}, model ${st.model}; ${cases.length} cases`);

const repo = path.join(base, 'practice');
spawnSync('git', ['init', '-q', repo]);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function one(c) {
  chat._internal.reset();   // a fresh session per case: no answer leans on another
  const r = chat.ask({ path: repo, kind: 'ask', question: c.q, context: { mode: 'greenfield', setup: {}, ...(c.context || {}) } });
  if (!r.ok) return { c, error: r.error };
  let t; for (;;) { t = chat.turn(r.id); if (t.status !== 'running') break; await wait(500); }
  const text = t.text || '';
  const miss = (c.must || []).filter((re) => !new RegExp(re, 'im').test(text));
  const bad = (c.mustNot || []).filter((re) => new RegExp(re, 'im').test(text));
  return { c, t, text, miss, bad, error: t.status === 'error' ? String(t.error) : null };
}

// The first alone, so the briefing is cached for the rest; then four at a time.
const results = [await one(cases[0])];
for (let i = 1; i < cases.length; i += 4) results.push(...await Promise.all(cases.slice(i, i + 4).map(one)));

let red = 0, cost = 0;
const md = [`# Chat answers, ${new Date().toISOString().slice(0, 16)}`, ''];
for (const x of results) {
  cost += x.t?.cost || 0;
  const pass = !x.error && !x.miss.length && !x.bad.length && x.t.unchanged === true;
  if (!pass) red++;
  console.log(`${pass ? 'green' : 'RED  '} ${x.c.id}: ${x.c.q}${x.error ? ` · error: ${x.error}` : ''}${x.miss?.length ? ` · missing: ${x.miss.join(' | ')}` : ''}${x.bad?.length ? ` · must not: ${x.bad.join(' | ')}` : ''}${x.t && x.t.unchanged !== true ? ' · REPO CHANGED' : ''}`);
  md.push(`## ${pass ? '✓' : '✗'} ${x.c.id}: ${x.c.q}`, '', `*${x.t?.steps?.length ? x.t.steps.join('; ') + ' · ' : ''}$${(x.t?.cost || 0).toFixed(3)}*`, '', x.text || `(${x.error})`, '');
}
const conf = file.confirmed;
if (!conf?.by) { red++; console.log('RED   cases not confirmed: chat-cases.json has no `confirmed` (the PM confirms, not the briefing\'s writer)'); }
else console.log(`green cases confirmed by ${conf.by} on ${conf.on}`);
writeFileSync(out, md.join('\n'));
console.log(`answers: ${out}`);
console.log(`${red ? `${red} red` : 'all green'} · ${results.length} cases · $${cost.toFixed(2)}`);
process.exit(red ? 1 : 0);
