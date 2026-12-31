#!/usr/bin/env node
// Test-failure triage (QA module, card `testtriage`; docs/QA-MODULE.md). Every red or timed-out
// test becomes one backlog item, so a red never sits there unexplained. The agent playbook
// (playbooks/test-triage.md) then decides: a product bug, or a test fix merged only on a green
// re-run. Shipped to installs as it is (INSTALL.md G13).
//   node harness/bin/testtriage.mjs [results]          print the failures; changes nothing
//   node harness/bin/testtriage.mjs [results] --write  file each new one under "# Harden"
// Results: JUnit XML (*.xml) or TAP (*.tap, node --test), a file or a folder of them; default
// harness/qa.json → "testtriage".results. Each failure gets a stable key (T- + sha1 of where and
// name); a key already in the backlog is skipped (dedup). At most maxPerRun (default 5) are filed
// per run; the rest wait for the next run and are counted.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { where as backlogWhere } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const write = args.includes('--write');
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const cfg = readJson('harness/qa.json')?.testtriage || {};
const max = Number(cfg.maxPerRun) > 0 ? Number(cfg.maxPerRun) : 5;
const src = args.find((a) => !a.startsWith('--')) || cfg.results;
const die = (s) => { console.log(`testtriage: ${s}`); process.exit(1); };
if (!src) die('no results given. To fix: pass a file or folder, or set "testtriage".results in harness/qa.json');
const abs = path.resolve(ROOT, src);
if (!existsSync(abs)) die(`no results at ${src}: nothing ran, or the runner doesn't write results there. To fix: point the test runner's JUnit or TAP output at it`);

const files = statSync(abs).isDirectory()
  ? readdirSync(abs).filter((f) => /\.(xml|tap)$/i.test(f)).sort().map((f) => path.join(abs, f)) : [abs];

const unxml = (s) => String(s || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const attr = (tag, k) => unxml((new RegExp(`\\s${k}="([^"]*)"`).exec(tag) || [])[1]);
const TIMEOUT = /time(d)?[ -]?out|exceeded timeout|ETIMEDOUT/i;
const failures = [];
for (const f of files) {
  const text = readFileSync(f, 'utf8');
  const from = path.relative(ROOT, f);
  if (/\.xml$/i.test(f)) {
    for (const m of text.matchAll(/<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g)) {
      const body = m[3] || '';
      const fm = /<(failure|error)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/.exec(body);
      if (!fm) continue;
      const msg = unxml(attr(fm[2], 'message') || (fm[4] || '').trim().split('\n')[0]);
      failures.push({ where: attr(m[1], 'classname') || attr(m[1], 'file') || from, name: attr(m[1], 'name'), msg, timeout: TIMEOUT.test(`${msg} ${fm[4] || ''}`), from });
    }
  } else {
    const lines = text.split('\n');
    lines.forEach((l, i) => {
      const m = /^\s*not ok \d+ - (.+?)(\s+#\s*(TODO|SKIP).*)?$/i.exec(l);
      if (!m || m[2]) return;
      const block = []; for (let j = i + 1; j < lines.length && !/^\s*(not )?ok \d+/.test(lines[j]); j++) block.push(lines[j]);
      const b = block.join('\n');
      const msg = ((/^\s*error:\s*['|>-]?\s*(.+)$/m.exec(b) || [])[1] || '').replace(/^'|'$/g, '');
      const loc = (/^\s*location:\s*'?([^'\n:]+)/m.exec(b) || [])[1];
      failures.push({ where: loc ? path.relative(ROOT, loc) : from, name: m[1].trim(), msg, timeout: TIMEOUT.test(b), from });
    });
  }
}

const key = (x) => `T-${createHash('sha1').update(`${x.where}\n${x.name}`).digest('hex').slice(0, 8)}`;
for (const x of failures) x.key = key(x);
const seen = new Set();
const unique = failures.filter((x) => !seen.has(x.key) && seen.add(x.key));

// The backlog, where the install keeps it (G8; choices.json names it on existing code).
const files_ = readJson('harness/choices.json')?.modules?.intake?.backlog?.files || {};
const backlog = backlogWhere(ROOT, files_.backlog);
const have = backlog ? readFileSync(path.join(ROOT, backlog), 'utf8') : '';
const fresh = unique.filter((x) => !have.includes(x.key));

console.log(`testtriage: ${failures.length} failing in ${files.length} result file${files.length === 1 ? '' : 's'}; ${unique.length - fresh.length} already filed; ${fresh.length} new`);
for (const x of fresh) console.log(`  ${x.key}  ${x.timeout ? 'TIMEOUT ' : ''}${x.where} › ${x.name}${x.msg ? `: ${x.msg}` : ''}`);
if (!write || !fresh.length) process.exit(0);
if (!backlog) die('no backlog file to write to (backlog.md, or the path in harness/choices.json). To fix: tick Backlog, or run without --write');

const now = new Date().toISOString().slice(0, 10);
const take = fresh.slice(0, max);
const items = take.map((x) => [
  `## [ ] ${x.key}. Test ${x.timeout ? 'times out' : 'fails'}: ${x.name}`,
  `- **why**: ${x.timeout ? 'timed out' : 'failed'} in ${x.where}${x.msg ? `: ${x.msg}` : ''} (seen ${now}, from ${x.from})`,
  '- **done when**: decided as a product bug (a test reproduces it, the fix makes it pass, gates green) or a broken test (the test is fixed and the same run is green again); never merged on a red re-run',
  '- **who**: a session (playbooks/test-triage.md)',
  `- **source**: test, **ref**: ${x.key}`,
].join('\n')).join('\n\n');
let text = have.replace(/\s*$/, '\n');
text = /^# Harden\s*$/m.test(text)
  ? text.replace(/^# Harden\s*$/m, (h) => `${h}\n\n${items}\n`)
  : `${text}\n# Harden\n\n${items}\n`;
writeFileSync(path.join(ROOT, backlog), text);
console.log(`testtriage: filed ${take.length} under # Harden in ${backlog}${fresh.length > take.length ? `; ${fresh.length - take.length} over the cap of ${max}, next run` : ''}`);
