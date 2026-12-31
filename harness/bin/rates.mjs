#!/usr/bin/env node
// Backlog rates (Insight module, card `rates`). Items opened and closed per week, and the open count
// at each week's end, read from the backlog file's own git history (or a tracker's export). Flags when
// more were opened than closed three weeks running: the backlog is growing faster than it is worked.
// Shipped to installs as it is; Node only.
//   node harness/bin/rates.mjs [--weeks 12] [--until YYYY-MM-DD]     from the backlog file's history
//   node harness/bin/rates.mjs --export <file.json|file.csv> [...]   from a tracker's export instead
// The backlog: harness/choices.json's path (the Backlog card), else backlog.md, else harness/backlog.md.
// An item is a top-level "- [ ] …" line or a "## [ ] KEY. …" heading (G8); "[x]" is closed. Each
// commit that changed the file is compared with the one before: an item that appears is opened, one
// that turns [x] or leaves the file is closed. An item keeps its identity by its KEY, else its text,
// so rewording a line reads as one closed and one opened.
// An export: a JSON array, or a CSV with a header, one row per item, with a created date (created,
// createdAt, "Created At", opened) and a closed date when closed (closed, closedAt, completedAt,
// "Completed At", resolved, resolvedAt); case, spaces, - and _ don't matter. Weeks start on Monday (UTC); the flag looks at the
// last three whole weeks. A report: exit 0 once read, 1 only with nothing to read.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { where as backlogWhere } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const say = (s) => console.log(`rates: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const weeks = Number(opt('--weeks', 12)) > 0 ? Number(opt('--weeks', 12)) : 12;
const until = opt('--until', new Date().toISOString().slice(0, 10));
if (!Number.isFinite(Date.parse(until))) die(`--until wants YYYY-MM-DD, not "${until}"`);
const DAY = 864e5;
const monday = (t) => { const d = new Date(new Date(t).toISOString().slice(0, 10)); return d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY; };
const day = (t) => new Date(t).toISOString().slice(0, 10);

// Events: { at (ms), kind: "opened" | "closed" }, and a source line for the report.
let events = [], source = '';

const exp = opt('--export', null);
if (exp) {
  const f = path.resolve(ROOT, exp);
  if (!existsSync(f)) die(`no export at ${exp}`);
  const text = readFileSync(f, 'utf8');
  let items;
  if (/\.json$/i.test(f)) {
    try { const j = JSON.parse(text); items = Array.isArray(j) ? j : j.items || j.issues || j.nodes || []; } catch { die(`${exp} is not JSON`); }
  } else {
    const rows = [];
    let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((x) => x !== '')) rows.push(row); row = []; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    const [h, ...rest] = rows;
    items = rest.map((r) => Object.fromEntries((h || []).map((k, i) => [k.trim(), r[i]])));
  }
  // Field names compared without case, spaces, - or _: "Completed At" and completed_at are the same.
  const pick = (o, re) => { const k = Object.keys(o).find((x) => re.test(x.toLowerCase().replace(/[\s_-]/g, ''))); return k && o[k] ? Date.parse(o[k]) : NaN; };
  const CREATED = /^(created|createdat|createddate|opened|openedat)$/, CLOSED = /^(closed|closedat|closeddate|completed|completedat|resolved|resolvedat)$/;
  for (const o of items) {
    const a = pick(o, CREATED), b = pick(o, CLOSED);
    if (Number.isFinite(a)) events.push({ at: a, kind: 'opened' });
    if (Number.isFinite(b)) events.push({ at: b, kind: 'closed' });
  }
  if (!events.length) die(`${exp} has no created dates: it needs a column or field named created, createdAt or opened`);
  source = `the export ${exp} (${items.length} items)`;
} else {
  const files = readJson('harness/choices.json')?.modules?.intake?.backlog?.files || {};
  const backlog = backlogWhere(ROOT, files.backlog);
  if (!backlog) die('no backlog file (backlog.md, or the path in harness/choices.json): tick Backlog, or pass --export from your tracker');
  const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
  const log = git('log', '--reverse', '--format=%H%x09%aI', '--', backlog);
  if (log.status !== 0) die('not a git repository: the rates come from the backlog file\'s history');
  const commits = log.stdout.split('\n').filter(Boolean).map((l) => { const [sha, at] = l.split('\t'); return { sha, at: Date.parse(at) }; });
  if (!commits.length) die(`${backlog} has no committed history yet: commit it, and the rates start from there`);
  const parse = (text) => {
    const m = new Map();
    for (const l of text.split('\n')) {
      let x = /^## \[([ xX])\] ([\w-]+)\./.exec(l);
      if (x) { m.set(`key:${x[2]}`, x[1] !== ' '); continue; }
      x = /^[-*] \[([ xX])\] (.+)$/.exec(l);
      if (x) { const k = /^\*\*([\w-]+)[:.*]/.exec(x[2]); m.set(k ? `key:${k[1]}` : `text:${x[2].toLowerCase().replace(/\s+/g, ' ').trim()}`, x[1] !== ' '); }
    }
    return m;
  };
  let prev = new Map();
  for (const c of commits) {
    const show = git('show', `${c.sha}:${backlog}`);
    const now = show.status === 0 ? parse(show.stdout) : new Map();
    for (const [k, done] of now) {
      const was = prev.get(k);
      if (was === undefined) { events.push({ at: c.at, kind: 'opened' }); if (done) events.push({ at: c.at, kind: 'closed' }); }
      else if (!was && done) events.push({ at: c.at, kind: 'closed' });
      else if (was && !done) events.push({ at: c.at, kind: 'opened' }); // reopened
    }
    for (const [k, done] of prev) if (!now.has(k) && !done) events.push({ at: c.at, kind: 'closed' });
    prev = now;
  }
  source = `the history of ${backlog} (${commits.length} commit${commits.length === 1 ? '' : 's'})`;
}

// ── Per week ───────────────────────────────────────────────────────────────────
const end = monday(until);
const first = end - (weeks - 1) * 7 * DAY;
const table = [];
for (let w = first; w <= end; w += 7 * DAY) {
  const inW = events.filter((e) => e.at >= w && e.at < w + 7 * DAY);
  const upTo = events.filter((e) => e.at < w + 7 * DAY);
  table.push({ week: day(w), opened: inW.filter((e) => e.kind === 'opened').length, closed: inW.filter((e) => e.kind === 'closed').length, open: upTo.filter((e) => e.kind === 'opened').length - upTo.filter((e) => e.kind === 'closed').length });
}
say(`from ${source}; ${weeks} weeks to ${until} (weeks start Monday)`);
console.log('  week of    | opened | closed | open at the end');
for (const r of table) console.log(`  ${r.week} | ${String(r.opened).padStart(6)} | ${String(r.closed).padStart(6)} | ${r.open}${r.week === day(end) ? ' (this week so far)' : ''}`);
const whole = table.slice(0, -1).slice(-3);
const trend = table.length > 1 ? table.at(-1).open - table[0].open : 0;
say(`open went from ${table[0].open} to ${table.at(-1).open} (${trend >= 0 ? '+' : ''}${trend})`);
if (whole.length === 3 && whole.every((r) => r.opened > r.closed)) say(`FLAG: more opened than closed three weeks running (${whole.map((r) => `${r.opened} vs ${r.closed}`).join(', ')}): the backlog grows faster than it is worked`);
else say('no flag: opened has not outrun closed three whole weeks running');
