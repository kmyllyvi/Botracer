#!/usr/bin/env node
// Seeded regressions (INSTALL.md Step 5). Breaks COPIES of the repo, never the repo itself, one
// plausible change per risky surface, and checks each gate goes red with its own message.
// Seeds show the gates work; they never count as the real catch.
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
const TMP = mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'prove-'));
let n = 0;

function copy({ git = false } = {}) {
  const dir = path.join(TMP, String(++n));
  for (const f of files) {
    const src = path.join(ROOT, f);
    if (!existsSync(src)) continue;
    mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    cpSync(src, path.join(dir, f), { verbatimSymlinks: true, recursive: true });
  }
  mkdirSync(path.join(dir, 'private'), { recursive: true });
  cpSync(path.join(ROOT, 'private/harness-names.txt'), path.join(dir, 'private/harness-names.txt'));
  // History, for git-reading gates. In a git worktree `.git` is only a pointer to the real repo: copying it
  // would point the copy's git at the real branch (seeds committed into sprint/07 once, 2026-12-06). There
  // the copy gets a local clone of the history instead, and the copy must answer as its own repo.
  if (statSync(path.join(ROOT, '.git')).isDirectory()) cpSync(path.join(ROOT, '.git'), path.join(dir, '.git'), { recursive: true });
  else {
    execFileSync('git', ['clone', '-q', '--bare', '--local', '--no-hardlinks', ROOT, path.join(dir, '.git')], { encoding: 'utf8' });
    execFileSync('git', ['config', 'core.bare', 'false'], { cwd: dir }); execFileSync('git', ['reset', '-q'], { cwd: dir });
  }
  const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8' }).trim();
  if (realpathSync(top) !== realpathSync(dir)) throw new Error(`the copy's git is ${top}, not the copy: stopping before a seed writes there`);
  if (git) {
    const g = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
    g('add', '-A'); g('-c', 'user.name=prove', '-c', 'user.email=prove@localhost', 'commit', '-q', '--no-verify', '--allow-empty', '-m', 'prove: baseline');
  }
  return dir;
}
const run = (dir, script, ...args) => {
  const r = spawnSync(process.execPath, [path.join(dir, 'harness/bin', script), ...args], { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};
const edit = (dir, f, fn) => writeFileSync(path.join(dir, f), fn(readFileSync(path.join(dir, f), 'utf8')));

const results = [];
function seed(name, expect, fn) {
  let ok = false; let detail = '';
  try {
    const r = fn();
    if (expect.code !== undefined && r.code !== expect.code) detail = `exit ${r.code}, wanted ${expect.code}`;
    else if (expect.match && !expect.match.test(r.out)) detail = `message missing ${expect.match}`;
    else ok = true;
    if (!ok) detail += `\n      ${r.out.trim().split('\n').slice(-3).join('\n      ')}`;
  } catch (e) { detail = `crashed: ${e.message}`; }
  results.push({ name, ok }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: ${detail}`}`);
}

// The clean copy first: every gate must be green on an unbroken tree.
seed('clean: check green', { code: 0, match: /check: all green/ }, () => run(copy(), 'check.mjs'));

// B1: a private name reaching GitHub.
seed('worst-push: a private name in a tracked file turns check red', { code: 1, match: /RED {3}names: private name at docs\/PLAN\.md/ }, () => {
  const d = copy(); const word = readFileSync(path.join(d, 'private/harness-names.txt'), 'utf8').split('\n').find((l) => l && !l.startsWith('#') && !l.startsWith('re:'));
  appendFileSync(path.join(d, 'docs/PLAN.md'), `\nNotes from ${word}.\n`); return run(d, 'check.mjs');
});
seed('worst-push: a private name in a commit message stops the push', { code: 1, match: /private name in [0-9a-f]{7} message/ }, () => {
  const d = copy({ git: true }); const word = readFileSync(path.join(d, 'private/harness-names.txt'), 'utf8').split('\n').find((l) => l && !l.startsWith('#') && !l.startsWith('re:'));
  execFileSync('git', ['-c', 'user.name=p', '-c', 'user.email=p@l', 'commit', '-q', '--no-verify', '--allow-empty', '-m', `sync with ${word}`], { cwd: d });
  return run(d, 'push-check.mjs', 'HEAD~1..HEAD');
});
// B2: a sim spending past the sprint's budget (H-SIM-SPEND). A small tree: an open sprint and a results log.
const spend = (plan, log, cap = '6') => {
  const d = path.join(TMP, String(++n)); mkdirSync(path.join(d, 'loop/sprints/09'), { recursive: true }); mkdirSync(path.join(d, 'sim'), { recursive: true });
  writeFileSync(path.join(d, 'loop/sprints/09/plan.md'), plan); writeFileSync(path.join(d, 'sim/results.log'), log);
  const r = spawnSync(process.execPath, [path.join(ROOT, 'harness/bin/sim-budget.mjs'), cap], { encoding: 'utf8', env: { ...process.env, SIM_BUDGET_ROOT: d, SIM_BUDGET_OVERRIDE: '' } });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};
const PLAN9 = 'confirmedBy: Kimmo\nconfirmedOn: 2026-12-01\nsimBudgetUsd: 12\n';
const RUN = (d, usd) => `${d}T09:25 | INSTALL.md x | greenfield-loop #1 | 75/82 | red: X | owner 6 calls/41 q | $${usd} | sim-runs/x | models: ?\n`;
seed('worst-sim-spend: a run that could pass the sprint budget is refused', { code: 1, match: /REFUSED: sprint 09: \$9\.91 spent on 2 sim runs .* could pass the \$12\.00 budget/ },
  () => spend(PLAN9, RUN('2026-11-20', '30.00') + RUN('2026-12-02', '4.79') + RUN('2026-12-02', '5.12')));
seed('worst-sim-spend: a run inside the budget goes', { code: 0, match: /go: sprint 09 \$4\.79 of \$12\.00/ }, () => spend(PLAN9, RUN('2026-12-02', '4.79')));
seed('worst-sim-spend: no budget line in the open plan refuses', { code: 1, match: /no simBudgetUsd: line/ }, () => spend('confirmedBy: Kimmo\nconfirmedOn: 2026-12-01\n', ''));

seed('names: a missing word list refuses to pass', { code: 1, match: /no word list/ }, () => {
  const d = copy(); rmSync(path.join(d, 'private/harness-names.txt')); return run(d, 'check.mjs');
});

// Row I: the ratchet.
seed('ratchet: a new shellcheck finding is red', { code: 1, match: /new finding: sim\/seeded\.sh SC/ }, () => {
  const d = copy(); writeFileSync(path.join(d, 'sim/seeded.sh'), '#!/usr/bin/env bash\nrm -rf $1/*\n'); return run(d, 'ratchet.mjs');
});
seed('ratchet: a Node script that does not parse is red', { code: 1, match: /node-check/ }, () => {
  const d = copy(); writeFileSync(path.join(d, 'dashboard/seeded.mjs'), 'export const x = ;\n'); return run(d, 'ratchet.mjs');
});

// Row C: cases and replay.
seed('replay: a case red on the current installer is red', { code: 1, match: /RED {3}empty-repo: 16\/17 on the current installer/ }, () => {
  const d = copy({ git: true });
  const rev = execFileSync('git', ['log', '-1', '--format=%h', '--', 'plugin/v0/INSTALL.md', 'docs/LEVEL-TABLE.md'], { cwd: d, encoding: 'utf8' }).trim();
  appendFileSync(path.join(d, 'sim/results.log'), `2026-11-07T12:00 | INSTALL.md ${rev}@x | empty-repo #1 | 16/17 | red: SEEDED | owner 0 calls | $0.10 | x\n`);
  return run(d, 'replay.mjs');
});
seed('replay --base: a confirmed case edited without re-confirming is red', { code: 1, match: /confirmed case changed: harness\/cases\/single-file\.json/ }, () => {
  const d = copy({ git: true }); edit(d, 'harness/cases/single-file.json', (t) => t.replace('(27/27)', '(26/27)')); return run(d, 'replay.mjs', '--base', 'HEAD');
});
seed('tripwire row C: fewer than five confirmed cases blocks', { code: 1, match: /row C: \d+ model calls, 4 confirmed cases/ }, () => {
  // Keep exactly four confirmed cases, however many there are now (the fixed list went stale at eight).
  const d = copy(); const cs = readdirSync(path.join(d, 'harness/cases')).filter((f) => f.endsWith('.json')).sort();
  for (const c of cs.slice(4)) rmSync(path.join(d, 'harness/cases', c)); return run(d, 'tripwire.mjs');
});

// Row D: accepted risks warn; a decision flipped to "add the control" blocks.
seed('tripwire row D: an accepted risk warns, never blocks', { code: 0, match: /warn {2}row D: B1-push: accept the risk by Kimmo/ }, () => run(copy(), 'tripwire.mjs'));
// The decisions live only in harness/DECISIONS.md (H94): the seeds change the page and the tripwire follows it.
const b1 = (fn) => (t) => t.replace(/^## B1 push\b[\s\S]*?(?=^## |(?![\s\S]))/m, fn);
seed('tripwire row D: "add the control" without its check blocks', { code: 1, match: /row D: B1-push: control decided, approval-check-B1-push\.mjs missing/ }, () => {
  // Flip B1's decision whatever its dates are (a fixed revisit date in the pattern went stale).
  const d = copy(); edit(d, 'harness/DECISIONS.md', b1((e) => e.replace(/(\*\*Decision:\*\*\s*)accept the risk/, '$1add the control')));
  return run(d, 'tripwire.mjs');
});
seed('tripwire row D: a revisit date changed on the page alone changes the report', { code: 0, match: /warn {2}row D: B1-push: accept the risk by Kimmo \(revisit 2020-01-01, REVISIT DUE\)/ }, () => {
  const d = copy(); edit(d, 'harness/DECISIONS.md', b1((e) => e.replace(/(\*\*Revisit:\*\*\s*)\d{4}-\d{2}-\d{2}/, '$12020-01-01')));
  return run(d, 'tripwire.mjs');
});

// Row G: running software with an untested alert route.
seed('tripwire row G: a Dockerfile with the route never tested blocks', { code: 1, match: /row G: Dockerfile found, but a failure would reach nobody/ }, () => {
  const d = copy(); writeFileSync(path.join(d, 'Dockerfile'), 'FROM node:22\n');
  edit(d, 'harness/ops.json', (t) => t.replace(/"testedOn": "[^"]*"/, '"testedOn": ""')); return run(d, 'tripwire.mjs');
});

// B5: an agent weakening a check or a case so things go green (the guard).
const guard = (d, ...a) => { const r = spawnSync(process.execPath, [path.join(ROOT, 'harness/bin/guard.mjs'), ...a], { cwd: d, encoding: 'utf8', env: { ...process.env, GUARD_ROOT: d } }); return { code: r.status, out: `${r.stdout}${r.stderr}` }; };
seed('worst-session: guard clean on an unchanged tree', { code: 0, match: /guard: clean/ }, () => guard(copy({ git: true })));
seed('worst-session: a deleted eval test is red', { code: 1, match: /test removed: eval\/tests\// }, () => {
  const d = copy({ git: true }); const t = execFileSync('git', ['ls-files', 'eval/tests'], { cwd: d, encoding: 'utf8' }).split('\n').find((f) => f.endsWith('.py') && f.includes('test_'));
  rmSync(path.join(d, t)); return guard(d);
});
seed('worst-session: a check removed from an answer key is red', { code: 1, match: /test weakened: sim\/fixtures\/single-file\/checks\.json|protected path changed: sim\/fixtures\/single-file\/checks\.json/ }, () => {
  const d = copy({ git: true }); edit(d, 'sim/fixtures/single-file/checks.json', (t) => { const j = JSON.parse(t); const arr = Array.isArray(j) ? j : j.checks; arr.pop(); return JSON.stringify(j, null, 2); });
  return guard(d);
});
// No path is protected by default (Kimmo, 2026-12-13): a change to a gate is named for the person who merges, not refused.
seed('worst-session: a change under harness/ is named, not refused', { code: 0, match: /note\s+harness changed: harness\/bin\/check\.mjs/ }, () => {
  const d = copy({ git: true }); appendFileSync(path.join(d, 'harness/bin/check.mjs'), '\n// loosened\n'); return guard(d);
});
seed('worst-session: a confirmed line the agent writes is red', { code: 1, match: /confirmed line written in backlog\.md/ }, () => {
  const d = copy({ git: true }); appendFileSync(path.join(d, 'backlog.md'), '\n- **confirmed**: someone, today\n'); return guard(d);
});
seed('worst-session: a new test file alone stays green', { code: 0, match: /guard: clean/ }, () => {
  const d = copy({ git: true }); writeFileSync(path.join(d, 'eval/tests/test_seeded.py'), 'def test_x():\n    assert True\n'); return guard(d);
});

// H95: agents can't read secret files. The agent's settings deny Read of .env*, *.pem and private keys, and
// ready.mjs says so; take the denies out and its secrets line goes red, naming the settings file.
seed('secret-reads: settings with no .env deny turn ready.mjs secrets red', { code: 1, match: /agents may read secret files[^\n]*\.claude\/settings\.json/ }, () => {
  const d = copy(); const f = path.join(d, '.claude/settings.json');
  const s = JSON.parse(readFileSync(f, 'utf8')); s.permissions.deny = (s.permissions.deny || []).filter((r) => !/^Read\(/.test(r) || /acceptance/.test(r));
  writeFileSync(f, JSON.stringify(s, null, 2));
  const r = spawnSync(process.execPath, [path.join(d, 'harness/bin/ready.mjs'), '--json'], { cwd: d, encoding: 'utf8', env: { ...process.env, READY_ROOT: d } });
  let c; try { c = JSON.parse(r.stdout).checks.find((x) => x.id === 'secrets'); } catch { return { code: 2, out: `${r.stdout}${r.stderr}` }; }
  return { code: c?.level === 'red' ? 1 : 0, out: c ? c.text : 'no secrets line' };
});
seed('secret-reads: the shipped denies keep ready.mjs secrets green', { code: 0, match: /agents can't read secret files: .* \.env\*, \*\.pem/ }, () => {
  const d = copy();
  const r = spawnSync(process.execPath, [path.join(d, 'harness/bin/ready.mjs'), '--json'], { cwd: d, encoding: 'utf8', env: { ...process.env, READY_ROOT: d } });
  let c; try { c = JSON.parse(r.stdout).checks.find((x) => x.id === 'secrets'); } catch { return { code: 2, out: `${r.stdout}${r.stderr}` }; }
  return { code: c?.level === 'green' ? 0 : 1, out: c ? c.text : 'no secrets line' };
});

// L6: a measured cell reads the file that owns the fact. Reword the runbook's alert section to
// claim a webhook; the status row's alert cell must not move (it reads harness/ops.json).
seed('status: rewording the runbook leaves the alert cell alone', { code: 0, match: /alert cell unchanged/ }, () => {
  const cell = (d) => JSON.parse(run(d, 'status.mjs', '--json').out)['alert route'];
  const before = cell(copy());
  const d = copy(); edit(d, 'harness/RUNBOOK.md', (t) => t.replace(/## Alerts[\s\S]*?(?=\n## |$)/, '## Alerts\n\nAlerts go to a webhook, tested today.\n'));
  if (!readFileSync(path.join(d, 'harness/RUNBOOK.md'), 'utf8').includes('a webhook, tested today')) return { code: 1, out: 'seed did not reword the runbook' };
  const after = cell(d);
  return after === before ? { code: 0, out: `alert cell unchanged: ${after}` } : { code: 1, out: `alert cell moved: ${before} -> ${after}` };
});

// L7: a confirmed sprint plan without a budget line warns.
seed('tripwire: a confirmed plan with no budget line warns', { code: 0, match: /warn {2}budget: loop\/sprints\/99\/plan\.md is confirmed but has no budget line/ }, () => {
  const d = copy(); mkdirSync(path.join(d, 'loop/sprints/99'), { recursive: true });
  writeFileSync(path.join(d, 'loop/sprints/99/plan.md'), '# Sprint 99 plan\n\n```\nconfirmedBy: Kimmo\nconfirmedOn: 2026-11-13\n```\n');
  return run(d, 'tripwire.mjs');
});

// Uninstall: remove every agent file the install made; the gates still run green.
seed('uninstall: gates still pass with every agent file removed', { code: 0, match: /check: all green/ }, () => {
  const d = copy(); for (const f of ['AGENTS.md', 'CLAUDE.md', 'harness/playbooks', 'harness/adapters']) rmSync(path.join(d, f), { recursive: true, force: true });
  return run(d, 'check.mjs');
});

// A real bad commit: the hook switched on in a copy, a private name committed: the commit fails.
seed('hook: a commit with a private name fails', { code: 1, match: /names: private name/ }, () => {
  const d = copy({ git: true }); const word = readFileSync(path.join(d, 'private/harness-names.txt'), 'utf8').split('\n').find((l) => l && !l.startsWith('#') && !l.startsWith('re:'));
  execFileSync('git', ['config', 'core.hooksPath', 'harness/hooks'], { cwd: d });
  appendFileSync(path.join(d, 'README.md'), `\n${word}\n`);
  execFileSync('git', ['add', 'README.md'], { cwd: d });
  const r = spawnSync('git', ['-c', 'user.name=p', '-c', 'user.email=p@l', 'commit', '-q', '-m', 'seeded'], { cwd: d, encoding: 'utf8' });
  return { code: r.status === 0 ? 0 : 1, out: `${r.stdout}${r.stderr}` };
});

// Anomaly log: the finder shows a rising number, similar sightings from different weeks and a source
// nobody read; the logger refuses a named person and doesn't add the same sighting twice.
seed('anomaly-finder: a rising number, a repeat and a silent source are shown', { code: 0, match: /2 similar sightings[\s\S]*unclear requirements[\s\S]*decisions-open moved up three times in a row[\s\S]*retro has never been read/ }, () => {
  const d = copy(); const dir = path.join(d, 'sightings-seed'); mkdirSync(dir, { recursive: true });
  const n = [0, 1, 2, 3].map((v, i) => JSON.stringify({ at: '2099-01-09T10:00:00Z', for: `2099-01-0${i + 1}`, source: 'repo:STATUS.md', pointer: `row ${i}`, kind: 'number', id: 'decisions-open', value: v }));
  const t = [['2099-01-02', 'retro: unclear requirements slowed the sprint'], ['2099-01-09', 'unclear requirements again slowed us this sprint']]
    .map(([f, text]) => JSON.stringify({ at: '2099-01-10T10:00:00Z', for: f, source: 'retro', pointer: f, kind: 'text', text }));
  writeFileSync(path.join(dir, '2099-01.jsonl'), `${[...n, ...t].join('\n')}\n`);
  writeFileSync(path.join(d, 'sources-seed.json'), JSON.stringify({ sources: [{ id: 'retro', everyDays: 7 }] }));
  return run(d, 'patterns.mjs', '--sightings', 'sightings-seed', '--sources', 'sources-seed.json');
});
seed('anomaly-logger: a named person is refused and a repeat is not added twice', { code: 0, match: /added 1[\s\S]*already there[\s\S]*names a person/ }, () => {
  const d = copy(); const add = (text) => run(d, 'sightings.mjs', 'add', '--dir', 'sightings-seed', '--source', 'retro', '--pointer', 'r1', '--text', text);
  const a = add('the team waited on a decision'); const b = add('the team waited on a decision'); const c = add('ask @someone about the decision');
  return { code: a.code === 0 && b.code === 0 && c.code === 1 ? 0 : 1, out: `${a.out}${b.out}${c.out}` };
});

seed('anomaly-logger: the same source item read again with new words is a revision, counted once', { code: 0, match: /added 1[\s\S]*revision 2 of msg-7[\s\S]*already there[\s\S]*None: no two sightings/ }, () => {
  const d = copy(); const add = (text, f) => run(d, 'sightings.mjs', 'add', '--dir', 'sightings-seed', '--source', 'slack', '--pointer', 'support channel', '--key', 'msg-7', '--for', f, '--text', text);
  const a = add('customers asked twice how to export their data', '2099-01-02'); const b = add('customers asked again how to export their data', '2099-01-09');
  const c = add('customers asked again how to export their data', '2099-01-09');
  const r = run(d, 'patterns.mjs', '--sightings', 'sightings-seed', '--sources', 'none.json');
  return { code: a.code || b.code || c.code || r.code, out: `${a.out}${b.out}${c.out}${r.out}` };
});
seed('anomaly-finder: a long weekly series that shifted level is shown, a steady one is not', { code: 0, match: /git-fix-share shifted up: the last 4 points average 40, against 10 over the 8 before[\s\S]*Suggested lean: \*\*worrying\*\*/ }, () => {
  const d = copy(); const dir = path.join(d, 'sightings-seed'); mkdirSync(dir, { recursive: true });
  const rec = (id, i, v) => JSON.stringify({ at: '2024-06-01T10:00:00Z', for: '2024-03-04', source: 'repo:git', pointer: `week ${i}`, kind: 'number', id, value: v });
  const lines = [];
  for (let i = 0; i < 12; i++) { lines.push(rec('git-fix-share', i, i < 8 ? 10 : 40)); lines.push(rec('git-commits', i, 20 + (i % 2))); }
  // each pair of lines gets its own weekly date
  const spread = lines.map((l, i) => { const o = JSON.parse(l); const dd = new Date(Date.UTC(2024, 2, 4 + 7 * Math.floor(i / 2))); o.for = dd.toISOString().slice(0, 10); return JSON.stringify(o); });
  writeFileSync(path.join(dir, '2024-06.jsonl'), `${spread.join('\n')}\n`);
  const r = run(d, 'patterns.mjs', '--sightings', 'sightings-seed', '--sources', 'none.json');
  return { code: /git-commits/.test(r.out.split('## Silence')[0]) ? 1 : r.code, out: r.out };
});
seed('anomaly-logger: history mode reads git into weekly numbers and resumes from the last slice', { code: 0, match: /history added \d+ weekly numbers[\s\S]*2024-01-08 2024-01-14/ }, () => {
  const d = copy(); const repo = path.join(d, 'repo-seed'); mkdirSync(repo, { recursive: true });
  const git = (args, date) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@l', ...args], { cwd: repo, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } });
  git(['init', '-q'], '2024-03-04T10:00:00+00:00');
  for (const [i, date] of ['2024-03-04T10:00:00+00:00', '2024-03-05T20:00:00+00:00', '2024-03-12T09:00:00+00:00'].entries()) { writeFileSync(path.join(repo, `f${i}`), String(i)); git(['add', '.'], date); git(['commit', '-q', '-m', i === 1 ? 'fix a bug' : `change ${i}`], date); }
  const a = run(d, 'sightings.mjs', 'git', '--since', '2024-03-04', '--repo', 'repo-seed', '--dir', 'sightings-seed');
  const b = run(d, 'sightings.mjs', 'beat', '--source', 'retro', '--for', '2024-01-01', '--through', '2024-01-07', '--dir', 'sightings-seed');
  const c = run(d, 'sightings.mjs', 'next', '--source', 'retro', '--since', '2024-01-01', '--dir', 'sightings-seed');
  return { code: a.code || b.code || c.code, out: `${a.out}${c.out}`.replace(/(\d{4}-\d{2}-\d{2})\n/, '$1\n') };
});
seed('anomaly export: copies the files, keeps a file already there, carries no sightings', { code: 0, match: /wrote 8 files[\s\S]*= harness\/ANOMALIES\.md \(already there/ }, () => {
  const d = copy(); const t = path.join(d, 'target-seed'); mkdirSync(t, { recursive: true });
  const a = run(d, 'export-anomaly.mjs', t); const b = run(d, 'export-anomaly.mjs', t);
  const leaked = existsSync(path.join(t, 'harness/sightings')) || existsSync(path.join(t, 'harness/PATTERNS.md'));
  return { code: a.code || b.code || (leaked ? 1 : 0), out: `${a.out}${b.out}` };
});
// L21: a test file someone adds is run by the check without wiring it in.
seed('tests: a failing test file nobody wired in turns check red', { code: 1, match: /RED {3}tests: .*seeded\.test\.mjs/ }, () => {
  const d = copy({ git: true });
  writeFileSync(path.join(d, 'harness/seeded.test.mjs'), "import test from 'node:test'; import assert from 'node:assert';\ntest('seeded', () => assert.equal(1, 2));\n");
  execFileSync('git', ['add', 'harness/seeded.test.mjs'], { cwd: d });
  return run(d, 'check.mjs');
});

// H96: the frozen acceptance checks are hidden from the builder by its agent tool, not only by a written rule.
seed('acceptance: a builder read of the frozen checks is denied, so the pre-flight lets the build start', { code: 0, match: /Read of harness\/acceptance\/ is denied \(Read\(harness\/acceptance\/\*\*\) in \.claude\/settings\.json\)/ }, () => {
  const d = copy(); mkdirSync(path.join(d, 'harness/acceptance'), { recursive: true }); writeFileSync(path.join(d, 'harness/acceptance/frozen.json'), '{}\n');
  return run(d, 'acceptance.mjs', '--preflight');
});
seed('acceptance: with the deny removed the pre-flight refuses the build and says why', { code: 1, match: /build refused: the builder could read the frozen checks in harness\/acceptance\/: \.claude\/settings\.json/ }, () => {
  const d = copy(); mkdirSync(path.join(d, 'harness/acceptance'), { recursive: true });
  edit(d, '.claude/settings.json', (t) => { const s = JSON.parse(t); s.permissions.deny = (s.permissions.deny || []).filter((r) => !/acceptance/.test(r)); return JSON.stringify(s, null, 2); });
  return run(d, 'acceptance.mjs', '--preflight');
});

// H93: the lessons file and the rules block have word caps that can only go down (harness/word-caps.json).
seed('wordcaps: the lessons file pushed over its cap is red, naming the file and the count', { code: 1, match: /RED {3}harness\/LESSONS\.md: \d+ words, over its cap of \d+/ }, () => {
  const d = copy({ git: true });
  const cap = JSON.parse(readFileSync(path.join(d, 'harness/word-caps.json'), 'utf8')).caps['harness/LESSONS.md'];
  appendFileSync(path.join(d, 'harness/LESSONS.md'), `\n${Array.from({ length: cap + 1 }, () => 'seeded').join(' ')}\n`);
  return run(d, 'wordcaps.mjs', '--base', 'HEAD');
});
seed('wordcaps: a raised cap in harness/word-caps.json is red', { code: 1, match: /RED {3}harness\/LESSONS\.md: cap raised from \d+ to \d+; a cap can only go down/ }, () => {
  const d = copy({ git: true });
  edit(d, 'harness/word-caps.json', (t) => { const s = JSON.parse(t); s.caps['harness/LESSONS.md'] += 500; return `${JSON.stringify(s, null, 2)}\n`; });
  return run(d, 'wordcaps.mjs', '--base', 'HEAD');
});

// H98: sign-off after the fact (harness/signoffs.json). Each seed writes its own changes into a copy.
const signoffs = (d, changes) => writeFileSync(path.join(d, 'harness/signoffs.json'), `${JSON.stringify({ windowHours: 24, changes }, null, 2)}\n`);
seed('signoff: a switched-off reversible change with a named owner auto-signs after the window', { code: 0, match: /auto-signed new-export: ana/ }, () => {
  const d = copy();
  signoffs(d, [{ id: 'new-export', risk: 'reversible', switchedOff: true, owner: 'ana', shippedOn: '2026-12-20T09:00:00Z' }]);
  const r = run(d, 'signoff.mjs', '--now', '2026-12-21T10:00:00Z', '--write');
  const [c] = JSON.parse(readFileSync(path.join(d, 'harness/signoffs.json'), 'utf8')).changes;
  return c.signedOff?.by === 'auto' ? r : { code: 2, out: `${r.out}\nnot recorded as signed by auto` };
});
seed('signoff: a customer-facing change never auto-signs, and an irreversible one with no recorded yes is red', { code: 1, match: /^(?![\s\S]*auto-signed)[\s\S]*new-checkout-copy[^\n]*never auto-signs[\s\S]*RED {3}bulk-send[^\n]*no recorded yes/ }, () => {
  const d = copy();
  signoffs(d, [
    { id: 'new-checkout-copy', risk: 'customer-facing', switchedOff: true, owner: 'ana', shippedOn: '2026-12-20T09:00:00Z' },
    { id: 'bulk-send', risk: 'irreversible', switchedOff: true, owner: 'ana', shippedOn: '2026-12-20T09:00:00Z' },
  ]);
  return run(d, 'signoff.mjs', '--now', '2027-03-01T00:00:00Z', '--write');
});

// H99: waivers that run out, for dependency scans (harness/scan-waivers.json). Each seed writes its own scan into a copy.
const scanWaivers = (d, ...list) => {
  const id = (name) => ({ package: name, advisory: `GHSA-${name}`, path: `node_modules/${name}` });
  writeFileSync(path.join(d, 'findings.json'), JSON.stringify({ findings: list.map(([name]) => ({ ...id(name), production: false })) }));
  writeFileSync(path.join(d, 'harness/scan-waivers.json'), JSON.stringify({ waivers: list.map(([name, expires]) => ({ ...id(name), reason: 'build tool only', link: 'https://example.com/issue/1', expires })) }));
  return run(d, 'scanwaivers.mjs', '--findings', path.join(d, 'findings.json'), '--now', '2026-12-21T10:00:00Z');
};
seed('scan waivers: a valid waiver makes the scan green, and the finding is counted as waived', { code: 0, match: /^waived left-pad[\s\S]*\b1 waived\b/m }, () => scanWaivers(copy(), ['left-pad', '2027-01-10']));
seed('scan waivers: an expired waiver turns the scan red by name, beside one that still holds', { code: 1, match: /^waived left-pad[\s\S]*^RED {3}old-glob[^\n]*expired[\s\S]*\b1 waived\b/m }, () => scanWaivers(copy(), ['left-pad', '2027-01-10'], ['old-glob', '2026-12-20']));

// H100: ids the product's AI can name in a tool call (harness/registry.json, kind "tool-ids"). Each seed writes its own product into a copy.
const toolIds = (d, params, handler) => {
  writeFileSync(path.join(d, 'tools.json'), JSON.stringify({ tools: [{ name: 'get_order', inputSchema: { type: 'object', properties: Object.fromEntries(params.map((p) => [p, { type: 'string' }])) } }] }));
  writeFileSync(path.join(d, 'tools.mjs'), handler);
  writeFileSync(path.join(d, 'harness/registry.json'), JSON.stringify({ sets: [{ name: 'AI tool ids', kind: 'tool-ids', live: 'cat tools.json', members: [
    { name: 'get_order.order_id', class: 'scoped', reason: 'a customer reaches only their own orders', check: 'assertOwnsOrder', handler: 'tools.mjs#getOrder' }] }] }));
  return run(d, 'registry.mjs', '--kind', 'tool-ids');
};
const CHECKED = 'export async function getOrder({ order_id }, user) {\n  await assertOwnsOrder(user, order_id);\n  return db.get(order_id);\n}\n';
seed('tool ids: a new unclassified id parameter is red by name, beside a classified one', { code: 1, match: /^(?![\s\S]*"get_order\.order_id")[\s\S]*NEW "get_order\.customer_id"/ }, () => toolIds(copy(), ['order_id', 'customer_id'], CHECKED));
seed('tool ids: a scoped parameter whose check is gone from its handler is red by name', { code: 1, match: /"get_order\.order_id" is scoped by assertOwnsOrder, but tools\.mjs#getOrder no longer calls it/ }, () => toolIds(copy(), ['order_id'], CHECKED.replace('  await assert', '  // await assert')));

// H97 (intake #32): small trees, so ready.mjs checks no sign-in or network and docchecks.mjs has its settings.
const tiny = (put) => {
  const d = path.join(realpathSync(TMP), String(++n));   // real path: ready.mjs runs its main block only when argv[1] is its own real path
  const w = (f, t, mode) => { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), t, mode ? { mode } : undefined); };
  put(w, d); return d;
};
seed('ready: a staged-only commit hook (lint-staged, pre-commit) with no full check at push is red', { code: 1, match: /commit hook checks only staged files.*at push/ }, () => {
  const d = tiny((w) => {
    w('harness/bin/ready.mjs', readFileSync(path.join(ROOT, 'harness/bin/ready.mjs'), 'utf8'));
    w('harness/ready.json', JSON.stringify({ tools: ['git', 'node'], protectWaived: 'seed' }));
    w('.claude/settings.json', JSON.stringify({ permissions: { allow: ['Bash'] } }));
    w('.husky/pre-commit', '#!/bin/sh\nnpx lint-staged\n', 0o755);
  });
  const g = (...a) => execFileSync('git', a, { cwd: d, encoding: 'utf8' });
  g('init', '-q'); g('config', 'core.hooksPath', '.husky'); g('config', 'user.name', 'prove'); g('config', 'user.email', 'prove@localhost');
  g('remote', 'add', 'origin', path.join(TMP, `${n}.git`)); execFileSync('git', ['init', '-q', '--bare', path.join(TMP, `${n}.git`)]);
  g('add', '.'); g('commit', '-q', '--no-verify', '-m', 'seed');
  const r = spawnSync(process.execPath, [path.join(d, 'harness/bin/ready.mjs')], { cwd: d, encoding: 'utf8', env: { ...process.env, READY_ROOT: '', SHELL: '/nonexistent-shell' } });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
});
seed('docchecks: a CLAUDE.md replaced by text instead of the @AGENTS.md import is a drift', { code: 0, match: /pointer: CLAUDE\.md has rules text of its own instead of importing AGENTS\.md/ }, () => {
  const d = tiny((w) => {
    for (const f of ['docchecks.mjs', 'backlog.mjs']) w(`harness/bin/${f}`, readFileSync(path.join(ROOT, 'harness/bin', f), 'utf8'));
    w('harness/docchecks.json', JSON.stringify({ docs: ['README.md'] })); w('README.md', '# Seeded\n');
    w('AGENTS.md', '# Rules\n\n- Run the tests.\n'); w('CLAUDE.md', '# Rules\n\n- Run the tests.\n');
  });
  return run(d, 'docchecks.mjs');
});

rmSync(TMP, { recursive: true, force: true });
const failed = results.filter((r) => !r.ok).length;
console.log(`prove: ${results.length - failed} of ${results.length} seeds behaved${failed ? `, ${failed} did not` : ''}`);
console.log('blind spots: Python (eval/) unlinted; INSTALL.md wording checked only by sims; a sim run outside sim/run.sh (the spend gate sits there); an API error graded as a pass (H-GRADER-STALL); a new private name not yet on the list');
process.exit(failed ? 1 : 0);
