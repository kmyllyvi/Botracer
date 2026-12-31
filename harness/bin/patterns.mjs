#!/usr/bin/env node
// The anomaly-finder's eyes. Reads the sightings and puts patterns in front of a person, with the
// evidence under each. It proposes; it does not decide. A report, never a gate: exits 0 once read.
//   node harness/bin/patterns.mjs             print the patterns
//   node harness/bin/patterns.mjs --write     also rewrite the script part of harness/PATTERNS.md
//                                             (what a person or the model wrote below the marker stays)
//   --sightings <dir> --sources <file> --out <file>   read and write other places (the seeds)
// What it looks for, from the sightings alone:
//   moves     a number that moved the same way three times, turned back, or jumped; a weekly series that shifted level
//   repeats   sightings that say much the same thing, in different weeks or different sources
//   silence   a connected source nobody has read for longer than its schedule
//   volume    how many sightings each source gave per week, so a quiet or loud week shows
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { latest } from './sightings.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i > -1 ? path.resolve(argv[i + 1]) : d; };
const SIGHT = opt('--sightings', path.join(ROOT, 'harness/sightings'));
const SOURCES = opt('--sources', path.join(ROOT, 'harness/anomaly-sources.json'));
const OUT = opt('--out', path.join(ROOT, 'harness/PATTERNS.md'));
const MARK = '<!-- END:script -->';
const DAY = 86400000;

// Which way worries, for the numbers that have a side. The finder only *suggests* it; a person reads it.
const LEANS = { 'git-reverts': 'up', 'git-fix-share': 'up', 'git-after-hours-share': 'up', 'git-weekend-share': 'up', gates: 'down', 'cases-confirmed': 'down', 'cases-draft': 'up', 'backlog-open': 'up', 'setup-open': 'up', 'decisions-open': 'up' };

// A source item logged with a --key counts once: its latest revision (sightings.mjs latest()).
const all = latest(existsSync(SIGHT) ? readdirSync(SIGHT).filter((f) => f.endsWith('.jsonl')).sort().flatMap((f) =>
  readFileSync(path.join(SIGHT, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))) : []);
let sources = [];
try { sources = existsSync(SOURCES) ? JSON.parse(readFileSync(SOURCES, 'utf8')).sources || [] : []; } catch { sources = []; }

const sign = (n) => (n > 0 ? 'up' : 'down');
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const monday = (d) => { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); return t.toISOString().slice(0, 10); };

// --- moves
const moves = [];
const ids = [...new Set(all.filter((s) => s.kind === 'number').map((s) => s.id))];
for (const id of ids) {
  const byDay = new Map();
  for (const s of all.filter((x) => x.kind === 'number' && x.id === id).sort((a, b) => (a.for + a.at).localeCompare(b.for + b.at))) byDay.set(s.for, s);
  const series = [...byDay.values()];
  if (series.length >= 10) {
    // A dense series (weekly numbers) is noisy: compare the last four points with the eight before, not step against step.
    const k = 4; const base = series.slice(Math.max(0, series.length - 12), series.length - k).map((x) => x.value); const rec = series.slice(-k);
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    const mb = mean(base); const mr = mean(rec.map((x) => x.value));
    const sd = Math.sqrt(mean(base.map((v) => (v - mb) ** 2)));
    const diff = mr - mb; const dir = sign(diff);
    if (base.length >= 4 && Math.abs(diff) >= 1 && Math.abs(diff) >= Math.max(2 * sd, 0.35 * Math.abs(mb))) {
      const lean = LEANS[id]; const r1 = (n) => Math.round(n * 10) / 10;
      moves.push({ id, kind: 'shift', at: rec[k - 1].for, lean: lean ? (dir === lean ? 'worrying' : 'good') : 'unclear',
        text: `${id} shifted ${dir}: the last ${k} points average ${r1(mr)}, against ${r1(mb)} over the ${base.length} before`,
        evidence: rec.map((x) => `${x.for}: ${x.value} (${x.pointer})`) });
    }
    continue;
  }
  const ch = [];
  for (let i = 1; i < series.length; i++) if (series[i].value !== series[i - 1].value) ch.push({ from: series[i - 1].value, to: series[i].value, d: series[i].value - series[i - 1].value, at: series[i].for, pointer: series[i].pointer });
  if (!ch.length) continue;
  const last = ch[ch.length - 1]; const before = ch.slice(0, -1); const lean = LEANS[id];
  const say = (dir) => (lean ? (dir === lean ? 'worrying' : 'good') : 'unclear');
  const add = (kind, text) => moves.push({ id, kind, at: last.at, text, lean: say(sign(last.d)), evidence: ch.slice(-3).map((c) => `${c.at}: ${c.from} to ${c.to} (${c.pointer})`) });
  const t3 = ch.slice(-3);
  if (t3.length === 3 && t3.every((m) => sign(m.d) === sign(last.d))) add('streak', `${id} moved ${sign(last.d)} three times in a row (${t3[0].from} to ${last.to})`);
  const prevDir = before.length ? sign(before[before.length - 1].d) : null;
  if (before.length >= 2 && before.slice(-2).every((m) => sign(m.d) === prevDir) && sign(last.d) !== prevDir) add('turn', `${id} turned ${sign(last.d)} after two moves ${prevDir} (now ${last.to})`);
  const usual = median(before.map((m) => Math.abs(m.d)));
  if (before.length >= 2 && Math.abs(last.d) >= 3 && Math.abs(last.d) >= 2 * usual) add('jump', `${id} jumped ${sign(last.d)} by ${Math.abs(last.d)} (${last.from} to ${last.to}); the usual step is ${usual}`);
}

// --- repeats: sightings that say much the same, a different week or a different source
const texts = all.filter((s) => s.kind === 'text');
const words = (t) => new Set(t.toLowerCase().replace(/[^a-zäöå0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3));
const W = texts.map((s) => words(s.text));
const jac = (a, b) => { let n = 0; for (const w of a) if (b.has(w)) n++; const u = a.size + b.size - n; return u ? n / u : 0; };
const parent = texts.map((_, i) => i);
const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
  if (monday(texts[i].for) === monday(texts[j].for) && texts[i].source === texts[j].source) continue; // the same week and place is one sighting said twice
  if (jac(W[i], W[j]) >= 0.5) parent[find(i)] = find(j);
}
const groups = new Map();
texts.forEach((s, i) => { const r = find(i); groups.set(r, [...(groups.get(r) || []), s]); });
const repeats = [...groups.values()].filter((g) => g.length >= 2).sort((a, b) => b.length - a.length);

// --- silence: a connected source not read for longer than its schedule
const silence = [];
for (const src of sources.filter((s) => s.on !== false)) {
  const beats = all.filter((s) => s.kind === 'beat' && s.source === src.id).map((s) => s.at);
  const limit = src.everyDays || 14;
  if (!beats.length) { silence.push(`${src.id} has never been read (schedule: every ${limit} days)`); continue; }
  const days = Math.floor((Date.now() - Date.parse(beats.sort().pop())) / DAY);
  if (days > limit) silence.push(`${src.id} was last read ${days} days ago (schedule: every ${limit} days)`);
}

// --- volume: text sightings per source per week, the last six weeks that have any
const weeks = [...new Set(texts.map((s) => monday(s.for)))].sort().slice(-6);
const srcIds = [...new Set(texts.map((s) => s.source))].sort();

const out = [];
const p = (l = '') => out.push(l);
p('# Patterns');
p();
p('> Proposals, not findings. Written by `harness/bin/patterns.mjs` from `harness/sightings/`; regenerated, never edit above the marker.');
p('> Read the evidence under each one, then write your own reading in `harness/ANOMALIES.md`. Where you read it differently, yours counts.');
p();
p(`${all.length} sightings read (${texts.length} text, ${all.filter((s) => s.kind === 'number').length} numbers, ${all.filter((s) => s.kind === 'beat').length} source reads).`);
p();
p('## Repeats');
p();
if (!repeats.length) p('None: no two sightings, in different weeks or sources, say much the same.');
for (const g of repeats) {
  const ds = g.map((s) => s.for).sort();
  p(`- **${g.length} similar sightings**, ${ds[0]} to ${ds[ds.length - 1]}, in ${[...new Set(g.map((s) => s.source))].join(', ')}:`);
  for (const s of g.sort((a, b) => a.for.localeCompare(b.for))) p(`  - ${s.for}: ${s.text} (${s.source}: ${s.pointer})`);
}
p();
p('## Numbers that moved');
p();
if (!moves.length) p('None: no number moved three times the same way, turned back, or jumped.');
for (const m of moves) {
  p(`- ${m.text}. Suggested lean: **${m.lean}**.`);
  for (const e of m.evidence) p(`  - ${e}`);
}
p();
p('## Silence');
p();
if (!silence.length) p('None: every connected source has been read within its schedule.');
for (const s of silence) p(`- ${s}`);
p();
p('## Sightings per week');
p();
if (!weeks.length) p('No text sightings yet.');
else {
  p(`| source | ${weeks.join(' | ')} |`);
  p(`|---|${weeks.map(() => '---').join('|')}|`);
  for (const id of srcIds) p(`| ${id} | ${weeks.map((w) => texts.filter((s) => s.source === id && monday(s.for) === w).length).join(' | ')} |`);
}
p();
p(MARK);

const script = out.join('\n');
console.log(script.replace(MARK, '').trimEnd());
if (argv.includes('--write')) {
  const keep = existsSync(OUT) && readFileSync(OUT, 'utf8').includes(MARK) ? readFileSync(OUT, 'utf8').split(MARK).slice(1).join(MARK) : '\n\n## Model reading\n\n_Written by the anomaly-finder: themes in its own words, each with its evidence, a confidence and another way to read it._\n';
  writeFileSync(OUT, `${script}${keep}`);
  console.log(`\npatterns: wrote ${path.relative(ROOT, OUT)}`);
}
