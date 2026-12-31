#!/usr/bin/env node
// Reads the anomaly log's three files and writes harness/dashboard/anomalies.json, the data behind
// the Anomalies tab (weekly.mjs, Q54). Reads only: it never writes a reading, never rates.
//   harness/PATTERNS.md   the finder's proposals (script part above the marker, model part below)
//   harness/ANOMALIES.md  the person's readings (## Log); theirs wins where they differ
//   harness/sightings/    the raw sightings, counted per source
// A proposal counts as read when a log entry names it: its title's opening words appear in the
// entry's pattern or in its proposed: part.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { plain } from './page.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => (existsSync(path.join(ROOT, f)) ? readFileSync(path.join(ROOT, f), 'utf8') : '');

function part(md, title) {
  const i = md.search(new RegExp(`^## ${title}\\s*$`, 'mi'));
  if (i < 0) return '';
  const rest = md.slice(i).split('\n').slice(1).join('\n');
  const end = rest.search(/^## |^<!-- END/m);
  return (end < 0 ? rest : rest.slice(0, end)).trim();
}

// "- top line\n  - sub\n  - sub" → [{ text, sub: [] }]; a "None: …" paragraph → [].
function list(md) {
  const out = [];
  for (const l of md.split('\n')) {
    if (/^- /.test(l)) out.push({ text: plain(l.slice(2)), sub: [] });
    else if (/^\s+- /.test(l) && out.length) out.at(-1).sub.push(plain(l.trim().slice(2)));
  }
  return out;
}

function proposals(md) {
  const model = md.split(/^## Model reading\s*$/m)[1] || '';
  return model.split(/^### /m).slice(1).map((block) => {
    const [titleLine, ...body] = block.split('\n');
    const m = titleLine.match(/^(\d+)\.\s*(.+)$/);
    const title = plain(m ? m[2] : titleLine);
    const low = /\(low confidence\)\s*$/i.test(title);
    const f = {};
    for (const l of body.join('\n').split(/\n(?=- )/)) {
      const t = l.replace(/^- /, '').replace(/\n\s*/g, ' ');
      for (const seg of t.split(/(?<=\.)\s+(?=\*\*[^*]+:\*\*)/)) {
        const k = seg.match(/^\*\*([^*]+?):\*\*\s*(.*)$/s);
        if (k) f[k[1].toLowerCase()] = plain(k[2]);
      }
    }
    return {
      n: m ? Number(m[1]) : 0, title: title.replace(/\s*\(low confidence\)\s*$/i, ''),
      evidence: (f.evidence || '').split(/\s+·\s+/).filter(Boolean),
      since: f.since || '', trend: f.trend || '', confidence: f.confidence || (low ? 'low' : ''),
      other: f['another reading'] || '', confirm: f['would confirm'] || '', wrong: f['would show it wrong'] || '',
      gap: f['possible gap to say aloud'] || '',
    };
  });
}

function readings(md) {
  const log = md.split(/^## Log\s*$/m)[1] || '';
  return log.split('\n').filter((l) => /^- \*\*/.test(l)).map((l) => {
    const [head, ...parts] = l.slice(2).split(/\s+·\s+/);
    const h = head.match(/^\*\*([^*]+)\*\*\s*(.*)$/) || [];
    const f = Object.fromEntries(parts.map((p) => { const k = p.match(/^(\w+):\s*(.*)$/); return k ? [k[1], plain(k[2])] : ['', p]; }));
    return { date: h[1] || '', pattern: plain(h[2] || ''), proposed: f.proposed || '', reading: f.reading || '', status: f.status || '', by: f.by || '' };
  });
}

function sightings() {
  const dir = path.join(ROOT, 'harness/sightings');
  if (!existsSync(dir)) return { total: 0, text: 0, numbers: 0, bySource: [] };
  const rows = readdirSync(dir).filter((f) => f.endsWith('.jsonl')).flatMap((f) => readFileSync(path.join(dir, f), 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })).filter(Boolean);
  const seen = rows.filter((r) => r.kind === 'text' || r.kind === 'number' || r.text || r.value !== undefined);
  const by = {};
  for (const r of seen) { const s = (by[r.source] ||= { source: r.source, count: 0, last: '' }); s.count++; if ((r.for || '') > s.last) s.last = r.for || ''; }
  return { total: seen.length, text: seen.filter((r) => r.kind === 'text').length, numbers: seen.filter((r) => r.kind !== 'text').length, bySource: Object.values(by).sort((a, b) => b.count - a.count) };
}

export function collect() {
  const pm = read('harness/PATTERNS.md');
  const am = read('harness/ANOMALIES.md');
  const props = proposals(pm);
  const reads = readings(am);
  const key = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).slice(0, 4).join(' ');
  for (const p of props) {
    const k = key(p.title);
    const hit = reads.find((r) => key(r.pattern).includes(k) || r.proposed.toLowerCase().replace(/[^a-z0-9 ]/g, '').includes(k));
    p.reading = hit || null;
  }
  const weekTable = part(pm, 'Sightings per week').split('\n').filter((l) => /^\|/.test(l) && !/^\|[-| ]+\|$/.test(l))
    .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  return {
    madeAt: new Date().toISOString(),
    hasFiles: { patterns: !!pm, anomalies: !!am },
    summary: plain((pm.match(/^\d+ sightings read.*$/m) || [''])[0]),
    modelNote: plain((pm.match(/^_Written by the anomaly-finder[^\n]*_$/m) || [''])[0].replace(/^_|_$/g, '')),
    repeats: list(part(pm, 'Repeats')), moved: list(part(pm, 'Numbers that moved')), silence: list(part(pm, 'Silence')),
    weekTable, proposals: props, readings: reads,
    watching: reads.filter((r) => /^watching/i.test(r.status)).length,
    waiting: props.filter((p) => !p.reading).length,
    sightings: sightings(),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const d = collect();
  writeFileSync(path.join(ROOT, 'harness/dashboard/anomalies.json'), `${JSON.stringify(d, null, 1)}\n`);
  console.log(`anomalies: ${d.proposals.length} proposals, ${d.waiting} waiting for a reading, ${d.readings.length} readings, ${d.sightings.total} sightings`);
}
