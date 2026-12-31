#!/usr/bin/env node
// Secrets scan (Core, part `secrets`; in the commit checks and in CI). Looks for credentials in the
// files about to be committed, so a password or key never lands in the history. A hit blocks: it
// exits 1 and names the file and line. It never prints the secret: only its first characters where
// they are a public prefix (AKIA, ghp_, sk_live), its length and a fingerprint (sha256, 12 hex) to
// allow it by. Shipped to installs as it is; Node and git only, any stack.
//   node harness/bin/secrets.mjs          the staged files, as git will commit them (the hook)
//   node harness/bin/secrets.mjs --all    every tracked file (CI, and a first look at a repo)
// What it looks for: well-known key shapes (cloud keys, private key blocks, the tokens of common
// services, a password inside a connection address) and a high-entropy value assigned to a name
// like secret, token, password or api_key. Skipped: binary files, lock files, minified files and
// files over 1 MB (counted in the output, never silently).
// Settings (optional): harness/secrets-allow.json
//   allow: [{ file, fingerprint?, rule?, who, why }]   a false hit, allowed: `file` is a path or a
//          glob (`tests/fixtures/**`); with `fingerprint` only that value, with `rule` only that kind.
//          An entry without who and why doesn't count, and the scan says so.
//   rules: [{ name, pattern }]   extra key shapes this repo knows (a regular expression)
// Never handles a secret: nothing is written anywhere, and the output is safe to paste.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const ALL = args.includes('--all');
const ALLOW_FILE = 'harness/secrets-allow.json';
const say = (s) => console.log(`secrets: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const git = (a, enc = 'utf8') => execFileSync('git', a, { cwd: ROOT, encoding: enc, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });

// ── Settings ──────────────────────────────────────────────────────────────────
let settings = {};
if (existsSync(path.join(ROOT, ALLOW_FILE))) {
  try { settings = JSON.parse(readFileSync(path.join(ROOT, ALLOW_FILE), 'utf8')); } catch (e) { die(`${ALLOW_FILE} is not valid JSON (${e.message}); fix it, the scan won't guess`); }
}
const glob = (g) => new RegExp(`^${String(g).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/\u0000/g, '.*')}$`);
const allow = [], unsigned = [];
for (const a of settings.allow || []) {
  if (!a?.file || !String(a.who || '').trim() || !String(a.why || '').trim()) { unsigned.push(a?.file || JSON.stringify(a)); continue; }
  allow.push({ ...a, re: glob(a.file) });
}

// ── The rules: well-known shapes first, the generic assignment last ──────────
// `show` is how many leading characters are a public prefix and safe to print.
const SHAPES = [
  { rule: 'private key', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/g, show: 0, block: true },
  { rule: 'AWS access key', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, show: 4 },
  { rule: 'AWS secret key', re: /aws_?secret_?access_?key["']?\s*[:=]\s*["']?([A-Za-z0-9/+=]{40})(?![A-Za-z0-9/+=])/gi, show: 0, group: 1 },
  { rule: 'GitHub token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/g, show: 4 },
  { rule: 'GitLab token', re: /\bglpat-[A-Za-z0-9_-]{20,}/g, show: 6 },
  { rule: 'Slack token', re: /\bxox[abposr]-[A-Za-z0-9-]{10,}/g, show: 5 },
  { rule: 'Slack webhook', re: /https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]{16,}/g, show: 0 },
  { rule: 'Stripe key', re: /\b(?:sk|rk)_live_[A-Za-z0-9]{16,}/g, show: 8 },
  { rule: 'Stripe test key', re: /\b(?:sk|rk)_test_[A-Za-z0-9]{16,}/g, show: 8 },
  { rule: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}(?![0-9A-Za-z_-])/g, show: 4 },
  { rule: 'Anthropic API key', re: /\bsk-ant-[A-Za-z0-9_-]{20,}/g, show: 7 },
  { rule: 'OpenAI API key', re: /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}/g, show: 3 },
  { rule: 'npm token', re: /\bnpm_[A-Za-z0-9]{36}\b/g, show: 4 },
  { rule: 'SendGrid key', re: /\bSG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}\b/g, show: 3 },
  { rule: 'password in an address', re: /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@'"]+:([^\s:/@'"]{3,})@[^\s'"]+/gi, show: 0, group: 1, real: (v) => !placeholder(v) },
];
for (const r of settings.rules || []) {
  try { SHAPES.push({ rule: r.name || 'repo rule', re: new RegExp(r.pattern, 'g'), show: 0 }); } catch (e) { die(`the rule "${r.name}" in ${ALLOW_FILE} is not a valid pattern (${e.message})`); }
}
const NAME = /(?:^|[^A-Za-z0-9])([A-Za-z0-9_.-]*(?:secret|token|passw(?:or)?d|pwd|api[_-]?key|apikey|access[_-]?key|auth[_-]?key|private[_-]?key|credential)s?[A-Za-z0-9_]*)["'\]]?\s*(?::=|=>|[:=])\s*(["'`]?)([^\s"'`,;)]{8,})(["'`]?)/gi;
const PLACEHOLDER = /\$\{|\{\{|<[^>]*>|process\.env|os\.environ|getenv|ENV\[|secrets\.|vars\.|^x{4,}|changeme|change_me|example|placeholder|your[_-]|dummy|redacted|\*{3,}|^(?:true|false|null|none|undefined)$/i;
function placeholder(v) { return PLACEHOLDER.test(v) || /^(.)\1+$/.test(v); }
function entropy(s) {
  const n = {}; for (const c of s) n[c] = (n[c] || 0) + 1;
  return Object.values(n).reduce((e, k) => e - (k / s.length) * Math.log2(k / s.length), 0);
}
function generic(value, quoted) {
  if (value.length < 16 || placeholder(value)) return false;
  // Unquoted, it's likely code (a variable, a call, a property), unless it reads like an env file value.
  if (!quoted && (/[.([]/.test(value) || !/\d/.test(value) || !/[A-Za-z]/.test(value))) return false;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(value)).length;
  return classes >= 2 && entropy(value) >= 3.5;
}

// ── Which files ───────────────────────────────────────────────────────────────
const LOCKS = new Set(['package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lock', 'bun.lockb', 'Cargo.lock', 'Gemfile.lock', 'poetry.lock', 'Pipfile.lock', 'composer.lock', 'go.sum', 'packages.lock.json', 'flake.lock', 'uv.lock', 'mix.lock', 'pubspec.lock', 'Podfile.lock']);
const lockish = (f) => LOCKS.has(path.basename(f)) || /\.lock$/i.test(f);
const minified = (f) => /\.min\.(js|css)$|\.map$/i.test(f);
let files;
try {
  files = (ALL ? git(['ls-files', '-z']) : git(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'])).split('\0').filter(Boolean);
} catch (e) { die(`git could not list the ${ALL ? 'tracked' : 'staged'} files (${String(e.stderr || e.message).trim().split('\n')[0]}): the scan runs inside a git repository`); }
const read = (f) => {
  if (ALL) { const p = path.join(ROOT, f); if (!existsSync(p) || !statSync(p).isFile()) return null; return readFileSync(p); }
  return git(['show', `:${f}`], 'buffer');
};

// ── Scan ──────────────────────────────────────────────────────────────────────
const skipped = { binary: 0, lock: 0, minified: 0, large: 0 };
const hits = [], allowed = [];
const fingerprint = (v) => createHash('sha256').update(v).digest('hex').slice(0, 12);
const isAllowed = (h) => allow.find((a) => a.re.test(h.file) && (!a.fingerprint || a.fingerprint === h.fp) && (!a.rule || a.rule === h.rule));
for (const f of files) {
  if (f === ALLOW_FILE) continue;
  if (lockish(f)) { skipped.lock++; continue; }
  if (minified(f)) { skipped.minified++; continue; }
  const buf = read(f);
  if (!buf) continue;
  if (buf.length > 1 << 20) { skipped.large++; continue; }
  if (buf.subarray(0, 8000).includes(0)) { skipped.binary++; continue; }
  const text = buf.toString('utf8');
  const lines = text.split('\n');
  const found = (line, rule, value, show, fpOf = value) => {
    const h = { file: f, line, rule, mask: `${value.slice(0, show)}…(${value.length} chars)`, fp: fingerprint(fpOf) };
    (isAllowed(h) ? allowed : hits).push(h);
  };
  lines.forEach((l, i) => {
    const taken = [];
    for (const s of SHAPES) {
      for (const m of l.matchAll(s.re)) {
        const value = m[s.group || 0];
        if (s.real && !s.real(value)) continue;
        if (taken.some((t) => t.includes(value) || value.includes(t))) continue;
        taken.push(value);
        let fpOf = value;
        if (s.block) { const end = lines.findIndex((x, j) => j > i && /-----END [A-Z ]*PRIVATE KEY/.test(x)); fpOf = lines.slice(i, end < 0 ? i + 1 : end + 1).join('\n'); }
        found(i + 1, s.rule, value, s.show, fpOf);
      }
    }
    for (const m of l.matchAll(NAME)) {
      const value = m[3], quoted = Boolean(m[2]) && m[2] === m[4];
      if (taken.some((t) => t.includes(value) || value.includes(t))) continue;
      if (!generic(value, quoted)) continue;
      taken.push(value);
      found(i + 1, `secret assigned to ${m[1]}`, value, 0);
    }
  });
}

// ── Report ────────────────────────────────────────────────────────────────────
const what = ALL ? `${files.length} tracked file${files.length === 1 ? '' : 's'}` : `${files.length} staged file${files.length === 1 ? '' : 's'}`;
const skip = Object.entries(skipped).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(', ');
for (const u of unsigned) say(`an allow entry for ${u} doesn't count: it needs who allowed it and why (${ALLOW_FILE})`);
if (!hits.length) {
  say(`clean: ${what} scanned${skip ? `; skipped ${skip}` : ''}${allowed.length ? `; ${allowed.length} allowed in ${ALLOW_FILE}` : ''}`);
  process.exit(0);
}
say(`RED: ${hits.length} possible secret${hits.length === 1 ? '' : 's'} in ${what}${skip ? ` (skipped ${skip})` : ''}:`);
for (const h of hits) console.log(`  ${h.file}:${h.line}  ${h.rule}  ${h.mask}  fingerprint ${h.fp}`);
say('nothing was committed. Take the secret out of the file and read it from the environment instead;');
say('if it was ever pushed or shared, revoke it and make a new one: removing it from the file is not enough.');
say(`A false hit (a fake key in a test, say): add it to ${ALLOW_FILE} → allow, with file, fingerprint, who and why.`);
process.exit(1);
