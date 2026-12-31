#!/usr/bin/env node
// Doc checks (Core, card `docchecks`; the deterministic half of X-check). Reads what the docs
// claim and checks each claim against the repo. Every drift comes with a proposed fix; the script
// never edits a doc. Shipped to installs as it is; Node only, any stack.
//   node harness/bin/docchecks.mjs           list the drifts and a fix for each (changes nothing)
//   node harness/bin/docchecks.mjs --file    also file each new drift in the backlog under "# Harden"
//   node harness/bin/docchecks.mjs --json    the drifts as one JSON object
// What it checks, mechanically, outside code blocks unless it says otherwise:
//   path     a backticked repo path (`src/app.js`, `docs/`, a bare `package.json`) exists.
//            From the repo root; `./` and `../` from the doc's folder. A clause that says the thing
//            is gone (removed, replaced, renamed, no longer, ...) or a heading listed in `history`
//            is skipped: naming what was removed isn't drift. A path written from a subfolder
//            (`hooks/x.ts` for `web/hooks/x.ts`) counts when the tree has a path ending that way.
//   link     a relative markdown link (or image) resolves from the doc's own folder, and its
//            #anchor matches a heading there.
//   command  in a shell code block: `npm run x`, `npm test`, `yarn x`, `pnpm x`, `bun run x` name a
//            script in package.json; `node|python|bash|sh|deno|tsx <file>` and `./bin/x` name a file
//            that exists; `make x` names a target in the Makefile. A script any package.json in
//            the repo has counts (monorepos).
//   Not checked: a path git ignores (a database file, a build folder): it is made at run time.
//   count    only where the doc marks a number as checked: `12 checks <!-- count: checks/*.mjs -->`
//            (the number right before the marker equals the files the glob matches). An unmarked
//            number is never flagged.
// Settings: harness/docchecks.json
//   docs:     ["README.md", "AGENTS.md", "docs/**/*.md"]   which docs to read (globs); required
//   history:  ["History", "Changelog", "Done"]              headings whose sections name the past
//   ignore:   [{ claim, why }]                              a claim that is a placeholder, not a path
//   maxPerRun: 5                                            at most this many filed per --file run
// Each drift gets a stable key (D- + sha1 of kind, doc and claim; not the line, so moving lines
// keeps it). A key already in the backlog is skipped (dedup, as testtriage does). A report, never a
// gate: it exits 0 with drifts; 1 only when it can't check (no settings, no docs).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { where as backlogWhere } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const FILE = args.includes('--file'), JSON_OUT = args.includes('--json');
const say = (s) => console.log(`docchecks: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const cfg = readJson('harness/docchecks.json');
if (!cfg) die('no settings: add harness/docchecks.json with "docs", the docs to check (INSTALL.md, Doc checks)');
if (!Array.isArray(cfg.docs) || !cfg.docs.length) die('harness/docchecks.json lists no docs: add "docs", e.g. ["README.md", "docs/**/*.md"]');
const HISTORY = (cfg.history || ['History', 'Changelog', 'Done']).map((h) => h.toLowerCase());
const IGNORE = new Set((cfg.ignore || []).map((i) => i.claim));
const MAX = Number(cfg.maxPerRun) > 0 ? Number(cfg.maxPerRun) : 5;
const TOMBSTONES = ['gone', 'is gone', 'removed', 'replaced', 'replaces', 'former', 'formerly', 'retired', 'no longer', 'was renamed', 'renamed from', 'renamed to', 'deleted', 'deprecated', 'used to', "'s absence", 'absence of', 'deferred', "isn't built", 'not built', 'not yet', 'will be', 'planned'];
const TOMB = new RegExp(`(^|[^a-z])(${TOMBSTONES.map((t) => t.replace(/[.*+?^${}()|[\]\\']/g, '\\$&')).join('|')})([^a-z]|$)`, 'i');

// ── The repo, walked once ─────────────────────────────────────────────────────
const SKIP = new Set(['.git', 'node_modules', '.venv', 'venv', '__pycache__', 'dist', 'build', '.next', 'target', 'vendor', 'coverage']);
const TREE = [], DIRS = new Set(['']);
(function walk(dir) {
  for (const e of readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const rel = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) { DIRS.add(rel); walk(rel); } else TREE.push(rel);
  }
})('');
const FILES = new Set(TREE);
const glob = (g) => new RegExp(`^${String(g).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/\u0000/g, '.*')}$`);
const matching = (g) => { const re = glob(g); return TREE.filter((f) => re.test(f)); };
const exists = (rel) => FILES.has(rel) || DIRS.has(rel.replace(/\/$/, ''));
// A path written relative to some subfolder (`hooks/useQuiz.ts` for `app/hooks/useQuiz.ts`) counts
// when exactly where it ends is in the tree.
const tail = (rel) => { const t = `/${rel.replace(/\/$/, '')}`; return TREE.some((f) => f.endsWith(t)) || [...DIRS].some((d) => d.endsWith(t)); };
// A path git ignores (a database file, a build folder, a local .env) is made at run time, not kept
// in the repo: a CI checkout never has it, so it is not checked.
function ignored(rels) {
  if (!rels.length) return new Set();
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const r = spawnSync('git', ['check-ignore', '--no-index', '--stdin'], { cwd: ROOT, input: rels.join('\n'), encoding: 'utf8', env });
  return new Set((r.stdout || '').split('\n').filter(Boolean).map((x) => x.replace(/\/$/, '')));
}
const norm = (p) => path.posix.normalize(p).replace(/^\.\//, '');
const byName = (name) => TREE.filter((f) => path.posix.basename(f) === name);
const relFrom = (docDir, target) => path.posix.relative(docDir || '.', target);
// Where a missing file probably went: a file of the same name elsewhere, or else a near name in
// the same folder (a typo). Only one candidate counts; two is a guess.
function moved(rel) {
  const same = byName(path.posix.basename(rel));
  if (same.length) return same.length === 1 ? same[0] : null;
  const dir = path.posix.dirname(rel), sib = TREE.filter((f) => path.posix.dirname(f) === dir).map((f) => path.posix.basename(f));
  const n = near(path.posix.basename(rel), sib);
  return n ? (dir === '.' ? n : `${dir}/${n}`) : null;
}

const docs = [...new Set(cfg.docs.flatMap(matching))].filter((f) => /\.(md|markdown|mdx|txt|rst)$/i.test(f)).sort();
if (!docs.length) die(`the docs in harness/docchecks.json (${cfg.docs.join(', ')}) match no file`);

// ── Helpers ───────────────────────────────────────────────────────────────────
const slug = (h) => h.trim().toLowerCase().replace(/<[^>]+>/g, '').replace(/[`*_~[\]()]/g, (c) => (c === '_' ? '_' : '')).replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
const slugCache = new Map();
function anchors(rel) {
  if (slugCache.has(rel)) return slugCache.get(rel);
  const seen = new Map(), out = new Set();
  let fence = false;
  for (const l of readFileSync(path.join(ROOT, rel), 'utf8').split('\n')) {
    if (/^\s*(```|~~~)/.test(l)) fence = !fence;
    const m = !fence && /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(l);
    if (!m) continue;
    const s = slug(m[1]); const n = seen.get(s) || 0; seen.set(s, n + 1); out.add(n ? `${s}-${n}` : s);
  }
  for (const m of readFileSync(path.join(ROOT, rel), 'utf8').matchAll(/<a\s+(?:name|id)="([^"]+)"/g)) out.add(m[1]);
  slugCache.set(rel, out);
  return out;
}
function near(word, list) {
  const d = (a, b) => { const m = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) m[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return m[a.length][b.length]; };
  const close = list.map((x) => [x, d(word, x)]).filter(([x, k]) => k <= Math.max(2, Math.floor(word.length / 4)) || (Math.min(x.length, word.length) >= 4 && (x.startsWith(word) || word.startsWith(x)))).sort((a, b) => a[1] - b[1]);
  return close.length && (close.length === 1 || close[0][1] < close[1][1]) ? close[0][0] : null;
}
const clauseOf = (line, idx) => {
  const cuts = /[.;:|!?]\s|\|/g; let start = 0, end = line.length, m;
  while ((m = cuts.exec(line))) { if (m.index < idx) start = m.index + 1; else { end = m.index; break; } }
  return line.slice(start, end);
};
const pkg = existsSync(path.join(ROOT, 'package.json')) ? (readJson('package.json') || {}) : null;
const SCRIPTS = Object.keys(pkg?.scripts || {});
// A monorepo keeps scripts in each package: a script any package.json has counts.
const ANY_SCRIPT = new Set(TREE.filter((f) => path.posix.basename(f) === 'package.json').flatMap((f) => Object.keys(readJson(f)?.scripts || {})));
const makeTargets = existsSync(path.join(ROOT, 'Makefile')) ? [...readFileSync(path.join(ROOT, 'Makefile'), 'utf8').matchAll(/^([A-Za-z0-9_.-]+)\s*:(?!=)/gm)].map((m) => m[1]) : null;
const YARN_BUILTIN = new Set(['add', 'install', 'remove', 'upgrade', 'up', 'why', 'init', 'dlx', 'exec', 'create', 'info', 'list', 'link', 'unlink', 'cache', 'config', 'global', 'outdated', 'publish', 'login', 'logout', 'version', 'workspace', 'workspaces', 'set', 'plugin', 'audit', 'import', 'i', 'store', 'update', 'patch', 'prune', 'rebuild', 'licenses', 'pack', 'env', 'setup', 'self-update']);

// ── Read each doc ────────────────────────────────────────────────────────────
const drifts = [];
const add = (d) => { if (!IGNORE.has(d.claim)) drifts.push(d); };
for (const doc of docs) {
  const dir = path.posix.dirname(doc) === '.' ? '' : path.posix.dirname(doc);
  const lines = readFileSync(path.join(ROOT, doc), 'utf8').split('\n');
  let fence = null, history = false;
  const seen = new Set();
  const once = (kind, claim) => { const k = `${kind}\n${claim}`; if (seen.has(k)) return false; seen.add(k); return true; };
  lines.forEach((line, i) => {
    const where = `${doc}:${i + 1}`;
    const f = /^\s*(```+|~~~+)\s*([\w+-]*)/.exec(line);
    if (f) { fence = fence ? null : { lang: f[2].toLowerCase() }; return; }
    if (fence) {
      // ── command ──
      if (!['', 'sh', 'bash', 'shell', 'console', 'zsh', 'shell-session', 'terminal'].includes(fence.lang)) return;
      const cmdLine = line.replace(/^\s*[$>#]\s+/, '').replace(/\s+#.*$/, '');
      for (let seg of cmdLine.split(/&&|\|\||;|\|/)) {
        seg = seg.trim().replace(/^(?:[A-Z_][A-Z0-9_]*=\S*\s+)+/, '').replace(/^(?:sudo|npx --no-install)\s+/, '');
        const w = seg.split(/\s+/).filter(Boolean);
        if (!w.length) continue;
        let script = null, file = null, target = null;
        if (['npm', 'pnpm', 'yarn', 'bun'].includes(w[0])) {
          if (['run', 'run-script'].includes(w[1]) && w[2] && !w[2].startsWith('-')) script = w[2];
          else if (w[0] === 'npm' && ['test', 't', 'start', 'stop', 'restart'].includes(w[1])) script = { t: 'test' }[w[1]] || w[1];
          else if (['yarn', 'pnpm'].includes(w[0]) && w[1] && !w[1].startsWith('-') && !YARN_BUILTIN.has(w[1]) && !/[/.@]/.test(w[1])) script = w[1];
          else if (w[0] === 'bun' && w[1] && /\.(m?[jt]sx?)$/.test(w[1])) file = w[1];
        } else if (/^(node|python3?|bash|sh|deno|tsx|ts-node|ruby|perl|php)$/.test(w[0])) {
          const a = w.slice(1).filter((x) => !x.startsWith('-') && x !== 'run');
          if (a[0] && /[/.]/.test(a[0]) && !/[*$<{]/.test(a[0]) && !/^[a-z]+:/.test(a[0])) file = a[0];
        } else if (/^\.{1,2}\//.test(w[0])) file = w[0];
        else if (w[0] === 'make' && w[1] && !w[1].startsWith('-') && !w[1].includes('=')) target = w[1];
        if (script && !/^[\w:.@/-]+$/.test(script)) script = null;
        if (script && pkg !== null && !ANY_SCRIPT.has(script) && !(script === 'start' && FILES.has('server.js')) && once('command', `${w[0]} ${script}`)) {
          const n = near(script, SCRIPTS);
          add({ kind: 'command', where, claim: seg, found: `package.json has no "${script}" script${SCRIPTS.length ? ` (it has: ${SCRIPTS.join(', ')})` : ''}`,
            fix: n ? `change the command to use "${n}", or add a "${script}" script to package.json` : `add a "${script}" script to package.json, or take the command out of the doc`,
            diff: n ? { from: seg, to: seg.replace(new RegExp(`\\b${script.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`), n) } : null });
        } else if (script && pkg === null && once('command', `${w[0]} ${script}`)) {
          add({ kind: 'command', where, claim: seg, found: 'the repo has no package.json', fix: 'take the command out of the doc, or write the one this repo really uses' });
        }
        if (file) {
          const rel = norm(file.startsWith('.') && !exists(norm(file)) ? path.posix.join(dir, file) : file);
          if (!exists(rel) && !exists(norm(file)) && !tail(norm(file)) && once('command', file)) {
            const c = moved(rel);
            add({ kind: 'command', where, claim: seg, rel, found: `${file} doesn't exist`,
              fix: c ? `point the command at ${c}` : `point the command at the file that exists now, or take it out of the doc`,
              diff: c ? { from: seg, to: seg.replace(file, c) } : null });
          }
        }
        if (target && makeTargets && !makeTargets.includes(target) && once('command', `make ${target}`)) {
          const n = near(target, makeTargets);
          add({ kind: 'command', where, claim: seg, found: `the Makefile has no "${target}" target`, fix: n ? `change it to "make ${n}"` : `add the target, or take the command out of the doc`, diff: n ? { from: seg, to: seg.replace(target, n) } : null });
        }
      }
      return;
    }
    const h = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (h) { history = HISTORY.some((x) => h[1].toLowerCase().includes(x)); return; }
    const prose = line.replace(/``[^`]*``/g, '');

    // ── link ──
    const links = [...prose.matchAll(/!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g), ...prose.matchAll(/^\s*\[[^\]]+\]:\s*<?(\S+?)>?(?:\s|$)/g)].map((m) => m[1]);
    for (const raw of links) {
      if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(raw) || raw.startsWith('/')) continue;
      const [p, anchor] = decodeURI(raw).split('#');
      const target = p ? norm(path.posix.join(dir, p)) : doc;
      if (target.startsWith('..')) continue;
      if (p && !exists(target)) {
        if (!once('link', raw)) continue;
        const c = moved(target);
        const to = c ? `${relFrom(dir, c)}${anchor ? `#${anchor}` : ''}` : null;
        add({ kind: 'link', where, claim: raw, rel: target, found: `${target} doesn't exist (links resolve from ${dir || 'the repo root'})`,
          fix: to ? `link to ${to}` : 'point the link at the file that exists now, or remove it', diff: to ? { from: `](${raw})`, to: `](${to})` } : null });
      } else if (anchor && FILES.has(target) && /\.(md|markdown|mdx)$/i.test(target) && !anchors(target).has(anchor.toLowerCase()) && once('link', raw)) {
        const n = near(anchor.toLowerCase(), [...anchors(target)]);
        add({ kind: 'link', where, claim: raw, found: `${target} has no heading "#${anchor}"`,
          fix: n ? `link to #${n}` : `link to a heading that exists in ${target}`, diff: n ? { from: `](${raw})`, to: `](${raw.replace(/#.*$/, `#${n}`)})` } : null });
      }
    }

    // ── path ──
    if (!history) {
      for (const m of prose.matchAll(/`([^`\s]+)`/g)) {
        let t = m[1].replace(/[,.;:)]+$/, '');
        if (/^[a-z][a-z0-9+.-]*:/i.test(t) || /[*<>{}$@~|=?]/.test(t) || t.startsWith('/') || t.startsWith('-') || t.includes('#')) continue;
        t = t.replace(/:\d+(-\d+)?$/, '');
        if (t.includes(':')) continue;
        const dotted = /\.[A-Za-z0-9]{1,6}$/.test(t);
        const bare = !t.includes('/');
        if (bare && !/^[\w.-]+\.(md|mdx|mjs|cjs|js|jsx|ts|tsx|json|jsonc|ya?ml|toml|sh|py|rb|go|rs|html|css|txt|env|lock|cfg|ini|sql)$/i.test(t)) continue;
        if (!bare && !dotted && !t.endsWith('/') && !DIRS.has(t.split('/')[0]) && !t.startsWith('.')) continue;
        if (/^\d/.test(t)) continue;
        const rel = t.startsWith('./') || t.startsWith('../') ? norm(path.posix.join(dir, t)) : norm(t);
        if (rel.startsWith('..')) continue;
        const ok = bare ? byName(t).length > 0 || exists(rel) : exists(rel) || exists(norm(t)) || exists(norm(path.posix.join(dir, t))) || tail(rel);
        if (ok || TOMB.test(clauseOf(prose, m.index)) || !once('path', t)) continue;
        const to = !bare && !rel.endsWith('/') ? moved(rel) : null;
        add({ kind: 'path', where, claim: t, rel: [rel, norm(t)], found: `${rel} doesn't exist`,
          fix: to ? `the file is at ${to} now: update the doc` : 'update the doc to the path that exists now, or say the thing was removed',
          diff: to ? { from: `\`${m[1]}\``, to: `\`${m[1].replace(t, to)}\`` } : null });
      }
    }

    // ── count ──
    for (const m of line.matchAll(/(\d[\d,]*)(\D{0,60}?)<!--\s*count:\s*(\S+)\s*-->/g)) {
      const said = Number(m[1].replace(/,/g, '')), real = matching(m[3]).length;
      if (said !== real && once('count', `${m[3]}`)) add({ kind: 'count', where, claim: `${m[1]}${m[2]}`.trim(), found: `${real} file${real === 1 ? '' : 's'} match ${m[3]}, not ${said}`, fix: `change ${said} to ${real}`, diff: { from: `${m[1]}${m[2]}`, to: `${real}${m[2]}` } });
    }
  });
}

// ── pointer ── (H97, intake #32) An agent tool's own rules file (CLAUDE.md, GEMINI.md) points at the one
// rules file, AGENTS.md, by import (`@AGENTS.md`) or symlink. One that has become text of its own drifts
// apart from AGENTS.md: two rule sets, each agent reading a different one.
if (existsSync(path.join(ROOT, 'AGENTS.md'))) {
  const { lstatSync, realpathSync } = await import('node:fs');
  for (const p of ['CLAUDE.md', 'GEMINI.md']) {
    const abs = path.join(ROOT, p);
    let st; try { st = lstatSync(abs); } catch { continue; }
    if (st.isSymbolicLink()) {
      let to = ''; try { to = realpathSync(abs); } catch { /* broken link */ }
      if (to === realpathSync(path.join(ROOT, 'AGENTS.md'))) continue;
      add({ kind: 'pointer', where: `${p}:1`, claim: p, found: `${p} is a symlink that doesn't lead to AGENTS.md`, fix: `point ${p} at AGENTS.md: make it a symlink to AGENTS.md, or a file with the one line @AGENTS.md` });
      continue;
    }
    if (/^\s*@\.?\/?AGENTS\.md\s*$/m.test(readFileSync(abs, 'utf8'))) continue;
    add({ kind: 'pointer', where: `${p}:1`, claim: p, found: `${p} has rules text of its own instead of importing AGENTS.md, so the two can drift apart`,
      fix: `replace ${p} with the one line @AGENTS.md (an import) or a symlink to AGENTS.md, after moving any rule only it has into AGENTS.md` });
  }
}

// Drop what git ignores (made at run time), then name each drift.
{ const rels = (d) => [].concat(d.rel || []);
  const ig = ignored([...new Set(drifts.flatMap(rels))]);
  for (let i = drifts.length - 1; i >= 0; i--) if (rels(drifts[i]).some((r) => ig.has(r.replace(/\/$/, '')))) drifts.splice(i, 1);
  for (const d of drifts) delete d.rel; }

// ── Report ───────────────────────────────────────────────────────────────────
for (const d of drifts) d.key = `D-${createHash('sha1').update(`${d.kind}\n${d.where.replace(/:\d+$/, '')}\n${d.claim}`).digest('hex').slice(0, 8)}`;
const files_ = readJson('harness/choices.json')?.modules?.intake?.backlog?.files || {};
const backlog = backlogWhere(ROOT, files_.backlog);
const have = backlog ? readFileSync(path.join(ROOT, backlog), 'utf8') : '';
const fresh = drifts.filter((d) => !have.includes(d.key));
if (JSON_OUT) { console.log(JSON.stringify({ docs: docs.length, drifts }, null, 2)); process.exit(0); }
const diffText = (d) => (d.diff ? `\n      - ${d.diff.from}\n      + ${d.diff.to}` : '');
say(`${docs.length} doc${docs.length === 1 ? '' : 's'} read; ${drifts.length} drift${drifts.length === 1 ? '' : 's'}${drifts.length ? `, ${drifts.length - fresh.length} already in the backlog` : ''}`);
for (const d of drifts) console.log(`  ${d.key}  ${d.where}  ${d.kind}: ${d.found}\n      proposed fix: ${d.fix}${diffText(d)}`);
if (!drifts.length) process.exit(0);
say('these are proposals: nothing was changed. The code is the truth unless the doc is right and the code is wrong.');
if (!FILE) { if (fresh.length) say('run with --file to put the new ones in the backlog'); process.exit(0); }
if (!fresh.length) { say('nothing new to file'); process.exit(0); }
if (!backlog) die('no backlog file to write to (backlog.md, or the path in harness/choices.json). To fix: tick Backlog, or run without --file');
const now = new Date().toISOString().slice(0, 10);
const take = fresh.slice(0, MAX);
const items = take.map((d) => [
  `## [ ] ${d.key}. Doc drift: ${d.where.replace(/:\d+$/, '')} names ${d.kind === 'count' ? 'a count' : d.kind === 'command' ? 'a command' : d.kind === 'link' ? 'a link' : d.kind === 'pointer' ? 'a pointer file' : 'a path'} that is wrong`,
  `- **why**: ${d.where}: ${d.found} (seen ${now})`,
  `- **proposed fix**: ${d.fix}${d.diff ? `: \`${d.diff.from}\` → \`${d.diff.to}\`` : ''}`,
  '- **done when**: the doc and the code agree again (the doc fixed, or the code, if the doc was right) and `node harness/bin/docchecks.mjs` no longer lists this key',
  '- **who**: a session (playbooks/docchecks.md)',
  `- **source**: docs, **ref**: ${d.key}`,
].join('\n')).join('\n\n');
let text = have.replace(/\s*$/, '\n');
text = /^# Harden\s*$/m.test(text) ? text.replace(/^# Harden\s*$/m, (x) => `${x}\n\n${items}\n`) : `${text}\n# Harden\n\n${items}\n`;
writeFileSync(path.join(ROOT, backlog), text);
say(`filed ${take.length} under # Harden in ${backlog}${fresh.length > take.length ? `; ${fresh.length - take.length} over the cap of ${MAX}, next run` : ''}`);
