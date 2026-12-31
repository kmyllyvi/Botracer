// The Overview tab (CONSOLE-3, Sprint 5 S5-3): how the project is doing, read from the repo's own files
// on every call. No model call, no copy kept. A figure with no record behind it is null, which the
// page shows as "not measured yet"; it is never guessed.
//   checks   harness/dashboard/checks.jsonl   (check.mjs → checklog.mjs, CONSOLE-1)
//   effort   harness/dashboard/effort.jsonl   (effort.mjs, CONSOLE-2; Refresh rebuilds it)
//   time     harness/time.jsonl               (a person's own minutes, no names)
//   backlog  backlog.md   (the one backlog, read from the root only; - [ ] / - [x] lines; when ticked: git log)
//   asks     loop/QUESTIONS.md (## Open, no Answered/Decided/Parked/Built line), the sprint plan's
//            *Kimmo's part* / *Owner's part*, harness/PATTERNS.md newer than harness/ANOMALIES.md
//   measures harness/dashboard/measures.json     latest  STATUS.md rows
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

export const BACKLOG_FILES = ['backlog.md'];
const DAY = 864e5;
const read = (repo, f) => { try { return readFileSync(path.join(repo, f), 'utf8'); } catch { return null; } };
const jsonl = (repo, f) => { const t = read(repo, f); return t == null ? null : t.split('\n').flatMap((l) => { try { return l.trim() ? [JSON.parse(l)] : []; } catch { return []; } }); };
const git = (repo, ...a) => { const r = spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 64e6 }); return r.status === 0 ? r.stdout : ''; };
const mtime = (repo, f) => { try { return statSync(path.join(repo, f)).mtime.toISOString(); } catch { return null; } };
const ymd = (ms) => new Date(ms).toISOString().slice(0, 10);

// ── Backlog ──────────────────────────────────────────────────────────────────
// Every checkbox line is an item. Its id is the bold label it opens with (**CONSOLE-3: …** → CONSOLE-3).
export function backlogItems(repo) {
  return BACKLOG_FILES.flatMap((f) => { const t = read(repo, f); return t == null ? [] : parseBacklog(t, f); });
}
// H91: a `- **cancelled**: …` line under a card cancels it: it is neither open nor done.
const cancelledLine = (l) => /^- \*\*cancelled\*\*:\s*\S/.test(l);
// H110: merged, waits on a live try: under way, not ready to build.
const testingLine = (l) => /^- \*\*state\*\*:\s*testing\b/i.test(l);
// H106: a bug is a card with (BUG) or BUG: in its title, or whose kind starts with bug or fix. Its date is the
// first one written in its title, else on its kind or seen line; a card with none has no date.
const kindOf = (body) => /^- \*\*kind\*\*:\s*(.*)$/.exec(body.find((l) => /^- \*\*kind\*\*:/.test(l)) || '')?.[1] || '';
const isBug = (title, body) => /\(BUG\)|\bBUG:/.test(title) || /^`?(bug|fix)\b/i.test(kindOf(body));
const cardDate = (title, body) => /\d{4}-\d{2}-\d{2}/.exec([title, kindOf(body), ...body.filter((l) => /^- \*\*seen\*\*:/.test(l))].join(' '))?.[0] || null;
export function parseBacklog(t, f = BACKLOG_FILES[0]) {
  const items = [];
  {
    // A backlog written as cards (## [ ] H1. title) counts the cards, as the Backlog view does; the
    // checkbox bullets in its history section are not items. A file with no cards counts its bullets.
    const all = t.split('\n');
    if (all.some((l) => /^#{2,3} \[[ xX]\] [\w-]+\./.test(l))) {
      all.forEach((line, i) => {
        const m = /^#{2,3} \[( |x|X)\] ([\w-]+)\.\s*(.*)$/.exec(line); if (!m) return;
        const body = []; for (let j = i + 1; j < all.length && !/^#{1,3} /.test(all[j]); j++) body.push(all[j].trim());
        items.push({ file: f, line: i + 1, done: m[1] !== ' ', id: m[2], title: m[3], bug: isBug(m[3], body), on: cardDate(m[3], body), text: [m[3], ...body].join(' '), cancelled: body.some(cancelledLine), testing: body.some(testingLine) });
      });
      return items;
    }
    t.split('\n').forEach((line, i) => {
      const m = /^\s*[-*] \[( |x|X)\] (.*)$/.exec(line); if (!m) return;
      const id = /^\*\*([A-Z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)+)\b/.exec(m[2])?.[1] || null;
      // An item's text runs on in the indented lines below it, up to the next checkbox or heading.
      const rest = []; const lines = t.split('\n');
      for (let j = i + 1; j < lines.length && /^\s{2,}\S/.test(lines[j]) && !/^\s*[-*] \[[ xX]\]/.test(lines[j]); j++) rest.push(lines[j].trim());
      items.push({ file: f, line: i + 1, done: m[1] !== ' ', id, text: [m[2], ...rest].join(' '), cancelled: rest.some(cancelledLine) });
    });
  }
  return items;
}
// The history read is the checked-out branch and its upstream (as last fetched): work merged on GitHub
// counts before it is pulled, as on the Work board.
const refs = (repo) => { const u = git(repo, 'rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}').trim(); return u ? ['HEAD', u] : ['HEAD']; };

// Items done in a window, from the one source of "done": a card's own [x] in backlog.md. Done in the
// window = ticked in the committed backlog now (this branch or its upstream, as last fetched) and not
// at the window's start. A card made and ticked inside the window counts; a rewrite of the file doesn't.
export function doneIn(repo, sinceMs, untilMs) {
  const at = (ref, ms) => { const c = git(repo, 'rev-list', '-1', `--before=@${Math.floor(ms / 1000)}`, ref).trim(); return c || null; };
  const doneIds = (rev) => new Set(rev ? BACKLOG_FILES.flatMap((f) => parseBacklog(git(repo, 'show', `${rev}:${f}`), f)).filter((i) => i.done && i.id).map((i) => i.id) : []);
  const union = (sets) => new Set(sets.flatMap((x) => [...x]));
  const R = refs(repo);
  const now = union(R.map((r) => doneIds(at(r, untilMs))));
  const then = union(R.map((r) => doneIds(at(r, sinceMs))));
  return [...now].filter((id) => !then.has(id));
}

// ── Quality (H106) ───────────────────────────────────────────────────────────
// Does the work hold? Records only, no model call: open bugs, what review sent back, and changes that passed
// the checks first time, each with the list behind it. No record behind a figure: null.
const plainTitle = (t) => t.replace(/\*\([^)]*\)\*/g, '').replace(/`(?:needs-human|manual-only)`/g, '').replace(/\((?:BUG|E\d+(?:-\d+)?)\)|\bBUG:/g, '').replace(/[*`]/g, '').replace(/\s+/g, ' ').trim().replace(/^./, (c) => c.toUpperCase());
// The one count of "green first time": each tree's first check run in a span, and those of them that failed.
const firsts = (checks, from, to) => {
  const f = new Map();
  for (const c of checks || []) { const t = Date.parse(c.time); if (c.tree && t >= from && t <= to && !f.has(c.tree)) f.set(c.tree, c); }
  const all = [...f.values()];
  return { trees: all.length, green: all.filter((c) => c.result === 'green').length, list: all.filter((c) => c.result !== 'green').map((c) => ({ on: String(c.time).slice(0, 10), branch: c.branch || '', failed: (c.gates || []).filter((g) => g.result === 'red').map((g) => g.id) })) };
};
export function quality({ items, checks, first, before }) {
  const row = (i) => ({ id: i.id, title: plainTitle(i.title), since: i.on });
  const cards = items.filter((i) => i.title != null), open = cards.filter((i) => !i.done);
  const byAge = (a, b) => (a.since || '9').localeCompare(b.since || '9');
  const bugs = open.filter((i) => i.bug).map(row).sort(byAge);
  const prev = firsts(checks, ...before);
  return {
    bugs: cards.length ? { list: bugs } : null,
    oldest: bugs[0]?.since ? bugs[0] : null,
    review: cards.length ? { list: open.filter((i) => /^Review findings on /.test(i.title)).map(row) } : null,
    firstTime: checks ? { ...first, before: { trees: prev.trees, green: prev.green } } : null,
  };
}

// ── The headline (H109) ──────────────────────────────────────────────────────
// The backlog as it stood on this branch at each time, null where it had none (or was not yet written the way
// it is now). First parents only: a merged card counts from the day it was merged, not the day it was written.
function backlogAt(repo, times, asCards) {
  const log = git(repo, 'log', '--first-parent', '--format=%ct %H', '--', BACKLOG_FILES[0]).trim().split('\n').filter(Boolean).map((l) => l.split(' '));
  const seen = new Map();
  return times.map((t) => {
    const rev = log.find(([ct]) => ct * 1000 <= t)?.[1]; if (!rev) return null;
    if (!seen.has(rev)) { const all = parseBacklog(git(repo, 'show', `${rev}:${BACKLOG_FILES[0]}`)); seen.set(rev, all.length && all.some((i) => i.title != null) === asCards ? all.filter((i) => !i.cancelled) : null); }
    return seen.get(rev);
  });
}
// The figures on top of the page, each with what it was when the window opened (done: in the window before),
// and one point a day for the last 14 days, ending now.
export function headline(repo, { items, since, now, before, done }) {
  if (!items.length) return { bugs: null, open: null, done: null };
  const asCards = items.some((i) => i.title != null);
  const [then, earlier, ...days] = backlogAt(repo, [since, before[0], ...Array.from({ length: 14 }, (_, i) => now - (14 - i) * DAY)], asCards);
  const nOpen = (l) => l && l.filter((i) => !i.done).length, nBugs = (l) => l && l.filter((i) => !i.done && i.bug).length;
  const had = new Set((then || []).map((i) => i.id)), wasDone = new Set((then || []).filter((i) => i.done).map((i) => i.id)), bugs = items.filter((i) => i.bug);
  return {
    bugs: asCards ? { now: nBugs(items), before: nBugs(then), found: then && bugs.filter((i) => !had.has(i.id)).length, fixed: then && bugs.filter((i) => i.done && !wasDone.has(i.id)).length, series: [...days, items].map(nBugs) } : null,
    open: { now: nOpen(items), before: nOpen(then), series: [...days, items].map(nOpen) },
    done: { now: done, before: earlier && doneIn(repo, ...before).length },
  };
}

// ── Questions and the owner's part ───────────────────────────────────────────
const SETTLED = /\*\*(Answered|Decided|Parked|Built|Done|Closed)\b/;
// Kimmo handed some open points to the PM (Q13): those wait on the PM, not on the owner.
const NOT_OWNERS = /\*\*Open for the PM\b/;
export function questions(repo) {
  const t = read(repo, 'loop/QUESTIONS.md'); if (t == null) return null;
  const open = t.split(/^## /m).find((s) => s.startsWith('Open')) || '';
  const blocks = open.split(/^(?=- \*\*Q\d+)/m).filter((b) => /^- \*\*Q\d+/.test(b));
  const all = t.split(/^(?=- \*\*Q\d+)/m).filter((b) => /^- \*\*Q\d+/.test(b));
  const head = (b) => /^- \*\*(Q\d+)\s*\(([^)]*)\)[:.]?\s*([^*]*)\*\*/.exec(b) || /^- \*\*(Q\d+)()[:.]?\s*([^*]*)\*\*/.exec(b);
  const asked = (b) => /(\d{4}-\d{2}-\d{2})/.exec(head(b)?.[2] || '')?.[1] || null;
  return {
    waiting: blocks.filter((b) => !SETTLED.test(b) && !NOT_OWNERS.test(b)).map((b) => ({ id: head(b)[1], title: head(b)[3].replace(/\s+/g, ' ').trim().replace(/[.:]$/, ''), since: asked(b) })),
    asked: all.map((b) => ({ id: head(b)?.[1], on: asked(b) })).filter((q) => q.id),
    // Answers carry their date on the marker: **Answered 2026-12-03**, **Decided (PM, 2026-11-15)**.
    answered: all.flatMap((b) => [...b.matchAll(/\*\*(?:Answered|Decided)[^*\n]*?(\d{4}-\d{2}-\d{2})/g)].map((m) => ({ id: head(b)?.[1], on: m[1] }))),
  };
}
// The confirmed sprint plan on a sprint/NN branch: its date, and the owner's part still to do.
export function sprint(repo) {
  const b = git(repo, 'branch', '--show-current').trim();
  const m = /^sprint\/(\d+)$/.exec(b); if (!m) return { branch: b || null, plan: null };
  const f = `loop/sprints/${m[1].padStart(2, '0')}/plan.md`;
  const t = read(repo, f); if (t == null) return { branch: b, plan: null };
  const on = /^confirmedOn:[ \t]*(\d{4}-\d{2}-\d{2})/m.exec(t)?.[1] || null;
  const part = (/^## (?:Kimmo's|Owner's|Your) part[^\n]*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(t)?.[1] || '');
  const asks = part.split(/^(?=\d+\. )/m).filter((x) => /^\d+\. /.test(x)).map((x) => x.replace(/\s+/g, ' ').trim())
    .filter((x) => !/\bdone\b/i.test(x.slice(0, 60)))
    .map((x) => ({ title: x.replace(/^\d+\. /, '').replace(/\*\*[^*]*\*\*\s*/, '').split(/(?<=[.:])\s/)[0].replace(/[*`]/g, '').replace(/\s*\([^)]*\/[^)]*\)/g, ''), since: on }));
  return { branch: b, plan: f, confirmedOn: on, asks };
}

// ── The whole tab ────────────────────────────────────────────────────────────
export const WINDOWS = { today: 'Today', week: 'This week', sprint: 'This sprint' };
export function overview(repo, { window = 'week', now = Date.now() } = {}) {
  const sp = sprint(repo);
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const since = window === 'today' ? start.getTime() : window === 'sprint' && sp.confirmedOn ? Date.parse(`${sp.confirmedOn}T00:00:00`) : now - 7 * DAY;
  // What the window is compared with: the same span right before it; for today, yesterday up to this hour.
  const beforeWin = window === 'today' ? [since - DAY, now - DAY] : [since - (now - since), since - 1];
  const inWin = (iso) => iso && Date.parse(iso) >= since && Date.parse(iso) <= now;
  const localDay = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const inDays = (day) => day && day >= localDay(since) && day <= localDay(now);   // a date with no time: the whole day counts

  // Backlog states. Waiting: an open item that names a question still waiting on the owner. In
  // progress: an open item the confirmed sprint plan names, or one in Testing. Ready: every other open item.
  const items = backlogItems(repo).filter((it) => !it.cancelled);   // H91: a cancelled card is in no count
  const q = questions(repo);
  const waitingQ = new Set((q?.waiting || []).map((x) => x.id));
  // Only the plan's item table rows (| S5-1 | … |) say what is in the sprint; *Not in this sprint* doesn't.
  const planText = sp.plan ? (read(repo, sp.plan) || '').split('\n').filter((l) => /^\|\s*[A-Z][A-Za-z0-9]*-\d+\s*\|/.test(l)).join('\n') : '';
  const state = (it) => it.done ? 'done' : it.testing ? 'progress'
    : [...it.text.matchAll(/\bQ(\d+)\b/g)].some((m) => waitingQ.has(`Q${m[1]}`)) ? 'waiting'
    : /`needs-human`/.test(it.text) && !/\*\*confirmed\*\*/.test(it.text) ? 'waiting'
      : it.id && new RegExp(`\\b${it.id.replace(/[-]/g, '\\-')}\\b`).test(planText) ? 'progress' : 'ready';
  const counts = { done: 0, progress: 0, ready: 0, waiting: 0 };
  for (const it of items) counts[state(it)]++;
  const total = items.length;
  const pace = doneIn(repo, now - 14 * DAY, now).length / 2;   // items a week, last 2 weeks
  const open = total - counts.done;
  const doneBy = pace > 0 && open > 0 ? ymd(now + (open / pace) * 7 * DAY) : null;
  const doneInWindow = doneIn(repo, since, now).length;

  // Check runs (CONSOLE-1): in the window, and green first time over the trees first checked in it.
  const checks = jsonl(repo, 'harness/dashboard/checks.jsonl');
  const cw = checks && checks.filter((c) => inWin(c.time));
  const cf = checks && firsts(checks, since, now), call = checks && firsts(checks, -Infinity, Infinity);

  // Effort (CONSOLE-2): agent sessions that ended in the window; person minutes recorded in it.
  const effort = jsonl(repo, 'harness/dashboard/effort.jsonl');
  const agents = effort && effort.filter((e) => e.kind === 'agent' && inWin(e.end));
  const timeRec = (jsonl(repo, 'harness/time.jsonl') || []).filter((p) => typeof p.minutes === 'number');
  const people = timeRec.filter((p) => inWin(p.time));
  const costs = agents?.filter((a) => typeof a.costUsd === 'number') || [];

  // What needs the owner, oldest first.
  const needs = [
    ...(sp.asks || []).map((a) => ({ kind: 'sprint', title: a.title, since: a.since, detail: 'from the sprint plan' })),
    ...(q?.waiting || []).map((x) => ({ kind: 'question', id: x.id, title: `${x.id} · ${x.title}`, since: x.since, detail: ((h) => (h ? `holds ${h} backlog item${h > 1 ? 's' : ''}` : ''))(items.filter((it) => !it.done && new RegExp(`\\b${x.id}\\b`).test(it.text)).length) })),
  ];
  const pat = read(repo, 'harness/PATTERNS.md');
  if (pat) {
    const proposals = (pat.split(/^## /m).filter((s) => /^(Repeats|Numbers that moved|Silence)/.test(s)).join('\n').match(/^- /gm) || []).length;
    const when = (f) => Number(git(repo, 'log', '-1', '--format=%ct', '--', f).trim() || 0) * 1000;
    const pAt = when('harness/PATTERNS.md'), aAt = when('harness/ANOMALIES.md');
    if (proposals && pAt > aAt) needs.push({ kind: 'anomaly', title: `${proposals} anomaly proposal${proposals > 1 ? 's' : ''} to read`, since: ymd(pAt), detail: 'your reading, in your own words, in harness/ANOMALIES.md' });
  }
  needs.sort((a, b) => (a.since || '9').localeCompare(b.since || '9'));

  // Measures worst first; the latest rows of the status ledger.
  const measures = (() => { try { return JSON.parse(read(repo, 'harness/dashboard/measures.json')); } catch { return null; } })();
  const ORDER = ['off track', 'no data', 'calibrating', 'on track'];
  const kpis = (measures?.kpis || []).filter((k) => k.status !== 'not yet needed').sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  // H29: Weekly folds into Overview. Latest follows the picked window; What moved is each status-ledger column
  // whose value changed in the window (was -> now); What broke is the alerts in the ops log; commits are folded.
  const stLines = (read(repo, 'STATUS.md') || '').split('\n');
  const cells = (l) => l.split('|').slice(1, -1).map((x) => x.trim());
  const rows = stLines.filter((l) => /^\| \d{4}-\d{2}-\d{2}/.test(l));
  const head = stLines.find((l) => /^\|/.test(l) && !/^\| \d{4}-\d{2}-\d{2}/.test(l) && !/^\|\s*-/.test(l));
  const inRows = rows.filter((l) => inDays(cells(l)[0]?.slice(0, 10)));
  const latest = inRows.slice().reverse().slice(0, 30).map((l) => { const c = cells(l); return { at: c[0], event: c[1] }; });
  const before = rows.filter((l) => (cells(l)[0] || '').slice(0, 10) < localDay(since)).at(-1);
  const first = before ? cells(before) : inRows[0] ? cells(inRows[0]) : [], last = inRows.length ? cells(inRows.at(-1)) : [];
  const moved = (head ? cells(head) : []).map((c, i) => ({ column: c, from: first[i] ?? '', to: last[i] ?? '' })).filter((x, i) => i > 1 && last.length && x.from !== x.to);
  const opsLog = (() => { try { return JSON.parse(read(repo, 'harness/ops.json')).log || null; } catch { return null; } })();
  const broke = (opsLog ? jsonl(repo, opsLog) || [] : []).filter((e) => e.type === 'alert' && inWin(e.time))
    .map((a) => ({ time: a.time, step: a.step || '', message: a.message || '', delivered: !!a.delivered }));
  const commits = (git(repo, 'log', `--since=${new Date(since).toISOString()}`, '--format=%h%x09%ad%x09%s', '--date=short') || '').trim().split('\n').filter(Boolean)
    .map((l) => { const [hash, on, subject] = l.split('\t'); return { hash, on, subject }; });

  const figures = {
    itemsDone: doneInWindow,
    checkRuns: cw && (cw.length === 0 || cf.trees) ? { runs: cw.length, trees: cf.trees, greenFirst: cf.green } : null,
    yourMinutes: timeRec.length ? people.reduce((a, p) => a + p.minutes, 0) : null,   // a record with nothing in the window is 0, no record at all is null
    agentMinutes: agents ? Math.round(agents.reduce((a, s) => a + (s.activeMinutes || 0), 0)) : null,
    agentSessions: agents ? agents.length : null,
    costUsd: costs.length ? Math.round(costs.reduce((a, s) => a + s.costUsd, 0) * 100) / 100 : null,
    questions: q ? { answered: q.answered.filter((x) => inDays(x.on)).length, asked: q.asked.filter((x) => inDays(x.on)).length, waiting: q.waiting.length } : null,
  };
  return {
    ok: true, window, windows: WINDOWS, since: new Date(since).toISOString(), now: new Date(now).toISOString(),
    branch: sp.branch, sprintFrom: sp.confirmedOn || null,
    lastCheck: checks?.length ? checks[checks.length - 1] : null,
    figures,
    // When each record was last made: effort and measures change only on Refresh, so these can be old.
    recordedAt: { effort: mtime(repo, 'harness/dashboard/effort.jsonl'), measures: measures?.measuredAt || mtime(repo, 'harness/dashboard/measures.json'), checks: checks?.length ? checks[checks.length - 1].time || null : null },
    backlog: { total, ...counts, pace, doneBy, greenFirst: call?.trees ? { trees: call.trees, green: call.green, runs: checks.length } : null },
    headline: headline(repo, { items, since, now, before: beforeWin, done: doneInWindow }),
    quality: quality({ items, checks, first: cf, before: beforeWin }),
    needs, kpis, measuredAt: measures?.measuredAt || null, latest, moved, broke, commits,
    happened: sentences(figures, { window, needs, counts, sp }),
  };
}

// "What happened", in sentences made from the figures: the same numbers, said plainly.
function sentences(f, { window, needs, sp }) {
  const span = window === 'today' ? 'Today' : window === 'sprint' && sp.confirmedOn ? `Since the sprint plan was confirmed (${sp.confirmedOn})` : 'In the last 7 days';
  const n = (x, one, many = `${one}s`) => `${x} ${x === 1 ? one : many}`;
  const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
  const s = [];
  s.push(`${span}, ${n(f.itemsDone, 'backlog item')} ${f.itemsDone === 1 ? 'was' : 'were'} ticked done.`);
  if (f.checkRuns) s.push(f.checkRuns.runs ? `The checks ran ${n(f.checkRuns.runs, 'time')}; ${f.checkRuns.greenFirst} of ${n(f.checkRuns.trees, 'change')} passed on the first try.` : 'The checks did not run.');
  else s.push('Check runs are not measured yet.');
  if (f.agentMinutes != null) s.push(`Agents worked ${hm(f.agentMinutes)} over ${n(f.agentSessions, 'session')}${f.costUsd != null ? `, about $${f.costUsd.toFixed(2)} in tokens` : ''}.`);
  else s.push('Agent time is not measured yet.');
  s.push(f.yourMinutes != null ? `You recorded ${hm(f.yourMinutes)} of your own time.` : 'Your time is not measured yet.');
  if (needs.length) s.push(`${n(needs.length, 'thing')} ${needs.length === 1 ? 'waits' : 'wait'} on you.`);
  return s;
}
