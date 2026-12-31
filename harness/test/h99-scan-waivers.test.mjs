// H99 (intake #34, 2026-12-21): waivers that run out, for dependency and image scans. An optional card,
// asked at install ("Is a dependency or image scan red today?").
//   - The waivers live in a committed file, `harness/scan-waivers.json` (settings live in git), one per finding:
//       { "waivers": [ { "package": "left-pad", "advisory": "GHSA-aaaa-bbbb-cccc", "path": "node_modules/left-pad",
//                        "reason": "...", "link": "https://...", "expires": "YYYY-MM-DD" } ] }
//   - The scan's findings come in one plain shape, whatever the scanner:
//       { "findings": [ { "package", "advisory", "path", "production": true | false } ] }
//   - `node harness/bin/scanwaivers.mjs --findings <file> [--now <ISO time>]` prints one line per finding and a
//     last line that counts them ("... 1 waived ..."):
//       * a finding with a valid waiver (same package, advisory and path) → "waived <package> ...", not red.
//         The waiver holds through its `expires` day (UTC).
//       * an expired waiver → RED, exit 1, naming the package and "expired".
//       * a malformed waiver (no reason, link or expiry, a date that isn't one, more than 30 days out) → RED.
//       * a finding with no waiver → RED. A finding in production → RED, waiver or not (intake #34).
//       * findings that are missing or unreadable → RED: a scan that didn't run is not a clean scan.
//     Exit 0 when nothing is red.
//   - The install ships the same script (template/harness/bin/, byte for byte) behind a Watch or QA card
//     (`scanwaivers` in plugin/modules/), INSTALL.md asks the question, and prove.mjs carries a seed per
//     acceptance criterion.
// Both copies of the script run in small throw-away trees, so the cases change nothing in this repo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const SCRIPTS = ['harness/bin/scanwaivers.mjs', 'template/harness/bin/scanwaivers.mjs'];

const NOW = '2026-12-21T10:00:00Z';
const VALID = '2027-01-10'; // 20 days after NOW
const EXPIRED = '2026-12-20'; // the day before NOW

const finding = (over = {}) => ({ package: 'left-pad', advisory: 'GHSA-aaaa-bbbb-cccc', path: 'node_modules/left-pad', production: false, ...over });
const waiver = (over = {}) => ({
  package: 'left-pad', advisory: 'GHSA-aaaa-bbbb-cccc', path: 'node_modules/left-pad',
  reason: 'build tool only, no fixed version yet', link: 'https://example.com/left-pad/issues/1', expires: VALID, ...over,
});
const OTHER = { package: 'old-glob', advisory: 'GHSA-dddd-eeee-ffff', path: 'node_modules/old-glob' };

// Runs one copy of the script on these findings and waivers. A string is written as it is; undefined writes no file.
function scan(t, script, findings, waivers, now = NOW) {
  assert.ok(existsSync(path.join(ROOT, script)), `${script} exists`);
  const d = mkdtempSync(path.join(tmpdir(), 'h99-'));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
  cpSync(path.join(ROOT, script), path.join(d, 'harness/bin/scanwaivers.mjs'));
  const put = (f, key, v) => {
    if (v !== undefined) writeFileSync(path.join(d, f), typeof v === 'string' ? v : `${JSON.stringify({ [key]: v }, null, 2)}\n`);
  };
  put('findings.json', 'findings', findings);
  put('harness/scan-waivers.json', 'waivers', waivers);
  const r = spawnSync(process.execPath, [path.join(d, 'harness/bin/scanwaivers.mjs'), '--findings', path.join(d, 'findings.json'), '--now', now], { cwd: d, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}
const isGreen = (r) => { assert.equal(r.code, 0, r.out); assert.doesNotMatch(r.out, /RED/, r.out); };
const isRed = (r, why) => {
  assert.equal(r.code, 1, `exit 1 expected:\n${r.out}`);
  assert.match(r.out, /^RED\b/m, 'a RED line, not a crash');
  assert.match(r.out, why);
};

test('the script exists, and the install ships the same copy', () => {
  for (const s of SCRIPTS) assert.ok(existsSync(path.join(ROOT, s)), `${s} exists`);
  assert.equal(read(SCRIPTS[1]), read(SCRIPTS[0]), 'template/harness/bin/scanwaivers.mjs is byte for byte harness/bin/scanwaivers.mjs');
});

for (const script of SCRIPTS) {
  // --- 1. A valid waiver makes the scan green, and the finding still shows as waived ------------------

  test(`${script}: a valid waiver makes the scan green, and the report counts the finding as waived`, (t) => {
    const r = scan(t, script, [finding()], [waiver()]);
    isGreen(r);
    assert.match(r.out, /^waived[^\n]*left-pad/m, 'the finding stays visible by name');
    assert.match(r.out, /\b1 waived\b/, 'and is counted');
  });

  test(`${script}: the same finding with no waiver is red`, (t) => {
    for (const none of [undefined, []]) {
      const r = scan(t, script, [finding()], none);
      isRed(r, /^RED[^\n]*left-pad/m);
      assert.match(r.out, /\b0 waived\b/);
    }
  });

  test(`${script}: a clean scan is green and counts nothing as waived`, (t) => {
    const r = scan(t, script, [], undefined);
    isGreen(r);
    assert.match(r.out, /\b0 waived\b/);
  });

  test(`${script}: a waiver covers one finding only: same package, advisory and path`, (t) => {
    for (const over of [{ package: 'right-pad' }, { advisory: 'GHSA-xxxx-yyyy-zzzz' }, { path: 'tools/node_modules/left-pad' }]) {
      const r = scan(t, script, [finding(), finding(over)], [waiver()]);
      isRed(r, /\b1 waived\b/);
    }
  });

  // --- 2. An expired waiver turns it red --------------------------------------------------------------

  test(`${script}: one valid and one expired waiver: red for the expired one, the other still waived`, (t) => {
    const r = scan(t, script, [finding(), finding(OTHER)], [waiver(), waiver({ ...OTHER, expires: EXPIRED })]);
    isRed(r, /^RED[^\n]*old-glob[^\n]*expired/m);
    assert.match(r.out, /^waived[^\n]*left-pad/m);
    assert.doesNotMatch(r.out, /^RED[^\n]*left-pad/m);
    assert.match(r.out, /\b1 waived\b/, 'the expired one is not counted as waived');
  });

  test(`${script}: a waiver holds through its expiry day and is red the day after`, (t) => {
    isGreen(scan(t, script, [finding()], [waiver()], `${VALID}T23:00:00Z`));
    isRed(scan(t, script, [finding()], [waiver()], '2027-01-11T01:00:00Z'), /^RED[^\n]*left-pad[^\n]*expired/m);
  });

  // --- A malformed waiver is red, never quietly accepted or skipped -----------------------------------

  test(`${script}: an expiry 30 days out is accepted, 31 is red`, (t) => {
    isGreen(scan(t, script, [finding()], [waiver({ expires: '2027-01-20' })]));
    isRed(scan(t, script, [finding()], [waiver({ expires: '2027-01-21' })]), /^RED[^\n]*left-pad[^\n]*30 days/m);
  });

  for (const field of ['reason', 'link', 'expires']) {
    test(`${script}: a waiver with no ${field} is red and names what is missing`, (t) => {
      for (const v of [undefined, '', '  ']) {
        const r = scan(t, script, [finding()], [waiver({ [field]: v })]);
        isRed(r, new RegExp(`^RED[^\\n]*left-pad[^\\n]*${field}`, 'm'));
        assert.match(r.out, /\b0 waived\b/);
      }
    });
  }

  for (const field of ['package', 'advisory', 'path']) {
    test(`${script}: a waiver with no ${field} names no one finding, so it is red`, (t) => {
      isRed(scan(t, script, [finding()], [waiver({ [field]: undefined })]), new RegExp(`^RED[^\\n]*${field}`, 'm'));
    });
  }

  test(`${script}: an expiry that is not a date is red`, (t) => {
    for (const expires of ['soon', '2026-12-32', 30]) isRed(scan(t, script, [finding()], [waiver({ expires })]), /^RED[^\n]*left-pad[^\n]*expires/m);
  });

  test(`${script}: a malformed waiver is red even when the scan is clean`, (t) => {
    isRed(scan(t, script, [], [waiver({ reason: '' })]), /^RED[^\n]*left-pad[^\n]*reason/m);
  });

  test(`${script}: a waivers file that is not a list, or not JSON, is red`, (t) => {
    for (const file of ['{ "waivers": { "a": {} } }', '{ not json']) isRed(scan(t, script, [], file), /^RED[^\n]*waivers/m);
  });

  // --- What can't be waived, and a scan that didn't run -----------------------------------------------

  test(`${script}: a finding that runs in production is red, waiver or not`, (t) => {
    const r = scan(t, script, [finding({ production: true })], [waiver()]);
    isRed(r, /^RED[^\n]*left-pad[^\n]*production/m);
    assert.match(r.out, /\b0 waived\b/);
  });

  test(`${script}: findings that are missing or unreadable are red, never a clean scan`, (t) => {
    for (const file of [undefined, '', '{ not json', '{}', '{ "findings": {} }']) isRed(scan(t, script, file, [waiver()]), /^RED[^\n]*findings/m);
  });
}

// --- Shipped as an optional card, asked at install, proven in prove.mjs --------------------------------

test('a Watch or QA card named scanwaivers offers it, and no level needs it', () => {
  const cards = ['watch', 'qa'].flatMap((m) => JSON.parse(read(`plugin/modules/${m}/module.json`)).cards);
  const card = cards.find((c) => c.id === 'scanwaivers');
  assert.ok(card, `plugin/modules/watch or qa has a card with id "scanwaivers"; ids: ${cards.map((c) => c.id).join(', ')}`);
  assert.match(`${card.name} ${card.sentence}`, /scan/i, 'its name or sentence says what it is about');
  assert.ok(!card.neededBy?.length, 'it is optional: no row pre-ticks it');
});

test('INSTALL.md asks the question and ships the script with the card', () => {
  const install = read('plugin/v0/INSTALL.md');
  assert.match(install, /Is a dependency or image\s+scan red today\?/, 'the install asks the question');
  assert.match(install, /scanwaivers\.mjs/, 'it copies scanwaivers.mjs');
  assert.match(install, /harness\/scan-waivers\.json/, 'it writes the committed file the script reads');
});

test('prove.mjs carries one case per acceptance criterion', () => {
  const prove = read('harness/bin/prove.mjs');
  const seeds = [...prove.matchAll(/^seed\('([^']+)'/gm)].map((m) => m[1]).filter((s) => /waiver/i.test(s) && /scan/i.test(s));
  assert.ok(seeds.some((s) => /valid/i.test(s)), `a seed where a valid waiver makes the scan green; scan waiver seeds: ${JSON.stringify(seeds)}`);
  assert.ok(seeds.some((s) => /expired/i.test(s)), `a seed where an expired waiver turns it red; scan waiver seeds: ${JSON.stringify(seeds)}`);
  assert.match(prove, /scanwaivers\.mjs/, 'the seeds run scanwaivers.mjs');
});
