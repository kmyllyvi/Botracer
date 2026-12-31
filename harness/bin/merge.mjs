#!/usr/bin/env node
// The one way an agent merges a pull request (Kimmo, 2026-12-26: "Yes, one merge script for every agent").
//
//   node harness/bin/merge.mjs <pr number or url>
//
// GitHub can't enforce green checks on this private free repo, so #99 merged red, develop went red and every
// pull request cut from it inherited the red check. The app's merge step (plugin/app/gitout.mjs) checks since
// #105; this is the same gate for an agent in a terminal, and it uses Build's own rule (pr-review.mjs → mergeCall):
// open, not a draft, no conflict, no `hold` label, every check green (none red, none still running), the base
// allowed by harness/autonomy.json → merge, and the Reviewer agent's comment says `findings: none` for the
// pull request's head commit. Then `gh pr merge --merge --delete-branch --match-head-commit <sha>`, so a push
// that lands after the check is not merged unreviewed. Exit 0 merged; 1 refused, with the reason; 2 usage.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prInfo, oldComment, reviewedSha, findingsOf, mergeCall } from './pr-review.mjs';

export function mergeMode(repo) {
  try { const m = JSON.parse(readFileSync(path.join(repo, 'harness', 'autonomy.json'), 'utf8')).merge; return ['all', 'auto', 'person'].includes(m) ? m : 'auto'; } catch { return 'auto'; }
}

// run(args) → { code, out }: gh through a runner, so the tests give a fake one.
// A review of an earlier commit still covers the head when every commit since it that the base doesn't have is a
// clean merge of the base: two parents, the second already in the base, and its tree exactly what git's own merge of
// the two parents gives, so no hand edit or conflict fix rides inside it (review of #107). Anything else needs a review.
const localGit = (args) => { const r = spawnSync('git', args, { encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : null; };
export async function baseOnlySince(run, info, reviewed, git = localGit) {
  const slug = (String(info.url || '').match(/github\.com\/([^/]+\/[^/]+)\/pull\//) || [])[1];
  if (!slug || !reviewed) return false;
  const r = await run(['api', `repos/${slug}/compare/${info.baseRefName}...${info.headRefOid}`]);
  let commits; try { commits = JSON.parse(r.out).commits; } catch { return false; }
  if (r.code !== 0 || !Array.isArray(commits)) return false;
  const i = commits.findIndex((c) => String(c.sha).startsWith(reviewed) || String(reviewed).startsWith(c.sha));
  if (i < 0) return false;
  for (const c of commits.slice(i + 1)) {
    const ps = (c.parents || []).map((p) => p.sha);
    if (ps.length !== 2) return false;
    const inBase = await run(['api', `repos/${slug}/compare/${ps[1]}...${info.baseRefName}`, '--jq', '.status']);
    if (inBase.code !== 0 || !['ahead', 'identical'].includes(String(inBase.out).trim())) return false;
    const clean = git(['merge-tree', '--write-tree', ps[0], ps[1]]), tree = git(['rev-parse', `${c.sha}^{tree}`]);
    if (!clean || !tree || clean.split('\n')[0] !== tree) return false;
  }
  return true;
}

// byPerson (in-process only, never a command-line flag, so no agent can pass it): a person's Merge press, their acceptance: the Reviewer's findings, a hold and merge: "person"
// no longer stop it (pr-review.mjs mergeCall); a red or running check, a conflict, main and master still do.
export async function merge(run, pr, { mode = 'auto', byPerson = false, git } = {}) {
  const info = await prInfo(run, [], pr);
  if (!info) return { ok: false, text: `Refused: pull request ${pr} could not be read from GitHub.` };
  if (/^(main|master)$/.test(info.baseRefName || '')) return { ok: false, text: `Refused: #${info.number} goes into ${info.baseRefName}; agents never merge into main or master.` };
  const old = byPerson ? null : await oldComment(run, info);
  const sha = old ? reviewedSha(old.body) : null;
  const findings = old && (sha === info.headRefOid || await baseOnlySince(run, info, sha, git)) ? findingsOf(old.body) : null;
  const c = mergeCall({ info, findings, green: true, mode, byPerson });
  if (c.call !== 'merge') {
    const why = !findings && c.call === 'wait' && /findings line/.test(c.why)
      ? `the Reviewer has not reviewed commit ${String(info.headRefOid).slice(0, 7)}: run node harness/bin/pr-review.mjs ${info.number} first.` : c.why;
    return { ok: false, text: `Refused: #${info.number} not merged (${c.call}): ${why}` };
  }
  const r = await run(['pr', 'merge', String(info.number), '--merge', '--delete-branch', '--match-head-commit', info.headRefOid]);
  return r.code === 0 ? { ok: true, text: `Merged #${info.number} into ${info.baseRefName}.` }
    : { ok: false, text: `The merge failed: ${String(r.out).trim().split('\n').slice(-3).join(' ')}` };
}

async function main() {
  const pr = process.argv[2];
  if (!pr || pr.startsWith('-')) { console.error('usage: node harness/bin/merge.mjs <pr number or url>'); process.exit(2); }
  const run = (args) => { const r = spawnSync('gh', args, { encoding: 'utf8' }); return { code: r.status ?? 1, out: `${r.stdout || ''}${r.stderr || ''}` }; };
  const res = await merge(run, pr, { mode: mergeMode(process.cwd()) });   // never byPerson from the command line (review of #107)
  console.log(res.text);
  process.exit(res.ok ? 0 : 1);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
