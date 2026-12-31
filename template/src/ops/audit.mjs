// Audit trail (Core module, card `audit`; INSTALL.md G14, row K). One line per access to personal
// data: who, did what, to which record, and why. Append-only and hash-chained: each line carries the
// hash of the line before it and its own, so a line edited or removed later is found by
// `node harness/bin/audit.mjs --verify`, by line number. Plain JavaScript (ES module, no
// dependencies): import it from Node or TypeScript.
//   import { audit } from './ops/audit.mjs';
//   audit({ who: 'user:118', what: 'export', record: 'customer:5521', why: 'support ticket 1932' });
// Write ids, not names or emails: who and record must say which person and which record without
// being personal data themselves. Emails and phone numbers inside `why` are hidden anyway.
// The trail: AUDIT_LOG, else harness/audit.json → log, else logs/audit.jsonl. Next to it,
// <trail>.head holds the line count and the last hash, so removing the newest lines is found too.
// Line: { time, who, what, record, why, detail?, prev, hash }; hash = sha256 of the line's JSON
// without "hash". The first line's prev is "0". One process writes at a time: two writers at the
// same moment can fork the chain, and --verify then says so; route writes through one service.
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { scrub } from './runlog.mjs';

export function trailPath(opts = {}) {
  const root = opts.root || process.cwd();
  if (opts.log) return path.resolve(root, opts.log);
  if (process.env.AUDIT_LOG) return path.resolve(root, process.env.AUDIT_LOG);
  let cfg = {};
  try { cfg = JSON.parse(readFileSync(path.join(root, 'harness/audit.json'), 'utf8')); } catch { /* no settings: the default */ }
  return path.resolve(root, cfg.log || 'logs/audit.jsonl');
}

export const hashOf = (line) => { const { hash, ...rest } = line; return createHash('sha256').update(JSON.stringify(rest)).digest('hex'); };

// The head (count and last hash) saves reading the whole trail on every write; without one, the trail is read once.
function head(file) {
  try { const h = JSON.parse(readFileSync(`${file}.head`, 'utf8')); if (Number.isInteger(h.count) && h.hash) return h; } catch { /* none yet */ }
  if (!existsSync(file)) return { count: 0, hash: '0' };
  return { count: readFileSync(file, 'utf8').split('\n').filter(Boolean).length, hash: lastHash(file) };
}
function lastHash(file) {
  const t = readFileSync(file, 'utf8').trimEnd();
  if (!t) return '0';
  try { return JSON.parse(t.slice(t.lastIndexOf('\n') + 1)).hash || '0'; } catch { return 'broken'; }
}

export function audit({ who, what, record, why, detail } = {}, opts = {}) {
  for (const [k, v] of Object.entries({ who, what, record })) if (!v) throw new Error(`audit: "${k}" is required (who did what to which record)`);
  const file = trailPath(opts);
  mkdirSync(path.dirname(file), { recursive: true });
  const line = { time: new Date().toISOString(), who: String(who), what: String(what), record: String(record), why: why ? scrub(why) : '' };
  if (detail !== undefined) line.detail = typeof detail === 'string' ? scrub(detail) : detail;
  const h = head(file);
  line.prev = h.hash;
  line.hash = hashOf(line);
  appendFileSync(file, `${JSON.stringify(line)}\n`);
  writeFileSync(`${file}.head`, `${JSON.stringify({ count: h.count + 1, hash: line.hash })}\n`);
  return line.hash;
}
