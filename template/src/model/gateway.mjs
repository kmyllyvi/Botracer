// Model gateway (Build module, card `gateway`; INSTALL.md G14, row H). Every model call in the
// product goes through call(): one place that logs it, caps the day's spend, and names the
// provider by a base URL, so swapping provider is a settings change, not a refactor. Plain
// JavaScript (ES module, no dependencies, Node 18+ fetch): import it from Node or TypeScript.
//   import { call } from './model/gateway.mjs';
//   const r = await call({ task: 'triage', messages: [{ role: 'user', content: 'Sort this ticket: …' }] });
//   r.text, r.model, r.inputTokens, r.outputTokens, r.costUsd, r.ms
// Options: task (the task kind, for the tier table and the log), model (overrides the tier),
// messages, system, maxTokens (default 1024), run (a trace.mjs run: the call is tied to it), step.
// Settings: harness/ops.json → gateway (or opts.config, e.g. from the product's own config):
//   shape:   "openai" | "anthropic"   the wire format: OpenAI-compatible /chat/completions, or
//            Anthropic Messages /messages (default "openai")
//   baseUrl: "https://api.openai.com/v1"   MODEL_BASE_URL overrides it
//   keyEnv:  "OPENAI_API_KEY"         the environment variable holding the key; never the key itself
//   model:   the default model, when the task kind has no tier
//   dailyCapUsd: 5                    refuse once today's model spend (UTC day, every cost line in
//            the run log) has reached it; the first refusal of the day alerts through ALERT_WEBHOOK
//   prices:  { "<model id>": { "input": 3, "output": 15 } }   USD per million tokens; a model with
//            no price is logged with costUsd null, which lowers cost-known and the cap can't see
// The model for a call: opts.model, else the tier of opts.task in harness/tiers.json (card `tiers`),
// else gateway.model. Each call writes one cost line to the run log (runlog.mjs):
//   { type: "cost", via: "gateway", provider, task, tier, step, run, model, inputTokens, outputTokens, costUsd, ms }
// Prompts and answers are never logged. A refusal or a failed call writes { type: "gateway", event }.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { append, lines, priceOf, readOps, scrub } from '../ops/runlog.mjs';

export class GatewayError extends Error {
  constructor(message, code) { super(message); this.name = 'GatewayError'; this.code = code; }
}

function tierFor(task, root) {
  if (!task) return {};
  let t;
  try { t = JSON.parse(readFileSync(path.join(root, 'harness/tiers.json'), 'utf8')); } catch { return {}; }
  const tier = t.tasks?.[task];
  const model = tier && t.tiers?.[tier]?.model;
  return model ? { tier, model } : {};
}

export function spentToday(opts = {}) {
  const day = new Date().toISOString().slice(0, 10);
  return lines(opts).filter((e) => e.type === 'cost' && String(e.time).startsWith(day)).reduce((a, e) => a + (Number(e.costUsd) || 0), 0);
}

async function alertOnce(text, key, opts) {
  const day = new Date().toISOString().slice(0, 10);
  if (lines(opts).some((e) => e.type === 'alert' && e.key === key && String(e.time).startsWith(day))) return;
  let delivered = false;
  if (process.env.ALERT_WEBHOOK) {
    try { delivered = (await fetch(process.env.ALERT_WEBHOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) })).ok; } catch { delivered = false; }
  } else console.error(`gateway: not delivered to a person (no ALERT_WEBHOOK): ${text}`);
  append({ type: 'alert', level: 'error', step: 'gateway', message: text, key, delivered }, opts);
}

export async function call({ task, model, messages = [], system, maxTokens = 1024, run, step } = {}, opts = {}) {
  const root = opts.root || process.cwd();
  const ops = readOps(opts);
  const g = opts.config || ops.gateway || {};
  const o = { ...opts, root, ops };
  const shape = g.shape || 'openai';
  const baseUrl = String(process.env.MODEL_BASE_URL || g.baseUrl || '').replace(/\/+$/, '');
  if (!baseUrl) throw new GatewayError('gateway: no baseUrl: set gateway.baseUrl in harness/ops.json', 'GATEWAY_SETTINGS');
  const tiered = model ? {} : tierFor(task, root);
  const use = model || tiered.model || g.model;
  if (!use) throw new GatewayError(`gateway: no model for task "${task || ''}": give it a tier in harness/tiers.json or set gateway.model`, 'GATEWAY_SETTINGS');
  const keyEnv = g.keyEnv || (shape === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'OPENAI_API_KEY');
  const key = process.env[keyEnv];
  if (!key) throw new GatewayError(`gateway: no key: set the environment variable ${keyEnv}`, 'GATEWAY_KEY');
  const provider = new URL(baseUrl).host;

  const cap = Number(g.dailyCapUsd);
  if (Number.isFinite(cap) && cap >= 0) {
    const spent = spentToday(o);
    if (spent >= cap) {
      append({ type: 'gateway', event: 'refused', task, model: use, spentUsd: Math.round(spent * 1e6) / 1e6, capUsd: cap }, o);
      await alertOnce(`Model gateway: today's model spend $${spent.toFixed(2)} reached the daily cap of $${cap.toFixed(2)}; model calls are refused until tomorrow (UTC) or until the cap is raised.`, `gateway:cap:${new Date().toISOString().slice(0, 10)}`, o);
      throw new GatewayError(`gateway: refused: today's spend $${spent.toFixed(2)} has reached the daily cap of $${cap.toFixed(2)}`, 'GATEWAY_CAP');
    }
  }

  const t0 = Date.now();
  const req = shape === 'anthropic'
    ? { url: `${baseUrl}/messages`, headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, body: { model: use, max_tokens: maxTokens, ...(system ? { system } : {}), messages } }
    : { url: `${baseUrl}/chat/completions`, headers: { authorization: `Bearer ${key}` }, body: { model: use, max_tokens: maxTokens, messages: system ? [{ role: 'system', content: system }, ...messages] : messages } };
  let res, data;
  try {
    res = await fetch(req.url, { method: 'POST', headers: { 'content-type': 'application/json', ...req.headers }, body: JSON.stringify(req.body), signal: AbortSignal.timeout(Number(g.timeoutMs) || 120000) });
    data = await res.json().catch(() => ({}));
  } catch (e) {
    append({ type: 'gateway', event: 'error', provider, task, model: use, ms: Date.now() - t0, error: scrub(e.cause?.code || e.message) }, o);
    throw new GatewayError(`gateway: ${provider} did not answer (${e.cause?.code || e.name})`, 'GATEWAY_NETWORK');
  }
  const ms = Date.now() - t0;
  if (!res.ok) {
    const msg = scrub(data?.error?.message || data?.error || res.statusText || '').slice(0, 300);
    append({ type: 'gateway', event: 'error', provider, task, model: use, status: res.status, ms, error: msg }, o);
    throw new GatewayError(`gateway: ${provider} answered ${res.status}: ${msg}`, 'GATEWAY_HTTP');
  }
  const u = data.usage || {};
  const inputTokens = shape === 'anthropic' ? u.input_tokens : u.prompt_tokens;
  const outputTokens = shape === 'anthropic' ? u.output_tokens : u.completion_tokens;
  const text = shape === 'anthropic'
    ? (data.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('')
    : data.choices?.[0]?.message?.content ?? '';
  const answered = data.model || use;
  const costUsd = priceOf(use, inputTokens, outputTokens, g.prices) ?? priceOf(answered, inputTokens, outputTokens, g.prices);
  append({ type: 'cost', via: 'gateway', provider, task, tier: tiered.tier, step: step || run?.name || task, run: run?.id, model: use, inputTokens, outputTokens, costUsd, ms }, o);
  return { text, model: answered, inputTokens, outputTokens, costUsd, ms, provider, raw: data };
}
