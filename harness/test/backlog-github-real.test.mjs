// H14 (E13-2): the by-hand run of the GitHub Issues home on a real throwaway repo. Skipped unless run by hand.
// backlog-github.test.mjs proves the door on a fake gh; this file proves the two things only a real GitHub can:
//   1. *confirmed* is read from a real timeline's `labeled` event: who added the label, and on which day.
//      The person running it names the issue they labelled and their own login, so the expected answer comes
//      from them, not from the door being checked.
//   2. close() really closes an issue as *completed*, read back raw through `gh api`, not through the door.
//      It works on an issue it opens itself (and leaves closed); it never adds the `confirmed` label.
//
// By hand, with gh signed in:
//   1. on the throwaway repo, create the label `confirmed` and add it yourself to one open issue
//   2. H14_GH_REPO=owner/name H14_GH_CONFIRMED=<that issue's number> H14_GH_CONFIRMED_BY=<your login> \
//        node --test harness/test/backlog-github.test.mjs harness/test/backlog-github-real.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DOORS = { harness: path.join(ROOT, 'harness/bin/backlog.mjs'), template: path.join(ROOT, 'template/harness/bin/backlog.mjs') };
const { H14_GH_REPO: REPO, H14_GH_CONFIRMED: CONF, H14_GH_CONFIRMED_BY: BY } = process.env;
const HOW = 'by hand: H14_GH_REPO=owner/name H14_GH_CONFIRMED=<n> H14_GH_CONFIRMED_BY=<login>, gh signed in';

function repo() {
  const d = mkdtempSync(path.join(tmpdir(), 'h14-real-'));
  mkdirSync(path.join(d, 'harness'), { recursive: true });
  writeFileSync(path.join(d, 'harness/choices.json'), JSON.stringify({ backlogHome: 'github', backlogRepo: REPO }));
  return d;
}
function ghApi(ep) {
  const r = spawnSync('gh', ['api', ep], { encoding: 'utf8' });
  assert.equal(r.status, 0, `gh api ${ep}: ${r.stderr}`);
  return JSON.parse(r.stdout);
}

for (const which of Object.keys(DOORS)) {
  test(`${which} door: confirmed is read from a real timeline (by hand)`, { skip: !(REPO && CONF && BY) && HOW }, async () => {
    const { open } = await import(pathToFileURL(DOORS[which]).href);
    const it = open(repo()).read(`GH-${Number(CONF)}`);
    assert.ok(it, `GH-${CONF} is a card in ${REPO}`);
    assert.ok(it.labels.includes('confirmed'), `GH-${CONF} carries the confirmed label`);
    assert.ok(it.confirmed, 'a label a person added counts as confirmed');
    assert.equal(it.confirmed.by, BY, 'who added it, from the timeline');
    assert.match(it.confirmed.on, /^\d{4}-\d{2}-\d{2}$/, 'the day it was added, from the timeline');
    assert.match(it.fields.confirmed, new RegExp(`^${BY}, \\d{4}-\\d{2}-\\d{2}`));
  });

  test(`${which} door: close() closes a real issue as completed (by hand)`, { skip: !REPO && HOW }, async () => {
    const { open } = await import(pathToFileURL(DOORS[which]).href);
    const bl = open(repo());
    const id = bl.create({ title: `H14 by-hand run (${which} door): opened and closed by the test`, body: 'A throwaway issue. Safe to delete.', labels: ['confirmed'] });
    assert.match(id, /^GH-\d+$/);
    const n = Number(id.slice(3));
    const made = bl.read(id);
    assert.ok(made && !made.done, 'the new issue is an open card');
    assert.equal(made.confirmed, null, 'a card the door made is never confirmed');
    assert.ok(!made.labels.includes('confirmed'), 'create filtered out the confirmed label');
    assert.equal(bl.close(id), true);
    const raw = ghApi(`repos/${REPO}/issues/${n}`);
    assert.equal(raw.state, 'closed', 'GitHub has the issue closed');
    assert.equal(raw.state_reason, 'completed', 'closed as completed, not as not planned');
    assert.ok(!raw.labels.some((l) => l.name === 'confirmed'), 'the door never added the confirmed label');
    const after = bl.read(id);
    assert.equal(after.done, true);
    assert.equal(after.reason, 'completed');
    assert.equal(bl.close(id), false, 'a closed card is not closed twice');
  });
}
