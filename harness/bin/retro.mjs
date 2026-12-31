#!/usr/bin/env node
// Review and retro (Insight card `retro`, Q60; INSTALL.md G15). Closes a period: the sprint or cycle
// when the project has one, otherwise the week. Gathers the period's facts, each with where it came
// from, and drafts harness/retros/<end>.md for the retro agent (playbooks/retro.md) to finish. It
// asserts nothing it can't read, and proposes no lesson itself: lessons are the agent's to draft and
// the owner's to adopt, through the Lesson agent, never straight into the rules.
//   node harness/bin/retro.mjs                         the last 7 days, ending today; prints the draft
//   node harness/bin/retro.mjs --since 2026-11-23 --until 2026-11-29
//   node harness/bin/retro.mjs --write                 also writes harness/retros/<until>.md (never over one)
// Reads: git history (commits; the backlog file's diff over the period), the backlog where
// harness/choices.json says (else backlog.md, harness/backlog.md), intent.md for goals, the run log
// (OPS_LOG, else harness/ops.json → log) for alerts and helper runs, harness/LESSONS.md for lessons
// dated in the period. Exit 0 once it has read; 1 if it can't (not a git repo, a bad date).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { where as backlogWhere } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`retro: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const read = (f) => (f && existsSync(path.join(ROOT, f)) ? readFileSync(path.join(ROOT, f), 'utf8') : null);
const readJson = (f) => { try { return JSON.parse(read(f)); } catch { return null; } };
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const git = (...a) => { const r = spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', env }); return r.status === 0 ? r.stdout : null; };
const day = (d) => new Date(d).toISOString().slice(0, 10);
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && Number.isFinite(Date.parse(s));

if (git('rev-parse', '--is-inside-work-tree') === null) die('not a git repository: the retro reads the history');
const until = opt('--until') || day(Date.now());
const since = opt('--since') || day(Date.parse(until) - 6 * 864e5);
if (!isDay(since) || !isDay(until) || since > until) die(`give the period as --since YYYY-MM-DD --until YYYY-MM-DD (got ${since} to ${until})`);
const inPeriod = (t) => { const d = day(t); return d >= since && d <= until; };

// ── Commits ──────────────────────────────────────────────────────────────────
const log = (git('log', `--since=${since}T00:00:00`, `--until=${until}T23:59:59`, '--date=short', '--format=%h%x09%ad%x09%s') || '').split('\n').filter(Boolean)
  .map((l) => { const [h, d, s] = l.split('\t'); return { h, d, s }; });
const kind = (s) => (/^revert/i.test(s) ? 'revert' : (s.match(/^(\w+)(\(.+?\))?!?:/) || [])[1]?.toLowerCase() || 'other');
const by = {}; for (const c of log) (by[kind(c.s)] ??= []).push(c);

// ── Backlog over the period (from the file's own diff) ──────────────────────
let files = null; try { files = readJson('harness/choices.json')?.modules?.intake?.backlog?.files || null; } catch { files = null; }
const backlog = backlogWhere(ROOT, files?.backlog) || null;
const base = backlog && (git('rev-list', '-1', `--before=${since}T00:00:00`, 'HEAD') || '').trim();
const diff = backlog ? (git('diff', base || git('hash-object', '-t', 'tree', '/dev/null').trim(), 'HEAD', '--', backlog) || '') : '';
const itemLine = /^[+-]\s*(?:- \[( |x)\]|#{2,3} \[( |x)\])\s*(.+)$/i;
const added = new Map(), removed = new Map();
for (const l of diff.split('\n')) {
  if (/^(\+\+\+|---)/.test(l)) continue;
  const m = l.match(itemLine); if (!m) continue;
  const done = (m[1] || m[2]).toLowerCase() === 'x', title = m[3].replace(/\*\*/g, '').trim().slice(0, 120);
  (l[0] === '+' ? added : removed).set(title, done);
}
const closed = [...added].filter(([t, d]) => d && removed.get(t) === false).map(([t]) => t);
const opened = [...added].filter(([t, d]) => !d && !removed.has(t)).map(([t]) => t);
const reopened = [...added].filter(([t, d]) => !d && removed.get(t) === true).map(([t]) => t);
const open = backlog ? (read(backlog).match(/^(?:- \[ \]|#{2,3} \[ \])/gm) || []).length : null;

// ── The run log: alerts and helper runs ──────────────────────────────────────
const ops = readJson('harness/ops.json') || {};
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : path.resolve(ROOT, ops.log || 'logs/ops.jsonl');
const lines = existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }).filter((e) => e.time && inPeriod(e.time)) : null;
const alerts = lines ? lines.filter((e) => e.type === 'alert') : [];
const alertBy = {}; for (const a of alerts) alertBy[a.step || 'other'] = (alertBy[a.step || 'other'] || 0) + 1;
const runs = lines ? lines.filter((e) => e.type === 'run' && e.event === 'end') : [];
const notDone = runs.filter((r) => r.outcome && r.outcome !== 'done');

// ── Lessons dated in the period ──────────────────────────────────────────────
const lessonsMd = read('harness/LESSONS.md');
const lessons = lessonsMd ? [...lessonsMd.matchAll(/^\|\s*(\d{4}-\d{2}-\d{2})\s*\|\s*([^|]+)\|/gm), ...lessonsMd.matchAll(/^\*\*Date:\*\*\s*(\d{4}-\d{2}-\d{2})/gm)].filter((m) => m[1] >= since && m[1] <= until).map((m) => (m[2] || '').trim()) : null;
const goals = (read('intent.md') || read('harness/intent.md') || '').match(/^#{2,3}\s*(I\d+)\b.*$/gm) || [];

// ── The draft ─────────────────────────────────────────────────────────────────
const li = (xs, f = (x) => x) => (xs.length ? xs.map((x) => `- ${f(x)}`).join('\n') : '- None.');
const shipped = [...(by.feat || []), ...(by.fix || [])];
const md = `# Review and retro: ${since} to ${until}

> Drafted by retro.mjs from the files named under each heading. The retro agent finishes it
> (playbooks/retro.md); the PM adopts or drops each proposed lesson, and the owner may overturn it.

## Numbers
| What | Count | From |
|---|---|---|
| Commits | ${log.length} | git log |
| Features / fixes / reverts | ${(by.feat || []).length} / ${(by.fix || []).length} / ${(by.revert || []).length} | commit prefixes |
| Backlog items opened / closed / reopened | ${backlog ? `${opened.length} / ${closed.length} / ${reopened.length}` : 'not measured'} | ${backlog ? `${backlog}, its diff over the period` : 'no backlog file'} |
| Open now | ${open ?? 'not measured'} | ${backlog || 'no backlog file'} |
| Alerts | ${lines ? alerts.length : 'not measured'} | ${lines ? 'the run log' : 'no run log'} |
| Helper runs not done | ${lines ? `${notDone.length} of ${runs.length}` : 'not measured'} | ${lines ? 'the run log' : 'no run log'} |
| Lessons added | ${lessons ? lessons.length : 'not measured'} | ${lessons ? 'harness/LESSONS.md' : 'no LESSONS.md'} |

## Review: what shipped
${li(shipped, (c) => `${c.s} (${c.h}, ${c.d})`)}

Closed in the backlog:
${li(closed)}

Goals in intent.md: ${goals.length ? goals.map((g) => g.replace(/^#+\s*/, '')).join('; ') : 'none found'}. For each, the agent says
whether the period moved it, citing an item or a commit above.

## What didn't
${li([
  ...(by.revert || []).map((c) => `Reverted: ${c.s} (${c.h})`),
  ...reopened.map((t) => `Reopened: ${t}`),
  ...Object.entries(alertBy).map(([s, n]) => `${n} alert${n === 1 ? '' : 's'} from ${s}`),
  ...notDone.map((r) => `${r.helper} ended ${r.outcome}: ${r.why || 'no reason given'}`),
])}

## Proposed lessons (for the Lesson agent; the PM adopts each)
| # | Lesson | From (a line under *What didn't*) | Rule | Gate |
|---|---|---|---|---|

## Next period (proposed, not decided)
`;

if (!args.includes('--write')) { console.log(md); say(`drafted ${since} to ${until} (a dry run; --write saves it)`); process.exit(0); }
const out = path.join(ROOT, 'harness/retros', `${until}.md`);
if (existsSync(out)) { say(`harness/retros/${until}.md already exists; left as it is`); process.exit(0); }
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, md);
say(`wrote harness/retros/${until}.md: ${log.length} commits, ${closed.length} closed, ${alerts.length} alerts`);
