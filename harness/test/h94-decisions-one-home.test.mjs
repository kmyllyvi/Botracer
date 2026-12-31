// H94 (intake #21, ordered 2026-12-21): decisions have one home. The tripwire reads row D decisions from
// harness/DECISIONS.md (the way status.mjs already does); the copy in signs.mjs goes, here and in what
// plugin/v0/INSTALL.md writes.
//   1. Changing a revisit date in DECISIONS.md alone changes what the tripwire reports.
//   2. signs.mjs holds no decision facts, and DECISIONS.md no longer says to change both.
// Test plan: a prove.mjs seed where the page changes and the tripwire follows it.
// The tripwire runs in a temporary copy of harness/ (plus sim/run.sh), so the cases change nothing in the repo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');

function tree() {
  const d = mkdtempSync(path.join(tmpdir(), 'h94-'));
  cpSync(path.join(ROOT, 'harness'), path.join(d, 'harness'), { recursive: true });
  if (existsSync(path.join(ROOT, 'sim/run.sh'))) {
    mkdirSync(path.join(d, 'sim'), { recursive: true });
    cpSync(path.join(ROOT, 'sim/run.sh'), path.join(d, 'sim/run.sh'));
  }
  return d;
}
const edit = (d, f, fn) => writeFileSync(path.join(d, f), fn(readFileSync(path.join(d, f), 'utf8')));
const tripwire = (d) => {
  const r = spawnSync(process.execPath, [path.join(d, 'harness/bin/tripwire.mjs')], { cwd: d, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};
// The B1 push entry of DECISIONS.md, rewritten by fn; the rest of the page is left as it is.
const editB1 = (d, fn) => edit(d, 'harness/DECISIONS.md', (t) => {
  const parts = t.split(/^(?=## )/m);
  const i = parts.findIndex((p) => /^## B1 push\b/.test(p));
  assert.ok(i >= 0, 'DECISIONS.md has a "## B1 push" entry');
  parts[i] = fn(parts[i]);
  return parts.join('');
});
const setRevisit = (date) => (e) => e.replace(/(\*\*Revisit:\*\*\s*)\d{4}-\d{2}-\d{2}/, `$1${date}`);

// --- 1. The tripwire follows the page --------------------------------------------------------------------

test('today the tripwire reports the revisit dates DECISIONS.md holds', () => {
  const page = read('harness/DECISIONS.md');
  const r = tripwire(ROOT);
  assert.equal(r.code, 0, r.out);
  for (const [heading, step] of [['B1 push', 'B1-push'], ['B2 sim run', 'B2-sim']]) {
    const entry = page.split(/^## /m).find((e) => e.startsWith(heading));
    assert.ok(entry, `DECISIONS.md has a "## ${heading}" entry`);
    const date = entry.match(/\*\*Revisit:\*\*\s*(\d{4}-\d{2}-\d{2})/)?.[1];
    assert.ok(date, `the ${heading} entry has a revisit date`);
    assert.match(r.out, new RegExp(`warn {2}row D: ${step}: accept the risk by Kimmo \\(revisit ${date}`), r.out);
  }
});

test('a revisit date changed in DECISIONS.md alone changes what the tripwire reports', () => {
  const d = tree();
  editB1(d, setRevisit('2099-01-31'));
  const r = tripwire(d);
  assert.equal(r.code, 0, `an accepted risk warns, never blocks\n${r.out}`);
  assert.match(r.out, /warn {2}row D: B1-push: accept the risk by Kimmo \(revisit 2099-01-31\)/, r.out);
  assert.doesNotMatch(r.out, /row D: B1-push:.*2026-12-27/, 'the old date (the signs.mjs copy) is no longer reported');
});

test('a revisit date moved into the past in DECISIONS.md makes the tripwire say REVISIT DUE', () => {
  const d = tree();
  editB1(d, setRevisit('2020-01-01'));
  const r = tripwire(d);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /warn {2}row D: B1-push: accept the risk by Kimmo \(revisit 2020-01-01, REVISIT DUE\)/, r.out);
});

test('a revisit date removed from DECISIONS.md is reported as open', () => {
  const d = tree();
  editB1(d, (e) => e.replace(/\*\*Revisit:\*\*[^\n]*(\n {2,}[^\n]*)*/, '**Revisit:**'));
  const r = tripwire(d);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /warn {2}row D: B1-push: accept the risk by Kimmo \(revisit none: counts as open\)/, r.out);
});

test('"add the control" written in DECISIONS.md blocks until its approval check exists', () => {
  const d = tree();
  editB1(d, (e) => e.replace(/(\*\*Decision:\*\*\s*)accept the risk/, '$1add the control'));
  const r = tripwire(d);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /row D: B1-push: control decided, approval-check-B1-push\.mjs missing/, r.out);
  writeFileSync(path.join(d, 'harness/bin/approval-check-B1-push.mjs'), '// approval check\n');
  const r2 = tripwire(d);
  assert.doesNotMatch(r2.out, /row D: B1-push: control decided/, r2.out);
});

// --- 2. One home: signs.mjs holds no decision facts ------------------------------------------------------

test('signs.mjs holds no decision facts', async () => {
  const src = read('harness/bin/signs.mjs');
  assert.doesNotMatch(src, /accept the risk|add the control|not decided/, 'no decision values in signs.mjs');
  assert.doesNotMatch(src, /\brevisit\s*:/, 'no revisit dates in signs.mjs');
  assert.doesNotMatch(src, /\bdecision\s*:/, 'no decision fields in signs.mjs');
  const mod = await import(path.join(ROOT, 'harness/bin/signs.mjs'));
  assert.equal(mod.DECISIONS, undefined, 'signs.mjs exports no DECISIONS map');
});

test('the tripwire no longer takes decisions from signs.mjs and reads DECISIONS.md', () => {
  const src = read('harness/bin/tripwire.mjs');
  assert.doesNotMatch(src, /import\s*\{[^}]*\bDECISIONS\b[^}]*\}\s*from\s*'\.\/signs\.mjs'/, 'no DECISIONS import from signs.mjs');
  assert.match(src, /DECISIONS\.md/, 'the tripwire names harness/DECISIONS.md');
});

test('DECISIONS.md no longer says to change both', () => {
  const page = read('harness/DECISIONS.md');
  assert.doesNotMatch(page, /change both/i);
  assert.doesNotMatch(page, /signs\.mjs`?\s+holds\s+the\s+same\s+facts/i);
});

test('INSTALL.md no longer writes a decisions copy into signs.mjs', () => {
  const t = read('plugin/v0/INSTALL.md').replace(/\s+/g, ' ');
  assert.doesNotMatch(t, /`DECISIONS` map in `signs\.mjs`/, 'the decisions are not a map in signs.mjs');
  assert.doesNotMatch(t, /`DECISIONS\.[A-Z]+` in `signs\.mjs`/, 'no per-row DECISIONS entry written into signs.mjs');
  assert.doesNotMatch(t, /decision recorded after the install \(in `signs\.mjs`\)/, 'a later decision is recorded on the page, not in signs.mjs');
  assert.match(t, /tripwire[^.]{0,200}`?(harness\/)?DECISIONS\.md`?|`?(harness\/)?DECISIONS\.md`?[^.]{0,200}tripwire/,
    'INSTALL.md says the tripwire reads DECISIONS.md');
});

// --- Test plan: a prove.mjs seed where the page changes and the tripwire follows it ----------------------

test('prove.mjs seeds row D through DECISIONS.md, not signs.mjs', () => {
  const src = read('harness/bin/prove.mjs');
  const rowD = src.split('\n').filter((l) => /row D/.test(l) || /DECISIONS|signs\.mjs/.test(l)).join('\n');
  assert.doesNotMatch(rowD, /edit\([^)]*'harness\/bin\/signs\.mjs'/, 'no row D seed edits signs.mjs any more');
  assert.match(src, /edit\(\s*\w+\s*,\s*'harness\/DECISIONS\.md'/, 'a seed edits harness/DECISIONS.md');
  const seeds = src.split(/^seed\(/m).slice(1);
  const follows = seeds.find((s) => /'harness\/DECISIONS\.md'/.test(s) && /tripwire\.mjs/.test(s) && /revisit/i.test(s));
  assert.ok(follows, 'a seed changes a revisit date in DECISIONS.md and runs the tripwire');
});
