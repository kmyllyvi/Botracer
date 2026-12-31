// H14 (E13-2): GitHub Issues as the backlog's home, behind H13's one door (harness/bin/backlog.mjs).
// Written test first: every test here fails until the item is built.
//
// What it pins down (backlog.md → H14, docs/connections/backlog-home.md):
//   - choices.json → "backlogHome": "github" and "backlogRepo": "owner/name" open the GitHub home; it answers
//     H13's contract (list, read, the fields, labels, confirmed, close) the way the file home does.
//   - ids are GH-<number>; pull requests are not cards; a closed-as-completed issue is done.
//   - *confirmed* is the label `confirmed`, added by a person: who and when come from the issue's timeline
//     (the `labeled` event's actor and date). A label a bot added, or one taken off again, is no confirmation.
//     The agent never adds it: no call the door makes adds that label, not even on import.
//   - `node harness/bin/backlog.mjs import` moves backlog.md's cards into Issues once, at install; after it the
//     file holds no cards, and a second run creates nothing new. It refuses while the home is still "file".
//   - the loop's dry run and the Work board show and take cards from Issues.
//   - docs/connections/github-issues.md carries the connections.json manifest (no token: gh's own sign-in)
//     and a *Finish setup* checklist; doctor.mjs runs that manifest green on a signed-in gh, red without.
//   - the Intake module has a GitHub Issues card.
//
// GitHub is a local fake `gh` (as harness/test/parts/wiring.mjs proves doctor.mjs on real child processes, no
// mocks): a small node script on PATH that keeps its issues in a JSON file. It answers REST through `gh api`
// (GitHub's real shapes: the issues list is newest first and includes pull requests) and the `gh issue`,
// `gh auth status` and `gh repo view` commands. GraphQL and --jq are not faked: they fail loudly.
// The run on a real throwaway repo is by hand: H14_GH_REPO=owner/name node --test harness/test/backlog-github.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DOORS = { harness: path.join(ROOT, 'harness/bin/backlog.mjs'), template: path.join(ROOT, 'template/harness/bin/backlog.mjs') };
const REPO = 'acme/widgets';
const CHOICES = { backlogHome: 'github', backlogRepo: REPO };

// ── the fake gh ─────────────────────────────────────────────────────────────────────────────
const FAKE = String.raw`
import { readFileSync, writeFileSync } from 'node:fs';
const F = process.env.GH_FAKE_STATE;
const s = JSON.parse(readFileSync(F, 'utf8'));
const argv = process.argv.slice(2);
s.calls.push(argv);
const save = () => writeFileSync(F, JSON.stringify(s, null, 1));
const out = (v) => { save(); process.stdout.write(typeof v === 'string' ? v + '\n' : JSON.stringify(v) + '\n'); process.exit(0); };
const fail = (m, code = 1) => { save(); process.stderr.write(m + '\n'); process.exit(code); };
const now = () => new Date().toISOString();
const issue = (n) => s.issues.find((i) => i.number === Number(n));
const api = (i) => ({ number: i.number, title: i.title, body: i.body || '', state: i.state, state_reason: i.state_reason || null,
  labels: i.labels.map((name) => ({ name })), assignees: (i.assignees || []).map((login) => ({ login, type: 'User' })),
  assignee: i.assignees?.[0] ? { login: i.assignees[0], type: 'User' } : null, milestone: i.milestone ? { title: i.milestone } : null,
  html_url: 'https://github.com/' + s.repo + '/' + (i.pull_request ? 'pull' : 'issues') + '/' + i.number, user: { login: i.author || 'kimmo', type: 'User' },
  created_at: i.created_at || '2026-12-01T09:00:00Z', ...(i.pull_request ? { pull_request: { url: 'x' } } : {}) });
function addLabel(i, name) {
  if (i.labels.includes(name)) return;
  i.labels.push(name); s.added.push({ number: i.number, label: name });
  (i.timeline ||= []).push({ event: 'labeled', label: { name }, actor: { login: s.me, type: 'User' }, created_at: now() });
}
function dropLabel(i, name) {
  if (!i.labels.includes(name)) return;
  i.labels = i.labels.filter((l) => l !== name);
  (i.timeline ||= []).push({ event: 'unlabeled', label: { name }, actor: { login: s.me, type: 'User' }, created_at: now() });
}
function create({ title, body = '', labels = [], assignees = [] }) {
  const i = { number: Math.max(0, ...s.issues.map((x) => x.number)) + 1, title, body, state: 'open', labels: [], assignees, timeline: [], author: s.me, created_at: now(), fresh: true };
  s.issues.push(i); for (const l of labels) addLabel(i, l); return i;
}
function close(i, reason) { i.state = 'closed'; i.state_reason = reason || 'completed'; (i.timeline ||= []).push({ event: 'closed', actor: { login: s.me, type: 'User' }, created_at: now() }); }

if (argv[0] === '--version') out('gh version 2.63.0 (fake)');
if (argv[0] === 'auth' && argv[1] === 'status') { if (s.loggedOut) fail('You are not logged into any GitHub hosts. To log in, run: gh auth login'); out('github.com\n  Logged in to github.com account ' + s.me); }
if (s.loggedOut) fail('To get started with GitHub CLI, please run:  gh auth login', 4);
if (argv[0] === 'repo' && argv[1] === 'view') {
  const r = argv.slice(2).find((a) => !a.startsWith('-') && a.includes('/'));
  if (r && r !== s.repo) fail('GraphQL: Could not resolve to a Repository with the name \'' + r + '\'.');
  out({ nameWithOwner: s.repo, name: s.repo.split('/')[1], owner: { login: s.repo.split('/')[0] }, hasIssuesEnabled: true });
}

if (argv[0] === 'api') {
  let method = null, ep = null, input = null, slurp = false; const fields = {};
  for (let k = 1; k < argv.length; k++) {
    const a = argv[k];
    if (a === '-X' || a === '--method') method = argv[++k].toUpperCase();
    else if (a === '--paginate') {}
    else if (a === '--slurp') slurp = true;
    else if (a === '-H' || a === '--header') k++;
    else if (a === '-q' || a === '--jq' || a === '-t' || a === '--template') fail('fake gh: ' + a + ' is not faked; parse the JSON in node');
    else if (a === '-f' || a === '-F' || a === '--field' || a === '--raw-field') {
      const kv = argv[++k]; const at = kv.indexOf('='); let key = kv.slice(0, at), v = kv.slice(at + 1);
      if (a === '-F' || a === '--field') v = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? Number(v) : v;
      if (key.endsWith('[]')) (fields[key.slice(0, -2)] ||= []).push(v); else fields[key] = v;
    } else if (a === '--input') input = argv[++k];
    else if (!a.startsWith('-')) ep = a;
  }
  if (!method) method = Object.keys(fields).length || input ? 'POST' : 'GET';
  const body = input ? JSON.parse(readFileSync(input === '-' ? 0 : input, 'utf8')) : fields;
  const [p, q = ''] = String(ep || '').replace(/^\//, '').split('?');
  const query = Object.fromEntries(new URLSearchParams(q));
  const page = (v) => out(slurp ? [v] : v);
  s.requests.push({ method, path: p, body });
  if (p === 'graphql') fail('fake gh: graphql is not faked; use REST');
  if (p === 'user') out({ login: s.me, type: 'User' });
  const m = p.match(/^repos\/([^/]+\/[^/]+)(?:\/(.*))?$/);
  if (!m || m[1] !== s.repo) fail('gh: Not Found (HTTP 404)');
  const rest = m[2] || '';
  if (!rest) out({ full_name: s.repo, name: s.repo.split('/')[1], owner: { login: s.repo.split('/')[0] }, has_issues: true });
  if (rest === 'issues' && method === 'GET') {
    const st = query.state || 'open';
    // listLag: as on real GitHub, a just-created issue is missing from the list for a while (seen in the by-hand run, 2026-12-16)
    page(s.issues.filter((i) => (st === 'all' || i.state === st) && !(s.listLag && i.fresh)).sort((a, b) => b.number - a.number).map(api));
  }
  if (rest === 'issues' && method === 'POST') out(api(create(body)));
  if (rest === 'labels' && method === 'GET') page((s.labels || []).map((name) => ({ name })));
  if (rest === 'labels' && method === 'POST') { (s.labels ||= []).push(body.name); out({ name: body.name }); }
  if (rest === 'milestones') { if (method === 'GET') page((s.milestones || []).map((title, k) => ({ number: k + 1, title }))); (s.milestones ||= []).push(body.title); out({ number: s.milestones.length, title: body.title }); }
  let n = rest.match(/^issues\/(\d+)$/);
  if (n) {
    const i = issue(n[1]); if (!i) fail('gh: Not Found (HTTP 404)');
    if (method === 'GET') out(api(i));
    if (method === 'PATCH') {
      if (body.title !== undefined) i.title = body.title;
      if (body.body !== undefined) i.body = body.body;
      if (body.assignees) i.assignees = body.assignees;
      if (body.labels) { const want = body.labels.map((l) => (typeof l === 'string' ? l : l.name)); for (const l of [...i.labels]) if (!want.includes(l)) dropLabel(i, l); for (const l of want) addLabel(i, l); }
      if (body.state === 'closed' && i.state !== 'closed') close(i, body.state_reason);
      if (body.state === 'open') { i.state = 'open'; i.state_reason = 'reopened'; }
      out(api(i));
    }
  }
  n = rest.match(/^issues\/(\d+)\/(timeline|events)$/);
  if (n) { const i = issue(n[1]); if (!i) fail('gh: Not Found (HTTP 404)'); page(i.timeline || []); }
  n = rest.match(/^issues\/(\d+)\/comments$/);
  if (n) { const i = issue(n[1]); if (!i) fail('gh: Not Found (HTTP 404)'); if (method === 'GET') page(i.comments || []); (i.comments ||= []).push({ body: body.body, user: { login: s.me } }); out({ body: body.body }); }
  n = rest.match(/^issues\/(\d+)\/labels$/);
  if (n && method === 'POST') { const i = issue(n[1]); for (const l of body.labels || []) addLabel(i, typeof l === 'string' ? l : l.name); out(i.labels.map((name) => ({ name }))); }
  n = rest.match(/^issues\/(\d+)\/labels\/(.+)$/);
  if (n && method === 'DELETE') { const i = issue(n[1]); dropLabel(i, decodeURIComponent(n[2])); out([]); }
  fail('gh: Not Found (HTTP 404) [fake: ' + method + ' ' + p + ']');
}

if (argv[0] === 'issue') {
  const sub = argv[1]; const o = { label: [], addLabel: [], removeLabel: [], assignee: [] }; const pos = [];
  for (let k = 2; k < argv.length; k++) {
    const a = argv[k], v = () => argv[++k];
    if (a === '-R' || a === '--repo') o.repo = v();
    else if (a === '-s' || a === '--state') o.state = v();
    else if (a === '--json') o.json = v().split(',');
    else if (a === '-L' || a === '--limit') o.limit = Number(v());
    else if (a === '-t' || a === '--title') o.title = v();
    else if (a === '-b' || a === '--body') o.body = v();
    else if (a === '-F' || a === '--body-file') { const f = v(); o.body = readFileSync(f === '-' ? 0 : f, 'utf8'); }
    else if (a === '-l' || a === '--label') o.label.push(...v().split(','));
    else if (a === '--add-label') o.addLabel.push(...v().split(','));
    else if (a === '--remove-label') o.removeLabel.push(...v().split(','));
    else if (a === '-a' || a === '--assignee') o.assignee.push(...v().split(','));
    else if (a === '-r' || a === '--reason') o.reason = v();
    else if (a === '-q' || a === '--jq' || a === '-t' || a === '--template') fail('fake gh: ' + a + ' is not faked');
    else if (!a.startsWith('-')) pos.push(a);
  }
  if (o.repo && o.repo !== s.repo) fail('GraphQL: Could not resolve to a Repository with the name \'' + o.repo + '\'.');
  const shape = (i) => {
    const all = { number: i.number, title: i.title, body: i.body || '', state: i.state.toUpperCase(), stateReason: (i.state_reason || '').toUpperCase().replace(/ /g, '_'),
      closed: i.state === 'closed', labels: i.labels.map((name) => ({ name })), assignees: (i.assignees || []).map((login) => ({ login })),
      milestone: i.milestone ? { title: i.milestone } : null, url: 'https://github.com/' + s.repo + '/issues/' + i.number, createdAt: i.created_at || '2026-12-01T09:00:00Z' };
    return o.json ? Object.fromEntries(o.json.map((f) => [f, all[f]])) : all;
  };
  const ref = () => { const x = issue(String(pos[0]).replace(/^.*\//, '').replace(/^#/, '')); if (!x || x.pull_request) fail('GraphQL: Could not resolve to an issue with the number of ' + pos[0] + '.'); return x; };
  if (sub === 'list') {
    const st = o.state || 'open';
    out(s.issues.filter((i) => !i.pull_request && (st === 'all' || i.state === st)).sort((a, b) => b.number - a.number).slice(0, o.limit || 30).map(shape));
  }
  if (sub === 'view') out(shape(ref()));
  if (sub === 'create') { const i = create({ title: o.title, body: o.body || '', labels: o.label, assignees: o.assignee }); out('https://github.com/' + s.repo + '/issues/' + i.number); }
  if (sub === 'close') { const i = ref(); close(i, /not.planned/i.test(o.reason || '') ? 'not_planned' : 'completed'); out('Closed issue #' + i.number); }
  if (sub === 'reopen') { const i = ref(); i.state = 'open'; i.state_reason = 'reopened'; out('Reopened issue #' + i.number); }
  if (sub === 'edit') {
    const i = ref(); if (o.title) i.title = o.title; if (o.body !== undefined) i.body = o.body;
    for (const l of o.addLabel) addLabel(i, l); for (const l of o.removeLabel) dropLabel(i, l); out('https://github.com/' + s.repo + '/issues/' + i.number);
  }
}
fail('fake gh: not faked: gh ' + argv.join(' '));
`;

const by = (login, type = 'User') => ({ login, type });
const lab = (name, actor, day, event = 'labeled') => ({ event, label: { name }, actor: actor, created_at: `2026-12-${day}T10:00:00Z` });
const BODY1 = 'Card payments at the till.\n\n## Done when\nit works\n\n## Acceptance criteria\n1. one\n2. two\n\n## Test plan\nrun it\n\nwho: a session\n';
// The repo's issues, as GitHub has them.
const ISSUES = () => [
  { number: 1, title: 'Pay by card', body: BODY1, state: 'open', labels: ['confirmed', 'epic:E13', 'sprint:12'], timeline: [lab('confirmed', by('kimmo'), 10)] },
  { number: 2, title: 'Ask the owner first', body: 'Not shaped yet.\n', state: 'open', labels: ['needs-human'], assignees: ['kimmo'], timeline: [] },
  { number: 3, title: 'Waits on two', body: 'who: a session\n\nBlocked by #2\n', state: 'open', labels: ['confirmed'], timeline: [lab('confirmed', by('kimmo'), 10)] },
  { number: 4, title: 'A bot said so', body: 'who: a session\n', state: 'open', labels: ['confirmed'], timeline: [lab('confirmed', by('botracer-bot', 'Bot'), 10)] },
  { number: 5, title: 'Taken back', body: 'who: a session\n', state: 'open', labels: [], timeline: [lab('confirmed', by('kimmo'), 9), lab('confirmed', by('kimmo'), 10, 'unlabeled')] },
  { number: 6, title: 'A pull request, not a card', body: '', state: 'open', labels: [], pull_request: true, timeline: [] },
  { number: 7, title: 'Done one', body: 'who: a session\n', state: 'closed', state_reason: 'completed', labels: [], timeline: [] },
];

function fakeGh(issues = ISSUES(), extra = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'h14-gh-'));
  const bin = path.join(d, 'bin'); mkdirSync(bin);
  writeFileSync(path.join(d, 'fake.mjs'), FAKE);
  writeFileSync(path.join(bin, 'gh'), `#!/bin/sh\nexec "${process.execPath}" "${path.join(d, 'fake.mjs')}" "$@"\n`);
  chmodSync(path.join(bin, 'gh'), 0o755);
  const state = path.join(d, 'state.json');
  writeFileSync(state, JSON.stringify({ repo: REPO, me: 'botracer-agent', issues, labels: [], calls: [], requests: [], added: [], ...extra }));
  const env = { PATH: `${bin}${path.delimiter}${process.env.PATH}`, GH_FAKE_STATE: state, GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1' };
  return { bin, env, read: () => JSON.parse(readFileSync(state, 'utf8')), set: (patch) => writeFileSync(state, JSON.stringify({ ...JSON.parse(readFileSync(state, 'utf8')), ...patch })) };
}
// The door runs gh in this process: point PATH at the fake for the length of fn.
async function withFake(gh, fn) {
  const keep = { PATH: process.env.PATH, GH_FAKE_STATE: process.env.GH_FAKE_STATE };
  Object.assign(process.env, gh.env);
  try { return await fn(); } finally { for (const [k, v] of Object.entries(keep)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }
}
function repo(choices = CHOICES, files = {}) {
  const d = mkdtempSync(path.join(tmpdir(), 'h14-repo-'));
  mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
  writeFileSync(path.join(d, 'harness/choices.json'), JSON.stringify(choices));
  for (const [f, v] of Object.entries(files)) { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), v); }
  return d;
}
const door = (which = 'template') => import(pathToFileURL(DOORS[which]).href);
const neverConfirmed = (gh) => assert.deepEqual(gh.read().added.filter((a) => a.label === 'confirmed'), [], 'the agent added the confirmed label: only a person adds it');

// ── H13's contract, against GitHub Issues ───────────────────────────────────────────────────
for (const which of Object.keys(DOORS)) {
  test(`${which} door: the GitHub home answers H13's contract (list, read, fields, labels, confirmed)`, async () => {
    const { open, blockersOf } = await door(which);
    const gh = fakeGh();
    await withFake(gh, () => {
      const bl = open(repo());
      assert.equal(bl.home, 'github');
      assert.match(bl.where, /acme\/widgets/);
      const items = bl.list();
      assert.deepEqual(items.map((i) => [i.id, i.done]), [['GH-1', false], ['GH-2', false], ['GH-3', false], ['GH-4', false], ['GH-5', false], ['GH-7', true]],
        'every issue, open and done, by number; a pull request is no card');
      const a = bl.read('GH-1');
      assert.equal(a.title, 'Pay by card');
      assert.deepEqual([a.epic, a.doneWhen, a.who, a.confirmed], ['E13', 'it works', 'a session', { by: 'kimmo', on: '2026-12-10' }]);
      assert.match(a.acceptance, /1\. one\n2\. two/);
      assert.equal(a.testPlan, 'run it');
      const b = bl.read('GH-2');
      assert.ok(b.labels.includes('needs-human'));
      assert.equal(b.who, 'kimmo', 'no who: line: the assignee is who');
      assert.equal(b.confirmed, null);
      assert.equal(bl.read('GH-4').confirmed, null, 'a confirmed label a bot added is no confirmation');
      assert.equal(bl.read('GH-5').confirmed, null, 'a confirmed label taken off again is no confirmation');
      assert.equal(bl.read('GH-7').done, true);
      assert.equal(bl.read('GH-6'), null);
      assert.equal(bl.read('GH-99'), null);
      assert.deepEqual(blockersOf(items).get('GH-3'), ['GH-2'], '"Blocked by #2" in the body is a blocker');
    });
    neverConfirmed(gh);
  });

  test(`${which} door: close on GitHub is closed as completed, once`, async () => {
    const { open } = await door(which);
    const gh = fakeGh();
    await withFake(gh, () => {
      const bl = open(repo());
      assert.equal(bl.close('GH-1'), true);
      const i = gh.read().issues.find((x) => x.number === 1);
      assert.deepEqual([i.state, i.state_reason], ['closed', 'completed']);
      assert.equal(bl.read('GH-1').done, true);
      assert.equal(bl.close('GH-1'), false, 'closing a done card again changes nothing');
      assert.equal(bl.close('GH-99'), false);
    });
    neverConfirmed(gh);
  });
  // The by-hand run on a real repo (2026-12-16): GitHub's issue list lags a new issue by seconds, so read() after
  // create() found nothing and close() did nothing. A card the list lacks is read from the issue itself.
  test(`${which} door: a card just created reads and closes, though the list lags behind`, async () => {
    const { open } = await door(which);
    const gh = fakeGh(ISSUES(), { listLag: true });
    await withFake(gh, () => {
      const bl = open(repo());
      const id = bl.create({ title: 'Fresh', body: 'x', labels: ['confirmed'] });
      assert.ok(!bl.list().some((i) => i.id === id), 'the fake list lags, as GitHub\'s does');
      const made = bl.read(id);
      assert.ok(made && !made.done && made.title === 'Fresh', 'read finds the new issue');
      assert.equal(made.confirmed, null);
      assert.equal(bl.close(id), true);
      assert.deepEqual([gh.read().issues.find((x) => x.number === made.number).state_reason], ['completed']);
      assert.equal(bl.read('GH-6'), null, 'a pull request is still no card');
      assert.equal(bl.read('GH-99'), null, 'no such issue is still null');
    });
    neverConfirmed(gh);
  });
}

test('the GitHub home says plainly when gh is not signed in or the repo is wrong', async () => {
  const { open } = await door();
  const out = fakeGh(ISSUES(), { loggedOut: true });
  await withFake(out, () => assert.throws(() => open(repo()).list(), /gh auth login|not (signed|logged) in/i));
  const gh = fakeGh();
  await withFake(gh, () => assert.throws(() => open(repo({ backlogHome: 'github', backlogRepo: 'acme/nope' })).list(), /acme\/nope/));
});

// ── the one-way import at install ───────────────────────────────────────────────────────────
const CARDS = `# Build
## [ ] A1. (E13-1) Pay by card \`needs-human\`
- **done when**: it works
- **who**: a session
- **confirmed**: Kimmo, 2026-12-08 ("ok")
### [ ] A2. Child card
- **who**: a session
## [x] A3. Done one
- **who**: a session
`;
const run = (d, a, env) => spawnSync(process.execPath, a, { cwd: d, encoding: 'utf8', env: { ...process.env, ...env }, timeout: 60000 });

test('import moves backlog.md cards into Issues once; the file keeps none; a second run adds nothing', async () => {
  const gh = fakeGh([]);
  const d = repo(CHOICES, { 'backlog.md': CARDS });
  copyFileSync(DOORS.template, path.join(d, 'harness/bin/backlog.mjs'));
  const r = run(d, ['harness/bin/backlog.mjs', 'import'], gh.env);
  assert.equal(r.status, 0, `import failed: ${r.stdout}${r.stderr}`);
  const made = gh.read().issues;
  assert.equal(made.length, 3, 'one issue per card, the child card too');
  const find = (t) => made.find((i) => i.title.includes(t));
  const a1 = find('Pay by card'), a2 = find('Child card'), a3 = find('Done one');
  assert.ok(a1 && a2 && a3, `titles: ${made.map((i) => i.title).join(' | ')}`);
  assert.match(`${a1.title}\n${a1.body}`, /\bA1\b/, 'the old id stays findable');
  assert.ok(a1.labels.includes('needs-human'));
  assert.match(a1.body, /## Done when\s+it works/);
  assert.equal(a1.state, 'open');
  assert.deepEqual([a3.state, a3.state_reason], ['closed', 'completed']);
  neverConfirmed(gh);   // a backlog.md confirmation isn't carried over as the label: a person adds it in Issues
  const { parse, open } = await door();
  const left = existsSync(path.join(d, 'backlog.md')) ? parse(readFileSync(path.join(d, 'backlog.md'), 'utf8')).items : [];
  assert.deepEqual(left.map((i) => i.id), [], 'after the import the file holds no cards');
  const again = run(d, ['harness/bin/backlog.mjs', 'import'], gh.env);
  assert.equal(again.status, 0, `${again.stdout}${again.stderr}`);
  assert.equal(gh.read().issues.length, 3, 'a second import creates nothing');
  await withFake(gh, () => assert.equal(open(d).list().length, 3));
});

test('import refuses while the home is still the file, and touches nothing', () => {
  const gh = fakeGh([]);
  const d = repo({ backlogHome: 'file' }, { 'backlog.md': CARDS });
  copyFileSync(DOORS.template, path.join(d, 'harness/bin/backlog.mjs'));
  const r = run(d, ['harness/bin/backlog.mjs', 'import'], gh.env);
  assert.notEqual(r.status, 0);
  assert.match(`${r.stdout}${r.stderr}`, /backlogHome|github/i);
  assert.equal(gh.read().issues.length, 0);
  assert.equal(readFileSync(path.join(d, 'backlog.md'), 'utf8'), CARDS);
});

// ── the loop takes cards from Issues ───────────────────────────────────────────────────────
test('the loop picks a confirmed issue and skips the rest with the reason', () => {
  const gh = fakeGh();
  const d = repo(CHOICES, { 'harness/bin/cases.mjs': "export const CONFIRMERS = ['Kimmo'];\n" });
  for (const f of ['loop.mjs', 'backlog.mjs']) copyFileSync(path.join(ROOT, 'template/harness/bin', f), path.join(d, 'harness/bin', f));
  spawnSync('git', ['init', '-q'], { cwd: d });
  const r = run(d, ['harness/bin/loop.mjs'], gh.env);
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
  const out = r.stdout;
  assert.match(out, /^pick GH-1: Pay by card$/m);
  assert.match(out, /^skip GH-2: .*not confirmed/m);
  assert.match(out, /^skip GH-3: .*blocked by GH-2/m);
  assert.match(out, /^skip GH-4: .*not confirmed/m, 'a bot\'s label is no confirmation');
  assert.match(out, /^skip GH-5: .*not confirmed/m);
  assert.doesNotMatch(out, /GH-6|GH-7/, 'no pull request, no done card');
  neverConfirmed(gh);
});

// ── the Work board shows cards from Issues ─────────────────────────────────────────────────
test('the Work board reads its cards from Issues, not backlog.md', async () => {
  const gh = fakeGh();
  const d = repo(CHOICES, { 'harness/bin/loop.mjs': "console.log('pick GH-1: Pay by card\\nskip GH-2: nice-to-have: not confirmed');\n" });
  const git = (...a) => spawnSync('git', a, { cwd: d, encoding: 'utf8' });
  git('init', '-q', '-b', 'main'); git('config', 'user.email', 'fixture@example.invalid'); git('config', 'user.name', 'fixture'); git('config', 'commit.gpgsign', 'false');
  git('add', 'harness/choices.json', 'harness/bin/loop.mjs'); git('commit', '-q', '--no-verify', '-m', 'fixture');
  process.env.BOTRACER_APP_HOME = mkdtempSync(path.join(tmpdir(), 'h14-app-'));   // no builds of the real app leak in
  const b = await withFake(gh, async () => (await import(pathToFileURL(path.join(ROOT, 'plugin/app/work.mjs')).href)).board({ path: d }));
  assert.equal(b.ok, true, b.error);
  const ids = (col) => b.columns[col].map((c) => c.id);
  assert.deepEqual(ids('backlog').sort(), ['GH-1', 'GH-2', 'GH-3', 'GH-4', 'GH-5']);
  assert.deepEqual(ids('done'), ['GH-7']);
  const one = b.columns.backlog.find((c) => c.id === 'GH-1');
  assert.equal(one.title, 'Pay by card');
  assert.equal(one.pick, true);
});

test('editing an open card on a GitHub Issues home is refused plainly and sends nothing to GitHub (H66)', async () => {
  const gh = fakeGh();
  const d = repo(CHOICES);
  process.env.BOTRACER_APP_HOME = mkdtempSync(path.join(tmpdir(), 'h66-app-'));
  const before = gh.read().calls.length;
  const r = await withFake(gh, async () => (await import(pathToFileURL(path.join(ROOT, 'plugin/app/work.mjs')).href)).editCard({ path: d, id: 'GH-1', field: 'description', value: 'new words', was: '' }));
  assert.equal(r.ok, false);
  assert.match(r.error, /GitHub/);
  const patches = gh.read().calls.slice(before).filter((a) => a.includes('PATCH'));
  assert.deepEqual(patches, [], 'no PATCH reached GitHub');
});

// ── manifest, doctor check, Finish setup, Intake card ───────────────────────────────────────
const DOC = path.join(ROOT, 'docs/connections/github-issues.md');
function manifest() {
  assert.ok(existsSync(DOC), 'docs/connections/github-issues.md is missing');
  const m = readFileSync(DOC, 'utf8').match(/```json\n([\s\S]*?)\n```/);
  assert.ok(m, 'the doc carries the connections.json entry as a ```json block');
  return JSON.parse(m[1]);
}

test('the GitHub Issues doc has the connections.json manifest and a Finish setup checklist', () => {
  const c = manifest();
  assert.ok(c.name && c.owner && c.kind, 'name, kind and owner');
  assert.deepEqual(c.secrets || [], [], 'no token: gh\'s own sign-in is the key');
  assert.match(c.health?.command || '', /\bgh\b|backlog\.mjs/);
  assert.ok(c.canary, 'a canary: one small real call');
  assert.ok(Array.isArray(c.setup) && c.setup.length, 'setup steps for a person');
  const t = readFileSync(DOC, 'utf8');
  const fin = t.split(/^## /m).find((s) => /^Finish setup/i.test(s));
  assert.ok(fin, 'a "## Finish setup" section');
  const boxes = fin.split('\n').filter((l) => /^- \[ \] /.test(l));
  assert.ok(boxes.length >= 3, 'a checklist a person ticks');
  assert.match(fin, /gh auth login/);
  assert.match(fin, /confirmed/, 'says a person adds the confirmed label');
  assert.match(fin, /import/, 'says when the one-way import runs');
});

test('doctor runs the GitHub Issues manifest green on a signed-in gh, red without', () => {
  const c = manifest();
  const d = repo(CHOICES, { 'harness/connections.json': JSON.stringify({ version: 1, connections: [c] }) });
  for (const f of ['doctor.mjs', 'backlog.mjs']) copyFileSync(path.join(ROOT, 'template/harness/bin', f), path.join(d, 'harness/bin', f));
  const gh = fakeGh();
  const env = { ...gh.env, OPS_LOG: '', ALERT_WEBHOOK: '' };
  const canary = run(d, ['harness/bin/doctor.mjs', '--canary'], env);
  assert.equal(canary.status, 0, `canary: ${canary.stdout}${canary.stderr}`);
  const ok = run(d, ['harness/bin/doctor.mjs'], env);
  assert.equal(ok.status, 0, `doctor: ${ok.stdout}${ok.stderr}`);
  assert.match(ok.stdout, /kpi connections-healthy 1\/1/);
  gh.set({ loggedOut: true });
  const bad = run(d, ['harness/bin/doctor.mjs'], env);
  assert.notEqual(bad.status, 0);
  assert.match(`${bad.stdout}${bad.stderr}`, /FAILING/);
  neverConfirmed(gh);
});

test('the Intake module has a GitHub Issues card', () => {
  const mod = JSON.parse(readFileSync(path.join(ROOT, 'plugin/modules/intake/module.json'), 'utf8'));
  const card = mod.cards.find((c) => c.id === 'github-issues');
  assert.ok(card, 'a card with id github-issues');
  assert.equal(card.kind, 'connector');
  assert.equal(card.phase, 'INTENT');
  assert.match(card.sentence, /GitHub Issues/);
  assert.ok((card.needs || []).includes('backlog'));
});

// ── once by hand, on a real throwaway repo ─────────────────────────────────────────────────
test('the GitHub home reads a real throwaway repo (by hand)', { skip: !process.env.H14_GH_REPO && 'by hand: H14_GH_REPO=owner/name with gh signed in' }, async () => {
  const { open } = await door();
  const bl = open(repo({ backlogHome: 'github', backlogRepo: process.env.H14_GH_REPO }));
  const items = bl.list();
  assert.ok(items.every((i) => /^GH-\d+$/.test(i.id)));
  for (const i of items.slice(0, 3)) assert.equal(bl.read(i.id).id, i.id);
});
