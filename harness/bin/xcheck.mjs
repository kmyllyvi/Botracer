#!/usr/bin/env node
// X-check, crawl slice (docs/X-CHECK.md §1, §2, §8). Reads what docs claim and checks each claim
// against the repo. Deterministic kinds only: path, link, symbol. A report, not a gate: exits 0.
//   node harness/bin/xcheck.mjs                    Botracer, harness/mirrors.json
//   node harness/bin/xcheck.mjs --repo <dir>       another checkout, read-only (nothing is written)
//   node harness/bin/xcheck.mjs --mirrors <file>   another mirror file (default <repo>/harness/mirrors.json)
//   node harness/bin/xcheck.mjs --json             one JSON object instead of text
// Not built yet (walk step): the cursor, the queue, agree, count, id, the model kinds, the hook.
//
// The rules, dull on purpose:
// - Claims are read outside fenced code blocks only.
//   path:   a backticked repo path (has a `/` and a file extension, a trailing `/`, or a first
//           folder that exists; or a bare file name with a known extension). From the repo root;
//           `./` and `../` from the doc's folder. A bare file name matches a file of that name anywhere.
//   link:   a relative markdown link, resolved from the doc's own folder; an #anchor must be a
//           heading slug in the target (or in the doc itself for a bare #anchor).
//   symbol: `name()` or `name(a, b)` (plain names only: `min(.15, x)` is a formula, not a claim),
//           `#id`, `CONST_NAME`, looked up in the mirror's code files. A function in the mirror's
//           `builtins.names` (platform APIs such as `createWritable`) counts as defined.
//   A path that resolves outside the repo is a note: X-check reads the repo only.
// - Polarity (path and symbol): a claim is *gone* when its clause (a sentence, cut at `;`, `:` and
//   table cells) has a tombstone word or phrase (TOMBSTONES, plus the mirror's own) or it sits
//   under a history heading; otherwise *present*. Links are always present: a viewer follows them.
//   present + missing → broken. gone + still there → note (unclear: such sentences often name the
//   replacement too). A note is dropped when another use of the same claim checks out.
// - One finding per claim text per doc (the id ignores line numbers); `uses` lists the lines.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const T0 = performance.now();
const BOTRACER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const REPO = path.resolve(opt('--repo') ?? BOTRACER);
const MIRRORS = path.resolve(opt('--mirrors') ?? path.join(REPO, 'harness/mirrors.json'));
const JSON_OUT = argv.includes('--json');

const BUILT = new Set(['path', 'link', 'symbol']);
// Words and phrases that mark a clause as naming something removed, renamed or not built. They
// always apply; a mirror's `tombstones` adds to them. Phrases match on word edges, so "'s absence"
// matches after a backticked name ("`X`'s absence") and "replaced" doesn't match "irreplaceable".
const TOMBSTONES = [
  'gone', 'is gone', 'removed', 'replaced', 'replaces', 'former', 'retired', 'no longer',
  'was renamed', 'renamed from', "'s absence", 'absence of', 'deferred', "isn't built", 'not built',
];
const SKIP = new Set(['.git', 'node_modules', '.venv', '__pycache__', '.playwright-mcp']);
const EXT = /\.[A-Za-z0-9]{1,5}$/;
const BARE = /^[\w.-]+\.(md|mjs|cjs|js|json|jsonl|sh|html|css|txt|ya?ml|ts|tsx|py|toml)$/;

// ---------- the repo (read-only) ----------
let TREE = null; // every file, repo-relative, walked once on first need
function tree() {
  if (TREE) return TREE;
  TREE = [];
  (function walk(dir) {
    for (const name of readdirSync(dir)) {
      if (SKIP.has(name)) continue;
      const p = path.join(dir, name);
      let st; try { st = statSync(p); } catch { continue; }
      if (st.isDirectory()) walk(p); else TREE.push(path.relative(REPO, p).split(path.sep).join('/'));
    }
  })(REPO);
  return TREE;
}
const exists = (rel) => existsSync(path.join(REPO, rel));
const read = (rel) => readFileSync(path.join(REPO, rel), 'utf8');
const globRe = (g) => new RegExp(`^${g.split(/(\*\*\/|\*\*|\*|\?)/).map((t) =>
  t === '**/' ? '(?:.*/)?' : t === '**' ? '.*' : t === '*' ? '[^/]*' : t === '?' ? '[^/]'
    : t.replace(/[.+^${}()|[\]\\]/g, '\\$&')).join('')}$`);
const expand = (globs = []) => [...new Set(globs.flatMap((g) => (/[*?]/.test(g)
  ? tree().filter((f) => globRe(g).test(f)) : exists(g) ? [g] : [])))].sort();
function seenAt() {
  try { return execFileSync('git', ['-C', REPO, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return null; }
}

// ---------- reading a doc ----------
const slug = (h) => h.toLowerCase().replace(/[`*_~[\]()]/g, '').replace(/<[^>]+>/g, '').trim()
  .replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s/g, '-');
const SLUGS = new Map();
function slugsOf(rel) {
  if (!SLUGS.has(rel)) {
    const seen = new Map(); const out = new Set(); let fence = false;
    for (const line of read(rel).split('\n')) {
      if (/^\s*(```|~~~)/.test(line)) { fence = !fence; continue; }
      const m = !fence && line.match(/^#{1,6}\s+(.*?)\s*#*\s*$/);
      if (!m) continue;
      const s = slug(m[1]); const n = seen.get(s) ?? 0; seen.set(s, n + 1);
      out.add(n ? `${s}-${n}` : s);
    }
    SLUGS.set(rel, out);
  }
  return SLUGS.get(rel);
}

// Blocks: a paragraph, one list item, or one table row; each split into clauses: at the end of a
// sentence, at `;` and `:`, and between table cells. Polarity is read per clause.
function blocks(text) {
  const out = []; let cur = null; let fence = false; const heads = [];
  const flush = () => { if (cur) out.push(cur); cur = null; };
  text.split('\n').forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) { flush(); fence = !fence; return; }
    if (fence) return;
    const h = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) { flush(); heads.length = h[1].length - 1; heads[h[1].length - 1] = h[2]; return; }
    if (!line.trim()) { flush(); return; }
    if (/^\s*([-*+]|\d+[.)])\s/.test(line) || /^\s*\|/.test(line)) flush();
    if (!cur) cur = { parts: [], heads: heads.filter(Boolean) };
    cur.parts.push({ line: i + 1, text: line });
    if (/^\s*\|/.test(line)) flush();
  });
  flush();
  return out;
}
function sentences(block) {
  let joined = ''; const at = [];
  for (const p of block.parts) { at.push([joined.length, p.line]); joined += `${p.text} `; }
  const lineOf = (off) => { let l = at[0][1]; for (const [o, n] of at) if (o <= off) l = n; return l; };
  const out = []; let start = 0;
  const cut = /[.!?]["')*\]]*\s+(?=[A-Z`*(["])|[;:]["')*\]]*\s|\s\|\s/g; let m;
  while ((m = cut.exec(joined))) { out.push({ text: joined.slice(start, m.index + 1), start }); start = m.index + m[0].length; }
  out.push({ text: joined.slice(start), start });
  return out.map((s) => ({ ...s, lineOf: (off) => lineOf(s.start + off) }));
}

// ---------- claims ----------
function claimsOf(doc, mirror) {
  const tombs = [...new Set([...TOMBSTONES, ...(mirror.tombstones ?? [])])];
  const edge = (w) => `${/^\w/.test(w) ? '\\b' : ''}${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${/\w$/.test(w) ? '\\b' : ''}`;
  const tombRe = new RegExp(tombs.map(edge).join('|'), 'i');
  const hist = (mirror.history_headings ?? []).map((h) => new RegExp(`\\b${h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'));
  const out = [];
  for (const b of blocks(read(doc))) {
    const underHistory = b.heads.some((h) => hist.some((r) => r.test(h)));
    for (const s of sentences(b)) {
      const gone = underHistory || tombRe.test(s.text);
      const add = (kind, claim, extra, off) => out.push({ kind, claim, gone, line: s.lineOf(off), ...extra });
      const codeRe = /`([^`]+)`/g; let m;
      while ((m = codeRe.exec(s.text))) {
        const t = m[1].trim(); let r;
        if ((r = t.match(/^([A-Za-z_$][\w$]*)\((?:\s*[A-Za-z_$][\w$]*\s*(?:,\s*[A-Za-z_$][\w$]*\s*)*)?\)$/))) add('symbol', `${r[1]}()`, { sym: 'fn', name: r[1] }, m.index);
        else if ((r = t.match(/^#([A-Za-z][\w-]*)$/))) add('symbol', t, { sym: 'id', name: r[1] }, m.index);
        else if (/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/.test(t)) add('symbol', t, { sym: 'const', name: t }, m.index);
        else { const p = pathClaim(t); if (p) add('path', t, { target: p }, m.index); }
      }
      const prose = s.text.replace(/`[^`]*`/g, (x) => ' '.repeat(x.length));
      const linkRe = /\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
      while ((m = linkRe.exec(prose))) {
        const t = m[1];
        if (/^[a-z][a-z0-9+.-]*:/i.test(t) || t.startsWith('//')) continue;
        add('link', `](${t})`, { target: t }, m.index);
      }
    }
  }
  return out;
}
function pathClaim(t) {
  if (/[\s*<>{}$~|"'(),=;]/.test(t) || /^[a-z][a-z0-9+.-]*:\/?\//i.test(t) || t.startsWith('/') || t.startsWith('-')) return null;
  const p = t.replace(/:\d+(-\d+)?$/, '').replace(/#.*$/, '');
  if (!p || p === '.' || p === '..') return null;
  if (!p.includes('/')) return BARE.test(p) ? p : null;
  const segs = p.replace(/^(\.\.?\/)+/, '').split('/');
  if (EXT.test(p) || p.endsWith('/') || /^\.\.?\//.test(p) || exists(segs[0])) return p;
  return null;
}

// ---------- checks ----------
let CODE = null;
let BUILTINS = new Set(); // the mirror's `builtins.names`: platform APIs the code calls but never defines
function definitions(files) {
  const fn = new Set(); const id = new Set(); const cn = new Set(); let m;
  const NOT = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'with']);
  for (const f of files) {
    const src = read(f);
    for (const re of [/\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)/g,
      /\b([A-Za-z_$][\w$]*)\s*[:=]\s*(?:async\s+)?(?:function\b|\([^()]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/g,
      /^[ \t]*(?:async\s+|static\s+|get\s+|set\s+)*([A-Za-z_$][\w$]*)\s*\([^()]*\)\s*\{/gm]) {
      while ((m = re.exec(src))) if (!NOT.has(m[1])) fn.add(m[1]);
    }
    for (const re of [/\bid\s*=\s*["']([^"'\s]+)["']/g, /\.id\s*=\s*["'`]([^"'`$\s]+)["'`]/g,
      /setAttribute\(\s*["']id["']\s*,\s*["'`]([^"'`$\s]+)["'`]/g]) {
      while ((m = re.exec(src))) id.add(m[1]);
    }
    const cre = /\b(?:const|let|var)\s+([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)\b/g;
    while ((m = cre.exec(src))) cn.add(m[1]);
  }
  return { fn, id, const: cn };
}
function lev(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
  }
  return d[b.length];
}
const fromDoc = (doc, rel) => path.posix.normalize(path.posix.join(path.posix.dirname(doc), rel));
const relFromDoc = (doc, target) => { const r = path.posix.relative(path.posix.dirname(doc), target); return r || '.'; };
const diff = (from, to) => ({ type: 'diff', patch: `-${from}\n+${to}` });
// The file a broken reference most likely meant: the one file in the tree whose path ends with it.
function uniqueTail(target) {
  const tail = target.replace(/^(\.\.?\/)+/, '').replace(/\/$/, '');
  const hits = tree().filter((f) => f === tail || f.endsWith(`/${tail}`) || (target.endsWith('/') && f.includes(`/${tail}/`)));
  const dirs = [...new Set(hits.map((f) => (target.endsWith('/') ? f.slice(0, f.indexOf(`${tail}/`) + tail.length) : f)))];
  return dirs.length === 1 ? dirs[0] : null;
}

function check(c, doc, mirror, cited) {
  if (c.kind === 'path') {
    const t = c.target;
    const local = /^\.\.?\//.test(t);
    const rel = local ? fromDoc(doc, t) : t.replace(/\/$/, '');
    if (rel.startsWith('../')) return { level: 'note', against: `${doc} → ${rel}: outside the repo, not checked` };
    const there = t.includes('/') ? exists(rel) : exists(t) || tree().some((f) => path.posix.basename(f) === t);
    const against = `${local ? `${doc} → ${rel}` : rel}: ${there ? 'exists' : 'no such file or folder'}`;
    if (!there && !c.gone) {
      const fix = uniqueTail(t);
      return { level: 'broken', against, proposal: fix ? diff(`\`${c.claim}\``, `\`${fix}${t.endsWith('/') ? '/' : ''}\``) : null };
    }
    if (there && c.gone) return { level: 'note', against: `${against}, but the sentence reads it as gone` };
    return null;
  }
  if (c.kind === 'link') {
    const [p, anchor] = c.target.split('#');
    const file = p ? fromDoc(doc, decodeURI(p)) : doc;
    if (!exists(file)) {
      const fix = uniqueTail(decodeURI(p));
      return { level: 'broken', against: `${doc} → ${file}: no such file`,
        proposal: fix ? diff(c.claim, `](${relFromDoc(doc, fix)}${anchor !== undefined ? `#${anchor}` : ''})`) : null };
    }
    if (anchor && /\.md$/i.test(file) && !slugsOf(file).has(anchor.toLowerCase())) {
      return { level: 'broken', against: `${file}: no heading #${anchor}`, proposal: null };
    }
    return null;
  }
  // symbol
  const defs = CODE[c.sym]; const builtin = c.sym === 'fn' && BUILTINS.has(c.name);
  const there = defs.has(c.name) || builtin;
  const where = `${mirror.code.join(', ')}`;
  if (!there && !c.gone) {
    let best = null; let bestD = Infinity;
    if (c.sym === 'fn') {
      for (const n of defs) {
        if (cited.has(n)) continue;
        const d = lev(c.name, n);
        if (d < bestD && d <= Math.max(2, Math.floor(c.name.length * 0.3))) { best = n; bestD = d; }
      }
    }
    return { level: 'broken', against: `${where}: ${c.claim} not defined`,
      proposal: best ? diff(`\`${c.claim}\``, `\`${best}()\``) : `\`${c.claim}\` isn't defined in ${where}. Re-read the sentence.` };
  }
  if (there && c.gone) return { level: 'note', against: `${builtin ? `${c.claim} is a platform built-in` : `${where}: ${c.claim} is defined`}, but the sentence reads it as gone` };
  return null;
}

// ---------- run ----------
function runMirror(m, when) {
  const res = { id: m.id, docs: [], claims: { path: 0, link: 0, symbol: 0 }, gone: 0, findings: [], warnings: [] };
  if (!m.truth) { res.warnings.push('no `truth`: mirror not loaded'); return res; }
  const kinds = (m.kinds ?? []).filter((k) => BUILT.has(k));
  for (const k of (m.kinds ?? []).filter((x) => !BUILT.has(x))) res.warnings.push(`kind \`${k}\` isn't built yet: skipped`);
  if (kinds.includes('symbol')) {
    m.code = expand(m.code);
    if (!m.code.length) { res.warnings.push('symbol: no code files matched `code`: skipped'); kinds.splice(kinds.indexOf('symbol'), 1); }
    else CODE = definitions(m.code);
  }
  BUILTINS = new Set(m.builtins?.names ?? []);
  const ignored = new Set((m.ignore ?? []).map((i) => `${Object.keys(i).find((k) => k !== 'why')}\0${i.symbol ?? i.path ?? i.link}`));
  res.docs = expand(m.doc);
  for (const d of (m.doc ?? []).filter((g) => !/[*?]/.test(g) && !exists(g))) res.warnings.push(`doc ${d} not found`);
  for (const doc of res.docs) {
    const all = claimsOf(doc, m).filter((c) => kinds.includes(c.kind) && !ignored.has(`${c.kind}\0${c.claim}`));
    const cited = new Set(all.filter((c) => c.kind === 'symbol').map((c) => c.name));
    const byClaim = new Map();
    for (const c of all) {
      const key = `${c.kind}\0${c.claim}`;
      if (!byClaim.has(key)) byClaim.set(key, []);
      byClaim.get(key).push({ c, v: check(c, doc, m, cited) });
    }
    for (const [key, uses] of byClaim) {
      const [kind, claim] = key.split('\0');
      res.claims[kind]++;
      if (uses.every((u) => u.c.gone)) res.gone++;
      const broken = uses.filter((u) => u.v?.level === 'broken');
      const notes = uses.filter((u) => u.v?.level === 'note');
      const hit = broken[0] ?? (uses.some((u) => !u.v) ? null : notes[0]);
      if (!hit) continue;
      res.findings.push({
        id: `xc-${createHash('sha1').update(`${m.id}\0${kind}\0${doc}\0${claim}`).digest('hex').slice(0, 6)}`,
        mirror: m.id, kind, level: hit.v.level, where: `${doc}:${hit.c.line}`, claim,
        checked_against: hit.v.against, truth: m.truth, proposal: hit.v.proposal ?? null,
        uses: uses.map((u) => u.c.line), first_seen: when.now, seen_at: when.sha, owner: m.owner ?? null, status: 'new',
      });
    }
  }
  return res;
}

const out = { repo: REPO, mirrors_file: MIRRORS, seen_at: null, mirrors: [], ms: 0, error: null };
try {
  const spec = JSON.parse(readFileSync(MIRRORS, 'utf8'));
  const when = { now: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), sha: seenAt() };
  out.seen_at = when.sha;
  for (const m of spec.mirrors ?? []) if (!m.kind || m.kind !== 'xmirror') out.mirrors.push(runMirror(m, when));
} catch (e) { out.error = `${e.code ?? e.name}: ${e.message}`; }
out.ms = Math.round(performance.now() - T0);

if (JSON_OUT) console.log(JSON.stringify(out, null, 2));
else {
  if (out.error) console.log(`xcheck: couldn't run: ${out.error}`);
  for (const r of out.mirrors) {
    const lv = (l) => r.findings.filter((f) => f.level === l).length;
    console.log(`xcheck ${r.id}: ${r.docs.length} docs; claims path ${r.claims.path}, link ${r.claims.link}, symbol ${r.claims.symbol} (${r.gone} read as gone); ${lv('broken')} broken, ${lv('note')} notes`);
    for (const w of r.warnings) console.log(`  warn   ${w}`);
    for (const f of r.findings) {
      console.log(`  ${f.level.padEnd(6)} ${f.kind.padEnd(6)} ${f.where}  ${f.claim}${f.uses.length > 1 ? ` (${f.uses.length} uses)` : ''}`);
      console.log(`         ${f.checked_against}`);
      if (f.proposal) console.log(`         proposal: ${typeof f.proposal === 'string' ? f.proposal : f.proposal.patch.replace('\n', '  ')}`);
    }
  }
  console.log(`xcheck: ${out.ms} ms, a report (exit 0)`);
}
process.exit(0);
