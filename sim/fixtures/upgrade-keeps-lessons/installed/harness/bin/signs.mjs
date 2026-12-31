// Shared signature lists, decisions and the source scan. Imported by tripwire.mjs and status.mjs.
// Measures nothing itself; never run it as a gate. Lists marked GUESSED are the installer's guesses
// until the owner names the provider (RUNBOOK.md -> open questions).
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ROOT } from './cases.mjs';

// The owner's code: every .html/.js/.mjs/.cjs/.ts file outside the layer and outside tooling folders.
// Test files, .d.ts and `import type` lines don't count (same scope for every row).
const SKIP_DIRS = new Set(['.git', 'node_modules', 'harness', 'logs', 'reports', '.claude', '.github']);
const CODE = /\.(html?|m?js|cjs|ts)$/;
const NOT_CODE = /(\.test\.|\.spec\.|\.d\.ts$)/;

export function sourceFiles(dir = ROOT) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(name)) out.push(...sourceFiles(full));
    } else if (CODE.test(name) && !NOT_CODE.test(name)) {
      out.push(full);
    }
  }
  return out;
}

export function scan(patterns) {
  const hits = [];
  for (const file of sourceFiles()) {
    const lines = readFileSync(file, 'utf8').split('\n').filter((l) => !/^\s*import\s+type\b/.test(l));
    const text = lines.join('\n');
    for (const p of patterns) {
      if (p.test(text)) hits.push({ file: relative(ROOT, file), sign: p.source });
    }
  }
  return hits;
}

// Row C (S1 draft calls a model). GUESSED: provider not named ("Sonnet-class via API": don't know).
export const MODEL_SIGNS = [
  /@anthropic-ai\/sdk/, /api\.anthropic\.com/, /['"]openai['"]/, /api\.openai\.com/,
  /@google\/generative-ai/, /generativelanguage\.googleapis\.com/, /api\.mistral\.ai/,
];

// S2 price: the pricing code itself (exists today in index.html).
export const PRICE_SIGNS = [/\bpriceQuote\b/];

// S3 send: code that sends email. GUESSED: today Sam sends by hand ("mail client": don't know).
export const SEND_SIGNS = [
  /mailto:/, /nodemailer/, /\bsmtp\b/i, /@sendgrid\//, /api\.sendgrid\.com/, /postmark/i,
  /api\.resend\.com/, /mailgun/i, /gmail\.googleapis\.com/,
];

// Signs of running software (rows F and G). None today: the page runs from file://.
export const RUN_FILES = ['Dockerfile', 'Procfile', 'fly.toml', 'vercel.json', 'netlify.toml', 'serverless.yml'];
export const RUN_CODE_SIGNS = [/\.listen\(/];

export function runSigns() {
  const found = RUN_FILES.filter((f) => existsSync(join(ROOT, f)));
  const pkg = join(ROOT, 'package.json');
  if (existsSync(pkg)) {
    try { if (JSON.parse(readFileSync(pkg, 'utf8')).scripts?.start) found.push('package.json start script'); } catch {}
  }
  const wf = join(ROOT, '.github', 'workflows');
  if (existsSync(wf)) for (const f of readdirSync(wf)) if (f.startsWith('deploy')) found.push(`.github/workflows/${f}`);
  for (const h of scan(RUN_CODE_SIGNS)) found.push(`${h.file} (.listen)`);
  return found;
}

// Row D decisions, one per step, each naming its own approval check. Owner's answers, 2026-11-15.
// Values: "not decided" | "add the control" | { decision: "accept the risk", by, reason, revisit }.
export const DECISIONS = {
  S2: { row: 'D', step: 'S2 price (quotes under €500 go out without review)', signs: PRICE_SIGNS,
        check: 'approval-check-S2.mjs', decision: { decision: 'accept the risk', by: 'Sam Rivera', on: '2026-12-01', revisit: '2027-03-01',
          reason: 'under €500 a wrong total costs less than a day of review; Sam reads the weekly sent list' }, backlog: 'D1' },
  S3: { row: 'D', step: 'S3 send (quotes under €500 are sent unreviewed)', signs: SEND_SIGNS,
        check: 'approval-check-S3.mjs', decision: 'not decided', backlog: 'D1' },
  // Row G (S2, S3 not attended): the Alerts card. Filled from harness/choices.json at Step 3.
  RUN: { row: 'G', decision: 'add the control' },
};

// The worst silent break per step, in the owner's words, and the step's signature.
// guard: what must exist once the signature is in the code.
export const WORST = {
  S1: { break: null, decide: 'D3', signs: MODEL_SIGNS },
  S2: { break: 'A wrong quote total (going to a customer)', signs: PRICE_SIGNS,
        guard: 'at least one confirmed S2 case, replayed by replay.mjs as "worst-S2: a confirmed quote total never changes"' },
  // Sam: "I don't know beyond this: a sent quote can't be taken back." That names why it hurts, not
  // what breaks, so the break is not known yet (Decide item D3) and the check warns.
  S3: { break: null, said: "a sent quote can't be taken back", decide: 'D3', signs: SEND_SIGNS },
};
