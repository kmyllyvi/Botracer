#!/usr/bin/env node
// Done means ticked (LESSONS, L32): a commit on this branch whose subject says a card is done or landed
// must not leave that card `## [ ]` in backlog.md. Only the branch's own commits count (those not on the
// base: the merge-base of HEAD with origin/develop or develop; `--base <rev>` picks another), so old history
// never turns it red. A card a later commit on the branch reopened is left alone. Subjects with "not done", "in testing", "partly" or "waived" are skipped.
// A card left `[ ]` with `- **state**: testing` is merged and waits on a live try (H110), so it is not red either.
// Exit 0 green, 1 red naming the card and the commit. Run by check.mjs.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { open } from './backlog.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const git = (...a) => spawnSync('git', a, { cwd: ROOT, env: ENV, encoding: 'utf8' });

// A real completion phrase: card ids (one or several) followed straight away by "done" or "landed",
// as in "loop: H97 done", "H2 and H3 done", "loop: H41 landed on work/H41". "H84: ... done-when" is not one.
const IDS = String.raw`H\d+(?:(?:,|\s+and|\s*&)\s+H\d+)*`;
const DONE = new RegExp(String.raw`(?:^|[\s:])(${IDS})\s+(?:done|landed)\b`, 'i');
const SKIP = /\b(not done|in testing|partly|waived|undone)\b/i;

// Cards the subject says are finished: ["H2", "H3"].
export function doneCards(subject) {
  if (SKIP.test(subject)) return [];
  const m = DONE.exec(subject);
  return m ? m[1].toUpperCase().match(/H\d+/g) : [];
}
// Ids of cards still open (`## [ ] Hn.`, not in Testing), read through the backlog's one door (backlog.mjs, H13).
export function openCards(root) {
  return new Set(open(root).list().filter((i) => i.depth === 2 && !i.done && !i.testing && /^H\d+$/.test(i.id)).map((i) => i.id));
}
// True when a commit after `sha` (up to HEAD) puts the card back to `## [ ] Hn.` in backlog.md.
function reopenedAfter(sha, id) {
  const p = git('log', '-p', '--format=', `${sha}..HEAD`, '--', 'backlog.md').stdout;
  return p.split('\n').some((l) => l.startsWith('+') && new RegExp(String.raw`^\+## \[ \] ${id}\b`).test(l));
}

function baseRev() {
  const i = process.argv.indexOf('--base');
  if (i > 0) return process.argv[i + 1];
  for (const b of ['origin/develop', 'develop']) {
    const r = git('merge-base', 'HEAD', b);
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return null;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const base = baseRev();
  if (!base || !existsSync(`${ROOT}/backlog.md`)) { console.log('ticked: no base or no backlog.md, nothing to compare'); process.exit(0); }
  const stillOpen = openCards(ROOT);
  const log = git('log', '--format=%h %s', `${base}..HEAD`).stdout.trim().split('\n').filter(Boolean);
  const bad = [];
  for (const line of log) {
    const [sha, ...rest] = line.split(' ');
    for (const id of doneCards(rest.join(' '))) if (stillOpen.has(id) && !reopenedAfter(sha, id)) bad.push(`${id} is still [ ] after ${sha} "${rest.join(' ')}"`);
  }
  for (const b of bad) console.log(`RED   ticked: ${b}`);
  console.log(bad.length ? `ticked: ${bad.length} card(s) said done but left open` : `ticked: ${log.length} branch commits, no done card left open`);
  process.exit(bad.length ? 1 : 0);
}
