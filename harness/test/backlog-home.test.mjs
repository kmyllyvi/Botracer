// H13 contract test: every backlog home answers the same questions the same way. Today only "file".
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { open } from '../bin/backlog.mjs';

const CARDS = `# Work
## [ ] A1. (E13-1) First \`needs-human\`
- **done when**: it works
- **who**: a session
- **confirmed**: Kimmo, 2026-12-08 ("ok")
### [ ] A2. Child
## [x] A3. Done one
`;

function repo(choices) {
  const d = mkdtempSync(path.join(tmpdir(), 'blhome-'));
  mkdirSync(path.join(d, 'harness'));
  writeFileSync(path.join(d, 'harness/choices.json'), JSON.stringify(choices));
  writeFileSync(path.join(d, choices.backlog || 'backlog.md'), CARDS);
  return d;
}

test('file home: list, read, fields, labels, confirmed, close', () => {
  const d = repo({});
  const bl = open(d);
  assert.equal(bl.home, 'file');
  assert.deepEqual(bl.list().map((i) => [i.id, i.done]), [['A1', false], ['A2', false], ['A3', true]]);
  const a = bl.read('A1');
  assert.deepEqual([a.epic, a.labels, a.doneWhen, a.who, a.confirmed], ['E13', ['needs-human'], 'it works', 'a session', { by: 'Kimmo', on: '2026-12-08' }]);
  assert.equal(bl.read('A2').under, 'A1');
  assert.equal(bl.read('A2').confirmed, null);
  assert.equal(bl.read('Z9'), null);
  assert.equal(bl.close('A2'), true);
  assert.equal(bl.read('A2').done, true);
  assert.equal(bl.close('A2'), false);
});

test('the home is one key in choices.json; the file name too', () => {
  const d = repo({ backlog: 'work.md' });
  assert.equal(open(d).where, 'work.md');
  assert.equal(open(d).list().length, 3);
  assert.throws(() => open(repo({ backlogHome: 'linear' })), /not built yet/);
});

// A public clone has neither backlog.md nor private/ (Q63): nothing of our own to read there.
const HERE = path.resolve(import.meta.dirname, '../..');
const publicClone = !existsSync(path.join(HERE, 'backlog.md')) && !existsSync(path.join(HERE, 'private'));
test('this repo\'s own backlog reads through the door', { skip: publicClone && 'a public clone has no backlog.md' }, () => {
  const root = HERE;
  const items = open(root).list();
  assert.ok(items.some((i) => i.id === 'H13'));
  assert.ok(readFileSync(path.join(root, 'backlog.md'), 'utf8').includes('] H13.'));
});

// A new direct read of the backlog file fails here: every script goes through the door (H13).
test('no script reads the backlog file itself', async () => {
  const { readdirSync } = await import('node:fs');
  const root = path.resolve(import.meta.dirname, '../..');
  const direct = [
    /\[[^\]\n]*'backlog\.md'[^\]\n]*\]\.find\(/,              // the old "look in these places" list
    /\bread\(\s*'(harness\/)?backlog\.md'\s*\)/,                // read('backlog.md')
    /join\(\s*ROOT\s*,\s*'(harness\/)?backlog\.md'\s*\)/,       // path.join(ROOT, 'backlog.md')
  ];
  const bad = [];
  for (const dir of ['harness/bin', 'template/harness/bin']) {
    for (const f of readdirSync(path.join(root, dir)).filter((n) => n.endsWith('.mjs') && n !== 'backlog.mjs')) {
      const t = readFileSync(path.join(root, dir, f), 'utf8');
      if (direct.some((re) => re.test(t))) bad.push(`${dir}/${f}`);
    }
  }
  assert.deepEqual(bad, [], `read the backlog through harness/bin/backlog.mjs: ${bad.join(', ')}`);
});

// H37: a confirmed open card whose done-when names a path the guard protects must carry `manual-only`,
// or the loop would take it and the guard would park it every time (H13, 2026-12-09: about 9 Builds).
test('a card that changes guarded files is labelled manual-only', () => {
  const root = path.resolve(import.meta.dirname, '../..');
  const GUARDED = /(^|[\s`(])(harness\/|AGENTS\.md|CLAUDE\.md|\.claude\/|\.github\/)/;
  const bad = open(root).list().filter((i) => !i.done && i.confirmed && GUARDED.test(i.doneWhen) && !i.labels.includes('manual-only')).map((i) => i.id);
  assert.deepEqual(bad, [], `add \`manual-only\` to: ${bad.join(', ')}`);
});

test('the loop skips a manual-only card and says why', async () => {
  const { spawnSync } = await import('node:child_process');
  const root = path.resolve(import.meta.dirname, '../..');
  const out = spawnSync(process.execPath, ['harness/bin/loop.mjs'], { cwd: root, encoding: 'utf8' }).stdout;
  const mo = open(root).list().find((i) => !i.done && i.labels.includes('manual-only'));
  if (mo) assert.match(out, new RegExp(`^skip ${mo.id}: manual-only: a loop rule bars it`, 'm'));   // any open manual-only card, not a fixed one (H37 is done)
});

// 2026-12-12: a card whose *blocked by* names an open card is skipped by the loop, so Work shows Blocked, no Build.
test('the loop skips a card blocked by an open card, and names the blocker', async () => {
  const { spawnSync } = await import('node:child_process');
  const { mkdirSync: md, mkdtempSync: mt, writeFileSync: wf, copyFileSync: cp } = await import('node:fs');
  const { tmpdir: td } = await import('node:os');
  const root = path.resolve(import.meta.dirname, '../..');
  const d = mt(path.join(td(), 'blocked-')); md(path.join(d, 'harness/bin'), { recursive: true });
  for (const f of ['loop.mjs', 'backlog.mjs']) cp(path.join(root, 'template/harness/bin', f), path.join(d, 'harness/bin', f));
  wf(path.join(d, 'harness/bin/cases.mjs'), "export const CONFIRMERS = ['Kimmo'];\n");   // who may confirm, as an install has it
  wf(path.join(d, 'backlog.md'), '# Harden\n## [ ] H1. First\n- **who**: a session\n- **confirmed**: Kimmo, 2026-12-12\n## [ ] H2. Second\n- **who**: a session\n- **blocked by**: H1, H9\n- **confirmed**: Kimmo, 2026-12-12\n## [x] H9. Done one\n');
  spawnSync('git', ['init', '-q'], { cwd: d });
  const out = spawnSync(process.execPath, ['harness/bin/loop.mjs'], { cwd: d, encoding: 'utf8' }).stdout;
  assert.match(out, /^pick H1:/m);
  assert.match(out, /^skip H2: blocked by H1$/m);
});
