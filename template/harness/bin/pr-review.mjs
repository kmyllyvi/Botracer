#!/usr/bin/env node
// The Reviewer agent's report on a pull request, and the merge that follows a clean one (H65, H43;
// Kimmo, 2026-12-15: "looks like the loop is missing reviewer agent for open PR and merge after acceptance").
//
//   node harness/bin/pr-review.mjs <pr number or url> [--report <file>]
//
// One comment per pull request, marked <!-- botracer-review -->, ending `findings: none` or `findings: <n>`.
// A new push gets the comment edited, never a second one; a commit already reviewed is not reviewed again
// (its sha is in the comment). Private names (private/harness-names.txt) are blanked before it is posted.
// Without --report the Reviewer agent (harness/autonomy.json → agent, playbook harness/playbooks/reviewer.md)
// reviews the checkout, which must be at the pull request's head. Build (the app) passes the report its
// loop already wrote, so a Build's pull request is reviewed once. A gate: `findings: none` approves the merge,
// findings block it until they are fixed or a person presses Merge (Kimmo, 2026-12-15: "can block/approve and should and must").
// The merge rule (mergeCall) is used by Build: green + `findings: none` + no `hold` label + no red or pending
// check merges; harness/autonomy.json → merge: "person" makes every merge wait for a person's press.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const MARK = '<!-- botracer-review -->';
export const HOLD = 'hold';

export function findingsOf(report) {
  const m = String(report || '').match(/^\s*findings:\s*(none|\d+)\s*$/im);
  return m ? m[1].toLowerCase() : null;
}
export const reviewedSha = (body) => (String(body || '').match(/<!-- sha: ([0-9a-f]{7,40}) -->/) || [])[1] || null;

// The same list and format as the push check (harness/bin/names.mjs); none means nothing to blank.
export function namePatterns(repo) {
  const f = path.join(repo, 'private/harness-names.txt');
  if (!existsSync(f)) return [];
  return readFileSync(f, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
    .map((l) => new RegExp(l.startsWith('re:') ? l.slice(3) : l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'));
}
export function scrub(text, pats) {
  let n = 0; let t = String(text || '');
  for (const p of pats) t = t.replace(new RegExp(p.source, p.flags.includes('g') ? p.flags : `${p.flags}g`), () => { n++; return '[a private name]'; });
  return { text: t, blanked: n };
}

export function commentBody({ report, sha }) {
  const body = String(report || '').trim();
  const f = findingsOf(body);
  const lines = body.split('\n');
  // The comment ends with the findings line, wherever the agent put it.
  const rest = f ? lines.filter((l) => !/^\s*findings:\s*(none|\d+)\s*$/i.test(l)).join('\n').trim() : body;
  return [MARK, `<!-- sha: ${sha} -->`, '### Reviewer agent',
    `${f === 'none' ? '**Approved**: no findings.' : '**Changes requested**: the merge waits until these are fixed, or a person merges it anyway.'} Reviewed commit \`${String(sha).slice(0, 7)}\`.`, '',
    rest || '(no report text)', '', `findings: ${f || 'not counted'}`].join('\n');
}

// gh, through a runner the caller gives: run(args) → { code, out } (or a promise of it). repoArgs: ['--repo', 'owner/name'] or [].
const parse = (out) => { try { return JSON.parse(String(out).trim().split('\n').filter((l) => /^[[{]/.test(l)).pop()); } catch { return null; } };
export async function prInfo(run, repoArgs, pr) {
  const r = await run(['pr', 'view', String(pr), ...repoArgs, '--json', 'number,url,state,isDraft,mergeable,headRefOid,headRefName,baseRefName,labels,statusCheckRollup']);
  const o = r.code === 0 ? parse(r.out) : null;
  return o && o.number ? o : null;
}
function slugOf(info) { return (String(info.url || '').match(/github\.com\/([^/]+\/[^/]+)\/pull\//) || [])[1] || null; }
export async function oldComment(run, info) {
  const slug = slugOf(info); if (!slug) return null;
  const r = await run(['api', `repos/${slug}/issues/${info.number}/comments`, '--paginate']);
  const list = r.code === 0 ? parse(r.out) : null;
  return Array.isArray(list) ? list.filter((c) => String(c.body || '').includes(MARK)).pop() || null : null;
}
// Puts the report on the pull request: { state: 'new' | 'updated' | 'same' | 'failed', findings, blanked, why }.
export async function upsert(run, repoArgs, info, { report, pats = [] }) {
  const sha = info.headRefOid;
  const old = await oldComment(run, info);
  if (old && reviewedSha(old.body) === sha) return { state: 'same', findings: findingsOf(old.body) };
  const { text, blanked } = scrub(commentBody({ report, sha }), pats);
  const dir = mkdtempSync(path.join(tmpdir(), 'pr-review-')); const f = path.join(dir, 'body.md');
  writeFileSync(f, text);
  const slug = slugOf(info);
  const r = old && slug ? await run(['api', '-X', 'PATCH', `repos/${slug}/issues/comments/${old.id}`, '-F', `body=@${f}`])
    : await run(['pr', 'comment', String(info.number), ...repoArgs, '--body-file', f]);
  rmSync(dir, { recursive: true, force: true });
  if (r.code !== 0) return { state: 'failed', findings: findingsOf(report), why: String(r.out).trim().split('\n').pop() };
  return { state: old ? 'updated' : 'new', findings: findingsOf(report), blanked };
}

// The checks on the pull request (CI): 'green' (none, or all passed), 'pending' or 'red', with the names.
export function checksOf(info) {
  const all = info?.statusCheckRollup || [];
  const name = (c) => c.name || c.context || 'a check';
  const red = all.filter((c) => /^(FAILURE|CANCELLED|TIMED_OUT|ACTION_REQUIRED|ERROR|STARTUP_FAILURE)$/.test(c.conclusion || c.state || ''));
  const pend = all.filter((c) => !red.includes(c) && ((c.status && c.status !== 'COMPLETED') || /^(PENDING|EXPECTED|QUEUED|IN_PROGRESS)$/.test(c.state || '')));
  return red.length ? { state: 'red', names: red.map(name) } : pend.length ? { state: 'pending', names: pend.map(name) } : { state: 'green', names: [] };
}

// H43: whether Build merges now. { call: 'merge' | 'wait' | 'pending' | 'hold', why }.
// mode: harness/autonomy.json → merge ("auto" when missing: sprint branches merge on their own, develop, main and master
// wait for a person; "all": every clean, green pull request merges, develop included; "person": every merge waits).
// byPerson: the press of Merge in the app, a person's acceptance: findings and the switch no longer hold it.
export function mergeCall({ info, findings, green, mode = 'auto', hold = false, byPerson = false }) {
  if (!info) return { call: 'wait', why: 'The pull request could not be read from GitHub, so it was not merged.' };
  if (info.state && info.state !== 'OPEN') return { call: 'wait', why: `The pull request is ${String(info.state).toLowerCase()}.` };
  if (!green || info.isDraft) return { call: 'wait', why: 'Only a green pull request merges.' };
  if (info.mergeable === 'CONFLICTING') return { call: 'conflict', why: `It conflicts with ${info.baseRefName}: bring ${info.baseRefName} into it first.` };
  if (!byPerson && (hold || (info.labels || []).some((l) => String(l.name || l).toLowerCase() === HOLD))) return { call: 'hold', why: `On hold (the "${HOLD}" label or the Hold button): it waits for you.` };
  const ch = checksOf(info);
  if (ch.state === 'red') return { call: 'wait', why: `A check on the pull request is red: ${ch.names.join(', ')}.` };
  if (ch.state === 'pending') return { call: 'pending', why: `Waiting for the checks on the pull request: ${ch.names.join(', ')}.` };
  if (byPerson) return { call: 'merge', why: 'Merged by a person\'s press.' };
  if (mode !== 'all' && /^(develop|main|master)$/.test(info.baseRefName || '')) return { call: 'wait', why: `Into ${info.baseRefName} only by a person's press (AGENTS.md: develop, main and master stay the owner's merge).` };
  if (mode === 'person') return { call: 'wait', why: 'Merging needs a person here (harness/autonomy.json → merge: person). Read the review, then press Merge.' };
  if (findings !== 'none') return { call: 'wait', why: findings ? `The Reviewer found ${findings === '1' ? '1 thing' : `${findings} things`}: read its comment on the pull request, then press Merge, or Retry.` : 'The Reviewer\'s report has no findings line, so it was not merged: read it, then press Merge.' };
  return { call: 'merge', why: 'Green, the Reviewer found nothing, no hold: merged on its own.' };
}

// ── the command, for a session or a person's pull request ─────────────────────────────────────────
async function main() {
  const args = process.argv.slice(2);
  const pr = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--report');
  const rf = args.includes('--report') ? args[args.indexOf('--report') + 1] : null;
  if (!pr) { console.log('usage: node harness/bin/pr-review.mjs <pr number or url> [--report <file>]'); process.exit(2); }
  const root = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim() || process.cwd();
  const run = (a) => { const r = spawnSync('gh', a, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return { code: r.status ?? 1, out: `${r.stdout || ''}${r.stderr || ''}${r.error ? r.error.message : ''}` }; };
  const info = await prInfo(run, [], pr);
  if (!info) { console.log(`pr-review: pull request ${pr} could not be read (gh)`); process.exit(1); }
  let report = rf ? readFileSync(rf, 'utf8') : null;
  if (!report) {
    const old = await oldComment(run, info);
    if (old && reviewedSha(old.body) === info.headRefOid) { console.log(`pr-review: ${info.headRefOid.slice(0, 7)} is already reviewed on #${info.number}`); console.log(`findings: ${findingsOf(old.body) || 'not counted'}`); return; }
    const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim();
    if (head !== info.headRefOid) { console.log(`pr-review: check out ${info.headRefName} at ${info.headRefOid.slice(0, 7)} first (here: ${head.slice(0, 7)})`); process.exit(1); }
    let auto = {}; try { auto = JSON.parse(readFileSync(path.join(root, 'harness/autonomy.json'), 'utf8')); } catch { /* defaults */ }
    const [cmd, ...a] = auto.agent || ['claude', '-p', '--output-format', 'json'];
    spawnSync('git', ['fetch', '-q', 'origin', info.baseRefName], { cwd: root });
    const prompt = `Step: review of pull request #${info.number}. Follow harness/playbooks/reviewer.md on \`git diff origin/${info.baseRefName}...HEAD\`, for the backlog item it names and its done when. Change no file. End your report with one line: \`findings: none\` or \`findings: <n>\`.`;
    const r = spawnSync(cmd, [...a, prompt], { cwd: root, encoding: 'utf8', env: { ...process.env, LOOP_STEP: 'review' }, maxBuffer: 64 * 1024 * 1024, timeout: 30 * 60000 });
    report = (r.stdout || '').trim();
    try { const o = JSON.parse(report); if (typeof o?.result === 'string') report = o.result; } catch { /* plain text */ }
    if (r.status !== 0 || !report) { console.log(`pr-review: the Reviewer agent failed (exit ${r.status})`); process.exit(1); }
  }
  const u = await upsert(run, [], info, { report, pats: namePatterns(root) });
  if (u.state === 'failed') { console.log(`pr-review: the comment was not posted: ${u.why}`); process.exit(1); }
  console.log(`pr-review: ${u.state === 'same' ? 'already reviewed' : u.state === 'new' ? 'commented' : 'comment updated'} on #${info.number}${u.blanked ? ` (${u.blanked} private names blanked)` : ''}`);
  console.log(`findings: ${u.findings || 'not counted'}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
