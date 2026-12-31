#!/usr/bin/env node
// Triggered fix (Build, card `autofix`; INSTALL.md G19). An error in production becomes a fix that
// nobody started by hand: git starts this in CI (template/.github/workflows/autofix.yml), it runs
// triage, takes one open E- item, runs the install's own loop for that item on a branch of its own,
// pushes the branch and opens a pull request. It never merges: a named person does. Shipped to
// installs as it is; Node and git only (and `gh`, or the command in "pr", to open the pull request).
//   node harness/bin/autofix.mjs          a dry run: what it would take, the month's spend; changes nothing
//   node harness/bin/autofix.mjs --run    one item, end to end
// Settings, harness/autofix.json:
//   base: "main"                       the branch the pull request goes to (autonomy.json → base if unset)
//   remote: "origin"                   where the branch is pushed
//   backlog: "backlog.md"              the backlog file (G8)
//   triage: "node harness/bin/triage.mjs --write"   run first, so a new error is filed before picking
//   loop: "node harness/bin/loop.mjs --once"         the install's loop (G11), run with LOOP_BASE, LOOP_ONLY and LOOP_ITEM_MINUTES
//   pr: "gh"                           the GitHub CLI; "none" pushes the branch and says so
//   monthlyCapUsd: 20                  no new run once this month's loop spend, read from git, reaches it
//   paused: false                      the kill switch; harness/autonomy.json → paused stops it too
// What it takes: from the backlog, an open `## [ ] E-<id>.` heading with `who` exactly *a session*,
// no `parked` line and no `no-fly` line, and no `fix/<id>` branch on the remote yet (one already
// there is a pull request waiting for a person, so it is not started twice).
// Spend comes from git, so it survives CI's throw-away runners: the `spend: $<x>` lines of every
// `loop: … done|parked` commit this month on any branch the clone has (fetch-depth: 0).
// Each run prints one JSON line `{ type: "autofix", … }` and appends it to logs/autofix.jsonl.
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { where as backlogWhere } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const RUN = args.includes('--run');
const say = (s) => console.log(`autofix: ${s}`);
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const record = (o) => {
  const line = JSON.stringify({ time: new Date().toISOString(), type: 'autofix', ...o });
  console.log(line);
  try { mkdirSync(path.join(ROOT, 'logs'), { recursive: true }); appendFileSync(path.join(ROOT, 'logs/autofix.jsonl'), `${line}\n`); } catch { /* a read-only checkout still prints it */ }
};
const die = (s, o = {}) => { say(`RED: ${s}`); if (RUN) record({ outcome: 'red', reason: s, ...o }); process.exit(1); };
const stop = (s, o) => { say(s); if (RUN) record(o); process.exit(0); };

const cfg = readJson('harness/autofix.json');
if (!cfg) die('no settings: add harness/autofix.json (INSTALL.md G19, Triggered fix)');
const autonomy = readJson('harness/autonomy.json') || {};
const base = cfg.base || autonomy.base;
if (!base) die('no base branch: set "base" in harness/autofix.json (or harness/autonomy.json)');
const remote = cfg.remote || 'origin';
const backlogFile = cfg.backlog || backlogWhere(ROOT) || 'backlog.md';
const loopCmd = cfg.loop || 'node harness/bin/loop.mjs --once';
const triageCmd = cfg.triage === undefined ? 'node harness/bin/triage.mjs --write' : cfg.triage;
const prCmd = cfg.pr || 'gh';
const cap = Number(cfg.monthlyCapUsd) > 0 ? Number(cfg.monthlyCapUsd) : 20;

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const ok = (...a) => { try { git(...a); return true; } catch { return false; } };
if (!ok('rev-parse', '--git-dir')) die('not a git repository');

// The kill switches, checked before anything changes.
if (cfg.paused === true || autonomy.paused === true) stop(`paused (${cfg.paused === true ? 'harness/autofix.json' : 'harness/autonomy.json'} → paused: true); nothing started`, { outcome: 'paused' });

// This month's spend, from the loop's own commits on every branch the clone has.
function spentThisMonth() {
  const d = new Date();
  const since = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01T00:00:00Z`;
  let out = '';
  try { out = git('log', '--all', `--since=${since}`, '--format=%H%n%B%n--end--'); } catch { return { usd: 0, runs: 0 }; }
  const seen = new Set();
  let usd = 0, runs = 0;
  for (const block of out.split('--end--')) {
    const lines = block.trim().split('\n');
    const sha = lines[0];
    if (!sha || seen.has(sha) || !/^loop: \S+ (done|parked)/.test(lines[1] || '')) continue;
    seen.add(sha); runs++;
    const m = block.match(/^spend: \$([\d.]+)/m);
    if (m) usd += Number(m[1]);
  }
  return { usd: Math.round(usd * 100) / 100, runs };
}

// The backlog's E- items, each with whether it can be taken and why not.
function items() {
  const f = path.join(ROOT, backlogFile);
  if (!existsSync(f)) die(`no backlog at ${backlogFile}: set "backlog" in harness/autofix.json`);
  const text = readFileSync(f, 'utf8');
  const out = [];
  const parts = text.split(/^(?=## )/m);
  for (const p of parts) {
    const h = p.match(/^## \[( |x)\] (E-[\w-]+)\.\s*(.*)$/m);
    if (!h) continue;
    const field = (k) => (p.match(new RegExp(`^- \\*\\*${k}\\*\\*:\\s*(.*)$`, 'mi')) || [])[1];
    const why = [];
    if (h[1] === 'x') why.push('done');
    const who = (field('who') || '').trim();
    if (who !== 'a session') why.push(`who is '${who || 'nobody'}'`);
    if (field('parked')) why.push('parked');
    if (field('no-fly')) why.push(`no-fly: ${field('no-fly').trim()}, needs a person`);
    out.push({ id: h[2], title: h[3].trim(), why });
  }
  return out;
}
const onRemote = (id) => { try { return git('ls-remote', '--heads', remote, `refs/heads/fix/${id}`).length > 0; } catch { return false; } };

const spend = spentThisMonth();
say(`spend this month: $${spend.usd.toFixed(2)} over ${spend.runs} loop run${spend.runs === 1 ? '' : 's'} (cap $${cap})`);

if (!RUN) {
  const list = items();
  if (!list.length) say('no E- items in the backlog');
  let first = null;
  for (const it of list) {
    const why = [...it.why];
    if (!why.length && onRemote(it.id)) why.push(`fix/${it.id} is already on ${remote}: a pull request waits for a person`);
    if (why.length) say(`skip ${it.id}: ${why.join('; ')}`);
    else { say(`${first ? 'next' : 'pick'} ${it.id}: ${it.title}`); first ??= it; }
  }
  if (spend.usd >= cap) say(`cap reached: --run would start nothing until next month, or until a person raises monthlyCapUsd`);
  say(`dry run: nothing changed${triageCmd ? ` (--run runs triage first: ${triageCmd})` : ''}`);
  process.exit(0);
}

// --run
if (spend.usd >= cap) stop(`cap reached: $${spend.usd.toFixed(2)} of $${cap} this month; nothing started. A person raises monthlyCapUsd or waits for next month`, { outcome: 'cap', spentUsd: spend.usd, capUsd: cap });
const dirty = git('status', '--porcelain', '--untracked-files=normal');
if (dirty) die(`the tree isn't clean:\n${dirty}\nautofix starts only from a clean checkout`);
if (!ok('rev-parse', '--verify', `${base}^{commit}`)) {
  if (ok('rev-parse', '--verify', `${remote}/${base}^{commit}`)) git('branch', base, `${remote}/${base}`);
  else die(`no branch ${base} here or on ${remote}`);
}
const work = `fix/run-${Date.now()}`;
git('checkout', '-q', '-b', work, base);
const back = () => { try { git('checkout', '-q', base); git('branch', '-D', work); } catch { /* already moved */ } };

// Triage first, so a new error is filed before picking. What it files is committed on this branch
// and reaches the base only through the pull request.
let filed = false;
if (triageCmd) {
  const t = spawnSync(triageCmd, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: 10 * 60e3 });
  if (t.status !== 0) { back(); die(`triage failed (exit ${t.status}): ${`${t.stdout}${t.stderr}`.trim().split('\n').slice(-3).join(' / ')}`); }
  if (git('status', '--porcelain')) { git('add', '-A', '--', backlogFile); if (git('diff', '--cached', '--name-only')) { git('commit', '-q', '-m', 'triage: errors filed by autofix'); filed = true; } }
  const left = git('status', '--porcelain', '--untracked-files=normal');
  if (left) { back(); die(`triage changed more than ${backlogFile}, so the loop can't start from a clean tree:\n${left}`); }
}
const pick = items().find((it) => !it.why.length && !onRemote(it.id));
if (!pick) {
  if (!filed) { back(); stop('nothing to fix: no open E- item a session may take, or each has a pull request waiting', { outcome: 'nothing' }); }
  // Triage filed errors, none for a session (no-fly, or waiting): they still reach a person.
  const branch = `fix/filed-${git('rev-parse', '--short', 'HEAD')}`;
  git('branch', '-m', branch);
  git('push', '-q', remote, branch);
  const prOut = openPr(branch, 'autofix: errors filed that need a person', 'Triage filed new errors from production. None can be fixed by a session (no-fly, or waiting on a person), so they are here for you to read and merge into the backlog.');
  stop(`filed errors for a person on ${branch}${prOut ? `: ${prOut}` : ''}`, { outcome: 'filed', branch, pr: prOut || null });
}

const branch = `fix/${pick.id}`;
git('branch', '-m', branch);
say(`taking ${pick.id}: ${pick.title} on ${branch}`);
const t0 = Date.now();
// The ticket's limit in minutes of agent time (H117): the CI job (autofix.yml, timeout-minutes: 120) and the 3 hours below
// would kill a long fix with nothing said; the loop parks it at this limit instead, and the job's rest is for the checks.
// The loop keeps the repo's own caps.minutesPerItem when that is lower.
const TICKET_MINUTES = 90;
const l = spawnSync(loopCmd, { cwd: ROOT, shell: true, encoding: 'utf8', env: { ...process.env, LOOP_BASE: branch, LOOP_ONLY: pick.id, LOOP_ITEM_MINUTES: String(TICKET_MINUTES) }, timeout: 3 * 60 * 60e3 });
const loopOut = `${l.stdout || ''}${l.stderr || ''}`.trim();
if (loopOut) console.log(loopOut.split('\n').map((x) => `  ${x}`).join('\n'));
const head = git('log', '-1', '--format=%s');
const body = git('log', '-1', '--format=%b');
const outcome = head === `loop: ${pick.id} done` ? 'fixed' : head === `loop: ${pick.id} parked` ? 'parked' : null;
if (l.status !== 0 || !outcome) {
  // Leave the evidence for a person: push what there is, and fail the job so it is seen.
  if (git('rev-list', '--count', `${base}..HEAD`) !== '0') { try { git('push', '-q', remote, branch); } catch { /* the red below says enough */ } }
  die(`the loop ${l.status !== 0 ? `exited ${l.status}` : `ended without a done or parked commit for ${pick.id} (last: "${head}")`}`, { item: pick.id, branch });
}
const usd = Number((body.match(/^spend: \$([\d.]+)/m) || [])[1]);
git('push', '-q', remote, branch);
const title = outcome === 'fixed' ? `autofix: ${pick.id} fixed, ${pick.title}`.slice(0, 120) : `autofix: ${pick.id} parked, needs a person`;
const prBody = [
  outcome === 'fixed'
    ? `An error from production, fixed by an agent session that CI started (Triggered fix). A test reproduces it and failed before the fix; the gates and the guard were green. **Read it before you merge: nothing merges on its own.**`
    : `An error from production that the loop could not fix within its caps, so it parked it. The reason is below. Re-scope the item, fix it by hand, or delete the parked line; merging records the park in the backlog so it isn't retried.`,
  '', `Item: \`${pick.id}\` in \`${backlogFile}\``, '', '```', body.trim(), '```',
].join('\n');
const prOut = openPr(branch, title, prBody);
record({ outcome, item: pick.id, branch, pr: prOut || null, spentUsd: Number.isFinite(usd) ? usd : null, minutes: Math.round((Date.now() - t0) / 6000) / 10 });
say(`${outcome === 'fixed' ? 'fixed' : 'parked'} ${pick.id}; ${prOut ? `pull request ${prOut}` : `branch ${branch} pushed, no pull request opened`}. A person merges`);
process.exit(0);

function openPr(br, ttl, bodyText) {
  if (prCmd === 'none') { say(`"pr" is none: ${br} is pushed; open the pull request by hand`); return ''; }
  const r = spawnSync(prCmd, ['pr', 'create', '--base', base, '--head', br, '--title', ttl, '--body', bodyText], { cwd: ROOT, encoding: 'utf8' });
  if (r.error || r.status !== 0) {
    say(`RED: could not open the pull request with ${prCmd} (${r.error ? r.error.code : `exit ${r.status}`}: ${`${r.stdout || ''}${r.stderr || ''}`.trim().split('\n').pop() || 'no output'}); ${br} is pushed`);
    record({ outcome: 'red', reason: 'pull request not opened', branch: br });
    process.exit(1);
  }
  return (r.stdout || '').trim().split('\n').pop();
}
