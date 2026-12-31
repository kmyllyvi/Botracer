// S8-4: the owner's pressed (or typed) answer is written down by the app, never by Claude.
// One open question in loop/QUESTIONS.md gets one line under it:
//   **Answered YYYY-MM-DD** (Kimmo, in the app: "<answer>")
// Without `confirm: true` nothing is written; the reply carries the exact line, so the page can show it.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { questions } from './overview.mjs';

const SETTLED = /\*\*(Answered|Decided|Parked|Built|Done|Closed)\b/;
const ymd = (d) => d.toISOString().slice(0, 10);

export function answerLine(text, today) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim().replace(/"/g, '”');
  if (!t) return null;
  return `**Answered ${today}** (Kimmo, in the app: "${t.slice(0, 300)}")`;
}

export function answerQuestion(repo, { id, text, confirm = false, today = ymd(new Date()) } = {}) {
  if (!/^Q\d{1,4}$/.test(String(id || ''))) return { ok: false, error: 'That is not a question the app can answer.' };
  const file = path.join(repo, 'loop', 'QUESTIONS.md');
  let src; try { src = readFileSync(file, 'utf8'); } catch { return { ok: false, error: 'There is no loop/QUESTIONS.md here.' }; }
  const line = answerLine(text, today);
  if (!line) return { ok: false, error: 'There is no answer to write.' };
  if (!(questions(repo)?.waiting || []).some((q) => q.id === id)) return { ok: false, error: `${id} is not waiting on you any more. Refresh first.` };
  // The block is the question's bullet, up to the next bullet or heading.
  const lines = src.split('\n');
  const open = lines.findIndex((l) => /^## Open\b/.test(l));
  let start = -1;
  for (let i = open + 1; i < lines.length && !/^## /.test(lines[i]); i++) if (new RegExp(`^- \\*\\*${id}\\b`).test(lines[i])) { start = i; break; }
  if (start < 0) return { ok: false, error: `${id} was not found under Open.` };
  let end = start + 1;
  while (end < lines.length && !/^- \*\*Q\d+/.test(lines[end]) && !/^## /.test(lines[end])) end++;
  if (SETTLED.test(lines.slice(start, end).join('\n'))) return { ok: false, error: `${id} is already answered.` };
  let last = end - 1; while (last > start && !lines[last].trim()) last--;
  const out = `  ${line}`;
  if (!confirm) return { ok: true, written: false, line: out, id };
  lines.splice(last + 1, 0, out);
  writeFileSync(file, lines.join('\n'));
  return { ok: true, written: true, line: out, id };
}
