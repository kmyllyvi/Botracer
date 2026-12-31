#!/usr/bin/env node
// Nightly explorer (QA module, card `explorer`; docs/QA-MODULE.md). Each night an AI tester checks
// from outside that yesterday's "added" and "fixed" claims really hold, and files what doesn't.
// The script lists the claims and files; the model only judges. Shipped as it is (INSTALL.md G13).
//   node harness/bin/explorer.mjs [--since "1 day ago"]     the tester's brief: the claims, capped
//   node harness/bin/explorer.mjs --first                   install day: walk the main goals once
//   node harness/bin/explorer.mjs --verdicts <file.json>    show the verdicts; files nothing (dry run)
//   node harness/bin/explorer.mjs --verdicts <file> --file  file each "broken" under # Harden as X-<key>
// Claims: commit subjects "feat: …" / "fix(scope): …" since the window. Verdicts file:
//   { "costUsd": 0.4, "verdicts": [ { "key": "X-…", "verdict": "works|broken|cant-tell", "saw": "…" } ] }
// Anything but works or broken counts as can't tell. Settings: harness/qa.json → explorer:
//   { maxClaims (10), maxFiled (3), costCapUsd (1), interface } (interface falls back to blackbox's).
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { where as backlogWhere } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const say = (s) => console.log(`explorer: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.resolve(ROOT, f), 'utf8')); } catch { return null; } };
const qa = readJson('harness/qa.json') || {};
const cfg = qa.explorer || {};
const num = (v, d) => (Number(v) > 0 ? Number(v) : d);
const maxClaims = num(cfg.maxClaims, 10), maxFiled = num(cfg.maxFiled, 3), cap = num(cfg.costCapUsd, 1);
const key = (claim) => `X-${createHash('sha1').update(claim.toLowerCase().replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 8)}`;

const files = readJson('harness/choices.json')?.modules?.intake?.backlog?.files || {};
const backlog = backlogWhere(ROOT, files.backlog);
const have = backlog ? readFileSync(path.join(ROOT, backlog), 'utf8') : '';

// The claims: feat/fix commit subjects in the window, oldest first, deduped, capped.
function claims() {
  const r = spawnSync('git', ['log', `--since=${opt('--since') || '1 day ago'}`, '--format=%h%x09%s', '--reverse'], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) die('not a git repository with history: there are no claims to check');
  const seen = new Set();
  return r.stdout.split('\n').filter(Boolean).flatMap((l) => {
    const [sha, ...s] = l.split('\t'); const subject = s.join('\t');
    const m = /^(feat|fix)(\([^)]*\))?!?:\s*(.+)$/i.exec(subject);
    if (!m) return [];
    const claim = `${m[1].toLowerCase() === 'fix' ? 'fixed' : 'added'}: ${m[3].trim()}`;
    const k = key(claim);
    if (seen.has(k)) return []; seen.add(k);
    return [{ key: k, sha, claim }];
  });
}

const vf = opt('--verdicts');
if (!vf) {
  const iface = cfg.interface || qa.blackbox?.interface;
  if (!iface) die('no way in: set harness/qa.json → explorer.interface (a URL, a command, a test account). The tester only uses the product from outside');
  const how = typeof iface === 'string' ? iface : JSON.stringify(iface);
  const head = ['You are the nightly explorer. You use the product only from outside, as a user would. You never read its code, its tests, its diff or its repository.',
    `How to reach it: ${how}`, `Spend at most $${cap} on this run.`];
  if (args.includes('--first')) {
    console.log([...head, 'Install day: walk the main goals of the product once (intent.md, as a user would see them). For each, say works, broken or can\'t tell, with what you saw. When torn, say can\'t tell.'].join('\n\n'));
    process.exit(0);
  }
  const all = claims();
  const fresh = all.filter((c) => !have.includes(c.key));
  const take = fresh.slice(0, maxClaims);
  if (!take.length) { say(`no new claims to check (${all.length} in the window, ${all.length - fresh.length} already filed)`); process.exit(0); }
  console.log([...head,
    `Check each claim below. For each, say works, broken or cant-tell, and what you saw. When torn, say cant-tell; never guess broken. Answer as JSON: { "costUsd": <spent>, "verdicts": [ { "key", "verdict", "saw" } ] }`,
    take.map((c) => `- ${c.key}: ${c.claim}`).join('\n'),
    fresh.length > take.length ? `(${fresh.length - take.length} more claims wait for the next night: the cap is ${maxClaims})` : '',
  ].filter(Boolean).join('\n\n'));
  process.exit(0);
}

// The verdicts: show, and with --file, file the broken ones.
const v = readJson(vf);
if (!v || !Array.isArray(v.verdicts)) die(`${vf} isn't a verdicts file ({ "verdicts": [ { "key", "verdict", "saw" } ] })`);
const known = new Map(claims().map((c) => [c.key, c]));
const norm = (x) => (['works', 'broken'].includes(x) ? x : 'cant-tell');
const list = v.verdicts.map((x) => ({ ...x, verdict: norm(x.verdict), claim: known.get(x.key)?.claim || x.claim }));
const unknown = list.filter((x) => !x.claim);
if (unknown.length) die(`verdicts for claims that aren't in the window: ${unknown.map((x) => x.key).join(', ')}. The tester judges only the claims it was given`);
const count = (k) => list.filter((x) => x.verdict === k).length;
say(`${list.length} judged: ${count('works')} works, ${count('broken')} broken, ${count('cant-tell')} can't tell`);
for (const x of list) console.log(`  ${x.key}  ${x.verdict.padEnd(9)} ${x.claim}${x.saw ? `: ${x.saw}` : ''}`);
const over = Number(v.costUsd) > cap;
const broken = list.filter((x) => x.verdict === 'broken');
const fresh = broken.filter((x) => !have.includes(x.key));
if (!args.includes('--file')) { say(`dry run: ${fresh.length} would be filed${broken.length > fresh.length ? `, ${broken.length - fresh.length} already filed` : ''} (--file files them)`); if (over) die(`spent $${v.costUsd}, over the cap of $${cap}`); process.exit(0); }
if (!backlog) die('no backlog file to write to (backlog.md, or the path in harness/choices.json)');
const take = fresh.slice(0, maxFiled);
if (take.length) {
  const now = new Date().toISOString().slice(0, 10);
  const items = take.map((x) => [
    `## [ ] ${x.key}. Broken: ${x.claim}`,
    `- **why**: the nightly explorer (${now}) found the claim doesn't hold from outside${x.saw ? `: ${x.saw}` : ''}${known.get(x.key) ? ` (commit ${known.get(x.key).sha})` : ''}`,
    '- **done when**: a test reproduces it, the fix makes it pass, and the explorer finds it works',
    '- **who**: a session',
    `- **source**: explorer, **ref**: ${x.key}`,
  ].join('\n')).join('\n\n');
  let text = have.replace(/\s*$/, '\n');
  text = /^# Harden\s*$/m.test(text) ? text.replace(/^# Harden\s*$/m, (h) => `${h}\n\n${items}\n`) : `${text}\n# Harden\n\n${items}\n`;
  writeFileSync(path.join(ROOT, backlog), text);
}
say(`filed ${take.length} under # Harden in ${backlog}${broken.length - fresh.length ? `; ${broken.length - fresh.length} already filed` : ''}${fresh.length > take.length ? `; ${fresh.length - take.length} over the cap of ${maxFiled}, next night` : ''}`);
if (over) die(`spent $${v.costUsd}, over the cap of $${cap}: the next run waits for a person`);
