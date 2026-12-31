#!/usr/bin/env node
// The effort record (CONSOLE-2). Writes harness/dashboard/effort.jsonl (git-ignored, rebuilt each run):
//   { kind: 'agent', session, start, end, activeMinutes, tokensIn, cacheRead, tokensOut, model, branch,
//     items, commits, costUsd }                     one line per Claude Code session in this repo
//   { kind: 'person', time, minutes, what, source } one line per record in harness/time.jsonl
// Agent figures come only from Claude Code's session logs for this repo and its worktrees
// (~/.claude/projects/<folder>/, subagent logs included), read only. Active minutes add the gaps
// between log entries (main and subagents on one timeline), a gap over 5 minutes counting as idle. A
// resumed session's copied history counts once. Sessions whose logs are gone stay as recorded. Tokens in = input + cache writes; cache
// reads are kept apart (they are re-reads, many times larger); a message logged twice counts once.
// Items are the ids (S5-2, CONSOLE-2, IN-9e…) in the subject lines of the session's own commits: commits
// made while it ran whose subject is in a `git commit` command it ran (seeing a commit in `git log`
// output doesn't make it the session's). Person time comes only from what a person records:
//   node harness/bin/effort.mjs --person <minutes> "<what>"   (status.mjs --record … --minutes N calls it)
// and from the installer app's attended install. No name is stored: no per-person figures.
//   node harness/bin/effort.mjs [--since YYYY-MM-DD] [--item <id>] [--json]
// Nothing recorded reads "not measured yet", never a guess. Shipped in template/harness/bin/.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { home } from './checklog.mjs';

export const FILE = 'harness/dashboard/effort.jsonl';
export const TIME = 'harness/time.jsonl';
const IDLE_MS = 5 * 60000;
const ID = /\b(?:S\d+-\d+|[A-Z]{2,}(?:-[A-Z]+)*-(?!20\d\d\b)\d+[a-z]?)\b/g;

const git = (root, ...a) => {
  const r = spawnSync('git', a, { cwd: root, encoding: 'utf8' });
  return r.status === 0 ? r.stdout : '';
};
const lines = (f) => readFileSync(f, 'utf8').split('\n').flatMap((l) => { try { return l ? [JSON.parse(l)] : []; } catch { return []; } });

// Claude Code keeps a repo's sessions in a folder named after its path, every non-alphanumeric as "-".
// The repo and each worktree, with and without macOS's /private prefix.
export function logDirs(root) {
  const base = process.env.EFFORT_LOGS || path.join(homedir(), '.claude', 'projects');
  if (!existsSync(base)) return [];
  const paths = new Set([root]);
  for (const l of git(root, 'worktree', 'list', '--porcelain').split('\n')) if (l.startsWith('worktree ')) paths.add(l.slice(9));
  const names = new Set();
  for (const p of paths) for (const q of [p, p.replace(/^\/private\//, '/')]) names.add(q.replace(/[^A-Za-z0-9]/g, '-'));
  return [...names].map((n) => path.join(base, n)).filter((d) => existsSync(d));
}

// One session's files: its main log and its subagents' logs.
function load(dir, file) {
  const sid = file.replace(/\.jsonl$/, '');
  const subDir = path.join(dir, sid, 'subagents');
  const subs = existsSync(subDir) ? readdirSync(subDir).filter((f) => f.endsWith('.jsonl')).map((f) => lines(path.join(subDir, f))) : [];
  const main = lines(path.join(dir, file));
  const first = main.find((e) => e.timestamp)?.timestamp || '';
  return { sid, main, subs, first };
}
const NOT_ITEM = /^(?:UTF|SHA|ISO|RFC|MD|HTTP|TLS|ES|IEEE|ANSI|CVE)-/;

// `seen` is shared by every session, oldest first: a resumed or forked session's log starts with a copy
// of the earlier history (same entry uuids, same message ids), and that copy is counted once, in the
// session where it happened. A commit goes to the first session whose `git commit` command has its subject.
function session({ sid, main, subs }, root, seen) {
  const key = (e) => e.uuid || `${e.type}@${e.timestamp}`;
  const fresh = [main, ...subs].flat().filter((e) => (e.type === 'user' || e.type === 'assistant') && e.timestamp && !seen.entries.has(key(e)));
  if (!fresh.length) return null;
  for (const e of fresh) seen.entries.add(key(e));
  // Subagent entries are on the same timeline: while one works, the main log is quiet but the work goes on.
  const times = fresh.map((e) => Date.parse(e.timestamp)).filter(Number.isFinite).sort((a, b) => a - b);
  let active = 0;
  for (let i = 1; i < times.length; i++) { const g = times[i] - times[i - 1]; if (g <= IDLE_MS) active += g; }
  const t = { tokensIn: 0, cacheRead: 0, tokensOut: 0 };
  const byModel = {}, byBranch = {};
  for (const e of fresh) {
    if (e.gitBranch) byBranch[e.gitBranch] = (byBranch[e.gitBranch] || 0) + 1;
    const m = e.type === 'assistant' && e.message;
    if (!m?.usage || (m.id && seen.msgs.has(m.id))) continue;
    if (m.id) seen.msgs.add(m.id);
    const u = m.usage;
    t.tokensIn += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0);
    t.cacheRead += u.cache_read_input_tokens || 0;
    t.tokensOut += u.output_tokens || 0;
    if (m.model && m.model !== '<synthetic>' && !e.isSidechain) byModel[m.model] = (byModel[m.model] || 0) + (u.output_tokens || 0) + 1;
  }
  // The session's own figure for cost, from its main log only (a subagent's would overwrite it).
  const cost = main.filter((e) => e.type === 'cost-state' && typeof e.totalCostUSD === 'number').pop()?.totalCostUSD ?? null;
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const start = times[0], end = times[times.length - 1];
  // The session's own commits: made while it ran, subject found in a `git commit` command it ran.
  // A subject shorter than 12 characters ("wip") is too common to tell sessions apart: not claimed.
  // A message written to a file first (`git commit -F <file>`) isn't in the command: not claimed.
  const text = fresh.flatMap((e) => (e.type === 'assistant' && Array.isArray(e.message?.content) ? e.message.content : []))
    .filter((c) => c.type === 'tool_use' && typeof c.input?.command === 'string' && /\bgit\b[^\n]*\bcommit\b/.test(c.input.command)).map((c) => c.input.command).join('\n');
  const log = text ? git(root, 'log', '--all', `--since=@${Math.floor((start - 60000) / 1000)}`, `--until=@${Math.ceil((end + 300000) / 1000)}`, '--format=%H%x1f%s%x1e') : '';
  const commits = [], items = new Set();
  for (const rec of log.split('\x1e')) {
    const [h, s] = rec.trim().split('\x1f');
    if (!h || !s || s.length < 12 || seen.commits.has(h) || !text.includes(s)) continue;
    seen.commits.add(h);
    commits.push(h.slice(0, 12));
    for (const id of s.match(ID) || []) if (!NOT_ITEM.test(id)) items.add(id);
  }
  return {
    kind: 'agent', session: sid, start: new Date(start).toISOString(), end: new Date(end).toISOString(),
    activeMinutes: Math.round(active / 6000) / 10, ...t, model: top(byModel), branch: top(byBranch),
    items: [...items].sort(), commits, costUsd: cost,
  };
}

// Rebuilds from the logs there are, and keeps what was recorded before: Claude Code deletes old
// session logs, a worktree goes away, a rebase moves a commit's date. A session still in the logs is
// recounted (its items and commits joined with the ones recorded); one whose log is gone stays as it was.
export function build(root) {
  const f = path.join(home(root), FILE);
  const before = existsSync(f) ? lines(f).filter((l) => l.kind === 'agent') : [];
  const loaded = logDirs(root).flatMap((dir) => readdirSync(dir).filter((x) => x.endsWith('.jsonl')).map((x) => load(dir, x)));
  loaded.sort((a, b) => a.first.localeCompare(b.first));
  const seen = { entries: new Set(), msgs: new Set(), commits: new Set() };
  const now = new Map();
  for (const l of loaded) { const s = session(l, root, seen); if (s) now.set(s.session, s); }
  const live = new Set(loaded.map((l) => l.sid));
  for (const old of before) {
    const s = now.get(old.session);
    if (s) { s.items = [...new Set([...s.items, ...(old.items || [])])].sort(); s.commits = [...new Set([...s.commits, ...(old.commits || [])])]; }
    else if (!live.has(old.session)) now.set(old.session, old);   // its log is gone: keep the record
  }
  const agent = [...now.values()].sort((a, b) => a.start.localeCompare(b.start));
  const tf = path.join(root, TIME);
  const person = existsSync(tf) ? lines(tf).filter((p) => typeof p.minutes === 'number').map((p) => ({ kind: 'person', time: p.time, minutes: p.minutes, what: p.what || '', source: p.source || '' })) : [];
  const out = [...agent, ...person];
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, out.map((l) => JSON.stringify(l)).join('\n') + (out.length ? '\n' : ''));
  return { agent, person, logs: logDirs(root).length || before.length };
}

// A person's time, recorded by them (no name kept). Used by status.mjs --minutes and the app.
export function recordPerson(root, minutes, what, source = 'status') {
  const f = path.join(root, TIME);   // committed, so the checkout you're in, on its own branch
  mkdirSync(path.dirname(f), { recursive: true });
  appendFileSync(f, `${JSON.stringify({ time: new Date().toISOString(), minutes, what, source })}\n`);
}

export function totals({ agent, person }, since) {
  const A = since ? agent.filter((s) => s.end >= since) : agent;
  const P = since ? person.filter((p) => (p.time || '') >= since) : person;
  const sum = (xs, k) => xs.reduce((n, x) => n + (x[k] || 0), 0);
  return {
    sessions: A.length, agentMinutes: Math.round(sum(A, 'activeMinutes') * 10) / 10, tokensIn: sum(A, 'tokensIn'),
    cacheRead: sum(A, 'cacheRead'), tokensOut: sum(A, 'tokensOut'), personMinutes: P.length ? sum(P, 'minutes') : null,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const opt = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const root = git(process.cwd(), 'rev-parse', '--show-toplevel').trim() || process.cwd();
  if (a.includes('--person')) {
    const m = Number(opt('--person'));
    if (!(m > 0)) { console.error('usage: effort.mjs --person <minutes> "<what>"'); process.exit(1); }
    recordPerson(root, m, a[a.indexOf('--person') + 2] || '');
    console.log(`effort: ${m} min recorded in ${TIME}`);
    process.exit(0);
  }
  const r = build(root);
  const item = opt('--item');
  const n = (x) => x.toLocaleString('en-US');
  if (item) {
    // A session that names several items shares its figures evenly between them.
    const S = r.agent.filter((s) => s.items.includes(item)).map((s) => { const k = s.items.length; return { ...s, activeMinutes: s.activeMinutes / k, tokensIn: Math.round(s.tokensIn / k), cacheRead: Math.round(s.cacheRead / k), tokensOut: Math.round(s.tokensOut / k), shared: k }; });
    const t = totals({ agent: S, person: [] });
    console.log(S.length ? `${item}: ${S.length} session${S.length > 1 ? 's' : ''}, ${t.agentMinutes} agent minutes, ${t.tokensIn} tokens in (${t.cacheRead} cache reads), ${t.tokensOut} out` : `${item}: not measured yet (no session's commits name it)`);
    for (const s of S) console.log(`  ${s.session} ${s.start} → ${s.end} ${Math.round(s.activeMinutes * 10) / 10} min, ${s.tokensIn} in, ${s.cacheRead} read, ${s.tokensOut} out, ${s.model}${s.shared > 1 ? ` (1/${s.shared}: the session names ${s.shared} items)` : ''}`);
    process.exit(0);
  }
  const since = opt('--since') || new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const t = totals(r, since);
  if (a.includes('--json')) { console.log(JSON.stringify({ since, ...t, measured: r.logs > 0 })); process.exit(0); }
  const agent = !r.logs ? 'agent: not measured yet (no Claude Code session logs for this repo)'
    : `agent: ${t.agentMinutes} min over ${t.sessions} session${t.sessions === 1 ? '' : 's'}, ${n(t.tokensIn)} tokens in (${n(t.cacheRead)} cache reads), ${n(t.tokensOut)} out`;
  const you = t.personMinutes == null ? 'your time: not measured yet (record it: status.mjs --record "<what>" --minutes N)' : `your time: ${t.personMinutes} min`;
  console.log(`effort since ${since}: ${agent}; ${you}`);
}
