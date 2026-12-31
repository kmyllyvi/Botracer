// H36 test: backlog cards have a fixed shape (title, description, acceptance criteria, test plan, links).
// Fails until H36 is built. Contract this test sets for the build:
//   - harness/bin/cardshape.mjs exports
//       cardWarnings(text) -> [{ id, missing: [...] }]  for open new-shape cards under Build/Harden that lack
//                                                     `acceptance criteria` or `test plan`; old cards (with
//                                                     `done when`) and cards in other sections are left alone
//       blockersOf(items)  -> Map(id -> [open card ids])  reading `blocked by` on the card AND `blocks` on others
//   - check.mjs calls cardWarnings as a warning (never a failure); loop.mjs reads blockersOf
//   - backlog.mjs parse() gives every item `acceptance` and `testPlan` (old cards: acceptance = done when)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '../bin/backlog.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8');
const shape = () => import('../bin/cardshape.mjs');

const OLD = `# Build
## [ ] H24. (E11) Blocked cards say so
- **done when**: a card blocked by an open card shows Blocked
- **who**: a session
- **confirmed**: Kimmo, 2026-12-11 ("ok")
`;

const NEW = `# Build
## [ ] H34. (E11) Cards read the same everywhere
- **kind**: feature
- **description**: the PM writes every card in one shape.
- **acceptance criteria**:
  1. the card parses
  2. the check is quiet
- **test plan**: one fixture per shape; 2 shapes x 1 card = 2 cases
- **sprint**: 11
- **relates to**: H13
- **blocks**: H24
- **who**: a session
- **owner**: a person
- **confirmed**: Kimmo, 2026-12-11 ("ok")
`;

const BARE_NEW = `# Build
## [ ] H90. (E11) New card without the parts
- **kind**: task
- **description**: missing AC and test plan
- **who**: a session
# Harden
## [ ] H91. (E11) New card with AC only
- **description**: no test plan
- **acceptance criteria**:
  1. something
- **who**: a session
# Ideas
## [ ] H92. Idea, not under Build or Harden
- **description**: nothing else
## [x] H93. Done one
- **description**: done, left alone
`;

test('AC 5 / test plan: old and new shapes parse to the same item shape', () => {
  const [o] = parse(OLD).items; const [n] = parse(NEW).items;
  for (const it of [o, n]) {
    assert.equal(it.section, 'Build');
    assert.equal(it.who, 'a session');
    assert.ok(it.confirmed, `${it.id} confirmed`);
    assert.ok('acceptance' in it, `${it.id} has acceptance`);
    assert.ok('testPlan' in it, `${it.id} has testPlan`);
  }
  assert.match(o.acceptance, /shows Blocked/, 'old card: acceptance falls back to done when');
  assert.match(n.acceptance, /the card parses/);
  assert.match(n.acceptance, /the check is quiet/, 'numbered AC lines under the field are kept');
  assert.match(n.testPlan, /2 shapes x 1 card = 2 cases/);
  assert.equal(n.fields.blocks, 'H24');
  assert.equal(n.fields['relates to'], 'H13');
});

test('AC 2: check warns on a new card without AC or test plan, silent on old ones', async () => {
  const { cardWarnings } = await shape();
  assert.deepEqual(cardWarnings(OLD), [], 'old card is not touched');
  assert.deepEqual(cardWarnings(NEW), [], 'complete new card is quiet');
  const w = cardWarnings(BARE_NEW);
  assert.deepEqual(w.map((x) => x.id).sort(), ['H90', 'H91'], 'only open Build/Harden cards are warned');
  assert.deepEqual([...w.find((x) => x.id === 'H90').missing].sort(), ['acceptance criteria', 'test plan']);
  assert.deepEqual(w.find((x) => x.id === 'H91').missing, ['test plan']);
});

test('AC 2: check.mjs runs the card check as a warning, not a gate', () => {
  const src = read('harness/bin/check.mjs');
  assert.match(src, /cardshape\.mjs/, 'check.mjs imports cardshape.mjs');
  assert.match(src, /cardWarnings/);
  assert.match(src, /warn/i);
});

test('AC 4: the blocker rule reads blocks and blocked by (H34 and H24 fixture)', async () => {
  const { blockersOf } = await shape();
  const items = parse(NEW + OLD.replace('# Build\n', '')).items;
  const b = blockersOf(items);
  assert.deepEqual(b.get('H24'), ['H34'], 'H34 blocks H24, so H24 waits');
  assert.deepEqual(b.get('H34') || [], [], 'H34 waits on nothing');
  // blocked by still works, and a closed blocker no longer blocks
  const two = parse(`# Build
## [ ] A1. one
- **blocked by**: A2
## [ ] A2. two
## [ ] A3. three
- **blocks**: A4
## [x] A5. done
- **blocks**: A4
## [ ] A4. four
`).items;
  const m = blockersOf(two);
  assert.deepEqual(m.get('A1'), ['A2']);
  assert.deepEqual(m.get('A4'), ['A3'], 'closed A5 does not block');
  assert.match(read('harness/bin/loop.mjs'), /blockersOf/, 'loop.mjs uses the shared rule');
});

test('AC 1: backlog-home.md maps every field to backlog.md, GitHub Issues and Linear', () => {
  const doc = read('docs/connections/backlog-home.md');
  const rows = doc.split('\n').filter((l) => /^\|/.test(l));
  for (const f of ['description', 'design', 'acceptance criteria', 'test plan', 'sprint', 'relates to', 'blocked by', 'blocks', 'owner', 'kind']) {
    const row = rows.find((l) => l.split('|')[1]?.toLowerCase().includes(f));
    assert.ok(row, `mapping has a row for ${f}`);
    const cells = row.split('|').slice(1, -1).map((c) => c.trim());
    assert.ok(cells.length >= 4 && cells.slice(1).every(Boolean), `${f}: file, GitHub and Linear all filled`);
  }
  const body = (f) => rows.find((l) => l.split('|')[1].toLowerCase().includes(f));
  for (const f of ['description', 'acceptance criteria', 'test plan']) assert.match(body(f), /body|description/i, `${f} maps to the body`);
  assert.match(body('owner'), /assignee/i);
  assert.match(body('relates to'), /link|relat/i);
});

test('AC 3: the PM playbook (and its template copy) says to write cards in this shape', () => {
  for (const p of ['harness/playbooks/pm.md', 'template/harness/playbooks/pm.md']) {
    assert.ok(existsSync(path.join(ROOT, p)), `${p} exists`);
    const t = read(p);
    for (const f of ['description', 'acceptance criteria', 'test plan', 'relates to', 'blocked by', 'blocks', 'owner']) {
      assert.ok(t.includes(f), `${p} names ${f}`);
    }
    assert.match(t, /wireframe/i);
    assert.match(t, /plan/i);
    assert.match(t, /only what it can.t resolve|can.t resolve/i, `${p}: bring Kimmo only what it can't resolve`);
  }
});

// Review of PR #15 (2026-12-14): the loop itself, not only the import, skips a card another card *blocks*.
test('AC 4: the shipped loop skips H24 while H34, which blocks it, is open', async () => {
  const { spawnSync } = await import('node:child_process');
  const { mkdirSync, mkdtempSync, writeFileSync, copyFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const d = mkdtempSync(path.join(tmpdir(), 'blocks-')); mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
  for (const f of ['loop.mjs', 'backlog.mjs']) copyFileSync(path.join(ROOT, 'template/harness/bin', f), path.join(d, 'harness/bin', f));
  writeFileSync(path.join(d, 'harness/bin/cases.mjs'), "export const CONFIRMERS = ['Kimmo'];\n");
  writeFileSync(path.join(d, 'backlog.md'), `${OLD}${NEW.replace('# Build\n', '')}`);
  spawnSync('git', ['init', '-q'], { cwd: d });
  const out = spawnSync(process.execPath, ['harness/bin/loop.mjs'], { cwd: d, encoding: 'utf8' }).stdout;
  assert.match(out, /^skip H24: blocked by H34$/m);
  assert.match(out, /^pick H34:/m);
});

test('AC 5: an old card with neither done when nor the new fields (a review finding) gets no warning', async () => {
  const { cardWarnings } = await shape();
  const R = '# Build\n## [ ] R3. A review finding\n- **why**: found in review\n- **report**: the reviewer\'s note\n';
  assert.deepEqual(cardWarnings(R), []);
});

test('the acceptance list survives a blank line inside it and a list written flush-left', () => {
  const blank = parse('# Build\n## [ ] H80. t\n- **kind**: task\n- **acceptance criteria**:\n  1. one\n\n  2. two\n- **test plan**: x\n').items[0];
  assert.equal(blank.acceptance, '1. one\n2. two');
  const flush = parse('# Build\n## [ ] H81. t\n- **kind**: task\n- **acceptance criteria**:\n1. one\n2. two\n- **test plan**: x\n').items[0];
  assert.equal(flush.acceptance, '1. one\n2. two');
});
