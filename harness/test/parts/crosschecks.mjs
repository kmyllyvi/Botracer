#!/usr/bin/env node
// Proof for the Cross-checks part (card `crosschecks`): the shipped crosschecks.mjs. Each case builds
// a throw-away repo in a temp folder (real files, real git, real child processes; a real local HTTP
// server speaking Linear's GraphQL and GitHub's REST JSON shapes, with paging; no mocks of the
// script's logic), runs the shipped copy from template/harness/bin/ there as an install would, and
// checks its exit code, output, backlog and that neither side was written to.
//   node harness/test/parts/crosschecks.mjs [filter]
// The tracker/GitHub cases over HTTP say "skipped" when the sandbox has no local port; run the file
// outside it to prove them.
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SHIP = path.join(ROOT, 'template/harness/bin');
const only = process.argv[2] || '';
const made = [];
let bad = 0, ran = 0, skipped = 0;

function repo(files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'botracer-crosschecks-'));
  made.push(d);
  for (const [f, v] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`);
  }
  return d;
}
// Runs the shipped copy from inside the repo. Async, so a server in this process can answer it.
const script = (name, cwd, a = [], env = {}) => new Promise((resolve) => {
  mkdirSync(path.join(cwd, 'harness/bin'), { recursive: true });
  copyFileSync(path.join(SHIP, name), path.join(cwd, 'harness/bin', name));
  copyFileSync(path.join(SHIP, 'backlog.mjs'), path.join(cwd, 'harness/bin/backlog.mjs'));   // the door (H13)
  const p = spawn(process.execPath, [path.join('harness/bin', name), ...a], { cwd, env: { ...process.env, ALERT_WEBHOOK: '', OPS_LOG: '', LINEAR_API_KEY: '', GITHUB_TOKEN: '', ...env } });
  let out = ''; p.stdout.on('data', (b) => { out += b; }); p.stderr.on('data', (b) => { out += b; });
  const t = setTimeout(() => p.kill(), 60000);
  p.on('close', (code) => { clearTimeout(t); resolve({ code, out }); });
});
async function check(name, fn, expect) {
  if (only && !name.includes(only)) return;
  let r;
  try { r = await fn(); } catch (e) { r = { code: 'threw', out: e.stack }; }
  if (r === 'skip') { skipped++; console.log(`skip  ${name}: no local port here`); return; }
  ran++;
  const why = [];
  if (expect.code !== undefined && r.code !== expect.code) why.push(`exit ${r.code}, wanted ${expect.code}`);
  for (const m of [].concat(expect.match || [])) if (!m.test(r.out)) why.push(`output lacks ${m}`);
  for (const m of [].concat(expect.not || [])) if (m.test(r.out)) why.push(`output has ${m}`);
  if (why.length) { bad++; console.log(`RED   ${name}: ${why.join('; ')}\n${String(r.out).split('\n').map((l) => `      ${l}`).join('\n')}`); }
  else console.log(`green ${name}`);
}
const listen = (srv) => new Promise((ok) => { srv.once('error', () => ok(null)); srv.listen(0, '127.0.0.1', () => ok(srv.address().port)); });
const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const git = (d, ...a) => execFileSync('git', a, { cwd: d, env: gitEnv, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
const read = (d, f) => readFileSync(path.join(d, f), 'utf8');
const age = (d, f, days) => { const t = (Date.now() + days * 864e5) / 1000; utimesSync(path.join(d, f), t, t); };

// A repo with docs committed in git, and a "shared" folder beside it (as a synced Drive folder is).
const SPEC = '# Checkout spec\n\nVAT is added at checkout.\n';
function docsRepo(pair, { shared = {}, files = {}, backlog } = {}) {
  const d = repo({
    'harness/ops.json': { log: 'logs/ops.jsonl', crosschecks: { pairs: [{ name: 'Shared docs vs repo', kind: 'docs', shared: 'shared', repo: 'docs', ...pair }] } },
    'docs/spec.md': SPEC, 'docs/guides/setup.md': '# Setup\n\nRun make.\n', ...files,
    ...(backlog ? { 'backlog.md': backlog } : {}),
  });
  git(d, 'init', '-q'); git(d, 'config', 'user.email', 't@example.com'); git(d, 'config', 'user.name', 'T');
  git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'docs');
  for (const [f, v] of Object.entries({ 'spec.md': SPEC, 'setup.md': '# Setup\n\nRun make.\n', ...shared })) {
    mkdirSync(path.dirname(path.join(d, 'shared', f)), { recursive: true }); writeFileSync(path.join(d, 'shared', f), v);
  }
  return d;
}
const BACKLOG = '# Finish setup\n\n# Build\n\n# Harden\n';

// ── settings ────────────────────────────────────────────────────────────────
await check('crosschecks: no settings is red, not a silent pass', () => script('crosschecks.mjs', repo({ 'harness/ops.json': { log: 'logs/ops.jsonl' } })), { code: 1, match: /no crosschecks settings/ });
await check('crosschecks: no pairs is red', () => script('crosschecks.mjs', repo({ 'harness/ops.json': { crosschecks: { pairs: [] } } })), { code: 1, match: /lists no pairs/ });

// ── pair (b): a shared docs folder against the repo's docs (real files, real git) ─
await check('crosschecks docs: the same content on both sides agrees (line endings and trailing spaces aside)', () => script('crosschecks.mjs', docsRepo({}, { shared: { 'spec.md': SPEC.replace(/\n/g, '  \r\n') } })),
  { code: 0, match: [/2 files on both sides compared/, /all 1 pair agree/] });
await check('crosschecks docs: a differing file, newer in the shared folder, says so and proposes copying it in', () => {
  const d = docsRepo({}, { shared: { 'spec.md': `${SPEC}Shipping is free over 50.\n` } }); age(d, 'shared/spec.md', 1);
  return script('crosschecks.mjs', d);
}, { code: 1, match: [/X-[0-9a-f]{8} Shared docs vs repo: docs\/spec\.md differs from the shared copy spec\.md; the shared copy is newer/, /proposed fix: copy the shared spec\.md over docs\/spec\.md and commit it/, /1 disagreement; nothing filed/] });
await check('crosschecks docs: a differing file, newer in the repo, proposes copying the repo one out', () => {
  const d = docsRepo({}, { shared: { 'spec.md': '# Checkout spec\n\nOld text.\n' } }); age(d, 'shared/spec.md', -10);
  return script('crosschecks.mjs', d);
}, { code: 1, match: [/the repo copy is newer/, /proposed fix: copy docs\/spec\.md over the shared spec\.md/] });
await check('crosschecks docs: with the shared folder as the truth, an older shared copy still wins, with a warning', () => {
  const d = docsRepo({ truth: 'shared' }, { shared: { 'spec.md': '# Checkout spec\n\nOld text.\n' } }); age(d, 'shared/spec.md', -10);
  return script('crosschecks.mjs', d);
}, { code: 1, match: /copy the shared spec\.md over docs\/spec\.md and commit it \(the shared copy is the truth here, though the repo one is newer: check what changed first\)/ });
await check('crosschecks docs: an uncommitted edit in the repo counts by its own time', () => {
  const d = docsRepo({}, { shared: { 'spec.md': `${SPEC}x\n` } }); age(d, 'shared/spec.md', -1);
  writeFileSync(path.join(d, 'docs/spec.md'), `${SPEC}y\n`); age(d, 'docs/spec.md', 0);
  return script('crosschecks.mjs', d);
}, { code: 1, match: /the repo copy is newer/ });
await check('crosschecks docs: a flat shared folder matches a nested repo file by its unique name', () => script('crosschecks.mjs', docsRepo({}, { shared: { 'setup.md': '# Setup\n\nRun make install.\n' } })),
  { code: 1, match: /docs\/guides\/setup\.md differs from the shared copy setup\.md/ });
await check('crosschecks docs: an extension filter leaves other files out', () => script('crosschecks.mjs', docsRepo({ ext: ['.txt'] }, { shared: { 'spec.md': 'different\n' } })),
  { code: 0, match: /0 files on both sides compared/ });
await check('crosschecks docs: a missing shared folder is red: not checked, not fine', () => script('crosschecks.mjs', docsRepo({ shared: 'drive/Specs' })),
  { code: 1, match: [/NOT CHECKED Shared docs vs repo: couldn't read the shared folder \(drive\/Specs\)/, /0 disagreements, 1 pair not checked/] });
await check('crosschecks docs: --file files one backlog item per finding, once, and writes neither side', async () => {
  const d = docsRepo({}, { shared: { 'spec.md': `${SPEC}Shipping is free over 50.\n` }, backlog: BACKLOG }); age(d, 'shared/spec.md', 1);
  const before = read(d, 'shared/spec.md') + read(d, 'docs/spec.md');
  const a = await script('crosschecks.mjs', d, ['--file']); const b = await script('crosschecks.mjs', d, ['--file']);
  const bl = read(d, 'backlog.md'), n = (bl.match(/^## \[ \] X-/gm) || []).length;
  const same = before === read(d, 'shared/spec.md') + read(d, 'docs/spec.md') && !git(d, 'status', '--porcelain', 'docs').trim();
  return { code: b.code, out: `${a.out}${b.out}items=${n} sidesUntouched=${same}\n${bl}` };
}, { code: 1, match: [/filed 1 under # Harden in backlog\.md, 0 already filed/, /filed 0 under # Harden in backlog\.md, 1 already filed/, /items=1 sidesUntouched=true/, /# Harden\n\n## \[ \] X-[0-9a-f]{8}\. Out of step: docs\/spec\.md differs/, /- \*\*proposed fix\*\*: copy the shared spec\.md over docs\/spec\.md and commit it\. The check never applies it/, /- \*\*source\*\*: crosschecks, \*\*ref\*\*: X-/] });
await check('crosschecks docs: a new difference in the same file is a new finding', async () => {
  const d = docsRepo({}, { shared: { 'spec.md': `${SPEC}A\n` }, backlog: BACKLOG }); age(d, 'shared/spec.md', 1);
  await script('crosschecks.mjs', d, ['--file']);
  writeFileSync(path.join(d, 'shared/spec.md'), `${SPEC}B\n`); age(d, 'shared/spec.md', 1);
  const b = await script('crosschecks.mjs', d, ['--file']);
  return { code: b.code, out: `${b.out}items=${(read(d, 'backlog.md').match(/^## \[ \] X-/gm) || []).length}` };
}, { code: 1, match: [/filed 1 under # Harden/, /items=2/] });
await check('crosschecks docs: --file with no backlog file is red and writes nothing', async () => {
  const d = docsRepo({}, { shared: { 'spec.md': 'other\n' } });
  const r = await script('crosschecks.mjs', d, ['--file']);
  return { code: r.code, out: `${r.out}backlog=${existsSync(path.join(d, 'backlog.md'))}` };
}, { code: 1, match: [/no backlog file to file them in/, /backlog=false/] });

// ── pair (a) with command sides: any tracker or host that can print JSON (no port) ─
{
  const T = [{ id: 'OPS-7', title: 'Rotate keys', state: 'done', stateName: 'Closed', url: 'https://tracker.example/OPS-7' }];
  const G = [{ id: '!31', kind: 'pr', title: 'OPS-7 rotate keys', state: 'open', url: 'https://git.example/mr/31' }];
  await check('crosschecks issues: pluggable command sides are read and compared', () => script('crosschecks.mjs', repo({
    'harness/ops.json': { crosschecks: { pairs: [{ name: 'Tracker vs code', kind: 'issues', tracker: { type: 'command', name: 'the tracker', command: 'cat t.json' }, code: { type: 'command', name: 'the code host', command: 'cat g.json' } }] } },
    't.json': T, 'g.json': G,
  })), { code: 1, match: [/OPS-7 is Closed in the tracker but its PR !31 is still open in the code host/, /proposed fix: merge or close PR !31 in the code host, or reopen OPS-7 in the tracker/] });
  await check('crosschecks issues: a side command that prints no JSON is not checked', () => script('crosschecks.mjs', repo({
    'harness/ops.json': { crosschecks: { pairs: [{ name: 'Tracker vs code', kind: 'issues', tracker: { type: 'command', command: 'echo hello' }, code: { type: 'command', command: 'cat g.json' } }] } }, 'g.json': G,
  })), { code: 1, match: /NOT CHECKED Tracker vs code: couldn't read the other side: its command did not print a JSON array/ });
}

// ── pair (a): Linear and GitHub over HTTP, a local server speaking their JSON (a local port) ─
{
  const LKEY = 'lin_api_proof', GTOK = 'ghp_proof';
  const seen = { methods: new Set(), mutation: false, linearPages: 0, ghPages: 0 };
  const gh = (n, kind) => `https://github.com/acme/shop/${kind === 'pr' ? 'pull' : 'issues'}/${n}`;
  const lin = (id, title, type, name, links = []) => ({ identifier: id, title, url: `https://linear.app/acme/issue/${id}`, updatedAt: new Date().toISOString(), state: { name, type }, attachments: { nodes: links.map((url) => ({ url })) } });
  const L1 = [lin('KIM-42', 'Totals are wrong', 'completed', 'Done'), lin('KIM-44', 'Add VAT', 'unstarted', 'Todo')];
  const L2 = [lin('KIM-45', 'Refund flow', 'started', 'In Progress', [gh(20, 'issue')]), lin('KIM-46', 'Receipts', 'completed', 'Done'), lin('KIM-47', 'Try a new PSP', 'canceled', 'Canceled')];
  const now = new Date().toISOString();
  const issue = (n, title, state, extra = {}) => ({ number: n, title, state, state_reason: state === 'closed' ? 'completed' : null, html_url: gh(n, 'issue'), body: '', updated_at: now, ...extra });
  const pr = (n, title, state, merged, ref, body = '') => ({ number: n, title, state, merged_at: merged ? now : null, html_url: gh(n, 'pr'), head: { ref }, body, updated_at: now });
  const ISSUES1 = [issue(20, 'Refunds fail for card payments', 'closed'), { ...issue(17, 'Fix totals', 'open'), html_url: gh(17, 'pr'), pull_request: { url: 'x', merged_at: null } }];
  const ISSUES2 = [issue(22, 'Unrelated question', 'open')];
  const PULLS = [pr(17, 'Fix totals', 'open', false, 'kim-42-fix-totals'), pr(19, 'KIM-44: add VAT', 'closed', true, 'vat'), pr(21, 'Receipts', 'closed', true, 'receipts', 'Closes KIM-46'), pr(23, 'KIM-47 spike', 'open', false, 'spike'), pr(24, 'KIM-420 refactor', 'open', false, 'refactor')];
  let down = false;
  const srv = createServer((q, s) => {
    seen.methods.add(q.method);
    let b = ''; q.on('data', (c) => { b += c; });
    q.on('end', () => {
      const json = (code, v, headers = {}) => { s.writeHead(code, { 'content-type': 'application/json', ...headers }); s.end(JSON.stringify(v)); };
      const u = new URL(q.url, 'http://x');
      if (u.pathname === '/linear/graphql') {
        if (q.headers.authorization !== LKEY) return json(401, { errors: [{ message: 'Authentication required' }] });
        const body = JSON.parse(b); if (/^\s*mutation/.test(body.query)) seen.mutation = true;
        seen.linearPages++;
        const second = body.variables?.after === 'c1';
        return json(200, { data: { issues: { nodes: second ? L2 : L1, pageInfo: { hasNextPage: !second, endCursor: second ? null : 'c1' } } } });
      }
      if (down) return json(503, { message: 'Service unavailable' });
      if (q.headers.authorization !== `Bearer ${GTOK}`) return json(401, { message: 'Bad credentials' });
      const self = `http://${q.headers.host}`;
      if (u.pathname === '/gh/repos/acme/shop/issues') {
        seen.ghPages++;
        return u.searchParams.get('page') === '2' ? json(200, ISSUES2) : json(200, ISSUES1, { link: `<${self}/gh/repos/acme/shop/issues?state=all&per_page=100&page=2>; rel="next", <${self}/gh/repos/acme/shop/issues?page=2>; rel="last"` });
      }
      if (u.pathname === '/gh/repos/acme/shop/pulls') { seen.ghPages++; return json(200, PULLS); }
      json(404, { message: 'Not Found' });
    });
  });
  const port = await listen(srv);
  const base = port && `http://127.0.0.1:${port}`;
  const live = (extra = {}) => repo({
    'harness/ops.json': { log: 'logs/ops.jsonl', crosschecks: { pairs: [{ name: 'Linear vs GitHub', kind: 'issues', tracker: { type: 'linear', team: 'KIM', baseUrl: `${base}/linear` }, code: { type: 'github', repo: 'acme/shop', baseUrl: `${base}/gh` } }] } },
    ...extra,
  });
  const env = { LINEAR_API_KEY: LKEY, GITHUB_TOKEN: GTOK };
  await check('crosschecks issues: Linear and GitHub read over HTTP with paging; each disagreement named, with a fix', async () => {
    if (!port) return 'skip';
    const r = await script('crosschecks.mjs', live(), [], env);
    return { code: r.code, out: `${r.out}linearPages=${seen.linearPages} ghPages=${seen.ghPages}` };
  }, { code: 1, match: [
    /Linear vs GitHub: 5 items in Linear, 7 issues and PRs in GitHub read/, // 2 issues (#20, #22; #17 in the issue list is a PR, skipped) + 5 PRs,
    /KIM-42 is Done in Linear but its PR #17 is still open in GitHub\n\s+proposed fix: merge or close PR #17 in GitHub, or reopen KIM-42 in Linear if work remains/,
    /PR #19 is merged in GitHub but KIM-44 is still Todo in Linear\n\s+proposed fix: move KIM-44 to done in Linear/,
    /issue #20 is closed in GitHub but KIM-45 is still In Progress in Linear\n\s+proposed fix: close KIM-45 in Linear, or reopen issue #20 in GitHub/,
    /KIM-47 is Canceled in Linear but its PR #23 is still open in GitHub/,
    /4 disagreements; nothing filed/, /linearPages=2 ghPages=3/,
  ], not: [/KIM-46/, /#24/, /#22/, new RegExp(LKEY), new RegExp(GTOK)] });
  await check('crosschecks issues: --file files each, deduplicated, and only reads Linear and GitHub', async () => {
    if (!port) return 'skip';
    seen.methods.clear();
    const d = live({ 'backlog.md': BACKLOG });
    const a = await script('crosschecks.mjs', d, ['--file'], env); const b = await script('crosschecks.mjs', d, ['--file'], env);
    const items = (read(d, 'backlog.md').match(/^## \[ \] X-[0-9a-f]{8}\. Out of step/gm) || []).length;
    return { code: b.code, out: `${a.out}${b.out}items=${items} methods=${[...seen.methods].sort().join(',')} mutation=${seen.mutation}` };
  }, { code: 1, match: [/filed 4 under # Harden in backlog\.md, 0 already filed/, /filed 0 under # Harden in backlog\.md, 4 already filed/, /items=4 methods=GET,POST mutation=false/] });
  await check('crosschecks issues: no LINEAR_API_KEY is red: not checked, and says which variable', () => (port ? script('crosschecks.mjs', live(), [], { GITHUB_TOKEN: GTOK }) : 'skip'),
    { code: 1, match: /NOT CHECKED Linear vs GitHub: couldn't read Linear: LINEAR_API_KEY is not set in the environment/ });
  await check('crosschecks issues: a wrong token is red: not checked, one line, not one per item', () => (port ? script('crosschecks.mjs', live(), [], { LINEAR_API_KEY: LKEY, GITHUB_TOKEN: 'ghp_wrong' }) : 'skip'),
    { code: 1, match: [/NOT CHECKED Linear vs GitHub: couldn't read GitHub: 127\.0\.0\.1:\d+ answered 401/, /0 disagreements, 1 pair not checked/], not: /ghp_wrong/ });
  await check('crosschecks issues: GitHub down is red: not checked', () => { down = true; return port ? script('crosschecks.mjs', live(), [], env) : 'skip'; },
    { code: 1, match: /couldn't read GitHub: 127\.0\.0\.1:\d+ answered 503/ });
  srv.close();
}

for (const d of made) rmSync(d, { recursive: true, force: true });
const sk = skipped ? `, ${skipped} skipped (no local port: run outside the sandbox)` : '';
console.log(bad ? `crosschecks: ${bad} of ${ran} red${sk}` : `crosschecks: all ${ran} green${sk}`);
process.exit(bad ? 1 : 0);
