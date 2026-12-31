#!/usr/bin/env node
// Tidy (H49, was TIDY-1, Q72): one report of what is stale or unfinished in this repo. Changes nothing.
//   node harness/bin/tidy.mjs [--json] [--offline] [--weeks N] [--base <branch>]
// Two kinds, listed apart, worst first:
//   leftovers  git can bring them back: branches already merged into the base (local and remote), branches
//              of parked or thrown-away Builds, worktrees, stashes. H50 clears these.
//   waiting    things a person settles: the base behind a closed sprint, open pull requests aimed at a closed
//              sprint branch, a confirmed sprint plan with no branch, cards whose work is merged but not
//              ticked, open questions and cards untouched for N weeks (3), sprint folders with no review
//              after their sprint closed, docs pointing at missing files, harness files drifted from their
//              template copy.
// Remote facts come through git ls-remote and gh; without them (--offline, or they fail) the report says
// which checks it skipped instead of passing them. No button: the sprint close runs it (H51), or by hand.
//   node harness/bin/tidy.mjs --clear [--offline]   clears the leftovers, lists the rest to decide (H50)
//   node harness/bin/tidy.mjs --keep <ref> --until YYYY-MM-DD [--why "…"]   not listed again before that date
// Kimmo, 2026-12-12: "I feel like it's easy to mess up with all multitasking".
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { open as openBacklog } from './backlog.mjs';

const args = process.argv.slice(2);
// This file's own path, decoded: a URL's pathname keeps a space as %20, so a repo under "DEV HD" never matched
// argv and tidy ran nothing, silently (2026-12-16).
const SELF = fileURLToPath(import.meta.url);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const JSON_OUT = args.includes('--json');

export function tidy(root, { offline = false, weeks = 3, base: wantBase, now = Date.now(), env = process.env } = {}) {
  const run = (cmd, a, o = {}) => { const r = spawnSync(cmd, a, { cwd: root, encoding: 'utf8', env, timeout: 60000, ...o }); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() }; };
  const git = (...a) => run('git', a);
  const lines = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean);
  const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(root, f), 'utf8')); } catch { return null; } };
  const leftovers = []; const waiting = []; const skipped = [];
  const add = (list, rank, what, settle, ref) => list.push({ rank, what, settle, ref });

  // ── the base and the remote ──
  const has = (b) => git('rev-parse', '--verify', '--quiet', `refs/heads/${b}`).ok;
  const base = [wantBase, readJson('harness/ready.json')?.base, readJson('harness/autonomy.json')?.base, 'develop', 'main', 'master'].find((b) => b && has(b));
  if (!base) return { ok: false, error: 'No base branch found (develop, main, or harness/ready.json → base).' };
  const remote = readJson('harness/ready.json')?.remote || 'origin';
  const hasRemote = git('remote', 'get-url', remote).ok;
  const current = git('rev-parse', '--abbrev-ref', 'HEAD').out;
  let remoteHeads = null;   // branch → sha on the remote
  if (!hasRemote) skipped.push(`remote branches: there is no remote called ${remote}`);
  else if (offline) skipped.push('remote branches and pull requests: --offline');
  else {
    const f = git('fetch', '--quiet', '--prune', '--no-tags', remote, `+refs/heads/*:refs/remotes/${remote}/*`);
    const ls = git('ls-remote', '--heads', remote);
    if (!f.ok || !ls.ok) skipped.push(`remote branches: ${remote} wasn't reached (${(f.err || ls.err).split('\n').pop()})`);
    else remoteHeads = Object.fromEntries(lines(ls.out).map((l) => { const [sha, ref] = l.split(/\s+/); return [ref.replace('refs/heads/', ''), sha]; }));
  }
  const baseRef = remoteHeads && remoteHeads[base] ? `${remote}/${base}` : base;
  const ahead = (ref) => { const r = git('rev-list', '--count', `${baseRef}..${ref}`); return r.ok ? Number(r.out) : null; };   // null: not known here
  const subject = (ref) => git('log', '-1', '--format=%s', ref).out;

  // ── sprints: which are closed (their review says Kimmo accepted it) ──
  const sprintsDir = path.join(root, 'loop', 'sprints');
  const sprints = existsSync(sprintsDir) ? readdirSync(sprintsDir).filter((n) => /^\d+$/.test(n)).sort((a, b) => a - b) : [];
  const fileText = (f) => { try { return readFileSync(path.join(root, f), 'utf8'); } catch { return ''; } };
  const closed = (n) => /\*\*Accepted\?\*\*[^\n]*\baccepted\b/i.test(fileText(`loop/sprints/${n}/review.md`));
  const confirmed = (n) => /^confirmedBy:\s*\S/m.test(fileText(`loop/sprints/${n}/plan.md`));
  const sprintOf = (b) => (b.match(/^sprint\/(\d+)$/) || [])[1];
  const closedSprintBranch = (b) => { const n = sprintOf(b); return n !== undefined && sprints.includes(n.padStart(2, '0')) ? closed(n.padStart(2, '0')) : false; };
  const KEEP = new Set(['main', 'master', 'develop', base]);
  const kept = (b) => KEEP.has(b) || (sprintOf(b) !== undefined && !closedSprintBranch(b));   // an open sprint's branch stays

  // ── leftovers: branches ──
  const merged = new Set(lines(git('branch', '--format=%(refname:short)', '--merged', baseRef).out));
  for (const b of lines(git('branch', '--format=%(refname:short)').out)) {
    if (kept(b) || b === current) continue;
    if (merged.has(b) && ahead(b) === 0) { add(leftovers, 2, `The branch ${b} is already merged into ${base}`, 'Delete it; git keeps the commits in the base.', `branch ${b}`); continue; }
    if (/^(work|loop|fix)\/[\w-]+$/.test(b) && / parked$/.test(subject(b))) add(leftovers, 3, `The branch ${b} is left from a parked Build`, `Throw the build away, or keep it if someone will finish it (${ahead(b)} commit(s) not in ${base}).`, `branch ${b}`);
  }
  if (remoteHeads) {
    for (const b of Object.keys(remoteHeads)) {
      if (kept(b)) continue;
      const ref = `${remote}/${b}`;
      if (ahead(ref) === null) { skipped.push(`remote branch ${b}: not fetched`); continue; }
      if (ahead(ref) === 0) add(leftovers, 1, `The branch ${b} on ${remote} is already merged into ${base}`, 'Delete it on the remote; the commits are in the base.', `remote ${b}`);
      else if (/^(work|loop|fix)\/[\w-]+$/.test(b) && / parked$/.test(subject(ref))) add(leftovers, 2, `The branch ${b} on ${remote} is left from a parked Build`, `Delete it, or keep it if someone will finish it (${ahead(ref)} commit(s) not in ${base}).`, `remote ${b}`);
    }
  }
  // ── leftovers: worktrees and stashes ──
  const wts = git('worktree', 'list', '--porcelain').out.split('\n\n').map((blk) => ({ dir: (blk.match(/^worktree (.*)$/m) || [])[1], branch: (blk.match(/^branch refs\/heads\/(.*)$/m) || [])[1], prunable: /^prunable/m.test(blk) })).filter((w) => w.dir);
  for (const w of wts.slice(1)) {
    if (w.prunable) add(leftovers, 3, `A copy of the repo at ${w.dir} is gone but still listed`, 'Prune it (git worktree prune).', `worktree ${w.dir}`);
    else if (w.branch && merged.has(w.branch)) add(leftovers, 4, `A copy of the repo on ${w.branch} is left over; its branch is merged`, 'Remove the copy.', `worktree ${w.dir}`);
  }
  for (const s of lines(git('stash', 'list', '--format=%gd%x09%cr%x09%s').out)) {
    const [ref, when, what] = s.split('\t');
    add(leftovers, 5, `A stash from ${when}: ${what}`, 'Apply it or drop it; a note is kept before it is dropped.', `stash ${ref}`);
  }

  // ── waiting: sprints ──
  const allBranches = new Set([...lines(git('branch', '--format=%(refname:short)').out), ...Object.keys(remoteHeads || {})]);
  for (const b of allBranches) {
    if (!closedSprintBranch(b)) continue;
    const ref = remoteHeads?.[b] ? `${remote}/${b}` : b;
    const n = ahead(ref);
    if (n === null) skipped.push(`sprint branch ${b}: not fetched`);
    else if (n > 0) add(waiting, 1, `Sprint ${sprintOf(b)} is closed, but ${base} doesn't have its ${n} commit(s) yet`, `Merge ${b} into ${base} (the sprint close does this).`, `branch ${b}`);
  }
  const latest = sprints[sprints.length - 1];
  if (latest && confirmed(latest) && !closed(latest) && /sprint\/NN|`sprint\/\d+`/.test(fileText(`loop/sprints/${latest}/plan.md`))) {
    const want = `sprint/${Number(latest)}`, want2 = `sprint/${latest}`;
    if (!allBranches.has(want) && !allBranches.has(want2)) add(waiting, 2, `Sprint ${Number(latest)}'s plan is confirmed, but it has no branch`, `Make ${want2} from ${base} (the sprint close does this).`, `plan loop/sprints/${latest}`);
  }
  for (const n of sprints) {
    const later = sprints.filter((m) => Number(m) > Number(n) && confirmed(m));
    if (later.length && !existsSync(path.join(sprintsDir, n, 'review.md'))) add(waiting, 6, `Sprint ${Number(n)} ended (a later sprint started) but has no review`, 'Write its review and retro, or say it is closed without one.', `folder loop/sprints/${n}`);
  }

  // ── waiting: pull requests aimed at a closed sprint branch ──
  const url = hasRemote ? git('remote', 'get-url', remote).out : '';
  const gh = url.match(/github\.com[:/]([^/]+)\/(.+?)(\.git)?\/?$/);
  if (gh && !offline) {
    const r = run('gh', ['pr', 'list', '--repo', `${gh[1]}/${gh[2]}`, '--state', 'open', '--limit', '200', '--json', 'number,title,baseRefName,headRefName']);
    let prs = null; try { prs = r.ok ? JSON.parse(r.out || '[]') : null; } catch { prs = null; }
    if (!prs) skipped.push(`pull requests: gh didn't answer (${(r.err || r.out).split('\n').pop() || 'no output'})`);
    else for (const p of prs) {
      const gone = remoteHeads && !(p.baseRefName in remoteHeads);
      if (closedSprintBranch(p.baseRefName) || (sprintOf(p.baseRefName) && gone)) add(waiting, 1, `Pull request #${p.number} (${p.title}) is aimed at ${p.baseRefName}, a sprint that is closed`, 'Point it at the next sprint branch or the base (the sprint close does this).', `pr #${p.number}`);
    }
  } else if (gh && offline) { /* named in skipped above */ } else if (hasRemote) skipped.push('pull requests: the remote is not on GitHub');

  // ── waiting: cards and questions ──
  const blame = (file) => {   // line number (1-based) → author time (ms)
    const out = new Map(); const r = git('blame', '--line-porcelain', '--', file);
    if (!r.ok) return out;
    let t = 0; let ln = 0;
    for (const l of r.out.split('\n')) {
      const h = l.match(/^[0-9a-f]{40} \d+ (\d+)/); if (h) { ln = Number(h[1]); continue; }
      const a = l.match(/^author-time (\d+)/); if (a) { t = Number(a[1]) * 1000; out.set(ln, t); }
      else if (l.startsWith('\t') && !out.has(ln)) out.set(ln, t);
    }
    return out;
  };
  const old = now - weeks * 7 * 864e5;
  let bl = null; try { bl = openBacklog(root); } catch { bl = null; }
  if (bl?.list) {
    const items = bl.list();
    const baseLog = git('log', baseRef, '--format=%s').out;
    const bfile = bl.where || 'backlog.md';
    const times = blame(bfile);
    for (const it of items.filter((i) => !i.done && !i.cancelled)) {   // H91: a cancelled card is not waiting on anyone
      // H110: a card merged and in Testing is not a forgotten tick.
      const doneInBase = new RegExp(`^loop: ${it.id} done$|^Merge pull request #\\d+ from [^\\s]+/work/${it.id}$`, 'm').test(baseLog);
      if (doneInBase && !it.testing) { add(waiting, 3, `${it.id} (${it.title}) has its work merged into ${base}, but its card is not ticked`, 'Tick it, or say what is still missing.', `card ${it.id}`); continue; }
      // the card's heading and body lines (it.line is 0-based; blame counts from 1)
      const all = bl.lines ? bl.lines() : [];   // blank lines move with their neighbours; only written lines count
      const last = Math.max(0, ...[...Array((it.body?.length || 0) + 1).keys()].filter((k) => (all[it.line + k] || '').trim()).map((k) => times.get(it.line + 1 + k) || 0));
      if (last && last < old) add(waiting, 5, `${it.id} (${it.title}) hasn't changed in ${Math.floor((now - last) / 6048e5)} weeks`, it.testing ? 'It is in Testing: make its live try and press Done, or take its state line off to have it built again.' : 'Build it, park it with a reason, or drop it.', `card ${it.id}`);
    }
  }
  const qf = 'loop/QUESTIONS.md';
  if (existsSync(path.join(root, qf))) {
    const q = fileText(qf).split('\n'); const times = blame(qf);
    const openAt = q.findIndex((l) => /^## Open\b/.test(l)); const openEnd = q.findIndex((l, i) => i > openAt && /^## /.test(l));
    if (openAt >= 0) {
      const stop = openEnd < 0 ? q.length : openEnd;
      for (let i = openAt + 1; i < stop; i++) {
        const m = q[i].match(/^- \*\*(Q\d+)\b/); if (!m) continue;
        let end = stop; for (let j = i + 1; j < stop; j++) if (/^- \*\*Q\d+\b/.test(q[j])) { end = j; break; }
        const last = Math.max(0, ...[...Array(end - i).keys()].filter((k) => q[i + k].trim()).map((k) => times.get(i + 1 + k) || 0));
        if (last && last < old) add(waiting, 4, `Question ${m[1]} is open and hasn't changed in ${Math.floor((now - last) / 6048e5)} weeks`, 'Answer it, or close it as no longer needed.', `question ${m[1]}`);
      }
    }
  }

  // ── waiting: docs pointing at missing files ──
  const tracked = lines(git('ls-files', '*.md').out).filter((f) => !/^(sim\/fixtures|template|node_modules|private)\//.test(f) && !/\/node_modules\//.test(f) && !/(^|\/)_TEMPLATE[^/]*$/.test(f));
  for (const f of tracked) {
    const t = fileText(f); const missing = new Set();
    for (const m of t.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = m[1].split('#')[0];
      if (!target || /^[a-z]+:/i.test(target) || target.startsWith('/') || /[`…<>{}]|\bNN\b/.test(target)) continue;   // a placeholder, not a link
      if (!existsSync(path.resolve(root, path.dirname(f), decodeURI(target)))) missing.add(target);
    }
    if (missing.size) add(waiting, 7, `${f} points at ${missing.size} file(s) that aren't there: ${[...missing].slice(0, 3).join(', ')}${missing.size > 3 ? ' …' : ''}`, 'Fix the links, or put the files back.', `doc ${f}`);
  }

  // ── waiting: harness files drifted from their template copy (only where the repo ships a template) ──
  const tdir = path.join(root, 'template', 'harness', 'bin'); const hdir = path.join(root, 'harness', 'bin');
  if (existsSync(tdir) && existsSync(hdir)) {
    for (const f of readdirSync(tdir).filter((n) => n.endsWith('.mjs'))) {
      const h = path.join(hdir, f);
      if (existsSync(h) && statSync(h).isFile() && readFileSync(h, 'utf8') !== readFileSync(path.join(tdir, f), 'utf8')) add(waiting, 8, `harness/bin/${f} differs from the copy an install ships`, 'Copy the newer one over the other, so both are the same.', `file harness/bin/${f}`);
    }
  }

  const byRank = (a, b) => a.rank - b.rank;
  return { ok: true, base, baseRef, remote, leftovers: leftovers.sort(byRank), waiting: waiting.sort(byRank), skipped, openSprint: latest && confirmed(latest) && !closed(latest) ? latest : null };
}

// ── H50 (Kimmo, 2026-12-12; was TIDY-2): clear what git can bring back, list the rest to decide ──
// Cleared: merged branches (local and remote) whose name the harness makes (work/, fix/, loop/, sprint/), gone
// worktrees, or merged ones on a harness branch, stashes (each written to a dated note first). Each one is checked again right before it
// goes: a branch with a commit the base doesn't have is never deleted. main, develop, master, the base and an
// open sprint branch are never touched (tidy() leaves them out). Everything else (parked branches, other
// people's branches, all of H49's waiting list) goes to `decide`, never changed. A keep (harness/tidy-keep.json,
// committed with the repo) hides its ref from `decide` until its review date.
export const KEEP_FILE = 'harness/tidy-keep.json';
const HARNESS_BRANCH = /^(work|fix|loop|sprint)\/[\w./-]+$/;
const day = (ms) => new Date(ms).toISOString().slice(0, 10);

function readKeeps(root) {
  try { const j = JSON.parse(readFileSync(path.join(root, KEEP_FILE), 'utf8')); return Array.isArray(j.keeps) ? j.keeps : []; } catch { return []; }
}

export function keep(root, ref, { until, why = '', now = Date.now() } = {}) {
  if (!ref) return { ok: false, error: 'Say what to keep (a ref from the left-to-decide list).' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until || '')) return { ok: false, error: 'A keep needs a review date (YYYY-MM-DD).' };
  const keeps = readKeeps(root).filter((k) => k.ref !== ref);
  keeps.push({ ref, until, why, since: day(now) });
  keeps.sort((a, b) => a.ref.localeCompare(b.ref));
  mkdirSync(path.join(root, path.dirname(KEEP_FILE)), { recursive: true });
  writeFileSync(path.join(root, KEEP_FILE), `${JSON.stringify({ note: 'Kept on purpose: tidy does not list these again before their review date (H50).', keeps }, null, 2)}\n`);
  return { ok: true, ref, until };
}

export function clear(root, { env = process.env, now = Date.now(), offline = false, weeks = 3, base: wantBase } = {}) {
  const t = tidy(root, { env, now, offline, weeks, base: wantBase });
  if (!t.ok) return t;
  const run = (cmd, a) => { const r = spawnSync(cmd, a, { cwd: root, encoding: 'utf8', env, timeout: 60000 }); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() }; };
  const git = (...a) => run('git', a);
  const ahead = (ref) => { const r = git('rev-list', '--count', `${t.baseRef}..${ref}`); return r.ok ? Number(r.out) : null; };
  const today = day(now);
  const cleared = []; const decide = [];
  const toDecide = (x, what, settle) => decide.push({ ref: x.ref, what: what || x.what, settle: settle || x.settle });
  const byKind = (k) => t.leftovers.filter((x) => x.ref.startsWith(`${k} `));

  // worktrees first: a branch checked out in a gone copy can't be deleted until the copy is pruned
  const wts = byKind('worktree');
  if (wts.some((x) => /is gone/.test(x.what))) {
    const r = git('worktree', 'prune');
    for (const x of wts.filter((w) => /is gone/.test(w.what))) r.ok ? cleared.push({ ref: x.ref, what: `Pruned: ${x.what}` }) : toDecide(x, `${x.what}; pruning failed: ${r.err}`);
  }
  // a live copy goes only when its branch is one the harness makes and is still merged, as for branches below
  const wtBranch = new Map(git('worktree', 'list', '--porcelain').out.split('\n\n').map((blk) => [(blk.match(/^worktree (.*)$/m) || [])[1], (blk.match(/^branch refs\/heads\/(.*)$/m) || [])[1]]));
  for (const x of wts.filter((w) => !/is gone/.test(w.what))) {
    const dir = x.ref.slice('worktree '.length);
    const b = wtBranch.get(dir);
    if (!b || ahead(b) !== 0) { toDecide(x); continue; }
    if (!HARNESS_BRANCH.test(b)) { toDecide(x, x.what, 'Remove the copy if it is yours; tidy only removes copies on branches the harness makes.'); continue; }
    const r = git('worktree', 'remove', dir);   // refuses a copy with unsaved changes: then a person decides
    r.ok ? cleared.push({ ref: x.ref, what: `Removed: ${x.what}` }) : toDecide(x, `${x.what}; it has changes of its own (${r.err.split('\n').pop()})`, 'Save or throw away its changes, then remove the copy.');
  }

  // branches: only merged ones the harness makes, each checked again right before it goes
  for (const x of byKind('branch')) {
    const b = x.ref.slice('branch '.length);
    if (ahead(b) !== 0) { toDecide(x); continue; }
    if (!HARNESS_BRANCH.test(b)) { toDecide(x, x.what, 'Delete it if it is yours; tidy only deletes branches the harness makes.'); continue; }
    const r = git('branch', '-D', b);
    r.ok ? cleared.push({ ref: x.ref, what: `Deleted the merged branch ${b}` }) : toDecide(x, `${x.what}; deleting failed: ${r.err.split('\n').pop()}`);
  }
  if (!offline) for (const x of byKind('remote')) {
    const b = x.ref.slice('remote '.length);
    if (ahead(`${t.remote}/${b}`) !== 0) { toDecide(x); continue; }
    if (!HARNESS_BRANCH.test(b)) { toDecide(x, x.what, 'Delete it if it is yours; tidy only deletes branches the harness makes.'); continue; }
    const r = git('push', '--quiet', t.remote, '--delete', b);
    r.ok ? cleared.push({ ref: x.ref, what: `Deleted the merged branch ${b} on ${t.remote}` }) : toDecide(x, `${x.what}; deleting failed: ${r.err.split('\n').pop()}`);
  }

  // stashes: a dated note keeps each one's message and change before it is dropped (highest index first)
  const stashes = byKind('stash').map((x) => { const ref = x.ref.slice('stash '.length); return { x, ref, n: Number((ref.match(/\{(\d+)\}/) || [])[1]), sha: git('rev-parse', ref).out, msg: git('log', '-1', '--format=%gs', '-g', ref).out || git('log', '-1', '--format=%s', ref).out }; }).sort((a, b) => b.n - a.n);
  const sprintDir = t.openSprint ? `loop/sprints/${t.openSprint}` : 'loop';
  for (const s of stashes) {
    let diff = git('stash', 'show', '-p', '--include-untracked', s.sha); if (!diff.ok) diff = git('stash', 'show', '-p', s.sha);
    const note = `${sprintDir}/stash-${today}-${s.sha.slice(0, 7)}.md`;
    writeFileSync(path.join(root, note), `# A stash kept before tidy dropped it (${today})\n\n- **message**: ${s.msg}\n- **commit**: ${s.sha} (\`git stash apply ${s.sha}\` brings it back while git still has it)\n\n\`\`\`diff\n${diff.out}\n\`\`\`\n`);
    const r = git('stash', 'drop', '--quiet', s.ref);
    r.ok ? cleared.push({ ref: s.x.ref, what: `Dropped the stash "${s.msg}"; its note is ${note}` }) : toDecide(s.x, `${s.x.what}; dropping failed: ${r.err}`);
  }

  // the rest is never changed: parked leftovers were listed above, H49's waiting list follows
  for (const x of t.waiting) toDecide(x);

  // keeps hide their own ref until the review date
  const keeps = readKeeps(root);
  const hidden = (ref) => keeps.some((k) => k.ref === ref && today < k.until);
  const seen = new Set();
  const list = decide.filter((x) => !hidden(x.ref) && !seen.has(x.ref) && seen.add(x.ref));

  // logged in the open sprint's log
  if (cleared.length) {
    const log = path.join(root, t.openSprint ? `${sprintDir}/log.md` : 'loop/tidy-log.md');
    const head = existsSync(log) ? readFileSync(log, 'utf8').replace(/\n*$/, '\n\n') : `# ${t.openSprint ? `Sprint ${Number(t.openSprint)} log` : 'Tidy log'}\n\n`;
    mkdirSync(path.dirname(log), { recursive: true });
    writeFileSync(log, `${head}## Tidy cleared, ${today}\n\n${cleared.map((c) => `- ${c.what} [${c.ref}]`).join('\n')}\n`);
  }
  return { ok: true, base: t.base, cleared, decide: list, skipped: t.skipped };
}

if (process.argv[1] && path.resolve(process.argv[1]) === SELF && args.includes('--keep')) {
  const r = keep(process.cwd(), opt('--keep'), { until: opt('--until'), why: opt('--why', '') });
  console.log(r.ok ? `tidy: kept ${r.ref} until ${r.until} (${KEEP_FILE}; commit it)` : `tidy: ${r.error}`);
  process.exit(r.ok ? 0 : 1);
} else if (process.argv[1] && path.resolve(process.argv[1]) === SELF && args.includes('--clear')) {
  const r = clear(process.cwd(), { offline: args.includes('--offline'), weeks: Number(opt('--weeks', 3)) || 3, base: opt('--base') });
  if (JSON_OUT) { console.log(JSON.stringify(r)); process.exit(r.ok ? 0 : 1); }
  if (!r.ok) { console.log(`tidy: ${r.error}`); process.exit(1); }
  console.log(`Cleared (${r.cleared.length})`); for (const x of r.cleared) console.log(`- ${x.what}`);
  console.log(`Left to decide (${r.decide.length}): settle, keep (--keep <ref> --until YYYY-MM-DD --why "…"), or keep and say why`);
  for (const x of r.decide) console.log(`- ${x.what}. ${x.settle}  [${x.ref}]`);
  for (const s of r.skipped) console.log(`skipped: ${s}`);
} else if (process.argv[1] && path.resolve(process.argv[1]) === SELF) {
  const r = tidy(process.cwd(), { offline: args.includes('--offline'), weeks: Number(opt('--weeks', 3)) || 3, base: opt('--base') });
  if (JSON_OUT) { console.log(JSON.stringify(r)); process.exit(r.ok ? 0 : 1); }
  if (!r.ok) { console.log(`tidy: ${r.error}`); process.exit(1); }
  const show = (title, list) => { console.log(`${title} (${list.length})`); for (const x of list) console.log(`- ${x.what}. ${x.settle}  [${x.ref}]`); };
  show(`Leftovers git can bring back (base ${r.base})`, r.leftovers);
  show('Waiting on a person', r.waiting);
  for (const s of r.skipped) console.log(`skipped: ${s}`);
  if (!r.leftovers.length && !r.waiting.length) console.log('tidy: nothing stale found');
}
