// Commit and pull request from the chat (Sprint 9, S9-5, E11-7). The owner presses; the app does it.
//   - Commit runs the repo's own `node harness/bin/check.mjs` and `node harness/bin/tripwire.mjs` first, and
//     commits only when both are green. It commits exactly the files the owner ticked, by name (never `git add -A`,
//     never what happened to be staged already), and never passes --no-verify, so the repo's own hooks run too.
//   - Open pull request goes through `gh`, for a branch that is already on the remote. Pushing stays the
//     owner's own step: the app never pushes, and says the command to run when the branch isn't there yet.
// The checks run as a child process the server doesn't wait on, so Stop, cards and polling keep working meanwhile.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import * as L from './lib.mjs';

const git = (repo, ...a) => spawnSync('git', a, { cwd: repo, encoding: 'utf8', timeout: 60000, maxBuffer: 32e6 });
// A child process that doesn't block the server; resolves with { status, stdout, stderr } and is killed at the timeout.
const runA = (repo, cmd, args, timeout = 60000) => new Promise((resolve) => {
  let out = '', err = '', done = false; let c;
  try { c = spawn(cmd, args, { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'], env: L.nodeEnv() }); } catch (e) { return resolve({ status: 127, stdout: '', stderr: e.message }); }
  const fin = (status) => { if (done) return; done = true; clearTimeout(timer); resolve({ status, stdout: out, stderr: err }); };
  const timer = setTimeout(() => { try { c.kill('SIGKILL'); } catch { /* gone */ } err += '\n(stopped: it took longer than the time allowed)'; fin(124); }, timeout);
  c.stdout.on('data', (d) => { out += d; if (out.length > 4e6) out = out.slice(-2e6); });
  c.stderr.on('data', (d) => { err += d; if (err.length > 4e6) err = err.slice(-2e6); });
  c.on('error', (e) => { err += e.message; fin(127); });
  c.on('close', (code) => fin(code ?? 1));
});
const tail = (r) => `${r.stdout || ''}${r.stderr || ''}`.trim().split('\n').slice(-25).join('\n').slice(-2500);

// The branch a pull request goes into: what the project says (harness/ready.json, then autonomy.json), else the
// remote's default branch, else develop, main or master, whichever is there. Never "the branch you are on".
function baseFor(repo) {
  const has = (b) => b && !/\s/.test(b) && git(repo, 'rev-parse', '--verify', '--quiet', `refs/heads/${b}`).status === 0;
  const cfg = (f) => { try { return JSON.parse(readFileSync(path.join(repo, f), 'utf8')).base; } catch { return null; } };
  for (const b of [cfg('harness/ready.json'), cfg('harness/autonomy.json')]) if (has(b)) return b;
  const head = git(repo, 'symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD').stdout.trim().replace(/^origin\//, '');
  if (has(head)) return head;
  return ['develop', 'main', 'master'].find(has) || null;
}
const CHECKS = ['harness/bin/check.mjs', 'harness/bin/tripwire.mjs'];

// The changed files, names exactly as git has them (NUL-separated: a name with accents or spaces is not quoted).
export function changes({ path: p }) {
  if (!p) return { ok: false, error: 'Open a project first.' };
  const repo = L.expand(p);
  if (git(repo, 'rev-parse', '--is-inside-work-tree').status !== 0) return { ok: false, error: 'This folder is not a git repository.' };
  const parts = String(git(repo, 'status', '--porcelain=v1', '-z', '-uall').stdout || '').split('\0');
  const files = [];
  for (let i = 0; i < parts.length; i++) {
    const e = parts[i]; if (!e) continue;
    const xy = e.slice(0, 2), name = e.slice(3);
    if (/[RC]/.test(xy)) i++;   // a rename or copy is followed by the old name
    files.push({ path: name, state: xy === '??' ? 'new' : /D/.test(xy) ? 'deleted' : /A/.test(xy) ? 'new' : 'changed', staged: xy[0] !== ' ' && xy[0] !== '?' });
  }
  const branch = git(repo, 'rev-parse', '--abbrev-ref', 'HEAD').stdout.trim();
  return { ok: true, branch: branch === 'HEAD' ? null : branch, base: baseFor(repo), files, hasChecks: CHECKS.every((c) => existsSync(path.join(repo, c))) };
}

export async function commit({ path: p, files, message }) {
  const ch = changes({ path: p });
  if (!ch.ok) return ch;
  const repo = L.expand(p);
  const msg = String(message || '').trim();
  if (!msg) return { ok: false, error: 'Write a commit message first.' };
  if (msg.length > 1000) return { ok: false, error: 'The commit message is too long: keep it under 1000 characters.' };
  const want = Array.isArray(files) ? [...new Set(files.map(String))] : [];
  if (!want.length) return { ok: false, error: 'Tick at least one file to commit.' };
  const known = new Set(ch.files.map((f) => f.path));
  const bad = want.filter((f) => !known.has(f));
  if (bad.length) return { ok: false, error: `Not a changed file in this project: ${bad.slice(0, 3).join(', ')}. Refresh the list.` };
  if (!ch.hasChecks) return { ok: false, error: 'This project has no harness/bin/check.mjs and tripwire.mjs to run first, so the app will not commit for you.' };
  // The checks first. A red one stops here: nothing is staged, nothing is committed.
  for (const [name, file] of [['check', CHECKS[0]], ['tripwire', CHECKS[1]]]) {
    const r = await runA(repo, L.nodeCmd(), [file], 15 * 60000);
    if (r.status !== 0) return { ok: false, blocked: name, error: `The ${name} is red, so nothing was committed.`, output: tail(r) };
  }
  // Names are taken literally (a file called * or a[1].txt is that file), and the commit is limited to them:
  // whatever else was staged before stays staged and out of this commit.
  const add = git(repo, '--literal-pathspecs', 'add', '--', ...want);
  if (add.status !== 0) return { ok: false, error: `Could not stage the files: ${tail(add)}` };
  const c = await runA(repo, 'git', ['--literal-pathspecs', 'commit', '-m', msg, '--', ...want], 10 * 60000);   // the repo's own hooks run: never --no-verify
  if (c.status !== 0) { git(repo, '--literal-pathspecs', 'reset', '-q', '--', ...want); return { ok: false, blocked: 'hook', error: 'The commit was refused (a hook in the project said no), so nothing was committed.', output: tail(c) }; }
  const sha = git(repo, 'rev-parse', '--short', 'HEAD').stdout.trim();
  return { ok: true, sha, branch: ch.branch, files: want.length, left: ch.files.length - want.length };
}

export async function pullRequest({ path: p, title, body }) {
  if (!p) return { ok: false, error: 'Open a project first.' };
  const repo = L.expand(p);
  const branch = git(repo, 'rev-parse', '--abbrev-ref', 'HEAD').stdout.trim();
  const base = baseFor(repo);
  if (!branch || branch === 'HEAD') return { ok: false, error: 'This project is on a detached HEAD: switch to a branch first.' };
  if (!base) return { ok: false, error: 'No base branch to open the pull request into: name it in harness/ready.json.' };
  if (branch === base) return { ok: false, error: `You are on ${base}. A pull request needs a branch of its own.` };
  const remote = 'origin';
  const there = git(repo, 'ls-remote', '--exit-code', '--heads', remote, `refs/heads/${branch}`);
  if (there.status !== 0) return { ok: false, needsPush: true, command: `git push -u ${remote} ${branch}`, error: `${branch} is not on ${remote} yet. Pushing stays your own step: run this in Terminal, then press Open pull request again.` };
  const t = String(title || '').trim() || git(repo, 'log', '-1', '--format=%s').stdout.trim() || branch;
  const r = await runA(repo, 'gh', ['pr', 'create', '--base', base, '--head', branch, '--title', t.slice(0, 200), '--body', String(body || 'Opened from the Botracer app.').slice(0, 4000)], 120000);
  const out = `${r.stdout || ''}${r.stderr || ''}`.trim();
  const url = (out.match(/https?:\/\/\S+/g) || []).pop();
  if (r.status !== 0 || !url) return { ok: false, error: `gh did not open it: ${out.split('\n').slice(-3).join(' ').slice(0, 400) || 'no answer'}` };
  return { ok: true, url, branch, base };
}
