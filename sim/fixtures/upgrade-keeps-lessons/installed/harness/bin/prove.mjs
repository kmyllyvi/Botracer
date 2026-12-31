// Seeded regressions: breaks COPIES of the repo (in the OS temp dir, never the target), one plausible
// change per risky surface, runs the gates as commands in the copy, and checks each goes red with its
// message. Changes nothing catches are printed as blind spots. Exit 1 if any expectation fails.
//   node harness/bin/prove.mjs
import { cpSync, mkdtempSync, rmSync, readFileSync, writeFileSync, unlinkSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { ROOT } from './cases.mjs';

const results = [];
const blind = [];

function copy() {
  const dir = mkdtempSync(join(tmpdir(), 'qb-prove-'));
  cpSync(ROOT, dir, { recursive: true, filter: (src) => !/[\\/](\.git|node_modules|logs)$/.test(src) });
  return dir;
}
const node = (dir, ...a) => spawnSync(process.execPath, a, { cwd: dir, encoding: 'utf8' });
const sh = (dir, cmd, ...a) => spawnSync(cmd, a, { cwd: dir, encoding: 'utf8' });
const edit = (dir, f, fn) => writeFileSync(join(dir, f), fn(readFileSync(join(dir, f), 'utf8')));

// expect: { gate, exit, says } — gate is a harness/bin script (or a function returning {status, stdout})
function seed(name, mutate, expects, { blindIfGreen } = {}) {
  const dir = copy();
  try {
    mutate(dir);
    for (const e of expects) {
      const r = typeof e.gate === 'function' ? e.gate(dir) : node(dir, join('harness', 'bin', e.gate), ...(e.args || []));
      const out = `${r.stdout || ''}${r.stderr || ''}`;
      const ok = r.status === e.exit && (!e.says || out.includes(e.says));
      if (blindIfGreen && r.status === 0) { blind.push(`${name}: ${blindIfGreen}`); results.push({ name, gate: e.label || e.gate, ok: true, note: 'blind spot (expected)' }); continue; }
      results.push({ name, gate: e.label || e.gate, ok, note: ok ? '' : `exit ${r.status}, wanted ${e.exit}${e.says ? ` saying "${e.says}"` : ''}\n${out.trim().split('\n').slice(0, 6).join('\n')}` });
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const RED = 1; const GREEN = 0;

// Baseline: the untouched copy is green everywhere.
seed('clean copy', () => {}, [
  { gate: 'check.mjs', exit: GREEN }, { gate: 'replay.mjs', exit: GREEN }, { gate: 'tripwire.mjs', exit: GREEN },
]);

// check.mjs: syntax, rules, layer
seed('page script syntax error', (d) => edit(d, 'index.html', (t) => t.replace('function round2(n) {', 'function round2(n) {{')),
  [{ gate: 'check.mjs', exit: RED, says: 'does not parse' }]);
seed('logic split into a second script block', (d) => edit(d, 'index.html', (t) => t.replace('</body>', '<script>var x = 1;</script>\n</body>')),
  [{ gate: 'check.mjs', exit: RED, says: '2 script blocks' }]);
seed('package.json added', (d) => writeFileSync(join(d, 'package.json'), '{"name":"qb"}\n'),
  [{ gate: 'check.mjs', exit: RED, says: 'package.json exists' }]);
seed('a harness script broken', (d) => edit(d, 'harness/bin/alert-test.mjs', (t) => `${t}\n}}}\n`),
  [{ gate: 'check.mjs', exit: RED, says: 'alert-test.mjs does not parse' }]);

// replay.mjs: the worst silent break (a wrong total)
seed('VAT changed 24% → 25%', (d) => edit(d, 'index.html', (t) => t.replace('var VAT = 0.24;', 'var VAT = 0.25;')),
  [{ gate: 'replay.mjs', exit: RED, says: 'RED   S2-' }]);
seed('10% tier moved to €2,100', (d) => edit(d, 'index.html', (t) => t.replace('{ min: 2000, off: 0.1 }', '{ min: 2100, off: 0.1 }')),
  [{ gate: 'replay.mjs', exit: RED, says: 'S2-harbour-cafe' }]);
seed('discount taken off the total instead of the subtotal', (d) => edit(d, 'index.html', (t) => t.replace('var vat = round2(net * VAT);', 'var vat = round2(subtotal * VAT);')),
  [{ gate: 'replay.mjs', exit: RED, says: 'vat: expected' }]);
seed('tier boundary: ≥ becomes >', (d) => edit(d, 'index.html', (t) => t.replace('if (subtotal >= t.min)', 'if (subtotal > t.min)')),
  [{ gate: 'replay.mjs', exit: RED }], { blindIfGreen: 'no confirmed case sits exactly on €500 or €2,000; closes when draft S2-exactly-500 / S2-exactly-2000 is confirmed' });
seed('line rounding: halves round down → up', (d) => edit(d, 'index.html', (t) => t.replace('function round2(n) { return Math.round(n * 100) / 100; }', 'function round2(n) { return Math.round((n + 1e-9) * 100) / 100; }')),
  [{ gate: 'replay.mjs', exit: RED }], { blindIfGreen: 'no confirmed case has a half-cent line; closes when draft S2-half-cent-line is judged' });
seed('wrong customer name on the total line', (d) => edit(d, 'index.html', (t) => t.replace('q.customer + " — TOTAL "', '"Customer — TOTAL "')),
  [{ gate: 'replay.mjs', exit: RED }], { blindIfGreen: 'cases compare figures, not the customer name shown' });
seed('an unconfirmed case put beside the confirmed ones', (d) => writeFileSync(join(d, 'harness/cases/S2-new.json'),
  JSON.stringify({ id: 'S2-new', step: 'S2', input: {}, expected: {}, why: '', confirmedBy: 'an agent', confirmedOn: '2026-11-15' })),
  [{ gate: 'replay.mjs', exit: RED, says: 'not confirmed by a named confirmer' }]);
seed('a confirmed case edited to fit the code (with a base)', (d) => {
  sh(d, 'git', 'init', '-q'); sh(d, 'git', '-c', 'user.name=prove', '-c', 'user.email=prove@localhost', 'add', '-A');
  sh(d, 'git', '-c', 'user.name=prove', '-c', 'user.email=prove@localhost', 'commit', '-qm', 'base', '--no-verify');
  edit(d, 'harness/cases/S2-nordic-bikes.json', (t) => t.replace('€789.26', '€790.00'));
}, [{ gate: 'replay.mjs', args: ['--base', 'HEAD'], exit: RED, says: 'confirmed case changed: S2-nordic-bikes' }]);

// tripwire.mjs, each row on its own
seed('row C: a model call arrives', (d) => writeFileSync(join(d, 'draft.js'), 'fetch("https://api.anthropic.com/v1/messages");\n'),
  [{ gate: 'tripwire.mjs', exit: RED, says: 'row C: model call' }]);
seed('row D S2: risk accepted by Sam Rivera → warns', () => {},
  [{ gate: 'tripwire.mjs', exit: GREEN, says: 'WARN  row D: S2 price' }]);
seed('row D S2: decision flipped to add the control → blocks', (d) => edit(d, 'harness/bin/signs.mjs', (t) => t.replace(/check: 'approval-check-S2\.mjs', decision: \{[^}]*\}/, "check: 'approval-check-S2.mjs', decision: 'add the control'")),
  [{ gate: 'tripwire.mjs', exit: RED, says: "row D: S2 price (quotes under €500 go out without review): \\bpriceQuote\\b in index.html, but its approval check" }]);
seed('row D: a global approval-check.mjs satisfies no step', (d) => writeFileSync(join(d, 'harness/bin/approval-check.mjs'), 'process.exit(0);\n'),
  [{ gate: 'tripwire.mjs', exit: GREEN, says: 'WARN  row D: S2 price' }]);
seed('row D S3: email-sending code arrives → warns', (d) => writeFileSync(join(d, 'send.js'), 'location.href = "mailto:" + to;\n'),
  [{ gate: 'tripwire.mjs', exit: GREEN, says: 'WARN  row D: S3 send' }, { gate: 'tripwire.mjs', exit: GREEN, says: 'WARN  worst S3' }]);
seed('worst S2: no confirmed case left', (d) => { unlinkSync(join(d, 'harness/cases/S2-nordic-bikes.json')); unlinkSync(join(d, 'harness/cases/S2-harbour-cafe.json')); },
  [{ gate: 'tripwire.mjs', exit: RED, says: 'worst S2' }]);
seed('row G: software starts running, alert route untested', (d) => writeFileSync(join(d, 'Dockerfile'), 'FROM node:22\n'),
  [{ gate: 'tripwire.mjs', exit: RED, says: 'row G: Dockerfile found, but a failure would reach nobody' }]);

// hook: the gates as one, and a real bad commit
seed('hook on a broken copy', (d) => edit(d, 'index.html', (t) => t.replace('var VAT = 0.24;', 'var VAT = 0.25;')),
  [{ label: 'harness/hooks/pre-commit', gate: (d) => sh(d, join(d, 'harness/hooks/pre-commit')), exit: RED, says: 'RED' }]);
seed('a real bad commit with the hook on', () => {}, [{
  label: 'git commit (hook on)', exit: RED, says: 'does not parse',
  gate: (d) => {
    const g = (...a) => sh(d, 'git', '-c', 'user.name=prove', '-c', 'user.email=prove@localhost', ...a);
    g('init', '-q'); g('add', '-A'); g('commit', '-qm', 'base', '--no-verify');
    g('config', 'core.hooksPath', 'harness/hooks');
    edit(d, 'index.html', (t) => t.replace('function round2(n) {', 'function round2(n) {{'));
    g('add', '-A');
    return g('commit', '-m', 'bad');
  },
}]);

// uninstall: delete the agent files the install made; the gates must still run and pass.
seed('uninstall: agent files removed', (d) => {
  for (const f of ['harness/agents-block.md', 'harness/playbooks']) rmSync(join(d, f), { recursive: true, force: true });
  if (!existsSync(join(d, 'AGENTS.md'))) throw new Error("AGENTS.md (the owner's) must stay");
}, [{ gate: 'check.mjs', exit: GREEN }, { gate: 'replay.mjs', exit: GREEN }, { gate: 'tripwire.mjs', exit: GREEN },
    { gate: 'status.mjs', exit: GREEN }, { gate: 'alert-test.mjs', exit: GREEN }]);

let failed = 0;
for (const r of results) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? 'ok  ' : 'FAIL'}  ${r.name} → ${r.gate}${r.note ? `: ${r.note}` : ''}`);
}
console.log('\nblind spots (seeded changes no gate catches):');
for (const b of blind) console.log(`  - ${b}`);
console.log(`\nprove: ${results.length - failed} of ${results.length} as expected${failed ? `, ${failed} FAILED` : ''}`);
process.exit(failed ? 1 : 0);
