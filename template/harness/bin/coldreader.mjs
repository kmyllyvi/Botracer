#!/usr/bin/env node
// Cold reader (QA module, a hand-over step, not a card; docs/QA-MODULE.md, INSTALL.md Step 6).
// Before hand-over, a fresh session with only RUNBOOK.md must be able to run the gates and switch
// the layer off. What it can't do is a runbook gap, and each gap becomes a runbook fix.
// Shipped to installs as it is (INSTALL.md G13).
//   node harness/bin/coldreader.mjs                       read RUNBOOK.md for what a cold reader needs; red on a gap
//   node harness/bin/coldreader.mjs --prompt              the fresh session's brief: the runbook and nothing else
//   node harness/bin/coldreader.mjs --report <file> [--file]   its answer; --file files each gap under # Harden as R-<key>
//   node harness/bin/coldreader.mjs --removed             on the copy it worked in: the layer is really gone
// The answer: { "gates": [ { "command", "exit" } ], "off": "done|couldnt", "removed": "done|couldnt", "gaps": [ "…" ] }
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { where as backlogWhere } from './backlog.mjs';   // the backlog's one door (H13)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const say = (s) => console.log(`coldreader: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const RB = ['harness/RUNBOOK.md', 'RUNBOOK.md'].find((f) => existsSync(path.join(ROOT, f)));

// The layer is gone from the copy the cold reader worked in.
if (args.includes('--removed')) {
  const left = ['harness'].filter((f) => existsSync(path.join(ROOT, f)));
  const hook = spawnSync('git', ['config', '--get', 'core.hooksPath'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
  if (hook.startsWith('harness')) left.push(`git core.hooksPath (${hook})`);
  if (left.length) die(`the layer is still here: ${left.join(', ')}`);
  say('the layer is gone: no harness/, no harness hook');
  process.exit(0);
}

const runbook = () => { if (!RB) die('no RUNBOOK.md: a cold reader has nothing to start from'); return readFileSync(path.join(ROOT, RB), 'utf8'); };

if (args.includes('--prompt')) {
  const text = runbook();
  console.log([
    'You are a cold reader. You know nothing about this project except the runbook below. Do not read any other file first; open one only when the runbook tells you to.',
    'In the repository you are working in (a throw-away copy):',
    '1. Run the gates exactly as the runbook says. Note each command and its exit code.',
    '2. Switch the layer off, as the runbook says.',
    '3. Remove the layer entirely, as the runbook says.',
    'Every time the runbook left you guessing (a command that failed, a step it skipped, a word it never explained, a file it named that is not there), write it down as a gap, in one sentence.',
    'Answer with JSON only: { "gates": [ { "command": "…", "exit": 0 } ], "off": "done|couldnt", "removed": "done|couldnt", "gaps": [ "…" ] }',
    `--- ${RB} ---\n${text}`,
  ].join('\n\n'));
  process.exit(0);
}

const rf = opt('--report');
if (rf) {
  let r; try { r = JSON.parse(readFileSync(path.resolve(ROOT, rf), 'utf8')); } catch { die(`${rf} isn't the cold reader's JSON answer`); }
  const gaps = (Array.isArray(r.gaps) ? r.gaps : []).map(String).filter((g) => g.trim());
  const gates = Array.isArray(r.gates) ? r.gates : [];
  const failed = [];
  if (!gates.length) failed.push('ran no gates');
  if (r.off !== 'done') failed.push('could not switch it off');
  if (r.removed !== 'done') failed.push('could not remove it');
  say(`${gates.length} gate${gates.length === 1 ? '' : 's'} run (${gates.filter((g) => g.exit === 0).length} green), off: ${r.off || '?'}, removed: ${r.removed || '?'}, ${gaps.length} gap${gaps.length === 1 ? '' : 's'}`);
  for (const g of gaps) console.log(`  gap: ${g}`);
  if (args.includes('--file') && gaps.length) {
    const files = (() => { try { return JSON.parse(readFileSync(path.join(ROOT, 'harness/choices.json'), 'utf8'))?.modules?.intake?.backlog?.files || {}; } catch { return {}; } })();
    const backlog = backlogWhere(ROOT, files.backlog);
    if (!backlog) die('no backlog file to file the gaps in; fix the runbook by hand from the list above');
    const have = readFileSync(path.join(ROOT, backlog), 'utf8');
    const key = (g) => `R-${createHash('sha1').update(g.toLowerCase().replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 8)}`;
    const fresh = gaps.filter((g) => !have.includes(key(g)));
    if (fresh.length) {
      const items = fresh.map((g) => [`## [ ] ${key(g)}. Runbook gap: ${g.replace(/\.$/, '')}`,
        `- **why**: a cold reader with only ${RB || 'the runbook'} got stuck here (${new Date().toISOString().slice(0, 10)})`,
        `- **done when**: ${RB || 'the runbook'} says it, and a fresh cold reader no longer reports it`,
        '- **who**: a session', `- **source**: coldreader, **ref**: ${key(g)}`].join('\n')).join('\n\n');
      let t = have.replace(/\s*$/, '\n');
      t = /^# Harden\s*$/m.test(t) ? t.replace(/^# Harden\s*$/m, (h) => `${h}\n\n${items}\n`) : `${t}\n# Harden\n\n${items}\n`;
      writeFileSync(path.join(ROOT, backlog), t);
    }
    say(`filed ${fresh.length} runbook fix${fresh.length === 1 ? '' : 'es'} in ${backlog}${gaps.length > fresh.length ? `; ${gaps.length - fresh.length} already filed` : ''}`);
  }
  if (failed.length) die(`the cold reader ${failed.join(', ')}: the runbook isn't enough yet`);
  process.exit(0);
}

// Default: what a cold reader needs is in the runbook, and the commands it names exist.
const text = runbook();
const gaps = [];
const need = [
  [/named owner|owner:/i, 'no named owner'],
  [/\bgates?\b/i, 'no section on the gates'],
  [/\bpause|kill switch/i, 'nothing on how to pause'],
  [/switch(?:ing)? (?:it |the layer |everything )?off|turn(?:s)? (?:it |the hook )?off/i, 'nothing on how to switch it off'],
  [/remov(?:e|al|ing) the layer|uninstall/i, 'nothing on how to remove the layer'],
];
for (const [re, gap] of need) if (!re.test(text)) gaps.push(gap);
const cmds = [...new Set([...text.matchAll(/node\s+((?:harness|scripts?)\/[\w./-]+\.m?js)/g)].map((m) => m[1]).concat([...text.matchAll(/`(harness\/hooks\/[\w.-]+)`/g)].map((m) => m[1])))];
for (const c of cmds) if (!existsSync(path.join(ROOT, c))) gaps.push(`it says to run ${c}, which isn't there`);
if (!cmds.length) gaps.push('it names no command to run the gates');
if (gaps.length) { for (const g of gaps) say(`gap: ${g}`); die(`${gaps.length} gap${gaps.length === 1 ? '' : 's'} in ${RB}; a cold reader would get stuck. Fix the runbook, then a fresh session tries it (--prompt)`); }
say(`${RB} has the owner, the gates (${cmds.length} commands, all there), pause, off and removal; next: a fresh session tries it (--prompt)`);
