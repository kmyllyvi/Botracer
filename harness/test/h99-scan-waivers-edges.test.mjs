// H99: the edges beside h99-scan-waivers.test.mjs, where a typo or a leftover could read as green.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ID = { package: 'left-pad', advisory: 'GHSA-aaaa-bbbb-cccc', path: 'node_modules/left-pad' };
const finding = (over = {}) => ({ ...ID, production: false, ...over });
const waiver = (over = {}) => ({ ...ID, reason: 'build tool only', link: 'https://example.com/1', expires: '2027-01-10', ...over });

function scan(t, findings, waivers, args = ['--now', '2026-12-21T10:00:00Z']) {
  const d = mkdtempSync(path.join(tmpdir(), 'h99e-'));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
  cpSync(path.join(ROOT, 'harness/bin/scanwaivers.mjs'), path.join(d, 'harness/bin/scanwaivers.mjs'));
  writeFileSync(path.join(d, 'harness/scan-waivers.json'), JSON.stringify({ waivers }));
  if (findings) writeFileSync(path.join(d, 'findings.json'), JSON.stringify({ findings }));
  const r = spawnSync(process.execPath, ['harness/bin/scanwaivers.mjs', ...(findings ? ['--findings', 'findings.json'] : []), ...args], { cwd: d, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}
const red = (r, why) => { assert.equal(r.code, 1, r.out); assert.match(r.out, why); };

test('a finding that does not say true or false for production is treated as production', (t) => {
  for (const production of [undefined, null, 'false']) red(scan(t, [finding({ production })], [waiver()]), /^RED[^\n]*left-pad[^\n]*production/m);
});

test('a finding with no package, advisory or path is red', (t) => {
  for (const f of ['package', 'advisory', 'path']) red(scan(t, [finding({ [f]: undefined })], []), new RegExp(`^RED[^\\n]*missing ${f}`, 'm'));
  red(scan(t, [null], []), /^RED[^\n]*findings/m);
});

test('a link that is not a web address is red, and so is an entry that is not an object', (t) => {
  red(scan(t, [finding()], [waiver({ link: 'ask ana' })]), /^RED[^\n]*left-pad[^\n]*link/m);
  red(scan(t, [], [null]), /^RED[^\n]*malformed waiver/m);
});

test('an expired waiver is red even when no finding matches it; a valid unused one is only named', (t) => {
  red(scan(t, [], [waiver({ expires: '2026-12-20' })]), /^RED[^\n]*left-pad[^\n]*expired/m);
  const r = scan(t, [], [waiver()]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /^unused left-pad/m);
});

test('an expired waiver beside a renewed one for the same finding is red until it is removed', (t) => {
  red(scan(t, [finding()], [waiver(), waiver({ expires: '2026-12-20' })]), /^RED[^\n]*left-pad[^\n]*expired/m);
});

test('no --findings, or a --now that is not a time, is red and not a crash', (t) => {
  red(scan(t, null, []), /^RED[^\n]*findings/m);
  for (const now of [['--now', 'soon'], ['--now']]) red(scan(t, [], [], now), /^RED[^\n]*--now/m);
});

test('INSTALL.md lists the card in the picker, in choices.json and in what each part writes', () => {
  const install = readFileSync(path.join(ROOT, 'plugin/v0/INSTALL.md'), 'utf8');
  assert.match(install, /\(`scanwaivers`, watch\) \|/);
  assert.match(install, /"scanwaivers": \{ "on": false \}/);
  assert.match(install, /\| `scanwaivers` \| G14:/);
});

// Review of H99: the picker example left the card out, and an expiry on a quiet repo told nobody.
test('the picker message shows the card under Watch', () => {
  const install = readFileSync(path.join(ROOT, 'plugin/v0/INSTALL.md'), 'utf8');
  assert.match(install, /^Watch: \.\.\.\n(?: {2}\[.*\n)*? {2}\[.*\[ \] Scan waivers that run out$/m);
});

test('INSTALL.md has the daily job tell the owner what is red, and says what to do with no scheduler', () => {
  const install = readFileSync(path.join(ROOT, 'plugin/v0/INSTALL.md'), 'utf8');
  const card = install.match(/^- \*\*Scan waivers that run out\*\*[\s\S]*?(?=\n\n|\n- \*\*)/m)?.[0].replace(/\s+/g, ' ') ?? '';
  assert.match(card, /sends the `RED` lines to the owner[^.]*through the alert route \(`ALERT_WEBHOOK` when Alerts is ticked, else the run log, which says \*not delivered to a person\*\)/);
  assert.match(card, /else a \*Finish setup\* item naming the job/);
  assert.match(card, /ends red when the script did/);
});
