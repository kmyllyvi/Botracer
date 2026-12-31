// Build (Sprint 6, S6-4; Work, Q65, docs/WORK-SCREEN.md → technical MVP): one backlog item to a
// pushed work/<id> branch and a pull request, from the app.
//
// What runs is the repo's own harness, never the app's idea of it:
//   1. harness/bin/ready.mjs --json      Build is off while it is red (S6-2)
//   2. harness/bin/loop.mjs (dry run)    which items the loop would take, and why not the others, read at the
//      commit the build would start from (H104, dryRunAt), not from the user's folder
//   3. git worktree on work/<id>, under the app's own folder, cut from the remote's tip of the open sprint or
//      develop (H104, buildBase); the user's checkout is never touched, whatever branch it is on
//   4. harness/bin/ready.mjs --copy      carried files, dependencies, the checks green before any work
//   5. harness/bin/loop.mjs --once       LOOP_BASE=work/<id>, LOOP_ONLY=<id>; `progress` lines stream live
//   6. the end state, from git and check.mjs, never from the agent's report. The newest of the loop's
//      own `loop: <id> done` / `loop: <id> parked` commits on work/<id> decides:
//        green               done, and check.mjs is green in the copy
//        gaps                done, but check.mjs is red in the copy (finished with gaps)
//        answer              parked, or the loop stopped red (needs an answer); the reason shown
//        stopped             the owner pressed Stop, or the app quit or slept mid-run
//   7. push work/<id> (hooks run; never --no-verify), then `gh pr create` when the remote is GitHub,
//      a draft unless green.
//   8. the loop's own review goes on the pull request as one comment (H65, harness/bin/pr-review.mjs), and a
//      green one merges when the Reviewer found nothing and nobody holds it (H43; harness/autonomy.json →
//      merge: "person" makes it wait). Otherwise it waits for a person's Merge press.
// Branches: it refuses to start while loop/<id> or work/<id> exist (they may be a person's work), and
// Throw away deletes only branches of a build it has a record of.
// Tools are looked up (findTool), since an app opened from Finder has a bare PATH. The agent's
// environment drops Claude keys, tokens and secrets inherited from a surrounding session, so it runs on
// this Mac's Claude Code login; push and gh keep what they need to sign in.
// No call that waits on the repo's scripts, git's network or gh blocks the server: all are spawned.
// State: <app home>/work/<repo key>/<id>.json, so a run the app lost (quit, sleep) shows as stopped;
// its process group is saved, and Resume or Throw away ends what is left of it first.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as L from './lib.mjs';
import { findTool, pathFor } from '../../template/harness/bin/ready.mjs';
import { parse as parseBacklog, blockOf, epicIn, epicOf, epicOrder, epicsOf, landedOn, leftToTry, NO_EPIC, open as openBacklog, valueOf } from '../../template/harness/bin/backlog.mjs';   // the backlog's one door (H13)
import * as PR from '../../template/harness/bin/pr-review.mjs';   // the review comment and the merge rule (H65, H43)
import * as CH from './chats.mjs';   // Throw away archives the card's chat (H41)
import { expectsChecks } from './ci.mjs';   // no checks yet, or no CI here (H43)
import * as RV from './review.mjs';   // the sprint review on Work (H81)
// One Refine's spending stop, a stop not a target; $1 cut real refines short. Junk in the variable falls back to 3.
export const REFINE_BUDGET_USD = (n => (Number.isFinite(n) && n > 0 ? n : 3))(Number(process.env.BOTRACER_REFINE_BUDGET));
export function refineStopMessage(subtype) {
  return subtype === 'error_max_budget_usd'
    ? `The PM reached Refine's spending stop ($${REFINE_BUDGET_USD}) before it finished; nothing was written. Try again, or fill the fields by hand.`
    : `The PM stopped: ${subtype}`;
}
// H47: a card's fields as written, in file order, a list item's lines kept (blockOf), for the card that folds open.
// H66: the fields a person can edit keep their backticks, so saving one writes back what it said, not a copy
// with the code marks dropped.
const fieldList = (i) => Object.keys(i.fields || {}).map((k) => [k, blockOf(i.body || [], k, { raw: SHAPE.includes(k) }) || i.fields[k]]);
const cardsOf = (text) => parseBacklog(text).items.filter((i) => i.depth <= 3).map((i) => ({ id: i.id, title: i.title, done: i.done, cancelled: i.cancelled || null, testing: i.testing, left: leftToTry(i.body), epic: i.epic, fields: fieldList(i) }));

export const MAX_RUNNING = 3;   // per Mac (WORK-SCREEN.md → Limits)
const ID = /^[A-Z][\w-]{0,40}$/;
const okId = (id) => ID.test(String(id || ''));

// ── tools and environment ─────────────────────────────────────────────────────
let tools = null;
export function lookTools(force = false) {
  if (!tools || force) tools = Object.fromEntries(['git', 'node', 'claude', 'gh'].map((t) => [t, findTool(t, process.env)]));
  return tools;
}
// NODE_TEST_CONTEXT: set by node:test; a repo's own `node --test` that inherits it reports to the outer runner and
// exits 0, so a red test would read green (seen in batch.test.mjs, 2026-12-12).
const ALWAYS_DROP = /^(CLAUDE|ANTHROPIC_|LOOP_|GIT_DIR$|GIT_WORK_TREE$|GIT_INDEX_FILE$|ELECTRON_RUN_AS_NODE$|NODE_TEST_CONTEXT$)/;
// What the agent never gets: keys, tokens and secrets of the session the app was started from.
const SECRET = /^(GH_|GITHUB_|AWS_|OPENAI_|NODE_OPTIONS$|NPM_TOKEN$)|(_TOKEN|_SECRET|_SECRET_KEY|_API_KEY|_PASSWORD|PASSWORD)$/;
export function childEnv(extra = {}, { agent = true } = {}) {
  const t = lookTools();
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (!ALWAYS_DROP.test(k) && !(agent && SECRET.test(k))) env[k] = v;
  const dirs = pathFor(t).split(path.delimiter);
  const own = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  return { ...env, PATH: [...new Set([...dirs, ...own])].join(path.delimiter), GIT_TERMINAL_PROMPT: '0', GIT_SSH_COMMAND: 'ssh -o BatchMode=yes', ...extra };
}
const toolEnv = () => childEnv({}, { agent: false });
const bin = (t) => lookTools()[t]?.path || t;
// Quick local git only (refs, worktrees): never the network.
const git = (cwd, ...a) => { const r = spawnSync(bin('git'), a, { cwd, encoding: 'utf8', env: toolEnv(), timeout: 60000 }); return { ok: r.status === 0, out: `${r.stdout || ''}${r.stderr || ''}`.trim(), stdout: (r.stdout || '').trim() }; };
const readJson = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
const alive = (pgid) => { if (!pgid) return false; try { process.kill(-pgid, 0); return true; } catch { return false; } };
const killGroup = (pgid, sig) => { try { process.kill(-pgid, sig); } catch { /* gone */ } };

// Spawns in its own process group; `r` (a run) gets the child so Stop can end it. Never blocks.
function sh(cmd, a, { cwd, env, timeout = 0, onLine, r } = {}) {
  return new Promise((res) => {
    if (r?.stopped) return res({ code: -1, out: '' });
    let c;
    try { c = spawn(cmd, a, { cwd, env: env || toolEnv(), detached: true, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return res({ code: 127, out: e.message }); }
    if (r) { r.child = c; r.pgid = c.pid; save(r); }
    let out = ''; let buf = ''; let timedOut = false;
    const t = timeout ? setTimeout(() => { timedOut = true; killGroup(c.pid, 'SIGTERM'); setTimeout(() => killGroup(c.pid, 'SIGKILL'), 3000); }, timeout) : null;
    const feed = (d) => { out += d; buf += d; const ls = buf.split('\n'); buf = ls.pop(); for (const l of ls) onLine?.(l); };
    c.stdout.on('data', feed); c.stderr.on('data', (d) => { out += d; });
    c.on('error', (e) => { clearTimeout(t); res({ code: 127, out: e.message }); });
    c.on('close', (code) => { clearTimeout(t); if (buf) onLine?.(buf); if (r) { r.child = null; r.pgid = null; } res({ code: timedOut ? 124 : code ?? -1, out: timedOut ? `${out}\n(timed out after ${Math.round(timeout / 1000)} s)` : out }); });
  });
}
const lastLine = (s) => String(s || '').trim().split('\n').filter(Boolean).pop() || '';

// ── where things live ─────────────────────────────────────────────────────────
const keyOf = (repo) => `${path.basename(repo).replace(/[^\w.-]/g, '_')}-${createHash('sha1').update(repo).digest('hex').slice(0, 8)}`;
export const workDir = (repo) => path.join(L.appHome(), 'work', keyOf(repo));
export const treeOf = (repo, id) => path.join(workDir(repo), id);
const recFile = (repo, id) => path.join(workDir(repo), `${id}.json`);
function save(r) {
  const f = recFile(r.repo, r.id); mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(`${f}.tmp`, `${JSON.stringify({ ...view(r), pgid: r.pgid || null, copyReady: !!r.copyReady }, null, 2)}\n`); renameSync(`${f}.tmp`, f);
}

const live = new Map();   // `${repo}\n${id}` → run (this process only)
const k = (repo, id) => `${repo}\n${id}`;

// ── settings the build reads ──────────────────────────────────────────────────
const cfgOf = (repo) => readJson(path.join(repo, 'harness/ready.json')) || {};
const remoteOf = (repo) => cfgOf(repo).remote || 'origin';
const backlogPath = (repo) => (readJson(path.join(repo, 'harness/choices.json')) || {}).backlog || 'backlog.md';
// H14: backlogHome "github": the cards are GitHub Issues, read through the door (gh), not a file on a branch.
const githubHome = (repo) => (readJson(path.join(repo, 'harness/choices.json')) || {}).backlogHome === 'github';
const doorCards = (repo) => openBacklog(repo).list().map((i) => ({ id: i.id, title: i.title, done: i.done, cancelled: i.cancelled || null, epic: i.epic, fields: fieldList(i), url: i.url || '' }));
// The folder's own base: the branch checked out, at its committed tip (H27). A build's own branch (work/*, loop/*,
// fix/*) is never one. A detached HEAD falls back to harness/ready.json → base, then autonomy.json → base. The
// board reads from it; Build uses it only in a repo with no remote (buildBase, below, H104).
const buildBranch = (b) => /^(work|loop|fix)\//.test(b || '');
const currentBranch = (repo) => git(repo, 'rev-parse', '--abbrev-ref', 'HEAD').stdout;
export function baseOf(repo) {
  const has = (b) => b && !/\s/.test(b) && git(repo, 'rev-parse', '--verify', '--quiet', `refs/heads/${b}`).ok;
  const cur = currentBranch(repo);
  if (buildBranch(cur)) return null;
  if (cur && cur !== 'HEAD' && has(cur)) return cur;
  const auto = (readJson(path.join(repo, 'harness/autonomy.json')) || {}).base;
  for (const b of [cfgOf(repo).base, auto]) if (has(b)) return b;
  return null;
}
const hasBranch = (repo, b) => git(repo, 'rev-parse', '--verify', '--quiet', `refs/heads/${b}`).ok;
// The board only reads, so a build's own branch (fix/*, work/*, loop/*) still gets one: the branch it will merge
// into. ready.json's base, else the remote's default branch, else develop, main or master (it said "No backlog.md
// on null." on a fix/ branch, 2026-12-16).
function boardBase(repo) {
  const b = baseOf(repo);
  if (b) return b;
  const remote = remoteOf(repo);
  const head = git(repo, 'symbolic-ref', '--quiet', '--short', `refs/remotes/${remote}/HEAD`).stdout.replace(`${remote}/`, '');
  for (const x of [cfgOf(repo).base, head, 'develop', 'main', 'master']) if (x && !/\s/.test(x) && hasBranch(repo, x)) return x;
  return null;
}

// ── where a build starts (H104, Kimmo 2026-12-23: "Always from develop or the open sprint") ──────
// The open sprint's sprint/NN on the remote, else the project's base (harness/ready.json, then autonomy.json, else
// develop, or the remote's default branch where there is no develop), at the tip the remote has now. The folder's
// branch and changes play no part: a fetch moves only the remote-tracking refs, never the checkout.
const tracked = (repo, b) => git(repo, 'rev-parse', '--verify', '--quiet', `refs/remotes/${remoteOf(repo)}/${b}^{commit}`).stdout;
function trunkOf(repo) {
  const named = [cfgOf(repo).base, (readJson(path.join(repo, 'harness/autonomy.json')) || {}).base].find((b) => typeof b === 'string' && /^[\w][\w./-]*$/.test(b));
  if (named) return named;
  const remote = remoteOf(repo);
  const head = git(repo, 'symbolic-ref', '--quiet', '--short', `refs/remotes/${remote}/HEAD`).stdout.replace(`${remote}/`, '');
  return ['develop', head, 'main', 'master'].find((b) => b && tracked(repo, b)) || 'develop';
}
// The open sprint: the newest sprint/NN on the remote whose plan is confirmed and whose review is not accepted. The
// plan and the review count from the sprint's branch or from the trunk; an acceptance committed here and not pushed
// yet counts too. A sprint numbered below an accepted one is history, not open.
function openSprintBranch(repo, trunk) {
  const remote = remoteOf(repo), at = `refs/remotes/${remote}/`;
  const all = git(repo, 'for-each-ref', '--format=%(refname)', `${at}sprint/`).stdout.split('\n').map((l) => l.slice(at.length)).filter((b) => /^sprint\/\d+$/.test(b));
  for (const b of all.sort((x, y) => Number(y.slice(7)) - Number(x.slice(7)))) {
    const n = Number(b.slice(7));
    const read = (f, refs) => refs.map((ref) => { const d = sprintDirOf(repo, n, ref); return d && fileAt(repo, `${d}/${f}`, ref); }).filter(Boolean);
    const shared = [`${at}${b}`, `${at}${trunk}`];
    if (read('review.md', [...shared, ...(hasBranch(repo, b) ? [`refs/heads/${b}`] : [])]).some((t) => acceptedIn(t) || RV.parseReview(t, '').closed)) return null;
    if (read('plan.md', shared).some(planConfirmed)) return b;
  }
  return null;
}
// → { ok, base, from } (from: the commit the copy is cut from), or { ok: false, base, error } with one plain line.
// A failed fetch still names the base and its commit as last known, for the board; Build refuses rather than start from an old copy.
export async function buildBase(repo) {
  const remote = remoteOf(repo);
  if (!git(repo, 'remote', 'get-url', remote).ok) {   // nothing to fetch from: the folder's own branch, as before H104
    const base = baseOf(repo);
    if (base) return { ok: true, base, from: git(repo, 'rev-parse', `refs/heads/${base}`).stdout };
    const cur = currentBranch(repo);
    return { ok: false, base: null, error: buildBranch(cur) ? `This repo has no remote ${remote}, and it is on ${cur}, a build's own branch, which is never a base. Check out the branch to build from (e.g. develop) and press Build again.` : `No base branch: this repo has no remote ${remote}, is on a detached HEAD, and harness/ready.json names no base.` };
  }
  const trunk = trunkOf(repo);
  // --prune covers only the refs named here: a sprint branch deleted on the remote is no longer open.
  const fetch = () => sh(bin('git'), ['fetch', '--quiet', '--no-tags', '--prune', remote, `+refs/heads/${trunk}:refs/remotes/${remote}/${trunk}`, `+refs/heads/sprint/*:refs/remotes/${remote}/sprint/*`], { cwd: repo, timeout: 60000 });
  let f = await fetch();
  if (f.code !== 0 && /cannot lock ref|\.lock'?: File exists/i.test(f.out)) { await new Promise((r) => setTimeout(r, 500)); f = await fetch(); }   // the board was fetching too
  const base = openSprintBranch(repo, trunk) || trunk;
  if (f.code !== 0) {
    return { ok: false, base, from: tracked(repo, base), error: /couldn't find remote ref/i.test(f.out) ? `Not built: ${trunk} could not be fetched, because ${remote} has no branch ${trunk}.`
      : `Not built: ${base} could not be fetched from ${remote}. Check the network and your sign-in, then press Build again.` };
  }
  return { ok: true, base, from: tracked(repo, base) };
}

// ── 1. ready, 2. items ────────────────────────────────────────────────────────
export async function ready({ path: p }) {
  const repo = L.expand(p);
  if (!existsSync(path.join(repo, 'harness/bin/ready.mjs'))) return { ready: false, checks: [{ level: 'red', id: 'ready', text: "This repo's harness has no ready check (harness/bin/ready.mjs). Update the install first." }] };
  if (!lookTools().node) return { ready: false, checks: [{ level: 'red', id: 'tool:node', text: 'node is not installed, or not where an app can find it.' }] };
  const r = await sh(bin('node'), ['harness/bin/ready.mjs', '--json'], { cwd: repo, timeout: 5 * 60000 });
  const last = r.out.trim().split('\n').filter((l) => l.startsWith('{')).pop();
  try { return JSON.parse(last); } catch { return { ready: false, checks: [{ level: 'red', id: 'ready', text: `The ready check did not answer: ${lastLine(r.out) || 'no output'}` }] }; }
}

// The cards of the backlog file at a commit.
const cardsAt = (repo, at) => { const r = git(repo, 'show', `${at}:${backlogAt(repo, at).backlog}`); return r.ok ? cardsOf(r.stdout) : []; };
function backlogAt(repo, at) {
  let c = null; try { c = JSON.parse(fileAt(repo, 'harness/choices.json', at)); } catch { /* none there: the defaults */ }
  return { backlog: c?.backlog || 'backlog.md', intent: c?.intent || 'intent.md' };
}
function backlogTitles(repo, at) {
  let cards;
  if (githubHome(repo)) { try { cards = doorCards(repo); } catch { cards = []; } } else cards = at ? cardsAt(repo, at) : localCards(repo);
  return Object.fromEntries(cards.map((c) => [c.id, c.title]));
}

// The loop's dry run at commit `at` (H104): the backlog, intent and harness (settings, who confirms) of that commit are
// put in a throwaway folder and judged there. The script that judges is the installed one, as for the ready check:
// loop.mjs and the backlog.mjs it reads through, as a pair, so a broken install is said on the board (K23). The folder is a small git repo that borrows this one's objects, with
// HEAD at `at`, since on GitHub Issues the loop reads the commits for what is built. Nothing is written in this repo.
async function dryRunAt(repo, at) {
  const dir = mkdtempSync(path.join(tmpdir(), 'botracer-base-'));
  try {
    const inGit = (f) => path.resolve(repo, git(repo, 'rev-parse', '--git-path', f).stdout);
    const { backlog, intent } = backlogAt(repo, at);
    const files = ['harness', backlog, intent].filter((f) => git(repo, 'cat-file', '-e', `${at}:${f}`).ok);
    const init = git(dir, 'init', '-q', '--template=');
    if (!init.ok) return { code: 1, out: init.out };
    mkdirSync(path.join(dir, '.git/objects/info'), { recursive: true });
    writeFileSync(path.join(dir, '.git/objects/info/alternates'), `${inGit('objects')}\n`);
    if (existsSync(inGit('shallow'))) writeFileSync(path.join(dir, '.git/shallow'), readFileSync(inGit('shallow')));
    for (const a of [['update-ref', '--no-deref', 'HEAD', at], ['-c', 'core.hooksPath=/dev/null', 'checkout', '-q', at, '--', ...files]]) {
      const g = git(dir, ...a);
      if (!g.ok) return { code: 1, out: g.out };
    }
    for (const f of ['loop.mjs', 'backlog.mjs'].map((x) => path.join('harness/bin', x))) if (existsSync(path.join(repo, f))) writeFileSync(path.join(dir, f), readFileSync(path.join(repo, f)));
    return await sh(bin('node'), ['harness/bin/loop.mjs'], { cwd: dir, timeout: 2 * 60000 });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

// Which cards can be built, and why not the others: judged on the base a build starts from, so a card only there is
// on the list and the folder's branch and changes play no part (H104). Only where no base commit is known at all (a
// remote never read, a repo with no base) is it the folder's own list; Build refuses there anyway.
export async function items({ path: p }) {
  const repo = L.expand(p);
  return itemsOn(repo, await buildBase(repo));
}
async function itemsOn(repo, { base, from: at }) {
  if (!existsSync(path.join(repo, 'harness/bin/loop.mjs'))) return { ok: false, error: "This repo's harness has no loop (harness/bin/loop.mjs). Update the install first." };
  if (at && !git(repo, 'cat-file', '-e', `${at}:harness/bin/loop.mjs`).ok) return { ok: false, error: `There is no loop (harness/bin/loop.mjs) on ${base}, where builds start. Commit the harness and push it there first.` };
  const r = at ? await dryRunAt(repo, at) : await sh(bin('node'), ['harness/bin/loop.mjs'], { cwd: repo, timeout: 2 * 60000 });
  if (r.code !== 0) return { ok: false, error: `The loop's dry run failed: ${lastLine(r.out)}` };
  const titles = backlogTitles(repo, at);
  const list = [];
  let paused = false;
  for (const l of r.out.split('\n')) {
    let m;
    if ((m = l.match(/^pick ([\w-]+): (.*)$/))) list.push({ id: m[1], title: m[2], pick: true, reasons: [] });
    else if ((m = l.match(/^skip ([\w-]+): (.*)$/))) list.push({ id: m[1], title: titles[m[1]] || '', pick: false, reasons: m[2].split('; ') });
    else if (/^loop: paused/.test(l)) paused = true;
  }
  const byId = Object.fromEntries(builds_(repo).map((b) => [b.id, b]));
  // A build that landed is [x] on its own branch, not on the base; keep it on the list all the same.
  for (const b of Object.values(byId)) if (!list.some((i) => i.id === b.id)) list.push({ id: b.id, title: b.title, pick: false, reasons: ['has a build'] });
  for (const i of list) i.build = byId[i.id] || null;
  return { ok: true, items: list, paused };
}

// ── the board (W2, Sprint 7 S7-4): read only, every card where git puts it ──────────────────────
// Done: [x] in the backlog on the base. Review: an open pull request from work/<id>. Doing: work/<id> on
// the remote with no open pull request, or a build on this Mac. Backlog: open on the base, with the
// loop's own reason when it won't take it. Testing: merged, `[ ]` with `- **state**: testing` (H110). A closed pull request whose branch is gone is back in Backlog.
async function backlogOnBase(repo, base) {
  // The team's board is the remote's: a pull request merged on GitHub is Done before anyone pulls. A fetch
  // moves only the remote-tracking ref (refs/remotes/<remote>/<base>), never the checkout.
  const remote = remoteOf(repo);
  const f = await sh(bin('git'), ['fetch', '--quiet', '--no-tags', remote, `refs/heads/${base}:refs/remotes/${remote}/${base}`], { cwd: repo, env: toolEnv(), timeout: 60000 });
  const ref = f.code === 0 ? `${remote}/${base}` : base;
  // On GitHub Issues the board is the repo's issues as they are now. A closed issue is done; an open one is done
  // too once its `loop: GH-<n> done` commit is on the base (merged by a person into a branch that isn't GitHub's
  // default, so no "Closes" fired). A built card whose pull request still waits, or was closed unmerged, is not.
  if (githubHome(repo)) {
    try { const built = landedOn(repo, ref); return { ok: true, items: doorCards(repo).map((c) => (!c.done && built.has(c.id) ? { ...c, done: true } : c)), ref: openBacklog(repo).where, note: '' }; }
    catch (e) { return { ok: false, items: [], ref: 'GitHub Issues', error: e.message }; }
  }
  const r = git(repo, 'show', `${ref}:${backlogPath(repo)}`);
  const out = [];
  if (r.ok) out.push(...cardsOf(r.stdout));
  return { ok: r.ok, items: out, epics: r.ok ? epicsOf(r.stdout.split('\n')) : [], ref, note: f.code === 0 ? '' : `Read the backlog on your local ${base}; ${remote} wasn't reached: ${lastLine(f.out)}` };
}
async function remoteWork(repo) {
  const r = await sh(bin('git'), ['ls-remote', '--heads', remoteOf(repo), 'refs/heads/work/*'], { cwd: repo, env: toolEnv(), timeout: 60000 });
  if (r.code !== 0) return { ok: false, ids: new Set(), note: `The remote wasn't read: ${lastLine(r.out)}` };
  return { ok: true, ids: new Set(r.out.split('\n').map((l) => l.match(/refs\/heads\/work\/([\w-]+)$/)?.[1]).filter(Boolean)) };
}
// work/<id> on the remote: the loop's own parked branch (every commit since the base is `loop: <id> …` and
// the newest is `parked`) is cleared for a retry; anything else is real work and Build leaves it alone.
export async function retryParked(repo, branch, id, base) {
  const remote = remoteOf(repo);
  const f = await sh(bin('git'), ['fetch', '-q', remote, `refs/heads/${branch}`], { cwd: repo, timeout: 2 * 60000 });
  if (f.code !== 0) return { ok: false, error: `${branch} is on ${remote} but could not be read: ${lastLine(f.out)}` };
  const subj = git(repo, 'log', `${base}..FETCH_HEAD`, '--format=%s').stdout.split('\n').filter(Boolean);
  const mine = new RegExp(`^loop: ${esc(id)}(: | done$| parked$)`);
  if (/ done$/.test(subj[0] || '')) return { ok: false, error: `${id} is already built on ${branch} and waits in its pull request: merge or close that first.` };
  if (!subj.length || !/ parked$/.test(subj[0]) || !subj.every((x) => mine.test(x))) return { ok: false, error: `Someone is working on ${id} on ${branch}; Build leaves it alone.` };
  const url = git(repo, 'remote', 'get-url', remote).stdout;
  const gh = url.match(/github\.com[:/]([^/]+)\/(.+?)(\.git)?\/?$/);
  if (gh && lookTools().gh) await sh(bin('gh'), ['pr', 'close', branch, '--repo', `${gh[1]}/${gh[2]}`, '--comment', 'Parked; built again from a fresh copy.'], { cwd: repo, env: toolEnv(), timeout: 60000 });
  const d = await sh(bin('git'), ['push', '-q', remote, '--delete', branch], { cwd: repo, timeout: 2 * 60000 });
  if (d.code !== 0) return { ok: false, error: `${branch} was parked, but it could not be removed from ${remote} for the retry: ${lastLine(d.out)}` };
  return { ok: true };
}
async function pullRequests(repo) {
  const url = git(repo, 'remote', 'get-url', remoteOf(repo)).stdout;
  const gh = url.match(/github\.com[:/]([^/]+)\/(.+?)(\.git)?\/?$/);
  if (!gh) return { ok: false, prs: [], note: 'Pull requests not read: the remote is not on GitHub.' };
  if (!lookTools().gh) return { ok: false, prs: [], note: 'Pull requests not read: the GitHub CLI (gh) was not found.' };
  const r = await sh(bin('gh'), ['pr', 'list', '--repo', `${gh[1]}/${gh[2]}`, '--state', 'open', '--limit', '200', '--json', 'number,headRefName,title,url,isDraft'], { cwd: repo, env: toolEnv(), timeout: 60000 });
  if (r.code !== 0) return { ok: false, prs: [], note: `Pull requests not read (gh): ${lastLine(r.out) || `exit ${r.code}`}` };
  try { return { ok: true, prs: JSON.parse(r.out.trim().split('\n').filter((l) => l.startsWith('[')).pop() || '[]') }; }
  catch { return { ok: false, prs: [], note: `Pull requests not read: ${lastLine(r.out)}` }; }
}
// Cards (## [ ] H1. title) in the backlog file as it is on disk, for the ones the base doesn't have yet.
function localCards(repo) {
  const f = path.join(repo, backlogPath(repo));
  const out = [];
  if (existsSync(f)) out.push(...cardsOf(readFileSync(f, 'utf8')));
  return out;
}

// The sprint block above the board: the plan the repo names, found, never configured. The checked-out
// sprint/NN branch's plan first; else the highest-numbered plan (loop/sprints/NN/plan.md). Each item row
// (| S10-1 | H13 (E13-1) | **title** | ...) is shown with the column its card is in.
export function sprintBlock(repo, cols, branch) {
  const cur = sprintOf(repo, cols, branch, false);
  const nxt = sprintOf(repo, cols, branch, true);
  // A sprint Kimmo accepted at its close is done: the block moves on to the next one (Kimmo, 2026-12-12:
  // "is it possible to move sp10 now to done - it still shows open").
  if (cur?.closed && nxt && nxt.n !== cur.n) return { ...nxt, closedBefore: cur.n };
  // H81: a closed sprint (Done pressed, or merged and its branch gone) leaves Work: the next plan shows if there
  // is one, otherwise no block; the Done pile lists it.
  if (cur?.done) return nxt && nxt.n !== cur.n ? { ...nxt, closedBefore: cur.n } : null;
  return cur ? { ...cur, next: nxt && nxt.n !== cur.n ? nxt : null } : nxt;
}
function sprintOf(repo, cols, branch, latest) {
  const dir = path.join(repo, 'loop/sprints');
  if (!existsSync(dir)) return null;
  const nums = readdirSync(dir).filter((d) => /^\d+$/.test(d) && existsSync(path.join(dir, d, 'plan.md')));
  if (!nums.length) return null;
  const onBranch = /^sprint\/(\d+)$/.exec(branch || '')?.[1];
  const top = nums.sort((a, b) => Number(a) - Number(b)).pop();
  const mine = nums.find((x) => onBranch != null && Number(x) === Number(onBranch));   // sprint/3 is the folder 03 too
  const n = latest || !mine ? top : mine;
  const t = readFileSync(path.join(dir, n, 'plan.md'), 'utf8');
  const confirmedBy = (/^confirmedBy:\s*(.*)$/m.exec(t)?.[1] || '').trim();
  const confirmed = !!confirmedBy && !/^\(?not confirmed/i.test(confirmedBy);
  const goal = (/^## Sprint goal\s*\n+\s*\*{0,2}([^\n]+?)\*{0,2}\s*(?:\n|$)/m.exec(t)?.[1] || '').trim();
  const title = (/^# (.*)$/m.exec(t)?.[1] || `Sprint ${Number(n)}`).trim();
  const where = {};
  for (const [col, list] of Object.entries(cols)) for (const c of list) where[c.id] = { col, state: c.state || '' };
  const items = [];
  for (const l of t.split('\n')) {
    const m = l.match(/^\|\s*([A-Z]+\d*-\d+)\s*\|\s*([^|]*)\|\s*([^|]*)\|/);
    if (!m) continue;
    const card = (/\b([A-Z]\d+)\b/.exec(m[2]) || [])[1] || '';
    items.push({ id: m[1], card, title: m[3].replace(/\*\*/g, '').trim(), col: where[card]?.col || (card ? 'backlog' : ''), state: where[card]?.state || '' });
  }
  const rv = path.join(dir, n, 'review.md');
  const rvText = existsSync(rv) ? readFileSync(rv, 'utf8') : '';
  const closed = /Kimmo accepted/i.test(rvText);
  const gone = !hasBranch(repo, `sprint/${Number(n)}`) && !git(repo, 'rev-parse', '--verify', '--quiet', `refs/remotes/${remoteOf(repo)}/sprint/${Number(n)}`).ok;
  const done = RV.parseReview(rvText, '').closed || (!!rvText && acceptedIn(rvText) && gone);
  return { n: Number(n), title, plan: `loop/sprints/${n}/plan.md`, confirmed, confirmedBy: confirmed ? confirmedBy : '', goal, items, current: n === onBranch, closed, done };
}
// H81: the board carries the Done pile's closed sprints (the open one is in the sprint block) and the review waiting.
export async function board({ path: p }) {
  const repo = L.expand(p);
  const base = boardBase(repo);
  if (!base) return { ok: false, error: `No branch to read the board from: the repo is on ${currentBranch(repo) || 'a detached HEAD'}, and there is no develop, main or master here. Check out the branch the team works on and press Refresh.` };
  const bl = await backlogOnBase(repo, base);
  if (!bl.ok) return { ok: false, error: bl.error || `No ${backlogPath(repo)} on ${bl.ref}.` };
  const from = await buildBase(repo);
  const [it, rw, pr] = await Promise.all([itemsOn(repo, from), remoteWork(repo), pullRequests(repo)]);
  const why = Object.fromEntries((it.items || []).map((i) => [i.id, i]));
  const byPr = Object.fromEntries(pr.prs.filter((x) => /^work\/[\w-]+$/.test(x.headRefName)).map((x) => [x.headRefName.slice(5), x]));
  const here = Object.fromEntries(builds_(repo).map((b) => [b.id, b]));
  const cols = { backlog: [], doing: [], review: [], testing: [], done: [], cancelled: [] };   // H91: Cancelled is its own pile
  // H104: the board may read another branch than builds start from (the open sprint's). A card only there is on the
  // board too, and one already done there is done, not a card that can't start.
  // With Confirm (a line committed in the folder): until that commit is pushed, the base still has the card
  // unconfirmed. The board then says "confirmed here, not on <base> yet" in place of the loop's "not confirmed",
  // so the confirmed line isn't shown beside "not confirmed" with Confirm offered a second time.
  const NOTCONF = /^(nice-to-have|untrusted): not confirmed/, WHYNOT = /^(it cites no goal for the PM agent|I\d+ is not a goal the owner confirmed)/;
  const confirmedIn = (fields) => { const v = String((fields || []).find(([f]) => f === 'confirmed')?.[1] || '').trim(); return v && !/^not yet/i.test(v) ? v : ''; };
  const onBase = new Map();
  if (from.from && !githubHome(repo)) {
    const byId = new Map(bl.items.map((i) => [i.id, i]));
    for (const x of cardsAt(repo, from.from)) {
      onBase.set(x.id, x);
      const i = byId.get(x.id);
      if (!i) bl.items.push(x);
      else if (x.done && !i.done) { i.done = true; i.only = from.base; i.title = x.title; i.fields = x.fields; i.epic = x.epic; }   // its done line too
      else if (x.testing) { i.testing = true; i.left = x.left; }
    }
  }
  const known = new Set(bl.items.map((i) => i.id));
  for (const b of Object.values(here)) if (!known.has(b.id)) bl.items.push({ id: b.id, title: b.title, epic: epicIn(b.title), done: false });
  // Cards written on the checked-out branch but not yet on the base are in the backlog too (Kimmo, 2026-12-08:
  // "backlog should have ALL items"); they carry the branch's name so it's plain they aren't on the base yet.
  // A card's state is the checked-out branch's (Kimmo, 2026-12-11: "ticket state must be according to
  // CURRENT branch"). That holds when the branch is the base too: the remote's copy of it may be behind
  // what was committed here, and a card ticked here is done here.
  const branch = git(repo, 'rev-parse', '--abbrev-ref', 'HEAD').stdout || '';
  let epicList = bl.epics || [];   // H116: the groups' order and names, from the file the cards' order comes from
  if (branch && branch !== 'HEAD' && !githubHome(repo)) {
    const mineFile = path.join(repo, backlogPath(repo));
    if (existsSync(mineFile)) epicList = epicsOf(readFileSync(mineFile, 'utf8').split('\n'));
    const mineCards = localCards(repo);
    const mine = new Set(bl.items.map((i) => i.id));
    for (const x of mineCards) if (!mine.has(x.id)) bl.items.push({ ...x, only: branch });
    // H66: a card's words are the checkout's too: a field changed on the open card is in the file here (and
    // committed here) before anyone pushes, and the board shows what git now says. A card done on the base but
    // still open here is a folder behind the base: its words (the done line, the Done pile's date) are the base's.
    const here_ = new Map(mineCards.map((c) => [c.id, c]));
    for (const i of bl.items) { const x = here_.get(i.id); if (x && !i.only && !(i.done && !x.done)) { i.title = x.title; i.fields = x.fields; i.epic = x.epic; i.cancelled = x.cancelled || null; i.testing ||= x.testing; i.left = x.left || i.left; } }   // testing on the base holds before anyone pulls (H110)
    const mineDone = new Set(mineCards.filter((c) => c.done).map((c) => c.id));
    for (const i of bl.items) if (!i.done && mineDone.has(i.id)) { i.done = true; i.only = branch; }
    // H34: the order is the checkout's too: a card dragged here is committed here, and the loop reads this file.
    // The cards the checkout has take its order among themselves; a card only on the base keeps its place.
    const at = new Map(mineCards.map((c, n) => [c.id, n]));
    const slots = bl.items.map((x, n) => (at.has(x.id) ? n : -1)).filter((n) => n >= 0);
    const sorted = slots.map((n) => bl.items[n]).sort((a, b) => at.get(a.id) - at.get(b.id));
    slots.forEach((n, k) => { bl.items[n] = sorted[k]; });
  }
  const seen = new Set();   // a card id written twice in the backlog is one card (H44 showed twice, 2026-12-11)
  for (const i of bl.items) {
    if (seen.has(i.id)) continue;
    seen.add(i.id);
    const b = here[i.id] || null; const x = byPr[i.id];
    const card = { id: i.id, title: i.title, epic: epicOf(i), build: b, fields: i.fields || [], ...(i.only ? { only: i.only } : {}) };
    if (i.done) cols.done.push(card);
    else if (i.cancelled) cols.cancelled.push({ ...card, cancelled: i.cancelled });
    else if (i.testing) cols.testing.push({ ...card, left: i.left || '' });
    else if (x) {
      const st = /^\[needs an answer\]/.test(x.title) || b?.state === 'answer' ? 'help' : /^\[gaps\]/.test(x.title) || b?.state === 'gaps' ? 'gaps' : 'green';
      cols.review.push({ ...card, pr: { number: x.number, url: x.url, draft: !!x.isDraft }, state: st, reason: st === 'help' ? (b?.reason || 'The loop could not finish it.') : st === 'gaps' ? (b?.gaps?.[0] || 'The checks are red after landing.') : b?.merge?.why || 'Waits for a reviewer to merge' });
    } else if (rw.ids.has(i.id) || (b && (b.status === 'running' || !b.pushed || !rw.ok))) cols.doing.push({ ...card, here: !!b, pushed: rw.ids.has(i.id) });
    else {
      const waits = why[i.id]?.reasons || [];
      const notPushed = !why[i.id]?.pick && onBase.has(i.id) && !!confirmedIn(i.fields) && !confirmedIn(onBase.get(i.id).fields) && waits.some((r) => NOTCONF.test(r));
      const c = { ...card, pick: !!why[i.id]?.pick, reasons: notPushed ? [`confirmed here, not on ${from.base} yet`, ...waits.flatMap((r) => r.split('; ')).filter((r) => !NOTCONF.test(r) && !WHYNOT.test(r))] : waits,
        closed: b ? `Built here and pushed, but ${remoteOf(repo)} has no work/${i.id} and no open pull request: it was closed or merged elsewhere. Throw away removes the copy.` : '' };
      cols.backlog.push({ ...c, incomplete: !c.closed && !githubHome(repo) && incompleteOf(c) });   // H67: it gets Refine
    }
  }
  // H116: the Backlog is grouped by epic: triage's E-… errors on top (fixed first), then group by group in the order
  // of `# Epics`, file order inside a group (a stable sort). The loop's picks come in this same order, so it holds
  // no rank for what is ready or blocks another (H24 and H34 had one): a card's tag says whether it can be built.
  const order = epicOrder(bl.items, epicList);
  cols.backlog.sort((a, b) => order.indexOf(a.epic) - order.indexOf(b.epic));   // an error is in no epic: -1
  // Every open card has a grip, ready or not, where the home keeps an order (a file does; Issues don't) and the
  // card is written here; an error has none.
  let door = null; try { door = openBacklog(repo); } catch {}
  const local = githubHome(repo) ? new Set() : new Set(localCards(repo).map((c) => c.id));
  for (const c of cols.backlog) if (c.epic && door?.ordered && local.has(c.id)) c.grip = true;
  const rev = (() => { try { return door?.rev() || ''; } catch { return ''; } })();
  const sprint = sprintBlock(repo, cols, branch);
  const close = await closeState({ path: repo });
  const review = ['wait', 'merge'].includes(close.press) ? await reviewView({ path: repo, n: close.n }) : null;
  const openN = close.press !== 'closed' ? close.n : null;
  // The groups as the page draws them: a card the sprint block draws is not under its epic too (while the block
  // shows the sprint's review it draws no cards). An epic with no open card is not shown.
  const inBlock = new Set([review && close.n === sprint?.n ? null : sprint, sprint?.next].filter(Boolean).flatMap((s) => s.items.filter((x) => x.card && x.col === 'backlog').map((x) => x.card)));
  const names = new Map(epicList.map((e) => [e.id, e.name]));
  const of = (list, id) => list.filter((c) => c.epic === id);
  const epics = order.filter((id) => of([...cols.backlog, ...cols.doing, ...cols.review], id).length).map((id) => ({
    id, name: id === NO_EPIC ? 'No epic' : names.get(id) || id, done: of(cols.done, id).length, ready: of(cols.backlog, id).filter((c) => c.pick).length,
    grip: !!door?.ordered, cards: of(cols.backlog, id).filter((c) => !inBlock.has(c.id)).map((c) => c.id) }));
  const caps = capsOf(repo), nb = nextBatch(cols, sprint, caps.n);
  return { ok: true, base, buildBase: from.base, branch, rev, sprint, close, sprints: pastSprints(repo).filter((x) => x.n !== openN), ...(review ? { review } : {}), ref: bl.ref, columns: cols, epics, folds: foldsOf(repo), caps, batch: batchGet({ path: repo }).run, batchNext: nb.next.map((c) => c.id), batchFromBacklog: nb.fromBacklog, paused: !!it.paused, notes: [bl.note, rw.note, pr.note, it.ok === false ? it.error : ''].filter(Boolean), at: Date.now() };
}

// Which epics are open in the Backlog (H116), as the person left them: on this Mac, beside the builds, not in git.
// null: never folded here, so the page opens the top epic with a ready ticket.
const foldFile = (repo) => path.join(workDir(repo), 'folds.json');
const foldsOf = (repo) => { const o = readJson(foldFile(repo))?.open; return Array.isArray(o) ? o : null; };
export function saveFolds({ path: p, open }) {
  const repo = L.expand(p);
  if (!Array.isArray(open) || !existsSync(repo)) return { ok: false, error: 'Say which epics are open.' };
  const f = foldFile(repo); mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(`${f}.tmp`, `${JSON.stringify({ open: [...new Set(open.map(String))].filter((x) => EPIC_ID.test(x)) })}\n`); renameSync(`${f}.tmp`, f);
  return { ok: true };
}
const EPIC_ID = /^(E\d+|none)$/;

// ── the open card's fields (H66) ──────────────────────────────────────────────────
// A person changes a field of the open card: the app writes it to the backlog through its one door (H13), in
// the repo's checkout, at once, and commits that file alone on the checked-out branch (no Claude, no push; the
// board reads the checkout's card, so it shows the change on the next read). Refused with one plain line,
// nothing written: a card being built or done, a field the app works out itself, a card id that isn't in the
// backlog, a value read before the file changed.
export const SHAPE = ['title', 'description', 'design', 'acceptance criteria', 'test plan', 'sprint', 'relates to', 'blocked by', 'blocks', 'who', 'owner'];
const DERIVED = { state: 'Its state', branch: 'Its branch', 'pull request': 'Its pull request', build: 'Its build', progress: 'Its build progress' };
const ID_FIELDS = new Set(['relates to', 'blocked by', 'blocks']);
const cardIds = (v) => [...String(v || '').matchAll(/\b([A-Z]\d+[a-z]?)\b/g)].map((m) => m[1]);
export async function editCard({ path: p, id, field, value, was }) {
  const repo = L.expand(p);
  const f = String(field || '').toLowerCase().trim();
  if (!okId(id)) return { ok: false, error: `There is no card ${String(id || '').slice(0, 40) || '(none named)'} in the backlog.` };
  if (DERIVED[f]) return { ok: false, error: `${DERIVED[f]} is worked out by the app from git; it can't be changed here.` };
  if (!SHAPE.includes(f)) return { ok: false, error: `"${String(field).slice(0, 40)}" is not a field of the card.` };
  let bl;
  try { bl = openBacklog(repo); } catch (e) { return { ok: false, error: String(e.message || e).split('\n')[0] }; }
  const all = bl.list();
  const it = all.find((i) => i.id === id);
  if (!it) return { ok: false, error: `There is no card ${id} in the backlog.` };
  if (it.done) return { ok: false, error: `${id} is done, so its card is read-only.` };
  if (get({ path: repo, id }).status === 'running') return { ok: false, error: `${id} is being built, so its card is read-only until the build ends.` };
  const v = String(value ?? '');
  if (ID_FIELDS.has(f)) {
    // Only the ids the person added: relates to also names epics, questions and goals (E11, Q43, G9) that are
    // no card, and a name already there is not theirs to answer for.
    const known = new Set([...all.map((i) => i.id), ...cardIds(was)]);
    const missing = [...new Set(cardIds(v).filter((x) => !known.has(x)))];
    if (missing.length) return { ok: false, error: `No card ${missing.join(', ')} in the backlog: ${f} names cards by their id.` };
  }
  if (f === 'sprint' && v.trim() && !/^\d+\b/.test(v.trim())) return { ok: false, error: 'A sprint is its number, such as 11.' };
  // Unsaved edits already in the backlog file stay the person's: the card's change is written but not committed.
  const fileNow = path.relative(repo, path.join(repo, bl.where || 'backlog.md'));
  const dirty = !git(repo, 'diff', '--quiet', 'HEAD', '--', fileNow).ok;
  const r = bl.edit(id, f, v, { was: was ?? '' });
  if (!r.ok) return { ok: false, error: String(r.error || 'Not written.').split('\n')[0] };
  // In git: the backlog file alone, committed on the checked-out branch. If git won't commit (no name set, a
  // merge under way), the change is still in the file and in git diff, and the card says so.
  const file = path.relative(repo, path.join(repo, bl.where));
  if (dirty) return { ok: true, note: 'Saved in the backlog, but not committed: the backlog already had changes not yet committed, so it is left for you to commit together.' };
  const c = git(repo, 'commit', '-q', '-m', `backlog: ${id} ${f} changed (Work view)`, '--', file);
  return c.ok ? { ok: true } : { ok: true, note: 'Saved in the backlog, but git did not commit it yet; it shows as a change to commit.', detail: lastLine(c.out) || 'git refused' };
}

// ── the open card's status (H91) ──────────────────────────────────────────────────
// Kimmo, 2026-12-20: "status of a ticket should be also changeable - for example now I'd like to cancel ticket
// H89". The picker on the open card offers Open and Cancelled; Done stays the loop's or the merge's. Cancelled
// writes the card's `- **cancelled**: <who>, <date> ("<why>")` line through the door and commits backlog.md
// alone on the checked-out branch, as editCard does (H66); Open (Reopen) takes the line off. The loop never picks
// a cancelled card, and it blocks nobody (backlog.mjs blockersOf). H110: Done is offered on a card in Testing alone:
// its live try was made, so the card is ticked with a dated done line. Refused with one plain line, nothing written:
// Done on any other card, a status that isn't one, a done card, a card being built, a card id that isn't in the backlog.
export const STATUSES = ['open', 'cancelled'];
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export async function setStatus({ path: p, id, status, why, by }) {
  const repo = L.expand(p);
  const s = String(status || '').toLowerCase().trim();
  if (s !== 'done' && !STATUSES.includes(s)) return { ok: false, error: `"${String(status || '').slice(0, 40)}" is not a status here: pick Open or Cancelled.` };
  if (!okId(id)) return { ok: false, error: `There is no card ${String(id || '').slice(0, 40) || '(none named)'} in the backlog.` };
  let bl;
  try { bl = openBacklog(repo); } catch (e) { return { ok: false, error: String(e.message || e).split('\n')[0] }; }
  if (bl.home !== 'file') return { ok: false, error: 'Cards on GitHub Issues are closed or reopened on GitHub for now; the app sets a status only when the backlog lives in the repo.' };
  if (s === 'done') { const no = bringTesting(repo, bl, id); if (no) return { ok: false, error: no }; }
  const it = bl.list().find((i) => i.id === id);
  if (!it) return { ok: false, error: `There is no card ${id} in the backlog.` };
  if (it.done) return { ok: false, error: `${id} is done, so its status can't be changed here.` };
  if (get({ path: repo, id }).status === 'running') return { ok: false, error: `${id} is being built; stop the build before changing its status.` };
  if (s === 'done' && !it.testing) return { ok: false, error: `${id} is not in Testing. Done is set by the loop or the merge when the work lands; only a card in Testing is marked done here.` };
  if (s === 'cancelled' && it.cancelled) return { ok: true, note: `${id} is already cancelled.` };
  if (s === 'open' && !it.cancelled) return { ok: true, note: `${id} is already open.` };
  const clean = (v) => String(v ?? '').replace(/[\r\n]+/g, ' ').trim();
  const who = clean(by).replace(/[,(]/g, ' ').replace(/\s+/g, ' ').trim() || git(repo, 'config', 'user.name').stdout?.trim().replace(/[,(]/g, ' ') || 'a person';
  const reason = clean(why).replace(/"/g, "'");
  const value = s === 'cancelled' ? `${who}, ${localDay()}${reason ? ` ("${reason}")` : ''}` : '';
  const fileNow = path.relative(repo, path.join(repo, bl.where || 'backlog.md'));
  const dirty = !git(repo, 'diff', '--quiet', 'HEAD', '--', fileNow).ok;
  let r;
  if (s === 'done') {
    r = bl.edit(id, 'state', '');
    if (r.ok) r = bl.edit(id, 'done', `${localDay()}, by ${who}: tried for real (Work view)`);
    if (r.ok) bl.close(id);
  } else r = bl.edit(id, 'cancelled', value);
  if (!r.ok) return { ok: false, error: String(r.error || 'Not written.').split('\n')[0] };
  if (dirty) return { ok: true, note: 'Saved in the backlog, but not committed: the backlog already had changes not yet committed, so it is left for you to commit together.' };
  const c = git(repo, 'commit', '-q', '-m', `backlog: ${id} ${s === 'open' ? 'reopened' : s} (Work view)`, '--', fileNow);
  return c.ok ? { ok: true } : { ok: true, note: 'Saved in the backlog, but git did not commit it yet; it shows as a change to commit.', detail: lastLine(c.out) || 'git refused' };
}
// The board shows a card in Testing as soon as its merge is on the base, before anyone pulls. Done writes in this
// folder, so the merge has to be here first: a folder on that base that is only behind it is moved up to it
// (fast-forward: git refuses rather than touch a changed file). → '' to go on, or one plain line saying what to do.
function bringTesting(repo, bl, id) {
  const mine = bl.read(id);
  if (mine && (mine.done || mine.cancelled || mine.testing)) return '';
  const trunk = trunkOf(repo);
  const base = [...new Set([boardBase(repo), openSprintBranch(repo, trunk), trunk])]
    .find((b) => { const at = b && tracked(repo, b); return at && cardsAt(repo, at).some((c) => c.id === id && c.testing); });
  if (!base) return '';   // in Testing nowhere: refused by the caller
  const cur = currentBranch(repo);
  if (cur !== base) return `${id} was merged into ${base}, and this folder is on ${cur === 'HEAD' ? 'no branch' : cur}. Switch to ${base}, then press Done.`;
  return git(repo, 'merge', '-q', '--ff-only', tracked(repo, base)).ok ? '' : `${id}'s merge is not in this folder yet, and ${base} here has changes of its own. Pull ${base}, then press Done.`;
}

// ── Confirm a card that waits only on a yes ──────────────────────────────────────
// Kimmo, 2026-12-27: "If a ticket is ready-but-not-confirmed-by-human I'd expect 'Confirm' button which makes the
// ticket ready". Writes the card's `- **confirmed**: <who>, <date>` line through the door and commits backlog.md
// alone, as setStatus does. <who> is git's user.name; the loop counts it when that names a confirmer.
export async function confirmCard({ path: p, id, by }) {
  const repo = L.expand(p);
  if (!okId(id)) return { ok: false, error: `There is no card ${String(id || '').slice(0, 40) || '(none named)'} in the backlog.` };
  let bl;
  try { bl = openBacklog(repo); } catch (e) { return { ok: false, error: String(e.message || e).split('\n')[0] }; }
  if (bl.home !== 'file') return { ok: false, error: 'On GitHub Issues a card is confirmed by adding its confirmed label on GitHub.' };
  const it = bl.list().find((i) => i.id === id);
  if (!it) return { ok: false, error: `There is no card ${id} in the backlog.` };
  if (it.done) return { ok: false, error: `${id} is done already.` };
  if (get({ path: repo, id }).status === 'running') return { ok: false, error: `${id} is being built already.` };
  // The card as the page read it is the one confirmed: one confirmed or cancelled since is refused (review of #122).
  if (it.cancelled) return { ok: false, error: `${id} was cancelled, so it isn't confirmed; reopen it first.` };
  const had = String(valueOf(it, 'confirmed') || '').trim();
  if (had && !/^not yet/i.test(had)) return { ok: false, error: `${id} already has a confirmed line (${had.slice(0, 60)}); refresh to see it.` };
  const who = String(by ?? '').replace(/[\r\n,(]+/g, ' ').trim() || (git(repo, 'config', 'user.name').stdout || '').trim().replace(/[,(]/g, ' ');
  if (!who) return { ok: false, error: 'Git has no name set on this Mac, so the confirmation would name nobody.' };
  // The loop counts a confirmation only from a name in the repo's confirmers (harness/bin/cases.mjs CONFIRMERS),
  // so a name it won't count is refused here rather than written and left stuck (review of #122).
  let names = [];
  try { const f = path.join(repo, 'harness/bin/cases.mjs'); if (existsSync(f)) names = ((await import(`${pathToFileURL(f).href}?t=${Date.now()}`)).CONFIRMERS || []).map(String).filter(Boolean); } catch { /* none read */ }
  if (!names.some((n) => who.toLowerCase().includes(n.toLowerCase()))) return { ok: false, error: names.length ? `Only ${names.join(', ')} can confirm a card here, and git names you ${who}. Set git's name to yours, or add it to the confirmers.` : 'Nobody is named as a confirmer in this repo yet, so a confirmation would not count.' };
  const fileNow = path.relative(repo, path.join(repo, bl.where || 'backlog.md'));
  const dirty = !git(repo, 'diff', '--quiet', 'HEAD', '--', fileNow).ok;
  const r = bl.edit(id, 'confirmed', `${who}, ${localDay()}`, { was: had });
  if (!r.ok) return { ok: false, error: String(r.error || 'Not written.').split('\n')[0] };
  if (dirty) return { ok: true, note: 'Confirmed in the backlog, but not committed: the backlog already had changes not yet committed, so it is left for you to commit together.' };
  const c = git(repo, 'commit', '-q', '-m', `backlog: ${id} confirmed (Work view)`, '--', fileNow);
  if (!c.ok) return { ok: true, note: 'Confirmed in the backlog, but git did not commit it yet; it shows as a change to commit.', detail: lastLine(c.out) || 'git refused' };
  return { ok: true, ...(await sendConfirmed(repo)) };
}
// H104 reads the cards where builds start, the remote's base, so a confirmed line counts only once it is there.
// Confirm sends it itself (Kimmo, 2026-12-27: "Confirm sends it itself"), where that is plainly safe: the folder is
// on that base and this commit is the only one the remote lacks. Another branch, other commits not pushed, a base
// that can't be reached or a refused push: nothing is pushed, and the reply says where the card stands.
// → { sent: <base> } or { note } (or {} in a repo with no remote, where builds start from the folder's own branch).
async function sendConfirmed(repo) {
  const remote = remoteOf(repo);
  if (!git(repo, 'remote', 'get-url', remote).ok) return {};
  const bb = await buildBase(repo);
  if (!bb.base) return {};
  const cur = currentBranch(repo);
  if (cur !== bb.base) return { note: `Confirmed here, on ${cur === 'HEAD' ? 'a detached HEAD' : cur}. Builds start from ${bb.base}, so the card is ready once this is on ${bb.base}.` };
  if (!bb.ok) return { note: `Confirmed here, but not sent: ${bb.base} could not be reached on ${remote}. Push it and Build can take it.` };
  if (git(repo, 'rev-parse', 'HEAD~1').stdout !== bb.from) return { note: `Confirmed here, but not sent: ${bb.base} here and on ${remote} differ by more than this one line. Push ${bb.base} and Build can take it.` };
  // The repo's own push checks run, as on any push; a slow one is why this waits so long.
  const p = await sh(bin('git'), ['push', '--quiet', remote, `HEAD:refs/heads/${bb.base}`], { cwd: repo, timeout: 15 * 60000 });
  return p.code === 0 ? { sent: bb.base } : { note: `Confirmed here, but ${bb.base} did not take it: ${refusalOf(p.out, remote)}. Build can take it once this line is on ${bb.base}.` };
}
// Why a push was refused, in plain words (review of #125). git's `! [rejected]` line says who refused:
//   - the base moved (another change landed, even while the push check ran): said so, never as raw git text;
//   - the remote refused: its own reason (a protected branch), or that it gave none;
//   - no such line at all: the push check itself stopped the push, and its last line is the reason.
// A passing check's line is never the reason, and neither is git's closing "failed to push some refs".
export function refusalOf(out, remote = 'the remote') {
  const lines = String(out || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const said = lines.filter((l) => /^remote: \S/.test(l)).map((l) => l.replace(/^remote:\s*/, ''));
  const rejected = lines.filter((l) => /^! \[(remote )?rejected\]/.test(l)).pop() || '';
  const clean = (l) => String(l || '').replace(/^(error|fatal): /, '').replace(/[.\s]+$/, '');
  if (rejected) {
    if (/\((fetch first|non-fast-forward|stale info|failed to update ref)\)\s*$/.test(rejected) || said.some((l) => /cannot lock ref|failed to update ref/.test(l))) return 'it got a newer change meanwhile';
    const why = clean(said.filter((l) => !/hook declined/.test(l)).pop());
    if (why) return why;
    const inLine = (rejected.match(/\(([^)]+)\)\s*$/) || [])[1] || '';
    return inLine && !/hook declined/.test(inLine) ? inLine : `${remote} refused it and gave no reason`;
  }
  return clean(lines.filter((l) => !/^(error: failed to push some refs|To |hint:|Everything up-to-date)/.test(l)).pop()) || 'git refused the push and gave no reason';
}

// ── sorting the Backlog (H34, by epic since H116) ─────────────────────────────────
// A person drags a ticket above or below another in its epic (before / after), or moves it one place with Alt+Up /
// Alt+Down (by: -1 / +1); an epic the same way among the epics. A ticket's move is its block's in the backlog, an
// epic's is its line's under `# Epics`, both through the door, and that file alone is committed on the checked-out
// branch, as an edit is (H66). `rev` is the backlog as the board read it; a move on an older reading is refused.
// → { ok, rev, place } (place: where it went, for the page), or { ok: false, error } and nothing written.
const noMove = (error) => ({ ok: false, error: String(error).split('\n')[0] });
function sortDoor(repo, rev) {
  let bl;
  try { bl = openBacklog(repo); } catch (e) { return noMove(e.message || e); }
  if (!bl.ordered) return noMove(bl.move().error);
  if (rev !== undefined && rev !== bl.rev()) return noMove('The backlog changed since the board was read, so nothing was moved: reload to see it as it is now.');
  return { ok: true, bl };
}
function commitMove(repo, bl, what, place, write) {
  const file = path.relative(repo, path.join(repo, bl.where || 'backlog.md'));
  const dirty = !git(repo, 'diff', '--quiet', 'HEAD', '--', file).ok;
  const r = write();
  if (!r.ok) return noMove(r.error || 'Not moved.');
  const done = { ok: true, rev: bl.rev(), place };
  if (!r.moved) return done;
  if (dirty) return { ...done, note: 'Moved in the backlog, but not committed: the backlog already had changes not yet committed, so it is left for you to commit together.' };
  const c = git(repo, 'commit', '-q', '-m', `backlog: ${what} moved ${place.before ? `above ${place.before}` : `below ${place.after}`} (Work view)`, '--', file);
  return c.ok ? done : { ...done, note: 'Moved in the backlog, but git did not commit it yet; it shows as a change to commit.', detail: lastLine(c.out) || 'git refused' };
}
const epicLabel = (e) => (e.name === e.id || e.id === NO_EPIC ? e.name : `${e.id} ${e.name}`);

export async function moveCard({ path: p, id, before, after, by, rev }) {
  const repo = L.expand(p), no = noMove;
  if (!okId(id)) return no(`There is no card ${String(id || '').slice(0, 40) || '(none named)'} in the backlog.`);
  const d = sortDoor(repo, rev);
  if (!d.ok) return d;
  const { bl } = d, all = bl.list(), to = before ?? after, onEpic = to != null && EPIC_ID.test(to);
  for (const x of [id, ...(onEpic ? [] : [to])]) if (x != null && !all.some((i) => i.id === x)) return no(`There is no card ${String(x).slice(0, 40)} in the backlog.`);
  const b = await board({ path: repo });
  if (!b.ok) return no(b.error);
  const find = (x) => b.columns.backlog.find((c) => c.id === x);
  const inEpic = (x) => b.epics.find((e) => e.cards.includes(x));
  const whyNot = (x) => (/^E-/.test(x) ? `${x} is an error from triage, fixed first: it stays on top` : b.columns.done.some((c) => c.id === x) ? `${x} is done`
    : b.columns.cancelled.some((c) => c.id === x) ? `${x} is cancelled` : find(x) ? `${x} is in the sprint block` : `${x} is not in the Backlog now`);
  const mine = inEpic(id);
  if (!mine) return no(`${whyNot(id)}, so it isn't sorted here.`);
  const home = mine.id === NO_EPIC ? `${id} has no epic, so it moves only among the tickets with no epic` : `${id} belongs to ${epicLabel(mine)} and moves only inside it`;
  const cards = mine.cards.filter((x) => find(x)?.grip);
  if (!cards.includes(id)) return no(`${id} is not written on this branch, so it can't be moved here.`);
  let place;
  if (by != null) {
    const step = Math.sign(Number(by) || 0), n = cards.indexOf(id) + step;
    if (!step) return no(`Say where ${id} goes: one place up or down.`);
    if (n < 0 || n >= cards.length) return no(`${id} is already the ${n < 0 ? 'first' : 'last'} ticket ${mine.id === NO_EPIC ? 'with no epic' : `of ${epicLabel(mine)}`}, so it stays.`);
    place = by < 0 ? { before: cards[n] } : { after: cards[n] };
  } else if (to == null) return no(`Say where ${id} goes: above or below another ticket of its epic.`);
  else if (onEpic) {   // dropped on its own epic's row: the top of that epic
    if (to !== mine.id) return no(`${home}.`);
    place = { before: cards[0] };
  } else if (!inEpic(to)) return no(`${whyNot(to)}, so no ticket goes beside it.`);
  else if (inEpic(to).id !== mine.id) return no(`${home}.`);
  else if (!cards.includes(to)) return no(`${to} is not written on this branch, so nothing can be moved beside it here.`);
  else place = before != null ? { before } : { after };
  return commitMove(repo, bl, id, place, () => bl.move(id, { ...place, rev: rev ?? b.rev }));
}

export async function moveEpic({ path: p, id, before, after, by, rev }) {
  const repo = L.expand(p), no = noMove, to = before ?? after;
  const d = sortDoor(repo, rev);
  if (!d.ok) return d;
  const b = await board({ path: repo });
  if (!b.ok) return no(b.error);
  const shown = b.epics.map((e) => e.id);
  const name = (x) => String(x ?? '').slice(0, 40) || '(none named)';
  if (!shown.includes(id)) return no(`There is no epic ${name(id)} in the Backlog.`);
  if (to == null && by == null) return no(`Say where ${id} goes: above or below another epic.`);
  if (to != null && !shown.includes(to)) return no(EPIC_ID.test(to) ? `There is no epic ${name(to)} in the Backlog.` : `An epic goes only above or below another epic, and ${name(to)} is not one.`);
  let place = before != null ? { before } : { after };
  if (by != null) {
    const step = Math.sign(Number(by) || 0), n = shown.indexOf(id) + step;
    if (!step) return no(`Say where ${id} goes: one place up or down.`);
    if (n < 0 || n >= shown.length) return no(`${epicLabel(b.epics.find((e) => e.id === id))} is already the ${n < 0 ? 'top' : 'last'} epic, so it stays.`);
    place = by < 0 ? { before: shown[n] } : { after: shown[n] };
  }
  return commitMove(repo, d.bl, `epic ${id}`, place, () => d.bl.moveEpic(id, { ...place, rev: rev ?? b.rev, shown }));
}

// ── Refine (H67) ──────────────────────────────────────────────────────────────────
// An incomplete card (a field of the shape empty; see incompleteOf for why a loop reason alone isn't enough)
// gets Refine: the PM fills the blanks in the background from what the repo and the docs say, asks what
// they don't settle as plain choices one at a time, and the person confirms once. Nothing is written before
// Confirm; Confirm writes through the backlog's one door like any edit (H66), refused if a field changed
// underneath. The proposal lives in this process only: Discard, or quitting the app, drops it.
const norm = (s) => String(s ?? '').split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
const FILLABLE = SHAPE.filter((f) => f !== 'title');
// Refine fills only empty fields, so it is offered only where one is empty. A loop reason that names no empty
// field (nice-to-have not confirmed, waits under a section, who is 'a person') is not Refine's to settle: offering
// it there ended in an empty Confirm (review of H67).
export function incompleteOf(card) {
  const has = new Map((card.fields || []).map(([k, v]) => [k, String(v || '').trim()]));
  return FILLABLE.some((f) => !has.get(f));
}
const refines = new Map();   // `${repo}\n${id}` → { status, proposed, asks, was, question, error }
const askView = (a) => a && { field: a.field, question: a.question, options: a.options };
export function refineGet({ path: p, id }) {
  const s = refines.get(k(L.expand(p), id));
  if (!s) return { status: 'none', proposed: null, question: null, left: [], error: '' };
  // left: the empty fields the PM could neither fill from the repo nor ask about; they stay empty, named.
  return { status: s.status, proposed: s.status === 'confirm' ? { ...s.proposed } : null, question: s.status === 'ask' ? askView(s.asks[0]) : null, left: [...(s.left || [])], error: s.error || '' };
}
// The PM's answer for a card: { fill: { field: value }, ask: [{ field, question, choices }] }. Faked by
// BOTRACER_REFINE_FAKE (tests: no model, no network); otherwise the PM playbook in a read-only Claude session.
async function pmFill(repo, it, empty) {
  const fake = process.env.BOTRACER_REFINE_FAKE;
  if (fake) {
    const f = (readJson(fake) || {})[it.id] || {};
    await new Promise((r) => setTimeout(r, Number(f.ms) || 0));
    return { fill: f.fill || {}, ask: f.ask || [] };
  }
  const { query } = await import('@anthropic-ai/claude-agent-sdk');
  const card = [`## ${it.id}. ${it.title}`, ...it.body].join('\n').trim();
  const prompt = `You are the PM of this repo (harness/playbooks/pm.md, if it is there). The backlog card below is incomplete: these fields are empty: ${empty.join(', ')}.
A sprint is only its number (such as 11), never words like "next sprint"; relates to, blocked by and blocks name existing card ids.
Fill each empty field only from what the repo and its docs already say (the backlog, loop/, docs/, the code); invent nothing. A field the repo does not settle but a person can settle with one plain choice goes in "ask" with 2 to 4 short choices. A field you can neither fill nor ask stays out of both.
Answer with one JSON object and nothing else: {"fill": {"<field>": "<value>"}, "ask": [{"field": "<field>", "question": "<one plain question>", "choices": ["<choice>", "<choice>"]}]}

${card}`;
  let text = '';
  const q = query({ prompt, options: { cwd: repo, tools: ['Read', 'Grep', 'Glob'], allowedTools: ['Read', 'Grep', 'Glob'], settingSources: [], maxTurns: 30, maxBudgetUsd: REFINE_BUDGET_USD, env: childEnv(), canUseTool: async (name, input) => (['Read', 'Grep', 'Glob'].includes(name) ? { behavior: 'allow', updatedInput: input } : { behavior: 'deny', message: 'Refine only reads.' }) } });
  for await (const m of q) if (m.type === 'result') { if (m.subtype !== 'success') throw new Error(refineStopMessage(m.subtype)); text = m.result || ''; }
  const j = text.match(/\{[\s\S]*\}/);
  if (!j) throw new Error('The PM gave no proposal.');
  const out = JSON.parse(j[0]);
  return { fill: out.fill || {}, ask: out.ask || [] };
}
function settleAsk(s) {
  if (s.asks.length) return;
  if (Object.keys(s.proposed).length) { s.status = 'confirm'; return; }
  // Nothing to write: no Confirm, the card says which fields stay empty instead.
  s.status = 'failed';
  s.error = `The repo and the docs don't settle ${s.left.join(', ') || 'any empty field'}, so the PM proposes nothing and the card stays as it is.`;
}
export async function refine({ path: p, id }) {
  const repo = L.expand(p);
  if (!okId(id)) return { ok: false, error: `There is no card ${String(id || '').slice(0, 40) || '(none named)'} in the backlog.` };
  let bl;
  try { bl = openBacklog(repo); } catch (e) { return { ok: false, error: String(e.message || e).split('\n')[0] }; }
  if (bl.home !== 'file') return { ok: false, error: 'Cards on GitHub Issues are refined on GitHub for now; Refine works when the backlog lives in the repo.' };
  const it = bl.read(id);
  if (!it) return { ok: false, error: `There is no card ${id} in the backlog.` };
  if (it.done) return { ok: false, error: `${id} is done, so there is nothing to refine.` };
  if (get({ path: repo, id }).status === 'running') return { ok: false, error: `${id} is being built, so it can't be refined until the build ends.` };
  if (refines.get(k(repo, id))?.status === 'working') return { ok: true };
  const was = Object.fromEntries(FILLABLE.map((f) => [f, valueOf(it, f)]));
  const empty = FILLABLE.filter((f) => !norm(was[f]));
  if (!empty.length) return { ok: false, error: `Every field of ${id} is filled, so there is nothing for Refine to fill; what still holds it is for an edit or the PM.` };
  const s = { status: 'working', proposed: {}, asks: [], left: [], was, error: '' };
  refines.set(k(repo, id), s);
  pmFill(repo, it, empty).then(({ fill, ask }) => {
    if (refines.get(k(repo, id)) !== s) return;   // discarded meanwhile
    const open = new Set(empty);
    // A value Confirm would refuse (a sprint that isn't a number, a card id not in the backlog) is not proposed:
    // the field stays empty and is listed as such, so Confirm never shows a proposal it can't write.
    let known = null; try { known = new Set(openBacklog(repo).list().map((i) => i.id)); } catch { /* no id check */ }
    // A sprint is proposed only if it is open (a plan with no retro yet, Kimmo 2026-12-23: "those sprints don't even
    // exist"); a closed or made-up sprint is not offered.
    const sprints = openSprints(repo);
    const writable = (f, v) => !(f === 'sprint' && !sprints.has(Number(v.trim().match(/^\d+/)?.[0] ?? NaN))) && !(known && ID_FIELDS.has(f) && cardIds(v).some((x) => !known.has(x)));
    for (const [f0, v] of Object.entries(fill || {})) { const f = f0.toLowerCase().trim(); if (open.has(f) && String(v ?? '').trim() && writable(f, String(v))) s.proposed[f] = String(v); }
    // The same holds for a question's buttons: a choice Confirm would refuse ("Next sprint" for a sprint) is not
    // offered. A sprint question always ends with Backlog (no sprint), which leaves the field empty; a question
    // left with no real choice is dropped, its field listed as still empty.
    s.asks = (ask || []).map((a) => {
      const field = String(a.field || '').toLowerCase().trim();
      let options = (a.choices || a.options || []).map(String).filter((o) => o.trim() && writable(field, o)).slice(0, 3);
      if (field === 'sprint' && options.length) options = [...options, BACKLOG_CHOICE];
      return { field, question: String(a.question || '').trim(), options };
    }).filter((a) => open.has(a.field) && !(a.field in s.proposed) && a.question && a.options.length >= 2);
    s.left = empty.filter((f) => !(f in s.proposed) && !s.asks.some((a) => a.field === f));
    s.status = 'ask'; settleAsk(s);
  }, (e) => { if (refines.get(k(repo, id)) === s) { s.status = 'failed'; s.error = String(e?.message || e).split('\n')[0]; } });
  return { ok: true };
}
export function refineAnswer({ path: p, id, answer }) {
  const s = refines.get(k(L.expand(p), id));
  if (!s || s.status !== 'ask') return { ok: false, error: `${id} has no open question.` };
  const a = s.asks[0], v = String(answer ?? '').trim();
  if (!a.options.includes(v)) return { ok: false, error: `"${v.slice(0, 40)}" is not one of the choices.` };
  if (a.field === 'sprint' && v === BACKLOG_CHOICE) s.left = [...(s.left || []), 'sprint'];   // stays in the backlog
  else s.proposed[a.field] = v;
  s.asks.shift(); settleAsk(s);
  return { ok: true };
}
const BACKLOG_CHOICE = 'Backlog (no sprint)';
// Open sprints: loop/sprints/NN with a plan and no retro yet.
function openSprints(repo) {
  const dir = path.join(repo, 'loop/sprints');
  // A sprint numbered below the newest closed one is history, not open, even with no retro (sprint 1 here).
  let ds; try { ds = readdirSync(dir).filter((d) => /^\d+$/.test(d) && existsSync(path.join(dir, d, 'plan.md'))); } catch { return new Set(); }
  const closed = ds.filter((d) => existsSync(path.join(dir, d, 'retro.md'))).map(Number);
  const last = closed.length ? Math.max(...closed) : 0;
  return new Set(ds.map(Number).filter((n) => n > last));
}
export function refineDiscard({ path: p, id }) {
  refines.delete(k(L.expand(p), id));
  return { ok: true };
}
export async function refineConfirm({ path: p, id, values }) {
  const repo = L.expand(p);
  const s = refines.get(k(repo, id));
  if (!s || s.status !== 'confirm') return { ok: false, error: `${id} has no proposal to confirm; press Refine first.` };
  const own = Object.fromEntries(Object.entries(values || {}).map(([f, v]) => [String(f).toLowerCase().trim(), String(v ?? '')]).filter(([f]) => f in s.proposed));
  const vals = { ...s.proposed, ...own };
  if (!Object.keys(vals).length) return { ok: false, error: `The PM proposes nothing for ${id}, so there is nothing to confirm.` };
  let bl;
  try { bl = openBacklog(repo); } catch (e) { return { ok: false, error: String(e.message || e).split('\n')[0] }; }
  const it = bl.read(id);
  if (!it) return { ok: false, error: `There is no card ${id} in the backlog.` };
  if (it.done) return { ok: false, error: `${id} is done, so its card is read-only.` };
  if (get({ path: repo, id }).status === 'running') return { ok: false, error: `${id} is being built, so its card is read-only until the build ends.` };
  // Every field is checked before any is written: a proposal made on a stale reading writes nothing.
  for (const f of Object.keys(vals)) if (norm(valueOf(it, f)) !== norm(s.was[f])) return { ok: false, error: `The backlog changed since ${id} was refined (${f} is not what the PM read); nothing was written. Refresh, then Refine again.` };
  const all = bl.list();
  for (const [f, v] of Object.entries(vals)) {
    if (ID_FIELDS.has(f)) { const known = new Set(all.map((i) => i.id)); const missing = [...new Set(cardIds(v).filter((x) => !known.has(x)))]; if (missing.length) return { ok: false, error: `No card ${missing.join(', ')} in the backlog: ${f} names cards by their id.` }; }
    if (f === 'sprint' && v.trim() && !/^\d+\b/.test(v.trim())) return { ok: false, error: 'A sprint is its number, such as 11.' };
  }
  const file = path.relative(repo, path.join(repo, bl.where || 'backlog.md'));
  const dirty = !git(repo, 'diff', '--quiet', 'HEAD', '--', file).ok;
  for (const [f, v] of Object.entries(vals)) {
    const r = bl.edit(id, f, v, { was: s.was[f] });
    if (!r.ok) return { ok: false, error: String(r.error || 'Not written.').split('\n')[0] };
  }
  refines.delete(k(repo, id));
  if (dirty) return { ok: true, note: 'Saved in the backlog, but not committed: the backlog already had changes not yet committed, so it is left for you to commit together.' };
  const c = git(repo, 'commit', '-q', '-m', `backlog: ${id} refined, ${Object.keys(vals).join(', ')} (Work view)`, '--', file);
  return c.ok ? { ok: true } : { ok: true, note: 'Saved in the backlog, but git did not commit it yet; it shows as a change to commit.', detail: lastLine(c.out) || 'git refused' };
}

// ── builds ────────────────────────────────────────────────────────────────────
const view = (r) => r && ({
  id: r.id, title: r.title, repo: r.repo, base: r.base, from: r.from, branch: r.branch, tree: r.tree, status: r.status, state: r.state,
  steps: r.steps, log: r.log.slice(-40), reason: r.reason, gaps: r.gaps, harness: r.harness, pushed: r.pushed, pr: r.pr, prNote: r.prNote,
  review: r.review || null, merge: r.merge || null, hold: !!r.hold,
  spend: r.spend, started: r.started, ended: r.ended, minutes: r.ended ? Math.round((r.ended - r.started) / 6000) / 10 : null,
});

function builds_(repo) {
  const d = workDir(repo);
  if (!existsSync(d)) return [];
  return readdirSync(d).filter((f) => f.endsWith('.json') && okId(f.slice(0, -5))).map((f) => get({ path: repo, id: f.slice(0, -5) })).filter((b) => b.status !== 'gone');
}
export const builds = ({ path: p }) => ({ builds: builds_(L.expand(p)) });

const saved = (repo, id) => readJson(recFile(repo, id));
export function get({ path: p, id }) {
  if (!okId(id)) return { status: 'gone' };
  const repo = L.expand(p);
  const r = live.get(k(repo, id));
  if (r) return view(r);
  const s = saved(repo, id);
  if (!s) return { status: 'gone' };
  const { pgid, copyReady, ...shown } = s;
  // Saved as running but not run by this process: the app quit or the Mac slept mid-run.
  if (s.status === 'running') return { ...shown, status: 'ended', state: 'stopped', reason: 'The app stopped while it was building (quit or sleep). Resume picks it up from the branch.' };
  // Stopped before the loop began (the copy wasn't ready), and the base has commits since: the cause may
  // be fixed, so the card says so instead of showing the old failure as if it still held (2026-12-13).
  if (s.state === 'answer' && !copyReady && s.base && s.started) {
    // from: the remote's tip it was cut from (H104); a record from before that has none and goes by the commit's time.
    const tip = s.from ? tracked(repo, s.base) : '';
    const moved = s.from ? !!tip && tip !== s.from : Number(git(repo, 'log', '-1', '--format=%ct', s.base).stdout.trim()) * 1000 > s.started;
    if (moved) return { ...shown, stale: true, reason: `${s.base} has changed since this stopped, so it may be fixed. Throw away and Build again. (It stopped on: ${s.reason})` };
  }
  return shown;
}

// What is left of a run the app lost: its process group, if it still runs.
function endOrphan(repo, id) {
  const s = saved(repo, id);
  if (s?.pgid && !live.get(k(repo, id)) && alive(s.pgid)) { killGroup(s.pgid, 'SIGKILL'); return true; }
  return false;
}

export async function start({ path: p, id, resume = false }) {
  const repo = L.expand(p);
  if (!okId(id)) return { ok: false, error: 'No such item.' };
  if (live.get(k(repo, id))?.status === 'running') return { ok: true, already: true };
  if ([...live.values()].filter((r) => r.status === 'running').length >= MAX_RUNNING) return { ok: false, error: `${MAX_RUNNING} builds are already running on this Mac. Wait for one to end.` };
  const branch = `work/${id}`; const tree = treeOf(repo, id);
  const had = saved(repo, id);
  let base, from, title = had?.title || '';
  if (resume) {
    if (!had || !existsSync(tree)) return { ok: false, error: 'There is nothing to resume: the copy is gone. Throw it away and build again.' };
    endOrphan(repo, id);
    ({ base, from } = had);
  } else {
    if (had || existsSync(tree)) return { ok: false, error: `${id} already has a build. Resume it, or throw it away first.` };
    // These may be a person's work (a hand run of the loop leaves loop/<id> for a person): never ours to replace.
    for (const b of [branch, `loop/${id}`]) if (hasBranch(repo, b)) return { ok: false, error: `The branch ${b} already exists in this repo. Finish or delete it first; Build won't touch it.` };
    const bb = await buildBase(repo);
    if (!bb.ok) return { ok: false, error: bb.error };
    ({ base, from } = bb);
    const rd = await ready({ path: repo });
    if (!rd.ready) return { ok: false, error: 'Not ready to build.', ready: rd };
    const it = await itemsOn(repo, bb);
    if (!it.ok) return it;
    const item = it.items.find((i) => i.id === id);
    if (!item) return { ok: false, error: `${id} is not open in ${githubHome(repo) ? 'GitHub Issues' : backlogAt(repo, from).backlog} on ${base}, where the build starts. Commit and push it there first.` };
    if (!item.pick) return { ok: false, error: `The loop won't take ${id}: ${item.reasons.join('; ')}` };
    title = item.title;
    const remote = await sh(bin('git'), ['ls-remote', '--heads', remoteOf(repo), branch], { cwd: repo, timeout: 60000 });
    // Only a ref line counts: sh() mixes in stderr, and a tool's warning there is not a branch.
    if (remote.code === 0 && /\trefs\/heads\//.test(remote.out)) {
      // A branch the loop left parked is a normal retry, not someone else's work (Kimmo, 2026-12-13): its
      // pull request is closed with a note and the branch removed, then the build starts fresh from the base.
      const again = await retryParked(repo, branch, id, from);
      if (!again.ok) return again;
    }
    if (live.get(k(repo, id))?.status === 'running') return { ok: true, already: true };   // a second press while this one awaited
  }
  const r = {
    id, repo, title, base, from, branch, tree,
    status: 'running', state: null, steps: [], log: [], reason: '', gaps: [], pushed: !!had?.pushed, pr: had?.pr || null, prNote: '',
    review: null, merge: null, hold: !!had?.hold,
    spend: null, started: Date.now(), ended: null, child: null, pgid: null, stopped: false, copyReady: !!had?.copyReady,
  };
  live.set(k(repo, id), r); save(r);
  run(r, resume).catch((e) => { r.state = r.stopped ? 'stopped' : 'answer'; r.reason = r.reason || e.message; })
    .finally(() => {
      if (r.stopped) { r.state = 'stopped'; r.reason = r.reason || 'Stopped. The branch and the copy are kept: Resume, or Throw away.'; }
      for (const s of r.steps) if (s.state === 'now') s.state = r.stopped ? 'stopped' : 'failed';
      r.status = 'ended'; r.ended = Date.now(); r.child = null; r.pgid = null; save(r);
    });
  return { ok: true };
}

export function stop({ path: p, id }) {
  if (!okId(id)) return { ok: false, error: 'No such item.' };
  const r = live.get(k(L.expand(p), id));
  if (!r || r.status !== 'running') return { ok: false, error: 'Nothing is running.' };
  r.stopped = true;
  const pg = r.pgid;
  if (pg) { killGroup(pg, 'SIGTERM'); setTimeout(() => { if (alive(pg)) killGroup(pg, 'SIGKILL'); }, 5000); }
  return { ok: true };
}

// Throw away: the copy and the local branches of a build the app has a record of. A branch already
// pushed stays on the remote (the app deletes nothing others can see); the answer says so.
// H41: chat.mjs tells Throw away whether a turn is working in the card's chat (set here so work.mjs needn't import chat.mjs).
let cardBusy = () => false;
export const onCardBusy = (f) => { cardBusy = f; };
export function discard({ path: p, id }) {
  const repo = L.expand(p);
  if (!okId(id)) return { ok: false, error: 'No such item.' };
  if (live.get(k(repo, id))?.status === 'running') return { ok: false, error: 'Stop it first.' };
  if (cardBusy(repo, id)) return { ok: false, error: `Claude is working in ${id}'s chat. Stop it first.` };
  const was = get({ path: repo, id });
  if (was.status === 'gone') return { ok: false, error: `There is no build of ${id} to throw away.` };
  endOrphan(repo, id);
  const tree = treeOf(repo, id);
  if (existsSync(tree)) { const w = git(repo, 'worktree', 'remove', '--force', tree); if (!w.ok) rmSync(tree, { recursive: true, force: true }); }
  git(repo, 'worktree', 'prune');
  for (const b of [`work/${id}`, `loop/${id}`]) if (hasBranch(repo, b)) git(repo, 'branch', '-D', b);
  rmSync(recFile(repo, id), { force: true });
  live.delete(k(repo, id));
  try { CH.archiveCard(repo, id); } catch { /* the chat file is a convenience */ }   // H41: the card's chat becomes read-only history
  return { ok: true, note: was.pushed ? `work/${id} is still on the remote${was.pr ? ` with its pull request (${was.pr})` : ''}; close or delete it there if you don't want it.` : '' };
}

// ── one run ───────────────────────────────────────────────────────────────────
const step = (r, text) => { for (const s of r.steps) if (s.state === 'now') s.state = 'done'; r.steps.push({ text, state: 'now', at: Date.now() - r.started }); save(r); };
const endStep = (r, state) => { const s = r.steps[r.steps.length - 1]; if (s && s.state === 'now') s.state = state; };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The loop's own commits on work/<id>, newest first: `loop: <id>: …` (the change), `done`, `parked`.
function loopCommits(r) {
  const out = git(r.tree, 'log', `${r.from || r.base}..${r.branch}`, '--format=%H%x00%s').stdout.split('\n').filter(Boolean).map((l) => { const [sha, subject] = l.split('\0'); return { sha, subject }; });
  const mine = new RegExp(`^loop: ${esc(r.id)}(: | done$| parked$)`);
  return { all: out, loop: out.filter((c) => mine.test(c.subject)) };
}
const bodyOf = (tree, sha) => git(tree, 'log', '-1', '--format=%B', sha).stdout;
const spendOf = (b) => { const m = b.match(/^spend: \$([\d.]+)/m); return m ? Number(m[1]) : null; };

async function getCopyReady(r) {
  step(r, 'getting the copy ready');
  const c = await sh(bin('node'), ['harness/bin/ready.mjs', '--copy', r.tree, '--json'], { cwd: r.repo, r, timeout: 30 * 60000 });
  if (r.stopped) return false;
  let rd = null; try { rd = JSON.parse(c.out.trim().split('\n').filter((l) => l.startsWith('{')).pop()); } catch { /* below */ }
  const red = (rd?.checks || []).filter((x) => x.level === 'red');
  if (!rd || red.length) { r.state = 'answer'; r.reason = rd ? red.map((x) => x.text).join(' ') : `The copy's ready check did not answer: ${lastLine(c.out)}`; return false; }
  // The loop starts only in a clean tree: anything carried must be git-ignored.
  const dirty = git(r.tree, 'status', '--porcelain').stdout;
  if (dirty) { r.state = 'answer'; r.reason = `The copy isn't clean after getting it ready, so the loop can't start: ${dirty.split('\n').map((l) => l.slice(3)).join(', ')}. Git-ignore these files.`; return false; }
  r.copyReady = true; save(r);
  return true;
}

async function run(r, resume) {
  const { repo, tree, branch, id } = r;
  if (!resume) {
    step(r, 'making a separate copy');
    mkdirSync(path.dirname(tree), { recursive: true });
    const w = git(repo, 'worktree', 'add', '-q', '-b', branch, tree, r.from);
    if (!w.ok) { r.state = 'answer'; r.reason = `Could not make the copy: ${lastLine(w.out)}`; return; }
    if (!(await getCopyReady(r))) return;
  } else {
    // Back to the branch as last committed: a stopped run leaves loop/<id>, half-written files, maybe a lock.
    step(r, 'resuming from the branch');
    const gd = git(tree, 'rev-parse', '--absolute-git-dir').stdout;
    if (gd) rmSync(path.join(gd, 'index.lock'), { force: true });
    const steps = [['reset', '-q', '--hard'], ['clean', '-qfd'], ['checkout', '-q', '-f', branch]];
    for (const a of steps) { const g = git(tree, ...a); if (!g.ok) { r.state = 'answer'; r.reason = `Could not put the copy back to ${branch} (git ${a[0]}): ${lastLine(g.out)}`; return; } }
    if (hasBranch(repo, `loop/${id}`)) git(tree, 'branch', '-D', `loop/${id}`);
    if (!r.copyReady && !(await getCopyReady(r))) return;
    // Stopped between landing the change and the loop's `done` commit: the work is on the branch but
    // not marked. Running the loop again would see its test pass first and park it; say so instead.
    const newest = loopCommits(r).loop[0];
    if (newest && !/ (done|parked)$/.test(newest.subject)) {
      endStep(r, 'done');
      r.state = 'answer';
      r.reason = `It was stopped after the change landed on ${branch} (${newest.sha.slice(0, 7)}) but before the loop marked ${id} done. Look at the change and mark it done by hand, or throw it away.`;
      return;
    }
  }

  // The loop, for this one item, landing on work/<id>.
  const lp = await sh(bin('node'), ['harness/bin/loop.mjs', '--once'], {
    cwd: tree, r, env: childEnv({ LOOP_BASE: branch, LOOP_ONLY: id }),
    onLine: (l) => {
      const m = l.match(/^progress ([\w-]+): (.*)$/);
      if (m) {
        // A failed try marks the step it ended, with why, instead of a green done (Kimmo, 2026-12-14).
        const f = m[2].match(/^failed: (.*)$/);
        if (f) { const st = r.steps[r.steps.length - 1]; if (st && st.state === 'now') { st.state = 'failed'; st.why = f[1]; save(r); } return; }
        if (!/^(done|parked)/.test(m[2])) step(r, m[2]); return;
      }
      if (l.trim()) { r.log.push(l); if (r.log.length > 200) r.log.shift(); }
    },
  });
  if (r.stopped) return;

  // The end state, from git: the newest of the loop's own done/parked commits, never its words.
  const { all, loop } = loopCommits(r);
  const verdict = loop.find((c) => / (done|parked)$/.test(c.subject));
  if (verdict?.subject.endsWith(' done')) {
    endStep(r, 'done');
    const b = bodyOf(tree, verdict.sha); r.spend = spendOf(b);
    // fullChecks: "develop" (autonomy.json; Kimmo, 2026-12-14: "cut cut cut"): the full check runs on the way into
    // develop (pre-push there, CI on its PRs), not again here; it was up to 7 minutes of each Build.
    const fullHere = (readJson(path.join(tree, 'harness/autonomy.json')) || {}).fullChecks !== 'develop';
    if (fullHere) step(r, 'checking the result');
    const chk = fullHere && existsSync(path.join(tree, 'harness/bin/check.mjs')) ? await sh(bin('node'), ['harness/bin/check.mjs'], { cwd: tree, r, timeout: 30 * 60000 }) : { code: 0, out: '' };
    if (r.stopped) return;
    if (chk.code === 0) { r.state = 'green'; endStep(r, 'done'); } else {
      r.state = 'gaps'; endStep(r, 'failed');
      r.gaps = chk.out.split('\n').filter((l) => /^RED/.test(l)).slice(0, 8); if (!r.gaps.length) r.gaps = [lastLine(chk.out)];
    }
    r.reason = b.split('\n').filter((l) => /^((attempts|minutes|spend|review):|building was cut off)/.test(l)).join(' · ');
    r.harness = (b.match(/^harness: (.*)$/m) || [])[1] || '';
  } else if (verdict) {
    endStep(r, 'failed');
    const b = bodyOf(tree, verdict.sha); r.spend = spendOf(b);
    r.state = 'answer';
    r.reason = [(b.match(/^reason: (.*)$/m) || [])[1] || b.split('\n').slice(2).join(' ').trim(), (b.match(/^kept: (.*)$/m) || [])[1] ? `Partial work kept on ${(b.match(/^kept: (.*)$/m))[1]}.` : ''].filter(Boolean).join(' ');
  } else {
    endStep(r, 'failed');
    r.state = 'answer';
    r.reason = r.log.filter((l) => /^loop:/.test(l)).pop() || `The loop ended (exit ${lp.code}) without a done or parked commit.`;
  }
  save(r);

  // Push and hand over. Nothing to share if the branch has no commit of its own.
  if (!all.length) return;
  // H32: parked with nothing built (the branch holds only the loop's own `parked` commits). GitHub would refuse
  // the pull request ("No commits between …"), and pushing would only leave a work/<id> on the remote for the
  // next try to clear. Say why on the card instead.
  const parkedOnly = new RegExp(`^loop: ${esc(id)} parked$`);
  if (all.every((c) => parkedOnly.test(c.subject))) {
    r.prNote = `No pull request: ${id} was parked with nothing built, so there is no work to review. The reason is above.`;
    save(r); return;
  }
  const remote = remoteOf(repo);
  step(r, `pushing ${branch}`);
  const ps = await sh(bin('git'), ['push', '-q', '-u', remote, branch], { cwd: tree, r, timeout: 10 * 60000 });
  if (r.stopped) return;
  if (ps.code !== 0) { endStep(r, 'failed'); r.prNote = `Not pushed: ${lastLine(ps.out)}`; return; }
  r.pushed = true; endStep(r, 'done'); save(r);
  const url = git(tree, 'remote', 'get-url', remote).stdout;
  const gh = url.match(/github\.com[:/]([^/]+)\/(.+?)(\.git)?\/?$/);
  if (!gh) { r.prNote = 'No pull request: the remote is not on GitHub.'; return; }
  if (!lookTools().gh) { r.prNote = 'No pull request: the GitHub CLI (gh) was not found.'; return; }
  if (!r.pr) {   // else opened by an earlier run of this build
  step(r, 'opening the pull request');
  const title = `${r.state === 'green' ? '' : r.state === 'gaps' ? '[gaps] ' : '[needs an answer] '}${id} ${r.title}`.trim();
  const text = [
    { green: 'The loop built it and the checks are green in the copy.', gaps: 'The loop built it, but the checks are red in the copy:', answer: 'The loop could not finish it:' }[r.state],
    ...(r.state === 'gaps' ? r.gaps.map((g) => `- ${g}`) : r.state === 'answer' ? [`> ${r.reason}`] : []),
    '', r.state !== 'answer' && r.reason ? r.reason : '', '',
    ...(r.harness ? ['**This changes the checks or the harness.** Look at these before merging: the loop may change them, and its own checks ran with them:', ...r.harness.split(', ').map((f) => `- \`${f}\``), ''] : []),
    'Built by Botracer from the app (Work, technical MVP). Judged from git and the checks, not from the agent\'s report. The Reviewer agent\'s report is the comment below; a green one merges on its own only when it found nothing and nobody holds it.',
  ].join('\n');
  const pr = await sh(bin('gh'), ['pr', 'create', '--repo', `${gh[1]}/${gh[2]}`, '--base', r.base, '--head', branch, '--title', title, '--body', text, ...(r.state === 'green' ? [] : ['--draft'])], { cwd: tree, r, timeout: 2 * 60000 });
  if (r.stopped) return;
  const link = pr.out.match(/https:\/\/\S+\/pull\/\d+/);   // also printed when one is already open
  if (link) { r.pr = link[0]; endStep(r, 'done'); } else { endStep(r, 'failed'); r.prNote = `No pull request: ${lastLine(pr.out)}`; return; }
  }
  save(r);
  await reviewAndMerge(r, `${gh[1]}/${gh[2]}`, verdict?.subject.endsWith(' done') ? bodyOf(tree, verdict.sha) : '');
}

// ── the review on the pull request, then the merge (H65, H43; Kimmo, 2026-12-15) ──────────────────
const ghRun = (cwd, r) => async (a) => sh(bin('gh'), a, { cwd, env: toolEnv(), timeout: 2 * 60000, ...(r ? { r } : {}) });
// The review the loop wrote into its `done` commit (Review: … up to the attempts line).
export const reviewOf = (body) => (String(body || '').match(/^Review:\n([\s\S]*?)\n+attempts:/m) || [])[1]?.trim() || '';
// Kimmo, 2026-12-26: "Have the app's Merge use the same script". A repo that ships harness/bin/merge.mjs (the one
// way an agent merges: green, no hold, the Reviewer passed the head commit, that exact commit merged) is merged
// through it, so the app and every agent pass the same gate. A repo without it is merged as before.
// bin('node'), not process.execPath: in the Mac window that is Electron, which would open another app (review of #107).
// A person's press is not an agent's merge: the app has already judged it (mergeCall byPerson: their acceptance outranks
// the findings, a hold and merge: "person"), so it goes to gh, pinned to the head commit it judged. The script has no
// flag to skip its gate, so no agent can type one (review of #107).
export function mergeCommand(repo, number, slug, { byPerson = false, head = '' } = {}) {
  return !byPerson && existsSync(path.join(repo, 'harness', 'bin', 'merge.mjs'))
    ? { cmd: bin('node'), args: [path.join('harness', 'bin', 'merge.mjs'), String(number)], script: true }
    : { cmd: bin('gh'), args: ['pr', 'merge', String(number), '--repo', slug, '--merge', ...(head ? ['--match-head-commit', head] : [])], script: false };
}
async function doMerge(r, slug, info, { byPerson = false } = {}) {
  const c = mergeCommand(r.repo, info.number, slug, { byPerson, head: byPerson ? info.headRefOid : '' });
  const m = await sh(c.cmd, c.args, { cwd: r.repo, env: toolEnv(), timeout: 5 * 60000 });
  if (m.code !== 0) return { state: 'waits', why: c.script ? lastLine(m.out) : `GitHub did not merge it: ${lastLine(m.out)}`, pending: c.script && /^Refused: #\d+ not merged \(pending\)/.test(lastLine(m.out)) };
  // The branch is done with: removed from the remote, as a merged pull request's branch is.
  await sh(bin('git'), ['push', '-q', remoteOf(r.repo), '--delete', r.branch], { cwd: r.repo, timeout: 2 * 60000 });
  // H14: on GitHub Issues the card closes now that its work is merged, not when the loop landed it in the copy.
  if (githubHome(r.repo) && /^GH-\d+$/.test(r.id || '')) { try { openBacklog(r.repo).close(r.id); } catch { /* the board still shows it done from the base's done commit */ } }
  return { state: 'merged', at: Date.now() };
}
// ── bringing the base in (Kimmo, 2026-12-15: "PR29/H50 has conflicts tho") ──────────────────────────
// Every Build writes its bookkeeping to the same places (a STATUS.md row at the end, an R card in backlog.md),
// so once one merges the next conflicts there. Those two files are settled by keeping both sides (git's union
// merge) and renumbering an R card whose number the base already took. A conflict in any other file goes to the
// agent named in harness/autonomy.json (H92, Kimmo, 2026-12-21: "why couldn't the session resolve the collision?"):
// it keeps both sides, and its result is checked (no conflict marker left, no other file touched, a script or JSON
// file still parses) before it is committed. CI and the merge rules gate it after, as any push. Only what the agent
// can't settle undoes the merge, and the card says which files and why.
export const BOOKKEEPING = ['STATUS.md', 'backlog.md'];
// The base's cards keep their numbers (they are merged); this branch's card that took a taken number moves on.
export function renumberReviews(text, baseText = '') {
  const RX = /^## \[[ x]\] R(\d+)\..*$/gm;
  const onBase = new Set([...baseText.matchAll(RX)].map((m) => m[0]));
  const taken = new Set([...baseText.matchAll(RX)].map((m) => m[1]));
  let next = Math.max(0, ...[...text.matchAll(RX)].map((m) => Number(m[1]))) + 1;
  const out = text.replace(RX, (line, n) => (onBase.has(line) || !taken.has(n) ? line : line.replace(`R${n}.`, `R${next++}.`)));
  return out.replace(/([^\n])\n(## \[)/g, '$1\n\n$2');   // union glues two cards together
}
const MARKER = /^(<<<<<<< |=======$|>>>>>>> )/m;
const parses = (tree, f) => {
  const p = path.join(tree, f);
  if (!existsSync(p)) return true;
  if (/\.json$/.test(f)) { try { JSON.parse(readFileSync(p, 'utf8')); return true; } catch { return false; } }
  if (/\.(mjs|cjs|js)$/.test(f)) return spawnSync(L.nodeCmd(), ['--check', p], { encoding: 'utf8', env: L.nodeEnv() }).status === 0;
  return true;
};
// Every path changed, staged or new: an agent that `git add`s a file outside the conflict is caught too (review of #69).
const changed = (tree) => [...new Set([['diff', '--name-only'], ['diff', '--cached', '--name-only'], ['ls-files', '--others', '--exclude-standard']]
  .flatMap((a) => git(tree, ...a).stdout.split('\n').filter(Boolean)))];
// What each path holds now: a file the base brought in cleanly is already staged before the agent runs, so names
// alone can't tell an edit to it apart (second review of #69); contents can.
const snap = (tree, paths) => new Map(paths.map((x) => [x, existsSync(path.join(tree, x)) ? git(tree, 'hash-object', '--', x).stdout.trim() : '-']));
export async function resolveByAgent(r, files, auto) {
  const head = `It conflicts with ${r.base} in ${files.join(', ')}`;
  const [cmd, ...a] = Array.isArray(auto?.agent) ? auto.agent : [];
  if (!cmd) return { ok: false, why: `${head}, and harness/autonomy.json names no agent to resolve it: that needs a person.` };
  const before = snap(r.tree, changed(r.tree).filter((x) => !files.includes(x)));
  const prompt = `Step: resolve. Bringing ${r.base} into ${r.branch} left git conflicts in: ${files.join(', ')}. Resolve each file so the changes of both sides are kept; they usually add different things in the same place. Where they truly contradict, keep ${r.base}'s and say so in one line. Edit only these files, remove every conflict marker, and keep each file valid. Do not run git commit, git merge, git checkout or git reset.`;
  // The limit per agent step, never the whole ticket's (H117); an autonomy.json with only the old minutesPerItem means it per step.
  const per = auto?.caps?.minutesPerStep;
  const mins = Number(per && typeof per === 'object' ? per.resolve ?? per.default : auto?.caps?.minutesPerItem) || 30;
  const res = await sh(cmd, [...a, prompt], { cwd: r.tree, env: childEnv({ LOOP_STEP: 'resolve', LOOP_ITEM: r.id || '' }), timeout: mins * 60000 });
  if (git(r.tree, 'rev-parse', '-q', '--verify', 'MERGE_HEAD').ok === false) return { ok: false, why: `${head}; the agent ended the merge itself instead of resolving it: that needs a person.` };
  const left = files.filter((x) => existsSync(path.join(r.tree, x)) && MARKER.test(readFileSync(path.join(r.tree, x), 'utf8')));
  if (left.length) return { ok: false, why: `${head}; the agent tried to resolve it${res.code ? ' but stopped' : ''} and left a conflict marker in ${left.join(', ')}: that needs a person.` };
  const broken = files.filter((x) => !parses(r.tree, x));
  if (broken.length) return { ok: false, why: `${head}; after the agent resolved it ${broken.join(', ')} no longer parses: that needs a person.` };
  const now = [...new Set([...changed(r.tree), ...before.keys()])].filter((x) => !files.includes(x));
  const after = snap(r.tree, now);
  const extra = now.filter((x) => after.get(x) !== before.get(x));
  if (extra.length) return { ok: false, why: `${head}; the agent also changed ${extra.join(', ')}, which wasn't in conflict: that needs a person.` };
  for (const x of files) git(r.tree, 'add', '--', x);
  return { ok: true };
}
export async function updateFromBase(r) {
  const remote = remoteOf(r.repo);
  const f = await sh(bin('git'), ['fetch', '-q', remote, `refs/heads/${r.base}:refs/remotes/${remote}/${r.base}`], { cwd: r.repo, timeout: 2 * 60000 });
  if (f.code !== 0) return { ok: false, why: `${r.base} could not be fetched: ${lastLine(f.out)}` };
  if (!existsSync(r.tree)) return { ok: false, why: 'The copy is gone, so the base could not be brought in here.' };
  if (git(r.tree, 'merge-base', '--is-ancestor', `${remote}/${r.base}`, 'HEAD').ok) return { ok: true, already: true };
  const auto = readJson(path.join(r.tree, 'harness/autonomy.json')) || {};   // read before the merge: the agent's own argv
  let resolved = [];
  const start = git(r.tree, 'rev-parse', 'HEAD').stdout.trim();
  // Back to where it began: abort a merge still open, then reset, so a merge the agent committed itself is gone too.
  const undo = () => { git(r.tree, 'merge', '--abort'); if (start) git(r.tree, 'reset', '-q', '--hard', start); };
  const m = git(r.tree, 'merge', '--no-edit', '-q', `${remote}/${r.base}`);
  if (!m.ok) {
    const bad = git(r.tree, 'diff', '--name-only', '--diff-filter=U').stdout.split('\n').filter(Boolean);
    const real = bad.filter((x) => !BOOKKEEPING.includes(x));
    if (!bad.length) { git(r.tree, 'merge', '--abort'); return { ok: false, why: `git could not bring ${r.base} in: ${lastLine(m.out)}` }; }
    for (const x of bad.filter((y) => BOOKKEEPING.includes(y))) {
      const stage = (n) => spawnSync(bin('git'), ['show', `:${n}:${x}`], { cwd: r.tree, encoding: 'utf8', env: toolEnv() }).stdout || '';
      const dir = mkdtempSync(path.join(tmpdir(), 'union-'));
      const [o, b, t] = ['ours', 'base', 'theirs'].map((n, i) => { const p = path.join(dir, n); writeFileSync(p, stage([2, 1, 3][i])); return p; });
      spawnSync(bin('git'), ['merge-file', '--union', o, b, t], { cwd: r.tree, env: toolEnv() });
      let out = readFileSync(o, 'utf8');
      if (x === 'backlog.md') {
        out = renumberReviews(out, stage(3));
        // Both sides changed one card (a tick here, a reworded title there): keeping both would write it twice.
        const ids = parseBacklog(out).items.map((i) => i.id); const twice = [...new Set(ids.filter((v, i) => ids.indexOf(v) !== i))];
        if (twice.length) { rmSync(dir, { recursive: true, force: true }); git(r.tree, 'merge', '--abort'); return { ok: false, why: `It conflicts with ${r.base} on card ${twice.join(', ')} in backlog.md: both changed it, so a person picks.` }; }
      }
      writeFileSync(path.join(r.tree, x), out); rmSync(dir, { recursive: true, force: true });
      git(r.tree, 'add', x);
    }
    if (real.length) {
      const a = await resolveByAgent(r, real, auto);
      if (!a.ok) { undo(); return { ok: false, why: a.why }; }
      resolved = real;
    }
    const c = git(r.tree, 'commit', '--no-edit', '-q');
    if (!c.ok) { git(r.tree, 'merge', '--abort'); return { ok: false, why: `The merge of ${r.base} could not be committed: ${lastLine(c.out)}` }; }
  }
  const p = await sh(bin('git'), ['push', '-q', remote, `HEAD:refs/heads/${r.branch}`], { cwd: r.tree, timeout: 10 * 60000 });
  if (p.code !== 0) return { ok: false, why: `${r.base} was brought in, but the push was refused: ${lastLine(p.out)}` };
  return { ok: true, resolved, conflicted: !m.ok };
}
const prPollMs = (ms = 10000) => Number(process.env.BOTRACER_PR_POLL_MS) || ms;   // a test sets it short
async function settle(run, slug, r, info) {   // after a push GitHub needs a moment to say whether it merges
  for (let t = 0; t < 10; t++) { await new Promise((res) => setTimeout(res, t ? 3000 : 1000)); info = await PR.prInfo(run, ['--repo', slug], r.pr) || info; if (info.mergeable !== 'UNKNOWN') break; }
  return info;
}
// The merge script's own reason stands when it refuses; the plan's reason only when it merged (H98: a refusal read
// "merged on its own" because the plan's line was written over the script's).
export const mergeOutcome = (call, done) => ({ ...done, why: done.state === 'merged' ? call.why : (done.why || call.why) });
// The Reviewer agent on the pull request's new head (harness/bin/pr-review.mjs runs the agent in the copy, which is at
// that head after updateFromBase pushed it), then the findings line its comment gives for that exact commit.
export async function reReview(r, slug) {
  step(r, 'the Reviewer reads the conflict fix');
  const script = path.join(r.tree, 'harness', 'bin', 'pr-review.mjs');
  if (!existsSync(script)) { endStep(r, 'waits'); return { findings: null, state: 'none', why: 'A conflict with the base was fixed in the merge, and this repo has no review script to read the fix: press Merge once you have looked.' }; }
  // GitHub lists a pushed commit a moment late; reviewed before then, the old head reads "already reviewed" (review of #113).
  const run = ghRun(r.repo, r);
  const head = git(r.tree, 'rev-parse', 'HEAD').stdout.trim();
  let info = await PR.prInfo(run, ['--repo', slug], r.pr);
  for (let t = 0; info?.headRefOid !== head && t < 12 && !r.stopped; t++) { await new Promise((res) => setTimeout(res, prPollMs())); info = await PR.prInfo(run, ['--repo', slug], r.pr) || info; }
  if (info?.headRefOid !== head) { endStep(r, 'waits'); return { findings: null, state: 'failed', why: `GitHub did not show the conflict fix ${head.slice(0, 7)} on the pull request, so the Reviewer could not read it: press Merge once you have looked.` }; }
  const out = await sh(bin('node'), [script, String(r.pr)], { cwd: r.tree, env: toolEnv(), timeout: 30 * 60000, r });
  const old = await PR.oldComment(run, info);
  const ok = old && PR.reviewedSha(old.body) === head;
  const findings = ok ? PR.findingsOf(old.body) || null : null;
  endStep(r, ok ? 'done' : 'failed');
  return ok ? { findings, state: 'updated' } : { findings: null, state: 'failed', why: `The Reviewer could not review the conflict fix: ${lastLine(out.out) || 'no comment on the new commit'}.` };
}
async function reviewAndMerge(r, slug, body) {
  const run = ghRun(r.repo, r);
  const auto = readJson(path.join(r.tree, 'harness/autonomy.json')) || {};
  let info = await PR.prInfo(run, ['--repo', slug], r.pr);
  if (r.stopped) return;
  // A report cut short (an older loop kept 2000 characters) has no findings line: the loop's own count stands in.
  const counted = (String(body || '').match(/^review: findings (none|\d+)/m) || [])[1];
  const raw = reviewOf(body);
  const report = raw && !PR.findingsOf(raw) && counted ? `${raw}\n\n(The report was cut short; the loop counted these.)\nfindings: ${counted}` : raw;
  if (report && info) {
    step(r, 'putting the review on the pull request');
    const u = await PR.upsert(run, ['--repo', slug], info, { report, pats: PR.namePatterns(r.repo) });
    if (r.stopped) return;
    r.review = { findings: u.findings || null, state: u.state };
    endStep(r, u.state === 'failed' ? 'failed' : 'done');
    if (u.state === 'failed') r.steps[r.steps.length - 1].why = u.why;
    save(r);
  } else r.review = { findings: PR.findingsOf(report) || null, state: report ? 'failed' : 'none' };
  if (r.state !== 'green') return;
  step(r, 'merging');
  const mode = ['person', 'all'].includes(auto.merge) ? auto.merge : 'auto';   // 'all': develop too (Botracer's own, 2026-12-16)
  let findings = r.review.findings;
  // A benchmark card (H75: kind benchmark) is built again and again and never merged: it always waits.
  const card = existsSync(path.join(r.tree, backlogPath(r.repo))) ? parseBacklog(readFileSync(path.join(r.tree, backlogPath(r.repo)), 'utf8')).items.find((i) => i.id === r.id) : null;
  if (/^benchmark\b/i.test(String(card?.fields?.kind || ''))) {
    r.merge = { state: 'held', why: 'A benchmark card: its pull request is thrown away after each run, never merged.' };
    r.steps[r.steps.length - 1].text = 'not merged yet'; r.steps[r.steps.length - 1].why = r.merge.why; endStep(r, 'waits'); save(r); return;
  }
  // An empty list of checks reads green, but where the repo's workflows run on this pull request it only means GitHub has
  // not listed them yet (review of H43): that is a wait too. A repo or base without CI merges as before.
  const ciRuns = () => {
    const d = git(r.tree, '-c', 'core.quotepath=off', 'diff', '--name-only', `${remoteOf(r.repo)}/${r.base}...HEAD`);
    return expectsChecks(existsSync(r.tree) ? r.tree : r.repo, r.base, d.ok ? d.stdout.split('\n').filter(Boolean) : null);
  };
  const judge = () => {
    const c = PR.mergeCall({ info, findings, green: true, mode, hold: r.hold });
    return c.call === 'merge' && !(info.statusCheckRollup || []).length && ciRuns() ? { call: 'pending', unlisted: true, why: 'Waiting for GitHub to list the checks on the pull request.' } : c;
  };
  let call = judge();
  // The base is brought in before every merge, not only when GitHub already says "conflicts" (Kimmo, 2026-12-25:
  // a batch stopped on PRs 89 and 91): a sibling card that merged while this one's checks ran, or GitHub still
  // working out "mergeable", left the merge to fail and the card to wait. updateFromBase does nothing when the
  // branch already has the base; when it brings something in, the checks run again and are waited for again.
  // GitHub lists a new pull request's checks a moment late and an empty list reads green, so the merge script can be
  // the first to see them running and refuse (H117, #134). That refusal is a wait, not an end: the checks are waited
  // for like any others, a Hold or a red one still stops it, and the merge is asked for again.
  for (let asked = 1; ; asked++) {
    for (let round = 0; !r.stopped; round++) {
      if (['conflict', 'merge'].includes(call.call) && existsSync(r.tree)) {
        const u = await updateFromBase(r);
        if (!u.ok) { call = { call: 'wait', why: u.why }; break; }
        if (u.already) { if (call.call === 'conflict') call = { call: 'wait', why: call.why }; break; }
        // A conflict fixed inside the merge commit is a change nobody reviewed, so the merge script rightly refuses the
        // old review (H98, Kimmo, 2026-12-26: "why this loop stopped before merging when all is green and approved?").
        // The Reviewer agent reviews the new head; its findings line is the one the merge then goes by.
        if (u.conflicted) { const rr = await reReview(r, slug); findings = rr.findings; r.review = { ...r.review, findings, state: rr.state }; if (rr.why) { call = { call: 'wait', why: rr.why }; break; } }
        if (round >= 2) { call = { call: 'wait', why: `${r.base} kept moving while the checks ran: brought in ${round + 1} times, then left for a press of Merge.` }; break; }
        // The push starts new checks, but GitHub takes a while to list them, and an empty list reads green (review of
        // #92): where the pull request had checks or CI runs on it, wait until they are listed for the new head.
        const hadChecks = (info?.statusCheckRollup || []).length > 0 || ciRuns();
        const head = git(r.tree, 'rev-parse', 'HEAD').stdout.trim();
        info = await settle(run, slug, r, info);
        const listed = (i) => !hadChecks || (i?.headRefOid === head && (i.statusCheckRollup || []).length > 0);
        for (let t = 0; !listed(info) && t < 12 && !r.stopped; t++) { await new Promise((res) => setTimeout(res, prPollMs())); info = await PR.prInfo(run, ['--repo', slug], r.pr) || info; }
        call = listed(info) ? judge()
          : { call: 'wait', why: `${r.base} was brought in, but no check started on the new commit: press Merge once they are green.` };
      }
      for (let t = 0; call.call === 'pending' && t < 30 && !r.stopped; t++) {   // CI on the pull request: up to 10 minutes
        await new Promise((res) => setTimeout(res, prPollMs(20000)));
        info = await PR.prInfo(run, ['--repo', slug], r.pr);
        call = judge();
        if (call.unlisted && t >= 11) call = { call: 'wait', why: `CI runs on pull requests into ${r.base}, but GitHub listed no check on this one: press Merge once they are green.` };   // about 4 minutes
      }
      if (!['conflict', 'merge'].includes(call.call) || !existsSync(r.tree)) break;
    }
    if (call.call === 'conflict') call = { call: 'wait', why: call.why };
    if (r.stopped) return;
    if (call.call !== 'merge') { r.merge = { state: call.call === 'hold' ? 'held' : 'waits', why: call.why }; break; }
    const { pending, ...done } = await doMerge(r, slug, info);
    if (!pending || asked >= 3) { r.merge = mergeOutcome(call, done); break; }
    call = { call: 'pending', why: done.why };
  }
  if (r.merge.state !== 'merged') { r.steps[r.steps.length - 1].text = 'not merged yet'; r.steps[r.steps.length - 1].why = r.merge.why; }
  endStep(r, r.merge.state === 'merged' ? 'done' : 'waits');
  save(r);
}
// A person's Merge press (their acceptance): the review's findings and merge: "person" no longer hold it;
// a red or still-running check on the pull request does.
export async function merge({ path: p, id }) {
  const repo = L.expand(p);
  if (!okId(id)) return { ok: false, error: 'No such item.' };
  if (live.get(k(repo, id))?.status === 'running') return { ok: false, error: 'It is still building.' };
  const s = saved(repo, id);
  if (!s?.pr) return { ok: false, error: `${id} has no pull request from this Mac.` };
  if (!lookTools().gh) return { ok: false, error: 'The GitHub CLI (gh) was not found.' };
  const slug = (s.pr.match(/github\.com\/([^/]+\/[^/]+)\/pull\//) || [])[1];
  let info = await PR.prInfo(ghRun(repo), ['--repo', slug], s.pr);
  let call = PR.mergeCall({ info, findings: s.review?.findings, green: s.state === 'green', byPerson: true });
  if (call.call === 'conflict') {
    const u = await updateFromBase({ ...s, repo });
    if (!u.ok) return { ok: false, error: u.why };
    info = await settle(ghRun(repo), slug, { ...s, repo }, info);
    call = PR.mergeCall({ info, findings: s.review?.findings, green: s.state === 'green', byPerson: true });
  }
  if (call.call !== 'merge') return { ok: false, error: call.why };
  const m = await doMerge({ ...s, repo }, slug, info, { byPerson: true });
  const mg = { ...m, why: m.state === 'merged' ? 'Merged by your press.' : m.why };
  const lr = live.get(k(repo, id));   // an ended build this process ran is shown from memory
  if (lr) { lr.merge = mg; save(lr); } else writeRec(repo, id, { ...s, merge: mg });
  return m.state === 'merged' ? { ok: true } : { ok: false, error: m.why };
}
// Hold: a build that ends green waits for a person instead of merging on its own (the "hold" label on GitHub does
// the same for anyone). Pressed again, it lets go; nothing merges at that press.
export function hold({ path: p, id, on = true }) {
  const repo = L.expand(p);
  if (!okId(id)) return { ok: false, error: 'No such item.' };
  const r = live.get(k(repo, id));
  if (r) { r.hold = !!on; save(r); return { ok: true }; }
  const s = saved(repo, id);
  if (!s) return { ok: false, error: `There is no build of ${id}.` };
  writeRec(repo, id, { ...s, hold: !!on });
  return { ok: true };
}
function writeRec(repo, id, rec) {
  const f = recFile(repo, id); writeFileSync(`${f}.tmp`, `${JSON.stringify(rec, null, 2)}\n`); renameSync(`${f}.tmp`, f);
}

// ── a batch (H35, Kimmo 2026-12-09 and 2026-12-11) ──────────────────────────────────────────────
// One press builds the next N ready cards in the Backlog column's order (board(): blockers first, then the
// loop's picks, file order inside), one after another and never together, each its own copy, branch and
// pull request as a one-card Build. N is harness/autonomy.json caps.itemsPerRun (read, never written here).
// A card that ends parked or red is kept with its reason and the batch goes on; caps.failuresInARow parks
// in a row stop it early. The list is fixed at the press: what the owner saw is what gets built.
const batches = new Map();   // repo → batch (this process only)
const batchFile = (repo) => path.join(workDir(repo), 'batch.json');
function capsOf(repo) {
  const c = (readJson(path.join(repo, 'harness/autonomy.json')) || {}).caps || {};
  const n = Number.isInteger(c.itemsPerRun) && c.itemsPerRun > 0 ? c.itemsPerRun : 3;
  const stopAfter = Number.isInteger(c.failuresInARow) && c.failuresInARow > 0 ? c.failuresInARow : 2;
  return { n, stopAfter };
}
const batchView = (b) => b && ({ ids: b.ids, titles: b.titles, n: b.n, stopAfter: b.stopAfter, current: b.current, results: b.results, status: b.status, stoppedEarly: b.stoppedEarly, started: b.started, ended: b.ended });
function saveBatch(b) {
  const f = batchFile(b.repo); mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(`${f}.tmp`, `${JSON.stringify(batchView(b), null, 2)}\n`); renameSync(`${f}.tmp`, f);
}
const manualOnly = (t) => /`?manual-only`?/.test(t || '');
// Which cards a batch takes (Kimmo, 2026-12-12: "usually prefer sprint but it's not forbidden to take from backlog
// and move to sprint"): the open sprint's ready cards first, then the rest of the Backlog, each group in the
// Backlog column's order. A card from the Backlog joins the sprint by being built in it: the sprint close lists
// it under *Pulled forward*, so no plan file is written here.
export function nextBatch(cols, sprint, n) {
  const ready = cols.backlog.filter((c) => c.pick && !c.closed && !c.build && !c.only && !manualOnly(c.title));
  const inSprint = new Set(sprint && !sprint.closed ? (sprint.items || []).map((x) => x.card).filter(Boolean) : []);
  const ordered = [...ready.filter((c) => inSprint.has(c.id)), ...ready.filter((c) => !inSprint.has(c.id))];
  const next = ordered.slice(0, n);
  return { next, fromBacklog: inSprint.size ? next.filter((c) => !inSprint.has(c.id)).map((c) => c.id) : [], left: ordered.length - next.length };
}

export async function batchPlan({ path: p }) {
  const repo = L.expand(p);
  const bd = await board({ path: repo });
  if (!bd.ok) return { ok: false, error: bd.error || 'The board could not be read.' };
  const { n, stopAfter } = capsOf(repo);
  const { next, fromBacklog, left } = nextBatch(bd.columns, bd.sprint, n);
  return { ok: true, n, stopAfter, ids: next.map((c) => c.id), titles: Object.fromEntries(next.map((c) => [c.id, c.title])), fromBacklog, left };
}

export function batchGet({ path: p }) {
  const repo = L.expand(p);
  const b = batches.get(repo);
  if (b) return { run: batchView(b) };
  const s = readJson(batchFile(repo));
  // Saved as running but not run by this process: the app quit or the Mac slept mid-batch.
  if (s?.status === 'running') return { run: { ...s, status: 'ended', stoppedEarly: s.stoppedEarly || 'The app stopped during the batch (quit or sleep).' } };
  return { run: s || null };
}

const waitEnd = async (repo, id) => { while (live.get(k(repo, id))?.status === 'running') await new Promise((r) => setTimeout(r, 300)); };

export async function batchStart({ path: p }) {
  const repo = L.expand(p);
  if (batches.get(repo)?.status === 'running') return { ok: true, already: true };
  const plan = await batchPlan({ path: repo });
  if (!plan.ok) return plan;
  if (batches.get(repo)?.status === 'running') return { ok: true, already: true };   // a second press while this one awaited
  if (!plan.ids.length) return { ok: false, error: 'No card is ready to build.' };
  const b = { repo, ids: plan.ids, titles: plan.titles, n: plan.n, stopAfter: plan.stopAfter, current: null, results: [], status: 'running', stoppedEarly: '', stopped: false, started: Date.now(), ended: null };
  batches.set(repo, b); saveBatch(b);
  (async () => {
    let inRow = 0;
    for (const id of b.ids) {
      if (b.stopped) break;
      b.current = id; saveBatch(b);
      const started = Date.now();
      const s = await start({ path: repo, id });
      if (!s.ok) {   // refused: no build was made, so the card itself has to say why (H104)
        b.results.push({ id, state: 'answer', refused: true, reason: s.error, started, ended: Date.now() });
      } else {
        await waitEnd(repo, id);
        const r = get({ path: repo, id });
        b.results.push({ id, state: r.state, reason: r.reason || r.prNote || '', pr: r.pr || null, started, ended: Date.now() });
      }
      saveBatch(b);
      const last = b.results[b.results.length - 1];
      if (b.stopped || last.state === 'stopped') { b.stoppedEarly = 'Stopped by the owner.'; break; }
      inRow = last.state === 'answer' ? inRow + 1 : 0;
      if (inRow >= b.stopAfter && b.results.length < b.ids.length) { b.stoppedEarly = `${inRow} parked in a row: the batch stops here (failuresInARow is ${b.stopAfter}).`; break; }
    }
  })().catch((e) => { b.stoppedEarly = b.stoppedEarly || `The batch failed: ${e.message}`; })
    .finally(() => { b.current = null; b.status = 'ended'; b.ended = Date.now(); saveBatch(b); });
  return { ok: true, ids: b.ids };
}

export function batchStop({ path: p }) {
  const repo = L.expand(p);
  const b = batches.get(repo);
  if (!b || b.status !== 'running') return { ok: false, error: 'No batch is running.' };
  b.stopped = true;
  if (b.current) stop({ path: repo, id: b.current });
  return { ok: true };
}

// ── closing a sprint (H51, Kimmo 2026-12-12: "a close button that really merges to dev and closes everything and
// informs if there's anything left to decide") ──────────────────────────────────────────────────────────────
// Work's sprint block: Close sprint starts the sprint close as today (harness/playbooks/sprint-close.md, in the
// chat: review, retro, demo, proposed lessons). Once the review shows Kimmo's acceptance, Merge and close is his
// merge (LOOP-DEV rule 3), in this order; a step that fails stops there, the earlier ones kept:
//   check     check.mjs and tripwire.mjs green on sprint/NN (in the checkout when it is on sprint/NN and clean)
//   develop   sprint/NN into develop through a pull request; its CI must be green before the merge is tried
//   next      sprint/NN+1 made from the merged develop when its plan is confirmed (a base must exist before (3))
//   move      open pull requests aimed at sprint/NN pointed at sprint/NN+1, or at develop with no next plan
//   tidy      tidy --clear (H49, H50): merged leftovers cleared, the rest listed
//   delete    sprint/NN deleted here and on GitHub (after the move: GitHub closes pull requests on a deleted base)
//   left      what still waits on Kimmo: items not accepted, lessons not decided, *Kimmo's part* points not
//             answered, pull requests that couldn't move, tidy's waiting lines. Nothing in it is decided here.
// harness/autonomy.json → sprintClose: "off" switches the part off (a setting in git; on by default).
const sprintDirOf = (repo, n, ref) => {
  for (const d of [String(n), String(n).padStart(2, '0')]) {
    if (ref ? git(repo, 'cat-file', '-e', `${ref}:loop/sprints/${d}/plan.md`).ok : existsSync(path.join(repo, 'loop/sprints', d, 'plan.md'))) return `loop/sprints/${d}`;
  }
  return null;
};
const fileAt = (repo, f, ref) => { if (!ref) return existsSync(path.join(repo, f)) ? readFileSync(path.join(repo, f), 'utf8') : null; const r = git(repo, 'show', `${ref}:${f}`); return r.ok ? r.stdout : null; };
// The review shows its acceptance (the Reviewer agent's or the owner's), in any of the three ways a review records it: its **Accepted?** line
// says accepted (as tidy reads it); a line that starts "<Name> accepted" (Botracer's own reviews, "Kimmo
// accepted …", or any owner's name); or every row of the items table's Accepted? column says yes or accepted,
// which is what an owner who follows the shipped playbook fills in.
const YES = /^(yes|y|accepted|ok|✓|✔)\b/i;
function acceptedColumn(review) {
  // H81: every row of every Accepted? table (Items and Pulled forward) has the owner's answer: accepted (yes, a
  // name) or rejected. A rejected row doesn't hold the close: leftOf lists it under Left to decide.
  const items = RV.parseReview(review, '').items;
  return items.length > 0 && items.every((i) => i.answer);
}
export const acceptedIn = (review) => /\*\*Accepted\?\*\*[^\n]*\baccepted\b/i.test(review || '')
  || /^>?\s*(?:[Tt]he owner|(?!(?:Not|Never|No|Nothing|None|Items?|Lessons?|All)\b)[A-Z][\w'’-]*)\s+accepted\b/m.test(review || '')
  || acceptedColumn(review);
const planConfirmed = (t) => { const c = (/^confirmedBy:\s*(.*)$/m.exec(t || '')?.[1] || '').trim(); return !!c && !/^\(?not confirmed/i.test(c); };
const sectionOf = (t, head) => { const m = new RegExp(`^## ${head}[^\\n]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(t || ''); return m ? m[1] : ''; };
const closeOff = (repo) => (readJson(path.join(repo, 'harness/autonomy.json')) || {}).sprintClose === 'off';
const sprintNow = (repo) => {
  const onBranch = /^sprint\/(\d+)$/.exec(currentBranch(repo))?.[1];
  if (onBranch) return Number(onBranch);
  const dir = path.join(repo, 'loop/sprints');
  const nums = existsSync(dir) ? readdirSync(dir).filter((d) => /^\d+$/.test(d) && existsSync(path.join(dir, d, 'plan.md'))).map(Number).sort((a, b) => a - b) : [];
  return nums.length ? nums[nums.length - 1] : null;
};
// The sprint's review as written on sprint/NN (the checkout's copy when it is on that branch).
function reviewOf_(repo, n) {
  const ref = currentBranch(repo) === `sprint/${n}` ? null : hasBranch(repo, `sprint/${n}`) ? `sprint/${n}` : null;
  const d = sprintDirOf(repo, n, ref);
  return d ? { dir: d, review: fileAt(repo, `${d}/review.md`, ref), retro: fileAt(repo, `${d}/retro.md`, ref) } : { dir: null, review: null, retro: null };
}

export async function closeState({ path: p }) {
  const repo = L.expand(p);
  const n = sprintNow(repo);
  if (n == null) return { n: null, press: 'none', why: 'There is no sprint plan (loop/sprints/NN/plan.md).' };
  if (closeOff(repo)) return { n, press: 'off', why: 'The sprint close is switched off (harness/autonomy.json → sprintClose: "off").' };
  const { review } = reviewOf_(repo, n);
  const exists = hasBranch(repo, `sprint/${n}`) || git(repo, 'rev-parse', '--verify', '--quiet', `refs/remotes/${remoteOf(repo)}/sprint/${n}`).ok;
  if (!review) return { n, press: 'close', why: `Close sprint writes Sprint ${n}'s review, retro and demo for you to accept.` };
  if (RV.parseReview(review, '').closed) return { n, press: 'closed', why: `Sprint ${n} is closed.` };
  if (!acceptedIn(review)) return { n, press: 'wait', done: false, why: `Merge and close stays off until every item in Sprint ${n}'s review has your answer.` };
  if (!exists) return { n, press: 'closed', why: `Sprint ${n} is accepted and sprint/${n} is gone: it is closed.` };
  // H81: merged into the base by hand already: Done closes it without a merge.
  const baseRef = (readJson(path.join(repo, 'harness/ready.json')) || {}).base || 'develop';
  const ahead = git(repo, 'rev-list', '--count', `${baseRef}..${hasBranch(repo, `sprint/${n}`) ? `sprint/${n}` : `${remoteOf(repo)}/sprint/${n}`}`);
  const done = ahead.ok && Number(ahead.stdout) === 0;
  return { n, press: 'merge', done, last: lastClose(repo, n), why: done ? `Sprint ${n} is accepted and already in ${baseRef}: Done closes it.` : `Sprint ${n} is accepted: Merge and close merges sprint/${n} into ${baseRef} and closes it.` };
}

// ── H81 (Kimmo, 2026-12-15): the review on Work, answered there; a closed sprint goes to the Done pile ──
// Each press is one commit on the branch that holds the review (sprint/NN, or the checkout's branch once it is
// gone), so the answer is in git, shared and reviewable (AGENTS: settings live in git). Off that branch the
// commit is made without touching the checkout (a private index), so the owner's own work is never moved.
function commitTo(repo, branch, files, msg) {
  if (currentBranch(repo) === branch) {
    for (const [f, t] of Object.entries(files)) { mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); writeFileSync(path.join(repo, f), t); }
    const a = git(repo, 'add', '--', ...Object.keys(files)); if (!a.ok) return { ok: false, error: a.out };
    const c = git(repo, 'commit', '-q', '-m', msg, '--', ...Object.keys(files));
    return c.ok ? { ok: true } : { ok: false, error: c.out };
  }
  const idx = path.join(mkdtempSync(path.join(tmpdir(), 'botracer-index-')), 'index');
  const G = (a, input) => { const r = spawnSync(bin('git'), a, { cwd: repo, encoding: 'utf8', env: { ...toolEnv(), GIT_INDEX_FILE: idx }, input, timeout: 60000 }); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() }; };
  try {
    const head = G(['rev-parse', `refs/heads/${branch}`]); if (!head.ok) return { ok: false, error: `No branch ${branch} here.` };
    if (!G(['read-tree', head.out]).ok) return { ok: false, error: `Could not read ${branch}.` };
    for (const [f, t] of Object.entries(files)) {
      const h = G(['hash-object', '-w', '--stdin'], t); if (!h.ok) return { ok: false, error: h.err };
      const u = G(['update-index', '--add', '--cacheinfo', `100644,${h.out},${f}`]); if (!u.ok) return { ok: false, error: u.err };
    }
    const tree = G(['write-tree']); const c = G(['commit-tree', tree.out, '-p', head.out, '-m', msg]);
    if (!c.ok) return { ok: false, error: c.err };
    const u = G(['update-ref', `refs/heads/${branch}`, c.out, head.out]);
    return u.ok ? { ok: true } : { ok: false, error: u.err };
  } finally { rmSync(path.dirname(idx), { recursive: true, force: true }); }
}
// The branch that holds sprint NN's review: sprint/NN while it exists, else the checkout's branch.
const reviewHome = (repo, n) => { const b = `sprint/${n}`; return hasBranch(repo, b) ? b : currentBranch(repo); };
function reviewFiles(repo, n) {
  const branch = reviewHome(repo, n);
  const ref = currentBranch(repo) === branch ? null : branch;
  const d = sprintDirOf(repo, n, ref);
  return { branch, ref, dir: d, review: d ? fileAt(repo, `${d}/review.md`, ref) : null, retro: d ? fileAt(repo, `${d}/retro.md`, ref) : null };
}
const pushQuiet = (repo, branch) => {   // best effort: the press is already in git here; the push only shares it
  if (!git(repo, 'rev-parse', '--verify', '--quiet', `refs/remotes/${remoteOf(repo)}/${branch}`).ok) return '';
  const r = spawnSync(bin('git'), ['push', '--quiet', remoteOf(repo), branch], { cwd: repo, encoding: 'utf8', env: toolEnv(), timeout: 60000 });
  return r.status === 0 ? '' : `Saved here; not pushed yet (${(r.stderr || '').trim().split('\n').pop()}).`;
};

export async function reviewView({ path: p, n }) {
  const repo = L.expand(p); n = Number(n);
  const f = reviewFiles(repo, n);
  if (!f.review) return { ok: false, error: `Sprint ${n} has no review yet.` };
  const demo = f.dir && (f.ref ? git(repo, 'cat-file', '-e', `${f.ref}:${f.dir}/demo.html`).ok : existsSync(path.join(repo, f.dir, 'demo.html')));
  return { ok: true, n, branch: f.branch, ...RV.parseReview(f.review, f.retro), demo: demo ? `${f.dir}/demo.html` : '' };
}

export async function reviewAnswer({ path: p, n, kind, id, answer }) {
  const repo = L.expand(p); n = Number(n);
  const f = reviewFiles(repo, n);
  if (!f.review || !f.dir) return { ok: false, error: `Sprint ${n} has no review yet.` };
  const files = {};
  try {
    if (kind === 'item') files[`${f.dir}/review.md`] = RV.setItem(f.review, id, answer);
    else if (kind === 'lesson') {
      const l = RV.parseReview(f.review, f.retro).lessons.find((x) => x.id === id);
      if (!l) return { ok: false, error: `No lesson ${id} in the retro.` };
      files[`${f.dir}/review.md`] = RV.setLesson(f.review, id, answer);
      if (answer === 'adopted') {
        const lf = 'harness/LESSONS.md';
        const now = fileAt(repo, lf, f.ref) || '# Lessons\n';
        const next = RV.addLesson(now, l, n, new Date().toISOString().slice(0, 10));
        if (next !== now) files[lf] = next;
      }
    } else return { ok: false, error: 'Answer an item or a lesson.' };
  } catch (e) { return { ok: false, error: e.message }; }
  const word = { accepted: 'accepted', rejected: 'rejected', adopted: 'adopted', dropped: 'dropped' }[answer];
  const c = commitTo(repo, f.branch, files, `Sprint ${n} review: ${id} ${word} (on Work)`);
  if (!c.ok) return { ok: false, error: `Not saved: ${c.error}` };
  const note = pushQuiet(repo, f.branch);
  return { ...(await reviewView({ path: repo, n })), note };
}

// Accept all (Kimmo, 2026-12-15: "one button to accept all"): every item still open accepted, every lesson still
// open adopted, in one commit; an answer already given (a rejection, a dropped lesson) stays as it is.
export async function reviewAcceptAll({ path: p, n }) {
  const repo = L.expand(p); n = Number(n);
  const f = reviewFiles(repo, n);
  if (!f.review || !f.dir) return { ok: false, error: `Sprint ${n} has no review yet.` };
  const v = RV.parseReview(f.review, f.retro);
  let review = f.review; let lessons = null; const ids = [];
  for (const i of v.items.filter((x) => !x.answer)) { review = RV.setItem(review, i.key, 'accepted'); ids.push(i.key); }
  for (const l of v.lessons.filter((x) => !x.answer)) {
    review = RV.setLesson(review, l.id, 'adopted'); ids.push(l.id);
    lessons = RV.addLesson(lessons ?? (fileAt(repo, 'harness/LESSONS.md', f.ref) || '# Lessons\n'), l, n, new Date().toISOString().slice(0, 10));
  }
  if (!ids.length) return reviewView({ path: repo, n });
  const files = { [`${f.dir}/review.md`]: review, ...(lessons ? { 'harness/LESSONS.md': lessons } : {}) };
  const c = commitTo(repo, f.branch, files, `Sprint ${n} review: accept all on Work (${ids.length} answers)`);
  if (!c.ok) return { ok: false, error: `Not saved: ${c.error}` };
  const note = pushQuiet(repo, f.branch);
  return { ...(await reviewView({ path: repo, n })), note };
}

export async function sprintDone({ path: p, n }) {
  const repo = L.expand(p); n = Number(n);
  const cs = await closeState({ path: repo });
  if (cs.n !== n || !cs.done) return { ok: false, error: cs.n === n && cs.press === 'merge' ? `sprint/${n} has work ${'the base'} doesn't have yet: use Merge and close.` : cs.why };
  const f = reviewFiles(repo, n);
  const c = commitTo(repo, f.branch, { [`${f.dir}/review.md`]: RV.markClosed(f.review, new Date().toISOString().slice(0, 10)) }, `Sprint ${n} closed with Done on Work (already merged)`);
  if (!c.ok) return { ok: false, error: `Not saved: ${c.error}` };
  return { ok: true, n, note: pushQuiet(repo, f.branch) };
}

// Every sprint with a review, newest first, for the Done pile: its verdict and how many plan items were done.
export function pastSprints(repo) {
  const dir = path.join(repo, 'loop/sprints');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((d) => /^\d+$/.test(d) && existsSync(path.join(dir, d, 'review.md'))).sort((a, b) => Number(b) - Number(a)).map((d) => {
    const v = RV.parseReview(readFileSync(path.join(dir, d, 'review.md'), 'utf8'), '');
    const plan = v.items.filter((i) => i.section === 'Items');
    const title = existsSync(path.join(dir, d, 'plan.md')) ? (/^# (.*)$/m.exec(readFileSync(path.join(dir, d, 'plan.md'), 'utf8'))?.[1] || '').trim() : '';
    return { n: Number(d), title: title.replace(/\s+plan\b.*$/i, '') || `Sprint ${Number(d)}`, verdict: v.verdict.word.split(/[,;(]/)[0].trim(), items: plan.length ? `${plan.filter((i) => /^done\b/i.test(i.state)).length} of ${plan.length} done` : '' };
  });
}

// The owner's needs-human points in the review: Botracer's reviews head them "## Kimmo's part", the shipped
// playbook "Owner's part" (as a ## heading or a **bold** label); "Your part" is read the same way.
function ownersPart(review) {
  const m = /^(?:#{2,4}\s*|\*\*)(?:Kimmo|Owner|The owner|Your)(?:['’]s)? part\b[^\n]*\n([\s\S]*?)(?=^#{1,4} |^\*\*[^*\n]+\*\*\s*:?\s*$|(?![\s\S]))/im.exec(review || '');
  return m ? m[1] : '';
}

// What still waits on Kimmo, read from the review and the retro. Nothing here is decided for him.
export function leftOf(review, retro) {
  const left = [];
  const rows = (review || '').split('\n').filter((l) => /^\|/.test(l));
  const head = rows.find((l) => /Accepted\?/.test(l));
  if (head) {
    const col = head.split('|').map((c) => c.trim()).indexOf('Accepted?');
    for (const l of rows) {
      const c = l.split('|').map((x) => x.trim());
      if (l === head || /^\|[\s|:-]+\|$/.test(l) || !c[1]) continue;
      if (!c[col] || /^(no|not yet|rejected|—|-)$/i.test(c[col])) left.push({ what: 'item not accepted', text: `${c[1]}${c[2] ? ` (${c[2]})` : ''} is not accepted.` });
    }
  }
  // A lesson's id is the table's first cell: Botracer's ledger numbers (L31) or the shipped playbook's P1, P2…
  const lessons = sectionOf(retro, 'Proposed lessons').split('\n').map((l) => /^\|\s*([A-Z]{1,3}\d+)\s*\|\s*([^|]*)\|/.exec(l)).filter(Boolean);
  for (const [, id, text] of lessons) if (!new RegExp(`\\b${id}\\b[^\\n]*\\b(adopted|dropped|accepted|rejected)\\b|\\b(adopted|dropped|accepted|rejected)\\b[^\\n]*\\b${id}\\b|adopt all|drop all`, 'i').test(review || '')) left.push({ what: 'lesson not decided', text: `${id}: ${text.trim()}` });
  for (const l of ownersPart(review).split('\n')) {
    const m = /^\s*(?:\d+\.|[-*])\s+(.*)$/.exec(l);
    if (m && /\b(not answered|not done|waiting|open|undecided|to decide)\b/i.test(m[1])) left.push({ what: 'your part not answered', text: m[1].trim() });
  }
  return left;
}

// Each step of Merge and close in the owner's words, for the result card's heading.
export const STEP_WORDS = {
  start: 'the start (nothing was changed)', accept: 'your acceptance of the review', check: 'the checks on the sprint branch',
  develop: 'the merge into develop', next: 'making the next sprint branch', move: 'moving the open pull requests',
  tidy: 'the tidy of leftover branches', delete: 'deleting the sprint branch',
};

// The last Merge and close of sprint NN, kept beside the builds, so a stop still shows after a reload or a restart.
const closeFile = (repo, n) => path.join(workDir(repo), `close-${Number(n)}.json`);
const lastClose = (repo, n) => readJson(closeFile(repo, n));
export async function mergeAndClose(a) {
  const r = await mergeAndClose_(a);
  try { const repo = L.expand(a.path); mkdirSync(workDir(repo), { recursive: true }); writeFileSync(closeFile(repo, a.n), JSON.stringify({ ...r, n: Number(a.n), at: Date.now() })); } catch { /* the result still goes to the page */ }
  return r;
}
async function mergeAndClose_({ path: p, n }) {
  const repo = L.expand(p);
  n = Number(n);
  const steps = [];
  const sprint = `sprint/${n}`; const next = `sprint/${n + 1}`;
  const remote = remoteOf(repo);
  const base = (readJson(path.join(repo, 'harness/ready.json')) || {}).base || 'develop';
  const no = (failed, why, left = []) => ({ ok: false, failed, failedAt: STEP_WORDS[failed] || 'a step of the close', why, steps, left });
  if (!Number.isInteger(n) || n < 0) return no('start', 'No sprint number.');
  if (closeOff(repo)) return no('start', 'The sprint close is switched off (harness/autonomy.json → sprintClose: "off").');
  if (!hasBranch(repo, sprint)) return no('start', `There is no ${sprint} here to close.`);
  const { review, retro } = reviewOf_(repo, n);
  if (!review) return no('accept', `Sprint ${n} has no review yet: press Close sprint first, then accept it.`);
  if (!acceptedIn(review)) return no('accept', `Sprint ${n}'s review doesn't show your acceptance yet: Merge and close waits until you accept it.`);
  const url = git(repo, 'remote', 'get-url', remote).stdout;
  const gh = url.match(/github\.com[:/]([^/]+)\/(.+?)(\.git)?\/?$/);
  if (!gh) return no('start', `${remote} is not on GitHub: the merge into ${base} goes through a pull request there.`);
  if (!lookTools().gh) return no('start', 'The GitHub CLI (gh) was not found.');
  const slug = `${gh[1]}/${gh[2]}`;
  const cur = currentBranch(repo);
  if (git(repo, 'status', '--porcelain', '--untracked-files=no').stdout) return no('start', 'The checkout has changes not committed: commit or put them aside first, so nothing of yours is lost when it moves off the sprint branch.');
  const G = (a, timeout = 10 * 60000) => sh(bin('git'), a, { cwd: repo, timeout });
  const H = (a, timeout = 2 * 60000) => sh(bin('gh'), [...a, '--repo', slug], { cwd: repo, env: toolEnv(), timeout });
  const said = (step, ok, text) => { steps.push({ step, ok, text }); return ok; };
  const left = leftOf(review, retro);

  // 1. sprint/NN here and on the remote agree, so what is merged is what was reviewed
  const f = await G(['fetch', '-q', '--no-tags', remote, `+refs/heads/${base}:refs/remotes/${remote}/${base}`, `+refs/heads/${sprint}:refs/remotes/${remote}/${sprint}`]);
  if (f.code !== 0) { said('check', false, `${remote} wasn't reached: ${lastLine(f.out)}`); return no('check', `${remote} wasn't reached, so nothing was changed.`, left); }
  const rs = `${remote}/${sprint}`;
  const ahead = git(repo, 'rev-list', '--count', `${rs}..${sprint}`).stdout; const behind = git(repo, 'rev-list', '--count', `${sprint}..${rs}`).stdout;
  if (Number(behind) > 0) { said('check', false, `${sprint} here is behind ${remote} by ${behind} commit(s).`); return no('check', `${sprint} here is behind ${remote}: pull it first, so what is merged is what was reviewed.`, left); }
  // The full checks (check.mjs, the tripwire) run as CI on the pull request into the base, not here first. The
  // first press of this close (Sprint 11, 2026-12-15 15:18) stopped here on a part that ran past its time limit,
  // so nothing merged and the press looked like it did nothing (2026-12-16).
  said('check', true, `${sprint} is up to date with ${remote}; the full checks run as CI on the pull request into ${base}.`);

  // 2. sprint/NN into develop through a pull request with green CI
  if (Number(ahead) > 0) {
    const ps = await G(['push', '-q', remote, `${sprint}:refs/heads/${sprint}`]);
    if (ps.code !== 0) { said('develop', false, `${sprint} could not be pushed: ${lastLine(ps.out)}`); return no('develop', `${sprint} could not be pushed, so it wasn't merged.`, left); }
  }
  if (git(repo, 'merge-base', '--is-ancestor', rs, `${remote}/${base}`).ok) said('develop', true, `${base} already has ${sprint}.`);
  else {
    const ls = await H(['pr', 'list', '--state', 'open', '--base', base, '--head', sprint, '--json', 'number,url']);
    let pr = null; try { pr = JSON.parse(ls.out.trim().split('\n').filter((l) => l.startsWith('[')).pop() || '[]')[0] || null; } catch { pr = null; }
    if (!pr) {
      const c = await H(['pr', 'create', '--base', base, '--head', sprint, '--title', `Sprint ${n} into ${base}`, '--body', `Sprint ${n}, accepted in its review. Merged by the owner's Merge and close (Botracer, H51).`]);
      const u = c.out.match(/https:\/\/\S+\/pull\/(\d+)/);
      if (!u) { said('develop', false, `The pull request into ${base} could not be opened: ${lastLine(c.out)}`); return no('develop', `The pull request into ${base} could not be opened.`, left); }
      pr = { number: Number(u[1]), url: u[0] };
    }
    // CI on the pull request: green before the merge is tried; pending is waited for (up to 20 minutes)
    let ci = null;
    for (let t = 0; t < 60; t++) {
      const c = await H(['pr', 'checks', String(pr.number), '--json', 'name,state,bucket']);
      let list = null; try { list = JSON.parse(c.out.trim().split('\n').filter((l) => l.startsWith('[')).pop() || 'null'); } catch { list = null; }
      if (list?.length && list.every((x) => ['pass', 'skipping'].includes(x.bucket))) { ci = { ok: true }; break; }
      if (list?.some((x) => ['fail', 'cancel'].includes(x.bucket))) { ci = { ok: false, why: `CI is red on pull request #${pr.number}: ${list.filter((x) => ['fail', 'cancel'].includes(x.bucket)).map((x) => x.name).join(', ')}` }; break; }
      if (!list?.length && t >= 6) { ci = { ok: false, why: `No CI reported on pull request #${pr.number}: ${lastLine(c.out) || 'no checks'}` }; break; }
      await new Promise((res) => setTimeout(res, 20000));
    }
    if (!ci) ci = { ok: false, why: `CI on pull request #${pr.number} was still running after 20 minutes.` };
    if (!ci.ok) { said('develop', false, ci.why); return no('develop', `${ci.why}. Nothing was merged; ${sprint} is kept. Press again once CI is green.`, left); }
    const m = await H(['pr', 'merge', String(pr.number), '--merge'], 5 * 60000);
    if (m.code !== 0) { said('develop', false, `GitHub did not merge pull request #${pr.number}: ${lastLine(m.out)}`); return no('develop', `GitHub did not merge pull request #${pr.number}.`, left); }
    said('develop', true, `${sprint} is merged into ${base} through pull request #${pr.number}, CI green.`);
  }
  const f2 = await G(['fetch', '-q', '--no-tags', remote, `+refs/heads/${base}:refs/remotes/${remote}/${base}`]);
  if (f2.code !== 0) { said('next', false, `${base} could not be fetched after the merge: ${lastLine(f2.out)}`); return no('next', `${base} could not be fetched after the merge.`, left); }

  // 4. sprint/NN+1 from the merged develop, when its plan is confirmed
  const nd = sprintDirOf(repo, n + 1, `${remote}/${base}`);
  const hasNext = !!nd && planConfirmed(fileAt(repo, `${nd}/plan.md`, `${remote}/${base}`));
  const target = hasNext ? next : base;
  if (hasNext) {
    const there = await G(['ls-remote', '--heads', remote, next], 60000);
    if (/\trefs\/heads\//.test(there.out)) said('next', true, `${next} is already on ${remote}; left as it is.`);
    else {
      const ps = await G(['push', '-q', remote, `refs/remotes/${remote}/${base}:refs/heads/${next}`]);
      if (ps.code !== 0) { said('next', false, `${next} could not be made on ${remote}: ${lastLine(ps.out)}`); return no('next', `${next} could not be made.`, left); }
      said('next', true, `${next} is made from ${base} and is on ${remote}.`);
    }
    await G(['fetch', '-q', '--no-tags', remote, `+refs/heads/${next}:refs/remotes/${remote}/${next}`]);
    if (!hasBranch(repo, next)) git(repo, 'branch', '-q', '--track', next, `${remote}/${next}`);
  } else said('next', true, `No confirmed plan for Sprint ${n + 1}: no ${next} is made.`);

  // 3. open pull requests aimed at sprint/NN move to sprint/NN+1 (or develop)
  const ol = await H(['pr', 'list', '--state', 'open', '--base', sprint, '--json', 'number,title,headRefName']);
  let open = null; try { open = JSON.parse(ol.out.trim().split('\n').filter((l) => l.startsWith('[')).pop() || 'null'); } catch { open = null; }
  if (!open) { said('move', false, `The pull requests aimed at ${sprint} could not be read: ${lastLine(ol.out)}`); return no('move', `The open pull requests could not be read, so ${sprint} is kept (deleting it would close them).`, left); }
  const stuck = [];
  for (const x of open) {
    const e = await H(['pr', 'edit', String(x.number), '--base', target]);
    if (e.code !== 0) stuck.push({ what: 'pull request not moved', text: `#${x.number} (${x.title}) is still aimed at ${sprint}: ${lastLine(e.out)}` });
  }
  left.push(...stuck);
  if (stuck.length) { said('move', false, `${stuck.length} pull request(s) could not be pointed at ${target}.`); return no('move', `Some pull requests could not move, so ${sprint} is kept (deleting it would close them).`, left); }
  said('move', true, open.length ? `${open.map((x) => `#${x.number}`).join(', ')} now aimed at ${target}.` : `No open pull request was aimed at ${sprint}.`);

  // the checkout moves off sprint/NN (to sprint/NN+1, or the base brought up to date)
  if (cur === sprint) {
    const to = hasNext ? next : base;
    const co = git(repo, 'checkout', '-q', to);
    if (!co.ok) { said('tidy', false, `The checkout could not move to ${to}: ${lastLine(co.out)}`); return no('tidy', `The checkout could not move off ${sprint}.`, left); }
  }
  if (currentBranch(repo) === base) git(repo, 'merge', '-q', '--ff-only', `${remote}/${base}`);
  else if (hasBranch(repo, base) && git(repo, 'merge-base', '--is-ancestor', base, `${remote}/${base}`).ok) git(repo, 'branch', '-f', base, `${remote}/${base}`);

  // 5. tidy (H49, H50): merged leftovers cleared, the rest is Kimmo's
  const hasTidy = existsSync(path.join(repo, 'harness/bin/tidy.mjs'));
  const td = hasTidy ? await sh(bin('node'), ['harness/bin/tidy.mjs', '--clear', '--json'], { cwd: repo, timeout: 5 * 60000 }) : { out: '' };
  let tr = null; try { tr = JSON.parse(td.out.trim().split('\n').filter((l) => l.startsWith('{')).pop() || 'null'); } catch { tr = null; }
  if (!hasTidy) said('tidy', true, 'This repo has no tidy (harness/bin/tidy.mjs); skipped.');
  else if (!tr?.ok) { said('tidy', false, `Tidy did not finish: ${tr?.error || lastLine(td.out) || `it printed nothing (exit ${td.code})`}`); return no('tidy', 'Tidy did not finish.', left); }
  else {
    said('tidy', true, `Tidy cleared ${tr.cleared.length}: ${tr.cleared.map((x) => x.what).join('; ') || 'nothing'}.`);
    for (const x of tr.decide || []) if (!new RegExp(`\\b${esc(sprint)}$`).test(x.ref)) left.push({ what: 'tidy: waiting', text: `${x.what}. ${x.settle}`, ref: x.ref });
  }

  // 6. sprint/NN gone, here and on GitHub
  if (hasBranch(repo, sprint)) { const d = git(repo, 'branch', '-D', sprint); if (!d.ok) { said('delete', false, `${sprint} could not be deleted here: ${lastLine(d.out)}`); return no('delete', `${sprint} could not be deleted here.`, left); } }
  const onR = await G(['ls-remote', '--heads', remote, sprint], 60000);
  if (/\trefs\/heads\//.test(onR.out)) {
    const d = await G(['push', '-q', remote, '--delete', sprint]);
    if (d.code !== 0) { said('delete', false, `${sprint} could not be deleted on ${remote}: ${lastLine(d.out)}`); return no('delete', `${sprint} could not be deleted on ${remote}.`, left); }
  }
  git(repo, 'branch', '-q', '-D', '-r', `${remote}/${sprint}`);
  said('delete', true, `${sprint} is deleted here and on ${remote}.`);

  // 7. Left to decide
  said('left', true, left.length ? `${left.length} thing(s) still wait on you.` : 'Nothing is left to decide.');
  return { ok: true, n, next: hasNext ? next : null, steps, left };
}
