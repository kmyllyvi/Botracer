#!/usr/bin/env node
// Ready to build? (Sprint 6, S6-2, Work Q65). Before the app's Build, and when Work opens: is every
// tool, sign-in, file and permission an unattended build needs actually there? No model call, no spend.
// Shipped to installs as it is; Node only. Botracer runs the same file.
//   node harness/bin/ready.mjs                 checks this checkout; one line per check
//   node harness/bin/ready.mjs --json          the same as one JSON object (the app reads this)
//   node harness/bin/ready.mjs --copy <dir>    also gets a fresh copy ready: carries the files, installs
//                                              dependencies, runs the checks there
//   node harness/bin/ready.mjs --write-allow   adds every command the playbooks name to the agent's allow
//                                              list (.claude/settings.json → permissions.allow); never removes (S6-3)
//   node harness/bin/ready.mjs --write-allow-all  adds a bare `Bash` rule: the agent may run every command, deny rules
//                                              still win (H44; the fix for "autonomous mode on, agent still asks")
//   node harness/bin/ready.mjs --write-secret-denies  adds the Read denies for secret files (.env*, *.pem, private keys)
//                                              to the agent's settings (H95; the fix for "agents may read secret files")
// What it checks, from harness/ready.json (every key optional; the defaults are shown):
//   tools: ["git", "node", "claude", "gh"]   found, also with the bare PATH of an app opened from Finder,
//                                            and signed in where that means something (claude, gh)
//   remote: "origin", base: autonomy.json → base   push access (a dry-run push), and on GitHub whether
//                                            the base is protected so only a named reviewer merges (warn)
//   carry: []                                git-ignored files the checks need; a fresh copy lacks them
//   install: ""                              the command that installs dependencies in a fresh copy
//   playbooks: ["harness/playbooks"], commands: []   what the agent must be allowed to run
//   connectors: []                           named, not yet checked (a headless session's view of a
//                                            connector is untried, WORK-SCREEN.md)
//   and (H44, full automation) that nothing stops a build at 90%: GitHub answers and this account may push, git has
//   an identity, the places a build writes are writable, the loop's tools run, and, when autonomy.json has the loop
//   on, the agent may run every command and its command line never waits for an answer.
// Exit 1 if anything is red. Each red line says what to do, in plain words.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.READY_ROOT
  ? path.resolve(process.env.READY_ROOT)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const readJson = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };

// ---- finding tools the way an app must ------------------------------------------------------
// An app opened from Finder gets PATH=/usr/bin:/bin:/usr/sbin:/sbin: no node, npm, claude or gh.
// So: the PATH we have, then the user's login shell, then the usual install folders.
const HOME = process.env.HOME || homedir();
const usualDirs = () => {
  const d = ['/opt/homebrew/bin', '/usr/local/bin', `${HOME}/.local/bin`, `${HOME}/.claude/local`, `${HOME}/.npm-global/bin`,
    `${HOME}/.volta/bin`, `${HOME}/.bun/bin`, `${HOME}/.asdf/shims`, `${HOME}/Library/pnpm`, `${HOME}/.fnm/aliases/default/bin`];
  const nvm = `${HOME}/.nvm/versions/node`;
  try { for (const v of readdirSync(nvm).sort().reverse()) d.push(path.join(nvm, v, 'bin')); } catch { /* no nvm */ }
  return d;
};
const isExe = (f) => { try { return statSync(f).isFile() && (statSync(f).mode & 0o111) !== 0; } catch { return false; } };
export function findTool(name, env = process.env) {
  for (const dir of (env.PATH || '').split(path.delimiter).filter(Boolean)) if (isExe(path.join(dir, name))) return { path: path.join(dir, name), via: 'PATH' };
  // READY_DIRS: folders the caller already knows (the app's own, a test's fakes), before guessing.
  for (const dir of (env.READY_DIRS || '').split(path.delimiter).filter(Boolean)) if (isExe(path.join(dir, name))) return { path: path.join(dir, name), via: dir };
  // The login shell: SHELL, or zsh when unset (a test sets SHELL to a path that isn't there to skip it).
  const shell = env.SHELL === undefined ? '/bin/zsh' : env.SHELL;
  if (shell && existsSync(shell) && /^[\w.-]+$/.test(name)) {
    const r = spawnSync(shell, ['-lc', `command -v ${name}`], { encoding: 'utf8', timeout: 10000, env: { HOME, USER: env.USER || '', SHELL: shell, PATH: '/usr/bin:/bin:/usr/sbin:/sbin' } });
    const p = (r.stdout || '').trim().split('\n').pop();
    if (r.status === 0 && p && path.isAbsolute(p) && isExe(p)) return { path: p, via: 'login shell' };
  }
  for (const dir of usualDirs()) if (isExe(path.join(dir, name))) return { path: path.join(dir, name), via: dir };
  return null;
}
// The PATH a child process needs: the folders of every tool found, then the bare system PATH.
export const pathFor = (found) => [...new Set([...Object.values(found).filter(Boolean).map((t) => path.dirname(t.path)), '/usr/bin', '/bin', '/usr/sbin', '/sbin'])].join(path.delimiter);

// ---- the allow list ------------------------------------------------------------------------
// Commands the playbooks name: `node <script>` and `npm test` / `npm run <x>` in backticks.
export function namedCommands(root, cfg) {
  // The test runner is always needed: a test-first agent runs a test file that doesn't exist yet.
  const out = new Set(cfg.commands || ['node --test']);
  // Only what can run here: a script file that exists, an npm script package.json has (playbooks also
  // name commands as examples, e.g. docchecks' `npm run x`).
  const scripts = readJson(path.join(root, 'package.json'))?.scripts || {};
  const real = (key) => {
    const n = key.match(/^node\s+(\S+)/); if (n) return existsSync(path.join(root, n[1]));
    const r = key.match(/^npm\s+(?:run\s+)?([\w:-]+)$/); return !!(r && scripts[r[1]]);
  };
  for (const dir of cfg.playbooks || ['harness/playbooks']) {
    const abs = path.join(root, dir);
    let files = [];
    try { files = statSync(abs).isDirectory() ? readdirSync(abs).filter((f) => f.endsWith('.md')).map((f) => path.join(abs, f)) : [abs]; } catch { continue; }
    for (const f of files) {
      for (const m of readFileSync(f, 'utf8').matchAll(/`((?:node|npm)\s[^`\n]+)`/g)) {
        const c = m[1].trim();
        if (/^node\s+--test\b/.test(c)) { out.add('node --test'); continue; }
        const key = c.match(/^node\s+(\S+\.m?[jt]s)\b/)?.[0] || c.match(/^npm\s+(test|run\s+[\w:-]+)/)?.[0];
        if (key && real(key)) out.add(key);
      }
    }
  }
  return [...out].sort();
}
const ruleToRx = (body) => {
  const b = body.replace(/:\*$/, ' *');
  return new RegExp(`^${b.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*').replace(/ \.\*$/, '( .*)?')}$`);
};
// Claude Code's project settings: allow and deny rules for Bash; a bare `Bash` allows every command;
// deny wins over allow; defaultMode bypassPermissions allows everything.
export function allowRules(root) {
  const rules = { allow: [], deny: [], all: false };
  for (const f of ['.claude/settings.json', '.claude/settings.local.json']) {
    const p = readJson(path.join(root, f))?.permissions || {};
    if (p.defaultMode === 'bypassPermissions') rules.all = true;
    for (const kind of ['allow', 'deny']) {
      for (const r of p[kind] || []) {
        if (String(r) === 'Bash' || String(r) === 'Bash(*)') { if (kind === 'allow') rules.all = true; else rules.deny.push('*'); continue; }
        const m = String(r).match(/^Bash\((.*)\)$/);
        if (m) rules[kind].push(m[1]);
      }
    }
  }
  return rules;
}
const permits = (cmd, rules) => !rules.deny.some((r) => ruleToRx(r).test(cmd)) && (rules.all || rules.allow.some((r) => ruleToRx(r).test(cmd)));
// Covered means with arguments too: the agent runs `node --test <file>`, `status.mjs --record "…"`.
export const allowed = (cmd, rules) => permits(cmd, rules) && permits(`${cmd} --some-argument`, rules);
const ruleFor = (cmd) => `Bash(${cmd}:*)`;

// ---- full automation (H44, S10-8): what stops a build at 90% ---------------------------------------
// Each line here answers "would an unattended build get stuck on this?": GitHub, git identity, writable
// places, tools that run, permissions, a command line that waits for a person.
const lastLine = (s) => String(s || '').trim().split('\n').filter(Boolean).pop() || 'no answer';
const AGENT_QUIET_MODES = ['acceptEdits', 'bypassPermissions', 'dontAsk'];
function fullAutomation({ root, env, run, add, found, pathEnv, remote, rules, auto, ghAuthOk }) {
  // 1. GitHub answers from here, and this account may push (so open a pull request and merge one)
  if (found.git && run(found.git.path, ['remote', 'get-url', remote]).status === 0) {
    // the raw configured address, not git's rewritten one: insteadOf rules would hide github.com
    const raw = run(found.git.path, ['config', '--get', `remote.${remote}.url`]).stdout.trim();
    const gh = raw.match(/github\.com[:/]([^/]+)\/(.+?)(\.git)?$/);
    if (!gh) add('green', 'github', `GitHub check not applicable: ${remote} is not a GitHub remote`);
    else if (found.gh && ghAuthOk) {
      const slug = `${gh[1]}/${gh[2]}`;
      const r = run(found.gh.path, ['api', `repos/${slug}`, '--jq', '.permissions.push'], { env: pathEnv, timeout: 60000 });
      if (r.status === 0 && r.stdout.trim() === 'true') add('green', 'github', `GitHub answers for ${slug} and this account may push, so a pull request can be opened (merging depends on the branch rules)`);
      else if (r.status === 0) add('red', 'github', `this GitHub account can't push to ${slug}, so no build can open or merge a pull request. Ask for write access to the repository, or sign in with an account that has it.`);
      else if (/x509|certificate|tls:/i.test(`${r.stderr}${r.stdout}`)) add('red', 'github', "GitHub CLI can't reach GitHub from here: its certificate check fails in the app's sandbox. Start the app with SSL_CERT_FILE=/etc/ssl/cert.pem set (the chat does this already).");
      else add('red', 'github', `GitHub CLI can't reach GitHub: ${lastLine(r.stderr || r.stdout)}. Check the network, then press Check again.`);
    }
  }
  // 2. git has a name to commit as
  if (found.git) {
    const name = run(found.git.path, ['config', 'user.name']).stdout.trim(), email = run(found.git.path, ['config', 'user.email']).stdout.trim();
    if (name && email) add('green', 'git:identity', `git commits as ${name} <${email}>`);
    else add('red', 'git:identity', 'git has no user.name and user.email, so a build can\'t commit. Run: git config user.name "Your Name" and git config user.email you@example.com');
  }
  // 3. the places a build writes: the repo's git folder (worktrees, branches), the temp folder, ~/.npm
  const home = env.HOME || HOME;
  // the common git dir: in a linked worktree `.git` is a file, and branches and worktrees are written to the main one
  const gd = found.git ? run(found.git.path, ['rev-parse', '--git-common-dir']).stdout.trim() : '';
  const places = [['the repo\'s .git folder', gd ? path.resolve(root, gd) : path.join(root, '.git')], ['the temp folder', env.TMPDIR || tmpdir()], ['~/.npm', existsSync(path.join(home, '.npm')) ? path.join(home, '.npm') : home]];
  const canWrite = (dir) => { try { const f = path.join(dir, `.ready-probe-${process.pid}`); writeFileSync(f, ''); rmSync(f); return true; } catch { return false; } };
  const cannot = places.filter(([, d]) => existsSync(d) && !canWrite(d)).map(([n, d]) => (n === '~/.npm' && d === home ? '~/.npm (its folder can\'t be created)' : n));
  if (!cannot.length) add('green', 'write', 'a build can write where it writes: the repo\'s .git folder, the temp folder, ~/.npm');
  else add('red', 'write', `a build can't write ${cannot.join(', ')}. Give this app write access there (sandbox or folder permissions), then press Check again.`);
  // 4. the loop's tools run, not only exist
  if (found.node) {
    const bad = [], parsed = [];
    const nv = run(found.node.path, ['--version'], { env: pathEnv });
    if (nv.status !== 0) bad.push('node');
    if (found.git && run(found.git.path, ['--version']).status !== 0) bad.push('git');
    for (const f of ['harness/bin/check.mjs', 'harness/bin/tripwire.mjs']) {
      if (!existsSync(path.join(root, f))) continue;
      const c = run(found.node.path, ['--check', f], { env: pathEnv });
      if (c.status !== 0) bad.push(`${f} doesn't run (${lastLine(c.stderr)})`); else parsed.push(path.basename(f));
    }
    if (!bad.length) add('green', 'tools:run', `the loop's tools run (node ${nv.stdout.trim()}, git${parsed.length ? `, ${parsed.join(' and ')} parse` : ''})`);
    else add('red', 'tools:run', `the loop's tools don't run: ${bad.join('; ')}. Fix that, then press Check again.`);
  }
  // 5 and 6. permissions and the command line, when autonomy.json has the loop on
  // Claude Code's permission rules and modes only mean something for a claude agent; another command (a fake in a test, a
  // team's own wrapper) is not judged here.
  const agent = Array.isArray(auto.agent) ? auto.agent : null;
  const notClaude = agent && path.basename(String(agent[0])) !== 'claude' ? `the agent is ${path.basename(String(agent[0]))}, not Claude Code` : '';
  const off = notClaude || !Object.keys(auto).length ? 'no harness/autonomy.json' : auto.paused ? `the loop is paused: ${String(auto.pausedWhy || 'autonomy.json → paused').slice(0, 80)}` : !(auto.level >= 1) ? 'autonomy level 0' : '';
  if (off) {
    const why = notClaude || `autonomous mode is off (${off})`;
    add('green', 'permissions', `permissions: not applicable, ${why}`);
    add('green', 'gate', `no human gate: not applicable, ${why}`);
    return;
  }
  if (rules.all && permits('node --version', rules)) add('green', 'permissions', 'permissions: autonomous mode is on and the agent may run every command (the hard stops stay: a deny rule still wins)');
  else add('red', 'permissions', 'permissions: autonomous mode is on but the agent is not allowed every command, so a build can stop at a prompt nobody answers. Run node harness/bin/ready.mjs --write-allow-all.', { label: 'Allow every command (deny rules still win)', args: ['--write-allow-all'] });
  const a = agent;
  if (!a) { add('green', 'gate', 'no human gate: no agent command named in harness/autonomy.json, nothing to check'); return; }
  const eq = a.find((x) => x.startsWith('--permission-mode='));
  const mode = a.includes('--dangerously-skip-permissions') ? 'bypassPermissions' : eq ? eq.split('=')[1] : a.includes('--permission-mode') ? a[a.indexOf('--permission-mode') + 1] : '';
  const quiet = (a.includes('-p') || a.includes('--print')) && AGENT_QUIET_MODES.includes(mode);
  if (quiet) add('green', 'gate', `no human gate: nothing in autonomous mode waits for an answer (${a[0]} -p, permission mode ${mode})`);
  else add('red', 'gate', `no human gate: the agent command (${a.join(' ')}) would wait for an answer. It needs -p and a permission mode that doesn't ask (${AGENT_QUIET_MODES.join(', ')}) in harness/autonomy.json → agent.`);
  // Claude Code ignores a project's .claude/settings.json allow list in a folder nobody has trusted (it says so on stderr
  // only), and every Build copy is a new, untrusted folder. Naming the file with --settings loads it anyway, deny rules
  // included; --allowedTools on the command line does the same for what it names (found 2026-12-17, the real-agent sim).
  const sv = a.find((x) => x.startsWith('--settings=')) ? a.find((x) => x.startsWith('--settings=')).split('=')[1] : a.includes('--settings') ? a[a.indexOf('--settings') + 1] : '';
  const at = ['--allowedTools', '--allowed-tools'].map((f) => (a.includes(f) ? a[a.indexOf(f) + 1] : '')).join(',');
  if (sv || mode === 'bypassPermissions' || /(^|[,\s])Bash(\(\*\))?($|[,\s])/.test(at)) add('green', 'trust', `the allow list counts in every copy: ${sv ? `the agent command loads ${sv} with --settings` : mode === 'bypassPermissions' ? 'bypassPermissions' : '--allowedTools names Bash'}, so an untrusted folder doesn't drop it`);
  else add('red', 'trust', 'the allow list may not count: Claude Code ignores .claude/settings.json in a folder nobody has trusted, and every Build copy is a new folder. Add "--settings", ".claude/settings.json" to harness/autonomy.json → agent.');
}

// ---- secret files (H95, intake #30) ---------------------------------------------------------
// A secret that has been in an agent's context has to be rotated, so the settings the agent runs with deny Read of
// secret-shaped files. Claude Code's Read rules follow gitignore patterns: ** any depth, * within one folder, a
// pattern with no slash matches the name at any depth; ./ or / at the front is the project root.
export const SECRET_DENIES = ['Read(**/.env*)', 'Read(**/*.pem)', 'Read(**/*.key)', 'Read(**/id_rsa*)', 'Read(**/id_dsa*)', 'Read(**/id_ecdsa*)', 'Read(**/id_ed25519*)'];
const SECRET_PROBES = [['.env', '.env*'], ['.env.local', '.env*'], ['app/.env.production', '.env*'], ['certs/server.pem', '*.pem'], ['id_rsa', 'private keys (id_rsa)'], ['deploy/id_ed25519', 'private keys (id_ed25519)']];
export function readDenied(rule, file) {
  const m = /^Read\((.+)\)$/.exec(String(rule).trim());
  if (!m) return false;
  const p = m[1].replace(/^\.\//, '').replace(/^\/(?!\/)/, '');
  const rx = (g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '\u0000').replace(/\*\*/g, '\u0001').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/\u0000/g, '(?:.*/)?').replace(/\u0001/g, '.*')}$`);
  return p.includes('/') ? rx(p).test(file) : rx(p).test(path.basename(file));
}
// The settings file the agent runs with: the one autonomy.json's agent loads with --settings, else .claude/settings.json.
const agentSettings = (auto) => { const a = Array.isArray(auto.agent) ? auto.agent : []; const i = a.indexOf('--settings'); return i >= 0 && a[i + 1] && !path.isAbsolute(a[i + 1]) ? a[i + 1] : '.claude/settings.json'; };
function secretReads(root, auto, add) {
  const rel = agentSettings(auto);
  const s = readJson(path.join(root, rel));
  const deny = Array.isArray(s?.permissions?.deny) ? s.permissions.deny : [];
  const open = [...new Set(SECRET_PROBES.filter(([f]) => !deny.some((r) => readDenied(r, f))).map(([, what]) => what))];
  const fix = { label: 'Deny agents reading secret files', args: ['--write-secret-denies'] };
  if (!s) add('red', 'secrets', `agents may read secret files (.env*, *.pem, private keys): ${rel} is missing, so nothing denies it. Add the Read denies (${SECRET_DENIES.slice(0, 3).join(', ')} …) to ${rel} → permissions.deny.`, fix);
  else if (open.length) add('red', 'secrets', `agents may read secret files (.env*, *.pem, private keys): ${rel} → permissions.deny has no Read rule for ${open.join(', ')}. A secret read into an agent's context has to be rotated; add the Read denies to ${rel}.`, fix);
  else add('green', 'secrets', `agents can't read secret files: ${rel} denies Read of .env*, *.pem and private keys (id_rsa, id_ed25519)`);
}

// ---- a commit hook that checks only staged files (H97, intake #32) --------------------------------
// A pre-commit hook that runs on staged files only (lint-staged, `git diff --cached`) is fast, but it never
// sees the whole tree: the full check must then also run at push and in CI, or a break that spans files lands.
// ready.json → stagedHookWaived: "<why>" turns this off.
const STAGED_RX = /lint-staged|nano-staged|pretty-quick\s+--staged|git\s+diff\s+(?:[^\n]*\s)?--(?:cached|staged)|--staged\b/;
const FULL_RX = /check\.mjs|\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test|check|verify|ci)\b|\bmake\s+(?:test|check)\b|\bpytest\b|\bgo\s+test\b|\bcargo\s+test\b|\bnode\s+--test\b/;
const readText = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
function stagedOnlyHook({ root, run, add, found, cfg }) {
  if (cfg.stagedHookWaived) return;
  const hooksPath = found.git ? run(found.git.path, ['config', '--get', 'core.hooksPath']).stdout.trim() : '';
  const gd = found.git ? run(found.git.path, ['rev-parse', '--git-common-dir']).stdout.trim() : '';
  const dirs = [...new Set([hooksPath && path.resolve(root, hooksPath), '.husky', gd ? path.join(path.resolve(root, gd), 'hooks') : path.join(root, '.git', 'hooks')].filter(Boolean).map((d) => path.resolve(root, d)))];
  const hook = (name) => dirs.map((d) => readText(path.join(d, name))).join('\n');
  const preCommit = hook('pre-commit');
  if (!STAGED_RX.test(preCommit)) return;
  const pushOk = FULL_RX.test(hook('pre-push'));
  const ciFiles = [];
  const wf = path.join(root, '.github', 'workflows');
  try { for (const f of readdirSync(wf)) if (/\.ya?ml$/.test(f)) ciFiles.push(path.join(wf, f)); } catch { /* no GitHub workflows */ }
  for (const f of ['.gitlab-ci.yml', 'bitbucket-pipelines.yml', 'azure-pipelines.yml', '.circleci/config.yml']) ciFiles.push(path.join(root, f));
  const ciOk = ciFiles.some((f) => FULL_RX.test(readText(f)));
  if (pushOk && ciOk) { add('green', 'hook:staged', 'the commit hook checks only staged files, and the full check runs at push and in CI'); return; }
  const missing = [!pushOk && 'at push (a pre-push hook)', !ciOk && 'in CI (a workflow step)'].filter(Boolean).join(' or ');
  add('red', 'hook:staged', `the commit hook checks only staged files, and the full check doesn't run ${missing}, so a break across files can land unseen. Run the full check (e.g. node harness/bin/check.mjs) ${[!pushOk && 'in a pre-push hook', !ciOk && 'as a CI workflow step'].filter(Boolean).join(' and ')}.`);
}

// ---- the checks ----------------------------------------------------------------------------
export function checks(root = ROOT, { copy = '', env = process.env } = {}) {
  const cfg = readJson(path.join(root, 'harness/ready.json')) || {};
  const auto = readJson(path.join(root, 'harness/autonomy.json')) || {};
  const res = [];
  const add = (level, id, text, fix) => res.push({ level, id, text, ...(fix ? { fix } : {}) });   // fix: { label, args } a button can run as `node harness/bin/ready.mjs <args>`
  const run = (cmd, a, opts = {}) => spawnSync(cmd, a, { cwd: root, encoding: 'utf8', timeout: 30000, ...opts, env: { ...env, GIT_TERMINAL_PROMPT: '0', ...(opts.env || {}) } });

  // tools, and signed in
  const found = {};
  for (const t of cfg.tools || ['git', 'node', 'claude', 'gh']) {
    const f = findTool(t, env); found[t] = f;
    if (!f) { add('red', `tool:${t}`, `${t} is not installed, or not where an app can find it. Install it, then press Check again.`); continue; }
    add('green', `tool:${t}`, `${t} found (${f.path}${f.via === 'PATH' ? '' : `, via ${f.via}`})`);
  }
  const pathEnv = { PATH: pathFor(found) };
  if (found.claude) {
    const r = run(found.claude.path, ['auth', 'status', '--json'], { env: pathEnv });
    let o = null; try { o = JSON.parse(r.stdout); } catch { /* old CLI */ }
    if (o?.loggedIn === true) add('green', 'signin:claude', 'Claude Code is signed in');
    else if (o) add('red', 'signin:claude', 'Claude Code is not signed in. Open Terminal, run `claude`, and sign in.');
    else add('warn', 'signin:claude', 'could not tell whether Claude Code is signed in (no `claude auth status`); update Claude Code');
  }
  let ghAuthOk = false;
  if (found.gh) {
    const r = run(found.gh.path, ['auth', 'status'], { env: pathEnv });
    ghAuthOk = r.status === 0;
    if (r.status === 0) add('green', 'signin:gh', 'GitHub CLI is signed in');
    else add('red', 'signin:gh', 'GitHub CLI is not signed in, so no pull request can be opened. Run `gh auth login`.');
  }

  // push access, and who may merge
  const remote = cfg.remote || 'origin';
  const base = cfg.base || (auto.base && !/\s/.test(auto.base) ? auto.base : '');
  if (found.git) {
    const url = run(found.git.path, ['remote', 'get-url', remote]);
    if (url.status !== 0) add('red', 'push', `this repo has no remote called ${remote}, so a built branch can't be shared. Add one (git remote add ${remote} <url>).`);
    else {
      // --no-verify: the probe asks only whether the remote takes a push; the repo's own pre-push hook
      // would answer a different question. BatchMode: never wait on a password or host-key prompt.
      const p = run(found.git.path, ['push', '--dry-run', '--no-verify', '--porcelain', remote, 'HEAD:refs/heads/ready-check/probe'], { env: { ...pathEnv, GIT_SSH_COMMAND: 'ssh -o BatchMode=yes' }, timeout: 60000 });
      if (p.status === 0) add('green', 'push', `can push to ${remote} (${url.stdout.trim()})`);
      else add('red', 'push', `can't push to ${remote}: ${(p.stderr || p.stdout).trim().split('\n').filter(Boolean).pop() || 'no answer'}. Check your access to the repository.`);
      const gh = url.stdout.trim().match(/github\.com[:/]([^/]+)\/(.+?)(\.git)?$/);
      if (cfg.protectWaived) add('green', 'protect', `merge protection not required: ${cfg.protectWaived}`);
      else if (!gh) add('warn', 'protect', 'not a GitHub remote: who may merge is not checked');
      else if (!base) add('warn', 'protect', 'no base branch named (harness/ready.json → base): who may merge is not checked');
      else if (!found.gh) add('warn', 'protect', 'GitHub CLI not found: who may merge is not checked');
      else {
        // Classic branch protection, then rulesets (the newer way); either needing one approval counts.
        const repo = `repos/${gh[1]}/${gh[2]}`;
        const classic = run(found.gh.path, ['api', `${repo}/branches/${base}/protection`, '--jq', '.required_pull_request_reviews.required_approving_review_count'], { env: pathEnv });
        const rules = run(found.gh.path, ['api', `${repo}/rules/branches/${base}`, '--jq', '[.[] | select(.type == "pull_request") | .parameters.required_approving_review_count] | max // 0'], { env: pathEnv });
        const n = Math.max(classic.status === 0 ? Number(classic.stdout.trim()) || 0 : 0, rules.status === 0 ? Number(rules.stdout.trim()) || 0 : 0);
        if (n >= 1) add('green', 'protect', `${base} needs a reviewer's approval to merge (admins may still be able to bypass it; check on GitHub)`);
        else add('warn', 'protect', `${base} isn't protected by a required review (or this account can't see it): anyone with push access can merge. Finish setup: protect ${base} on GitHub.`);
      }
    }
  }

  // files the checks need that git doesn't carry
  const inside = (f) => !path.isAbsolute(f) && !path.normalize(f).startsWith('..');
  for (const f of cfg.carry || []) {
    if (!inside(f)) { add('red', `carry:${f}`, `${f} is outside the repo; harness/ready.json → carry takes paths inside it only`); continue; }
    if (existsSync(path.join(root, f))) add('green', `carry:${f}`, `${f} is here, and is carried into each copy`);
    else add('red', `carry:${f}`, `${f} is missing: the checks need it and git doesn't carry it. Restore it from where the team keeps it.`);
  }
  // A file carried into a copy must be git-ignored there, or the copy isn't clean and the loop won't
  // start (loop.mjs: "the tree is not clean"). The same for project settings kept out of git.
  if (found.git) {
    const tracked = (f) => run(found.git.path, ['ls-files', '--error-unmatch', f]).status === 0;
    const ignored = (f) => run(found.git.path, ['check-ignore', '-q', '--no-index', f]).status === 0;
    for (const f of [...(cfg.carry || []).filter(inside), '.claude/settings.json']) {
      if (!existsSync(path.join(root, f)) || tracked(f) || ignored(f)) continue;
      add('red', `ignore:${f}`, f === '.claude/settings.json'
        ? '.claude/settings.json is neither in git nor git-ignored: each copy would get it as an untracked file, and the loop won\'t start in an unclean copy. Commit it (recommended) or add it to .gitignore.'
        : `${f} is carried into each copy but isn't git-ignored, so the copy wouldn't be clean and the loop won't start. Add it to .gitignore.`);
    }
  }

  // the agent's allow list
  const rules = allowRules(root);
  const missing = namedCommands(root, cfg).filter((c) => !allowed(c, rules));
  if (!missing.length) add('green', 'allow', `the agent may run every command the playbooks name (${rules.all ? "all commands allowed" : `${rules.allow.length} rules`})`);
  else add('red', 'allow', `the agent would be refused ${missing.length} command(s) the playbooks name: ${missing.join(', ')}. Run node harness/bin/ready.mjs --write-allow.`, { label: 'Allow the commands the playbooks name', args: ['--write-allow'] });

  fullAutomation({ root, env, run, add, found, pathEnv, remote, rules, auto, ghAuthOk });
  secretReads(root, auto, add);
  stagedOnlyHook({ root, run, add, found, cfg });

  for (const c of cfg.connectors || []) add('warn', `connector:${c}`, `${c}: not checked yet (how a headless session sees a connector is untried)`);

  // a fresh copy: carry, install, check
  if (copy) {
    const dst = path.resolve(copy);
    // Claude Code reads its project settings from the copy; untracked ones don't come with a worktree.
    const untracked = (f) => existsSync(path.join(root, f)) && found.git && run(found.git.path, ['ls-files', '--error-unmatch', f]).status !== 0;
    const settings = ['.claude/settings.json'].filter(untracked);
    for (const f of [...(cfg.carry || []).filter(inside), ...settings]) {
      if (!existsSync(path.join(root, f))) continue;
      mkdirSync(path.dirname(path.join(dst, f)), { recursive: true }); copyFileSync(path.join(root, f), path.join(dst, f));
    }
    if (cfg.install) {
      const r = spawnSync(cfg.install, { cwd: dst, shell: true, encoding: 'utf8', timeout: 15 * 60000, env: { ...env, ...pathEnv } });
      if (r.status === 0) add('green', 'copy:install', `dependencies installed in the copy (${cfg.install})`);
      else add('red', 'copy:install', `dependencies did not install in the copy (${cfg.install}): ${`${r.stderr}${r.stdout}`.trim().split('\n').pop()}`);
    }
    const cmissing = namedCommands(dst, cfg).filter((c) => !allowed(c, allowRules(dst)));
    if (cmissing.length) add('red', 'copy:allow', `in the copy the agent would be refused: ${cmissing.join(', ')}. Commit .claude/settings.json, or run --write-allow.`);
    else add('green', 'copy:allow', `the copy's allow list covers the playbooks${settings.length ? ' (.claude/settings.json carried, it is not in git)' : ''}`);
    // fullChecks: "develop" (autonomy.json; Kimmo, 2026-12-14: "cut cut cut"): the full check runs on a push to
    // develop and on its PRs (CI), not in a copy before every build; it was 3.8 minutes of each Build.
    if (auto.fullChecks === 'develop') add('green', 'copy:check', 'the full check is not run in the copy: it runs on the way into develop (autonomy.json → fullChecks)');
    else if (existsSync(path.join(dst, 'harness/bin/check.mjs')) && found.node) {
      const r = spawnSync(found.node.path, ['harness/bin/check.mjs'], { cwd: dst, encoding: 'utf8', timeout: 15 * 60000, env: { ...env, ...pathEnv } });
      if (r.status === 0) add('green', 'copy:check', 'the checks are green in a fresh copy');
      else add('red', 'copy:check', `the checks are red in a fresh copy before any work: ${`${r.stdout}${r.stderr}`.split('\n').filter((l) => /^RED/.test(l)).slice(0, 3).join('; ') || 'see check.mjs'}`);
    }
  }
  return { ready: !res.some((r) => r.level === 'red'), checks: res, tools: Object.fromEntries(Object.entries(found).map(([k, v]) => [k, v?.path || null])) };
}

// ---- writing the allow list (S6-3) ----------------------------------------------------------
export function writeAllow(root = ROOT) {
  const cfg = readJson(path.join(root, 'harness/ready.json')) || {};
  const f = path.join(root, '.claude/settings.json');
  let s = {};
  if (existsSync(f)) {
    try { s = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { throw new Error(`.claude/settings.json is not valid JSON (${e.message}); fix it by hand first, nothing was written`); }
  }
  const rules = allowRules(root);
  const added = namedCommands(root, cfg).filter((c) => !allowed(c, rules)).map(ruleFor);
  if (!added.length) return added;
  s.permissions ??= {}; s.permissions.allow ??= [];
  s.permissions.allow.push(...added);
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, `${JSON.stringify(s, null, 2)}\n`);
  return added;
}

// H44: the fix for "autonomous mode on, the agent is still asked": one bare Bash rule. Deny rules still win.
export function writeAllowAll(root = ROOT) {
  const f = path.join(root, '.claude/settings.json');
  let s = {};
  if (existsSync(f)) {
    try { s = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { throw new Error(`.claude/settings.json is not valid JSON (${e.message}); fix it by hand first, nothing was written`); }
  }
  if (allowRules(root).all) return false;
  s.permissions ??= {}; s.permissions.allow ??= [];
  if (!Array.isArray(s.permissions.allow)) throw new Error('.claude/settings.json → permissions.allow is not a list; fix it by hand first, nothing was written');
  s.permissions.allow.push('Bash');
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, `${JSON.stringify(s, null, 2)}\n`);
  return true;
}

// H95: the fix for "agents may read secret files": the Read denies, added to what is there. Nothing else changes.
export function writeSecretDenies(root = ROOT) {
  const rel = agentSettings(readJson(path.join(root, 'harness/autonomy.json')) || {});
  const f = path.join(root, rel);
  let s = {};
  if (existsSync(f)) {
    try { s = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { throw new Error(`${rel} is not valid JSON (${e.message}); fix it by hand first, nothing was written`); }
  }
  s.permissions ??= {}; s.permissions.deny ??= [];
  if (!Array.isArray(s.permissions.deny)) throw new Error(`${rel} → permissions.deny is not a list; fix it by hand first, nothing was written`);
  const added = SECRET_DENIES.filter((r) => !s.permissions.deny.includes(r));
  if (!added.length) return { rel, added };
  s.permissions.deny.push(...added);
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, `${JSON.stringify(s, null, 2)}\n`);
  return { rel, added };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  if (a.includes('--write-secret-denies')) {
    let r;
    try { r = writeSecretDenies(); } catch (e) { console.log(`ready: RED: ${e.message}`); process.exit(1); }
    console.log(r.added.length ? `ready: added ${r.added.length} Read deny rule(s) to ${r.rel}: ${r.added.join(', ')}` : `ready: ${r.rel} already denies reading secret files`);
    process.exit(0);
  }
  if (a.includes('--write-allow')) {
    let added;
    try { added = writeAllow(); } catch (e) { console.log(`ready: RED: ${e.message}`); process.exit(1); }
    console.log(added.length ? `ready: added ${added.length} rule(s) to .claude/settings.json: ${added.join(', ')}` : 'ready: the allow list already covers the playbooks');
    process.exit(0);
  }
  if (a.includes('--write-allow-all')) {
    let did;
    try { did = writeAllowAll(); } catch (e) { console.log(`ready: RED: ${e.message}`); process.exit(1); }
    console.log(did ? 'ready: added Bash to .claude/settings.json: the agent may run every command (a deny rule still wins)' : 'ready: .claude/settings.json already allows every command');
    process.exit(0);
  }
  const copy = a.includes('--copy') ? a[a.indexOf('--copy') + 1] : '';
  if (a.includes('--copy') && (!copy || copy.startsWith('--'))) { console.log('ready: --copy needs the folder of the copy, e.g. --copy ../work-B1'); process.exit(2); }
  const r = checks(ROOT, { copy });
  if (a.includes('--json')) console.log(JSON.stringify(r));
  else {
    for (const c of r.checks) console.log(`${{ green: 'green', red: 'RED  ', warn: 'warn ' }[c.level]} ${c.text}`);
    console.log(r.ready ? 'ready: yes, Build can start' : `ready: no, ${r.checks.filter((c) => c.level === 'red').length} thing(s) to fix first`);
  }
  process.exit(r.ready ? 0 : 1);
}
