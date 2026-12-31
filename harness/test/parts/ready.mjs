#!/usr/bin/env node
// Proof for "ready to build?" (Sprint 6, S6-2 and S6-3, Work Q65): template/harness/bin/ready.mjs in
// throw-away repos with a remote on disk, fake `claude` and `gh` (signed in or not), and the bare PATH
// an app opened from Finder gets. Each missing thing gives one red line in plain words; all present is
// green; a fresh worktree is red until the carried file is copied in, then its checks are green;
// --write-allow makes the allow-list check green and keeps what was there. Real files, git, processes.
//   node harness/test/parts/ready.mjs [filter]
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin/ready.mjs');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0;
const BARE = '/usr/bin:/bin:/usr/sbin:/sbin'; // what an app opened from Finder gets
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && !k.startsWith('READY_')));
const TESTHOME = (() => { const d = mkdtempSync(path.join(tmpdir(), 'botracer-ready-home-')); return d; })();   // a throw-away home: ~/.npm is probed, not the real one
const tmp = (p) => { const d = mkdtempSync(path.join(tmpdir(), `botracer-ready-${p}-`)); made.push(d); return d; };

// Fake tools: claude says signed in or not; gh's auth status passes or fails; node is the real one.
function fakes({ claude = true, gh = true, api = 'true' } = {}) {
  const d = tmp('bin');
  const sh = (name, body) => { writeFileSync(path.join(d, name), `#!/bin/sh\n${body}\n`); chmodSync(path.join(d, name), 0o755); };
  if (claude !== null) sh('claude', `[ "$1 $2" = "auth status" ] && echo '{"loggedIn":${claude}}' && exit 0\nexit 2`);
  // api: what `gh api repos/<owner>/<repo>` answers: 'true' or 'false' (the account's push right), or 'x509' (the sandbox's certificate failure)
  const apiBody = api === 'x509' ? `echo 'Get "https://api.github.com/repos/acme/demo": tls: failed to verify certificate: x509: OSStatus -26276' >&2\nexit 1` : `echo ${api}\nexit 0`;
  if (gh !== null) sh('gh', `[ "$1 $2" = "auth status" ] && exit ${gh ? 0 : 1}\n[ "$1" = "api" ] && case "$2" in repos/acme/demo) ${apiBody};; esac\nexit 2`);
  symlinkSync(process.execPath, path.join(d, 'node'));
  return d;
}

const CHECK = `import { existsSync } from 'node:fs';
if (!existsSync('private/names.txt')) { console.log('RED   names: no word list at private/names.txt'); process.exit(1); }
console.log('check: all green');
`;
const SECRET_DENY = ['Read(**/.env*)', 'Read(**/*.pem)', 'Read(**/*.key)', 'Read(**/id_rsa*)', 'Read(**/id_dsa*)', 'Read(**/id_ecdsa*)', 'Read(**/id_ed25519*)'];

function repo({ remote = true, carry = true, allow = [], tools = ['git', 'node', 'claude', 'gh'], github = false, autonomy = null, noIdentity = false } = {}) {
  const d = tmp('repo');
  const w = (f, t) => { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), t); };
  w('.gitignore', 'private/\nlogs/\n');
  w('harness/bin/check.mjs', CHECK);
  copyFileSync(SHIP, path.join(d, 'harness/bin/ready.mjs'));
  w('harness/ready.json', `${JSON.stringify({ tools, carry: ['private/names.txt'] }, null, 2)}\n`);
  w('harness/playbooks/dev.md', '# Dev\n\n1. Run `node harness/bin/check.mjs` before every commit.\n2. Docs name `npm run x` as an example only.\n');
  w('.claude/settings.json', `${JSON.stringify({ permissions: { allow, deny: SECRET_DENY } }, null, 2)}\n`);   // H95: the seed denies secret reads, so only a case that drops them sees that red
  if (carry) w('private/names.txt', 'acme\n');
  if (autonomy) w('harness/autonomy.json', `${JSON.stringify(autonomy, null, 2)}\n`);
  const g = (...a) => execFileSync('git', a, { cwd: d, stdio: 'pipe', env: ENV });
  g('init', '-q', '-b', 'main'); g('config', 'user.email', 'qa@example.invalid'); g('config', 'user.name', 'qa');
  g('add', '-A'); g('commit', '-q', '-m', 'install');
  if (remote) { const r = tmp('remote'); execFileSync('git', ['init', '-q', '--bare', r], { env: ENV }); g('remote', 'add', 'origin', r); g('push', '-q', 'origin', 'main'); if (github) { g('config', 'remote.origin.url', 'https://github.com/acme/demo.git'); g('config', `url.${r}.insteadOf`, 'https://github.com/acme/demo.git'); } }
  if (noIdentity) { g('config', '--unset', 'user.name'); g('config', '--unset', 'user.email'); }
  return d;
}
const ready = (d, bin, args = [], env = {}) => spawnSync(process.execPath, ['harness/bin/ready.mjs', ...args], {
  cwd: d, encoding: 'utf8', timeout: 120000, env: { ...ENV, PATH: BARE, READY_DIRS: bin, SHELL: '/nonexistent', HOME: TESTHOME, ...env } });
function result(name, ok, r) {
  ran++;
  if (ok) console.log(`green ${name}`);
  else { bad++; console.log(`RED   ${name}${r ? `\n${`${r.stdout}${r.stderr}`.split('\n').map((l) => `      ${l}`).join('\n')}` : ''}`); }
}
const red = (r) => r.stdout.split('\n').filter((l) => l.startsWith('RED'));
const commitSettings = (d) => { const g = (...a) => execFileSync('git', a, { cwd: d, env: ENV, stdio: 'pipe' }); g('add', '.claude/settings.json'); g('commit', '-qm', 'allow list'); };
const ALLOW = ['Bash(node --test:*)', 'Bash(node harness/bin/check.mjs:*)'];

if (!only || 'all-green'.includes(only)) {
  const d = repo({ allow: ALLOW }); const r = ready(d, fakes(), ['--json']);
  let o = {}; try { o = JSON.parse(r.stdout); } catch { /* shown below */ }
  result('everything there, with the bare Finder PATH: ready, exit 0, each tool found outside PATH',
    r.status === 0 && o.ready === true && o.checks.every((c) => c.level !== 'red') && !!o.tools.claude && !!o.tools.gh && !!o.tools.node, r);
}
if (!only || 'missing'.includes(only)) {
  const cases = [
    ['a tool not installed anywhere', { repo: { tools: ['git', 'node', 'claude', 'gh', 'nosuchtool-zz'] } }, /^RED\s+nosuchtool-zz is not installed, or not where an app can find it/],
    ['claude signed out', { bin: { claude: false } }, /^RED\s+Claude Code is not signed in\. Open Terminal, run `claude`/],
    ['gh signed out', { bin: { gh: false } }, /^RED\s+GitHub CLI is not signed in.*gh auth login/],
    ['no remote', { repo: { remote: false } }, /^RED\s+this repo has no remote called origin/],
    ['carried file missing', { repo: { carry: false } }, /^RED\s+private\/names\.txt is missing: the checks need it and git doesn't carry it/],
    ['allow list short', { repo: { allow: [] } }, /^RED\s+the agent would be refused 2 command\(s\) the playbooks name: node --test, node harness\/bin\/check\.mjs\./],
  ];
  for (const [name, c, want] of cases) {
    if (only && only !== 'missing' && !name.includes(only)) continue;
    const d = repo({ allow: ALLOW, ...(c.repo || {}) }); const r = ready(d, fakes(c.bin || {}));
    result(`${name}: exactly one red line, in plain words, exit 1`, r.status === 1 && red(r).length === 1 && want.test(red(r)[0]), r);
  }
  const d = repo({ allow: ALLOW }); execFileSync('git', ['remote', 'set-url', 'origin', path.join(tmpdir(), 'botracer-ready-gone')], { cwd: d, env: ENV });
  const r = ready(d, fakes());
  result('remote unreachable: one red line, can\'t push', r.status === 1 && red(r).length === 1 && /^RED\s+can't push to origin/.test(red(r)[0]), r);
}
if (!only || 'finder'.includes(only)) {
  // The real machine: with the bare PATH, node is still found (login shell or the usual folders).
  const r = spawnSync(process.execPath, ['-e', `import(${JSON.stringify(SHIP)}).then((m) => { const f = m.findTool('node', { PATH: ${JSON.stringify(BARE)}, HOME: process.env.HOME, SHELL: process.env.SHELL }); console.log(JSON.stringify(f)); })`], { encoding: 'utf8', env: ENV });
  let f = null; try { f = JSON.parse(r.stdout); } catch { /* shown below */ }
  result(`findTool('node') with the Finder PATH finds it anyway (${f ? `${f.path}, via ${f.via}` : 'not found'})`, !!f && f.via !== 'PATH' && existsSync(f.path), r);
}
if (!only || 'copy'.includes(only)) {
  const d = repo({ allow: ALLOW }); const bin = fakes();
  const wt = path.join(tmp('wt'), 'copy');
  execFileSync('git', ['worktree', 'add', '-q', '-b', 'work/B1', wt], { cwd: d, env: ENV });
  const before = spawnSync(process.execPath, ['harness/bin/check.mjs'], { cwd: wt, encoding: 'utf8' });
  const r = ready(d, bin, ['--copy', wt]);
  const after = spawnSync(process.execPath, ['harness/bin/check.mjs'], { cwd: wt, encoding: 'utf8' });
  result('a fresh worktree is red before; --copy carries the file and its checks are green',
    before.status === 1 && r.status === 0 && /green the checks are green in a fresh copy/.test(r.stdout) && after.status === 0
    && readFileSync(path.join(wt, 'private/names.txt'), 'utf8') === 'acme\n', r);
}
if (!only || 'write-allow'.includes(only)) {
  const d = repo({ allow: ['Bash(git status:*)'] }); const bin = fakes();
  const r0 = ready(d, bin);
  const w1 = ready(d, bin, ['--write-allow']); const w2 = ready(d, bin, ['--write-allow']);
  const r1 = ready(d, bin);
  const allow = JSON.parse(readFileSync(path.join(d, '.claude/settings.json'), 'utf8')).permissions.allow;
  result('--write-allow (S6-3): adds what the playbooks name, keeps what was there, twice adds nothing; then green',
    r0.status === 1 && /added 2 rule/.test(w1.stdout) && /already covers/.test(w2.stdout) && r1.status === 0
    && JSON.stringify(allow) === JSON.stringify(['Bash(git status:*)', 'Bash(node --test:*)', 'Bash(node harness/bin/check.mjs:*)']), { stdout: `${r0.stdout}${w1.stdout}${w2.stdout}${r1.stdout}`, stderr: '' });
}

if (!only || 'template'.includes(only)) {
  // S6-3, template in step: every shipped playbook and script copied as an install copies them, no
  // allow list yet → red; --write-allow → the allow-list check green. (A real installer run is a sim:
  // not in this sprint's $0 sim budget.)
  const d = repo({ allow: [] }); const bin = fakes();
  for (const sub of ['harness/bin', 'harness/playbooks']) {
    execFileSync('cp', ['-R', `${path.join(ROOT, 'template', sub)}/.`, path.join(d, sub)]);
  }
  const r0 = ready(d, bin); const w = ready(d, bin, ['--write-allow']);
  commitSettings(d);   // as INSTALL.md G9 says: the allow list is committed
  const r1 = ready(d, bin);
  const n = (w.stdout.match(/added (\d+) rule/) || [])[1];
  result(`template's ${n} named commands: red before --write-allow, allow list green after`,
    r0.status === 1 && /the agent would be refused/.test(r0.stdout) && Number(n) > 5 && r1.status === 0, { stdout: `${r0.stdout}${w.stdout}${r1.stdout}`, stderr: '' });
}

// The reviewer's findings on S6-2/S6-3 (2026-12-05), a case each.
const withDenies = (text) => { try { const o = JSON.parse(text); o.permissions = { ...o.permissions, deny: [...(o.permissions?.deny || []), ...SECRET_DENY] }; return JSON.stringify(o); } catch { return text; } };
const wset = (d, text) => { text = withDenies(text); mkdirSync(path.join(d, '.claude'), { recursive: true }); writeFileSync(path.join(d, '.claude/settings.json'), text); };
const settingsOf = (d) => readFileSync(path.join(d, '.claude/settings.json'), 'utf8');
if (!only || 'settings'.includes(only)) {
  const d = repo({ allow: [] }); const bin = fakes();
  const bad = '{ "permissions": { "allow": [], "deny": ["Bash(rm:*)"], }, "hooks": { "PreToolUse": [] } }\n';
  wset(d, bad);
  const w = ready(d, bin, ['--write-allow']);
  result('--write-allow on settings that are not strict JSON: refuses, red, file untouched',
    w.status === 1 && /not valid JSON.*nothing was written/.test(w.stdout) && settingsOf(d) === bad, w);
  const good = { permissions: { allow: [], deny: ['Bash(rm:*)'] }, hooks: { PreToolUse: [{ matcher: 'Bash' }] }, env: { A: '1' } };
  wset(d, `${JSON.stringify(good)}\n`);
  ready(d, bin, ['--write-allow']); const o = JSON.parse(settingsOf(d));
  const before = settingsOf(d); const w2 = ready(d, bin, ['--write-allow']);
  result('--write-allow keeps hooks, deny and env; a second run leaves the file byte for byte',
    JSON.stringify(o.hooks) === JSON.stringify(good.hooks) && JSON.stringify(o.permissions.deny) === JSON.stringify(['Bash(rm:*)', ...SECRET_DENY]) && o.env.A === '1'
    && o.permissions.allow.length === 2 && settingsOf(d) === before && /already covers/.test(w2.stdout), w2);
}
if (!only || 'rules'.includes(only)) {
  const shapes = [
    ['a bare Bash rule allows everything', { allow: ['Bash'] }, 0],
    ['deny wins over allow', { allow: ALLOW, deny: ['Bash(node harness/bin/check.mjs:*)'] }, 1],
    ['bypassPermissions allows everything', { allow: [], defaultMode: 'bypassPermissions' }, 0],
    ['an exact rule without :* does not cover the arguments the agent passes', { allow: ['Bash(node --test)', 'Bash(node harness/bin/check.mjs)'] }, 1],
    ['a wildcard rule covers its arguments', { allow: ['Bash(node --test *)', 'Bash(node harness/bin/*)'] }, 0],
    ['a rule for another script does not cover this one', { allow: ['Bash(node --test:*)', 'Bash(node harness/bin/check.mjs.bak:*)'] }, 1],
  ];
  for (const [name, perms, want] of shapes) {
    const d = repo({ allow: [] }); wset(d, JSON.stringify({ permissions: perms })); commitSettings(d);
    const r = ready(d, fakes());
    result(`allow rules: ${name}`, r.status === want, r);
  }
}
if (!only || 'hook'.includes(only)) {
  const d = repo({ allow: ALLOW });
  writeFileSync(path.join(d, '.git/hooks/pre-push'), '#!/bin/sh\necho hook ran >> "$(git rev-parse --git-dir)/hook.log"\nexit 1\n'); chmodSync(path.join(d, '.git/hooks/pre-push'), 0o755);
  const r = ready(d, fakes());
  result('a failing pre-push hook is not run by the push probe, and push stays green', r.status === 0 && !existsSync(path.join(d, '.git/hook.log')), r);
}
if (!only || 'args'.includes(only)) {
  const d = repo({ allow: ALLOW }); const r = ready(d, fakes(), ['--copy', '--json']);
  result('--copy without a folder: exit 2, nothing written', r.status === 2 && !existsSync(path.join(d, '--json')), r);
  const d2 = repo({ allow: ALLOW });
  writeFileSync(path.join(d2, 'harness/ready.json'), JSON.stringify({ tools: ['git', 'node'], carry: ['../outside.txt'] }));
  const r2 = ready(d2, fakes());
  result('a carry path outside the repo: red, said so', r2.status === 1 && /outside the repo/.test(r2.stdout), r2);
}
if (!only || 'copy-settings'.includes(only)) {
  // The allow list lives in .claude/settings.json, which a worktree lacks when it isn't in git.
  const d = repo({ allow: [] }); const bin = fakes();
  execFileSync("git", ["rm", "-q", "--cached", ".claude/settings.json"], { cwd: d, env: ENV }); execFileSync("git", ["commit", "-qm", "settings out of git"], { cwd: d, env: ENV });   // the seed commits it; this case needs it untracked
  ready(d, bin, ["--write-allow"]);
  // Untracked and not ignored: a copy with it isn't clean, so the loop wouldn't start (S6-4 review).
  const r0 = ready(d, bin);
  result('an untracked .claude/settings.json that is not git-ignored: red, says commit it or ignore it',
    r0.status === 1 && red(r0).length === 1 && /neither in git nor git-ignored/.test(r0.stdout), r0);
  writeFileSync(path.join(d, '.gitignore'), 'private/\nlogs/\n.claude/settings.json\n');
  execFileSync('git', ['commit', '-qam', 'ignore local settings'], { cwd: d, env: ENV });
  const wt = path.join(tmp('wt'), 'copy'); execFileSync('git', ['worktree', 'add', '-q', '-b', 'work/B2', wt], { cwd: d, env: ENV });
  const r = ready(d, bin, ['--copy', wt]);
  result('--copy carries an untracked .claude/settings.json and checks the allow list in the copy',
    r.status === 0 && /green the copy's allow list covers the playbooks \(.claude\/settings.json carried/.test(r.stdout) && existsSync(path.join(wt, '.claude/settings.json')), r);
}
if (!only || 'carry-ignored'.includes(only)) {
  const d = repo({ allow: ALLOW });
  writeFileSync(path.join(d, '.gitignore'), 'logs/\n');
  execFileSync('git', ['commit', '-qam', 'carry not ignored'], { cwd: d, env: ENV });
  const r = ready(d, fakes());
  result('a carried file that is not git-ignored: red, says add it to .gitignore', r.status === 1 && red(r).some((l) => /private\/names\.txt is carried into each copy but isn't git-ignored/.test(l)), r);
}
if (!only || 'login-shell'.includes(only)) {
  const tools = tmp('shelltools'); writeFileSync(path.join(tools, 'zztool'), '#!/bin/sh\n'); chmodSync(path.join(tools, 'zztool'), 0o755);
  const sh = path.join(tmp('shell'), 'fakeshell'); writeFileSync(sh, `#!/bin/sh\necho "${tools}/zztool"\n`); chmodSync(sh, 0o755);
  const hang = path.join(tmp('shell'), 'hangshell'); writeFileSync(hang, '#!/bin/sh\nsleep 30\n'); chmodSync(hang, 0o755);
  const probe = (shell) => spawnSync(process.execPath, ['-e', `import(${JSON.stringify(SHIP)}).then((m) => console.log(JSON.stringify(m.findTool('zztool', { PATH: '${BARE}', SHELL: ${JSON.stringify(shell)} }))))`], { encoding: 'utf8', env: ENV, timeout: 30000 });
  const a = probe(sh); const t0 = Date.now(); const b = probe(hang); const secs = (Date.now() - t0) / 1000;
  result('the login shell finds a tool off the Finder PATH; a hanging shell gives up in ~10 s',
    /"via":"login shell"/.test(a.stdout) && b.stdout.trim() === 'null' && secs < 20, { stdout: `${a.stdout}${b.stdout} ${secs}s`, stderr: `${a.stderr}${b.stderr}` });
}

// H44 (S10-8): what full automation needs beyond tools, sign-in, push and the allow list.
const AUTO = { level: 1, paused: false, agent: ['claude', '-p', '--permission-mode', 'acceptEdits', '--settings', '.claude/settings.json', '--output-format', 'json'] };
const line = (r, re) => r.stdout.split('\n').find((l) => re.test(l)) || '';
if (!only || 'h44-gh'.includes(only)) {
  const d = repo({ allow: ALLOW, github: true });
  const ok = ready(d, fakes({ api: 'true' }));
  result('H44 gh reaches GitHub and may push to the repo: green, says so', ok.status === 0 && /^green GitHub answers .*acme\/demo.*pull request/.test(line(ok, /^green GitHub answers/)), ok);
  const cert = ready(d, fakes({ api: 'x509' }));
  result('H44 gh blocked by the sandbox certificate: one red line, names SSL_CERT_FILE',
    cert.status === 1 && red(cert).length === 1 && /^RED\s+GitHub CLI can't reach GitHub.*SSL_CERT_FILE=\/etc\/ssl\/cert\.pem/.test(red(cert)[0]), cert);
  const ro = ready(d, fakes({ api: 'false' }));
  result('H44 gh signed in without push right: one red line, no pull request could be opened or merged',
    ro.status === 1 && red(ro).length === 1 && /^RED\s+this GitHub account can't push to acme\/demo.*open or merge/.test(red(ro)[0]), ro);
  const plain = ready(repo({ allow: ALLOW }), fakes());
  result('H44 a remote that is not GitHub: the gh line says not applicable, green', /^green GitHub check not applicable/.test(line(plain, /^green GitHub check/)) && plain.status === 0, plain);
}
if (!only || 'h44-identity'.includes(only)) {
  const noGlobal = { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
  const d = repo({ allow: ALLOW, noIdentity: true });
  const r = ready(d, fakes(), [], noGlobal);
  result('H44 git without user.name and user.email: one red line with the command to fix it',
    r.status === 1 && red(r).length === 1 && /^RED\s+git has no .*user\.name.*user\.email.*git config/.test(red(r)[0]), r);
  const g = ready(repo({ allow: ALLOW }), fakes(), [], noGlobal);
  result('H44 git identity set: green', g.status === 0 && /^green git commits as qa <qa@example\.invalid>/.test(line(g, /^green git commits as/)), g);
}
if (!only || 'h44-write'.includes(only)) {
  const home = tmp('home'); const ok = ready(repo({ allow: ALLOW }), fakes(), [], { HOME: home });
  result('H44 the places a build writes (the repo\'s .git, the temp folder, ~/.npm) are writable: green', ok.status === 0 && /^green a build can write/.test(line(ok, /^green a build can write/)), ok);
  if (process.getuid && process.getuid() !== 0) {
    chmodSync(home, 0o555);
    const r = ready(repo({ allow: ALLOW }), fakes(), [], { HOME: home });
    chmodSync(home, 0o755);
    result('H44 a read-only home folder (~/.npm cannot be made): one red line naming it', r.status === 1 && red(r).length === 1 && /^RED\s+a build can't write .*\.npm/.test(red(r)[0]), r);
  }
}
if (!only || 'h44-worktree'.includes(only)) {
  const d = repo({ allow: ALLOW }); const wt = path.join(tmp('wt'), 'copy'); execFileSync('git', ['worktree', 'add', '-q', '-b', 'work/H1', wt], { cwd: d, env: ENV });
  const r = spawnSync(process.execPath, ['harness/bin/ready.mjs'], { cwd: wt, encoding: 'utf8', env: { ...ENV, PATH: BARE, READY_DIRS: fakes(), SHELL: '/nonexistent', HOME: TESTHOME } });
  result('H44 run inside a linked worktree (.git is a file there): the write line stays green', /^green a build can write/m.test(r.stdout) && !/can't write/.test(r.stdout), r);
}
if (!only || 'h44-tools'.includes(only)) {
  const d = repo({ allow: ALLOW }); writeFileSync(path.join(d, 'harness/bin/check.mjs'), 'this is not javascript (\n');
  execFileSync('git', ['commit', '-qam', 'break check'], { cwd: d, env: ENV });
  const r = ready(d, fakes());
  result('H44 a check script that does not even parse: red, says it does not run', r.status === 1 && red(r).some((l) => /harness\/bin\/check\.mjs doesn't run/.test(l)), r);
  const g = ready(repo({ allow: ALLOW }), fakes());
  result('H44 node, git and the check scripts run: green', /^green the loop's tools run/.test(line(g, /^green the loop's tools run/)), g);
}
if (!only || 'h44-auto'.includes(only)) {
  // autonomous mode on (autonomy.json: level 1, not paused) needs allow all; without autonomy.json or paused: not applicable
  const n = ready(repo({ allow: ALLOW }), fakes());
  result('H44 no autonomy.json: allow-all and no-human-gate lines say not applicable, green',
    n.status === 0 && /^green permissions: not applicable/.test(line(n, /^green permissions:/)) && /^green no human gate: not applicable/.test(line(n, /^green no human gate:/)), n);
  const paused = ready(repo({ allow: ALLOW, autonomy: { ...AUTO, paused: true } }), fakes());
  result('H44 a paused loop: not applicable, the reason is the switch', paused.status === 0 && /not applicable.*paused/.test(line(paused, /^green permissions:/)), paused);
  const other = ready(repo({ allow: ALLOW, autonomy: { ...AUTO, agent: ['bash', 'agent.sh'] } }), fakes());
  result('H44 an agent that is not claude (a wrapper, a fake): permissions and gate say not applicable, green', other.status === 0 && /not applicable, the agent is bash/.test(line(other, /^green permissions:/)), other);
  const d = repo({ allow: ALLOW, autonomy: AUTO }); const bin = fakes();
  const r0 = ready(d, bin);
  result('H44 autonomous but only named commands allowed: one red line, names --write-allow-all',
    r0.status === 1 && red(r0).length === 1 && /^RED\s+permissions: autonomous mode is on but the agent is not allowed every command.*--write-allow-all/.test(red(r0)[0]), r0);
  const w = ready(d, bin, ['--write-allow-all']); const w2 = ready(d, bin, ['--write-allow-all']);
  const s = JSON.parse(readFileSync(path.join(d, '.claude/settings.json'), 'utf8'));
  commitSettings(d);
  const r1 = ready(d, bin);
  result('H44 --write-allow-all adds a bare Bash rule, keeps what was there, twice adds nothing; then green',
    /added Bash/.test(w.stdout) && /already allows/.test(w2.stdout) && s.permissions.allow.includes('Bash') && s.permissions.allow.includes('Bash(node --test:*)') && r1.status === 0, { stdout: `${r0.stdout}${w.stdout}${w2.stdout}${r1.stdout}`, stderr: '' });
  const deny = repo({ allow: ALLOW, autonomy: AUTO }); wset(deny, JSON.stringify({ permissions: { allow: ['Bash'], deny: ['Bash(git push:*)'] } })); commitSettings(deny);
  const rd = ready(deny, fakes());
  result('H44 allow-all with a deny rule: still green (the hard stops stay; deny wins)', rd.status === 0, rd);
  const denyAll = repo({ allow: ALLOW, autonomy: AUTO }); wset(denyAll, JSON.stringify({ permissions: { allow: ['Bash'], deny: ['Bash'] } })); commitSettings(denyAll);
  const rda = ready(denyAll, fakes());
  result('H44 allow Bash plus deny Bash is not allow-all: red', rda.status === 1 && /^RED\s+permissions: autonomous mode is on but/m.test(rda.stdout), rda);
  const eqf = ready(repo({ allow: ['Bash'], autonomy: { ...AUTO, agent: ['claude', '-p', '--permission-mode=acceptEdits', '--settings=.claude/settings.json'] } }), fakes());
  result('H44 --permission-mode=acceptEdits (with =) is read as acceptEdits: green', eqf.status === 0, eqf);
  const nl = repo({ allow: ALLOW, autonomy: AUTO }); wset(nl, JSON.stringify({ permissions: { allow: 'Bash' } }));
  const wnl = ready(nl, fakes(), ['--write-allow-all']);
  result('H44 --write-allow-all on a non-list allow: refuses cleanly, nothing written', wnl.status === 1 && /not a list.*nothing was written/.test(wnl.stdout), wnl);
  const bad = ready(repo({ allow: ['Bash'], autonomy: { ...AUTO, agent: ['claude', '--permission-mode', 'default', '--settings', '.claude/settings.json'] } }), fakes());
  result('H44 an agent started in default permission mode, or without -p, would wait for an answer: one red line',
    bad.status === 1 && red(bad).length === 1 && /^RED\s+no human gate: the agent command .*wait for an answer/.test(red(bad)[0]), bad);
  const untrusted = ready(repo({ allow: ['Bash'], autonomy: { ...AUTO, agent: ['claude', '-p', '--permission-mode', 'acceptEdits'] } }), fakes());
  result('allow list without --settings: one red line, an untrusted Build copy drops .claude/settings.json (found 2026-12-17)',
    untrusted.status === 1 && red(untrusted).length === 1 && /^RED\s+the allow list may not count: .*untrusted|trusted.*--settings/.test(red(untrusted)[0]), untrusted);
  const tools = ready(repo({ allow: ALLOW, autonomy: { ...AUTO, agent: ['claude', '-p', '--permission-mode', 'acceptEdits', '--allowedTools', 'Bash'] } }), fakes());
  result('--allowedTools Bash on the command line also counts in an untrusted copy: trust green', /^green the allow list counts in every copy: --allowedTools/m.test(tools.stdout), tools);
  const good = ready(repo({ allow: ['Bash'], autonomy: AUTO }), fakes());
  result('H44 -p with acceptEdits and allow-all: nothing waits for an answer, green', good.status === 0 && /^green no human gate: nothing in autonomous mode waits/.test(line(good, /^green no human gate:/)), good);
}
if (!only || 'install-steps'.includes(only)) {
  // A fresh install at level 1 must come out ready for the loop: run exactly the ready.mjs commands INSTALL.md's allow-list
  // step names, with the agent command G11 writes into autonomy.json, then the permissions and no-human-gate lines are green.
  // Found 2026-12-17: the step named only --write-allow, so a fresh install's Ready was red and its Builds were refused commands.
  const doc = readFileSync(path.join(ROOT, 'plugin/v0/INSTALL.md'), 'utf8');
  const step = doc.split(/^- \*\*The agent's allow list\*\*/m)[1]?.split(/^- \*\*/m)[0] || '';
  const flags = [...new Set([...step.matchAll(/node harness\/bin\/ready\.mjs (--write-allow[\w-]*)/g)].map((m) => m[1]))];
  const argv = JSON.parse((doc.match(/`agent`: the confirmed command as an argv array \(`(\[[^`]*\])`/) || [])[1]?.replace(/\s+/g, ' ') || 'null');
  const d = repo({ autonomy: { ...AUTO, ...(argv ? { agent: argv } : {}) } }); const bin = fakes();
  for (const f of flags) ready(d, bin, [f]);
  if (existsSync(path.join(d, '.claude/settings.json'))) commitSettings(d);
  const r = ready(d, bin);
  result(`install: INSTALL.md's allow-list step (${flags.join(', ') || 'no ready.mjs command found'}) with G11's agent leaves a level-1 install ready for the loop`,
    flags.length > 0 && !!argv && /^green permissions: autonomous mode is on/.test(line(r, /^\w+\s+permissions:/)) && /^green no human gate: nothing in autonomous mode waits/.test(line(r, /^\w+\s+no human gate:/)) && /^green the allow list counts in every copy/.test(line(r, /^\w+\s+the allow list (counts|may not)/)), r);
}

made.push(TESTHOME);
for (const d of made) rmSync(d, { recursive: true, force: true });
console.log(bad ? `ready: ${bad} of ${ran} red` : `ready: all ${ran} green`);
process.exit(bad ? 1 : 0);
