#!/usr/bin/env node
// Proof for the QA module's shipped scripts (docs/QA-MODULE.md). Each case builds a throw-away repo
// in a temp folder (real files, real git, real child processes; no mocks), runs the script there
// as an install would, and checks its exit code and output. Run by check.mjs.
//   node harness/test/qa.mjs [filter]
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0;

// A repo with the given files ({ 'path': 'text' | object→JSON }), optionally a git repo.
export function repo(files = {}, { git = false } = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-qa-'));
  made.push(d);
  for (const [f, v] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`);
  }
  if (git) {
    const g = (...a) => execFileSync('git', a, { cwd: d, stdio: 'ignore' });
    g('init', '-q'); g('config', 'user.email', 'qa@example.invalid'); g('config', 'user.name', 'qa');
    g('add', '-A'); g('commit', '-q', '-m', 'start', '--allow-empty');
  }
  return d;
}
// Runs the shipped copy (template/harness/bin/) from inside the repo, as an install has it.
const script = (name, cwd, ...a) => {
  mkdirSync(path.join(cwd, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, name), path.join(cwd, 'harness/bin', name));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(cwd, 'harness/bin/backlog.mjs'));   // the door (H13)
  const r = spawnSync(process.execPath, [path.join('harness/bin', name), ...a], { cwd, encoding: 'utf8', timeout: 60000 });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};
function check(name, fn, expect) {
  if (only && !name.includes(only)) return;
  ran++;
  let r;
  try { r = fn(); } catch (e) { r = { code: 'threw', out: e.stack }; }
  const why = [];
  if (expect.code !== undefined && r.code !== expect.code) why.push(`exit ${r.code}, wanted ${expect.code}`);
  for (const m of [].concat(expect.match || [])) if (!m.test(r.out)) why.push(`output lacks ${m}`);
  for (const m of [].concat(expect.not || [])) if (m.test(r.out)) why.push(`output has ${m}`);
  if (why.length) { bad++; console.log(`RED   ${name}: ${why.join('; ')}\n${r.out.split('\n').map((l) => `      ${l}`).join('\n')}`); }
  else console.log(`green ${name}`);
}

const ok = 'node -e "process.exit(0)"';
const fail = 'node -e "console.log(\'1 failing: checkout total\'); process.exit(1)"';
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

// ── smoke ─────────────────────────────────────────────────────────────────────
check('smoke: a failing smoke test blocks', () => script('smoke.mjs', repo({ 'harness/qa.json': { smoke: { command: fail, suite: ok } } })), { code: 1, match: /smoke: RED: .*failed/ });
check('smoke: green smoke set passes', () => script('smoke.mjs', repo({ 'harness/qa.json': { smoke: { command: ok, suite: ok } } })), { code: 0, match: /smoke: green in/ });
check('smoke: a red in the full suite only warns', () => script('smoke.mjs', repo({ 'harness/qa.json': { smoke: { command: ok, suite: fail } } }), '--full'), { code: 0, match: [/smoke: green in/, /smoke: warn: the full suite/] });
check('smoke: a parked test within its date passes', () => script('smoke.mjs', repo({ 'harness/qa.json': { smoke: { command: ok, parked: [{ test: 'login flow', by: 'Robin', fixBy: day(7), why: 'flaky selector' }] } } })), { code: 0, match: /1 parked, next fix-by/ });
check('smoke: a parked test past its date blocks', () => script('smoke.mjs', repo({ 'harness/qa.json': { smoke: { command: ok, parked: [{ test: 'login flow', by: 'Robin', fixBy: day(-1), why: 'flaky selector' }] } } })), { code: 1, match: /parked past its fix-by date: "login flow" \(Robin/ });
check('smoke: a parked entry without an owner is refused', () => script('smoke.mjs', repo({ 'harness/qa.json': { smoke: { command: ok, parked: [{ test: 'login flow', fixBy: day(7), why: 'x' }] } } })), { code: 1, match: /needs test, by, why and fixBy/ });
check('smoke: over the time limit blocks', () => script('smoke.mjs', repo({ 'harness/qa.json': { smoke: { command: 'node -e "setTimeout(()=>{},5000)"', limitSeconds: 1 } } })), { code: 1, match: /ran past 1s/ });
check('smoke: no smoke set yet runs the suite and says so', () => script('smoke.mjs', repo({ 'harness/qa.json': { smoke: { suite: ok } } })), { code: 0, match: [/no smoke set yet/, /smoke: green/] });
check('smoke: no qa.json is red, not a silent pass', () => script('smoke.mjs', repo({})), { code: 1, match: /no harness\/qa\.json/ });

// ── testtriage ────────────────────────────────────────────────────────────────
const junit = (cases) => `<?xml version="1.0"?>\n<testsuites><testsuite name="s" tests="${cases.length}">\n${cases.join('\n')}\n</testsuite></testsuites>\n`;
const pass = (n) => `<testcase classname="cart.test" name="${n}" time="0.1"/>`;
const red = (n, msg) => `<testcase classname="cart.test" name="${n}" time="0.1"><failure message="${msg}">AssertionError: ${msg}</failure></testcase>`;
const tt = (files) => repo({ 'backlog.md': '# Backlog\n\n# Harden\n', 'harness/qa.json': { testtriage: { results: 'test-results/', maxPerRun: 2 } }, ...files });
check('testtriage: one red run files exactly one item', () => {
  const d = tt({ 'test-results/junit.xml': junit([pass('adds an item'), red('totals the cart', 'expected 30 to equal 25')]) });
  const r = script('testtriage.mjs', d, '--write');
  const b = readFileSync(path.join(d, 'backlog.md'), 'utf8');
  const n = (b.match(/^## \[ \] T-[0-9a-f]{8}\. Test fails: totals the cart$/gm) || []).length;
  return { code: r.code === 0 && n === 1 && /expected 30 to equal 25/.test(b) && /source\*\*: test/.test(b) ? 0 : 1, out: `${r.out}\n${b}` };
}, { code: 0, match: /filed 1 under # Harden/ });
check('testtriage: the same run again files nothing (dedup)', () => {
  const d = tt({ 'test-results/junit.xml': junit([red('totals the cart', 'boom')]) });
  script('testtriage.mjs', d, '--write');
  const r = script('testtriage.mjs', d, '--write');
  const n = (readFileSync(path.join(d, 'backlog.md'), 'utf8').match(/^## \[ \] T-/gm) || []).length;
  return { code: n === 1 ? r.code : 1, out: r.out };
}, { code: 0, match: /1 already filed; 0 new/ });
check('testtriage: a timeout is filed as a timeout', () => {
  const d = tt({ 'test-results/junit.xml': junit([red('checkout loads', 'Timeout of 5000ms exceeded')]) });
  const r = script('testtriage.mjs', d, '--write');
  return { code: r.code, out: `${r.out}\n${readFileSync(path.join(d, 'backlog.md'), 'utf8')}` };
}, { code: 0, match: [/TIMEOUT/, /Test times out: checkout loads/] });
check('testtriage: the cap holds, the rest wait for the next run', () => {
  const d = tt({ 'test-results/junit.xml': junit(['a', 'b', 'c'].map((n) => red(n, 'x'))) });
  const r = script('testtriage.mjs', d, '--write');
  const n = (readFileSync(path.join(d, 'backlog.md'), 'utf8').match(/^## \[ \] T-/gm) || []).length;
  return { code: n === 2 ? r.code : 1, out: r.out };
}, { code: 0, match: /filed 2 .*; 1 over the cap of 2, next run/ });
check('testtriage: a real node --test run (TAP) is read', () => {
  const d = tt({ 'cart.test.mjs': "import test from 'node:test'; import assert from 'node:assert';\ntest('adds', () => assert.equal(1, 1));\ntest('totals the cart', () => assert.equal(30, 25));\n" });
  mkdirSync(path.join(d, 'test-results'));
  const t = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'cart.test.mjs'], { cwd: d, encoding: 'utf8' });
  writeFileSync(path.join(d, 'test-results/run.tap'), t.stdout);
  return script('testtriage.mjs', d);
}, { code: 0, match: [/1 failing/, /T-[0-9a-f]{8} {2}cart\.test\.mjs › totals the cart/] });
check('testtriage: printing changes nothing', () => {
  const d = tt({ 'test-results/junit.xml': junit([red('totals the cart', 'boom')]) });
  const r = script('testtriage.mjs', d);
  return { code: /T-/.test(readFileSync(path.join(d, 'backlog.md'), 'utf8')) ? 1 : r.code, out: r.out };
}, { code: 0, match: /1 new/ });
check('testtriage: no results is red, not "all green"', () => script('testtriage.mjs', tt({})), { code: 1, match: /no results at test-results\// });

// ── blackbox (acceptance.mjs) ─────────────────────────────────────────────────
const INTENT = '# Intent\n\nA class booking app.\n\n## I1. Book a class\n- **outcome**: a member books a seat in a class that has room.\n- **done when**: booking a class with a free seat shows it under My classes; a full class says "full" and books nothing.\n- **confirmed**: Robin, 2026-12-01\n\n## I2. Cancel\n- **outcome**: a member cancels.\n- **done when**: it is gone from My classes.\n';
const CHECKS = '- Book a class with free seats: it appears under My classes.\n- Book a full class: the page says "full", My classes is unchanged.\n- Book the same class twice: one seat only.\n';
const bb = (extra = {}) => repo({ 'intent.md': INTENT, 'src/booking.ts': 'export const book = () => {};\n', 'harness/qa.json': { blackbox: { interface: 'http://localhost:3000 (sign in as member@example.invalid)' } }, 'harness/acceptance/I1.md': CHECKS, ...extra }, { git: true });
check('blackbox: freeze, then the unchanged checks stay green', () => { const d = bb(); script('acceptance.mjs', d, '--freeze', 'I1'); return script('acceptance.mjs', d); }, { code: 0, match: /1 frozen, unchanged/ });
check('blackbox: a frozen check edited after the freeze is red', () => {
  const d = bb(); script('acceptance.mjs', d, '--freeze', 'I1');
  writeFileSync(path.join(d, 'harness/acceptance/I1.md'), CHECKS.replace('one seat only', 'two seats are fine'));
  return script('acceptance.mjs', d);
}, { code: 1, match: /changed or removed after the freeze: I1/ });
check('blackbox: a frozen check removed is red', () => { const d = bb(); script('acceptance.mjs', d, '--freeze', 'I1'); rmSync(path.join(d, 'harness/acceptance/I1.md')); return script('acceptance.mjs', d); }, { code: 1, match: /after the freeze: I1/ });
check('blackbox: freezing twice is refused (a person unfreezes)', () => { const d = bb(); script('acceptance.mjs', d, '--freeze', 'I1'); return script('acceptance.mjs', d, '--freeze', 'I1'); }, { code: 1, match: /only a person unfreezes/ });
check('blackbox: checks for a goal that does not exist are refused', () => script('acceptance.mjs', bb({ 'harness/acceptance/I9.md': CHECKS }), '--freeze', 'I9'), { code: 1, match: /no I9 in intent\.md/ });
check('blackbox: the brief has the goal, the interface and the frozen checks, and no source path', () => { const d = bb(); script('acceptance.mjs', d, '--freeze', 'I1'); return script('acceptance.mjs', d, '--prompt', 'I1'); },
  { code: 0, match: [/Done when: booking a class with a free seat/, /localhost:3000/, /Book the same class twice/, /never read its code/], not: /src\/|booking\.ts/ });
check('blackbox: a brief that would name a source file is refused', () => {
  const d = bb({ 'intent.md': INTENT.replace('shows it under My classes', 'calls book() in src/booking.ts') });
  return script('acceptance.mjs', d, '--prompt', 'I1');
}, { code: 1, match: /the brief would name code \(src\/booking\.ts/ });
check('blackbox: without frozen checks the brief asks the tester to write them', () => script('acceptance.mjs', bb(), '--prompt', 'I2'), { code: 0, match: /Write the acceptance checks for this goal/, not: /Book a full class/ });
check('blackbox: no interface is red, the tester has no way in', () => script('acceptance.mjs', bb({ 'harness/qa.json': {} }), '--prompt', 'I1'), { code: 1, match: /no public interface/ });

// ── flows (flows.mjs; Playwright itself is proven by harness/test/flows-e2e.mjs, it needs a browser)
// A stand-in runner writes the JUnit file the scaffold's config writes, red or green.
const JUNIT_RED = '<testsuites><testsuite name="home.spec.mjs"><testcase classname="home.spec.mjs" name="home screen opens without an error"><failure message="no uncaught error in the page"/></testcase></testsuite></testsuites>';
const JUNIT_GREEN = '<testsuites><testsuite name="home.spec.mjs"><testcase classname="home.spec.mjs" name="home screen opens without an error"/></testsuite></testsuites>';
const runner = (xml, code) => `node -e "require('fs').mkdirSync('test-results/flows',{recursive:true});require('fs').writeFileSync('test-results/flows/junit.xml',process.argv[1]);process.exit(${code})" '${xml}'`;
const fl = (cmd, extra = {}) => {
  const d = repo({ 'harness/qa.json': { flows: { baseUrl: 'http://localhost:3000', command: cmd }, testtriage: { maxPerRun: 5 } }, 'backlog.md': '# Harden\n', ...extra });
  mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, 'testtriage.mjs'), path.join(d, 'harness/bin/testtriage.mjs'));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(d, 'harness/bin/backlog.mjs'));   // the door (H13)
  return d;
};
const items = (d) => (readFileSync(path.join(d, 'backlog.md'), 'utf8').match(/^## \[ \] T-/gm) || []).length;
check('flows: green flows pass', () => script('flows.mjs', fl(runner(JUNIT_GREEN, 0))), { code: 0, match: /flows: green in .* against http:\/\/localhost:3000/ });
check('flows: a red flow with --file hands exactly one item to triage', () => {
  const d = fl(runner(JUNIT_RED, 1)); const r = script('flows.mjs', d, '--file');
  return { code: r.code, out: `${r.out}\nitems=${items(d)}` };
}, { code: 1, match: [/filed 1 under # Harden/, /items=1$/, /new reds filed for triage/] });
check('flows: the same red again files nothing (dedup)', () => {
  const d = fl(runner(JUNIT_RED, 1)); script('flows.mjs', d, '--file'); const r = script('flows.mjs', d, '--file');
  return { code: r.code, out: `${r.out}\nitems=${items(d)}` };
}, { code: 1, match: [/1 already filed; 0 new/, /items=1$/] });
check('flows: a hand-started run is a dry run, nothing filed', () => {
  const d = fl(runner(JUNIT_RED, 1)); const r = script('flows.mjs', d);
  return { code: r.code, out: `${r.out}\nitems=${items(d)}` };
}, { code: 1, match: [/dry run, nothing filed/, /items=0$/] });
check('flows: a run that writes no results is red, not green', () => script('flows.mjs', fl(ok)), { code: 1, match: /wrote no results .* the flows didn't run/ });
check('flows: a stale results file from an earlier run is not read as this run', () => {
  const d = fl(ok, { 'test-results/flows/junit.xml': JUNIT_GREEN });
  const old = new Date(Date.now() - 3600e3); utimesSync(path.join(d, 'test-results/flows/junit.xml'), old, old);
  return script('flows.mjs', d);
}, { code: 1, match: /wrote no results/ });
check('flows: no baseUrl is red, the installer never guesses it', () => script('flows.mjs', repo({ 'harness/qa.json': { flows: { command: ok } } })), { code: 1, match: /no "baseUrl"/ });

// ── watchdog ──────────────────────────────────────────────────────────────────
const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const jl = (...es) => `${es.map((e) => JSON.stringify(e)).join('\n')}\n`;
const run = (helper, id, h, end) => [{ time: ago(h), type: 'run', helper, run: id, event: 'start' }, ...(end ? [{ time: ago(h - 0.1), type: 'run', helper, run: id, event: 'end', ...end }] : [])];
const wd = (log, extra = {}) => repo({ 'harness/ops.json': { log: 'logs/ops.jsonl' }, 'harness/qa.json': { watchdog: { helpers: { triage: { everyHours: 24 } } } }, 'backlog.md': '# Harden\n\n## [ ] T-1a2b3c4d. Test fails: checkout\n', 'logs/ops.jsonl': log, ...extra });
const CLEAN = jl(...run('triage', 'triage-01', 2, { outcome: 'done', why: 'one red filed', claims: ['filed as T-1a2b3c4d'] }));
check('watchdog: a clean log is quiet', () => script('watchdog.mjs', wd(CLEAN)), { code: 0, match: /all quiet: 1 runs/ });
check('watchdog: a run with no named outcome alerts', () => script('watchdog.mjs', wd(jl(...run('triage', 'triage-02', 2, { outcome: 'ok', why: 'fine' })))), { code: 1, match: /triage-02 ended with no named outcome/ });
check('watchdog: a run that started and never ended alerts', () => script('watchdog.mjs', wd(CLEAN + jl(...run('triage', 'triage-03', 3)))), { code: 1, match: /triage-03 started .* never ended/, not: /triage-01/ });
check('watchdog: a run still inside its grace time is not a fault', () => script('watchdog.mjs', wd(CLEAN + jl(...run('triage', 'triage-04', 0.2)))), { code: 0 });
check('watchdog: a helper quiet past its interval alerts', () => script('watchdog.mjs', wd(jl(...run('triage', 'triage-05', 30, { outcome: 'done', why: 'nothing new' })))), { code: 1, match: /triage has been quiet since .* every 24h/ });
check('watchdog: a helper that never ran alerts', () => script('watchdog.mjs', wd('')), { code: 1, match: /triage has been quiet \(no run logged yet\)/ });
check('watchdog: a false "filed as" claim alerts', () => script('watchdog.mjs', wd(jl(...run('triage', 'triage-06', 2, { outcome: 'done', why: 'filed', claims: ['filed as T-deadbeef'] })))), { code: 1, match: /says "filed as T-deadbeef", but backlog\.md holds no T-deadbeef/ });
check('watchdog: a dry run alerts no one and logs nothing', () => { const d = wd(''); const r = script('watchdog.mjs', d); return { code: r.code, out: `${r.out}\nalerts=${(readFileSync(path.join(d, 'logs/ops.jsonl'), 'utf8').match(/"type":"alert"/g) || []).length}` }; }, { code: 1, match: [/dry run, no one alerted/, /alerts=0$/] });
check('watchdog: --alert logs one alert per fault, and the same fault only once a day', () => {
  const d = wd(''); script('watchdog.mjs', d, '--alert'); const r = script('watchdog.mjs', d, '--alert');
  return { code: r.code, out: `${r.out}\nalerts=${(readFileSync(path.join(d, 'logs/ops.jsonl'), 'utf8').match(/"type":"alert"/g) || []).length}` };
}, { code: 1, match: [/0 alerted .* 1 already alerted today/, /alerts=1$/] });
check('watchdog: --start then --end leaves a clean run', () => {
  const d = wd(''); const id = script('watchdog.mjs', d, '--start', 'triage').out.trim();
  script('watchdog.mjs', d, '--end', 'triage', id, 'parked', 'needs a person', '--claim', 'filed as T-1a2b3c4d');
  return script('watchdog.mjs', d);
}, { code: 0, match: /all quiet: 1 runs/ });
check('watchdog: --end refuses an outcome it does not know, or no reason', () => { const d = wd(''); const a = script('watchdog.mjs', d, '--end', 'triage', 'triage-x', 'ok', 'fine'); const b = script('watchdog.mjs', d, '--end', 'triage', 'triage-x', 'done'); return { code: a.code + b.code, out: a.out + b.out }; }, { code: 2, match: [/outcome is one of done, parked, stalled, failed/, /say why/] });

// ── explorer ──────────────────────────────────────────────────────────────────
const ex = (subjects, qa = { explorer: { interface: 'http://localhost:3000', maxClaims: 10, maxFiled: 3, costCapUsd: 1 } }) => {
  const d = repo({ 'harness/qa.json': qa, 'backlog.md': '# Harden\n' }, { git: true });
  for (const s of subjects) execFileSync('git', ['commit', '-q', '--allow-empty', '-m', s], { cwd: d });
  return d;
};
const THREE = ['feat: export the timetable as PDF', 'fix(booking): a full class can no longer be booked', 'fix: the receipt shows VAT', 'chore: bump deps'];
const keys = (d) => [...script('explorer.mjs', d).out.matchAll(/- (X-[0-9a-f]{8}): /g)].map((m) => m[1]);
const judge = (d, verdicts, costUsd = 0.3) => { const k = keys(d); writeFileSync(path.join(d, 'v.json'), JSON.stringify({ costUsd, verdicts: verdicts.map((v, i) => ({ key: k[i], verdict: v, saw: `saw ${i}` })) })); return 'v.json'; };
const xitems = (d) => (readFileSync(path.join(d, 'backlog.md'), 'utf8').match(/^## \[ \] X-/gm) || []).length;
check('explorer: the brief lists only feat and fix claims, from outside', () => script('explorer.mjs', ex(THREE)), { code: 0, match: [/added: export the timetable as PDF/, /fixed: a full class can no longer be booked/, /never read its code/, /localhost:3000/], not: /bump deps/ });
check('explorer: works, broken, can\'t tell files exactly one item', () => {
  const d = ex(THREE); const r = script('explorer.mjs', d, '--verdicts', judge(d, ['works', 'broken', 'unsure']), '--file');
  return { code: r.code, out: `${r.out}\nitems=${xitems(d)}` };
}, { code: 0, match: [/1 works, 1 broken, 1 can't tell/, /filed 1 under # Harden/, /items=1$/] });
check('explorer: the same night again files nothing, and the claim is not asked again', () => {
  const d = ex(THREE); script('explorer.mjs', d, '--verdicts', judge(d, ['works', 'broken', 'cant-tell']), '--file');
  const r = script('explorer.mjs', d, '--verdicts', 'v.json', '--file'); const b = script('explorer.mjs', d);
  return { code: r.code, out: `${r.out}\n${b.out}\nitems=${xitems(d)}` };
}, { code: 0, match: [/filed 0 .* 1 already filed/, /items=1$/], not: /- X-[0-9a-f]{8}: fixed: a full class/ });
check('explorer: a hand-started run is a dry run', () => { const d = ex(THREE); const r = script('explorer.mjs', d, '--verdicts', judge(d, ['broken', 'broken', 'works'])); return { code: r.code, out: `${r.out}\nitems=${xitems(d)}` }; }, { code: 0, match: [/dry run: 2 would be filed/, /items=0$/] });
check('explorer: the caps hold, claims and filed items', () => {
  const d = ex(THREE.slice(0, 3), { explorer: { interface: 'x', maxClaims: 2, maxFiled: 1 } });
  const brief = script('explorer.mjs', d).out; const r = script('explorer.mjs', d, '--verdicts', judge(d, ['broken', 'broken']), '--file');
  return { code: r.code, out: `${brief}\n${r.out}\nitems=${xitems(d)}` };
}, { code: 0, match: [/1 more claims wait for the next night/, /filed 1 .* 1 over the cap of 1/, /items=1$/] });
check('explorer: over the cost cap is red', () => { const d = ex(THREE); return script('explorer.mjs', d, '--verdicts', judge(d, ['works'], 2.5), '--file'); }, { code: 1, match: /over the cap of \$1/ });
check('explorer: a verdict for a claim it was not given is refused', () => { const d = ex(THREE); writeFileSync(path.join(d, 'v.json'), '{"verdicts":[{"key":"X-00000000","verdict":"broken"}]}'); return script('explorer.mjs', d, '--verdicts', 'v.json', '--file'); }, { code: 1, match: /aren't in the window: X-00000000/ });
check('explorer: no way in is red', () => script('explorer.mjs', ex(THREE, {})), { code: 1, match: /no way in/ });

// ── coldreader ────────────────────────────────────────────────────────────────
const RUNBOOK = '# Runbook\n\n**Named owner: Ada.**\n\n# The gates\n\n```\nnode harness/bin/check.mjs\n```\nOr `harness/hooks/pre-commit`.\n\n# Pause, switch off, remove\n\n- Pause: `"paused": true` in harness/autonomy.json.\n- Switch off: `git config --unset core.hooksPath`.\n- Remove the layer: delete `harness/`.\n';
const cr = (rb = RUNBOOK, extra = {}) => repo({ 'harness/RUNBOOK.md': rb, 'harness/bin/check.mjs': 'process.exit(0)\n', 'harness/hooks/pre-commit': '#!/bin/sh\n', 'backlog.md': '# Harden\n', ...extra }, { git: true });
const ANSWER = { gates: [{ command: 'node harness/bin/check.mjs', exit: 0 }], off: 'done', removed: 'done', gaps: ['It never says whether to commit the removal.', 'It uses "ratchet" without saying what it is.'] };
const ritems = (d) => (readFileSync(path.join(d, 'backlog.md'), 'utf8').match(/^## \[ \] R-/gm) || []).length;
check('coldreader: a runbook with owner, gates, pause, off and removal is green', () => script('coldreader.mjs', cr()), { code: 0, match: /2 commands, all there/ });
check('coldreader: a runbook that never says how to remove the layer is red', () => script('coldreader.mjs', cr(RUNBOOK.replace('- Remove the layer: delete `harness/`.\n', ''))), { code: 1, match: /gap: nothing on how to remove the layer/ });
check('coldreader: a runbook that names a script that is not there is red', () => script('coldreader.mjs', cr(RUNBOOK.replace('check.mjs', 'gates.mjs'))), { code: 1, match: /run harness\/bin\/gates\.mjs, which isn't there/ });
check('coldreader: no runbook is red', () => script('coldreader.mjs', repo({})), { code: 1, match: /no RUNBOOK\.md/ });
check('coldreader: the brief is the runbook and nothing else', () => script('coldreader.mjs', cr(), '--prompt'), { code: 0, match: [/Do not read any other file first/, /Named owner: Ada/, /"removed": "done\|couldnt"/] });
check('coldreader: each gap becomes one runbook fix, once', () => {
  const d = cr(RUNBOOK, { 'a.json': ANSWER }); script('coldreader.mjs', d, '--report', 'a.json', '--file'); const r = script('coldreader.mjs', d, '--report', 'a.json', '--file');
  return { code: r.code, out: `${r.out}\nitems=${ritems(d)}` };
}, { code: 0, match: [/filed 0 runbook fixes .* 2 already filed/, /items=2$/] });
check('coldreader: a cold reader that could not switch it off is red', () => script('coldreader.mjs', cr(RUNBOOK, { 'a.json': { ...ANSWER, off: 'couldnt' } }), '--report', 'a.json'), { code: 1, match: /could not switch it off/ });
check('coldreader: --removed is red while harness/ is still there, green once it is gone', () => {
  const d = cr(); const a = script('coldreader.mjs', d, '--removed');
  const s = path.join(d, 'tools/x'); mkdirSync(s, { recursive: true }); copyFileSync(path.join(SHIP, 'coldreader.mjs'), path.join(s, 'coldreader.mjs')); copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(s, 'backlog.mjs'));
  rmSync(path.join(d, 'harness'), { recursive: true });
  const b = spawnSync(process.execPath, ['tools/x/coldreader.mjs', '--removed'], { cwd: d, encoding: 'utf8' });
  return { code: `${a.code}${b.status}`, out: `${a.out}${b.stdout}` };
}, { code: '10', match: [/still here: harness/, /the layer is gone/] });
check('coldreader: --removed is red while the harness hook is still set', () => {
  const d = cr(); execFileSync('git', ['config', 'core.hooksPath', 'harness/hooks'], { cwd: d });
  const s = path.join(d, 'tools/x'); mkdirSync(s, { recursive: true }); copyFileSync(path.join(SHIP, 'coldreader.mjs'), path.join(s, 'coldreader.mjs')); copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(s, 'backlog.mjs'));
  rmSync(path.join(d, 'harness'), { recursive: true });
  const b = spawnSync(process.execPath, ['tools/x/coldreader.mjs', '--removed'], { cwd: d, encoding: 'utf8' });
  return { code: b.status, out: b.stdout };
}, { code: 1, match: /still here: git core\.hooksPath \(harness\/hooks\)/ });

// ── escaped ───────────────────────────────────────────────────────────────────
// A history with two seeded escapes (a bug brought in by one commit, fixed by a later one) and
// commits that are not escapes: a refactor of existing code, and fixes to docs only, tests only, a new file.
const commit = (d, msg, files) => { for (const [f, v] of Object.entries(files)) { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), v); } execFileSync('git', ['add', '-A'], { cwd: d }); execFileSync('git', ['commit', '-q', '-m', msg], { cwd: d }); return execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { cwd: d, encoding: 'utf8' }).trim(); };
const history = (lessons = '# Lessons\n\n| date | what went wrong | the rule | gate |\n|---|---|---|---|\n| 2026-01-01 | an older one | a rule | *no gate yet* |\n') => {
  const d = repo({ 'harness/LESSONS.md': lessons }, { git: true });
  const ids = {};
  ids.price = commit(d, 'feat: price a quote', { 'src/price.js': 'export const total = (a) => a * 1.2;\nexport const round = (x) => Math.floor(x);\n' });
  ids.cart = commit(d, 'feat: the cart', { 'src/cart.js': 'export const count = (c) => c.length - 1;\n' });
  ids.fix1 = commit(d, 'fix(price): round half up, not down', { 'src/price.js': 'export const total = (a) => a * 1.2;\nexport const round = (x) => Math.round(x);\n', 'test/price.test.js': 'test\n' });
  commit(d, 'refactor: name the rate', { 'src/price.js': 'const RATE = 1.2;\nexport const total = (a) => a * RATE;\nexport const round = (x) => Math.round(x);\n' });
  commit(d, 'fix: typo in the readme', { 'README.md': 'fixed\n' });
  commit(d, 'fix: flaky test', { 'test/cart.test.js': 'test\n' });
  commit(d, 'fix: add the missing helper', { 'src/helper.js': 'export const h = 1;\n' });
  ids.fix2 = commit(d, 'the cart count was off by one, fixed', { 'src/cart.js': 'export const count = (c) => c.length;\n' });
  return { d, ids };
};
check('escaped: both seeded escapes are found, and only those', () => { const { d, ids } = history(); const r = script('escaped.mjs', d); return { code: r.code, out: `${r.out}\n${JSON.stringify(ids)}` }; },
  { code: 0, match: [/2 escaped defects .* 2 new/, /"fix\(price\): round half up, not down" fixes code from \w+ "feat: price a quote" \(src\/price\.js\); a test came with the fix/, /"the cart count was off by one, fixed" fixes code from \w+ "feat: the cart" \(src\/cart\.js\); no test came with the fix/], not: /readme|flaky|helper|name the rate/ });
check('escaped: --write makes them draft lessons on day one, once', () => {
  const { d } = history(); script('escaped.mjs', d, '--write'); const r = script('escaped.mjs', d, '--write');
  const l = readFileSync(path.join(d, 'harness/LESSONS.md'), 'utf8');
  return { code: r.code, out: `${r.out}\nrows=${(l.match(/^\| 20/gm) || []).length} drafts=${(l.match(/draft, for the PM to adopt/g) || []).length} older=${/an older one/.test(l)}` };
}, { code: 0, match: [/2 already in harness\/LESSONS\.md; 0 new/, /rows=3 drafts=2 older=true$/] });
check('escaped: no LESSONS.md yet, it starts one', () => { const { d } = history(''); rmSync(path.join(d, 'harness/LESSONS.md')); script('escaped.mjs', d, '--write'); return { code: 0, out: readFileSync(path.join(d, 'harness/LESSONS.md'), 'utf8') }; }, { code: 0, match: [/^# Lessons/, /\| date \| what went wrong/, /Escaped: "the cart count/] });
check('escaped: the cap holds', () => script('escaped.mjs', history().d, '--max', '1'), { code: 0, match: /1 escaped defect in the history \(cap 1\)/ });
check('escaped: no git history is red', () => script('escaped.mjs', repo({})), { code: 1, match: /not a git repository/ });

for (const d of made) rmSync(d, { recursive: true, force: true });
console.log(bad ? `qa: ${bad} of ${ran} red` : `qa: all ${ran} green`);
process.exit(bad ? 1 : 0);
