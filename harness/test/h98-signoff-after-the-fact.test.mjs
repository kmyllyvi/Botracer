// H98 (intake #33, 2026-12-21): sign-off after the fact for work that can ship switched off. An optional
// card, asked at install ("Can a risky change go live switched off?").
//   - The risky changes live in a committed file, `harness/signoffs.json` (settings live in git):
//       { "windowHours": 24,
//         "changes": [ { "id": "new-export", "risk": "reversible" | "customer-facing" | "billing" | "irreversible",
//                        "switchedOff": true, "owner": "ana", "shippedOn": "<ISO time>",
//                        "signedOff": { "by": "...", "on": "..." },   // once someone (or the window) signed it
//                        "yes": { "by": "...", "on": "..." } } ] }    // the recorded yes-before, irreversible acts
//   - `node harness/bin/signoff.mjs [--now <ISO time>] [--write]` reads it and, per change:
//       * reversible, switched off, a named owner, not signed, shipped more than windowHours ago → auto-signed:
//         prints "auto-signed <id>" with the owner; with --write records signedOff { by: "auto", on: <now> }.
//       * inside the window, no owner, or not switched off → not auto-signed (prints "waiting <id>").
//       * customer-facing or billing → never auto-signed, however long it waits ("never auto-signs").
//       * irreversible with no recorded yes → RED, exit 1, naming the change and "no recorded yes".
//     Exit 0 when nothing is red.
//   - The install ships the same script (template/harness/bin/, byte for byte) behind a Build or QA card
//     (`signoff` in plugin/modules/), INSTALL.md asks the question, and prove.mjs carries one seed per
//     acceptance criterion.
// The script runs in small throw-away trees (both the harness copy and the template copy), so the cases
// change nothing in this repo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const SCRIPTS = ['harness/bin/signoff.mjs', 'template/harness/bin/signoff.mjs'];

const SHIPPED = '2026-12-20T09:00:00Z';
const AFTER = '2026-12-21T10:00:00Z'; // 25 h after SHIPPED: past a 24 h window
const INSIDE = '2026-12-20T20:00:00Z'; // 11 h after SHIPPED: inside it
const change = (over = {}) => ({ id: 'new-export', risk: 'reversible', switchedOff: true, owner: 'ana', shippedOn: SHIPPED, ...over });

function tree(script, changes, windowHours = 24) {
  const d = mkdtempSync(path.join(tmpdir(), 'h98-'));
  mkdirSync(path.join(d, 'harness/bin'), { recursive: true });
  cpSync(path.join(ROOT, script), path.join(d, 'harness/bin/signoff.mjs'));
  writeFileSync(path.join(d, 'harness/signoffs.json'), `${JSON.stringify({ windowHours, changes }, null, 2)}\n`);
  return d;
}
const signoff = (d, ...args) => {
  const r = spawnSync(process.execPath, [path.join(d, 'harness/bin/signoff.mjs'), ...args], { cwd: d, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};
const saved = (d) => JSON.parse(readFileSync(path.join(d, 'harness/signoffs.json'), 'utf8')).changes;

test('the script exists, and the install ships the same copy', () => {
  for (const s of SCRIPTS) assert.ok(existsSync(path.join(ROOT, s)), `${s} exists`);
  assert.equal(read(SCRIPTS[1]), read(SCRIPTS[0]), 'template/harness/bin/signoff.mjs is byte for byte harness/bin/signoff.mjs');
});

for (const script of SCRIPTS) {
  // --- 1. A switched-off reversible change with a named owner auto-signs after the window ---------------

  test(`${script}: a switched-off reversible change with a named owner auto-signs after the window`, () => {
    const d = tree(script, [change()]);
    const r = signoff(d, '--now', AFTER, '--write');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /auto-signed new-export/, 'it says the change auto-signed');
    assert.match(r.out, /ana/, 'it names the owner who did not act');
    const [c] = saved(d);
    assert.equal(c.signedOff?.by, 'auto', `--write records the sign-off as "auto": ${JSON.stringify(c)}`);
    assert.ok(c.signedOff?.on, 'with the time it signed');
  });

  test(`${script}: without --write it reports, and the file stays as it was`, () => {
    const d = tree(script, [change()]);
    const r = signoff(d, '--now', AFTER);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /auto-signed new-export/);
    assert.equal(saved(d)[0].signedOff, undefined, 'nothing written without --write');
  });

  test(`${script}: inside the window it waits`, () => {
    const d = tree(script, [change()]);
    const r = signoff(d, '--now', INSIDE, '--write');
    assert.equal(r.code, 0, r.out);
    assert.doesNotMatch(r.out, /auto-signed/, r.out);
    assert.match(r.out, /waiting new-export/);
    assert.equal(saved(d)[0].signedOff, undefined);
  });

  test(`${script}: the window comes from the file`, () => {
    const d = tree(script, [change()], 48);
    const r = signoff(d, '--now', AFTER, '--write');
    assert.doesNotMatch(r.out, /auto-signed/, `25 h is inside a 48 h window:\n${r.out}`);
    assert.equal(saved(d)[0].signedOff, undefined);
  });

  test(`${script}: no named owner, or not switched off, never auto-signs`, () => {
    const d = tree(script, [change({ id: 'no-owner', owner: '' }), change({ id: 'live-now', switchedOff: false })]);
    const r = signoff(d, '--now', AFTER, '--write');
    assert.doesNotMatch(r.out, /auto-signed/, r.out);
    for (const c of saved(d)) assert.equal(c.signedOff, undefined, `${c.id} stays unsigned`);
  });

  test(`${script}: a change the owner already signed is left alone`, () => {
    const by = { by: 'ana', on: '2026-12-20T12:00:00Z' };
    const d = tree(script, [change({ signedOff: by })]);
    const r = signoff(d, '--now', AFTER, '--write');
    assert.equal(r.code, 0, r.out);
    assert.doesNotMatch(r.out, /auto-signed/, r.out);
    assert.deepEqual(saved(d)[0].signedOff, by);
  });

  // --- 2. Customer-facing never auto-signs; irreversible with no recorded yes fails -------------------

  test(`${script}: a customer-facing change never auto-signs, however long it waits`, () => {
    const d = tree(script, [change({ id: 'new-checkout-copy', risk: 'customer-facing' })]);
    const r = signoff(d, '--now', '2027-03-01T00:00:00Z', '--write');
    assert.equal(r.code, 0, `it waits on the owner; that is not red:\n${r.out}`);
    assert.doesNotMatch(r.out, /auto-signed/, r.out);
    assert.match(r.out, /new-checkout-copy[^\n]*never auto-signs/, 'it says why it waits');
    assert.equal(saved(d)[0].signedOff, undefined);
  });

  test(`${script}: billing work never auto-signs either`, () => {
    const d = tree(script, [change({ id: 'new-invoice-run', risk: 'billing' })]);
    const r = signoff(d, '--now', '2027-03-01T00:00:00Z', '--write');
    assert.doesNotMatch(r.out, /auto-signed/, r.out);
    assert.match(r.out, /new-invoice-run[^\n]*never auto-signs/);
    assert.equal(saved(d)[0].signedOff, undefined);
  });

  test(`${script}: an irreversible act with no recorded yes fails`, () => {
    const d = tree(script, [change({ id: 'bulk-send', risk: 'irreversible', switchedOff: false })]);
    const r = signoff(d, '--now', AFTER, '--write');
    assert.equal(r.code, 1, `exit 1 with no recorded yes:\n${r.out}`);
    assert.match(r.out, /RED/, r.out);
    assert.match(r.out, /bulk-send/, 'it names the change');
    assert.match(r.out, /no recorded yes/i, 'it says what is missing');
    assert.equal(saved(d)[0].signedOff, undefined, 'and signs nothing');
  });

  test(`${script}: an irreversible act with a recorded yes goes`, () => {
    const d = tree(script, [change({ id: 'bulk-send', risk: 'irreversible', switchedOff: false, yes: { by: 'ana', on: '2026-12-19T09:00:00Z' } })]);
    const r = signoff(d, '--now', AFTER);
    assert.equal(r.code, 0, r.out);
    assert.doesNotMatch(r.out, /RED/, r.out);
  });

  test(`${script}: an irreversible act switched off still needs the yes; the switch doesn't stand in for it`, () => {
    const d = tree(script, [change({ id: 'delete-old-accounts', risk: 'irreversible', switchedOff: true })]);
    const r = signoff(d, '--now', AFTER, '--write');
    assert.equal(r.code, 1, r.out);
    assert.doesNotMatch(r.out, /auto-signed/, r.out);
    assert.match(r.out, /delete-old-accounts[^\n]*no recorded yes/i);
  });

  test(`${script}: one red change fails the run, the others are still reported`, () => {
    const d = tree(script, [change(), change({ id: 'bulk-send', risk: 'irreversible' })]);
    const r = signoff(d, '--now', AFTER, '--write');
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /auto-signed new-export/, r.out);
    assert.match(r.out, /bulk-send[^\n]*no recorded yes/i, r.out);
  });
}

// --- Shipped as an optional card, asked at install, proven in prove.mjs --------------------------------

test('a Build or QA card named signoff offers it', () => {
  const cards = ['build', 'qa'].flatMap((m) => JSON.parse(read(`plugin/modules/${m}/module.json`)).cards.map((c) => ({ ...c, module: m })));
  const card = cards.find((c) => c.id === 'signoff');
  assert.ok(card, `plugin/modules/build or qa has a card with id "signoff"; ids: ${cards.map((c) => c.id).join(', ')}`);
  assert.match(`${card.name} ${card.sentence}`, /sign/i, 'its name or sentence says what it does');
});

test('INSTALL.md asks the question and ships the script with the card', () => {
  const install = read('plugin/v0/INSTALL.md');
  assert.match(install, /Can a risky change go live switched off\?/, 'the install asks the question');
  assert.match(install, /signoff\.mjs/, 'it copies signoff.mjs');
  assert.match(install, /harness\/signoffs\.json/, 'it writes the committed file the script reads');
});

test('prove.mjs carries one case per acceptance criterion', () => {
  const prove = read('harness/bin/prove.mjs');
  const seeds = [...prove.matchAll(/^seed\('([^']+)'/gm)].map((m) => m[1]).filter((s) => /sign/i.test(s));
  assert.ok(seeds.some((s) => /auto-sign/i.test(s) && /switched.off|reversible/i.test(s)), `a seed where a switched-off reversible change auto-signs; sign seeds: ${JSON.stringify(seeds)}`);
  assert.ok(seeds.some((s) => /customer-facing/i.test(s) && /irreversible/i.test(s)), `a seed where a customer-facing change never auto-signs and an irreversible one with no yes fails; sign seeds: ${JSON.stringify(seeds)}`);
  assert.match(prove, /signoff\.mjs/, 'the seeds run signoff.mjs');
});

// Review of #113: a typo in harness/signoffs.json goes red instead of passing or signing work early.
for (const script of SCRIPTS) {
  test(`${script}: a settings typo is red, never green and never an early sign-off`, () => {
    const early = signoff(tree(script, [change()], '24h'), '--now', '2026-12-20T09:01:00Z', '--write');
    assert.equal(early.code, 1, early.out); assert.match(early.out, /windowHours "24h" is not a positive number/); assert.doesNotMatch(early.out, /auto-signed/);
    for (const w of [0, -5]) assert.equal(signoff(tree(script, [change()], w), '--now', AFTER).code, 1, `windowHours ${w}`);
    const cap = signoff(tree(script, [change({ risk: 'Irreversible' })]), '--now', AFTER);
    assert.equal(cap.code, 1, cap.out); assert.match(cap.out, /risk "Irreversible" is not one of/);
    const none = signoff(tree(script, [change({ risk: undefined })]), '--now', AFTER);
    assert.equal(none.code, 1, none.out);
    const d = tree(script, []); writeFileSync(path.join(d, 'harness/signoffs.json'), JSON.stringify({ windowHours: 24, changes: { a: change() } }));
    const obj = signoff(d, '--now', AFTER);
    assert.equal(obj.code, 1, obj.out); assert.match(obj.out, /changes is not a list/);
    const unshipped = signoff(tree(script, [change({ shippedOn: null })]), '--now', AFTER, '--write');
    assert.equal(unshipped.code, 0, unshipped.out); assert.match(unshipped.out, /waiting new-export: no shippedOn/); assert.doesNotMatch(unshipped.out, /auto-signed/);
    const text = signoff(tree(script, [change({ switchedOff: 'false' })]), '--now', AFTER, '--write');
    assert.equal(text.code, 1, text.out); assert.match(text.out, /switchedOff "false" is not true or false/); assert.doesNotMatch(text.out, /auto-signed/);
  });
}

test('INSTALL.md offers the card in every repo and spells out the hourly job that commits and tells the owner', () => {
  const t = read('plugin/v0/INSTALL.md');
  assert.match(t, /Sign-off after the fact is the\s+exception/);
  assert.match(t, /\[ \] Sign-off after the fact/);
  assert.match(t, /\| Sign-off after the fact \(`signoff`, build\) \|/);
  assert.match(t, /"signoff": \{ "on": false \}/);
  assert.match(t, /\| `signoff` \| G16:/);
  assert.match(t, /commits\s+`harness\/signoffs\.json` alone/); assert.match(t, /through the alert route/);
  assert.match(t, /keeps going on exit 1/); assert.match(t, /`work\/signoffs`/); assert.match(t, /`pr-review\.mjs`\) and `merge\.mjs` under the/);
});

// Review of #113, round 3: every script the signoff step names ships in the template, and the job says
// what happens where an agent may not merge.
test('every script the signoff install step names is in template/harness/bin/, and a base an agent may not merge waits for a person', () => {
  const t = read('plugin/v0/INSTALL.md');
  const step = t.slice(t.indexOf('- **Sign-off after the fact**'), t.indexOf('**G17.'));
  const named = [...new Set([...step.matchAll(/`([\w-]+\.mjs)`/g)].map((m) => m[1]))];
  for (const f of ['signoff.mjs', 'pr-review.mjs', 'merge.mjs']) assert.ok(named.includes(f), `${f} is named in the step`);
  for (const f of named) assert.ok(existsSync(path.join(ROOT, 'template/harness/bin', f)), `template/harness/bin/${f} ships`);
  assert.equal(read('template/harness/bin/merge.mjs'), read('harness/bin/merge.mjs'), 'the template merge.mjs is byte for byte the repo one');
  assert.match(step, /waits for a person and the alert says so/);
  assert.match(step, /brings the base in/); assert.match(step, /whenever that pull request\s+is open, signed this run or not/);
  assert.match(step, /tried again on the next run/); assert.match(step, /still open a day after it opened/);
});
