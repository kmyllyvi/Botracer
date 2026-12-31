#!/usr/bin/env node
// The check-run log (CONSOLE-1). check.mjs calls logRun() once per run; it appends one line to
// harness/dashboard/checks.jsonl (git-ignored, like the dashboard's other generated files):
//   { time, commit, branch, tree, result, gates: [{ id, result, ms? }] }
// ms is the gate's own time (harness overhead, 2026-12-15); the reader names the slowest gates by total time.
// tree is the staged tree (git write-tree), so "green first time" means: the first check run on a
// staged tree was green. Run on its own, it prints the figures the dashboard shows:
//   node harness/bin/checklog.mjs [--since YYYY-MM-DD] [--json]
// No log yet reads "not measured yet", never a made-up figure. Shipped in template/harness/bin/.
// One log per repo: a run in a linked worktree goes to the main checkout's file, so the dashboard
// sees every run.
// Reuse (Sprint 7, S7-2): seenGreen() finds a green run on the same code, so check.mjs needn't run
// it again. Same code means: the same staged tree on the same branch, nothing unstaged or untracked
// then and now, the same carried files (harness/ready.json → carry) by content, and the first real
// run under REUSE_HOURS old. A reused run is logged too, with the time of the run it reuses.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FILE = 'harness/dashboard/checks.jsonl';

const git = (root, ...a) => {
  // The caller's env is kept: inside a pre-commit hook, GIT_INDEX_FILE names the index being committed.
  const r = spawnSync('git', a, { cwd: root, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
};

// The main checkout's folder (a linked worktree shares its .git); root itself outside git.
export function home(root) {
  const c = git(root, 'rev-parse', '--git-common-dir');
  return c && path.basename(c) === '.git' ? path.dirname(path.resolve(root, c)) : root;
}

export const REUSE_HOURS = 12;

// What a run's result depends on beyond the staged tree, or null when the folder isn't the staged
// tree (an unstaged change or an untracked file): such a run is never reused.
export function cleanKey(root) {
  if (git(root, 'diff', '--quiet') === null) return null;
  const other = git(root, 'ls-files', '--others', '--exclude-standard');
  if (other === null || other) return null;
  let carry = [];
  try { carry = JSON.parse(readFileSync(path.join(root, 'harness/ready.json'), 'utf8')).carry || []; } catch { carry = []; }
  const h = createHash('sha1').update('clean\0');
  for (const f of [...carry].sort()) {
    h.update(`${f}\0`);
    try { h.update(readFileSync(path.join(root, f))); } catch { h.update('\0missing\0'); }
  }
  return h.digest('hex').slice(0, 16);
}

// The newest run on this same code, if it was green and its first real run is recent; else null.
export function seenGreen(root, now = Date.now()) {
  const key = cleanKey(root);
  if (!key) return null;
  const tree = git(root, 'write-tree');
  const branch = git(root, 'branch', '--show-current') || null;
  const onSprint = /^sprint\/\d+$/.test(branch || '');
  const L = read(root) || [];
  for (let i = L.length - 1; i >= 0; i--) {
    const l = L[i];
    // Off a sprint/NN branch the plan gate doesn't run, so nothing depends on the branch: a build's fresh
    // work/<id> copy reuses the green its base already had (it was 4 minutes a Build, 2026-12-13).
    if (l.tree !== tree || l.clean !== key || (l.branch !== branch && onSprint)) continue;
    const at = Date.parse(l.checkedAt || l.time);
    return l.result === 'green' && now - at <= REUSE_HOURS * 3600e3 ? { ...l, checkedAt: l.checkedAt || l.time } : null;
  }
  return null;
}

// Appends one line; returns it. Never throws: a log that can't be written must not block a commit.
// extra: { checkedAt } on a reused run.
export function logRun(root, gates, extra = {}) {
  const line = {
    time: new Date().toISOString(),
    commit: git(root, 'rev-parse', 'HEAD'),
    branch: git(root, 'branch', '--show-current') || null,
    tree: git(root, 'write-tree'),
    result: gates.some((g) => g.result !== 'green') ? 'red' : 'green',
    gates: gates.map((g) => ({ id: g.id, result: g.result, ...(Number.isFinite(g.ms) ? { ms: Math.round(g.ms) } : {}) })),
    clean: cleanKey(root),
    ...extra,
  };
  try {
    const h = home(root);
    mkdirSync(path.join(h, path.dirname(FILE)), { recursive: true });
    appendFileSync(path.join(h, FILE), `${JSON.stringify(line)}\n`);
  } catch (e) { console.log(`warn  checklog: run not logged (${e.message})`); }
  return line;
}

export function read(root) {
  const f = path.join(home(root), FILE);
  if (!existsSync(f)) return null;
  return readFileSync(f, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}

// runs, trees (distinct staged trees), greenFirst (trees whose first run was green). null = no log.
export function summary(lines, since) {
  if (!lines) return null;
  const L = since ? lines.filter((l) => l.time >= since) : lines;
  const first = new Map();
  for (const l of L) if (l.tree && !first.has(l.tree)) first.set(l.tree, l.result);
  return { runs: L.length, trees: first.size, greenFirst: [...first.values()].filter((r) => r === 'green').length, red: L.filter((l) => l.result !== 'green').length, gateTimes: gateTimes(L) };
}

// Each gate's time over the runs that timed it, slowest total first. [] = no run kept gate times yet.
export function gateTimes(L) {
  const t = new Map();
  for (const l of L) for (const g of l.gates || []) if (Number.isFinite(g.ms)) {
    const x = t.get(g.id) || { id: g.id, runs: 0, totalMs: 0 };
    x.runs++; x.totalMs += g.ms; t.set(g.id, x);
  }
  return [...t.values()].map((x) => ({ id: x.id, runs: x.runs, avgMs: Math.round(x.totalMs / x.runs), totalMs: x.totalMs })).sort((a, b) => b.totalMs - a.totalMs);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const i = a.indexOf('--since');
  const root = git(process.cwd(), 'rev-parse', '--show-toplevel') || process.cwd();
  const s = summary(read(root), i >= 0 ? a[i + 1] : undefined);
  if (a.includes('--json')) console.log(JSON.stringify(s ?? { measured: false }));
  else if (!s) console.log(`checklog: not measured yet (no ${FILE}; check.mjs writes it on its next run)`);
  else {
    console.log(`checklog: ${s.runs} runs, ${s.greenFirst} of ${s.trees} trees green first time`);
    console.log(s.gateTimes.length
      ? `slowest gates: ${s.gateTimes.slice(0, 5).map((g) => `${g.id} ${Math.round(g.avgMs / 1000)} s avg (${g.runs} runs, ${+(g.totalMs / 60000).toFixed(1)} min)`).join('; ')}`
      : 'gate times: not measured yet (check.mjs keeps them from its next run)');
  }
}
