#!/usr/bin/env node
// The loop (INSTALL.md G11): a person decides what gets built, machines decide whether it's done.
// It never trusts the agent's own report. Shipped to installs as it is (Sprint 6, S6-1, Work W1);
// Node and git only.
//   node harness/bin/loop.mjs           a dry run: one `pick` / `skip` line per open item; changes nothing
//   node harness/bin/loop.mjs --once    builds the first pick
//   node harness/bin/loop.mjs --run     builds picks until caps.itemsPerRun, or caps.failuresInARow parks in a row
// Environment: LOOP_BASE=<branch> (the base for this run instead of autonomy.json → base),
//   LOOP_ONLY=<id> (that one item or nothing), LOOP_BACKLOG / LOOP_INTENT (file paths, else
//   harness/choices.json → backlog / intent, else backlog.md / intent.md),
//   LOOP_ITEM_MINUTES=<n> (a ticket limit for this run; the repo's own stands when it is lower: autofix, H117).
// Time limits (H117; Kimmo, 2026-12-28: "let's make build 60min cap", "180min for whole ticket then"):
//   caps.minutesPerItem is the whole ticket's agent time (test, building, reviews, fixes; not the checks or the push),
//   caps.minutesPerStep { implement, default } each agent step's. An autonomy.json with no minutesPerStep is from before
//   H117: its minutesPerItem stays the limit per step and the ticket has none.
// Settings: harness/autonomy.json (agent argv, base, paused, caps, review); CONFIRMERS from harness/bin/cases.mjs.
// Progress: one `progress <id>: <step>` line per step on stdout (Work, Q65, reads these), and in logs/loop.log.
// One item: branch loop/<id> → the agent writes the test only → the loop proves it red → the agent
// implements (any file, the harness included; guard.mjs names harness changes on the commit), up to
// caps.attemptsPerItem tries, each checked by guard.mjs (a red guard parks at once),
// the red tests, check.mjs and tripwire.mjs → commit → review, a gate: findings are fixed by the agent and
// reviewed again, up to caps.reviewRounds rounds; findings still standing go on an R card and the pull request
// waits for a person (Kimmo, 2026-12-15: "the review agent can block/approve and should and must") → fast-forward
// the base and mark the item [x], or `- **state**: testing` when its criteria name a live try (H110). Anything else parks it: back to the base, a `parked` line with the reason. Parking exits 0.
// The autonomy ladder (harness/autonomy.json → level; INSTALL.md Step 0; H90), each level adding to the one below:
//   1  a card is built only when a person or an agent by role (PM, Reviewer agent) confirmed it.
//   2  the PM agent confirms the next card: an unconfirmed card citing a goal the owner confirmed in intent.md is
//      put to the agent (LOOP_STEP confirm, its report ends `confirm: yes|no`); on yes the loop writes
//      `- **confirmed**: PM (agent), <date>` on the base and builds it, on no a `declined` line and it waits.
//   3  once the kind `item-confirm` is earned (earned.mjs --should-ask), a routine card is built with no
//      confirmation; a card with a **risk** line still gets the PM agent's.
//   4  with sprintClose on, `--run` plans a sprint when none is open (loop/sprints/NN/plan.md, confirmed by the PM
//      agent), builds its cards and closes it (review.md, the Reviewer agent's acceptance), all on the base.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { blockersOf, epicOf, epicOrder, epicsOf, fieldsOf, landedOn, liveTryOf, open as openBacklog, parse as parseBacklog, PARKED_LABEL } from './backlog.mjs';   // the backlog's one door (H13); blocker rule (H36)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const MODE = args.includes('--run') ? 'run' : args.includes('--once') ? 'once' : 'dry';
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const today = () => new Date().toISOString().slice(0, 10);

const auto = readJson('harness/autonomy.json') || {};
const LEVEL = Number.isFinite(Number(auto.level)) ? Number(auto.level) : 1;
const choices = readJson('harness/choices.json') || {};
const BACKLOG = process.env.LOOP_BACKLOG || choices.backlog || 'backlog.md';
// H14: with backlogHome "github" the cards are GitHub Issues (GH-<n>), read and written through the door; a card is
// confirmed when a person (not a bot) added its `confirmed` label, which the door reads from the issue's timeline.
const GITHUB = !process.env.LOOP_BACKLOG && choices.backlogHome === 'github';
const INTENT = process.env.LOOP_INTENT || choices.intent || 'intent.md';
const caps = { itemsPerRun: 3, attemptsPerItem: 3, failuresInARow: 2, reviewRounds: 2, ...(auto.caps || {}) };
// Minutes; 0 means no limit, as it always has.
const PER_STEP = caps.minutesPerStep && typeof caps.minutesPerStep === 'object' ? caps.minutesPerStep : null;
const stepMinutes = (step) => Number(PER_STEP ? PER_STEP[step] ?? PER_STEP.default ?? (step === 'implement' ? 60 : 30) : caps.minutesPerItem ?? 30) || Infinity;
const TICKET_MINUTES = Math.min(PER_STEP ? Number(caps.minutesPerItem ?? 180) || Infinity : Infinity, Number(process.env.LOOP_ITEM_MINUTES) || Infinity);
// LOOP_BASE and LOOP_ONLY are set for one repo (Work's build copy, autofix). A LOOP_BASE that names no branch here
// was set for another repo and leaked in (a test's loop run inside a loop's build, H14): the dry run ignores LOOP_ONLY
// then; a build still stops red on the missing base, below.
const leaked = () => !!process.env.LOOP_BASE && spawnSync('git', ['rev-parse', '--verify', '--quiet', process.env.LOOP_BASE], { cwd: ROOT, encoding: 'utf8' }).status !== 0;
const ONLY = process.env.LOOP_ONLY && !(MODE === 'dry' && leaked()) ? process.env.LOOP_ONLY : '';
// fullChecks: "develop" (Kimmo, 2026-12-14: "cut cut cut"): an attempt is judged by the guard and its own red tests;
// check.mjs and tripwire.mjs run on the way into develop (pre-push there, CI on its PRs), not here.
const FULL_HERE = auto.fullChecks !== 'develop';

const log = (s) => {
  try { mkdirSync(path.join(ROOT, 'logs'), { recursive: true }); appendFileSync(path.join(ROOT, 'logs/loop.log'), `${new Date().toISOString()} ${s}\n`); } catch { /* read-only: stdout only */ }
};
const say = (s) => { console.log(s); log(s); };
const progress = (id, step) => say(`progress ${id}: ${step}`);

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tryGit = (...a) => { const r = spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' }); return { ok: r.status === 0, out: `${r.stdout}${r.stderr}`.trim() }; };
// git status, stdout only: a tool's warning on stderr (xcrun, a sandbox) is not a changed file.
const porcelain = (...a) => { const r = spawnSync('git', ['status', '--porcelain', ...a], { cwd: ROOT, encoding: 'utf8' }); return (r.stdout || '').trim(); };
// The loop's own variables stay with the loop: a check or test that starts a loop of its own must not inherit them
// (LOOP_ONLY made a test's dry run skip every card, H14), nor node:test's NODE_TEST_CONTEXT (Work drops it too).
const childEnv = (env = {}) => ({ ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(LOOP_|NODE_TEST_CONTEXT$)/.test(k))), ...env });
const node = (file, a = [], env = {}) => {
  const r = spawnSync(process.execPath, [file, ...a], { cwd: ROOT, encoding: 'utf8', env: childEnv(env), timeout: 15 * 60000 });
  return { ok: r.status === 0, out: `${r.stdout}${r.stderr}`.trim() };
};
const tail = (s, n = 12) => s.split('\n').filter(Boolean).slice(-n).join('\n');

// ---- confirmers ---------------------------------------------------------------------------
let CONFIRMERS = [];
try {
  const f = path.join(ROOT, 'harness/bin/cases.mjs');
  if (existsSync(f)) CONFIRMERS = ((await import(pathToFileURL(f).href)).CONFIRMERS || []).map(String);
} catch { /* nobody confirms: nothing is picked */ }
// H85 (shipped by H90): an agent confirms by its role, as a whole word: "PM", "PM (agent)", "Reviewer agent";
// never "npm bot" or "development team". `owner` counts only the named people in CONFIRMERS (a goal is the owner's).
const ROLES = [/\bPM\b/, /\bReviewer agent\b/];
const confirmedBy = (value, { roles = true } = {}) => {
  const v = String(value || '').trim();
  if (!/\b\d{4}-\d{2}-\d{2}\b/.test(v) || /^not yet/i.test(v)) return false;
  if (CONFIRMERS.some((n) => n && v.toLowerCase().includes(n.toLowerCase()))) return true;
  return roles && ROLES.some((r) => r.test(v));
};

// ---- reading the backlog and intent -------------------------------------------------------

function readIntent() {
  const p = path.join(ROOT, INTENT);
  if (!existsSync(p)) return {};
  const out = {}; const titles = {}; let cur = null;
  for (const l of readFileSync(p, 'utf8').split('\n')) {
    const h = l.match(/^#{1,6}\s+(I\d+)\b\.?\s*(.*)$/);
    if (h) { cur = h[1]; out[cur] = []; titles[cur] = h[2].trim(); continue; }
    if (/^#{1,6}\s/.test(l)) { cur = null; continue; }
    if (cur) out[cur].push(l);
  }
  return Object.fromEntries(Object.entries(out).map(([k, ls]) => [k, { title: titles[k] || '', text: ls.join('\n').trim(), confirmed: confirmedBy(fieldsOf(ls).confirmed), owner: confirmedBy(fieldsOf(ls).confirmed, { roles: false }) }]));
}

function readBacklog() {
  // An open issue whose `loop: GH-<n> done` commit is on this branch is built: done here, as a [x] on a branch is.
  if (GITHUB) { const built = landedOn(ROOT); return { lines: [], items: openBacklog(ROOT, choices).list().map((i) => (!i.done && built.has(i.id) ? { ...i, done: true } : i)) }; }
  const p = path.join(ROOT, BACKLOG);
  return existsSync(p) ? parseBacklog(readFileSync(p, 'utf8')) : { lines: [], items: [] };
}

// The cards a line names (H12, E3-1, …).
const cardsIn = (v) => [...String(v || '').matchAll(/\b([A-Z]+\d+(?:-\d+)?)\b/g)].map((m) => m[1]);

function judge(it, intent, blockedBy = new Map(), openIds = new Set()) {
  // H110: its work is merged and only a live try is left, so there is nothing to build.
  if (it.testing) return { kind: '', reasons: ['in testing: merged, waits on a live try'], agentConfirm: false };
  const r = []; const f = it.fields;
  // H39: an order between cards is its own `- **after**: H14` line: the card waits until H14 is [x]. A card that
  // only waits its turn is still ready (sprint.mjs --check counts it so); before H39 the loop only ranked by it.
  // H116: a *needs* line waits the same way; it only ranked before, and the order on screen no longer does that for it.
  const waits = [...new Set([...cardsIn(f.after), ...cardsIn(f.needs)].filter((n) => n !== it.id && openIds.has(n)))];
  if (waits.length) r.push(`waits on ${waits.join(', ')}`);
  // A card whose *blocked by* names a card still open waits for it (Kimmo, 2026-12-12: "Blocked items should
  // just have 'Blocked' and no build button"). H36: also when an open card's *blocks* names it (blockersOf).
  const blockers = blockedBy.get(it.id) || [];
  if (blockers.length) r.push(`blocked by ${[...new Set(blockers)].join(', ')}`);
  const kind = it.id.startsWith('E-') ? 'E' : it.id[0] === 'E' ? 'X' : it.id[0]; // only triage's E-<fingerprint> skips confirmation
  if ((it.labels || []).includes('manual-only')) r.push('manual-only: a loop rule bars it; build it in a session (H37)');
  if (it.cancelled) r.push(`cancelled by ${it.cancelled.by}, ${it.cancelled.on}${it.cancelled.why ? ` (${it.cancelled.why.slice(0, 60)})` : ''}`);
  if (f.parked) r.push(`parked (${f.parked.slice(0, 60)})`);
  if (!/^(build|harden)\b/i.test(it.section)) r.push(`waits under ${it.section || 'no section'}`);
  else if (it.under && /^D\d/.test(it.under)) r.push(`waits under ${it.under}`);
  const who = (f.who || '').trim();
  if (who !== 'a session') r.push(`who is '${who || 'not set'}'`);
  if (f['no-fly']) r.push(`no-fly: ${f['no-fly']}, needs the owner`);
  // On GitHub, only someone with triage rights can label, and the door counts only a person's label.
  const ownConfirm = /^GH-\d+$/.test(it.id) ? !!it.confirmed : confirmedBy(f.confirmed);
  if (/untrusted/i.test(f.trust || '') && !ownConfirm) r.push('untrusted: not confirmed');
  if (kind === 'B') {
    const cite = it.title.match(/\((I\d+)\)/)?.[1];
    if (!cite) r.push('cites no intent entry');
    else if (!intent[cite]) r.push(`${cite} not in ${INTENT}`);
    else if (!intent[cite].confirmed) r.push(`${cite} not confirmed`);
  } else if (kind !== 'E' && !ownConfirm) r.push('nice-to-have: not confirmed');
  // Level 2 and up: the PM agent confirms a card that waits only on a confirmation, toward a goal the owner confirmed.
  let agentConfirm = false;
  const u = r.indexOf('nice-to-have: not confirmed');
  if (LEVEL >= 2 && u >= 0 && !GITHUB) {
    const goal = it.title.match(/\((I\d+)\)/)?.[1];
    if (f.declined) r[u] = `declined by ${f.declined.slice(0, 80)}`;
    else if (!goal) r[u] = 'nice-to-have: not confirmed; it cites no goal for the PM agent to confirm it toward';
    else if (!intent[goal]?.owner) r[u] = `nice-to-have: not confirmed; ${goal} is not a goal the owner confirmed`;
    else { r.splice(u, 1); agentConfirm = true; }
  }
  if (ONLY && it.id !== ONLY) r.push('LOOP_ONLY');
  return { kind, reasons: r, agentConfirm };
}

function plan() {
  const intent = readIntent(); const { lines, items } = readBacklog();
  const open = items.filter((it) => !it.done && /^(E-|[BHRE]\d|GH-\d)/.test(it.id));
  const blockedBy = blockersOf(items);
  const openIds = new Set(items.filter((it) => !it.done && !it.cancelled && !it.testing).map((it) => it.id));
  const judged = open.map((it) => ({ it, ...judge(it, intent, blockedBy, openIds) }));
  // H116: the order is the Backlog's, as the board shows it: triage's E-… errors first, then epic by epic (the list
  // under `# Epics`, then the unlisted ones), file order inside an epic. A person sets both by dragging in the Work
  // view. A card that waits is a skip, so what it waits on comes first without a rank of its own (H24, H34 had one).
  const order = epicOrder(items, epicsOf(lines));
  const rank = (j) => order.indexOf(epicOf(j.it));   // an error is in no epic: -1, before them all
  const picks = judged.filter((j) => !j.reasons.length).sort((a, b) => rank(a) - rank(b) || a.it.line - b.it.line);
  return { intent, picks, skips: judged.filter((j) => j.reasons.length) };
}

// ---- dry run -----------------------------------------------------------------------------
if (MODE === 'dry') {
  const { picks, skips } = plan();
  for (const p of picks) console.log(`pick ${p.it.id}: ${p.it.title}`);
  for (const s of skips) console.log(`skip ${s.it.id}: ${s.reasons.join('; ')}`);
  if (!picks.length) console.log('loop: nothing to build');
  if (auto.paused) console.log('loop: paused (harness/autonomy.json → paused: true); --once and --run do nothing');
  process.exit(0);
}

// ---- running -----------------------------------------------------------------------------
if (porcelain()) { say('loop: RED: the tree is not clean; commit or stash first'); process.exit(1); }
const BASE = process.env.LOOP_BASE || (auto.base && !/\s/.test(auto.base) ? auto.base : git('rev-parse', '--abbrev-ref', 'HEAD'));
if (!tryGit('rev-parse', '--verify', BASE).ok) { say(`loop: RED: base branch ${BASE} not found`); process.exit(1); }
if (!Array.isArray(auto.agent) || !auto.agent.length) { say('loop: RED: no agent in harness/autonomy.json → agent'); process.exit(1); }
// Triage, picking and building all happen on the base, whatever was checked out.
if (git('rev-parse', '--abbrev-ref', 'HEAD') !== BASE) {
  const co = tryGit('checkout', '-q', BASE);
  if (!co.ok) { say(`loop: RED: can't check out ${BASE}: ${co.out}`); process.exit(1); }
}
// The guard as it is now, before any agent runs: an agent that rewrites harness/bin/guard.mjs
// can't make its own check pass (the rewrite is still a protected-path finding).
const GUARD_SRC = existsSync(path.join(ROOT, 'harness/bin/guard.mjs')) ? readFileSync(path.join(ROOT, 'harness/bin/guard.mjs')) : null;
if (!GUARD_SRC) { say('loop: RED: harness/bin/guard.mjs missing; the loop never builds without its guard'); process.exit(1); }
const GUARD = path.join(mkdtempSync(path.join(tmpdir(), 'loop-guard-')), 'guard.mjs');
writeFileSync(GUARD, GUARD_SRC);
process.on('exit', () => rmSync(path.dirname(GUARD), { recursive: true, force: true }));
// H96: with frozen acceptance checks in the repo, the builder must not be able to read them. The pre-flight
// confirms the agent tool denies it (a Read deny in its settings) and refuses the run when it doesn't or can't tell.
if (existsSync(path.join(ROOT, 'harness/acceptance')) && existsSync(path.join(ROOT, 'harness/bin/acceptance.mjs'))) {
  const pf = node(path.join(ROOT, 'harness/bin/acceptance.mjs'), ['--preflight']);
  if (!pf.ok) { say(`loop: RED: ${tail(pf.out, 3)}`); process.exit(1); }
  say(pf.out);
}

const isTestFile = (f) => /(^|\/)[^/]+\.(test|spec)\.[cm]?[jt]sx?$/.test(f);
const changedFiles = () => porcelain('-uall').split('\n').filter(Boolean)
  .map((l) => ({ status: l.slice(0, 2).trim(), file: l.slice(3).replace(/^.* -> /, '') }));
const sha1 = (f) => createHash('sha1').update(readFileSync(path.join(ROOT, f))).digest('hex');
const runTests = (files) => {
  const r = spawnSync(process.execPath, ['--test', ...files], { cwd: ROOT, encoding: 'utf8', env: childEnv(), timeout: 10 * 60000 });
  return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` };
};

// H95 (intake #30): the agent gets no environment variable named like a secret, except the sign-ins it is meant to
// use (the Anthropic key, Claude Code's own token, gh's token). A secret in its environment is a secret it can print
// into its context, and one that has been in a context has to be rotated. Secrets live in the keychain or CI secrets.
const SECRET_ENV = /SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY|API_KEY|ACCESS_KEY|CREDENTIAL/i;
const SECRET_ENV_MEANT = new Set(['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'GH_TOKEN', 'GITHUB_TOKEN']);
const agentEnv = (env) => ({ ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !SECRET_ENV.test(k) || SECRET_ENV_MEANT.has(k))), ...env });

// `left`: the milliseconds the ticket still has; the step stops at its own limit or at that, whichever comes first.
// Timed on the clock spawnSync's timeout runs on, not the wall clock.
function callAgent(step, id, prompt, left = Infinity) {
  const [cmd, ...a] = auto.agent;
  const env = agentEnv({ LOOP_STEP: step, LOOP_ITEM: id });
  const own = stepMinutes(step) * 60000; const limit = Math.min(own, left); const at = performance.now();
  const r = spawnSync(cmd, [...a, prompt], { cwd: ROOT, encoding: 'utf8', env, ...(Number.isFinite(limit) ? { timeout: Math.max(1, Math.round(limit)) } : {}), maxBuffer: 64 * 1024 * 1024 });
  const ms = performance.now() - at;
  const raw = (r.stdout || '').trim();
  log(`agent ${step} ${id} exit ${r.status}${r.error ? ` (${r.error.code || r.error.message})` : ''}\n${raw}\n${(r.stderr || '').trim()}`);
  let report = raw; let spend = null;
  try {
    const o = JSON.parse(raw);
    if (o && typeof o.result === 'string') { report = o.result; if (typeof o.total_cost_usd === 'number') spend = o.total_cost_usd; }
  } catch { /* plain text */ }
  if (spend !== null) log(`spend ${step} ${id} $${spend.toFixed(4)}`);
  const timedOut = r.error?.code === 'ETIMEDOUT';
  return { ok: r.status === 0 && !r.error, timedOut, byTicket: timedOut && left <= own, ms, report: report.trim(), spend };
}

// Returns the id of the R card it made, if any (on GitHub that is the new issue's GH-<n>).
function editBacklog(id, addLines, { done = false, parked = false, rItem = null } = {}) {
  if (GITHUB) {
    // The same notes as a comment on the issue. A park also labels it `parked`, which the loop skips until a person
    // takes it off. Done does not close it: the issue closes when the pull request merges (Work's merge closes it,
    // and the done commit's "Closes" line does on the default branch); until then the done commit marks it built.
    // An R card is a new issue (proposed, never confirmed).
    const bl = openBacklog(ROOT, choices);
    const note = addLines.join('\n').replace(/^- /gm, '');
    if (note) bl.comment(id, done ? `${note}\nThis issue closes when its pull request merges.` : note);
    if (parked) bl.label(id, PARKED_LABEL);
    return rItem ? bl.create({ title: rItem[0].replace(/^#+\s+\[ \]\s+R\d+\.\s*/, ''), body: `${rItem.slice(1).join('\n')}\n`, labels: ['harden'] }) : null;
  }
  const { lines, items } = readBacklog();
  const it = items.find((x) => x.id === id);
  if (!it) return null;
  if (done) lines[it.line] = lines[it.line].replace(/\[( )\]/, '[x]');
  lines.splice(it.line + 1, 0, ...addLines);
  if (rItem) {
    let h = lines.findIndex((l) => /^#\s+harden\b/i.test(l));
    if (h < 0) { lines.push('', '# Harden'); h = lines.length - 1; }
    let end = h + 1; while (end < lines.length && !/^#\s/.test(lines[end])) end++;
    while (end > h + 1 && lines[end - 1].trim() === '') end--;
    lines.splice(end, 0, '', ...rItem);
  }
  writeFileSync(path.join(ROOT, BACKLOG), lines.join('\n'));
  return rItem ? (rItem[0].match(/\b(R\d+)\./) || [])[1] || null : null;
}

const statusRow = (what) => { const f = path.join(ROOT, 'harness/bin/status.mjs'); if (existsSync(f)) node(f, ['--record', what]); };
const commitOnBase = (subject, body) => {
  tryGit('add', '-A');
  // On GitHub the card's notes go to the issue, so the tree may hold nothing new; the commit is still made: the
  // `loop: <id> done` commit is what marks the card built until its pull request merges (landedOn in backlog.mjs).
  const r = spawnSync('git', ['commit', '-q', ...(GITHUB ? ['--allow-empty'] : []), '-F', '-'], { cwd: ROOT, input: `${subject}\n\n${body}\n`, encoding: 'utf8' });
  // Refused on the base: stop red rather than leave the backlog edit for the next commit to sweep up.
  if (r.status !== 0) { say(`loop: RED: the commit "${subject}" was refused on ${BASE}; the change is left in the tree for a person:\n${tail(`${r.stdout}${r.stderr}`, 5)}`); process.exit(1); }
  return true;
};

const contextOf = (it, intent) => {
  const cite = it.title.match(/\((I\d+)\)/)?.[1];
  return [`Item ${it.id}: ${it.title}`, it.body.join('\n').trim(),
    cite && intent[cite] ? `Intent ${cite}:\n${intent[cite].text}` : '',
    it.fields.error ? `Error to reproduce: ${it.fields.error}` : ''].filter(Boolean).join('\n\n');
};

function buildOne(p, intent, note = '') {
  const { it } = p; const id = it.id; const t0 = Date.now();
  let attempts = 0; const reports = []; let harnessNote = '';
  const minutes = () => ((Date.now() - t0) / 60000).toFixed(1);
  // Every agent step of this ticket: its name, how long it ran, what it cost (null: it didn't say, as a cut-off step can't).
  const steps = []; let ticketOut = false;
  const nameOf = (step) => (step === 'implement' ? 'building' : step);
  const agentStep = (step, prompt) => {
    const used = steps.reduce((a, s) => a + s.ms, 0);
    const c = callAgent(step, id, prompt, TICKET_MINUTES * 60000 - used);
    steps.push({ step, ms: c.ms, spend: c.spend });
    ticketOut = c.byTicket || used + c.ms >= TICKET_MINUTES * 60000;
    return { ...c, cutAt: !c.timedOut ? '' : c.byTicket ? `${(c.ms / 60000).toFixed(1)} min, when the ticket's ${TICKET_MINUTES} were used up` : `${stepMinutes(step)} min` };
  };
  const ticketLine = () => `the ticket's limit of ${TICKET_MINUTES} minutes of agent time was used up before its tests were green (minutes: ${steps.map((s) => `${nameOf(s.step)} ${(s.ms / 60000).toFixed(1)}`).join(', ')})`;
  const cuts = [];   // the building steps that were cut off, each as a line of the result
  const spendLine = () => {
    const unknown = steps.filter((s) => s.spend === null);
    if (unknown.length === steps.length) return 'spend: not reported';
    return `spend: $${steps.reduce((a, s) => a + (s.spend || 0), 0).toFixed(2)} over ${steps.length} calls${unknown.length ? `, the cost of ${unknown.length} of them unknown (${unknown.map((s) => nameOf(s.step)).join(', ')})` : ''}`;
  };
  const branch = `loop/${id}`;

  const park = (reason) => {
    progress(id, `parked: ${reason.split('\n')[0]}`);
    // Partial work is kept on a local parked/<id> branch (built with plumbing, so no hook runs and nothing lands on the base):
    // red code can't pass the push gates, so it can't ride the pull request, but it is no longer thrown away.
    let kept = '';
    if (git('rev-parse', 'HEAD') !== start || porcelain()) {
      tryGit('add', '-A');
      const c = spawnSync('git', ['commit-tree', git('write-tree'), '-p', 'HEAD', '-F', '-'], { cwd: ROOT, encoding: 'utf8', input: `loop: ${id}: parked work, red, not for merge\n` });
      const sha = (c.stdout || '').trim();
      if (c.status === 0 && sha && tryGit('branch', '-f', `parked/${id}`, sha).ok) {
        const files = git('diff', '--name-only', start, sha).split('\n').filter(Boolean);
        kept = `parked/${id} (${files.length} files: ${files.slice(0, 6).join(', ')}${files.length > 6 ? ', …' : ''})`;
      }
    }
    tryGit('reset', '-q', '--hard'); tryGit('clean', '-qfd'); tryGit('checkout', '-q', BASE); tryGit('branch', '-D', branch);
    editBacklog(id, [`- **parked**: ${today()}: ${reason.split('\n')[0]}${kept ? ` Partial work kept on ${kept}.` : ''}`], { parked: true });
    statusRow(`loop: ${id} parked`);
    commitOnBase(`loop: ${id} parked`, [reason, '', ...(kept ? [`kept: ${kept}`] : []), `attempts: ${attempts} of ${caps.attemptsPerItem}`, `minutes: ${minutes()}`, spendLine(), ...cuts, `reason: ${reason.split('\n')[0]}`].join('\n'));
    say(`loop: ${id} parked: ${reason}`);
    return false;
  };

  say(`loop: building ${id}: ${it.title} (base ${BASE})`);
  tryGit('branch', '-D', branch);
  const co = tryGit('checkout', '-q', '-b', branch, BASE);
  if (!co.ok) { say(`loop: RED: can't branch ${branch} from ${BASE}: ${co.out}`); return false; }
  const start = git('rev-parse', 'HEAD');
  const context = contextOf(it, intent);

  // 1. test first
  progress(id, 'writing the test');
  const t = agentStep('test', `${context}\n\nStep: write the test only. Add new test files that fail until the item is built. Name each one <name>.test.<ext> or <name>.spec.<ext> (ext: js, mjs, cjs, ts, mts, cts, jsx or tsx; in a Node project with no TypeScript use .test.mjs, run by node --test): the loop counts only files named so, even when the project keeps its other tests elsewhere. Write new test files only: change no other file.`);
  reports.push(`test: ${t.report}`);
  if (t.timedOut) return park(t.byTicket ? ticketLine() : `the test step ran past ${stepMinutes('test')} minutes`);
  const after = changedFiles();
  const tests = after.filter((c) => c.status === '??' && isTestFile(c.file)).map((c) => c.file);
  const other = after.filter((c) => !tests.includes(c.file)).map((c) => c.file);
  if (!tests.length) return park('the test step added no new test file');
  if (other.length) return park(`the test step changed more than new test files: ${other.slice(0, 5).join(', ')}`);
  const red = runTests(tests);
  if (red.ok) return park(`not red first: the new test passes before any code (${tests.join(', ')})`);
  const redArgs = tests.flatMap((f) => ['--red', `${f}:${sha1(f)}`]);
  progress(id, `test is red: ${tests.join(', ')}`);

  // 2-3. implement, checked by the loop itself each attempt
  // One line for the Work view: what failed, and the first error under it (Kimmo, 2026-12-14: a failed step says why).
  const whyOf = (t) => { const f = (t.split('\n').find((l) => /^\s*(not ok|✖|# fail|\w*Error|RED)/.test(l)) || '').trim(); return `${t.split('\n')[0].replace(/:$/, '')}${f ? ` (${f.slice(0, 200)})` : ''}`; };
  // Existing tests the card lets this change rewrite: `- **tests to change**: \`a.test.mjs\`, …` (a person's call).
  const tcLine = it.body.find((l) => /^- \*\*tests to change\*\*:/.test(l)) || '';
  const mayChange = [...tcLine.matchAll(/`([^`\s]+)`/g)].map((m) => m[1]).filter((f) => existsSync(path.join(ROOT, f)));
  const mayArgs = mayChange.flatMap((f) => ['--may-change', f]);
  let last = '';
  for (attempts = 1; attempts <= caps.attemptsPerItem; attempts++) {
    if (ticketOut) { attempts--; return park(`${ticketLine()}${last ? `\n\nThe last attempt failed:\n${last}` : ''}`); }
    progress(id, `building (attempt ${attempts} of ${caps.attemptsPerItem})`);
    const im = agentStep('implement', `${context}\n\nStep: implement. Make these tests pass: ${tests.join(', ')}. Any file may change, the harness included, but change no existing test${mayChange.length ? ` except these, which the card lets you rewrite to the new behaviour (never delete them): ${mayChange.join(', ')}` : ''} (add new ones), leave the red tests as they are, and write no **confirmed** line in the backlog: the loop never confirms its own work (the PM agent or a person does, in a session). If the red tests can only pass by changing an existing test (the two contradict), change nothing and end your report with one line: "needs a decision: <the new test> vs <the existing test>: <what each one wants>". If you change the checks or the harness, say why in your report; the commit names those files for the person who merges.${last ? `\n\nThe last attempt failed:\n${last}` : ''}`);
    reports.push(`implement ${attempts}: ${im.report}`);
    if (im.timedOut) cuts.push(`building was cut off at ${im.cutAt} (attempt ${attempts})`);
    // H76 (Kimmo, 2026-12-14): a new test that contradicts an existing one can't go green without a person; stop
    // now instead of spending the other attempts (H47 spent 71 minutes finding that out).
    const clash = (im.report.match(/^\s*needs a decision:\s*(.+)$/im) || [])[1];
    if (clash) return park(`needs your decision: the new test contradicts an existing one: ${clash.trim()}`);
    progress(id, 'checking');
    const g = node(GUARD, ['--base', start, ...redArgs, ...mayArgs], { GUARD_ROOT: ROOT });
    harnessNote = (g.out.match(/^note\s+harness changed: (.*)$/m) || [])[1] || '';
    if (!g.ok) return park(`guard: ${g.out.split('\n').filter((l) => l.startsWith('RED')).map((l) => l.replace(/^RED\s+/, '')).join('; ') || tail(g.out, 3)}`);
    const rt = runTests(tests);
    if (!rt.ok) { last = `the red tests are still red:\n${tail(rt.out)}`; progress(id, `failed: ${whyOf(last)}`); continue; }
    // Staged first, so the commit hook's check finds this same tree checked green and doesn't run it again (S7-2).
    tryGit('add', '-A');
    const chk = FULL_HERE && existsSync(path.join(ROOT, 'harness/bin/check.mjs')) ? node(path.join(ROOT, 'harness/bin/check.mjs')) : { ok: true };
    if (!chk.ok) { last = `check.mjs is red:\n${tail(chk.out)}`; progress(id, `failed: ${whyOf(last)}`); continue; }
    const tw = FULL_HERE && existsSync(path.join(ROOT, 'harness/bin/tripwire.mjs')) ? node(path.join(ROOT, 'harness/bin/tripwire.mjs')) : { ok: true };
    if (!tw.ok) { last = `tripwire.mjs is red:\n${tail(tw.out)}`; progress(id, `failed: ${whyOf(last)}`); continue; }
    last = '';
    if (im.timedOut) cuts[cuts.length - 1] = `building was cut off at ${im.cutAt}, its tests are green`;
    break;
  }
  if (last) { attempts = caps.attemptsPerItem;
    if (ticketOut) return park(`${ticketLine()}\n\nThe last attempt failed:\n${last}`);
    const fail = (last.split('\n').find((l) => /^\s*(not ok|✖|# fail|\w*Error)/.test(l)) || '').trim();
    const said = (reports[reports.length - 1] || '').replace(/^implement \d+: /, '').replace(/\s+/g, ' ').trim().slice(0, 400);
    return park(`still red after ${caps.attemptsPerItem} attempts: ${last.split('\n')[0].replace(/:$/, '')}${fail ? ` (${fail})` : ''}${cuts.length ? `; ${cuts.join('; ')}` : ''}. The agent's last report: ${said || 'none'}`); }

  // 4. commit on the branch, where the hook runs
  tryGit('add', '-A');
  const trim = (s) => s.slice(0, 1500);
  // The agent may have committed its own work (H75 run, 2026-12-14): then that commit is the change, and an
  // empty folder is not a refusal. Whatever is left uncommitted still gets the loop's commit.
  const leftover = !!porcelain();
  if (leftover || git('rev-parse', 'HEAD') === start) {
    const cm = spawnSync('git', ['commit', '-q', '-F', '-'], { cwd: ROOT, encoding: 'utf8', input: `loop: ${id}: ${it.title}\n\n${reports.map(trim).join('\n\n')}\n` });
    if (cm.status !== 0) return park(`the commit hook refused the change: ${tail(`${cm.stdout}${cm.stderr}`, 3)}`);
  }

  // 5. review, a gate (Kimmo, 2026-12-15: "if reviewer doesn't accept the loop should make the changes and call
  // review again until it's approved"; "the review agent can block/approve and should and must"). The reviewer
  // changes nothing; its findings go to the agent as a fix round, checked like an attempt, then reviewed again,
  // up to caps.reviewRounds rounds. A fix that breaks the red tests or the guard is thrown away and the rounds end.
  // Once the ticket's minutes are used up no further step starts: the last green commit lands, and without a
  // `findings: none` for that commit nothing reads as approved, so it waits for a person (H117).
  let reviewLine = 'review: not run (off)'; let rItem = null; let reviewReport = ''; let rounds = 0; let roundNote = '';
  let full = git('rev-parse', 'HEAD'); let sha = full.slice(0, 7);
  const backTo = (c) => { tryGit('reset', '-q', '--hard'); tryGit('clean', '-qfd'); tryGit('checkout', '-q', '-f', branch); tryGit('reset', '-q', '--hard', c); tryGit('clean', '-qfd'); };
  if (auto.review !== 'off') {
    for (;;) {
      if (ticketOut) { reviewLine = `review: not run (the ticket's ${TICKET_MINUTES} minutes were used up)`; reviewReport = ''; break; }
      progress(id, rounds ? `reviewing again (round ${rounds + 1})` : 'reviewing');
      const rv = agentStep('review', `${context}\n\nStep: review. Follow harness/playbooks/reviewer.md on \`git diff ${start}..HEAD\`, for this item and its done when. Change no file. End your report with one line: \`findings: none\` or \`findings: <n>\`.`);
      // A review changes nothing: back to the item's own commit, whatever it wrote, committed or not.
      if (changedFiles().length || tryGit('rev-parse', 'HEAD').out !== full || tryGit('rev-parse', '--abbrev-ref', 'HEAD').out !== branch) {
        backTo(full);
        say('loop: the review changed files or commits; thrown away (a review changes nothing)');
      }
      if (!rv.ok || rv.timedOut) { reviewLine = `review: not run (${rv.timedOut ? `cut off at ${rv.cutAt}` : 'agent failed'})`; reviewReport = ''; break; }
      reviewReport = rv.report;
      const fm = rv.report.match(/^\s*findings:\s*(none|\d+)\s*$/im);
      if (fm && fm[1].toLowerCase() === 'none') { reviewLine = 'review: findings none'; break; }
      if (rounds >= caps.reviewRounds) break;
      if (ticketOut) { roundNote = `no fix started: the ticket's ${TICKET_MINUTES} minutes were used up`; break; }
      // a fix round
      rounds++;
      progress(id, `fixing the review's findings (round ${rounds} of ${caps.reviewRounds})`);
      const fx = agentStep('fix', `${context}\n\nStep: fix the review's findings. The Reviewer agent reported:\n\n${rv.report}\n\nFix each finding that is a real problem in this change, with a test where one fits. The same rules as building: change no existing test${mayChange.length ? ` except ${mayChange.join(', ')}` : ''}, leave the red tests (${tests.join(', ')}) as they are, write no **confirmed** line. For a finding you can't fix by changing files (it needs a person, a decision or a run you can't make), change nothing for it and write one line: "cannot fix: <the finding>: <why>".`);
      reports.push(`review fix ${rounds}: ${fx.report}`);
      if (!fx.ok || fx.timedOut) { backTo(full); roundNote = `round ${rounds}: the fix step ${fx.timedOut ? `was cut off at ${fx.cutAt}` : 'failed'}`; break; }
      if (!changedFiles().length && git('rev-parse', 'HEAD') === full) { roundNote = `round ${rounds}: nothing the agent could fix by changing files`; break; }
      progress(id, 'checking');
      const g = node(GUARD, ['--base', start, ...redArgs, ...mayArgs], { GUARD_ROOT: ROOT });
      const rt = g.ok ? runTests(tests) : { ok: false };
      tryGit('add', '-A');
      const chk = g.ok && rt.ok && FULL_HERE && existsSync(path.join(ROOT, 'harness/bin/check.mjs')) ? node(path.join(ROOT, 'harness/bin/check.mjs')) : { ok: true };
      if (!g.ok || !rt.ok || !chk.ok) { backTo(full); roundNote = `round ${rounds}: the fix broke ${!g.ok ? 'the guard' : !rt.ok ? 'the item\'s tests' : 'check.mjs'}, so it was thrown away`; progress(id, `failed: ${roundNote}`); break; }
      if (porcelain()) {
        const cm = spawnSync('git', ['commit', '-q', '-F', '-'], { cwd: ROOT, encoding: 'utf8', input: `loop: ${id}: review fixes (round ${rounds})\n\n${trim(fx.report)}\n` });
        if (cm.status !== 0) { backTo(full); roundNote = `round ${rounds}: the commit hook refused the fix`; break; }
      }
      harnessNote = (g.out.match(/^note\s+harness changed: (.*)$/m) || [])[1] || harnessNote;
      full = git('rev-parse', 'HEAD'); sha = full.slice(0, 7);
    }
    if (reviewReport && reviewLine !== 'review: findings none') {
      const fm = reviewReport.match(/^\s*findings:\s*(none|\d+)\s*$/im);
      const { items } = readBacklog();
      const n = Math.max(0, ...items.filter((x) => /^R\d+$/.test(x.id)).map((x) => Number(x.id.slice(1)))) + 1;
      const lines = reviewReport.split('\n');
      const fIdx = lines.findIndex((l) => /^\s*findings:\s*(none|\d+)\s*$/i.test(l));
      const upto = fIdx < 0 ? lines.length : fIdx;
      const head = lines.findIndex((l, i) => i < upto && /^#+\s.*findings/i.test(l));
      const why = lines.slice(head < 0 ? 0 : head + 1, upto).join(' ').replace(/\s+/g, ' ').trim().slice(0, 600) || 'see the report';
      rItem = [`## [ ] R${n}. Review findings on ${id}`, `- **why**: ${why}`, `- **report**: the \`loop: ${id} done\` commit after ${sha}`,
        '- **done when**: each finding is fixed with a test, or struck out by a person as not a problem', '- **who**: a session'];
      reviewLine = `review: findings ${fm ? fm[1] : 'not counted'} (R${n})`;
    }
    if (rounds) reviewLine += `, after ${rounds} fix round${rounds > 1 ? 's' : ''}${roundNote ? ` (${roundNote})` : ''}`;
    else if (roundNote) reviewLine += ` (${roundNote})`;
  }

  // 6. land it
  progress(id, `landing on ${BASE}`);
  tryGit('checkout', '-q', BASE);
  const ff = tryGit('merge', '-q', '--ff-only', branch);
  if (!ff.ok) return park(`${BASE} moved while building; can't fast-forward: ${ff.out.split('\n')[0]}`);
  tryGit('branch', '-q', '-D', branch);
  // H110: a live try in its criteria can't be made here: the card stays [ ] in Testing until someone makes it. On
  // GitHub Issues there is no such state yet: the issue closes at the merge, as before.
  const toTry = GITHUB ? '' : liveTryOf((readBacklog().items.find((x) => x.id === id) || it).body);
  const rId = editBacklog(id, toTry ? ['- **state**: testing', `- **built**: ${today()}, by the loop (${sha})`] : [`- **done**: ${today()}, by the loop (${sha})`], { done: !toTry, rItem });
  // The findings card's real id: on GitHub the new issue's GH-<n>, not the R number the file would have used.
  if (rItem) reviewLine = rId ? reviewLine.replace(/\(R\d+\)/, `(${rId})`) : reviewLine.replace(/ \(R\d+\)/, ' (no findings card was made)');
  statusRow(`loop: ${id} landed on ${BASE}`);
  const gh = GITHUB && id.match(/^GH-(\d+)$/);
  commitOnBase(`loop: ${id} done`, [reviewReport ? `Review:\n${reviewReport.slice(0, 8000)}\n` : '',
    `attempts: ${attempts} of ${caps.attemptsPerItem}`, `minutes: ${minutes()}`, spendLine(), ...cuts, reviewLine, toTry ? `testing: ${toTry}` : '', note,
    harnessNote ? `harness: ${harnessNote}` : '',
    // On GitHub the issue closes when this commit reaches the default branch (a merge on any other base: Work closes it).
    gh ? `\nCloses ${choices.backlogRepo}#${gh[1]}` : ''].filter(Boolean).join('\n'));
  progress(id, 'done');
  say(`loop: ${id} done (${sha}), ${[reviewLine, ...cuts, ...(toTry ? [`in testing until tried: ${toTry}`] : [])].join('; ')}`);
  return true;
}

// ---- the ladder: the PM agent's confirmation (level 2+), earned (level 3+), sprints (level 4) ----
const EARNED = path.join(ROOT, 'harness/bin/earned.mjs');
const KIND = 'item-confirm';
const runId = (id) => String(id).replace(/[^\w.:/-]/g, '-');
// An agent step that must change nothing (confirm, plan, close): whatever it wrote is thrown away.
const tidyAfter = (step) => { if (porcelain() || tryGit('rev-parse', '--abbrev-ref', 'HEAD').out !== BASE) { tryGit('reset', '-q', '--hard'); tryGit('clean', '-qfd'); tryGit('checkout', '-q', '-f', BASE); say(`loop: the ${step} step changed files; thrown away (it changes nothing)`); } };
const answer = (report, key) => { const m = [...report.matchAll(new RegExp(`^\\s*${key}:\\s*(yes|no)\\b`, 'gim'))].at(-1); return m ? m[1].toLowerCase() : null; };
const firstLine = (report) => (report.split('\n').find((l) => l.trim() && !/^\s*confirm:/i.test(l)) || '').trim().slice(0, 160);

// Returns 'confirmed', 'skipped' (earned: build with no confirmation), 'declined' or 'failed'.
function confirmStep(p, intent) {
  const { it } = p; const id = it.id;
  if (LEVEL >= 3 && !(it.fields.risk || '').trim() && existsSync(EARNED)) {
    const e = node(EARNED, ['--should-ask', KIND, '--run', runId(id)]);
    if (e.ok && /^no$/m.test(e.out)) { progress(id, `no confirmation asked: ${KIND} is earned and this run is not sampled`); return 'skipped'; }
  }
  progress(id, 'the PM agent confirms it');
  const r = callAgent('confirm', id, `${contextOf(it, intent)}\n\nStep: confirm, as the PM agent (harness/playbooks/pm.md). Does this card serve the goal it cites as the owner wrote it, is it small and clear enough to build, and can its acceptance criteria be checked? Change no file. End your report with one line: \`confirm: yes\` or \`confirm: no\`.`);
  tidyAfter('confirm');
  const a = r.ok ? answer(r.report, 'confirm') : null;
  if (!a) { say(`loop: the PM agent gave no \`confirm: yes\` or \`confirm: no\` on ${id}${r.timedOut ? ' (timed out)' : r.ok ? '' : ' (the agent failed)'}; stopped`); return 'failed'; }
  if (LEVEL >= 2 && existsSync(EARNED)) node(EARNED, ['--record', KIND, runId(`${id}-${Date.now()}`), a === 'yes' ? 'as-is' : 'changed']);
  if (a === 'yes') {
    editBacklog(id, [`- **confirmed**: PM (agent), ${today()}`]);
    commitOnBase(`loop: ${id} confirmed by the PM agent`, `level ${LEVEL}: the PM agent confirmed it toward its goal.\n\n${r.report.slice(0, 4000)}`);
    say(`loop: ${id} confirmed by the PM agent`);
    return 'confirmed';
  }
  editBacklog(id, [`- **declined**: PM (agent), ${today()}: ${firstLine(r.report) || 'see the loop commit'}`]);
  commitOnBase(`loop: ${id} declined by the PM agent`, `level ${LEVEL}: the PM agent did not confirm it; it waits for a person or a rewrite.\n\n${r.report.slice(0, 4000)}`);
  say(`loop: ${id} declined by the PM agent: ${firstLine(r.report)}`);
  return 'declined';
}

const SPRINTS = 'loop/sprints';
const SPRINTING = MODE === 'run' && LEVEL >= 4 && auto.sprintClose !== 'off';
const cell = (s) => String(s).replace(/\|/g, '\\|');
const sprintDirs = () => (existsSync(path.join(ROOT, SPRINTS)) ? readdirSync(path.join(ROOT, SPRINTS)).filter((d) => /^\d+$/.test(d) && existsSync(path.join(ROOT, SPRINTS, d, 'plan.md'))).sort((a, b) => Number(a) - Number(b)) : []);
function openSprint() {
  const nn = sprintDirs().filter((d) => !existsSync(path.join(ROOT, SPRINTS, d, 'review.md'))).at(-1);
  if (!nn) return null;
  const md = readFileSync(path.join(ROOT, SPRINTS, nn, 'plan.md'), 'utf8');
  const items = md.slice(md.search(/^#{2,3}\s+items/im) >= 0 ? md.search(/^#{2,3}\s+items/im) : md.length);
  return { nn, ids: [...items.matchAll(/^\|\s*([A-Z][\w-]*\d)\s*\|/gm)].map((m) => m[1]) };
}
function planSprint(picks, intent) {
  const nn = String(Math.max(0, ...sprintDirs().map(Number)) + 1).padStart(2, '0');
  const chosen = picks.slice(0, caps.itemsPerRun);
  const goals = [...new Set(chosen.map((p) => p.it.title.match(/\((I\d+)\)/)?.[1]).filter(Boolean))];
  progress(`sprint ${nn}`, 'the PM agent plans it');
  const r = callAgent('plan', `sprint-${nn}`, `Step: plan sprint ${nn}, as the PM agent (harness/playbooks/pm.md). The loop proposes these cards, the Backlog's ready ones in its order:\n${chosen.map((p) => `- ${p.it.id}. ${p.it.title}`).join('\n')}\n\nGoals:\n${goals.map((g) => `${g}. ${intent[g]?.title || ''}`).join('\n') || 'none cited'}\n\nChange no file. Give the sprint goal in one line starting \`goal:\`, and end your report with one line: \`confirm: yes\` to confirm this plan or \`confirm: no\`.`);
  tidyAfter('plan');
  if (!r.ok || answer(r.report, 'confirm') !== 'yes') { say(`loop: the PM agent did not confirm a plan for sprint ${nn}${r.ok ? '' : ' (the agent failed)'}; stopped`); return null; }
  const goal = (r.report.match(/^\s*goal:\s*(.+)$/im) || [])[1]?.trim()
    || `Build ${chosen.length === 1 ? 'the next card' : `the next ${chosen.length} cards`} toward ${goals.map((g) => `${g}${intent[g]?.title ? ` (${intent[g].title})` : ''}`).join(', ') || 'the goals'}.`;
  const md = [`# Sprint ${nn} plan`, '',
    '> Planned by the loop at level 4 from the Backlog\'s ready cards; kanban, no dates: it closes when its items are done or parked.',
    `> **Confirmed** by the PM (agent), ${today()}. The owner reads it after and can undo it.`, '',
    '```', 'confirmedBy: PM (agent)', `confirmedOn: ${today()}`, `trigger: the loop (harness/autonomy.json level ${LEVEL})`, '```', '',
    '## Sprint goal', '', `**${cell(goal)}**`, '',
    '## Items', '', '| ID | Item | Who |', '|---|---|---|',
    ...chosen.map((p) => `| ${p.it.id} | **${cell(p.it.title)}** | ${cell(p.it.fields.who || 'a session')} |`), '',
    '## The PM agent\'s report', '', r.report.slice(0, 4000), ''].join('\n');
  mkdirSync(path.join(ROOT, SPRINTS, nn), { recursive: true });
  writeFileSync(path.join(ROOT, SPRINTS, nn, 'plan.md'), md);
  commitOnBase(`loop: sprint ${nn} planned`, `The PM agent confirmed the plan: ${chosen.map((p) => p.it.id).join(', ')}.`);
  say(`loop: sprint ${nn} planned: ${chosen.map((p) => p.it.id).join(', ')}`);
  return { nn, ids: chosen.map((p) => p.it.id) };
}
function closeSprint(sp) {
  const { items } = readBacklog();
  const rows = sp.ids.map((id) => {
    const it = items.find((x) => x.id === id);
    const state = !it ? 'not in the backlog' : it.done ? 'done' : it.cancelled ? 'cancelled' : it.testing ? 'in testing' : it.fields.parked ? 'parked' : it.fields.declined ? 'declined' : 'not started';
    return { id, title: it?.title || id, state, note: it?.fields.parked || it?.fields.declined || '' };
  });
  const done = rows.filter((x) => x.state === 'done').length;
  progress(`sprint ${sp.nn}`, 'the Reviewer agent accepts it');
  const r = callAgent('close', `sprint-${sp.nn}`, `Step: close sprint ${sp.nn}, as the Reviewer agent (harness/playbooks/sprint-close.md). Read ${SPRINTS}/${sp.nn}/plan.md and the items' states:\n${rows.map((x) => `- ${x.id}. ${x.title}: ${x.state}${x.note ? ` (${x.note.slice(0, 120)})` : ''}`).join('\n')}\n\nChange no file. Say whether each done item meets its acceptance criteria. End your report with one line: \`findings: none\` or \`findings: <n>\`.`);
  tidyAfter('close');
  const accepted = r.ok && /^\s*findings:\s*none\s*$/im.test(r.report);
  const md = [`# Sprint ${sp.nn} review`, '',
    `> Closed by the loop at level ${LEVEL}, ${today()}; ${accepted ? 'accepted by the Reviewer agent (findings: none)' : `not accepted by the Reviewer agent (${r.ok ? 'it has findings' : 'the agent failed'}): the findings wait for a person`}.`, '',
    '## Sprint goal', '', `**${done === rows.length ? 'Met.' : done ? 'Partly met.' : 'Not met.'}** ${done} of ${rows.length} items done.`, '',
    '## Items', '', '| ID | Item | State | Accepted |', '|---|---|---|---|',
    ...rows.map((x) => `| ${x.id} | ${cell(x.title)} | **${x.state}**${x.note ? `, ${cell(x.note.slice(0, 120))}` : ''} | ${x.state === 'done' && accepted ? `Reviewer agent, ${today()}` : 'no'} |`), '',
    '## The Reviewer agent\'s report', '', (r.report || 'none').slice(0, 4000), ''].join('\n');
  writeFileSync(path.join(ROOT, SPRINTS, sp.nn, 'review.md'), md);
  statusRow(`loop: sprint ${sp.nn} closed`);
  commitOnBase(`loop: sprint ${sp.nn} closed`, `${done} of ${rows.length} items done; ${accepted ? 'accepted by the Reviewer agent' : 'not accepted'}.`);
  say(`loop: sprint ${sp.nn} closed: ${done} of ${rows.length} done, ${accepted ? 'accepted by the Reviewer agent' : 'not accepted'}`);
}

let built = 0; let parksInARow = 0;
let sprint = SPRINTING ? openSprint() : null;
const sprintPicks = (picks) => (sprint ? picks.filter((p) => sprint.ids.includes(p.it.id)) : picks);
for (;;) {
  if (readJson('harness/autonomy.json')?.paused) { say('loop: paused (harness/autonomy.json → paused: true); nothing started'); break; }
  const tri = path.join(ROOT, 'harness/bin/triage.mjs');
  if (existsSync(tri)) {
    node(tri, ['--write']);
    if (porcelain()) commitOnBase('loop: triage filed new errors', 'triage.mjs --write, before picking');
  }
  const planned = plan(); const { intent } = planned; let { picks } = planned;
  if (SPRINTING) {
    if (sprint && !sprintPicks(picks).length) { closeSprint(sprint); sprint = null; }
    if (!sprint && picks.length) { sprint = planSprint(picks, intent); if (!sprint) break; }
    picks = sprintPicks(picks);
  }
  if (!picks.length) { say('loop: nothing to build'); break; }
  let note = '';
  if (picks[0].agentConfirm) {
    const c = confirmStep(picks[0], intent);
    if (c === 'failed') break;
    if (c !== 'skipped') continue;   // confirmed: picked again from the backlog as it is now; declined: it waits
    note = `confirmation: not asked (${KIND} earned, level ${LEVEL}; the run is logged as a sample)`;
  }
  const ok = buildOne(picks[0], intent, note);
  built++; parksInARow = ok ? 0 : parksInARow + 1;
  if (tryGit('rev-parse', '--abbrev-ref', 'HEAD').out !== BASE) { say('loop: RED: not back on the base branch'); process.exit(1); }
  const stop = MODE === 'once' || built >= caps.itemsPerRun || parksInARow >= caps.failuresInARow;
  if (stop && sprint && !sprintPicks(plan().picks).length) { closeSprint(sprint); sprint = null; }
  if (MODE === 'once' || built >= caps.itemsPerRun) break;
  if (parksInARow >= caps.failuresInARow) { say(`loop: stopped after ${parksInARow} parks in a row`); break; }
}
process.exit(0);
