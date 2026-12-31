#!/usr/bin/env node
// Model gateway check (Build module, card `gateway`; INSTALL.md G14, row H). Every model call goes
// through src/model/gateway.mjs; this check finds the ones that go around it, a provider SDK imported
// or a provider's address written outside the gateway's folder, and names each by file and line
// (KPI one-model-path). It also checks the gateway's settings and prints today's spend against the
// cap. Shipped as it is; Node only.
//   node harness/bin/gateway.mjs            the check; exit 1 names every call around the gateway
// Settings: harness/ops.json → gateway: { shape, baseUrl, keyEnv, model, dailyCapUsd, prices }
// (see src/model/gateway.mjs), plus for this check:
//   dir:   "src/model/"    where model calls may live (default)
//   allow: ["scripts/eval/"]   other paths the owner allows to call a provider directly, each a
//          decision written down, not a silence
// Red when there are no gateway settings, no baseUrl, keyEnv, daily cap or price, or when a file
// calls a model around the gateway. It reads the repo's tracked files (git), else every file;
// node_modules, harness/, build output and Markdown are not read.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const say = (s) => console.log(`gateway: ${s}`);
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const ops = readJson('harness/ops.json') || {};
const g = ops.gateway;
if (!g) { say('RED: no gateway settings: add "gateway" to harness/ops.json (INSTALL.md G14)'); say('one-model-path: unknown'); process.exit(1); }

const problems = [];
if (!g.baseUrl) problems.push('no baseUrl: the provider\'s address, e.g. https://api.openai.com/v1');
if (!g.keyEnv) problems.push('no keyEnv: the name of the environment variable that holds the key (never the key)');
if (!(Number(g.dailyCapUsd) >= 0) || g.dailyCapUsd === '' || g.dailyCapUsd == null) problems.push('no dailyCapUsd: without a cap, a loop can spend without limit');
if (!g.prices || !Object.keys(g.prices).length) problems.push('no prices: every call\'s cost would be unknown');
const dir = String(g.dir || 'src/model/').replace(/\/?$/, '/');
if (!existsSync(path.join(ROOT, dir))) problems.push(`no ${dir}: copy src/model/gateway.mjs there`);

// ── Calls around the gateway ─────────────────────────────────────────────────
const CODE = /\.(m?[jt]sx?|cjs|cts|py|rb|go|java|kt|cs|php|rs|swift|ex|exs)$/i;
const SKIP = /(^|\/)(node_modules|\.git|harness|dist|build|out|coverage|vendor|\.next|\.venv|venv|__pycache__)\//;
const SDK = '(openai|@anthropic-ai\\/[\\w-]+|@google\\/generative-ai|@google\\/genai|@mistralai\\/mistralai|cohere-ai|groq-sdk|ai|@ai-sdk\\/[\\w-]+|ollama|@aws-sdk\\/client-bedrock-runtime|langchain|@langchain\\/[\\w-]+|litellm)';
const RULES = [
  [new RegExp(`(from\\s*|require\\(\\s*|import\\(\\s*|import\\s+)['"]${SDK}['"]`), (m) => `imports ${m[2]}`],
  [/^\s*(?:import|from)\s+(openai|anthropic|google\.generativeai|google\.genai|mistralai|cohere|groq|litellm|langchain_openai|langchain_anthropic)\b/, (m) => `imports ${m[1]}`],
  [/(api\.openai\.com|[\w-]+\.openai\.azure\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com|aiplatform\.googleapis\.com|api\.mistral\.ai|api\.groq\.com|api\.cohere\.(?:ai|com)|openrouter\.ai\/api|bedrock-runtime\.[\w.-]+|api\.together\.xyz|api\.deepseek\.com|api\.x\.ai)/, (m) => `calls ${m[1]}`],
];
const allow = [dir, ...(g.allow || []).map(String)];
let files;
try {
  files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean);
} catch {
  files = [];
  const walk = (d) => { for (const e of readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
    const p = d ? `${d}/${e.name}` : e.name;
    if (e.isDirectory()) { if (!SKIP.test(`${p}/`)) walk(p); } else files.push(p);
  } };
  walk('');
}
const stray = [];
for (const f of files) {
  if (!CODE.test(f) || SKIP.test(f) || allow.some((a) => f.startsWith(a))) continue;
  let text;
  try { if (statSync(path.join(ROOT, f)).size > 2e6) continue; text = readFileSync(path.join(ROOT, f), 'utf8'); } catch { continue; }
  text.split('\n').forEach((line, i) => {
    for (const [re, what] of RULES) { const m = line.match(re); if (m) { stray.push(`${f}:${i + 1} ${what(m)}`); break; } }
  });
}

// ── Today's spend, from the run log ──────────────────────────────────────────
const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : path.resolve(ROOT, ops.log || 'logs/ops.jsonl');
const day = new Date().toISOString().slice(0, 10);
const today = existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }).filter((e) => String(e.time).startsWith(day)) : [];
const spent = today.filter((e) => e.type === 'cost').reduce((a, e) => a + (Number(e.costUsd) || 0), 0);
const refused = today.filter((e) => e.type === 'gateway' && e.event === 'refused').length;
if (g.dailyCapUsd != null) say(`today: $${spent.toFixed(2)} of the $${Number(g.dailyCapUsd).toFixed(2)} daily cap${refused ? `, ${refused} call${refused === 1 ? '' : 's'} refused` : ''}`);
const unpriced = [...new Set(today.filter((e) => e.type === 'cost' && e.costUsd == null).map((e) => e.model || '?'))];
if (unpriced.length) say(`no price for ${unpriced.join(', ')}: those calls' cost is unknown and the cap can't count them; add them to gateway.prices`);

for (const p of problems) say(`RED: ${p}`);
for (const s of stray) say(`RED: ${s}: a model call around the gateway; send it through ${dir}gateway.mjs, or allow the path in gateway.allow`);
say(`one-model-path: ${stray.length ? `no (${stray.length} call${stray.length === 1 ? '' : 's'} around the gateway)` : 'yes'}`);
if (problems.length || stray.length) process.exit(1);
say(`all well: every model call goes through ${dir} to ${g.baseUrl}`);
