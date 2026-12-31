// H81 (Kimmo, 2026-12-15): the sprint review on Work. Pure text in, text out: it reads a sprint's review.md and
// retro.md (the shape harness/playbooks/sprint-close.md writes) into what Work shows, and makes the edits each
// press writes to git. work.mjs reads the files and commits; nothing here touches the disk.
//   parseReview(review, retro) → { title, goal, verdict: { word, text }, items: [{ key, section, state, evidence,
//                                 answer }], lessons: [{ id, lesson, rule, gate, answer }], carried, closed, answered }
//   setItem(review, key, 'accepted' | 'rejected')   the row's Accepted? cell; the **Accepted?** line once all answered
//   setLesson(review, id, 'adopted' | 'dropped')    the review's one **Lessons decided:** line
//   addLesson(lessonsMd, lesson, n, date)           an adopted lesson into harness/LESSONS.md, once
//   markClosed(review, date)                        the **Closed:** line (Done, for a sprint merged by hand)

const cells = (l) => l.split('|').slice(1, -1).map((c) => c.trim());
const isSep = (l) => /^\|[\s|:-]+\|$/.test(l.trim());
const strip = (s) => (s || '').replace(/\*\*/g, '').replace(/`/g, '').trim();

// An Accepted? cell: empty, a dash or "not yet" is unanswered; "rejected" (or "no") is rejected; anything else
// (yes, accepted, a person's name) is accepted.
export function answerOf(cell) {
  const c = (cell || '').trim();
  if (!c || /^(—|-|–|\?)$/.test(c) || /^(not yet|waiting|pending|to do|tbd)\b/i.test(c)) return '';
  if (/^(rejected?|no)\b/i.test(c)) return 'rejected';
  return 'accepted';
}

// Every table under a "## <section>" heading that has an Accepted? column, as rows.
function tables(review) {
  const lines = (review || '').split('\n');
  const out = [];
  let section = '';
  for (let i = 0; i < lines.length; i++) {
    const h = /^## (.*)$/.exec(lines[i]);
    if (h) { section = h[1].replace(/\s*\(.*\)\s*$/, '').trim(); continue; }
    if (!/^\|/.test(lines[i]) || !/\|\s*Accepted\?\s*\|/.test(lines[i])) continue;
    const head = cells(lines[i]);
    const col = head.indexOf('Accepted?');
    for (let j = i + 1; j < lines.length && /^\|/.test(lines[j]); j++) {
      if (isSep(lines[j])) continue;
      const c = cells(lines[j]);
      out.push({ line: j, col, section, key: c[0], state: strip(c[1]), evidence: strip(c[2]), decisions: strip(c[3]), cell: c[col] || '' });
      i = j;
    }
  }
  return out;
}

const sectionText = (t, head) => { const m = new RegExp(`^## ${head}[^\\n]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(t || ''); return m ? m[1] : ''; };

export function lessonsOf(retro) {
  return sectionText(retro, 'Proposed lessons').split('\n').filter((l) => /^\|\s*[A-Z]{1,3}\d+\s*\|/.test(l)).map((l) => {
    const c = cells(l);
    return { id: c[0], lesson: strip(c[1]).replace(/^from [\d, and]+:\s*/i, ''), rule: strip(c[2]), gate: strip(c[3]) };
  });
}

const decidedLine = (review) => /^>?\s*\*\*Lessons decided:\*\*(.*)$/m.exec(review || '')?.[1] || '';
function lessonAnswer(review, id) {
  const own = new RegExp(`\\b${id}\\s+(adopted|dropped)\\b`, 'i').exec(decidedLine(review));
  if (own) return own[1].toLowerCase();
  // the way a review written in the chat records it: "Lessons: L31, L32 adopted", "adopt all"
  const t = review || '';
  if (new RegExp(`\\b${id}\\b[^\\n]*\\badopted\\b|adopt all`, 'i').test(t)) return 'adopted';
  if (new RegExp(`\\b${id}\\b[^\\n]*\\bdropped\\b|drop all`, 'i').test(t)) return 'dropped';
  return '';
}

export function parseReview(review, retro) {
  const t = review || '';
  const goalSec = sectionText(t, 'Sprint goal');
  const goal = goalSec.split('\n').filter((l) => /^>/.test(l)).map((l) => l.replace(/^>\s?/, '')).join(' ').trim();
  // the verdict: a bold word that opens a paragraph ("**Met.** Why, over one or more lines")
  const vm = /^\*\*([^*]+?)\.?\*\*\s*((?:.+\n?)*)/m.exec(goalSec);
  const verdict = vm ? { word: vm[1].replace(/\.$/, '').trim(), text: vm[2].replace(/\s*\n\s*/g, ' ').replace(/`/g, '').trim() } : { word: '', text: '' };
  const items = tables(t).map((r) => ({ key: r.key, section: r.section, state: r.state, evidence: r.evidence, decisions: r.decisions, answer: answerOf(r.cell) }));
  const lessons = lessonsOf(retro).map((l) => ({ ...l, answer: lessonAnswer(t, l.id) }));
  const carried = sectionText(t, 'Not done, carried').split('\n').map((l) => /^\s*[-*]\s+(.*)$/.exec(l)?.[1]).filter(Boolean).map(strip);
  const title = (/^# (.*)$/m.exec(t)?.[1] || '').trim();
  return {
    title, goal, verdict, items, lessons, carried,
    closed: /^>?\s*\*\*Closed:\*\*/m.test(t),
    answered: items.length > 0 && items.every((i) => i.answer) && lessons.every((l) => l.answer),
  };
}

// The first block of "> " lines: where the review keeps its status lines.
function withQuoteLine(review, re, line) {
  const lines = review.split('\n');
  const at = lines.findIndex((l) => re.test(l));
  if (at >= 0) { lines[at] = line; return lines.join('\n'); }
  const start = lines.findIndex((l) => /^>/.test(l));
  if (start < 0) { const h = lines.findIndex((l) => /^# /.test(l)); lines.splice(h + 1, 0, '', line); return lines.join('\n'); }
  let end = start; while (end + 1 < lines.length && /^>/.test(lines[end + 1])) end++;
  lines.splice(end + 1, 0, line);
  return lines.join('\n');
}

export function setItem(review, key, answer) {
  if (!['accepted', 'rejected'].includes(answer)) throw new Error('An item is accepted or rejected.');
  const rows = tables(review);
  const row = rows.find((r) => r.key === key);
  if (!row) throw new Error(`No item "${key}" in the review.`);
  const lines = review.split('\n');
  const c = lines[row.line].split('|');
  c[row.col + 1] = ` ${answer === 'accepted' ? 'Accepted' : 'Rejected'} `;
  lines[row.line] = c.join('|');
  let out = lines.join('\n');
  const all = tables(out);
  if (all.every((r) => answerOf(r.cell))) {
    const yes = all.filter((r) => answerOf(r.cell) === 'accepted').length;
    out = withQuoteLine(out, /^>?\s*\*\*Accepted\?\*\*/, `> **Accepted?** The owner accepted ${yes} of ${all.length} items in the app, ${new Date().toISOString().slice(0, 10)}.`);
  }
  return out;
}

export function setLesson(review, id, answer) {
  if (!['adopted', 'dropped'].includes(answer)) throw new Error('A lesson is adopted or dropped.');
  const now = decidedLine(review).split(',').map((s) => s.trim()).filter(Boolean).map((s) => s.split(/\s+/));
  const map = new Map(now.map(([k, v]) => [k, v]));
  map.set(id, answer);
  const list = [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true })).map(([k, v]) => `${k} ${v}`).join(', ');
  return withQuoteLine(review, /^>?\s*\*\*Lessons decided:\*\*/, `> **Lessons decided:** ${list}`);
}

export function addLesson(lessonsMd, l, n, date) {
  const tag = `Sprint ${Number(n)} retro, ${l.id};`;
  if ((lessonsMd || '').includes(tag)) return lessonsMd;
  const entry = `## ${l.lesson}\n- **Rule:** ${l.rule}\n- **Gate:** ${l.gate || 'none by script yet'}\n- **Date:** ${date} (${tag} adopted in the app)\n`;
  return `${(lessonsMd || '').replace(/\n*$/, '\n')}\n${entry}`;
}

export function markClosed(review, date) {
  if (/^>?\s*\*\*Closed:\*\*/m.test(review)) return review;
  return withQuoteLine(review, /^>?\s*\*\*Closed:\*\*/, `> **Closed:** ${date}, with Done on Work (merged into the base by hand).`);
}
