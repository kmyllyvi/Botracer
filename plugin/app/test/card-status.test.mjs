// H91 (E11): a card's status can be changed on the open card, Cancelled included (Kimmo, 2026-12-20: "status
// of a ticket should be also changeable - for example now I'd like to cancel ticket H89"). Fails until H91 is built.
//
// The contract this test holds the build to:
//   the backlog door (template/harness/bin/backlog.mjs, and harness/bin/backlog.mjs, the same file):
//     parse(text).items[n].cancelled → { by, on, why } read from the card's `- **cancelled**: <who>, <date> (<why>)`
//       line, else null. A cancelled card stays `[ ]`: Done stays the loop's or the merge's.
//     blockersOf(items): a cancelled card blocks nobody, by its *blocked by* or its *blocks*.
//   the app (plugin/app/work.mjs), its route POST /api/work/status in server.mjs:
//     setStatus({ path, id, status, why, by }) → { ok: true } | { ok: false, error }
//       status 'cancelled' writes the card's cancelled line (who, today's date, why) through the door and commits
//       backlog.md alone on the checked-out branch, as editCard does (H66). status 'open' takes the line off
//       (Reopen). 'done' is refused (the loop's or the merge's), as are an unknown status, a done card and a card
//       id that isn't in the backlog: one plain line, the file untouched.
//     board(): cancelled cards are in columns.cancelled, not in done and not in backlog.
//   the loop (template/harness/bin/loop.mjs): never picks a cancelled card; a card blocked only by cancelled
//     cards is a pick.
//   the page (index.html): the open card has a status picker with Open and Cancelled, posting to /api/work/status.
//   This repo's backlog.md: H89, ticked by hand as CANCELLED, is in the new state.
// Real harness scripts on the practice repo; no model, no network.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const base = mkdtempSync(path.join(tmpdir(), 'botracer-card-status-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { fakeGh, practiceRepo } = await import('./practice.mjs');
const gh = fakeGh(path.join(base, 'gh'));
process.env.PATH = `${gh.bin}${path.delimiter}${process.env.PATH}`;
const W = await import('../work.mjs');
const SHIPPED = await import('../../../template/harness/bin/backlog.mjs');
const OURS = await import('../../../harness/bin/backlog.mjs');

// H1 is the one cancelled in the tests. H2 waits only on H1; H3 waits on H1 and H4; H5 is blocked through
// H1's *blocks*. All are confirmed and a session's, so the loop would take each one that isn't blocked.
const OK = '- **who**: a session\n- **confirmed**: Robin Keller, 2026-10-01';
const BACKLOG = `# Backlog

# Build

## [x] B0. Landing page
- **why**: I1
- **who**: a session

# Harden

## [ ] H1. Log slow requests
- **blocks**: H5
${OK}

## [ ] H2. Rotate the slow log
- **blocked by**: H1
${OK}

## [ ] H3. Alert on slow requests
- **blocked by**: H1, H4
${OK}

## [ ] H4. Keep a week of logs
${OK}

## [ ] H5. Show slow requests on the dashboard
${OK}
`;

let n = 0;
function gym() {
  const g = practiceRepo(path.join(base, 'work'), `gym${++n}`);
  const sh = (...a) => spawnSync('git', ['-C', g.d, ...a], { encoding: 'utf8' });
  writeFileSync(path.join(g.d, 'backlog.md'), BACKLOG);
  sh('commit', '-qam', 'H91 fixture'); sh('push', '-q', 'origin', 'main');
  const file = path.join(g.d, 'backlog.md');
  const text = () => readFileSync(file, 'utf8');
  return {
    ...g, sh, file, text,
    block: (id) => { const t = text(); const at = t.indexOf(`] ${id}. `); const end = t.indexOf('\n## ', at); return t.slice(t.lastIndexOf('\n', at), end < 0 ? undefined : end); },
    loop: () => {
      const r = spawnSync(process.execPath, ['harness/bin/loop.mjs'], { cwd: g.d, encoding: 'utf8' });
      assert.equal(r.status, 0, `the loop's dry run runs: ${r.stdout}${r.stderr}`);
      return r.stdout;
    },
  };
}
const picks = (out) => [...out.matchAll(/^pick (\S+):/gm)].map((m) => m[1]);
const skipOf = (out, id) => (out.match(new RegExp(`^skip ${id}: (.*)$`, 'm')) || [])[1] ?? null;
const days = () => { const d = new Date(); return [d.toISOString().slice(0, 10), `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`]; };
const cols = async (d) => {
  const b = await W.board({ path: d });
  assert.equal(b.ok, true, b.error);
  return Object.fromEntries(Object.entries(b.columns).map(([k, v]) => [k, v.map((c) => c.id)]));
};

test('the door reads a cancelled line, and a cancelled card blocks nobody', () => {
  const text = BACKLOG.replace('## [ ] H1. Log slow requests\n', '## [ ] H1. Log slow requests\n- **cancelled**: Kimmo, 2026-12-20 ("not needed after all")\n');
  for (const [name, door] of [['template/harness/bin/backlog.mjs', SHIPPED], ['harness/bin/backlog.mjs', OURS]]) {
    const { items } = door.parse(text);
    const h1 = items.find((i) => i.id === 'H1');
    assert.ok(h1.cancelled, `${name}: H1 reads as cancelled`);
    assert.equal(h1.cancelled.by, 'Kimmo', `${name}: who cancelled it`);
    assert.equal(h1.cancelled.on, '2026-12-20', `${name}: when`);
    assert.match(h1.cancelled.why || '', /not needed after all/, `${name}: why`);
    assert.equal(h1.done, false, `${name}: a cancelled card is not done`);
    assert.equal(items.find((i) => i.id === 'H4').cancelled ?? null, null, `${name}: a card without the line is not cancelled`);
    const blockers = door.blockersOf(items);
    assert.deepEqual(blockers.get('H2'), [], `${name}: H2, blocked only by cancelled H1, waits on nothing`);
    assert.deepEqual(blockers.get('H3'), ['H4'], `${name}: H3 still waits on H4, not on cancelled H1`);
    assert.deepEqual(blockers.get('H5'), [], `${name}: H1's *blocks* no longer holds H5`);
    // and before the cancel, the same cards wait on H1
    const before = door.blockersOf(door.parse(BACKLOG).items);
    assert.deepEqual(before.get('H2'), ['H1'], `${name}: the fixture's H2 waits on H1 while H1 is open`);
    assert.deepEqual(before.get('H5'), ['H1'], `${name}: the fixture's H5 waits on H1 while H1 is open`);
  }
});

test('Cancel on the open card writes the cancelled line in git, and the board shows it under Cancelled', async () => {
  const g = gym();
  assert.equal(typeof W.setStatus, 'function', 'work.mjs exports setStatus({ path, id, status, why, by })');
  const others = ['B0', 'H2', 'H3', 'H4', 'H5'].map((id) => [id, g.block(id)]);
  const r = await W.setStatus({ path: g.d, id: 'H1', status: 'cancelled', why: 'not needed after all', by: 'Robin Keller' });
  assert.equal(r.ok, true, r.error);
  const line = g.block('H1').split('\n').find((l) => /\*\*cancelled\*\*/.test(l)) || '';
  assert.ok(line, `H1 has a cancelled line:\n${g.block('H1')}`);
  const m = line.match(/^\s*-\s*\*\*cancelled\*\*:\s*([^,]+),\s*(\d{4}-\d{2}-\d{2})\b(.*)$/);
  assert.ok(m, `the line says who, the date, why: ${line}`);
  assert.ok(days().includes(m[2]), `dated today (${m[2]})`);
  assert.match(m[3], /not needed after all/, 'with the why');
  assert.match(g.block('H1'), /^\n## \[ \] H1\. Log slow requests/, 'the card is not ticked: Done stays the loop\'s');
  for (const [id, text] of others) assert.equal(g.block(id), text, `${id} is byte for byte as it was`);
  // in git: committed, backlog.md alone, nothing left over
  assert.match(g.sh('show', 'HEAD:backlog.md').stdout, /\*\*cancelled\*\*:[^\n]*not needed after all/, 'the line is committed');
  assert.deepEqual(g.sh('show', '--name-only', '--format=', 'HEAD').stdout.trim().split('\n'), ['backlog.md'], 'the commit holds backlog.md alone');
  assert.match(g.sh('log', '-1', '--format=%s').stdout, /H1/, 'the commit names the card');
  assert.equal(g.sh('status', '--porcelain', '--', 'backlog.md').stdout.trim(), '', 'nothing left uncommitted');
  // the board
  const c = await cols(g.d);
  assert.ok(Array.isArray(c.cancelled), 'the board has a Cancelled pile (columns.cancelled)');
  assert.ok(c.cancelled.includes('H1'), 'H1 is under Cancelled');
  assert.ok(!c.done.includes('H1'), 'H1 is not under Done');
  assert.ok(!c.backlog.includes('H1'), 'H1 is not in the Backlog');
  assert.ok(c.done.includes('B0') && !c.cancelled.includes('B0'), 'a done card stays under Done');
});

test('the loop skips a cancelled card, and a card blocked only by cancelled cards is ready', async () => {
  const g = gym();
  const before = g.loop();
  assert.ok(picks(before).includes('H1'), `before: the loop would take H1\n${before}`);
  assert.match(skipOf(before, 'H2') || '', /blocked by H1/, `before: H2 waits on H1\n${before}`);
  assert.match(skipOf(before, 'H5') || '', /blocked by H1/, `before: H5 waits on H1 (its blocks)\n${before}`);
  const r = await W.setStatus({ path: g.d, id: 'H1', status: 'cancelled', why: 'not needed after all', by: 'Robin Keller' });
  assert.equal(r.ok, true, r.error);
  const after = g.loop();
  assert.ok(!picks(after).includes('H1'), `the loop never picks cancelled H1\n${after}`);
  assert.match(skipOf(after, 'H1') || '', /cancel/i, `the dry run says why H1 is skipped\n${after}`);
  assert.ok(picks(after).includes('H2'), `H2, blocked only by cancelled H1, is a pick\n${after}`);
  assert.ok(picks(after).includes('H5'), `H5, held only by cancelled H1's blocks, is a pick\n${after}`);
  const h3 = skipOf(after, 'H3') || '';
  assert.match(h3, /blocked by H4/, `H3 still waits on open H4\n${after}`);
  assert.doesNotMatch(h3, /H1/, `H3 no longer names cancelled H1\n${after}`);
  // a card the loop's dry run reads straight from the file (written by hand, no app) is skipped too
  const g2 = gym();
  writeFileSync(g2.file, BACKLOG.replace('## [ ] H4. Keep a week of logs\n', '## [ ] H4. Keep a week of logs\n- **cancelled**: Kimmo, 2026-12-20 ("by hand")\n'));
  const hand = g2.loop();
  assert.ok(!picks(hand).includes('H4'), `a cancelled line written by hand is skipped\n${hand}`);
});

test('Reopen takes the line off and brings the card back to the Backlog', async () => {
  const g = gym();
  const was = g.block('H1');
  assert.equal((await W.setStatus({ path: g.d, id: 'H1', status: 'cancelled', why: 'not needed after all', by: 'Robin Keller' })).ok, true);
  const r = await W.setStatus({ path: g.d, id: 'H1', status: 'open', by: 'Robin Keller' });
  assert.equal(r.ok, true, r.error);
  assert.doesNotMatch(g.block('H1'), /\*\*cancelled\*\*/, 'the cancelled line is gone');
  assert.equal(g.block('H1'), was, 'H1 is as it was before the cancel');
  assert.doesNotMatch(g.sh('show', 'HEAD:backlog.md').stdout, /\*\*cancelled\*\*/, 'the reopen is committed');
  assert.equal(g.sh('status', '--porcelain', '--', 'backlog.md').stdout.trim(), '', 'nothing left uncommitted');
  const c = await cols(g.d);
  assert.ok(c.backlog.includes('H1'), 'H1 is back in the Backlog column');
  assert.ok(!(c.cancelled || []).includes('H1') && !c.done.includes('H1'), 'and in no other pile');
  assert.ok(picks(g.loop()).includes('H1'), 'the loop takes H1 again');
});

test('a status that can\'t be set is refused with a plain line, and the file is unchanged', async () => {
  const g = gym();
  const before = g.text();
  const refused = async (args, re, why) => {
    const r = await W.setStatus({ path: g.d, why: 'a reason', by: 'Robin Keller', ...args });
    assert.equal(r.ok, false, `${why}: refused`);
    assert.equal(typeof r.error, 'string', `${why}: a line saying why`);
    assert.ok(r.error.length > 0 && !r.error.includes('\n') && !/at .*\.mjs:\d+/.test(r.error), `${why}: one plain line, not a stack (${r.error})`);
    assert.match(r.error, re, `${why}: ${r.error}`);
    assert.equal(g.text(), before, `${why}: backlog.md is unchanged`);
  };
  await refused({ id: 'H1', status: 'done' }, /done/i, 'Done is the loop\'s or the merge\'s, not the picker\'s');
  await refused({ id: 'H1', status: 'thrown away' }, /./, 'a status that isn\'t one');
  await refused({ id: 'B0', status: 'cancelled' }, /done/i, 'a done card');
  await refused({ id: 'Z1', status: 'cancelled' }, /Z1/, 'a card that is not in the backlog');
});

test('the page reaches it: POST /api/work/status, and a status picker on the open card', () => {
  const server = readFileSync(path.join(ROOT, 'plugin/app/server.mjs'), 'utf8');
  assert.ok(/'POST \/api\/work\/status':[^\n]*setStatus\(/.test(server), 'server.mjs routes POST /api/work/status to work.mjs setStatus');
  const page = readFileSync(path.join(ROOT, 'plugin/app/index.html'), 'utf8');
  assert.ok(page.includes('/api/work/status'), 'index.html posts the status');
  assert.match(page, /Cancelled/, 'the picker offers Cancelled (and the board names the pile)');
});

// A public clone has neither backlog.md nor private/ (Q63): nothing of our own to read there.
const publicClone = !existsSync(path.join(ROOT, 'backlog.md')) && !existsSync(path.join(ROOT, 'private'));
test('H89, ticked by hand as CANCELLED, is in the new state in this repo\'s backlog', { skip: publicClone && 'a public clone has no backlog.md' }, () => {
  const { items } = OURS.parse(readFileSync(path.join(ROOT, 'backlog.md'), 'utf8'));
  const h89 = items.find((i) => i.id === 'H89');
  assert.ok(h89, 'H89 is in backlog.md');
  assert.ok(h89.cancelled, 'H89 reads as cancelled');
  assert.equal(h89.cancelled.on, '2026-12-20', 'cancelled the day Kimmo asked');
  assert.equal(h89.done, false, 'no longer ticked done by hand');
  assert.doesNotMatch(h89.title, /CANCELLED/, 'the state is the line, not a word in the title');
});
