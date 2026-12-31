#!/usr/bin/env node
// The backlog's one door (H13, E13-1). Every script reads the backlog through here, never the file itself,
// so a tracker (GitHub Issues, Linear) can later sit behind the same door. One home per install, no sync
// (Kimmo, 2026-12-07). What every home must do: docs/connections/backlog-home.md.
//
//   import { open } from './backlog.mjs';  const bl = open(root);  bl.list(); bl.read('H13');  bl.edit(id, field, value, { was }) (H66)
//   bl.rev(); bl.move(id, { before | after, rev }) (H34: a card's block put above or below another's)
//   bl.epics(); bl.moveEpic(id, { before | after, rev, shown }) (H116: the epics' list under `# Epics`)
//   epicOrder(items, epics) and epicOf(item): the one order the board, Build next and the loop share (H116)
//   node harness/bin/backlog.mjs [--json]          lists the items
//
//   node harness/bin/backlog.mjs check             one small real read of the home (doctor.mjs's canary)
//   node harness/bin/backlog.mjs import            once, at install: backlog.md's cards into GitHub Issues
//
// The home is harness/choices.json → backlogHome: "file" (the default; the file is choices.json → backlog,
// else backlog.md) or "github" (H14, E13-2: choices.json → backlogRepo "owner/name", read through gh, which
// signs in on its own: no token here). docs/connections/github-issues.md says how the GitHub home maps.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FIELD = /^\s*[-*]?\s*\*\*([a-z][a-z -]*)\*\*\s*:?\s*(.*)$/i;
export const ITEM = /^(#{2,6})\s+\[( |x|X)\]\s+((?:E-[\w-]+)|(?:[A-Z]\d+[a-z]?))\.\s+(.*)$/;

export function fieldsOf(lines) {
  const f = {};
  for (const l of lines) { const m = l.match(FIELD); if (m) f[m[1].toLowerCase().trim()] ??= m[2].replace(/`/g, '').trim(); }
  return f;
}

// A field's value with the lines under it (H36): `acceptance criteria` is a numbered list on the lines after
// its own, so the value runs on until the next field or a line that isn't indented. `raw` keeps the backticks:
// the value as written, the one an edit shows and writes back (H66), so an unchanged part stays as it was.
export function blockOf(lines, name, { raw = false } = {}) {
  const at = lines.findIndex((l) => { const m = l.match(FIELD); return m && m[1].toLowerCase().trim() === name; });
  if (at < 0) return '';
  const out = [lines[at].match(FIELD)[2]];
  // A blank line inside the list, or a list written flush-left (`1. one`), still belongs to the field.
  for (const l of lines.slice(at + 1)) { if (FIELD.test(l) || !(/^\s+\S/.test(l) || /^\s*$/.test(l) || /^\d+\.\s/.test(l))) break; out.push(l.trim()); }
  const v = out.filter(Boolean).join('\n');
  return (raw ? v : v.replace(/`/g, '')).trim();
}

// "Kimmo, 2026-12-08 (...)" → { by, on }; anything without a name and a date is not a confirmation.
export function confirmedOf(v) {
  const m = String(v || '').match(/^\s*([^,(]+?)\s*,\s*(\d{4}-\d{2}-\d{2})/);
  return m ? { by: m[1].trim(), on: m[2] } : null;
}

// H91: "Kimmo, 2026-12-20 (\"not needed after all\")" → { by, on, why }. A cancelled card stays [ ] (done is the
// loop's or the merge's); the loop never picks it and it blocks nobody. Without a name and a date it is no cancel.
export function cancelledOf(v) {
  const c = confirmedOf(v);
  if (!c) return null;
  const rest = String(v).replace(/^\s*[^,(]+?\s*,\s*\d{4}-\d{2}-\d{2}/, '').trim();
  const why = rest.replace(/^[,:;.\s-]+/, '').replace(/^\((.*)\)$/s, '$1').trim().replace(/^"(.*)"$/s, '$1').trim();
  return { ...c, why };
}

// H110 (Kimmo, 2026-12-26: "keep the card open until a test install doesn't mean not merge it"): a card whose work is
// merged but whose criteria still name a live try, "a test install" or "a real run", stays [ ] with
// `- **state**: testing` until the try is made. The loop never picks it, and it blocks nobody: its code is on the base.
const LIVE_TRY = /\b(test[- ]installs?|real[- ]runs?)\b/i;
// The acceptance criteria and the done when, one entry each: a numbered or bulleted line is one criterion (with the
// lines it runs on to), plain text is split at `;` and at a sentence's end.
function criteriaOf(body) {
  const out = [];
  for (const name of ['acceptance criteria', 'done when']) {
    const mine = [];
    for (const l of blockOf(body, name).split('\n').filter(Boolean)) {
      const m = l.match(/^(?:\d+[.)]|[-*])\s+(.*)$/);
      if (m) mine.push({ text: m[1], one: true }); else if (mine.length) mine.at(-1).text += ` ${l}`; else mine.push({ text: l });
    }
    for (const c of mine) out.push(...(c.one ? [c.text] : c.text.split(/;\s+|(?<=\.)\s+(?=[A-Z])/)));
  }
  return [...new Set(out.map((c) => c.trim()).filter(Boolean))];
}
// The criteria that name a live try, joined; '' when none does, so the card is done at its merge.
export const liveTryOf = (body) => criteriaOf(body).filter((c) => LIVE_TRY.test(c)).join('; ');
// What a card in Testing still waits on: its live try, else (the state was set by hand) every criterion it has.
export const leftToTry = (body) => liveTryOf(body) || criteriaOf(body).join('; ');

// The epic a card's title names: "(E15-2) Spoken replies" and "(E11) …" → E15, E11.
export const epicIn = (title) => (String(title || '').match(/\((E\d+)[-)]/) || [])[1] || '';

export function parse(text) {
  const lines = text.split('\n');
  const items = []; let section = ''; const parents = [];
  lines.forEach((l, i) => {
    const top = l.match(/^#\s+(.*)$/);
    if (top) { section = top[1].trim(); parents.length = 0; return; }
    const m = l.match(ITEM);
    if (!m) return;
    const depth = m[1].length;
    while (parents.length && parents.at(-1).depth >= depth) parents.pop();
    let end = i + 1; while (end < lines.length && !/^#{1,6}\s/.test(lines[end])) end++;
    const body = lines.slice(i + 1, end), fields = fieldsOf(body), title = m[4].trim();
    const it = {
      line: i, depth, done: m[2] !== ' ', id: m[3], title, section, under: parents.at(-1)?.id || '', body, fields,
      labels: [...title.matchAll(/`([a-z][\w-]*)`/g)].map((x) => x[1]),
      epic: epicIn(title),
      confirmed: confirmedOf(fields.confirmed), cancelled: cancelledOf(fields.cancelled), testing: m[2] === ' ' && !cancelledOf(fields.cancelled) && /^testing\b/i.test(fields.state || ''), doneWhen: fields['done when'] || '', who: fields.who || '',
      // H36: new cards carry acceptance criteria and a test plan; an old card's done when stands in for its AC.
      acceptance: blockOf(body, 'acceptance criteria') || fields['done when'] || '', testPlan: blockOf(body, 'test plan'),
    };
    items.push(it); parents.push(it);
  });
  return { lines, items };
}

// ── the epics (H116) ───────────────────────────────────────────────────────────────────────
// The Backlog is grouped by epic. The groups' order and names are a list under the heading `# Epics`, one line
// each: `- E15 Voice chat`, and `- none` for the cards with no epic. → [{ id, name, line }], the first of a
// repeated id; [] with no such heading.
const EPICS = /^#\s+Epics\s*$/i, EPIC = /^\s*[-*]\s+(E\d+|none)\b[\s:.,]*(.*)$/i;
export const NO_EPIC = 'none';
export function epicsOf(lines) {
  const out = [];
  const h = lines.findIndex((l) => EPICS.test(l));
  for (let i = h + 1; h >= 0 && i < lines.length && !/^#{1,6}\s/.test(lines[i]); i++) {
    const m = lines[i].match(EPIC); if (!m) continue;
    const id = m[1].toLowerCase() === NO_EPIC ? NO_EPIC : m[1].toUpperCase();
    if (!out.some((e) => e.id === id)) out.push({ id, name: m[2].trim(), line: i });
  }
  return out;
}
// The group a card is in: its epic, else none. Triage's E-… errors are in no group ('' here): they come first.
export const epicOf = (it) => (/^E-/.test(it.id) ? '' : it.epic || NO_EPIC);
// The groups' ids, top to bottom: the listed ones, then the rest in file order. A done card holds its epic's
// place too, so an epic doesn't sink when its first card is built and the loop goes on in the order shown.
export function epicOrder(items, epics = []) {
  return [...new Set([...epics.map((e) => e.id), ...items.map(epicOf).filter(Boolean)])];
}
// The part of the file a card waits in, '' where the loop builds: outside Build and Harden, or under a decision.
const waitsIn = (it) => (!/^(build|harden)\b/i.test(it.section) ? it.section || 'no section' : /^D\d/.test(it.under) ? it.under : '');
// A move changes the order, never whether a card can be built (H116): the first open card it would carry into or
// out of a part the loop skips, in one line; '' when there is none.
function carried(id, before, after) {
  const parts = (items) => new Map(items.filter((i) => !i.done && !i.cancelled).map((i) => [i.id, waitsIn(i)]));
  const was = parts(before), now = parts(after);
  const x = [id, ...was.keys()].find((k) => was.has(k) && was.get(k) !== now.get(k));
  if (!x) return '';
  const why = 'a move changes the order, never whether a ticket can be built';
  if (x !== id) return `${id} can't go there: it would change what ${x} waits under (${was.get(x) || now.get(x)}), and ${why}.`;
  return was.get(x) ? `${id} waits under ${was.get(x)}, which the loop skips, so it can't leave it: ${why}.`
    : `${id} can't go there: the loop skips what is under ${now.get(x)}, and ${why}.`;
}

// Where the backlog file is: the one choices.json names, else backlog.md, else harness/backlog.md (the places
// the scripts looked before H13; now only here).
export function where(root, named, more = []) {
  return [named, 'backlog.md', 'harness/backlog.md', ...more].find((f) => f && existsSync(path.join(root, f))) || null;
}

// The "file" home: backlog.md (or the file choices.json names) in the repo.
function fileHome(root, file) {
  const p = path.join(root, file);
  const load = () => (existsSync(p) ? parse(readFileSync(p, 'utf8')) : { lines: [], items: [] });
  return {
    home: 'file', where: file,
    text: () => (existsSync(p) ? readFileSync(p, 'utf8') : ''),
    lines: () => load().lines,
    list: () => load().items,
    read: (id) => load().items.find((i) => i.id === id) || null,
    // Tick an item done: the only write a script makes; proposing and confirming are a person's edits.
    close: (id) => {
      const b = load(); const it = b.items.find((i) => i.id === id);
      if (!it || it.done) return false;
      b.lines[it.line] = b.lines[it.line].replace(/\[ \]/, '[x]');
      writeFileSync(p, b.lines.join('\n')); return true;
    },
    // Change one field of a card (H66): the app's own write when a person edits the open card. `was` is the
    // value the person saw (valueOf below, '' for a field the card lacks); if the file says something else
    // now, the edit is refused and nothing is written. Only the field's own lines change; a field the card
    // lacks is added after its last line, so an old card keeps every line it had.
    edit: (id, field, value, { was } = {}) => {
      const b = load(); const it = b.items.find((i) => i.id === id);
      if (!it) return { ok: false, error: `There is no card ${id} in the backlog.` };
      const f = String(field || '').toLowerCase().trim();
      if (!/^[a-z][a-z -]*$/.test(f)) return { ok: false, error: `"${field}" is not a field name.` };
      const v = String(value ?? '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
      if (was !== undefined && norm(was) !== norm(valueOf(it, f))) return { ok: false, error: `The backlog changed since ${id} was read; nothing was written. Refresh to see what it says now.` };
      const lines = b.lines.slice();
      if (f === 'title') {
        if (!v || v.includes('\n')) return { ok: false, error: 'A title is one line, and not empty.' };
        const m = lines[it.line].match(ITEM);
        lines[it.line] = `${m[1]} [${m[2]}] ${m[3]}. ${v}`;
      } else {
        const body0 = it.line + 1, body = it.body;
        const at = body.findIndex((l) => { const m = l.match(FIELD); return m && m[1].toLowerCase().trim() === f; });
        const head = (at >= 0 ? body[at].match(/^(\s*[-*]?\s*)\*\*/)[1] : '') || '- ';
        const out = !v ? [] : v.includes('\n') ? [`${head}**${f}**:`, ...v.split('\n').map((l) => `  ${l}`)] : [`${head}**${f}**: ${v}`];
        if (at >= 0) {
          let last = at;   // the field's own lines: the ones blockOf reads, trailing blank lines left alone
          for (let j = at + 1; j < body.length; j++) {
            const l = body[j];
            if (FIELD.test(l) || !(/^\s+\S/.test(l) || /^\s*$/.test(l) || /^\d+\.\s/.test(l))) break;
            if (/\S/.test(l)) last = j;
          }
          lines.splice(body0 + at, last - at + 1, ...out);
        } else if (out.length) {
          let end = body.length - 1; while (end >= 0 && !/\S/.test(body[end])) end--;
          lines.splice(body0 + end + 1, 0, ...out);
        }
      }
      writeFileSync(p, lines.join('\n'));
      return { ok: true };
    },
    // The file as read, named (H34): a write made on an older reading is refused, never merged.
    ordered: true,
    rev: () => revOf(existsSync(p) ? readFileSync(p, 'utf8') : ''),
    // Put a card's block (its ## line down to the line before the next heading) above or below another card's
    // (H34, a person sorting the Backlog). No other line changes. `rev` is the file as the person saw it; if the
    // file changed since, nothing is written, nor when a card would enter or leave a part the loop skips (H116).
    // Which cards may be moved where is otherwise the caller's rule.
    move: (id, { before, after, rev } = {}) => {
      const text = existsSync(p) ? readFileSync(p, 'utf8') : '';
      if (rev !== undefined && rev !== revOf(text)) return { ok: false, error: STALE };
      const to = before ?? after;
      if (!to) return { ok: false, error: `Say where ${id} goes: above or below another card.` };
      // The file's end (its trailing blank lines and last newline) is set aside, so the last card's block ends
      // with one blank line like every other card's; it is put back as it was after the move.
      const all = text.split('\n');
      let tail = 0; while (tail < all.length && all[all.length - 1 - tail] === '') tail++;
      const b = parse([...all.slice(0, all.length - tail), ''].join('\n'));
      const span = (x) => {
        const it = b.items.find((i) => i.id === x);
        if (!it) return null;
        let end = it.line + 1; while (end < b.lines.length && !/^#{1,6}\s/.test(b.lines[end])) end++;
        return { start: it.line, end };
      };
      const me = span(id), there = span(to);
      if (!me) return { ok: false, error: `There is no card ${id} in the backlog.` };
      if (!there) return { ok: false, error: `There is no card ${to} in the backlog.` };
      if (to === id) return { ok: true, moved: false };
      if (there.start > me.start && there.start < me.end) return { ok: false, error: `${to} sits inside ${id}'s block, so it can't be moved there.` };
      const block = b.lines.slice(me.start, me.end);
      const rest = [...b.lines.slice(0, me.start), ...b.lines.slice(me.end)];
      const shift = (n) => (n >= me.end ? n - block.length : n);
      const at = before != null ? shift(there.start) : shift(there.end);
      rest.splice(at, 0, ...block);
      while (rest.length && rest.at(-1) === '') rest.pop();
      const out = [...rest, ...Array(tail).fill('')].join('\n');
      if (out === text) return { ok: true, moved: false };
      const no = carried(id, b.items, parse(out).items);
      if (no) return { ok: false, error: no };
      writeFileSync(p, out);
      return { ok: true, moved: true };
    },
    epics: () => epicsOf(load().lines),
    // Put an epic's line above or below another's in the list under `# Epics` (H116); no card moves. `shown` is
    // the groups as the person saw them, top to bottom. An epic the list lacks gets a line when its place needs
    // one; with no list yet, the first move writes it, for the groups shown.
    moveEpic: (id, { before, after, rev, shown = [] } = {}) => {
      const text = existsSync(p) ? readFileSync(p, 'utf8') : '';
      if (rev !== undefined && rev !== revOf(text)) return { ok: false, error: STALE };
      const to = before ?? after;
      if (!to) return { ok: false, error: `Say where ${id} goes: above or below another epic.` };
      if (to === id) return { ok: true, moved: false };
      const lines = text.split('\n'), listed = epicsOf(lines), has = new Set(listed.map((e) => e.id));
      const order = [...new Set([...has, ...shown])];
      for (const x of [id, to]) if (!order.includes(x)) return { ok: false, error: `There is no epic ${x} in the backlog.` };
      const next = order.filter((x) => x !== id);
      next.splice(next.indexOf(to) + (before != null ? 0 : 1), 0, id);
      if (next.join() === order.join()) return { ok: true, moved: false };
      // Down to the last listed or moved one; the epics after it stay unlisted, below, in the order they have.
      const want = has.size ? next.slice(0, Math.max(...[...has, id].map((x) => next.indexOf(x))) + 1) : next;
      const mine = listed.find((e) => e.id === id);
      const own = mine ? lines.splice(mine.line, 1)[0] : `- ${id}`;
      let at = mine ? mine.line : -1;   // where the first line goes when no listed one is left
      if (at < 0 && !has.size) {
        const h = lines.findIndex((l) => EPICS.test(l));
        if (h >= 0) {   // the heading is there with no list under it: after what it says
          let end = h + 1; while (end < lines.length && !/^#{1,6}\s/.test(lines[end])) end++;
          while (end > h + 1 && !/\S/.test(lines[end - 1])) end--;
          lines.splice(end, 0, '', ...(/\S/.test(lines[end] || '') ? [''] : []));
          at = end + 1;
        } else {
          // A heading of its own above the first part that holds cards, or at the file's end when that part is
          // the file's title or has no heading: a card never changes part.
          const card = lines.findIndex((l) => ITEM.test(l));
          let top = card; while (top > 0 && !/^#\s/.test(lines[top])) top--;
          if (top > 0) { lines.splice(top, 0, '# Epics', '', ''); at = top + 2; }
          else {
            while (lines.length && !/\S/.test(lines.at(-1))) lines.pop();
            lines.push('', '# Epics', '', ''); at = lines.length - 1;
          }
        }
      }
      let prev = -1;
      for (const x of want) {
        const here = epicsOf(lines).find((e) => e.id === x);
        if (here) { prev = here.line; continue; }
        const first = epicsOf(lines)[0];
        const n = prev >= 0 ? prev + 1 : first ? first.line : at;
        lines.splice(n, 0, x === id ? own : `- ${x}`);
        prev = n;
      }
      writeFileSync(p, lines.join('\n'));
      return { ok: true, moved: true };
    },
  };
}
const STALE = 'The backlog changed since it was read, so nothing was moved: reload to see it as it is now.';
export const revOf = (text) => createHash('sha1').update(String(text)).digest('hex');

// A field's value as the door reads it (H66), the one an edit's `was` is held to: the title, else the field as
// written with the lines under it, backticks kept ('' when the card lacks it: an old card's done when is not its acceptance
// criteria here, so the open card shows that field empty and adding one keeps the done when).
const norm = (s) => String(s ?? '').split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
export function valueOf(it, field) {
  if (field === 'title') return it.title;
  return blockOf(it.body, field, { raw: true });
}

// ── the "github" home (H14, E13-2) ─────────────────────────────────────────────────────────
// GitHub Issues through gh's REST calls (gh api), run in this process's PATH and environment. An issue is a card
// GH-<number>; a pull request is not. Done is closed. *confirmed* is the label `confirmed`, and it counts only
// when the issue's timeline shows a person (not a bot) added it and it was not taken off again: who and when come
// from that `labeled` event. The door never adds that label, on any call, import included.
export const CONFIRMED_LABEL = 'confirmed';
// The loop's park on GitHub: the label `parked` (its reason is the loop's comment). A person takes the label off
// to have it built again, as deleting the *parked* line does in backlog.md.
export const PARKED_LABEL = 'parked';
const GH_ID = /^GH-(\d+)$/;

function gh(args, { input } = {}) {
  const r = spawnSync('gh', args, { encoding: 'utf8', input, env: { ...process.env, GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1' }, timeout: 120000, maxBuffer: 256 * 1024 * 1024 });
  if (r.error) throw new Error(r.error.code === 'ENOENT' ? 'GitHub Issues home: gh (the GitHub CLI) is not installed or not on PATH' : `GitHub Issues home: gh did not run (${r.error.code || r.error.message})`);
  if (r.status !== 0) return { ok: false, err: `${r.stderr || ''}${r.stdout || ''}`.trim() };
  return { ok: true, out: r.stdout };
}

// A section of an issue body: `## Done when` up to the next `## ` heading, without the card's own lines
// (`who:`, `Blocked by #2`, the import's marker) that may follow the last section.
const OWN = /^\s*(who\s*:|(blocked by|blocks|relates to|part of)\s+#|<!-- botracer:)/i;
function sectionOf(body, name) {
  const m = body.match(new RegExp(`^##\\s+${name}\\s*$([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))`, 'im'));
  return m ? m[1].split('\n').filter((l) => !OWN.test(l)).join('\n').trim() : '';
}
const refs = (body, word) => [...body.matchAll(new RegExp(`\\b${word}\\s*:?\\s*((?:#\\d+[\\s,and]*)+)`, 'gi'))]
  .flatMap((m) => [...m[1].matchAll(/#(\d+)/g)].map((x) => `GH-${x[1]}`));

// The person who added `confirmed`, from the timeline's last labeled/unlabeled event for it.
export function confirmedFromTimeline(events) {
  const mine = (events || []).filter((e) => (e.event === 'labeled' || e.event === 'unlabeled') && e.label?.name === CONFIRMED_LABEL);
  const last = mine.at(-1);
  if (!last || last.event !== 'labeled') return null;
  const a = last.actor || {};
  if (!a.login || a.type === 'Bot' || /\[bot\]$/i.test(a.login)) return null;
  return { by: a.login, on: String(last.created_at || '').slice(0, 10) };
}

// A REST issue (and its confirmation) as a card, in the same shape the file home gives.
export function cardOf(i, line = 0, confirmed = null) {
  const body = String(i.body || '').replace(/\r\n/g, '\n');
  const labels = (i.labels || []).map((l) => (typeof l === 'string' ? l : l.name)).filter(Boolean);
  const label = (k) => (labels.find((l) => l.startsWith(`${k}:`)) || '').slice(k.length + 1);
  const whoLine = (body.match(/^\s*who\s*:\s*(.+)$/im) || [])[1]?.trim() || '';
  const assignee = (i.assignees || [])[0]?.login || i.assignee?.login || '';
  const epic = label('epic') || ((i.milestone?.title || '').match(/\b(E\d+)\b/) || [])[1] || '';
  const fields = {};
  const put = (k, v) => { if (v) fields[k] = v; };
  put('description', body.split(/^##\s/m)[0].split('\n').filter((l) => !OWN.test(l)).join('\n').trim());
  put('done when', sectionOf(body, 'Done when'));
  put('acceptance criteria', sectionOf(body, 'Acceptance criteria'));
  put('test plan', sectionOf(body, 'Test plan'));
  put('who', whoLine || assignee);
  put('owner', assignee);
  put('kind', label('kind'));
  put('sprint', label('sprint'));
  put('blocked by', refs(body, 'blocked by').join(', '));
  put('blocks', refs(body, 'blocks').join(', '));
  put('relates to', refs(body, 'relates to').join(', '));
  if (confirmed) fields.confirmed = `${confirmed.by}, ${confirmed.on} (the confirmed label, from the issue's timeline)`;
  if (labels.includes(PARKED_LABEL)) fields.parked = 'the parked label; the loop\'s comment on the issue says why. Take the label off to build it again';
  return {
    line, depth: 2, done: i.state === 'closed', id: `GH-${i.number}`, number: i.number, title: String(i.title || '').trim(),
    section: labels.includes('harden') ? 'Harden' : 'Build', under: '', body: body.split('\n'), fields, labels, epic,
    confirmed, doneWhen: fields['done when'] || '', who: fields.who || '',
    acceptance: fields['acceptance criteria'] || fields['done when'] || '', testPlan: fields['test plan'] || '',
    url: i.html_url || '', reason: i.state_reason || '',
  };
}

function githubHome(repoName) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(String(repoName || ''))) throw new Error('GitHub Issues home: harness/choices.json → backlogRepo must name the repo as "owner/name"');
  const R = `repos/${repoName}`;
  const fail = (what, err) => {
    if (/auth login|not logged in/i.test(err)) return new Error(`GitHub Issues home: gh is not signed in; run \`gh auth login\` (${repoName}: ${what})`);
    return new Error(`GitHub Issues home: ${repoName}: ${what} failed: ${err.split('\n')[0] || 'no output'}${/404|not found/i.test(err) ? ` (is "${repoName}" the right repo, and can this gh account see it?)` : ''}`);
  };
  const api = (what, args, opts) => { const r = gh(['api', ...args], opts); if (!r.ok) throw fail(what, r.err); try { return JSON.parse(r.out || 'null'); } catch { throw fail(what, `not JSON: ${String(r.out).slice(0, 120)}`); } };
  const pages = (what, ep) => { const v = api(what, ['--paginate', '--slurp', ep]); return Array.isArray(v) ? v.flat() : []; };
  let cache = null;
  const load = () => {
    if (cache) return cache;
    const issues = pages('listing issues', `${R}/issues?state=all&per_page=100`).filter((i) => !i.pull_request).sort((a, b) => a.number - b.number);
    cache = issues.map((i, k) => cardOf(i, k, confOf(i)));
    return cache;
  };
  const num = (id) => Number((String(id).match(GH_ID) || [])[1] || 0);
  const confOf = (i) => ((i.labels || []).some((l) => (typeof l === 'string' ? l : l.name) === CONFIRMED_LABEL)
    ? confirmedFromTimeline(pages(`reading #${i.number}'s timeline`, `${R}/issues/${i.number}/timeline?per_page=100`)) : null);
  // GitHub's issue list lags a just-created issue by seconds (the by-hand run, 2026-12-16): a card the list
  // lacks is read from the issue itself. No such issue, or a pull request, is no card.
  const one = (id) => {
    const n = num(id); if (!n) return null;
    const r = gh(['api', `${R}/issues/${n}`]);
    if (!r.ok) { if (/404|not found/i.test(r.err)) return null; throw fail(`reading #${n}`, r.err); }
    let i; try { i = JSON.parse(r.out); } catch { throw fail(`reading #${n}`, `not JSON: ${String(r.out).slice(0, 120)}`); }
    return !i || i.pull_request ? null : cardOf(i, load().length, confOf(i));
  };
  const noConfirm = (labels = []) => labels.filter((l) => l !== CONFIRMED_LABEL);
  const self = {
    home: 'github', where: `GitHub Issues in ${repoName}`, repo: repoName,
    text: () => '', lines: () => [],
    list: () => load(),
    read: (id) => load().find((i) => i.id === id) || one(id),
    // Close as completed: the door's one write on a card a person made.
    close: (id) => {
      const it = self.read(id);
      if (!it || it.done) return false;
      api(`closing #${it.number}`, ['-X', 'PATCH', `${R}/issues/${it.number}`, '-f', 'state=closed', '-f', 'state_reason=completed']);
      cache = null; return true;
    },
    // A note on a card (the loop's done and parked lines).
    comment: (id, text) => { const n = num(id); if (!n) return false; api(`commenting on #${n}`, ['-X', 'POST', `${R}/issues/${n}/comments`, '--input', '-'], { input: JSON.stringify({ body: text }) }); return true; },
    // A label the loop sets (`parked`); never `confirmed`, which only a person adds.
    label: (id, name) => {
      const n = num(id); if (!n || !name || name === CONFIRMED_LABEL) return false;
      api(`labelling #${n}`, ['-X', 'POST', `${R}/issues/${n}/labels`, '--input', '-'], { input: JSON.stringify({ labels: [name] }) }); cache = null; return true;
    },
    // A new card, proposed (never confirmed): the loop's R cards and the import.
    create: ({ title, body = '', labels = [] }) => {
      const made = api('creating an issue', ['-X', 'POST', `${R}/issues`, '--input', '-'], { input: JSON.stringify({ title, body, labels: noConfirm(labels) }) });
      cache = null; return made ? `GH-${made.number}` : null;
    },
    // Field edits from the open card (H66) are backlog.md only for now: say so, send nothing.
    edit: () => ({ ok: false, error: 'Cards on GitHub Issues are changed on GitHub for now; the app edits cards only when the backlog lives in the repo.' }),
    // H34: Issues keep no order of their own, so the board hides the grip here and a move is refused. The groups
    // come from the epic labels, in the issues' order (H116).
    ordered: false,
    rev: () => 'github',
    move: () => ({ ok: false, error: 'Cards on GitHub Issues have no order to set, so they are not sorted here.' }),
    epics: () => [],
    moveEpic: () => ({ ok: false, error: 'Cards on GitHub Issues have no order to set, so their epics are not sorted here.' }),
    // Replace an issue's whole body (the import's write, H14).
    replaceBody: (id, { body }) => { const n = num(id); if (!n) return false; api(`editing #${n}`, ['-X', 'PATCH', `${R}/issues/${n}`, '--input', '-'], { input: JSON.stringify({ body }) }); cache = null; return true; },
    check: () => { api('reading the repo', [R]); return load().length; },
  };
  return self;
}

// A GitHub card the loop built is done where its `loop: GH-<n> done` commit is: on that branch, and on the base
// once its pull request merges. The issue itself closes only then (Work's merge, or the commit's "Closes"), so a
// pull request still waiting, or closed unmerged, never shows the card as done. This is the GitHub home's
// version of backlog.md's tick, which lives on the branch too.
export function landedOn(root, ref = 'HEAD') {
  const r = spawnSync('git', ['log', '--format=%s', ref, '--'], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) return new Set();
  return new Set([...String(r.stdout).matchAll(/^loop: (GH-\d+) done$/gm)].map((m) => m[1]));
}

export function choicesOf(root) {
  try { return JSON.parse(readFileSync(path.join(root, 'harness/choices.json'), 'utf8')); } catch { return {}; }
}
const fileOf = (root, c) => (typeof c.backlog === 'string' ? c.backlog : c.modules?.intake?.backlog?.files?.backlog) || where(root) || 'backlog.md';

export function open(root, choices) {
  const c = choices || choicesOf(root);
  const home = c.backlogHome || 'file';
  if (home === 'github') return githubHome(c.backlogRepo);
  if (home !== 'file') throw new Error(`backlog home "${home}" is not built yet (E13); only "file" and "github" are`);
  return fileHome(root, fileOf(root, c));
}

// ── the one-way import (H14): backlog.md's cards into GitHub Issues, once, at install ──────────
// Each card becomes an issue that names its old id; a card ticked [x] is closed as completed. A backlog.md
// *confirmed* line is not carried over as the label (the owner or the PM agent adds it in Issues), only noted in the body.
// After it, the file keeps its headings and preamble and no cards. A second run finds no cards and makes nothing;
// an issue already carrying a card's marker is never made twice (a run cut short picks up where it stopped).
const MARK = (id) => `<!-- botracer: from backlog.md ${id} -->`;
const TAKEN = new Set(['done when', 'acceptance criteria', 'test plan', 'who', 'description', 'blocked by', 'blocks', 'relates to', 'kind', 'sprint']);
export function importCards(root, { say = console.log } = {}) {
  const c = choicesOf(root);
  if ((c.backlogHome || 'file') !== 'github') throw new Error('import moves the cards into GitHub Issues: set harness/choices.json → "backlogHome": "github" and "backlogRepo": "owner/name" first (the home is still "file", so nothing was touched)');
  const file = fileOf(root, c);
  const src = fileHome(root, file);
  const items = src.list();
  if (!items.length) { say(`import: ${file} holds no cards; nothing to import`); return { made: 0 }; }
  const bl = githubHome(c.backlogRepo);
  const marked = new Map();
  for (const i of bl.list()) { const m = i.body.join('\n').match(/<!-- botracer: from backlog\.md (\S+) -->/); if (m) marked.set(m[1], i); }
  const map = new Map([...marked].map(([k, i]) => [k, i.number]));
  const swap = (v) => String(v || '').replace(/\b(E-[\w-]+|[A-Z]\d+[a-z]?)\b/g, (x) => (map.has(x) ? `#${map.get(x)}` : x));
  let made = 0;
  const later = [];
  for (const it of items) {
    if (marked.has(it.id)) { say(`import: ${it.id} is already GH-${marked.get(it.id).number}`); continue; }
    const f = it.fields;
    const parts = [f.description || '', `Was ${it.id} in ${file}.`];
    if (f['done when']) parts.push(`## Done when\n${f['done when']}`);
    const ac = blockOf(it.body, 'acceptance criteria'); if (ac) parts.push(`## Acceptance criteria\n${ac}`);
    const tp = blockOf(it.body, 'test plan'); if (tp) parts.push(`## Test plan\n${tp}`);
    const rest = Object.keys(f).filter((k) => !TAKEN.has(k)).map((k) => (k === 'confirmed'
      ? `- confirmed in ${file}: ${f[k]} (the owner or the PM agent adds the \`confirmed\` label here to confirm it in Issues)`
      : `- **${k}**: ${blockOf(it.body, k) || f[k]}`));
    if (rest.length) parts.push(`## From ${file}\n${rest.join('\n')}`);
    if (f.who) parts.push(`who: ${f.who}`);
    const links = () => [it.under ? `Part of ${swap(it.under)}` : '', f['blocked by'] ? `Blocked by ${swap(f['blocked by'])}` : '', f.blocks ? `Blocks ${swap(f.blocks)}` : '', f['relates to'] ? `Relates to ${swap(f['relates to'])}` : ''].filter(Boolean);
    const body = () => [...parts, ...links(), MARK(it.id)].filter(Boolean).join('\n\n') + '\n';
    const labels = [...it.labels, it.epic ? `epic:${it.epic}` : '', f.kind ? `kind:${f.kind.split(/[\s,]/)[0]}` : '', f.sprint ? `sprint:${f.sprint.split(/[\s,]/)[0]}` : '', /^harden\b/i.test(it.section) ? 'harden' : ''].filter(Boolean);
    const title = it.title.replace(/`[a-z][\w-]*`/g, '').replace(/\s+/g, ' ').trim();
    const id = bl.create({ title, body: body(), labels });
    map.set(it.id, Number(id.slice(3))); made++;
    if (it.done) bl.close(id);
    if (f['blocked by'] || f.blocks || f['relates to']) later.push({ id, body });
    say(`import: ${it.id} → ${id}${it.done ? ' (closed, done)' : ''}`);
  }
  // Links to cards made after this one: written again once every card has its number.
  for (const l of later) bl.replaceBody(l.id, { body: l.body() });
  // The file keeps no cards: every card's lines go, the headings above them and any preamble stay.
  const { lines } = parse(readFileSync(path.join(root, file), 'utf8'));
  const drop = new Set();
  for (const it of items) { let e = it.line + 1; while (e < lines.length && !/^#{1,6}\s/.test(lines[e])) e++; for (let k = it.line; k < e; k++) drop.add(k); }
  const kept = lines.filter((_, k) => !drop.has(k));
  kept.push('', `> The cards moved to GitHub Issues (${c.backlogRepo}) on ${new Date().toISOString().slice(0, 10)}; this file holds none. The backlog's home is harness/choices.json → backlogHome.`, '');
  writeFileSync(path.join(root, file), kept.join('\n').replace(/\n{3,}/g, '\n\n'));
  say(`import: ${made} card${made === 1 ? '' : 's'} moved to GitHub Issues in ${c.backlogRepo}; ${file} holds none now`);
  return { made };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const cmd = process.argv[2];
  try {
    if (cmd === 'import') importCards(root);
    else if (cmd === 'check') { const bl = open(root); const n = bl.check ? bl.check() : bl.list().length; console.log(`backlog: ${bl.where} answers: ${n} card${n === 1 ? '' : 's'}`); }
    else {
      const items = open(root).list();
      if (process.argv.includes('--json')) console.log(JSON.stringify(items.map(({ body, ...i }) => i), null, 1));
      else for (const i of items) console.log(`${i.done ? '[x]' : '[ ]'} ${i.id}. ${i.title}`);
    }
  } catch (e) { console.error(`backlog: RED: ${e.message}`); process.exit(1); }
}

// The blocker rule (H36): a card waits on every open card its *blocked by* names, and on every open card
// whose *blocks* names it. Here, not in cardshape.mjs, so loop.mjs needs no file an install doesn't ship.
// A cancelled card (H91) is not open here: it blocks nobody, by either line. Nor does one in Testing (H110).
const IDS = (v) => [...String(v || '').matchAll(/\b(GH-\d+|[A-Z]\d+[a-z]?)\b/g)].map((m) => m[1]);
export function blockersOf(items) {
  const open = new Set(items.filter((i) => !i.done && !i.cancelled && !i.testing).map((i) => i.id));
  const m = new Map(items.map((i) => [i.id, new Set()]));
  for (const it of items) {
    for (const b of IDS(it.fields['blocked by'])) if (b !== it.id && open.has(b)) m.get(it.id).add(b);
    if (!open.has(it.id)) continue;
    for (const t of IDS(it.fields.blocks)) if (t !== it.id && m.has(t)) m.get(t).add(it.id);
  }
  return new Map([...m].map(([k, s]) => [k, [...s]]));
}
