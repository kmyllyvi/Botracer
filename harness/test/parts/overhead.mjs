#!/usr/bin/env node
// Proof for harness/bin/overhead.mjs: a throw-away git repo and a fake Claude Code log folder
// (EFFORT_LOGS) with known tool calls; the report must put each call in its kind and add the times.
//   node harness/test/parts/overhead.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
let bad = 0, ran = 0;
const made = [];
const ok = (name, cond, out) => { ran++; if (cond) console.log(`green ${name}`); else { bad++; console.log(`RED   ${name}\n      ${out.split('\n').join('\n      ')}`); } };

const d = realpathSync(mkdtempSync(path.join(tmpdir(), 'botracer-overhead-'))); made.push(d);
const logs = mkdtempSync(path.join(tmpdir(), 'botracer-overhead-logs-')); made.push(logs);
execFileSync('git', ['init', '-q'], { cwd: d, env: ENV });
writeFileSync(path.join(d, 'AGENTS.md'), 'x'.repeat(400));
const dir = path.join(logs, d.replace(/[^A-Za-z0-9]/g, '-'));
mkdirSync(path.join(dir, 'sess', 'subagents'), { recursive: true });
const at = (s) => new Date(Date.parse('2026-12-10T10:00:00Z') + s * 1000).toISOString();
let n = 0;
const call = (start, secs, name, command) => {
  const id = `t${n++}`;
  return [
    { timestamp: at(start), message: { content: [{ type: 'tool_use', id, name, input: { command } }] } },
    { timestamp: at(start + secs), message: { content: [{ type: 'tool_result', tool_use_id: id }] } },
  ];
};
const write = (f, rows) => writeFileSync(f, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
write(path.join(dir, 'sess.jsonl'), [
  ...call(0, 120, 'Bash', 'node harness/bin/check.mjs'),
  ...call(200, 60, 'Bash', 'git -C /x push origin work/a'),
  ...call(300, 30, 'Bash', 'git commit -F - <<EOF'),
  ...call(400, 90, 'Bash', 'npm test'),
  ...call(500, 30, 'Read', undefined),
  ...call(600, 300, 'Agent', undefined), // its subagent's calls are counted from subagents/, not this
  { timestamp: '2026-11-01T00:00:00Z', message: { content: [{ type: 'tool_use', id: 'old', name: 'Bash', input: { command: 'node harness/bin/check.mjs' } }] } },
  { timestamp: '2026-11-01T00:10:00Z', message: { content: [{ type: 'tool_result', tool_use_id: 'old' }] } },
]);
write(path.join(dir, 'sess', 'subagents', 'agent-1.jsonl'), call(0, 30, 'Bash', 'node harness/bin/tripwire.mjs'));

const run = (...a) => spawnSync(process.execPath, [path.join(ROOT, 'harness/bin/overhead.mjs'), ...a], { cwd: d, encoding: 'utf8', env: { ...ENV, EFFORT_LOGS: logs } });
const j = JSON.parse(run('--since', '2026-12-01', '--json').stdout);
const k = j.kinds;
// tool time 120+60+30+90+30+30 = 360 s; harness 120+60+30+30 = 240 s → 2/3.
ok('overhead: each call in its kind', k.check.ms === 120e3 && k.push.ms === 60e3 && k.commit.ms === 30e3 && k.tripwire.ms === 30e3 && k.other.calls === 0, JSON.stringify(k));
ok('overhead: share of tool time, subagents included, older calls left out', j.toolMs === 360e3 && j.harnessMs === 240e3 && Math.abs(j.share - 2 / 3) < 1e-9 && j.calls === 6, JSON.stringify(j));
// What counts is the command that runs, not a path or word it mentions.
{
  const { kindOf } = await import('../../bin/overhead.mjs');
  const cases = [
    ['node harness/bin/check.mjs', 'check'], ['cd "/a b/r" && CHECK_FRESH=1 node "/a b/r/harness/bin/check.mjs"', 'check'],
    ['git -C "/a b/r" push -q origin x', 'push'], ['git commit -q -m "then push it"', 'commit'],
    ['grep -n x harness/bin/check.mjs', null], ['git diff -- harness/bin/check.mjs', null],
    ['sed -n 1,9p harness/bin/loop.mjs', null], ['node harness/bin/loop.mjs --once', 'other'],
  ];
  const wrong = cases.filter(([c, k]) => kindOf(c) !== k).map(([c, k]) => `${c} → ${kindOf(c)}, wanted ${k}`);
  ok('overhead: a run counts, a mention does not', !wrong.length, wrong.join('\n'));
}
ok('overhead: instruction size', j.instructionTokens === 100, `${j.instructionTokens}`);
const t = run('--since', '2026-12-01').stdout;
ok('overhead: text report', /harness commands 4 of 6 tool minutes \(67%\)/.test(t) && /check\s+1 calls\s+2 min/.test(t), t);
ok('overhead: nothing logged reads "not measured yet"', /not measured yet/.test(run('--since', '2027-01-01').stdout), run('--since', '2027-01-01').stdout);

for (const m of made) rmSync(m, { recursive: true, force: true });
console.log(bad ? `overhead: ${bad} of ${ran} red` : `overhead: all ${ran} green`);
process.exit(bad ? 1 : 0);
