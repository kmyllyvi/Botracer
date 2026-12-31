#!/usr/bin/env node
// Proof for the effort record (CONSOLE-2, Sprint 5 S5-2): effort.mjs reads Claude Code session logs
// (read only) and the person-time record, and writes harness/dashboard/effort.jsonl. A throw-away git
// repo and a throw-away logs folder hold hand-made session logs whose figures are known in advance.
// The shipped copy (template/harness/bin/effort.mjs) runs as an install has it. No mocks.
//   node harness/test/parts/effort.mjs [filter]
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0;
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const T0 = Date.parse('2026-12-01T09:00:00Z');
const at = (min) => new Date(T0 + min * 60000).toISOString();
const J = (o) => `${JSON.stringify(o)}\n`;

// A repo with two commits inside the session's hours: one the session made (its message is in the
// log), one another session made (not in the log).
function repo() {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-effort-'));
  made.push(d);
  const g = (env, ...a) => execFileSync('git', a, { cwd: d, stdio: 'ignore', env: { ...ENV, ...env } });
  g({}, 'init', '-q', '-b', 'sprint/09'); g({}, 'config', 'user.email', 'qa@example.invalid'); g({}, 'config', 'user.name', 'qa');
  for (const f of ['effort.mjs', 'checklog.mjs']) { mkdirSync(path.join(d, 'harness/bin'), { recursive: true }); copyFileSync(path.join(SHIP, f), path.join(d, 'harness/bin', f)); }
  const commit = (min, msg) => { writeFileSync(path.join(d, 'a.txt'), msg); g({ GIT_AUTHOR_DATE: at(min), GIT_COMMITTER_DATE: at(min) }, 'add', 'a.txt'); g({ GIT_AUTHOR_DATE: at(min), GIT_COMMITTER_DATE: at(min) }, 'commit', '-q', '-m', msg); };
  commit(2, 'S9-1 done: the widget counts');
  commit(3, 'S9-7 other work by another session');
  return d;
}
// Session A: entries at 0, 1, 2 min, then idle, then 30, 31 min → active 1+1+1 = 3 minutes (the 28-minute
// gap is idle). Two assistant messages; the first is logged twice (same id, streamed): counted once.
// A subagent adds one message. Tokens: in = input + cache write; cache read kept apart; out = output.
//   main m1: in 10 + 100 write, read 1000, out 50 | m2: in 5 + 0, read 2000, out 20 | sub s1: in 7 + 3, read 0, out 30
//   tokensIn = 110 + 5 + 10 = 125, cacheRead = 3000, tokensOut = 100
function logs(d, { person } = {}) {
  const L = mkdtempSync(path.join(tmpdir(), 'botracer-effort-logs-'));
  made.push(L);
  const sid = 'aaaaaaaa-0000-0000-0000-000000000001';
  const u = (m, extra = {}) => ({ m, usage: { input_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 0, ...extra } });
  const asst = (min, id, usage, model = 'claude-opus-5-5') => J({ type: 'assistant', timestamp: at(min), sessionId: sid, gitBranch: 'sprint/09', cwd: d, message: { id, model, role: 'assistant', usage } });
  const user = (min, text) => J({ type: 'user', timestamp: at(min), sessionId: sid, gitBranch: 'sprint/09', cwd: d, message: { role: 'user', content: text } });
  const m1 = { input_tokens: 10, cache_creation_input_tokens: 100, cache_read_input_tokens: 1000, output_tokens: 50 };
  const m2 = { input_tokens: 5, cache_creation_input_tokens: 0, cache_read_input_tokens: 2000, output_tokens: 20 };
  const main = user(0, 'start the item') + asst(1, 'msg_1', m1) + asst(1, 'msg_1', m1)
    + J({ type: 'assistant', timestamp: at(2), sessionId: sid, message: { id: 'msg_1b', role: 'assistant', content: [{ type: 'tool_use', name: 'Bash', input: { command: "git add a.txt && git commit -q -m 'S9-1 done: the widget counts'" } }] } })
    // It also read git log, which shows the other session's commit: seen is not made.
    + J({ type: 'user', timestamp: at(2), sessionId: sid, message: { role: 'user', content: [{ type: 'tool_result', content: 'abc123 S9-7 other work by another session' }] } })
    + user(30, 'next') + asst(31, 'msg_2', m2) + J({ type: 'cost-state', sessionId: sid, totalCostUSD: 1.25 });
  const dir = path.join(L, d.replace(/[^A-Za-z0-9]/g, '-'));
  mkdirSync(path.join(dir, sid, 'subagents'), { recursive: true });
  writeFileSync(path.join(dir, `${sid}.jsonl`), main);
  writeFileSync(path.join(dir, sid, 'subagents', 'agent-x.jsonl'), J({ type: 'assistant', timestamp: at(1.5), sessionId: sid, isSidechain: true, message: { id: 'msg_s1', model: 'claude-haiku-5-5', usage: { input_tokens: 7, cache_creation_input_tokens: 3, cache_read_input_tokens: 0, output_tokens: 30 } } }));
  // Another repo's logs in the same folder: never read.
  mkdirSync(path.join(L, '-elsewhere'), { recursive: true });
  writeFileSync(path.join(L, '-elsewhere', 'b.jsonl'), J({ type: 'assistant', timestamp: at(5), message: { id: 'x', model: 'm', usage: { output_tokens: 999999 } } }));
  if (person) { mkdirSync(path.join(d, 'harness'), { recursive: true }); writeFileSync(path.join(d, 'harness/time.jsonl'), person.map(J).join('')); }
  return L;
}
const run = (d, L, a = []) => {
  const r = spawnSync(process.execPath, [path.join('harness/bin/effort.mjs'), ...a], { cwd: d, encoding: 'utf8', env: { ...ENV, EFFORT_LOGS: L }, timeout: 60000 });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};
const rec = (d) => {
  const f = path.join(d, 'harness/dashboard/effort.jsonl');
  return existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
};
function check(name, fn, expect) {
  if (only && !name.includes(only)) return;
  ran++;
  let r;
  try { r = fn(); } catch (e) { r = { code: 'threw', out: e.stack }; }
  const why = [];
  if (expect.code !== undefined && r.code !== expect.code) why.push(`exit ${r.code}, wanted ${expect.code}`);
  for (const m of [].concat(expect.match || [])) if (!m.test(r.out)) why.push(`output lacks ${m}`);
  if (why.length) { bad++; console.log(`RED   ${name}: ${why.join('; ')}\n${r.out.split('\n').map((l) => `      ${l}`).join('\n')}`); }
  else console.log(`green ${name}`);
}

check('effort: one session, known figures', () => {
  const d = repo();
  const r = run(d, logs(d), ['--since', '2026-11-30']);
  const a = rec(d).filter((x) => x.kind === 'agent');
  const s = a[0] || {};
  return { code: r.code, out: `sessions=${a.length} start=${s.start} end=${s.end} active=${s.activeMinutes} in=${s.tokensIn} read=${s.cacheRead} out=${s.tokensOut} model=${s.model} branch=${s.branch} items=${(s.items || []).join(',')} commits=${(s.commits || []).length} cost=${s.costUsd}\n${r.out}` };
}, { code: 0, match: [/sessions=1 /, /start=2026-12-01T09:00:00.000Z end=2026-12-01T09:31:00.000Z/, /active=3 /, /in=125 read=3000 out=100 /, /model=claude-opus-5-5 branch=sprint\/09/, /items=S9-1 commits=1 /, /cost=1.25/] });

check('effort: --item sums one item', () => {
  const d = repo();
  const r = run(d, logs(d), ['--item', 'S9-1']);
  return r;
}, { code: 0, match: /S9-1: 1 session, 3 agent minutes, 125 tokens in \(3000 cache reads\), 100 out/ });

check('effort: no person minutes reads "not measured yet"', () => {
  const d = repo();
  return run(d, logs(d), ['--since', '2026-11-30']);
}, { code: 0, match: [/agent: 3 min over 1 session/, /your time: not measured yet/] });

check('effort: person minutes are summed, with no name', () => {
  const d = repo();
  const r = run(d, logs(d, { person: [{ time: at(40), minutes: 10, what: 'confirmed the plan', source: 'status' }, { time: at(50), minutes: 25, what: 'attended install', source: 'app' }] }), ['--since', '2026-11-30']);
  const p = rec(d).filter((x) => x.kind === 'person');
  return { code: r.code, out: `${r.out}\npersons=${p.length} names=${p.some((x) => 'who' in x || 'name' in x || 'person' in x)}` };
}, { code: 0, match: [/your time: 35 min/, /persons=2 names=false/] });

check('effort: --person appends to harness/time.jsonl', () => {
  const d = repo();
  const L = logs(d);
  run(d, L, ['--person', '15', 'reviewed the sprint']);
  const t = readFileSync(path.join(d, 'harness/time.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  return { code: 0, out: `n=${t.length} minutes=${t[0].minutes} what=${t[0].what} keys=${Object.keys(t[0]).sort().join(',')}` };
}, { code: 0, match: /n=1 minutes=15 what=reviewed the sprint keys=minutes,source,time,what/ });

check('effort: no logs at all reads "not measured yet"', () => {
  const d = repo();
  const L = mkdtempSync(path.join(tmpdir(), 'botracer-effort-empty-')); made.push(L);
  return run(d, L);
}, { code: 0, match: /agent: not measured yet/ });

// A resumed session's log starts with a copy of the earlier history: counted once, where it happened.
check('effort: a resumed session counts its copied history once', () => {
  const d = repo(); const L = logs(d);
  const dir = path.join(L, d.replace(/[^A-Za-z0-9]/g, '-'));
  const copy = readFileSync(path.join(dir, 'aaaaaaaa-0000-0000-0000-000000000001.jsonl'), 'utf8');
  const more = J({ type: 'assistant', timestamp: at(60), sessionId: 'r', message: { id: 'msg_r', model: 'claude-opus-5-5', usage: { input_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 9 } } })
    + J({ type: 'user', timestamp: at(61), sessionId: 'r', message: { role: 'user', content: 'ok' } });
  writeFileSync(path.join(dir, 'bbbbbbbb-0000-0000-0000-000000000002.jsonl'), copy + more);
  const r = run(d, L, ['--since', '2026-11-30']);
  const a = rec(d).filter((x) => x.kind === 'agent');
  return { code: r.code, out: `sessions=${a.length} out=${a.map((x) => x.tokensOut).join(',')} items=${a.map((x) => x.items.join('+') || '-').join(',')} active=${a.map((x) => x.activeMinutes).join(',')}` };
}, { code: 0, match: /sessions=2 out=100,9 items=S9-1,- active=3,1/ });

// While a subagent works the main log is quiet; its entries keep the time active.
check('effort: subagent time counts', () => {
  const d = repo(); const L = logs(d);
  const sub = path.join(L, d.replace(/[^A-Za-z0-9]/g, '-'), 'aaaaaaaa-0000-0000-0000-000000000001', 'subagents', 'agent-y.jsonl');
  // Subagent entries at 3, 6, 9 min fill the quiet stretch after 2: +1 +3 +3 = 7 more minutes.
  writeFileSync(sub, [3, 6, 9].map((m, i) => J({ type: 'assistant', timestamp: at(m), isSidechain: true, message: { id: `msg_y${i}`, model: 'claude-haiku-5-5', usage: { output_tokens: 1 } } })).join(''));
  run(d, L);
  return { code: 0, out: `active=${rec(d).find((x) => x.kind === 'agent').activeMinutes}` };
}, { code: 0, match: /active=10\b/ });

// A session whose log is gone (Claude Code's cleanup, a removed worktree) stays as it was recorded.
check('effort: a recorded session survives its log', () => {
  const d = repo(); const L = logs(d);
  run(d, L);
  rmSync(path.join(L, d.replace(/[^A-Za-z0-9]/g, '-')), { recursive: true, force: true });
  const r = run(d, L, ['--item', 'S9-1']);
  return r;
}, { code: 0, match: /S9-1: 1 session, 3 agent minutes, 125 tokens in/ });

// A short subject ("wip") is too common to claim; UTF-8 and SHA-256 are not item ids.
check('effort: short subjects and look-alike ids are not claimed', () => {
  const d = repo();
  const g = (...a) => execFileSync('git', a, { cwd: d, stdio: 'ignore', env: { ...ENV, GIT_AUTHOR_DATE: at(2.5), GIT_COMMITTER_DATE: at(2.5) } });
  writeFileSync(path.join(d, 'b.txt'), '1'); g('add', 'b.txt'); g('commit', '-q', '-m', 'wip');
  writeFileSync(path.join(d, 'c.txt'), '1'); g('add', 'c.txt'); g('commit', '-q', '-m', 'Read files as UTF-8, hash with SHA-256');
  const L = logs(d);
  const f = path.join(L, d.replace(/[^A-Za-z0-9]/g, '-'), 'aaaaaaaa-0000-0000-0000-000000000001.jsonl');
  writeFileSync(f, readFileSync(f, 'utf8') + J({ type: 'assistant', timestamp: at(2.5), message: { id: 'msg_c', role: 'assistant', content: [{ type: 'tool_use', name: 'Bash', input: { command: "git commit -m 'wip' && git commit -m 'Read files as UTF-8, hash with SHA-256'" } }] } }));
  run(d, L);
  const s = rec(d).find((x) => x.kind === 'agent');
  return { code: 0, out: `items=${s.items.join(',')} commits=${s.commits.length}` };
}, { code: 0, match: /items=S9-1 commits=2/ });

for (const d of made) rmSync(d, { recursive: true, force: true });
console.log(bad ? `effort: ${bad} of ${ran} red` : `effort: all ${ran} green`);
process.exit(bad ? 1 : 0);
