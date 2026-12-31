#!/usr/bin/env node
// Escaped defects (QA module, a Step 1 part on existing code, not a card; docs/QA-MODULE.md).
// Mines the history for bugs that got past the checks: a fix commit that changed code an earlier
// commit brought in, which passed whatever gates and review there were then. Each becomes a draft
// lesson, so an existing project starts with lessons on day one. Shipped as it is (INSTALL.md G13).
//   node harness/bin/escaped.mjs [--since "1 year ago"] [--max 10]   list the escapes; changes nothing
//   node harness/bin/escaped.mjs ... --write                         add each new one to harness/LESSONS.md as a draft row
// A fix commit: subject "fix: …", "fix(scope): …", or one that says fix/fixes/fixed/hotfix/bug.
// Only code counts: tests, docs, lockfiles and harness/ are left out. Where the fixed lines came
// from is found with git blame on the commit before the fix.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const say = (s) => console.log(`escaped: ${s}`);
const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const max = Number(opt('--max', 10)) > 0 ? Number(opt('--max', 10)) : 10;

const FIX = /^(fix|hotfix)(\([^)]*\))?!?:|\b(fix(es|ed)?|hotfix|bug)\b/i;
const TEST = /(^|\/)(tests?|__tests__|spec|e2e)\/|\.(test|spec)\.[a-z]+$|_test\.(go|py)$|(^|\/)test_[^/]+\.py$/i;
const NOT_CODE = /\.(md|txt|lock|json|ya?ml|toml|svg|png|jpe?g|gif|ico|csv)$|(^|\/)(harness|docs?)\/|package-lock|yarn\.lock|pnpm-lock/i;

const log = git('log', `--since=${opt('--since', '1 year ago')}`, '--no-merges', '--format=%H%x09%ad%x09%s', '--date=short');
if (log.status !== 0) { say('RED: not a git repository with history: nothing to mine'); process.exit(1); }
const escapes = [];
for (const line of log.stdout.split('\n').filter(Boolean)) {
  if (escapes.length >= max) break;
  const [sha, date, ...s] = line.split('\t'); const subject = s.join('\t');
  if (!FIX.test(subject) || git('rev-parse', '--verify', '-q', `${sha}^`).status !== 0) continue;
  const changed = git('diff', '--name-only', `${sha}^`, sha).stdout.split('\n').filter(Boolean);
  const code = changed.filter((f) => !TEST.test(f) && !NOT_CODE.test(f));
  if (!code.length) continue;
  const from = new Map();
  for (const f of code) {
    if (git('cat-file', '-e', `${sha}^:${f}`).status !== 0) continue; // a new file: nothing escaped there
    for (const h of git('diff', '-U0', `${sha}^`, sha, '--', f).stdout.matchAll(/^@@ -(\d+)(?:,(\d+))? /gm)) {
      const start = Number(h[1]); const n = h[2] === undefined ? 1 : Number(h[2]);
      const lines = n > 0 ? `${start},+${n}` : `${Math.max(start, 1)},+1`; // an insertion: the line it went after
      const b = git('blame', '--porcelain', '-L', lines, `${sha}^`, '--', f).stdout;
      for (const m of b.matchAll(/^([0-9a-f]{40}) \d+ \d+/gm)) from.set(m[1], (from.get(m[1]) || 0) + 1);
    }
  }
  const [intro] = [...from.entries()].sort((a, b) => b[1] - a[1])[0] || [];
  if (!intro) continue;
  const introSubject = git('log', '-1', '--format=%s', intro).stdout.trim();
  escapes.push({ sha: sha.slice(0, 7), date, subject, files: code, intro: intro.slice(0, 7), introSubject, testAdded: changed.some((f) => TEST.test(f)) });
}

const LESSONS = path.join(ROOT, 'harness/LESSONS.md');
const have = existsSync(LESSONS) ? readFileSync(LESSONS, 'utf8') : '';
const fresh = escapes.filter((e) => !have.includes(`fix ${e.sha}`));
say(`${escapes.length} escaped defect${escapes.length === 1 ? '' : 's'} in the history (cap ${max}); ${escapes.length - fresh.length} already in harness/LESSONS.md; ${fresh.length} new`);
for (const e of fresh) console.log(`  ${e.sha} ${e.date} "${e.subject}" fixes code from ${e.intro} "${e.introSubject}" (${e.files.join(', ')}); ${e.testAdded ? 'a test came with the fix' : 'no test came with the fix'}`);
if (!args.includes('--write') || !fresh.length) process.exit(0);

const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\s+/g, ' ');
const rows = fresh.map((e) => `| ${e.date} | ${cell(`Escaped: "${e.subject}" (fix ${e.sha}) fixed code that came in with ${e.intro} "${e.introSubject}" in ${e.files.join(', ')}, past the checks of the time.`)} | ${cell(`*draft, for the PM to adopt:* ${e.testAdded ? 'keep the test that came with the fix; a change like this comes with one from the start' : `a change to ${e.files[0]} comes with a test that would have caught this`}`)} | *no gate yet* |`);
let text = have || '# Lessons\n\nOne row per correction: what went wrong, the rule it became, and the gate that now enforces it (or *no gate yet*).\n\n| date | what went wrong | the rule | gate |\n|---|---|---|---|\n';
const lines = text.replace(/\s*$/, '').split('\n');
const last = lines.reduce((a, l, i) => (/^\|/.test(l) ? i : a), -1);
if (last < 0) lines.push('', '| date | what went wrong | the rule | gate |', '|---|---|---|---|', ...rows);
else lines.splice(last + 1, 0, ...rows);
writeFileSync(LESSONS, `${lines.join('\n')}\n`);
say(`added ${rows.length} draft lesson${rows.length === 1 ? '' : 's'} to harness/LESSONS.md; the PM adopts or drops each (the owner may overturn)`);
