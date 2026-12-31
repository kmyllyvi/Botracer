// The chat's two ways out to GitHub (H45, Kimmo 2026-12-11): push a branch, merge a pull request.
// Raw `git push` stays on the chat's never-allowed list; these tools do the same with the rule in code:
// only work/*, fix/* and sprint/* branches, never a push to develop, main or master (a merge may go into develop), never a force or a delete.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { nodeCmd } from './lib.mjs';

export const OPEN_BRANCH = /^(work|fix|sprint)\/[A-Za-z0-9._\/-]+$/;
const PROTECTED = /^(develop|main|master)$/;
export const allowedTarget = (b) => typeof b === 'string' && OPEN_BRANCH.test(b) && !PROTECTED.test(b) && !b.includes('..') && !b.endsWith('/');
// A merge may also go into develop (AGENTS, Kimmo 2026-12-16: "merging into develop should also be allowed for agents").
// A push to develop still never: work reaches develop only through a pull request. main and master stay out.
// The open repo's own switch decides (harness/autonomy.json → merge, "auto" when missing, as pr-review.mjs reads it):
// "all" lets develop in, "auto" keeps develop for a person, "person" refuses every merge.
export const allowedMergeBase = (b, mode = 'auto') => mode !== 'person' && ((mode === 'all' && b === 'develop') || allowedTarget(b));
export function mergeMode(repo) {
  try { const m = JSON.parse(readFileSync(path.join(repo, 'harness', 'autonomy.json'), 'utf8')).merge; return ['all', 'auto', 'person'].includes(m) ? m : 'auto'; } catch { return 'auto'; }
}

// 15 minutes: a push runs the pre-push hook, which runs every check (Kimmo, 2026-12-12: checks on push, not commit).
// Async on purpose: the chat's tools run inside the app's own process, so a blocking spawn here froze the
// whole app (the spinner never ended) for as long as the pre-push checks ran (Kimmo, 2026-12-12).
const run = (cmd, args, cwd, env) => new Promise((resolve) => {
  let out = '', done = false, timedOut = false;
  const fin = (ok, extra = '') => { if (done) return; done = true; clearTimeout(timer); resolve({ ok, out: `${out}${extra}`.trim() }); };
  let c; try { c = spawn(cmd, args, { cwd, env: env || process.env, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return resolve({ ok: false, out: String(e.message || e) }); }
  const timer = setTimeout(() => { timedOut = true; c.kill('SIGTERM'); }, 15 * 60000);
  c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
  c.on('error', (e) => fin(false, `\n${e.message}`));
  c.on('close', (code) => fin(code === 0 && !timedOut, timedOut ? '\ntimed out' : ''));
});

// Push a local branch (or commit) to a branch of the same rule on the remote. No force: a push that
// isn't a fast-forward is refused by git, and that is the answer.
export async function pushBranch(repo, { from, to, remote = 'origin' }, { git = 'git', env } = {}) {
  const target = to || from;
  if (!allowedTarget(target)) return { ok: false, text: `Refused: the chat pushes only to work/, fix/ or sprint/ branches, never develop, main or master (got "${target}").` };
  if (!/^[A-Za-z0-9._\/-]+$/.test(from || '') || from.startsWith('-')) return { ok: false, text: `Refused: "${from}" is not a branch name.` };
  if (!/^[A-Za-z0-9._-]+$/.test(remote) || remote.startsWith('-')) return { ok: false, text: `Refused: "${remote}" is not a remote name.` };
  const v = await run(git, ['rev-parse', '--verify', '--quiet', `${from}^{commit}`], repo, env);
  if (!v.ok) return { ok: false, text: `There is no ${from} here to push.` };
  const r = await run(git, ['push', remote, `${v.out}:refs/heads/${target}`], repo, env);
  return { ok: r.ok, text: r.ok ? `Pushed ${from} to ${remote}/${target}.` : `The push failed: ${(r.out.split('\n').filter((l) => /^RED|error|rejected|fatal|timed out/i.test(l)).slice(-5).join(' ')) || r.out.split('\n').slice(-3).join(' ') || 'no output (cut off?)'}` };
}

// Merge one pull request whose base is an open branch; its own branch is deleted after.
export async function mergePr(repo, { number }, { gh = 'gh', env } = {}) {
  if (!Number.isInteger(number) || number < 1) return { ok: false, text: 'Refused: give the pull request\'s number.' };
  const v = await run(gh, ['pr', 'view', String(number), '--json', 'baseRefName,state,isDraft,statusCheckRollup'], repo, env);
  let pr; try { pr = JSON.parse(v.out); } catch { return { ok: false, text: `Could not read pull request #${number}: ${v.out.split('\n').pop()}` }; }
  if (pr.state !== 'OPEN') return { ok: false, text: `#${number} is ${String(pr.state).toLowerCase()}, not open.` };
  // Only on green: GitHub can't enforce it on a private free repo, so a red merge (#99) turned the base red
  // and every pull request cut from it inherited the red check. A repo with no checks merges as before.
  const notGreen = (pr.statusCheckRollup || []).filter((c) => !['SUCCESS', 'SKIPPED', 'NEUTRAL'].includes(c.conclusion || c.state));
  if (notGreen.length) return { ok: false, text: `Refused: #${number} is not green (${notGreen.map((c) => `${c.name || c.context}: ${String(c.conclusion || c.state || c.status).toLowerCase()}`).join(', ')}). Fix the cause, then merge.` };
  const mode = mergeMode(repo);
  if (!allowedMergeBase(pr.baseRefName, mode)) return { ok: false, text: mode === 'person' ? `Refused: this repo makes every merge wait for a person (harness/autonomy.json → merge: person).` : `Refused: #${number} goes into ${pr.baseRefName}; the chat merges only into a work/, fix/ or sprint/ branch${mode === 'all' ? ' or develop' : ''}, never main or master${mode === 'all' ? '' : ' (develop needs merge: all in harness/autonomy.json)'}.` };
  // The repo's own merge script, when it ships one, is the gate every agent passes (Kimmo, 2026-12-26).
  if (existsSync(path.join(repo, 'harness', 'bin', 'merge.mjs'))) {
    const m = await run(nodeCmd(), [path.join('harness', 'bin', 'merge.mjs'), String(number)], repo, { ...(env || process.env), ELECTRON_RUN_AS_NODE: '1' });
    return { ok: m.ok, text: m.out.trim().split('\n').pop() || (m.ok ? `Merged #${number}.` : 'The merge script refused, with no reason given.') };
  }
  const r = await run(gh, ['pr', 'merge', String(number), '--merge', '--delete-branch'], repo, env);
  return { ok: r.ok, text: r.ok ? `Merged #${number} into ${pr.baseRefName}.` : `The merge failed: ${r.out.split('\n').slice(-3).join(' ')}` };
}

// H41: a card chat records its fix on work/<card> through the app. The card's copy is a git worktree whose index,
// objects and refs live in the working repo's .git, which the card turn's sandbox may not write; so `git commit`
// from its Bash is refused, and this runs it from the app instead: only on that branch, only files inside the copy,
// staged by name, the repo's own commit hooks still run (never --no-verify).
export async function commitWork(tree, { files, message }, { branch, git = 'git', env } = {}) {
  if (!Array.isArray(files) || !files.length) return { ok: false, text: 'Refused: name the files to commit.' };
  if (typeof message !== 'string' || !message.trim()) return { ok: false, text: 'Refused: give a commit message.' };
  const root = path.resolve(tree);
  for (const f of files) {
    const abs = typeof f === 'string' && !f.startsWith('-') ? path.resolve(root, f) : null;
    const rel = abs && path.relative(root, abs);
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || rel.split(path.sep)[0] === '.git') return { ok: false, text: `Refused: "${f}" is not a file in this card's copy.` };
  }
  const b = await run(git, ['symbolic-ref', '--short', '-q', 'HEAD'], root, env);
  if (!b.ok || b.out !== branch) return { ok: false, text: `Refused: the copy is on ${b.out || 'no branch'}; this chat commits only on ${branch}.` };
  const a = await run(git, ['add', '--', ...files], root, env);
  if (!a.ok) return { ok: false, text: `Could not stage: ${a.out.split('\n').slice(-2).join(' ')}` };
  const c = await run(git, ['commit', '-m', message.trim(), '--', ...files], root, env);
  if (!c.ok) return { ok: false, text: `The commit failed: ${c.out.split('\n').slice(-3).join(' ') || 'no output'}` };
  const h = await run(git, ['rev-parse', '--short', 'HEAD'], root, env);
  return { ok: true, text: `Committed ${h.out} on ${branch}.` };
}
