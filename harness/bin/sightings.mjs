#!/usr/bin/env node
// The anomaly-logger's pen. Appends raw sightings to harness/sightings/YYYY-MM.jsonl and checks
// them. It records what was seen and nothing else: no category, no severity, no judgement.
//   node harness/bin/sightings.mjs add --source <id> --pointer <where> --text "<what was seen>" [--for YYYY-MM-DD] [--key <item id>]
//     --key: the source item's own stable id (a message id, a ticket number, file#heading). The same
//     source and key is the same item: different text is a new revision of it, not a second sighting.
//   node harness/bin/sightings.mjs add --source <id> --pointer <where> --id <name> --value <n> [--for YYYY-MM-DD]
//   node harness/bin/sightings.mjs beat --source <id> [--found <n>]   "I read this source", even when it held nothing
//   node harness/bin/sightings.mjs snapshot [--all] [--status <file>] numbers from STATUS.md (last row, or every row)
//   node harness/bin/sightings.mjs check                              every line parses and has its fields
// History mode (a repo with a past): read it in slices, oldest first, and stop and resume freely.
//   node harness/bin/sightings.mjs git --since YYYY-MM-DD [--repo <path>]   weekly numbers from git history (no model needed)
//   node harness/bin/sightings.mjs next --source <id> --since YYYY-MM-DD [--days 7]   the next slice not yet read: "<from> <to>"
//   node harness/bin/sightings.mjs beat --source <id> --for <from> --through <to> --found <n>   marks a slice read
// --dir <folder> reads and writes another sightings folder (the seeds). Fails closed on bad input.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const cmd = argv[0];
const flag = (n) => { const i = argv.indexOf(n); return i > -1 ? argv[i + 1] : undefined; };
const DIR = flag('--dir') ? path.resolve(flag('--dir')) : path.join(ROOT, 'harness/sightings');
const STATUS = flag('--status') ? path.resolve(flag('--status')) : path.join(ROOT, 'STATUS.md');
const die = (m) => { console.error(`sightings: ${m}`); process.exit(1); };

const MAX_TEXT = 300;
// A cheap guard for the privacy default: sightings are about the team and the customers, never a named person.
const PERSONAL = /(^|\s)@\w+|\S+@\S+\.\S+/;

export function readAll(dir = DIR) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.jsonl')).sort().flatMap((f) =>
    readFileSync(path.join(dir, f), 'utf8').split('\n').filter(Boolean).map((l, i) => {
      try { return JSON.parse(l); } catch { throw new Error(`${f} line ${i + 1} is not JSON`); }
    }));
}
const keyOf = (s) => [s.kind, s.source, s.pointer, s.text, s.id, s.value, s.for].join('\u0001');
// One sighting per source item: with a --key, only its latest revision counts.
export const itemOf = (s) => (s.key ? `${s.source}\u0001${s.key}` : null);
export function latest(all) {
  const last = new Map();
  all.forEach((s, i) => { const k = itemOf(s); if (k) last.set(k, i); });
  return all.filter((s, i) => { const k = itemOf(s); return !k || last.get(k) === i; });
}

function append(rec) {
  const all = readAll();
  if (rec.kind !== 'beat' && new Set(all.map(keyOf)).has(keyOf(rec))) return false;
  const k = itemOf(rec);
  if (k) {
    const prev = all.filter((s) => itemOf(s) === k);
    if (prev.length && prev[prev.length - 1].text === rec.text) return false;
    if (prev.length) rec.rev = prev.length + 1;
  }
  mkdirSync(DIR, { recursive: true });
  appendFileSync(path.join(DIR, `${rec.at.slice(0, 7)}.jsonl`), `${JSON.stringify(rec)}\n`);
  return true;
}
const now = () => new Date().toISOString();
const day = (s) => { if (s && !/^\d{4}-\d{2}-\d{2}$/.test(s)) die(`--for must be YYYY-MM-DD, got "${s}"`); return s; };

const addDays = (d, n) => { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const monday = (d) => { const t = new Date(`${d}T00:00:00Z`); return addDays(d, -((t.getUTCDay() + 6) % 7)); };

// STATUS.md: the table's header names the columns, each dated row is one checkpoint.
const TRACKED = [
  ['gates', 'gates', (c) => { const m = /(\d+) of (\d+)/.exec(c); return m ? Math.round((+m[1] / +m[2]) * 100) : null; }],
  ['cases-confirmed', 'cases confirmed'], ['cases-draft', 'cases draft'], ['backlog-open', 'backlog open'],
  ['setup-open', 'setup open'], ['decisions-open', 'decisions open'], ['lessons', 'lessons'],
];
function statusRows() {
  if (!existsSync(STATUS)) { console.log('sightings: no STATUS.md here, nothing to snapshot'); process.exit(0); }
  const lines = readFileSync(STATUS, 'utf8').split('\n').filter((l) => l.startsWith('|'));
  const header = lines.find((l) => /^\|\s*date/.test(l));
  if (!header) return [];
  const names = header.split('|').slice(1, -1).map((s) => s.trim());
  return lines.filter((l) => /^\|\s*\d{4}-\d{2}-\d{2}/.test(l)).map((l) => {
    const cells = l.split('|').slice(1, -1).map((s) => s.trim());
    return Object.fromEntries(names.map((n, i) => [n, cells[i] ?? '']));
  });
}

// Run as a command only when called directly (also through a symlink); patterns.mjs imports latest().
const isMain = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (!isMain) {
  // imported: export only
} else if (cmd === 'add') {
  const source = flag('--source'); const pointer = flag('--pointer'); const text = flag('--text');
  const id = flag('--id'); const value = flag('--value');
  if (!source || !pointer) die('add needs --source and --pointer (where it can be found again)');
  const rec = { at: now(), for: day(flag('--for')) || now().slice(0, 10), source, pointer };
  if (value !== undefined) {
    if (!id || Number.isNaN(Number(value))) die('a number needs --id and a numeric --value');
    Object.assign(rec, { kind: 'number', id, value: Number(value) });
  } else {
    if (!text) die('add needs --text (what was seen) or --id with --value');
    if (text.length > MAX_TEXT) die(`--text is ${text.length} characters, at most ${MAX_TEXT}: say what you saw, not the whole message`);
    if (PERSONAL.test(text)) die('--text names a person (an @mention or an email): write it at team level, such as "a developer" or "the client"');
    Object.assign(rec, { kind: 'text', text });
    if (flag('--key')) rec.key = flag('--key');
  }
  const added = append(rec);
  console.log(!added ? 'sightings: already there, not added' : rec.rev ? `sightings: revision ${rec.rev} of ${rec.key}, the earlier one no longer counts` : 'sightings: added 1');
} else if (cmd === 'beat') {
  const source = flag('--source');
  if (!source) die('beat needs --source');
  const rec = { at: now(), for: day(flag('--for')) || now().slice(0, 10), kind: 'beat', source };
  if (flag('--through')) rec.through = day(flag('--through'));
  if (flag('--found') !== undefined) rec.found = Number(flag('--found'));
  append(rec); console.log(`sightings: read ${source}`);
} else if (cmd === 'snapshot') {
  const rows = statusRows(); const take = argv.includes('--all') ? rows : rows.slice(-1);
  let added = 0;
  for (const r of take) {
    const when = r['date (UTC)'];
    for (const [id, col, num] of TRACKED) {
      const cell = r[col] ?? ''; const m = /-?\d+(\.\d+)?/.exec(cell);
      const value = num ? num(cell) : (m ? +m[0] : null);
      if (value === null) continue;
      if (append({ at: now(), for: when.slice(0, 10), source: 'repo:STATUS.md', pointer: `STATUS.md row ${when}`, kind: 'number', id, value })) added++;
    }
  }
  append({ at: now(), for: now().slice(0, 10), kind: 'beat', source: 'repo:STATUS.md', found: added });
  console.log(`sightings: snapshot added ${added} numbers from ${take.length} row(s)`);
} else if (cmd === 'next') {
  const source = flag('--source'); const since = day(flag('--since')); const days = Number(flag('--days')) || 7;
  if (!source || !since) die('next needs --source and --since');
  const done = readAll().filter((s) => s.kind === 'beat' && s.source === source && s.through).map((s) => s.through).sort();
  const from = done.length ? addDays(done[done.length - 1], 1) : since; const today = now().slice(0, 10);
  if (from > today) console.log('done: caught up to today');
  else { const to = addDays(from, days - 1); console.log(`${from} ${to > today ? today : to}`); }
} else if (cmd === 'git') {
  const since = day(flag('--since')); if (!since) die('git needs --since YYYY-MM-DD');
  const repo = flag('--repo') ? path.resolve(flag('--repo')) : ROOT;
  const r = spawnSync('git', ['-C', repo, 'log', `--since=${since}`, '--no-color', '--pretty=format:%aI%x09%P%x09%s'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) die(`git log failed in ${repo}: ${r.stderr.trim()}`);
  const wk = new Map();
  for (const line of r.stdout.split('\n').filter(Boolean)) {
    const [iso, parents, subj = ''] = line.split('\t'); const d = iso.slice(0, 10); const hour = Number(iso.slice(11, 13));
    const dow = new Date(`${d}T00:00:00Z`).getUTCDay(); const w = wk.get(monday(d)) || { n: 0, merges: 0, reverts: 0, fix: 0, after: 0, weekend: 0 };
    w.n++; if (parents.trim().split(' ').length > 1) w.merges++; if (/^revert\b/i.test(subj)) w.reverts++;
    if (/\b(fix|bug|hotfix|patch)/i.test(subj)) w.fix++; if (hour < 8 || hour >= 18) w.after++; if (dow === 0 || dow === 6) w.weekend++;
    wk.set(monday(d), w);
  }
  const lastFull = addDays(monday(now().slice(0, 10)), -7); let added = 0;
  for (let w = monday(since); w <= lastFull; w = addDays(w, 7)) {
    const v = wk.get(w) || { n: 0, merges: 0, reverts: 0, fix: 0, after: 0, weekend: 0 };
    const nums = [['git-commits', v.n], ['git-merges', v.merges], ['git-reverts', v.reverts]];
    if (v.n) nums.push(['git-fix-share', Math.round((100 * v.fix) / v.n)], ['git-after-hours-share', Math.round((100 * v.after) / v.n)], ['git-weekend-share', Math.round((100 * v.weekend) / v.n)]);
    for (const [id, value] of nums) if (append({ at: now(), for: w, source: 'repo:git', pointer: `git log, week of ${w}`, kind: 'number', id, value })) added++;
  }
  append({ at: now(), for: monday(since), through: lastFull, kind: 'beat', source: 'repo:git', found: added });
  console.log(`sightings: git history added ${added} weekly numbers (${monday(since)} to ${lastFull})`);
} else if (cmd === 'check') {
  let all; try { all = readAll(); } catch (e) { die(e.message); }
  const bad = all.filter((s) => !s.at || !s.for || !s.source || !['text', 'number', 'beat'].includes(s.kind)
    || (s.kind === 'text' && (!s.text || !s.pointer)) || (s.kind === 'number' && (!s.id || typeof s.value !== 'number')));
  if (bad.length) die(`${bad.length} of ${all.length} sightings are missing a field`);
  console.log(`sightings: ${all.length} lines, all well formed`);
} else die('usage: sightings.mjs add | beat | snapshot | git | next | check');
