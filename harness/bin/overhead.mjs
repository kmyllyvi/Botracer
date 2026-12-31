#!/usr/bin/env node
// Harness overhead (2026-12-15, Kimmo: "do we have any idea/control on the overhead we're installing"):
// how much of the agents' tool time goes to the harness's own commands, from Claude Code's session logs
// for this repo and its worktrees (the folders effort.mjs reads; read only, subagent logs included).
// A shell call's time is from its tool_use to its tool_result. Each call is put in one kind by its command:
//   check      harness/bin/check.mjs (the full check, also run by the pre-push hook on develop/main)
//   tripwire   harness/bin/tripwire.mjs
//   push       git push (the pre-push hook runs inside it)
//   commit     git commit
//   record     harness/bin/status.mjs (--record after an item)
//   review     harness/bin/pr-review.mjs
//   other      any other harness/bin/ script
// Everything else (tests, builds, reads, edits) is the work. Overlapping sessions each count their own
// time, so the minutes are an upper bound; the share is the figure to watch. A subagent call (Agent, Task)
// is left out of the total: its subagent's own calls are counted from subagents/*.jsonl. Also prints the size of the
// instructions every session loads (AGENTS.md and CLAUDE.md), at ~4 characters a token.
// What a gate buys is not here: checklog.mjs names each gate's reds and its time per run.
//   node harness/bin/overhead.mjs [--since YYYY-MM-DD] [--json]     (default: the last 7 days)
// Nothing logged reads "not measured yet", never a guess. Botracer's own for now; not shipped to installs.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { logDirs } from './effort.mjs';

// Only a command that runs the script or the git step counts: a read, grep or diff that names the
// path doesn't, nor a commit message that says "push". git may carry -C <dir> or -c <k=v> first.
const NODE = (f) => new RegExp(`\\bnode\\s+(?:"[^"]*/)?(?:\\S*/)?harness/bin/${f}\\.mjs\\b`);
const GIT = (verb) => new RegExp(`(?:^|[;&|(]\\s*)git\\s+(?:-[Cc]\\s+(?:"[^"]*"|'[^']*'|\\S+)\\s+)*${verb}\\b`);
export const KINDS = [
  ['check', NODE('check')],
  ['tripwire', NODE('tripwire')],
  ['push', GIT('push')],
  ['commit', GIT('commit')],
  ['record', NODE('status')],
  ['review', NODE('pr-review')],
  ['other', NODE('[\\w-]+')],
];
export const kindOf = (cmd) => (KINDS.find(([, re]) => re.test(cmd)) || [null])[0];
const SUBAGENT = new Set(['Agent', 'Task']);
const MAX_MS = 3600e3; // a call open longer than an hour is a lost result, not a run

function files(dir) {
  const out = [];
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) out.push(...files(p)); else if (f.endsWith('.jsonl')) out.push(p);
  }
  return out;
}

export function measure(root, since) {
  const from = Date.parse(since);
  const kinds = Object.fromEntries(KINDS.map(([k]) => [k, { calls: 0, ms: 0 }]));
  let toolMs = 0, calls = 0, sessions = 0;
  for (const dir of logDirs(root)) for (const f of files(dir)) {
    const open = new Map(); let seen = false;
    for (const line of readFileSync(f, 'utf8').split('\n')) {
      if (!line) continue;
      let j; try { j = JSON.parse(line); } catch { continue; }
      const t = Date.parse(j.timestamp);
      if (!(t >= from)) continue;
      const c = j.message?.content;
      if (!Array.isArray(c)) continue;
      for (const b of c) {
        if (b.type === 'tool_use' && !SUBAGENT.has(b.name)) open.set(b.id, { t, cmd: b.name === 'Bash' ? `${b.input?.command || ''}` : null });
        else if (b.type === 'tool_result' && open.has(b.tool_use_id)) {
          const u = open.get(b.tool_use_id); open.delete(b.tool_use_id);
          const ms = t - u.t;
          if (!(ms >= 0 && ms < MAX_MS)) continue;
          seen = true; calls++; toolMs += ms;
          const k = u.cmd && kindOf(u.cmd);
          if (k) { kinds[k].calls++; kinds[k].ms += ms; }
        }
      }
    }
    if (seen) sessions++;
  }
  const harnessMs = Object.values(kinds).reduce((s, k) => s + k.ms, 0);
  const chars = ['AGENTS.md', 'CLAUDE.md'].reduce((s, f) => s + (existsSync(path.join(root, f)) ? readFileSync(path.join(root, f), 'utf8').length : 0), 0);
  return { since, sessions, calls, toolMs, harnessMs, share: toolMs ? harnessMs / toolMs : null, kinds, instructionTokens: Math.round(chars / 4) };
}

const min = (ms) => +(ms / 60000).toFixed(1);
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const i = a.indexOf('--since');
  const since = i >= 0 && a[i + 1] ? a[i + 1] : new Date(Date.now() - 7 * 86400e3).toISOString().slice(0, 10);
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' });
  const root = r.status === 0 ? r.stdout.trim() : process.cwd();
  const m = measure(root, since);
  if (a.includes('--json')) console.log(JSON.stringify(m));
  else if (!m.calls) console.log(`overhead: not measured yet (no tool calls in this repo's session logs since ${since})`);
  else {
    console.log(`overhead since ${since}: harness commands ${min(m.harnessMs)} of ${min(m.toolMs)} tool minutes (${Math.round(m.share * 100)}%), ${m.sessions} sessions, ${m.calls} tool calls`);
    for (const [k, v] of Object.entries(m.kinds).filter(([, v]) => v.calls).sort((x, y) => y[1].ms - x[1].ms)) {
      console.log(`  ${k.padEnd(9)} ${String(v.calls).padStart(5)} calls ${String(min(v.ms)).padStart(7)} min  ${Math.round(v.ms / v.calls / 1000)} s each`);
    }
    console.log(`  instructions loaded every session: ~${m.instructionTokens} tokens (AGENTS.md, CLAUDE.md)`);
    console.log('  upper bound: overlapping sessions each count their own time. Per gate: node harness/bin/checklog.mjs');
  }
}
