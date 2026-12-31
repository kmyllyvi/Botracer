// The installer app's logic (IN-9a), kept apart from HTTP so it can be tested without a port.
// Screens: design/installer/wireframes.html · flow: design/installer/FLOW.md · rules: docs/WIZARD.md.
//
// What it may write, and when (WIZARD rule "read-only until Install"):
//   - its own state, outside every repo: APP_HOME/projects.json and APP_HOME/setup/<id>.json
//   - Start fresh: the new empty folder and `git init` in it, when the owner presses Create
//   - Not under git: `git init`, when the owner presses it
//   - Confirm: <repo>/harness/choices.json, after harness/bin/modules.mjs --choices passes on it
//   - Home, Refresh: runs the repo's own harness/bin/measure.mjs, effort.mjs, dashboard.mjs (and weekly.mjs)
//     when the owner presses it; they write only their generated, git-ignored files in harness/dashboard/
//   - Install, when it ends: one line in <repo>/harness/time.jsonl, the owner's attended minutes (CONSOLE-2;
//     committed by the owner like any other change, never by the app)
// Nothing else in a repo, ever.
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findTool } from '../../template/harness/bin/ready.mjs';

// What a script is started with. In the Mac window process.execPath is Electron: `--check` runs the file as an app
// that never exits, and a child that drops ELECTRON_RUN_AS_NODE opens one more. So use the machine's own Node; only
// with none installed, Electron told to act as Node (nodeEnv).
let realNode = null;
export function nodeCmd({ electron = process.versions.electron, env } = {}) {
  if (!electron) return process.execPath;
  if (env) return findTool('node', env)?.path || process.execPath;
  return (realNode ||= findTool('node', process.env)?.path || process.execPath);
}
export const nodeEnv = () => ({ ...process.env, ELECTRON_RUN_AS_NODE: '1' });

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODULES = path.join(ROOT, 'plugin', 'modules');
const MODULES_CHECK = path.join(ROOT, 'harness', 'bin', 'modules.mjs');

export const appHome = () => process.env.BOTRACER_APP_HOME
  || path.join(homedir(), 'Library', 'Application Support', 'Botracer Installer');

export const expand = (p) => path.resolve(String(p || '').trim().replace(/^~(?=$|\/)/, homedir()));
export const tilde = (p) => (p === homedir() || p.startsWith(homedir() + path.sep) ? '~' + p.slice(homedir().length) : p);
const readJson = (f, d = null) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };
const writeJsonAtomic = (f, v) => { mkdirSync(path.dirname(f), { recursive: true }); const t = f + '.tmp'; writeFileSync(t, JSON.stringify(v, null, 2) + '\n'); renameSync(t, f); };
const git = (cwd, ...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' });
export const today = () => new Date().toISOString().slice(0, 10);

export function manifests() {
  return readdirSync(MODULES).sort()
    .filter((d) => existsSync(path.join(MODULES, d, 'module.json')))
    .map((d) => readJson(path.join(MODULES, d, 'module.json')));
}

// ── Folder check (S2b) ─────────────────────────────────────────────────────────
// Read-only. Says what the owner needs to decide before reading the repo.
export function checkFolder(input) {
  const p = expand(input);
  if (!existsSync(p)) return { path: tilde(p), exists: false };
  if (!statSync(p).isDirectory()) return { path: tilde(p), exists: true, dir: false };
  const out = { path: tilde(p), exists: true, dir: true };
  const inside = git(p, 'rev-parse', '--show-toplevel');
  out.git = inside.status === 0;
  if (out.git) {
    out.gitRoot = tilde(inside.stdout.trim());
    out.nested = realpathSync(inside.stdout.trim()) !== realpathSync(p); // realpath: /tmp is /private/tmp on macOS
    out.branch = git(p, 'branch', '--show-current').stdout.trim() || null;
    const remote = git(p, 'remote', 'get-url', 'origin');
    out.remote = remote.status === 0 ? (remote.stdout.trim().match(/(github|gitlab|bitbucket)\.\w+/)?.[0] || 'other host') : null;
    out.dirty = git(p, 'status', '--porcelain').stdout.split('\n').filter(Boolean).map((l) => l.slice(3));
    // Tracked plus untracked-but-not-ignored: a new repo with files and no commit isn't empty.
    out.files = git(p, 'ls-files', '--cached', '--others', '--exclude-standard').stdout.split('\n').filter(Boolean).length;
  } else {
    out.files = countFiles(p);
  }
  const has = (f) => existsSync(path.join(p, f));
  out.signals = ['package.json', 'tsconfig.json', 'pyproject.toml', 'requirements.txt', 'go.mod', 'Cargo.toml', 'Gemfile', 'pom.xml',
    'AGENTS.md', 'CLAUDE.md', '.cursor/rules', '.github/workflows'].filter(has);
  out.ci = has('.github/workflows');
  out.harness = has('harness/RUNBOOK.md') ? 'installed' : has('harness/choices.json') ? 'picked' : null;
  out.empty = out.files === 0;
  out.mode = out.empty ? 'greenfield' : 'brownfield';
  return out;
}
function countFiles(dir, limit = 5000) {
  let n = 0; const walk = (d) => { for (const f of readdirSync(d)) { if (n >= limit) return; if (f === '.git' || f === 'node_modules') continue; const q = path.join(d, f); if (statSync(q).isDirectory()) walk(q); else n++; } };
  walk(dir); return n;
}

// ── Start fresh (S2a) and git init (S2c) ──────────────────────────────────────
export function createProject(parent, name, { gitInit = true, makeParent = false } = {}) {
  const par = expand(parent);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(String(name || ''))) return { ok: false, error: 'Use letters, digits, dot, dash or underscore, starting with a letter or digit.' };
  if (existsSync(par) && !statSync(par).isDirectory()) return { ok: false, error: `${tilde(par)} is a file, not a folder.` };
  if (!existsSync(par) && !makeParent) return { ok: false, code: 'noParent', error: `${tilde(par)} doesn't exist yet.`, parent: tilde(par) };
  const p = path.join(par, name);
  if (existsSync(p)) return { ok: false, error: `${tilde(p)} already exists. Pick another name, or open it as an existing folder.` };
  mkdirSync(p, { recursive: true }); // recursive only reaches the parent when the owner said "create it too"
  if (gitInit) { const r = spawnSync('git', ['init', '-q', p], { encoding: 'utf8' }); if (r.status !== 0) return { ok: false, error: 'git init failed: ' + r.stderr.trim(), path: tilde(p) }; }
  remember(p, { name, mode: 'greenfield', stage: 'planned' });
  return { ok: true, path: tilde(p) };
}
export function gitInit(input) {
  const p = expand(input);
  if (!existsSync(p) || !statSync(p).isDirectory()) return { ok: false, error: 'No such folder.' };
  if (git(p, 'rev-parse', '--git-dir').status === 0) return { ok: false, error: 'Already under git.' };
  const r = spawnSync('git', ['init', '-q', p], { encoding: 'utf8' });
  return r.status === 0 ? { ok: true } : { ok: false, error: r.stderr.trim() };
}

// ── Recent projects and setup answers: app state, never in the repo ──────────
// A project's stage only moves forward: planned → picking → confirmed → installed.
const STAGES = ['planned', 'picking', 'confirmed', 'installed'];
const idOf = (p) => createHash('sha1').update(expand(p)).digest('hex').slice(0, 12);
const PROJECTS = () => path.join(appHome(), 'projects.json');
export function recent() {
  const list = readJson(PROJECTS(), []);
  return list.map((r) => ({ ...r, present: existsSync(expand(r.path)), harness: existsSync(expand(r.path)) ? checkFolder(r.path).harness : null }))
    .sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
}
// Where new projects probably go: the parent of the most recent one, else the home folder.
export function parentGuess() {
  const r = recent().find((x) => x.present);
  return r ? tilde(path.dirname(expand(r.path))) : tilde(homedir());
}
// A person's time in the repo's own record (CONSOLE-2): harness/time.jsonl, the file effort.mjs reads.
// No name is kept. Only where the harness is installed.
export function recordTime(repo, minutes, what, source) {
  if (!existsSync(path.join(repo, 'harness'))) return false;
  appendFileSync(path.join(repo, 'harness', 'time.jsonl'), `${JSON.stringify({ time: new Date().toISOString(), minutes, what, source })}\n`);
  return true;
}

export function remember(p, fields) {
  const list = readJson(PROJECTS(), []);
  const key = tilde(expand(p));
  const i = list.findIndex((r) => r.path === key);
  const row = { ...(i >= 0 ? list[i] : { path: key, name: path.basename(expand(p)) }), ...fields, updated: new Date().toISOString() };
  if (i >= 0) list[i] = row; else list.push(row);
  writeJsonAtomic(PROJECTS(), list);
  return row;
}
export const loadSetup = (p) => readJson(path.join(appHome(), 'setup', idOf(p) + '.json'), null);
export function saveSetup(p, setup) {
  writeJsonAtomic(path.join(appHome(), 'setup', idOf(p) + '.json'), { ...setup, path: tilde(expand(p)), saved: new Date().toISOString() });
  const cur = readJson(PROJECTS(), []).find((r) => r.path === tilde(expand(p)));
  remember(p, { stage: STAGES.indexOf(cur?.stage) > STAGES.indexOf('picking') ? cur.stage : 'picking', ...(setup.mode ? { mode: setup.mode } : {}) });
  return { ok: true };
}

// ── Setup answers → pre-ticks (S3a/S4 → S5) ───────────────────────────────────
// The setup keys, with the answers the page offers (design/installer/FLOW.md → Changed with the wireframes):
//   team: '1-2' | '3-5' | '6+' | 'idk'          level: 1 | 2 | 5 | 'idk'   (default 5, "run toward your goals",
//                                                autonomy.json level 4; 'idk' takes 5: H86. 3-4 not offered yet;
//                                                what 5 does beyond 2 is H90)
//   review: 'human' | 'agent' | 'idk'           talk: 'slack' | 'teams' | 'discord' | 'email' | 'none' | 'idk'
//   backlog: 'tool' | 'file' | 'both'           tracker: 'Sentry' | 'Rollbar' | 'GlitchTip' | 'another' | 'none'
//   unattended: 'yes' | 'no' | 'idk'            owner: a person's name   worst: one line
//   reviewBy: 'botracer' | 'claude-ship' | 'own'   who does the review (Q49; default botracer)
// Returns { on: [card ids], later: [card ids as backlog items], rows: [level-table rows that fire] }.
export function pretick(setup, folder = {}) {
  const s = setup || {};
  const rows = s.unattended === 'no' ? [] : ['F', 'G'];  // "I don't know" keeps Watch needed (the safe side)
  const on = new Set(['backlog', 'pm', 'dev', 'reviewer', 'kpis']);   // Essentials (MODULES.md: Recommended)
  if (rows.length) on.add('alerts');
  if (s.level === 'idk' || Number(s.level) >= 2) on.add('workflow');   // "I don't know" takes 5 (H86)
  if (s.tracker && s.tracker !== 'none') { on.add('alerts'); on.add('tracker'); }
  if (s.talk && !['none', 'idk'].includes(s.talk)) { on.add('alerts'); on.add('report'); }
  if (folder.ci) on.add('ci');
  const later = s.talk === 'slack' ? ['slack'] : [];
  return { on: [...on], later, rows };
}

// Connectable parts that aren't in the install yet: offered as a backlog item with written steps
// (Kimmo, 2026-11-24). QA's parts aren't built at all, so they stay "coming".
export const LATER_OK = [];   // every connectable part is built now (2026-12-02); kept for the next one

// ── The file Confirm writes (S6) ──────────────────────────────────────────────
// picks: { on: [ids], later: [ids], waivers: { id: {by, reason, revisit} } }
// The setup's default agent level: the app's 5, "run toward your goals" (harness/autonomy.json level 4).
// Kimmo, 2026-12-16: installs get "Same as Botracer" (H86).
export const DEFAULT_LEVEL = 5;
export function buildChoices({ mode, owner, setup = {}, picks, rows = [] }) {
  const mods = manifests();
  const on = new Set(picks.on || []);
  const later = new Set((picks.later || []).filter((id) => LATER_OK.includes(id)));
  const waivers = picks.waivers || {};
  const core = mods.find((m) => m.floor);
  const coreOut = {};
  for (const c of core.cards) coreOut[c.id] = c.state === 'v1' ? { on: true, why: 'always' } : { on: false, notInV1: true };
  coreOut.safety = { off: 'on', checks: 'on', cases: 'on', status: 'on', replay: 'on', tripwire: 'on', approval: 'notInV1' };
  // "I don't know" answers take the default and are named under *what I set by default* (H86).
  const setByDefault = [];
  setup = { ...setup };
  if (setup.level === 'idk') { setup.level = DEFAULT_LEVEL; setByDefault.push('level'); }
  if (setup.review === 'idk') setByDefault.push('review');   // takes No (Kimmo, 2026-12-16)
  const modules = {};
  for (const m of mods.filter((x) => !x.floor)) {
    modules[m.id] = {};
    for (const c of m.cards) {
      if (c.state !== 'v1') { modules[m.id][c.id] = { on: false, notInV1: true, ...(later.has(c.id) ? { backlogItem: true } : {}) }; continue; }
      const e = { on: on.has(c.id) };
      const nr = (c.neededBy || []).filter((r) => rows.includes(r));
      if (nr.length) e.why = `design: row${nr.length > 1 ? 's' : ''} ${nr.join(' and ')}`;
      if (!e.on && waivers[c.id]) e.waiver = { by: String(waivers[c.id].by || '').trim(), reason: String(waivers[c.id].reason || '').trim(), revisit: waivers[c.id].revisit };
      if (c.id === 'workflow') { if (e.on) e.paused = true; else e.why = 'level 1: you hand items over yourself'; }
      if (c.id === 'reviewer' && e.on) {
        e.humanGate = setup.review === 'human';   // 'idk' takes No: no person in the loop by default (Kimmo, 2026-12-16)
        // Q49: the review is needed; who does it is the owner's pick. The loop reviews on its branch
        // before any PR exists, so with the workflow on our playbook is written whatever the pick.
        e.tool = (c.tools || []).some((t) => t.id === setup.reviewBy) ? setup.reviewBy : 'botracer';
        e.playbook = e.tool === 'botracer' || on.has('workflow');
        if (e.tool === 'claude-ship') e.reviewMd = true;
      }
      if (c.id === 'alerts' && e.on && setup.talk) e.route = setup.talk;
      if (c.id === 'tracker' && e.on && setup.tracker) e.tool = setup.tracker;
      if (c.id === 'backlog' && setup.backlog) e.where = setup.backlog;
      modules[m.id][c.id] = e;
    }
  }
  return {
    version: 2,
    mode,
    decidedBy: String(owner || '').trim(),
    decidedOn: today(),
    via: 'installer app (IN-9a)',
    setup: Object.fromEntries(Object.entries(setup).filter(([k]) => ['team', 'level', 'review', 'reviewBy', 'talk', 'backlog', 'tracker', 'unattended', 'stack', 'node', 'what', 'agents', 'worst'].includes(k))),
    setByDefault,
    core: coreOut,
    modules,
  };
}

// Blockers the page shows on Confirm; the server refuses to write while any is left.
export function blockers(choices, rows = []) {
  const b = [];
  if (!choices.decidedBy) b.push('Name the owner: a person, not an agent.');
  for (const m of manifests().filter((x) => !x.floor)) for (const c of m.cards) {
    const e = choices.modules?.[m.id]?.[c.id];
    if (!e || e.on || c.state !== 'v1') continue;
    if (c.needed || (c.neededBy || []).some((r) => rows.includes(r))) {
      const w = e.waiver;
      if (!w || !w.by || !w.reason || !/^\d{4}-\d{2}-\d{2}$/.test(w.revisit || '') || w.revisit <= today()) b.push(`${c.name} is needed: give a reason and a date after today to leave it out.`);
    }
  }
  return b;
}

// The same check the terminal picker's file goes through (IN-2), on a temp copy first.
export function checkChoices(choices) {
  const dir = mkdtempSync(path.join(tmpdir(), 'botracer-app-'));
  const f = path.join(dir, 'choices.json');
  writeFileSync(f, JSON.stringify(choices, null, 2) + '\n');
    const r = spawnSync(nodeCmd(), [MODULES_CHECK, '--choices', f], { encoding: 'utf8', env: nodeEnv() });
  rmSync(dir, { recursive: true, force: true });
  return { ok: r.status === 0, out: (r.stdout + r.stderr).trim() };
}

export const readChoices = (repo) => readJson(path.join(expand(repo), 'harness', 'choices.json'), null);
export function writeChoices(repo, choices, rows = []) {
  const p = expand(repo);
  if (!existsSync(p)) return { ok: false, out: 'No such folder.' };
  if (choices?.version !== 2) return { ok: false, out: 'Only choices.json version 2 is written.' };
  const b = blockers(choices, rows);
  if (b.length) return { ok: false, out: b.join('\n') };
  const r = checkChoices(choices);
  if (!r.ok) return r;
  writeJsonAtomic(path.join(p, 'harness', 'choices.json'), choices);
  remember(p, { stage: 'confirmed' });
  return { ok: true, out: r.out, file: 'harness/choices.json' };
}

// ── Which installer wrote the install (docs/UPDATE-CHANNEL.md) ──────────────────────────────────
// installer: the nearest release tag as git describes it (installer-v0.1, or installer-v0.1-28-g46a5b6b
// for a commit after it); rev: the commit, "+dirty" when tracked files had changes. An upgrade starts here.
export function installerVersion() {
  const git = (...a) => spawnSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' });
  const d = git('describe', '--tags', '--match', 'installer-v*');
  const rev = git('rev-parse', '--short', 'HEAD').stdout.trim() || 'unknown';
  const dirty = git('status', '--porcelain', '--untracked-files=no').stdout.trim() !== '';
  return { installer: d.status === 0 ? d.stdout.trim() : 'none', rev: dirty ? `${rev}+dirty` : rev, on: today() };
}
// Written into the repo's choices.json when the install starts; the rest of the file is the owner's.
export function stampInstalledWith(repo) {
  const f = path.join(expand(repo), 'harness', 'choices.json');
  const c = readJson(f, null);
  if (!c) return null;
  c.installedWith = installerVersion();
  writeJsonAtomic(f, c);
  return c.installedWith;
}

// ── Home (IN-9d S9, Q55) ───────────────────────────────────────────────────────
// An installed repo's harness as the app shows it, read from the files its own scripts generate
// (harness/dashboard/). The app keeps no copy: the repo is where the state lives.
const DASH = (repo, f) => path.join(repo, 'harness', 'dashboard', f);
export const HOME_PAGES = { dashboard: 'index.html', weekly: 'weekly.html' };
export function homeData(input) {
  const repo = expand(input);
  if (!existsSync(path.join(repo, 'harness', 'RUNBOOK.md'))) return { ok: false, error: 'No Botracer harness is installed here.' };
  const page = (f) => (existsSync(DASH(repo, f)) ? { file: `harness/dashboard/${f}`, at: statSync(DASH(repo, f)).mtime.toISOString() } : null);
  const measures = readJson(DASH(repo, 'measures.json'), null);
  return {
    ok: true, measures,
    pages: Object.fromEntries(Object.entries(HOME_PAGES).map(([k, f]) => [k, page(f)])),
    canRefresh: existsSync(path.join(repo, 'harness', 'bin', 'measure.mjs')),
  };
}
// The effort record is rebuilt only by Refresh, so the Overview would show days-old agent time. Remake
// just that one file in the background when it is older than maxAgeMs (effort.mjs takes ~7 s): the
// Overview answers at once from what is on disk, and the page asks again while this says it is running.
// Returns true while a rebuild for this repo is running.
const effortRuns = new Map();
export function freshEffort(input, maxAgeMs = 120e3) {
  const repo = expand(input);
  if (effortRuns.has(repo)) return true;
  const f = path.join(repo, 'harness', 'bin', 'effort.mjs');
  if (!existsSync(f)) return false;
  let age = Infinity; try { age = Date.now() - statSync(DASH(repo, 'effort.jsonl')).mtimeMs; } catch {}
  if (age <= maxAgeMs) return false;
  const done = () => effortRuns.delete(repo);
  try {
    const c = spawn(nodeCmd(), [f], { cwd: repo, stdio: 'ignore', timeout: 60e3, env: nodeEnv() });
    effortRuns.set(repo, c);
    c.on('exit', done); c.on('error', done);
  } catch { done(); return false; }
  return true;
}
// Runs the repo's own measuring scripts: what a person would run in a terminal (RUNBOOK).
export function refreshHome(input) {
  const repo = expand(input);
  const out = [];
  for (const s of ['measure.mjs', 'effort.mjs', 'dashboard.mjs', 'weekly.mjs']) {   // effort.mjs (CONSOLE-2) and weekly.mjs only where the install put them
    const f = path.join(repo, 'harness', 'bin', s);
    if (!existsSync(f)) { if (s === 'measure.mjs') return { ok: false, error: 'This harness has no harness/bin/measure.mjs.' }; continue; }
    const r = spawnSync(nodeCmd(), [f], { cwd: repo, encoding: 'utf8', timeout: 120e3, env: nodeEnv() });
    out.push(`${s}: ${(r.stdout + r.stderr).trim().split('\n').pop()}`);
    if (r.status !== 0) return { ok: false, error: `${s} failed`, out: out.join('\n') };
  }
  return { ok: true, out: out.join('\n'), ...homeData(repo) };
}
// One of the two generated pages, to show in the app. Only these two names, only from harness/dashboard/.
export function homePage(input, which) {
  const f = HOME_PAGES[which];
  if (!f) return null;
  const file = DASH(expand(input), f);
  return existsSync(file) ? readFileSync(file, 'utf8') : null;
}

// ── Workflows (Q57): the designer, served for one repo, and that repo's project file ──────────────
// project.botracer at the repo root holds every workflow design of the project, plus a pointer to the
// install (harness/choices.json stays where hooks, CI and the scripts read it; nothing is copied).
// The owner owns the file: upgrades never write in it. The designer reads it from the page it is
// served in (window.BOTRACER) and saves it back here, whole, through a temp file and a rename.
export const PROJECT_FILE = 'project.botracer';
export const PROJECT_FORMAT = 'botracer-project/1';
const DESIGNER_PAGE = path.join(ROOT, 'designer', 'index.html');
const hashOf = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
// Why a list of workflows can't be kept, or null. The designer keeps each workflow as its export
// shape plus `id` and `updatedAt`; the file is read back as-is, so ids must be there and unique.
function workflowsProblem(list) {
  if (!Array.isArray(list)) return 'It has no "workflows" list.';
  const seen = new Set();
  for (let i = 0; i < list.length; i++) {
    const w = list[i];
    if (!isObj(w) || typeof w.id !== 'string' || !w.id) return `Workflow ${i + 1} has no id.`;
    if (!Array.isArray(w.nodes) || !Array.isArray(w.conns)) return `Workflow ${i + 1} ("${w.name || w.id}") has no nodes or conns list.`;
    if (seen.has(w.id)) return `Two workflows share the id "${w.id}".`;
    seen.add(w.id);
  }
  return null;
}
// The project file as the designer needs it. A file that can't be read comes back with `broken` set
// and no workflows: the page then saves nothing, so a hand edit gone wrong is never written over.
// A private project file (private/<name>.botracer) holds client work: the designer shows it beside
// project.botracer and saves it back there, but only while git ignores it, so it is never committed
// or pushed (AGENTS: no client name in any file that is pushed). Kimmo, 2026-12-15.
const PRIVATE_FILE = /^private\/[A-Za-z0-9][A-Za-z0-9 ._-]*\.botracer$/;
export function projectFileOk(file) { return file === PROJECT_FILE || (typeof file === 'string' && PRIVATE_FILE.test(file)); }
function ignoredByGit(repo, file) {
  const inside = git(repo, 'rev-parse', '--is-inside-work-tree');
  if (inside.status !== 0) return true;   // no git here: nothing can be pushed
  return git(repo, 'check-ignore', '-q', '--', file).status === 0;
}
// The private project files of a repo, read; a file git doesn't ignore is left out (it would be pushed).
export function readPrivateProjects(input) {
  const repo = expand(input);
  const dir = path.join(repo, 'private');
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];
  return readdirSync(dir).filter((n) => n.endsWith('.botracer')).sort()
    .map((n) => `private/${n}`).filter((f) => PRIVATE_FILE.test(f) && ignoredByGit(repo, f))
    .map((f) => readProject(repo, f)).filter((p) => p.ok);
}
export function readProject(input, file = PROJECT_FILE) {
  const repo = expand(input);
  if (!existsSync(repo) || !statSync(repo).isDirectory()) return { ok: false, error: 'No such folder.' };
  if (!projectFileOk(file)) return { ok: false, error: `Not a project file: ${file}` };
  const f = path.join(repo, file);
  const name = file === PROJECT_FILE ? path.basename(repo) : path.basename(file, '.botracer');
  if (!existsSync(f)) return { ok: true, repo, file, name, exists: false, hash: 'none', workflows: [], services: {} };
  const text = readFileSync(f, 'utf8');
  const out = { ok: true, repo, file, name, exists: true, hash: hashOf(text), workflows: [], services: {} };
  let d;
  try { d = JSON.parse(text); } catch (e) { return { ...out, broken: `It isn't valid JSON: ${e.message}` }; }
  if (!isObj(d) || d.format !== PROJECT_FORMAT) return { ...out, broken: `Its format is ${JSON.stringify(isObj(d) ? d.format : undefined)}, not "${PROJECT_FORMAT}".` };
  const why = workflowsProblem(d.workflows);
  if (why) return { ...out, broken: why };
  return { ...out, name: typeof d.project === 'string' && d.project.trim() ? d.project.trim() : name, workflows: d.workflows, services: isObj(d.services) ? d.services : {} };
}
// Writes the whole file. `base` is the hash the page loaded; if the file changed on disk since (an
// agent, a git checkout), nothing is written unless the owner chose to keep theirs (`force`).
export function saveProject(input, { file = PROJECT_FILE, base, force = false, workflows, services, legend } = {}) {
  const repo = expand(input);
  const cur = readProject(repo, file);
  if (!cur.ok) return cur;
  if (file !== PROJECT_FILE && !ignoredByGit(repo, file)) return { ok: false, error: `Not saved: git doesn't ignore ${file}, so it would be pushed.` };
  const why = workflowsProblem(workflows);
  if (why) return { ok: false, error: `Not saved: ${why}` };
  if (!force && cur.hash !== base) return { ok: false, conflict: true, hash: cur.hash };
  const f = path.join(repo, file);
  const old = cur.exists && !cur.broken ? readJson(f, {}) : {};
  const choices = path.join('harness', 'choices.json');
  const doc = {
    format: PROJECT_FORMAT,
    project: typeof old.project === 'string' && old.project.trim() ? old.project : path.basename(repo),
    botracer: isObj(old.botracer) ? old.botracer : {
      install: existsSync(path.join(repo, choices)) ? choices : null,
      createdWith: installerVersion().installer,
    },
    legend: isObj(legend) ? legend : (isObj(old.legend) ? old.legend : undefined),
    services: isObj(services) ? services : {},
    workflows,
  };
  const text = JSON.stringify(doc, null, 2) + '\n';
  const t = f + '.tmp';
  writeFileSync(t, text);
  renameSync(t, f);
  return { ok: true, hash: hashOf(text), file };
}
// Commits project.botracer on the branch that is checked out, so a stash, reset or checkout can't drop
// the owner's designs (Kimmo, 2026-12-15: an import vanished when a sprint close stashed the file).
// Only that file, never --no-verify; nothing while git is mid-merge or mid-rebase, on a detached HEAD, or on
// develop, main or master.
const PROTECTED_BRANCHES = ['develop', 'main', 'master'];
export function commitProject(input) {
  const repo = expand(input);
  if (git(repo, 'rev-parse', '--is-inside-work-tree').status !== 0) return { ok: true, committed: false, why: 'not a git repository' };
  const branch = git(repo, 'symbolic-ref', '-q', '--short', 'HEAD');
  if (branch.status !== 0) return { ok: true, committed: false, why: 'detached HEAD' };
  // develop, main and master take only a person's merge (AGENTS); there the file is saved, not committed.
  if (PROTECTED_BRANCHES.includes(branch.stdout.trim())) return { ok: true, committed: false, why: `${branch.stdout.trim()} takes only a person's merge` };
  const busy = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply']
    .some((n) => existsSync(path.resolve(repo, git(repo, 'rev-parse', '--git-path', n).stdout.trim())));
  if (busy) return { ok: true, committed: false, why: 'git is in the middle of a merge or rebase' };
  if (!git(repo, 'status', '--porcelain', '--', PROJECT_FILE).stdout.trim()) return { ok: true, committed: false, why: 'nothing changed' };
  const a = git(repo, 'add', '--', PROJECT_FILE);
  if (a.status !== 0) return { ok: false, error: (a.stderr || a.stdout).trim() };
  const c = git(repo, 'commit', '-q', '-m', 'Workflows: designer edits', '--', PROJECT_FILE);
  return c.status === 0 ? { ok: true, committed: true } : { ok: false, error: (c.stderr || c.stdout).trim() || 'git commit failed' };
}
// The designer page with the project in it, so the page boots without waiting for the server.
export function designerPage(input) {
  const p = readProject(input);
  if (!p.ok) return null;
  const privates = readPrivateProjects(p.repo).map((q) => ({ file: q.file, name: q.name, exists: q.exists, hash: q.hash, broken: q.broken || null, workflows: q.workflows, services: q.services }));
  const boot = { repo: p.repo, file: p.file, name: p.name, exists: p.exists, hash: p.hash, broken: p.broken || null, workflows: p.workflows, services: p.services, privates };
  const tag = `<script>window.BOTRACER=${JSON.stringify(boot).replace(/</g, '\\u003c')};</script>`;
  const html = readFileSync(DESIGNER_PAGE, 'utf8');
  return html.startsWith('<meta charset="utf-8">') ? html.replace('<meta charset="utf-8">', (m) => `${m}\n${tag}`) : tag + html;
}

// ── Look around (Q58) ─────────────────────────────────────────────────────────
// The whole offer with no folder: the parts (the board's manifests) and the routes, from the same
// map.json the component map and the installed dashboard read, so neither can drift. Writes nothing.
export const ROUTES_FIRST = ['idea', 'error', 'release'];   // Kimmo, 2026-11-30: these three first
export function lookAround() {
  const map = readJson(path.join(ROOT, 'template', 'harness', 'dashboard', 'map.json'), null);
  if (!map) return { ok: false, error: 'template/harness/dashboard/map.json is missing.' };
  // name and short are the owner's words (the component map shows the same); title is the installer's name.
  const parts = Object.fromEntries(map.parts.map((p) => [p.id, { id: p.id, lane: p.lane, title: p.name || p.title, tech: p.title, short: p.short || p.plain,
    plain: p.plain, what: p.what, runs: p.runs || '', tells: p.tells || '', examples: p.examples || '', files: p.files || [], who: p.who || [], coming: p.version !== 'v1' }]));
  const rank = (j) => { const i = ROUTES_FIRST.indexOf(j.id); return i < 0 ? ROUTES_FIRST.length : i; };
  const routes = map.journeys
    .map((j, i) => ({ j, i })).sort((a, b) => rank(a.j) - rank(b.j) || a.i - b.i)
    .map(({ j }) => ({ id: j.id, name: j.name, summary: j.summary, first: ROUTES_FIRST.includes(j.id), coming: j.version !== 'v1',
      steps: j.steps.map(([from, to, label, text]) => ({ from, to, label, text })) }));
  return { ok: true, who: map.who, lanes: map.lanes, bottom: map.bottom || null, laneNotes: map.laneNotes || {}, parts, routes };
}
// The chat needs a folder to stand in; looking around there is no repo, so an empty one of its own.
export function lookDir() {
  const d = path.join(tmpdir(), 'botracer-look-around');
  mkdirSync(d, { recursive: true });
  return d;
}
