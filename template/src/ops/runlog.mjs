// The run log, for product code (Watch and Build cards: traces, audit, gateway; INSTALL.md G10).
// Plain JavaScript (ES module, no dependencies), so a Node or TypeScript product imports it as it is.
// It resolves the run log as log.ts does, writes one JSON line per event, and hides personal data
// before anything is written. trace.mjs, audit.mjs and src/model/gateway.mjs use it; log.ts may too.
//   logPath(root)          OPS_LOG, else harness/ops.json → log, else logs/ops.jsonl (path.resolve,
//                          so an absolute OPS_LOG stays absolute)
//   append(entry, opts)    writes { time, ...entry } as one line
//   lines(opts)            every line of the run log, parsed
//   redact(value, opts)    a copy with personal data hidden: a field whose name contains a personal
//                          word becomes "[redacted]"; emails and phone numbers inside any text
//                          become "[email]" and "[phone]"
//   scrub(text)            only the value patterns, for free text such as an error message
//   priceOf(model, inputTokens, outputTokens, prices)   USD, or null when the model has no price
// Settings, from harness/ops.json (read from the working folder, or opts.root):
//   personal: ["email", "phone", "name", ...]   the personal-data words (G10's PERSONAL list);
//             substring and case-insensitive, so clientEmail matches. Over-redacting is the safe side.
//   gateway.prices: { "<model id>": { "input": 3, "output": 15 } }   USD per million tokens
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const DEFAULT_PERSONAL = ['email', 'phone', 'name', 'card', 'address'];
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
// A phone number: an optional +, then 7 or more digits with spaces, dots, dashes or brackets between.
const PHONE = /(?<![\w.])\+?\d[\d ().-]{5,}\d(?![\w])/g;

export function readOps(opts = {}) {
  if (opts.ops) return opts.ops;
  try { return JSON.parse(readFileSync(path.join(opts.root || process.cwd(), 'harness/ops.json'), 'utf8')); } catch { return {}; }
}
export function logPath(opts = {}) {
  const root = opts.root || process.cwd();
  if (opts.log) return path.resolve(root, opts.log);
  if (process.env.OPS_LOG) return path.resolve(root, process.env.OPS_LOG);
  return path.resolve(root, readOps(opts).log || 'logs/ops.jsonl');
}
export function append(entry, opts = {}) {
  const f = logPath(opts);
  mkdirSync(path.dirname(f), { recursive: true });
  appendFileSync(f, `${JSON.stringify({ time: new Date().toISOString(), ...entry })}\n`);
}
export function lines(opts = {}) {
  const f = logPath(opts);
  if (!existsSync(f)) return [];
  return readFileSync(f, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}

export const scrub = (text) => String(text).replace(EMAIL, '[email]').replace(PHONE, (m) => ((m.match(/\d/g) || []).length >= 7 ? '[phone]' : m));
export function redact(value, opts = {}) {
  const words = (opts.personal || readOps(opts).personal || DEFAULT_PERSONAL).map((w) => String(w).toLowerCase());
  const walk = (v) => {
    if (typeof v === 'string') return scrub(v);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') {
      const out = {};
      for (const [k, x] of Object.entries(v)) out[k] = words.some((w) => k.toLowerCase().includes(w)) ? '[redacted]' : walk(x);
      return out;
    }
    return v;
  };
  return walk(value);
}

export function priceOf(model, inputTokens, outputTokens, prices = {}) {
  const p = prices[model];
  if (!p || !Number.isFinite(Number(p.input)) || !Number.isFinite(Number(p.output))) return null;
  if (!Number.isFinite(Number(inputTokens)) || !Number.isFinite(Number(outputTokens))) return null;
  return Math.round(((Number(inputTokens) * Number(p.input) + Number(outputTokens) * Number(p.output)) / 1e6) * 1e6) / 1e6;
}
