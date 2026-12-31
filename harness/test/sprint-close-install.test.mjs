// H51 AC4 (Kimmo, 2026-12-12): the installer ships tidy and the sprint close (Close sprint, then Merge and close)
// as a part that is on by default and that the owner can switch off with a setting in git; the component map
// gets a line for it.
//   INSTALL.md  names the part, says it is on by default, how to switch it off, and the committed file that holds
//               the switch (harness/*.json)
//   template/   carries tidy (harness/bin/tidy.mjs) and the close's playbook (harness/playbooks/sprint-close.md)
//   map.json    (template/harness/dashboard/map.json) has a part whose files include tidy and the close;
//               docs/component-map/titles.json gives it a ref; a plugin/modules/*/module.json places it
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const map = JSON.parse(read('template/harness/dashboard/map.json'));
const isClosePart = (p) => (p.files || []).some((f) => /harness\/bin\/tidy\.mjs$/.test(f)) && (p.files || []).some((f) => /sprint-close/.test(f));
const part = () => (map.parts || []).find(isClosePart);

test('template/ carries tidy and the sprint close playbook', () => {
  assert.ok(existsSync(path.join(ROOT, 'template/harness/bin/tidy.mjs')), 'template/harness/bin/tidy.mjs');
  assert.ok(existsSync(path.join(ROOT, 'template/harness/playbooks/sprint-close.md')), 'template/harness/playbooks/sprint-close.md');
  const pb = read('template/harness/playbooks/sprint-close.md');
  assert.match(pb, /Merge and close/, 'the shipped playbook says what Merge and close does');
  assert.match(pb, /tidy/i, 'the shipped playbook runs tidy');
  assert.match(pb, /Left to decide/i, 'the shipped playbook ends with what is left to decide');
});

test('the component map has the part: files, a ref, a module', () => {
  const p = part();
  assert.ok(p, 'a part in template/harness/dashboard/map.json whose files include harness/bin/tidy.mjs and the sprint-close playbook');
  assert.ok(p.name && p.short && p.plain, `the part has a name, a short line and plain text: ${JSON.stringify(p)}`);
  assert.match(`${p.name} ${p.short} ${p.plain}`, /close/i);
  // A public clone has no private/ folder and leaves the component map out (Q63): skip the ref there. Where the
  // map is present it is always checked, and a checkout with private/ still fails when it is missing.
  if (existsSync(path.join(ROOT, 'docs/component-map')) || existsSync(path.join(ROOT, 'private'))) {
    const titles = JSON.parse(read('docs/component-map/titles.json'));
    assert.ok(titles[p.id]?.ref, `docs/component-map/titles.json gives ${p.id} a ref`);
  }
  const modules = readdirSync(path.join(ROOT, 'plugin/modules')).map((m) => path.join('plugin/modules', m, 'module.json')).filter((f) => existsSync(path.join(ROOT, f)));
  assert.ok(modules.some((f) => read(f).includes(`"${p.id}"`)), `a plugin/modules/*/module.json names ${p.id}`);
});

test('INSTALL.md ships it on by default, switchable off by a setting in git', () => {
  const p = part();
  assert.ok(p, 'the part exists in map.json (see the test above)');
  const install = read('plugin/v0/INSTALL.md');
  const paras = install.split(/\n\s*\n/).filter((t) => t.includes(p.id) || /Merge and close/.test(t));
  assert.ok(paras.length, `INSTALL.md names the part (${p.id}) or Merge and close`);
  const text = paras.join('\n\n');
  assert.match(text, /tidy/i, 'it says tidy is part of it');
  assert.match(text, /on by default/i, 'it says the part is on by default');
  assert.match(text, /switch(ed)? (it )?off|turn(ed)? (it )?off/i, 'it says how the owner switches it off');
  const setting = /`(harness\/[\w.-]+\.json)`/.exec(text)?.[1];
  assert.ok(setting, 'it names the committed file (harness/*.json) that holds the switch');
});
