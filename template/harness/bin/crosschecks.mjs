#!/usr/bin/env node
// Cross-checks (Watch, card `crosschecks`; docs/X-CHECK.md, the xmirror half). Two systems that
// should agree are read side by side; each disagreement is printed with a proposed fix. It never
// writes to either side: the fix is the owner's to make. Node only, shipped as it is.
//   node harness/bin/crosschecks.mjs           read every pair; print each disagreement (changes nothing)
//   node harness/bin/crosschecks.mjs --file    the same, and file each new one in the backlog (# Harden)
// Settings: harness/ops.json → crosschecks: { maxPerRun: 10, pairs: [ ... ] }, two kinds of pair:
//   { name, kind: "issues", tracker: <side>, code: <side> }
//     The tracker's items (Linear) against the code host's issues and pull requests (GitHub). An
//     item and a PR/issue are linked when the PR/issue names the item's id (title, branch or body)
//     or the item links the PR/issue's address. Flags: an item done or dropped while its PR/issue is
//     still open; a PR merged while its item is still not started; an issue closed while its item is
//     still open. GitHub is the truth for what happened (merged code).
//     Sides (pluggable, by "type"):
//       { type: "linear", team: "KEY" (optional), days: 90, tokenEnv: "LINEAR_API_KEY", baseUrl }
//       { type: "github", repo: "owner/name", days: 90, tokenEnv: "GITHUB_TOKEN", baseUrl }
//       { type: "command", command }  prints a JSON array of { id, title, state: open|in-progress|
//         done|dropped, url, links: [], kind: issue|pr, merged, text } for any other tracker or host
//     baseUrl defaults to the real API (https://api.linear.app, https://api.github.com).
//   { name, kind: "docs", shared: "<a folder, e.g. a synced Drive folder>", repo: "docs",
//     truth: "newer" | "shared" | "repo" (default newer), ext: [".md"] (optional) }
//     A file with the same path (or, failing that, the same unique name) on both sides whose
//     content differs; it says which side is newer (the repo side's time is its last commit, or the
//     file's own time when it has uncommitted changes).
// Tokens are read from the environment by name and sent only to the API; never printed or written.
// Each run is logged to the run log (OPS_LOG, else harness/ops.json → log, else logs/ops.jsonl) as
// type "crosschecks". Each finding has a stable key (X- + 8 hex); a key already in the backlog is
// not filed again. No settings, or a side that can't be read, is red.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { where as backlogWhere } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`crosschecks: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const ops = readJson('harness/ops.json') || {};
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : path.resolve(ROOT, ops.log || 'logs/ops.jsonl');
const write = (e) => { mkdirSync(path.dirname(LOG), { recursive: true }); appendFileSync(LOG, `${JSON.stringify({ time: new Date().toISOString(), ...e })}\n`); };
const hash = (s) => createHash('sha1').update(s).digest('hex');
const cfg = ops.crosschecks;
if (!cfg) die('no crosschecks settings: add "crosschecks" with its pairs to harness/ops.json');
const pairs = Array.isArray(cfg.pairs) ? cfg.pairs : [];
if (!pairs.length) die('crosschecks in harness/ops.json lists no pairs: add each two systems that should agree');

// ── Sides ─────────────────────────────────────────────────────────────────────
const sinceIso = (s) => new Date(Date.now() - (Number(s.days) || 90) * 864e5).toISOString();
const token = (s, dflt) => {
  const n = s.tokenEnv || dflt;
  if (!process.env[n]) throw new Error(`${n} is not set in the environment`);
  return process.env[n];
};
async function http(url, init) {
  let res;
  try { res = await fetch(url, { ...init, signal: AbortSignal.timeout(30000) }); } catch (e) { throw new Error(`${new URL(url).host} did not answer (${e.cause?.code || e.name})`); }
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return res;
}
const LINEAR_STATE = { completed: 'done', canceled: 'dropped', started: 'in-progress' };
const SIDES = {
  async linear(s) {
    const key = token(s, 'LINEAR_API_KEY'), url = `${(s.baseUrl || 'https://api.linear.app').replace(/\/$/, '')}/graphql`;
    const filter = { updatedAt: { gt: sinceIso(s) }, ...(s.team ? { team: { key: { eq: s.team } } } : {}) };
    const query = 'query($after:String,$filter:IssueFilter){issues(first:100,after:$after,filter:$filter){nodes{identifier title url updatedAt state{name type} attachments{nodes{url}}}pageInfo{hasNextPage endCursor}}}';
    const out = [];
    let after = null;
    for (let page = 0; page < 20; page++) {
      const body = await (await http(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: key }, body: JSON.stringify({ query, variables: { after, filter } }) })).json();
      if (body.errors?.length) throw new Error(`Linear said: ${body.errors[0].message}`);
      const c = body.data?.issues;
      if (!c) throw new Error('Linear answered without issues');
      for (const n of c.nodes) out.push({ id: n.identifier, title: n.title, url: n.url, state: LINEAR_STATE[n.state?.type] || 'open', stateName: n.state?.name, links: (n.attachments?.nodes || []).map((a) => a.url), kind: 'issue' });
      if (!c.pageInfo?.hasNextPage) break;
      after = c.pageInfo.endCursor;
    }
    return out;
  },
  async github(s) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(s.repo || '')) throw new Error(`name the repository as owner/name ("${s.repo || ''}")`);
    const tok = token(s, 'GITHUB_TOKEN'), base = (s.baseUrl || 'https://api.github.com').replace(/\/$/, ''), since = sinceIso(s);
    const headers = { authorization: `Bearer ${tok}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'crosschecks' };
    const pages = async (first, stop) => {
      const all = [];
      let next = first;
      for (let p = 0; next && p < 10; p++) {
        const res = await http(next, { headers });
        const got = await res.json();
        all.push(...got);
        if (stop && got.length && stop(got[got.length - 1])) break;
        next = (/<([^>]+)>;\s*rel="next"/.exec(res.headers.get('link') || '') || [])[1];
      }
      return all;
    };
    const out = [];
    for (const i of await pages(`${base}/repos/${s.repo}/issues?state=all&per_page=100&since=${encodeURIComponent(since)}`)) {
      if (i.pull_request) continue;
      out.push({ id: `#${i.number}`, kind: 'issue', title: i.title, url: i.html_url, state: i.state === 'open' ? 'open' : i.state_reason === 'not_planned' ? 'dropped' : 'done', text: `${i.title}\n${i.body || ''}` });
    }
    for (const p of await pages(`${base}/repos/${s.repo}/pulls?state=all&per_page=100&sort=updated&direction=desc`, (last) => last.updated_at < since)) {
      if (p.updated_at < since) continue;
      out.push({ id: `#${p.number}`, kind: 'pr', title: p.title, url: p.html_url, state: p.state === 'open' ? 'open' : p.merged_at ? 'done' : 'dropped', merged: !!p.merged_at, text: `${p.title}\n${p.head?.ref || ''}\n${p.body || ''}` });
    }
    return out;
  },
  async command(s) {
    let raw;
    try { raw = execFileSync(s.command, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { throw new Error(`its command failed (exit ${e.status ?? e.code})`); }
    let list;
    try { list = JSON.parse(raw); } catch { throw new Error('its command did not print a JSON array'); }
    if (!Array.isArray(list)) throw new Error('its command did not print a JSON array');
    return list.map((r) => ({ links: [], kind: 'issue', ...r, id: String(r.id), text: r.text || r.title || '' }));
  },
};
const sideName = (s) => ({ linear: 'Linear', github: 'GitHub' }[s?.type] || s?.name || 'the other side');
async function read(s) {
  if (!s || !SIDES[s.type]) throw new Error(`no side of type "${s?.type || ''}" (one of ${Object.keys(SIDES).join(', ')})`);
  return SIDES[s.type](s);
}

// ── Pairs ─────────────────────────────────────────────────────────────────────
const findings = [], unread = [];
const finding = (pair, ids, text, fix) => findings.push({ key: `X-${hash(`${pair}\n${ids}`).slice(0, 8)}`, pair, text, fix });
const label = (g) => `${g.kind === 'pr' ? 'PR' : 'issue'} ${g.id}`;
const shown = (t) => t.stateName || { open: 'not started', 'in-progress': 'in progress', done: 'done', dropped: 'dropped' }[t.state];

async function issues(p) {
  let ts, gs;
  try { ts = await read(p.tracker); } catch (e) { return unread.push(`${p.name}: couldn't read ${sideName(p.tracker)}: ${e.message}`); }
  try { gs = await read(p.code); } catch (e) { return unread.push(`${p.name}: couldn't read ${sideName(p.code)}: ${e.message}`); }
  const T = sideName(p.tracker), G = sideName(p.code);
  for (const t of ts) {
    const idRe = new RegExp(`(^|[^\\w-])${t.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`, 'i');
    for (const g of gs.filter((x) => idRe.test(x.text || '') || (t.links || []).includes(x.url))) {
      if (['done', 'dropped'].includes(t.state) && g.state === 'open') {
        finding(p.name, `closed-open\n${t.id}\n${g.id}`, `${t.id} is ${shown(t)} in ${T} but its ${label(g)} is still open in ${G}`,
          `${g.kind === 'pr' ? 'merge or close' : 'close'} ${label(g)} in ${G}, or reopen ${t.id} in ${T} if work remains`);
      } else if (g.kind === 'pr' && g.merged && t.state === 'open') {
        finding(p.name, `merged-open\n${t.id}\n${g.id}`, `${label(g)} is merged in ${G} but ${t.id} is still ${shown(t)} in ${T}`,
          `move ${t.id} to done in ${T} (or to in progress, if more work is coming)`);
      } else if (g.kind === 'issue' && g.state !== 'open' && ['open', 'in-progress'].includes(t.state)) {
        finding(p.name, `issue-closed\n${t.id}\n${g.id}`, `${label(g)} is closed in ${G} but ${t.id} is still ${shown(t)} in ${T}`,
          `close ${t.id} in ${T}, or reopen ${label(g)} in ${G} if work remains`);
      }
    }
  }
  say(`${p.name}: ${ts.length} items in ${T}, ${gs.length} issues and PRs in ${G} read`);
}

function walk(dir, ext) {
  const out = [];
  const go = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const f = path.join(d, e.name);
    if (e.isDirectory()) go(f);
    else if (!ext || ext.includes(path.extname(e.name).toLowerCase())) out.push(path.relative(dir, f));
  } };
  go(dir);
  return out;
}
const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
function repoTime(rel) {
  const abs = path.join(ROOT, rel);
  try {
    const dirty = execFileSync('git', ['status', '--porcelain', '--', rel], { cwd: ROOT, env: gitEnv, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const t = execFileSync('git', ['log', '-1', '--format=%cI', '--', rel], { cwd: ROOT, env: gitEnv, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (!dirty && t) return Date.parse(t);
  } catch { /* not a git repo: the file's own time */ }
  return statSync(abs).mtimeMs;
}
const norm = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '').replace(/\s*$/, '\n');
function docs(p) {
  const shared = p.shared && path.resolve(ROOT, p.shared), repo = path.resolve(ROOT, p.repo || 'docs');
  if (!shared || !existsSync(shared)) return unread.push(`${p.name}: couldn't read the shared folder (${p.shared || 'not set'}): it does not exist here`);
  if (!existsSync(repo)) return unread.push(`${p.name}: couldn't read the repo folder (${p.repo || 'docs'}): it does not exist`);
  const ext = p.ext && [].concat(p.ext).map((e) => e.toLowerCase());
  const a = walk(shared, ext), b = walk(repo, ext);
  const base = (l) => { const m = new Map(); for (const f of l) { const k = path.basename(f); m.set(k, m.has(k) ? null : f); } return m; };
  const ba = base(a), bb = base(b);
  let pairsSeen = 0;
  for (const fa of a) {
    const fb = b.includes(fa) ? fa : (ba.get(path.basename(fa)) && bb.get(path.basename(fa)));
    if (!fb) continue;
    pairsSeen++;
    const ca = norm(path.join(shared, fa)), cb = norm(path.join(repo, fb));
    if (ca === cb) continue;
    const relRepo = path.relative(ROOT, path.join(repo, fb));
    const ta = statSync(path.join(shared, fa)).mtimeMs, tb = repoTime(relRepo);
    const newer = ta > tb ? 'shared' : 'repo', day = (t) => new Date(t).toISOString().slice(0, 10);
    const truth = ['shared', 'repo'].includes(p.truth) ? p.truth : newer;
    finding(p.name, `doc\n${fa}\n${hash(ca)}\n${hash(cb)}`,
      `${relRepo} differs from the shared copy ${fa}; the ${newer === 'shared' ? 'shared copy' : 'repo copy'} is newer (shared ${day(ta)}, repo ${day(tb)})`,
      truth === 'shared' ? `copy the shared ${fa} over ${relRepo} and commit it${truth !== newer ? ' (the shared copy is the truth here, though the repo one is newer: check what changed first)' : ''}`
        : `copy ${relRepo} over the shared ${fa}${truth !== newer ? ' (the repo is the truth here, though the shared copy is newer: check what changed first)' : ''}`);
  }
  say(`${p.name}: ${pairsSeen} file${pairsSeen === 1 ? '' : 's'} on both sides compared (${a.length} shared, ${b.length} in the repo)`);
}

for (const [i, p] of pairs.entries()) {
  p.name = p.name || `pair ${i + 1}`;
  if (p.kind === 'issues') await issues(p);
  else if (p.kind === 'docs') docs(p);
  else unread.push(`${p.name}: no kind of pair "${p.kind || ''}" (issues or docs)`);
}
write({ type: 'crosschecks', ok: !findings.length && !unread.length, findings: findings.map((f) => f.key), unread: unread.length });
for (const u of unread) say(`NOT CHECKED ${u}`);
for (const f of findings) say(`${f.key} ${f.pair}: ${f.text}\n    proposed fix: ${f.fix}`);
if (!findings.length && !unread.length) { say(`all ${pairs.length} pair${pairs.length === 1 ? '' : 's'} agree`); process.exit(0); }
const verdict = `${findings.length} disagreement${findings.length === 1 ? '' : 's'}${unread.length ? `, ${unread.length} pair${unread.length === 1 ? '' : 's'} not checked` : ''}`;
if (!args.includes('--file') || !findings.length) die(`${verdict}${findings.length ? '; nothing filed (--file files them in the backlog)' : ''}`);

// File: one backlog item per new finding, under # Harden, deduplicated by key (as testtriage does).
const bf = readJson('harness/choices.json')?.modules?.intake?.backlog?.files || {};
const backlog = backlogWhere(ROOT, bf.backlog);
if (!backlog) die(`${verdict}; no backlog file to file them in (backlog.md, or the path in harness/choices.json)`);
const have = readFileSync(path.join(ROOT, backlog), 'utf8');
const fresh = findings.filter((f) => !have.includes(f.key));
const max = Number(cfg.maxPerRun) > 0 ? Number(cfg.maxPerRun) : 10;
const take = fresh.slice(0, max), today = new Date().toISOString().slice(0, 10);
if (take.length) {
  const items = take.map((f) => [
    `## [ ] ${f.key}. Out of step: ${f.text}`,
    `- **why**: ${f.pair} disagree: ${f.text} (seen ${today})`,
    `- **proposed fix**: ${f.fix}. The check never applies it; making the change on either side is the owner's call`,
    '- **done when**: both sides agree and the next crosschecks run no longer reports it',
    '- **who**: the owner, or a session the owner hands it to',
    `- **source**: crosschecks, **ref**: ${f.key}`,
  ].join('\n')).join('\n\n');
  let text = have.replace(/\s*$/, '\n');
  text = /^# Harden[ \t]*$/m.test(text) ? text.replace(/^# Harden[ \t]*$/m, (h) => `${h}\n\n${items}\n`) : `${text}\n# Harden\n\n${items}\n`;
  writeFileSync(path.join(ROOT, backlog), text);
}
die(`${verdict}; filed ${take.length} under # Harden in ${backlog}, ${findings.length - fresh.length} already filed${fresh.length > take.length ? `, ${fresh.length - take.length} over the cap of ${max}, next run` : ''}`);
