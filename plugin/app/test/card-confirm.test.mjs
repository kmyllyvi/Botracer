// Confirm on a card that waits only on a yes (Kimmo, 2026-12-27: "If a ticket is ready-but-not-confirmed-by-human
// I'd expect 'Confirm' button which makes the ticket ready"). confirmCard writes the confirmed line in git and the
// loop then picks the card; the page says the reason in plain words and offers Confirm only for that reason.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const base = mkdtempSync(path.join(tmpdir(), 'botracer-card-confirm-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');

const BACKLOG = `# Backlog

# Harden

## [ ] H1. Log slow requests
- **who**: a session

## [ ] H2. Rotate the slow log
- **who**: a person
`;
let n = 0;
function gym() {
  const g = practiceRepo(path.join(base, 'work'), `gym${++n}`);
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  writeFileSync(path.join(g.d, 'backlog.md'), BACKLOG);
  sh('config', 'user.name', 'Robin Keller');
  sh('commit', '-qam', 'fixture'); sh('push', '-q', 'origin', 'main');
  return { ...g, sh };
}
const loop = (d) => spawnSync(process.execPath, ['harness/bin/loop.mjs'], { cwd: d, encoding: 'utf8' }).stdout;

test('Confirm writes the confirmed line in git and the loop then takes the card', async () => {
  const g = gym();
  assert.match(loop(g.d), /^skip H1: .*not confirmed/m);
  const r = await W.confirmCard({ path: g.d, id: 'H1' });
  assert.equal(r.ok, true, r.error);
  assert.match(readFileSync(path.join(g.d, 'backlog.md'), 'utf8'), /H1\. Log slow requests\n(- .*\n)*- \*\*confirmed\*\*: Robin Keller, \d{4}-\d\d-\d\d/);
  assert.match(g.sh('log', '-1', '--format=%s').stdout, /backlog: H1 confirmed/);
  assert.match(loop(g.d), /^pick H1:/m);
  assert.equal((await W.confirmCard({ path: g.d, id: 'H9' })).ok, false);
});

test('a git name the loop would not count is refused, and nothing is written', async () => {
  const g = gym();
  g.sh('config', 'user.name', 'rkeller');
  const before = readFileSync(path.join(g.d, 'backlog.md'), 'utf8');
  const r = await W.confirmCard({ path: g.d, id: 'H1' });
  assert.equal(r.ok, false);
  assert.match(r.error, /can confirm/);
  assert.equal(readFileSync(path.join(g.d, 'backlog.md'), 'utf8'), before);
});

test('a card confirmed or cancelled since the page read it is refused, and its line kept', async () => {
  const g = gym();
  const f = path.join(g.d, 'backlog.md');
  writeFileSync(f, readFileSync(f, 'utf8').replace('- **who**: a session\n', '- **who**: a session\n- **confirmed**: PM agent, 2026-12-20 (toward I1)\n').replace('- **who**: a person\n', '- **who**: a person\n- **cancelled**: Robin Keller, 2026-12-20\n'));
  g.sh('commit', '-qam', 'changed under the page');
  const before = readFileSync(f, 'utf8');
  assert.match((await W.confirmCard({ path: g.d, id: 'H1' })).error, /already has a confirmed line/);
  assert.match((await W.confirmCard({ path: g.d, id: 'H2' })).error, /cancelled/);
  assert.equal(readFileSync(f, 'utf8'), before);
});

test("at level 2 the board's split reason still gets plain words and Confirm", async () => {
  const g = gym();
  writeFileSync(path.join(g.d, 'harness/autonomy.json'), JSON.stringify({ level: 2 }));
  g.sh('add', 'harness/autonomy.json'); g.sh('commit', '-qm', 'level 2');
  g.sh('push', '-q', 'origin', 'main');   // H104: the cards and settings are judged where builds start, the remote's base
  const it =(await W.items({ path: g.d })).items?.find((i) => i.id === 'H1') || (await W.items({ path: g.d })).find?.((i) => i.id === 'H1');
  const html = readFileSync(path.join(ROOT, 'plugin/app/index.html'), 'utf8');
  const { plainReasons, onlyConfirm } = new Function(`${html.slice(html.indexOf('const NOTCONF'), html.indexOf('function refinePanel'))}; return { plainReasons, onlyConfirm };`)();
  assert.ok(it.reasons.length >= 2, `the board splits the loop's line: ${JSON.stringify(it.reasons)}`);
  assert.equal(onlyConfirm(it.reasons), true, JSON.stringify(it.reasons));
  assert.match(plainReasons(it.reasons), /^not confirmed yet; it names none of your goals/);
});

// H104 judges the cards where builds start (the remote's base), and Confirm commits in the folder. So Confirm sends
// its line there itself (Kimmo, 2026-12-27: "Confirm sends it itself"), where that is plainly safe: the folder is on
// that base and this commit is the only one the remote lacks. Otherwise nothing is pushed and the card says where it stands.
const onRemote = (g) => spawnSync('git', ['-C', g.remote, 'log', '-1', '--format=%s', 'main'], { encoding: 'utf8' }).stdout.trim();
const card = async (g, id = 'H1') => { const b = await W.board({ path: g.d }); assert.equal(b.ok, true, b.error); return b.columns.backlog.find((c) => c.id === id); };
const page = () => { const html = readFileSync(path.join(ROOT, 'plugin/app/index.html'), 'utf8'); return new Function(`${html.slice(html.indexOf('const NOTCONF'), html.indexOf('function refinePanel'))}; return { plainReasons, onlyConfirm };`)(); };

test('Confirm sends its line to the base builds start from, and the card is Ready on the board', async () => {
  const g = gym();
  const r = await W.confirmCard({ path: g.d, id: 'H1' });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.sent, 'main', JSON.stringify(r));
  assert.equal(r.note, undefined);
  assert.match(onRemote(g), /backlog: H1 confirmed/);
  assert.equal((await card(g)).pick, true);
});

test('with other commits here not pushed, Confirm pushes none of them, and the card says it is confirmed here only', async () => {
  const g = gym();
  writeFileSync(path.join(g.d, 'notes.md'), 'mine, not pushed\n');
  g.sh('add', 'notes.md'); g.sh('commit', '-qm', 'my own work');
  const before = onRemote(g);
  const r = await W.confirmCard({ path: g.d, id: 'H1' });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.sent, undefined);
  assert.match(r.note, /^Confirmed here, but not sent: main here and on origin differ by more than this/);
  assert.equal(onRemote(g), before, 'nothing was pushed');
  const { plainReasons, onlyConfirm } = page();
  let c = await card(g);
  assert.equal(c.pick, false);
  assert.deepEqual(c.reasons, ['confirmed here, not on main yet']);
  assert.equal(onlyConfirm(c.reasons), false, 'no second Confirm');
  assert.equal(plainReasons(c.reasons), 'confirmed on this Mac but not on main yet; Build can take it once this is on main');
  assert.doesNotMatch(JSON.stringify((await card(g, 'H2')).reasons), /confirmed here/);   // a card nobody confirmed keeps its own reason
  g.sh('push', '-q', 'origin', 'main');
  c = await card(g);
  assert.equal(c.pick, true, JSON.stringify(c.reasons));
});

test('on another branch Confirm pushes nothing and says where builds start', async () => {
  const g = gym();
  g.sh('checkout', '-q', '-b', 'fix/side');
  const before = onRemote(g);
  const r = await W.confirmCard({ path: g.d, id: 'H1' });
  assert.equal(r.ok, true, r.error);
  assert.match(r.note, /^Confirmed here, on fix\/side\. Builds start from main, so the card is ready once this is on main\./);
  assert.equal(onRemote(g), before);
  assert.equal(spawnSync('git', ['-C', g.remote, 'branch', '--list', 'fix/side'], { encoding: 'utf8' }).stdout.trim(), '', 'the side branch was not pushed either');
  const c = await card(g);
  assert.deepEqual(c.reasons, ['confirmed here, not on main yet']);
  // The card's own words hold on a side branch too: pushing fix/side would not put the line on main (review of #125).
  assert.doesNotMatch(page().plainReasons(c.reasons), /push it/);
  assert.match(page().plainReasons(c.reasons), /Build can take it once this is on main$/);
});

test('a push the remote refuses leaves the card confirmed here, with the reason', async () => {
  const g = gym();
  const hook = path.join(g.remote, 'hooks', 'pre-receive');
  mkdirSync(path.dirname(hook), { recursive: true });
  writeFileSync(hook, '#!/bin/sh\necho "protected branch: use a pull request" >&2\nexit 1\n'); chmodSync(hook, 0o755);
  const before = onRemote(g);
  const r = await W.confirmCard({ path: g.d, id: 'H1' });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.note, 'Confirmed here, but main did not take it: protected branch: use a pull request. Build can take it once this line is on main.');
  assert.equal(onRemote(g), before);
  assert.match(g.sh('log', '-1', '--format=%s').stdout, /backlog: H1 confirmed/, 'the line stays committed here');
  assert.deepEqual((await card(g)).reasons, ['confirmed here, not on main yet']);
});

test("a red push check is told in the check's own words, not git's closing line", async () => {
  const g = gym();
  const hooks = path.join(g.d, '.git', 'hooks'); mkdirSync(hooks, { recursive: true });
  writeFileSync(path.join(hooks, 'pre-push'), '#!/bin/sh\necho "check: red, 2 tests fail"\nexit 1\n'); chmodSync(path.join(hooks, 'pre-push'), 0o755);
  const before = onRemote(g);
  const r = await W.confirmCard({ path: g.d, id: 'H1' });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.note, 'Confirmed here, but main did not take it: check: red, 2 tests fail. Build can take it once this line is on main.');
  assert.equal(onRemote(g), before);
  assert.equal(W.refusalOf("remote: error: GH006: Protected branch update failed for refs/heads/main.\nremote: error: Changes must be made through a pull request.\nTo github.com:acme/gym.git\n ! [remote rejected] HEAD -> main (protected branch hook declined)\nerror: failed to push some refs to 'github.com:acme/gym.git'\n"), 'Changes must be made through a pull request');
  assert.equal(W.refusalOf("error: failed to push some refs to '/x/y.git'\n"), 'git refused the push and gave no reason');
  assert.equal(W.refusalOf(''), 'git refused the push and gave no reason');
});

// A push check that passes prints its own lines too. They are never the reason a push failed (review of #125, round 2).
const passingCheck = (g, extra = '') => {
  const hooks = path.join(g.d, '.git', 'hooks'); mkdirSync(hooks, { recursive: true });
  writeFileSync(path.join(hooks, 'pre-push'), `#!/bin/sh\necho "check: green"\necho "tripwire: green"\n${extra}exit 0\n`); chmodSync(path.join(hooks, 'pre-push'), 0o755);
};

test('the base moving while the push check runs is said plainly, not as git text or a passing check', async () => {
  const g = gym();
  const other = path.join(base, `other${n}`);
  spawnSync('git', ['clone', '-q', '-b', 'main', g.remote, other]);
  const o = (...a) => spawnSync('git', ['-C', other, ...a], { encoding: 'utf8' });
  o('config', 'user.name', 't'); o('config', 'user.email', 't@example.com');
  writeFileSync(path.join(other, 'theirs.md'), 'landed meanwhile\n'); o('add', 'theirs.md'); o('commit', '-qm', 'landed meanwhile');
  // The check itself lets the other change land, as a merge into the base does during a slow check.
  passingCheck(g, `unset $(git rev-parse --local-env-vars)\ngit -C "${other}" push -q origin HEAD:main\n`);
  const r = await W.confirmCard({ path: g.d, id: 'H1' });
  assert.equal(r.ok, true, r.error);
  assert.equal(onRemote(g), 'landed meanwhile', 'the other change is on the base, Confirm\'s is not');
  assert.equal(r.note, 'Confirmed here, but main did not take it: it got a newer change meanwhile. Build can take it once this line is on main.');
  assert.deepEqual((await card(g)).reasons, ['confirmed here, not on main yet']);
});

test('a remote that refuses and gives no reason is said so, not a passing check\'s line', async () => {
  const g = gym();
  passingCheck(g);
  const hook = path.join(g.remote, 'hooks', 'pre-receive');
  mkdirSync(path.dirname(hook), { recursive: true });
  writeFileSync(hook, '#!/bin/sh\nexit 1\n'); chmodSync(hook, 0o755);
  const r = await W.confirmCard({ path: g.d, id: 'H1' });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.note, 'Confirmed here, but main did not take it: origin refused it and gave no reason. Build can take it once this line is on main.');
});

test('refusalOf reads git\'s rejected line: a moved base, a remote\'s reason, or none', () => {
  const pass = 'check: green\ntripwire: green\n';
  const end = "error: failed to push some refs to '/x/y.git'\n";
  for (const why of ['fetch first', 'non-fast-forward', 'stale info']) assert.equal(W.refusalOf(`${pass}To /x/y.git\n ! [rejected]        HEAD -> main (${why})\n${end}hint: Updates were rejected because the remote contains work that you do not have locally.\n`, 'origin'), 'it got a newer change meanwhile', why);
  assert.equal(W.refusalOf(`${pass}remote: error: cannot lock ref 'refs/heads/main': is at b923aaa but expected 17cfbbb\nTo /x/y.git\n ! [remote rejected] HEAD -> main (failed to update ref)\n${end}`, 'origin'), 'it got a newer change meanwhile');
  assert.equal(W.refusalOf(`${pass}To /x/y.git\n ! [remote rejected] HEAD -> main (pre-receive hook declined)\n${end}`, 'origin'), 'origin refused it and gave no reason');
  assert.equal(W.refusalOf(`${pass}remote: protected branch: use a pull request\nTo /x/y.git\n ! [remote rejected] HEAD -> main (pre-receive hook declined)\n${end}`, 'origin'), 'protected branch: use a pull request');
  assert.equal(W.refusalOf(`${pass}To /x/y.git\n ! [remote rejected] HEAD -> main (shallow update not allowed)\n${end}`, 'origin'), 'shallow update not allowed');
  assert.equal(W.refusalOf(`check: red, 2 tests fail\n${end}`, 'origin'), 'check: red, 2 tests fail');   // no rejected line: the check stopped it
});

test('the page says the reason plainly and offers Confirm only when a yes is all a card waits for', () => {
  const html = readFileSync(path.join(ROOT, 'plugin/app/index.html'), 'utf8');
  const src = html.slice(html.indexOf('const NOTCONF'), html.indexOf('function refinePanel'));
  const { plainReasons, onlyConfirm } = new Function(`${src}; return { plainReasons, onlyConfirm };`)();
  assert.equal(plainReasons(['nice-to-have: not confirmed']), 'not confirmed yet');
  assert.match(plainReasons(['nice-to-have: not confirmed', 'I3 is not a goal the owner confirmed']), /goal I3, which you haven't confirmed/);
  assert.equal(onlyConfirm(['nice-to-have: not confirmed', 'I3 is not a goal the owner confirmed']), true);
  assert.doesNotMatch(plainReasons(['nice-to-have: not confirmed; it cites no goal for the PM agent to confirm it toward']), /nice-to-have/);
  assert.equal(plainReasons(['untrusted: not confirmed', 'nice-to-have: not confirmed']), 'it came from outside the team, so read it before you confirm; not confirmed yet');
  assert.equal(onlyConfirm(['nice-to-have: not confirmed']), true);
  assert.equal(onlyConfirm(['nice-to-have: not confirmed', "who is 'a person'"]), false);
  assert.match(html, /data-wact="wconfirm"/);
  assert.match(readFileSync(path.join(ROOT, 'plugin/app/server.mjs'), 'utf8'), /'POST \/api\/work\/confirm'/);
});
