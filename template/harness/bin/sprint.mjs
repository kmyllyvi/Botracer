#!/usr/bin/env node
// Reads the sprints and the backlog and writes harness/dashboard/sprint.json: the data behind the
// dashboard's Sprint tab (Q54). Reads only; counts what the files say, asserts nothing.
//   node harness/bin/sprint.mjs [--sprints <dir>] [--backlog <file>[,<file>…]]
//   node harness/bin/sprint.mjs --check [--sprints <dir>]   every card in the current sprint is ready (H39, checkSprint)
// Sprints: every <dir>/NN/ with a plan.md (default loop/sprints). Each plan's goal, items and
// "your part"; the review's states and acceptances when a review.md exists.
// Backlog and goals: where harness/choices.json says (the backlog card's files), else backlog.md and
// intent.md at the root (INSTALL.md G8), else under harness/, else tasks/todo.md and backlog.md
// (Botracer's own). Work is a checkbox item: a top-level "- [ ]" line, or a "## [ ] D1." heading as
// G8 writes them; in a backlog file, top-level "- **ID: …**" bullets are ideas that wait.
// Goals: the I1, I2 … entries in intent.md, each state counted from the backlog items that cite it.
// An installed project has goals and no sprint plans; Botracer has both.
// Shipped to installs as it is (template/harness/bin/, INSTALL.md Step 2.5): nothing here is Botracer's.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { plain, sentence } from './page.mjs';
import { where as backlogWhere } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => (existsSync(path.join(ROOT, f)) ? readFileSync(path.join(ROOT, f), 'utf8') : null);

// Where this project keeps its backlog and intent (G8 "On existing code": the path is in choices.json).
export function where() {
  let files = null;
  try { files = JSON.parse(read('harness/choices.json') || 'null')?.modules?.intake?.backlog?.files || null; } catch { files = null; }
  const first = (...c) => c.find((f) => f && existsSync(path.join(ROOT, f))) || null;
  const backlog = backlogWhere(ROOT, files?.backlog, ['tasks/todo.md']);
  // A backlog.md beside a to-do file holds the ideas that wait (Botracer's tasks/ does this).
  const ideas = backlog && !/(^|\/)backlog\.md$/.test(backlog) ? first(path.posix.join(path.posix.dirname(backlog), 'backlog.md')) : null;
  return { intent: first(files?.intent, 'intent.md', 'harness/intent.md'), backlog: [backlog, ideas].filter(Boolean) };
}

// The body of a "## Heading" section (up to the next heading of the same or a higher level).
function section(md, re) {
  const lines = md.split('\n');
  const i = lines.findIndex((l) => /^#{2,3}\s/.test(l) && re.test(l));
  if (i < 0) return '';
  const lvl = lines[i].match(/^#+/)[0].length;
  const end = lines.findIndex((l, j) => j > i && new RegExp(`^#{1,${lvl}}\\s`).test(l));
  return lines.slice(i + 1, end < 0 ? undefined : end).join('\n');
}

// The first markdown table in a text: [{ header: cell, … }].
function table(md) {
  const rows = md.split('\n').filter((l) => /^\s*\|/.test(l));
  if (rows.length < 2) return [];
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
  const head = cells(rows[0]).map((h) => plain(h).toLowerCase());
  return rows.slice(2).map(cells).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
const col = (row, ...names) => { for (const n of names) { const k = Object.keys(row).find((h) => h.startsWith(n)); if (k && row[k]) return row[k]; } return ''; };

const bullets = (md) => md.split('\n').filter((l) => /^- /.test(l)).map((l) => sentence(l.slice(2), 240));

// "**Title.** rest" → { title, rest }
function titled(cell) {
  const m = cell.match(/^\s*\*\*(.+?)\*\*\s*(.*)$/s);
  if (!m) return { title: sentence(cell, 120), rest: '' };
  return { title: plain(m[1]).replace(/[.:]$/, ''), rest: m[2] };
}

function stateOf(text) {
  const t = plain(text).toLowerCase();
  if (!t || t === '—' || t === '-') return { key: 'none', word: '' };
  if (/^not done|^no\b/.test(t)) return { key: 'notdone', word: 'not done' };
  if (/^done/.test(t)) return { key: 'done', word: 'done' };
  if (/^(half|partly|part)/.test(t)) return { key: 'doing', word: 'partly' };
  return { key: 'open', word: t.split(/[,.;(]/)[0].trim() };
}
function acceptedOf(text) {
  const t = plain(text).toLowerCase();
  if (!t) return { key: 'none', word: '' };
  if (/^yes/.test(t)) return { key: 'yes', word: 'yes' };
  if (/dropped/.test(t)) return { key: 'dropped', word: 'dropped' };
  if (/^no\b|^not/.test(t)) return { key: 'notdone', word: 'no' };
  return { key: 'open', word: t.split(/[,.;(]/)[0].trim() };
}

function sprint(dir, nn) {
  const rel = path.join(dir, nn);
  const plan = read(path.join(rel, 'plan.md'));
  const review = read(path.join(rel, 'review.md'));
  const goalMd = section(plan, /sprint goal/i).trim().split(/\n\s*\n/)[0] || '';
  const conf = { by: (plan.match(/confirmedBy:[ \t]*(.*)/) || [])[1] || '', on: (plan.match(/confirmedOn:[ \t]*(.*)/) || [])[1] || '' };
  const when = plain((plan.match(/^>\s*(.+)$/m) || [])[1] || '').split(/\.\s/)[0];
  const items = table(section(plan, /^#{2,3}\s+items/i)).map((r) => {
    const { title, rest } = titled(col(r, 'item'));
    return { id: plain(col(r, 'id')), title, about: rest ? sentence(rest, 200) : '', who: sentence(col(r, 'who', 'plan'), 90),
      prio: plain(col(r, 'prio')), doneWhen: sentence(col(r, 'done when'), 200) };
  }).filter((i) => i.id);
  let verdict = null; let merge = ''; const pulled = [];
  if (review) {
    const g = section(review, /sprint goal/i);
    const v = g.split('\n').find((l) => /^\*\*[^*]+\*\*/.test(l.trim()));
    if (v) {
      const para = g.slice(g.indexOf(v)).split(/\n\s*\n/)[0];
      const m = para.match(/^\s*\*\*(.+?)\*\*\s*(.*)$/s);
      verdict = { word: plain(m[1]).replace(/\.$/, ''), why: sentence(m[2], 260) };
    }
    merge = plain((review.match(/\*\*Merge [^*]+:\*\*\s*(.+)/) || [])[1] || '');
    const rows = table(section(review, /^#{2,3}\s+items/i).length ? section(review, /^#{2,3}\s+items/i) : review);
    for (const r of rows) {
      const cell = plain(col(r, 'item'));
      const id = (cell.match(/^[A-Z][A-Z0-9]*-\d+[a-z]?/) || [])[0];
      const it = items.find((x) => x.id === id);
      if (!it) continue;
      it.state = stateOf(col(r, 'state'));
      it.accepted = acceptedOf(col(r, 'accepted'));
      const note = col(r, 'state') && col(r, 'state').replace(/^\s*\*\*[^*]+\*\*[,:]?\s*/, '');
      if (note && stateOf(col(r, 'state')).key !== 'done') it.stateNote = sentence(note, 140);
    }
    for (const r of table(section(review, /pulled forward/i))) {
      pulled.push({ title: sentence(col(r, 'item'), 120), why: sentence(col(r, 'why'), 140), accepted: acceptedOf(col(r, 'accepted')) });
    }
  }
  const has = (f) => existsSync(path.join(ROOT, rel, f));
  return {
    n: Number(nn), title: plain((plan.match(/^#\s+(.+)$/m) || [])[1] || `Sprint ${Number(nn)}`).replace(/\s+plan$/i, ''),
    when, confirmed: conf, goal: plain(goalMd), verdict, merge, items, pulled,
    yourPart: bullets(section(plan, /part this week/i)),
    notIn: bullets(section(plan, /not in this sprint/i)),
    files: ['plan.md', 'log.md', 'review.md', 'retro.md', 'demo.html'].filter(has).map((f) => path.join(rel, f)),
    reviewed: !!review,
  };
}

function sprints(dir) {
  if (!existsSync(path.join(ROOT, dir))) return [];
  return readdirSync(path.join(ROOT, dir)).filter((d) => /^\d+$/.test(d) && existsSync(path.join(ROOT, dir, d, 'plan.md')))
    .sort((a, b) => Number(a) - Number(b)).map((d) => sprint(dir, d));
}

// Backlog: sections with their top-level items.
function backlogFile(rel, ideas) {
  const md = read(rel);
  if (!md) return [];
  const out = []; let cur = null; let item = null;
  const start = (title, level) => {
    const m = title.match(/^(.*?)\s*\*\(([^)]*)\)\*\s*$/);
    cur = { file: rel, title: plain(m ? m[1] : title), note: m ? plain(m[2]) : '', level, items: [] };
    out.push(cur);
  };
  const close = () => {
    if (!item) return;
    if (item.heading) {
      const field = (k) => plain((item.lines.find((l) => new RegExp(`^\\*\\*${k}\\b`, 'i').test(l)) || '').replace(/^\*\*[^*]+\*\*:?\s*/, ''));
      const cites = [...item.head.matchAll(/\((I\d+)\)/g)].map((x) => x[1]);
      const why = field('why') || plain(item.lines.find((l) => !/^\*\*/.test(l)) || '');
      cur.items.push({ id: item.id, title: plain(item.head.replace(/\s*\((I\d+)\)/g, '')).replace(/[.:]$/, ''), about: why ? sentence(why, 220) : '',
        doneWhen: field('done when') ? sentence(field('done when'), 200) : '', who: field('who') ? sentence(field('who'), 90) : '', cites, steps: item.steps, state: item.state });
      item = null;
      return;
    }
    const txt = item.lines.join(' ');
    const b = txt.match(/^\*\*(.+?)\*\*\s*(.*)$/);
    let title = b ? plain(b[1]).replace(/[.:]$/, '') : sentence(txt, 140);
    let rest = b ? b[2] : '';
    let id = (title.match(/^([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*):\s*/) || [])[1] || '';
    if (id) title = title.slice(title.indexOf(':') + 1).trim();
    else if (/^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*$/.test(title)) { id = title; title = ''; }
    rest = rest.replace(/^\s*(\*?\([^)]*\)\*?\s*[:.]?\s*)+/, '').replace(/^[:.]\s*/, '');
    if (!title) { title = sentence(rest, 140); rest = rest.slice(title.length); }
    cur.items.push({ id, title, about: rest.trim() ? sentence(rest, 220).replace(/:$/, ' …') : '', cites: [...txt.matchAll(/\((I\d+)\)/g)].map((x) => x[1]), state: item.state });
    item = null;
  };
  for (const line of md.split('\n')) {
    // "## [ ] D1. Title" (G8): a work item that is a heading; its "- [ ]" lines are its own steps.
    const hc = line.match(/^#{2,4}\s+\[( |x|X)\]\s+(.*)$/);
    if (hc) {
      close();
      if (!cur) start('Backlog', 2);
      const t = hc[2].replace(/^\*\*(.+?)\*\*/, '$1');
      const m = t.match(/^([A-Z]?\d+[a-z]?|[A-Z][A-Z0-9]*-\d+[a-z]?)[.:]\s+(.*)$/);
      item = { state: hc[1] === ' ' ? 'open' : 'done', heading: true, id: m ? m[1] : '', head: m ? m[2] : t, lines: [], steps: 0 };
      continue;
    }
    const h = line.match(/^(#{1,3})\s+(.+)$/);   // G8 writes "# Decide", "# Build"; Botracer "## …"; empty ones drop
    if (h) { close(); start(h[2], h[1].length); continue; }
    // H91: a card with a `- **cancelled**: …` line is cancelled, neither open nor done (backlog.mjs cancelledOf).
    if (item && item.state === 'open' && /^\s*- \*\*cancelled\*\*:\s*\S/.test(line)) item.state = 'cancelled';
    if (item && item.heading) {
      if (/^\s*- \[( |x|X)\]/.test(line)) item.steps++;
      else if (/^\*\*(why|done when|who)\b/i.test(line.trim()) || (!item.lines.length && line.trim() && !/^[-|>]/.test(line.trim()))) item.lines.push(line.trim());
      continue;
    }
    const c = line.match(/^- \[( |x|X)\]\s+(.*)$/);
    const idea = ideas && line.match(/^- (\*\*[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*:.*)$/);
    if (c || idea) {
      close();
      if (!cur) start('Backlog', 2);
      item = { state: c ? (c[1] === ' ' ? 'open' : 'done') : 'idea', lines: [c ? c[2] : idea[1]] };
      continue;
    }
    if (item && /^\s+([-*]|\d+\.)\s/.test(line)) item.nested = true;
    else if (item && !item.nested && /^\s+\S/.test(line)) item.lines.push(line.trim());
    if (item && /^\s+\S/.test(line)) continue;
    else if (item && line.trim() && !/^\s/.test(line)) close();
  }
  close();
  return out.filter((s) => s.items.length);
}

function backlog(files) {
  const list = files || where().backlog;
  const sections = list.flatMap((f) => backlogFile(f, /backlog\.md$/.test(f)));
  const n = (s) => sections.reduce((a, x) => a + x.items.filter((i) => i.state === s).length, 0);
  return { files: list.filter((f) => existsSync(path.join(ROOT, f))), open: n('open'), done: n('done'), ideas: n('idea'), cancelled: n('cancelled'), sections };
}

// Goals: intent.md's entries in order (G8), each state counted from the backlog items citing it, never asserted.
export function goals(file = where().intent, bl = null) {
  const intent = file && read(file);
  if (!intent) return { file: file || null, list: [] };
  const items = (bl || backlog()).sections.flatMap((s) => s.items);
  const list = intent.split(/^(?=#{2,4}\s+(?:\*\*)?I\d+\b)/m).slice(1).map((e) => {
    const id = e.match(/I\d+/)[0];
    const title = plain(e.split('\n')[0].replace(/^#+\s*(\*\*)?I\d+\b(\*\*)?[.:\s·—-]*/, ''));
    const field = (k) => plain((e.match(new RegExp(`\\*\\*${k}\\*\\*:?\\s*(.+)`, 'i')) || [])[1] || '');
    const conf = field('confirmed');
    const confirmed = !!conf && !/^not yet/i.test(conf);
    const mine = items.filter((i) => i.cites && i.cites.includes(id) && i.state !== 'idea' && i.state !== 'cancelled').map((i) => ({ done: i.state === 'done', text: `${i.id ? `${i.id}. ` : ''}${i.title}` }));
    const done = mine.filter((i) => i.done).length;
    const state = mine.length && done === mine.length ? 'done' : done ? 'doing' : confirmed ? 'confirmed' : 'draft';
    const word = { done: 'done', doing: `${done} of ${mine.length}`, confirmed: 'confirmed', draft: 'not confirmed' }[state];
    return { id, title: title || field('outcome'), outcome: field('outcome'), doneWhen: field('done when'), confirmed: conf, state, word, items: mine };
  });
  return { file, list };
}

export function collect(opts = {}) {
  const dir = opts.sprints || 'loop/sprints';
  const bl = backlog(opts.backlog);
  return { madeAt: new Date().toISOString(), sprintsDir: dir, sprints: sprints(dir), goals: goals(undefined, bl), backlog: bl };
}

// H39 (Kimmo, 2026-12-11): "if a ticket is not 'ready' it can't go into CURRENT sprint either." Ready is the loop's
// own rule, so this asks the loop: its dry run (no agent, no spend) picks or skips each card. The current sprint is
// the highest <dir>/NN/plan.md with no review.md beside it; its cards are the Items table's Card column (else its
// first column, when that names backlog cards). A card the loop skips is red with the loop's reason, unless it is
// `manual-only` or a person does it (its who starts with a name in cases.mjs CONFIRMERS). A card that only waits its
// turn (`waits on` an open card, or `blocked by` one) is ready. Writes nothing; exit 1 when any card is red.
export async function checkSprint(dir = 'loop/sprints') {
  const lines = []; let red = 0;
  const nn = existsSync(path.join(ROOT, dir)) ? readdirSync(path.join(ROOT, dir))
    .filter((d) => /^\d+$/.test(d) && existsSync(path.join(ROOT, dir, d, 'plan.md')) && !existsSync(path.join(ROOT, dir, d, 'review.md')))
    .sort((a, b) => Number(a) - Number(b)).at(-1) : null;
  if (!nn) return { red, lines: ['green sprint: no open sprint (every plan has its review); nothing to check'] };
  const rel = path.join(dir, nn, 'plan.md');
  const isCard = (s) => /^(E-[\w-]+|[A-Z]+\d+|GH-\d+)$/.test(s);
  const cards = [...new Set(table(section(read(rel), /^#{2,3}\s+items/i)).map((r) => {
    const c = plain(col(r, 'card')).match(/\b(E-[\w-]+|[A-Z]+\d+|GH-\d+)\b/)?.[1] || '';
    const id = plain(col(r, 'id'));
    return c || (isCard(id) ? id : '');
  }).filter(Boolean))];
  if (!cards.length) return { red, lines: [`green sprint: ${rel} names no backlog card; nothing to check`] };
  const loop = path.join(ROOT, 'harness/bin/loop.mjs');
  if (!existsSync(loop)) return { red, lines: [`green sprint: no loop here (harness/bin/loop.mjs); nothing to check`] };
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(LOOP_|NODE_TEST_CONTEXT$|GIT_)/.test(k)));
  const r = spawnSync(process.execPath, [loop], { cwd: ROOT, env, encoding: 'utf8', timeout: 60000 });
  if (r.status !== 0) return { red: 1, lines: [`RED   sprint: the loop's dry run failed: ${`${r.stdout}${r.stderr}`.trim().split('\n').pop()}`] };
  const picked = new Set(); const skipped = new Map();
  for (const l of r.stdout.split('\n')) {
    const p = l.match(/^pick (\S+?):/); if (p) picked.add(p[1]);
    const s = l.match(/^skip (\S+?): (.*)$/); if (s) skipped.set(s[1], s[2].split('; '));
  }
  let people = [];
  try { const f = path.join(ROOT, 'harness/bin/cases.mjs'); if (existsSync(f)) people = ((await import(pathToFileURL(f).href)).CONFIRMERS || []).map(String).filter(Boolean); } catch { people = []; }
  const byPerson = (why) => { const w = why.match(/^who is '(.*)'$/)?.[1] || ''; return people.some((n) => w.toLowerCase().startsWith(n.toLowerCase())); };
  for (const id of cards) {
    if (picked.has(id)) { lines.push(`green ${id}: ready`); continue; }
    const why = skipped.get(id);
    if (!why) { lines.push(`info  ${id}: not open in the backlog (done, cancelled or not there)`); continue; }
    if (why.some((w) => /^manual-only\b/.test(w))) { lines.push(`green ${id}: manual-only, built in a session`); continue; }
    if (why.some(byPerson)) { lines.push(`green ${id}: a person does it (${why.find(byPerson)})`); continue; }
    if (why.some((w) => /^in testing\b/.test(w))) { lines.push(`green ${id}: merged, in testing`); continue; }   // H110
    const turn = why.filter((w) => /^(waits on|blocked by) /.test(w));
    const rest = why.filter((w) => !turn.includes(w));
    if (!rest.length) { lines.push(`green ${id}: ready, ${turn.join('; ')}`); continue; }
    red++;
    lines.push(`RED   ${id}: in sprint ${Number(nn)} but the loop skips it: ${rest.join('; ')}${turn.length ? ` (and ${turn.join('; ')})` : ''}`);
  }
  lines.push(red ? `RED   sprint: ${red} of ${cards.length} cards in ${rel} are not ready; make each ready (the loop's reason above) or take it out of the sprint`
    : `green sprint: all ${cards.length} cards in ${rel} are ready`);
  return { red, lines };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url) && process.argv.includes('--check')) {
  const a = process.argv.slice(2);
  const { red, lines } = await checkSprint(a.includes('--sprints') ? a[a.indexOf('--sprints') + 1] : undefined);
  for (const l of lines) console.log(l);
  process.exit(red ? 1 : 0);
} else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const arg = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined);
  const data = collect({ sprints: arg('--sprints'), backlog: arg('--backlog') && arg('--backlog').split(',') });
  const out = path.join(ROOT, 'harness/dashboard/sprint.json');
  writeFileSync(out, `${JSON.stringify(data, null, 1)}\n`);
  const last = data.sprints.at(-1);
  console.log(`${out}: ${data.sprints.length} sprints${last ? ` (latest ${last.n}, ${last.items.length} items)` : ''}; ${data.goals.list.length} goals; backlog ${data.backlog.open} open, ${data.backlog.done} done, ${data.backlog.ideas} ideas`);
}
