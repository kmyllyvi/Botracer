// Kimmo, 2026-12-26: "Have the app's Merge use the same script". A repo that ships harness/bin/merge.mjs is merged
// through it, by the Work tab's Merge and by the chat's merge tool alike; a repo without it merges as before.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const base = mkdtempSync(path.join(tmpdir(), 'botracer-merge-script-'));
process.env.BOTRACER_APP_HOME = path.join(base, 'app-home');
const { mergeCommand } = await import('../work.mjs');
const { mergePr } = await import('../gitout.mjs');

// A stub script: writes the pull request it was asked for, refuses #9, merges the rest.
function repoWithScript(name) {
  const d = path.join(base, name); mkdirSync(path.join(d, 'harness', 'bin'), { recursive: true });
  writeFileSync(path.join(d, 'harness', 'autonomy.json'), '{"merge":"all"}');
  writeFileSync(path.join(d, 'harness', 'bin', 'merge.mjs'), `import { writeFileSync } from 'node:fs';
writeFileSync('asked.txt', process.argv[2]); writeFileSync('electron.txt', String(process.env.ELECTRON_RUN_AS_NODE));
if (process.argv[2] === '9') { console.log('Refused: #9 not merged (wait): the Reviewer has not reviewed commit abc1234'); process.exit(1); }
console.log('Merged #' + process.argv[2] + ' into develop.');`);
  return d;
}
// A gh that says the pull request is open and green into develop, and fails anything else (a direct merge).
function fakeGh() {
  const f = path.join(base, 'gh.mjs');
  writeFileSync(f, `#!/usr/bin/env node
if (process.argv[2] === 'pr' && process.argv[3] === 'view') { console.log(JSON.stringify({ baseRefName: 'develop', state: 'OPEN', isDraft: false, statusCheckRollup: [] })); process.exit(0); }
console.error('gh ' + process.argv.slice(2).join(' ') + ': not expected'); process.exit(1);`, { mode: 0o755 });
  return f;
}

test('the Merge button runs the repo\'s merge script when there is one, gh otherwise', () => {
  const d = repoWithScript('btn');
  const c = mergeCommand(d, 12, 'acme/shop');
  assert.equal(c.script, true); assert.notEqual(c.cmd, process.versions.electron ? process.execPath : '', 'never Electron'); assert.match(path.basename(c.cmd), /^node(\.exe)?$/); assert.deepEqual(c.args, [path.join('harness', 'bin', 'merge.mjs'), '12']);
  const p = mergeCommand(d, 12, 'acme/shop', { byPerson: true, head: 'abc123' });   // a person's press: gh, pinned to the head it judged
  assert.equal(p.script, false); assert.deepEqual(p.args, ['pr', 'merge', '12', '--repo', 'acme/shop', '--merge', '--match-head-commit', 'abc123']);
  const plain = path.join(base, 'plain'); mkdirSync(plain);
  const g = mergeCommand(plain, 12, 'acme/shop');
  assert.equal(g.script, false); assert.deepEqual(g.args, ['pr', 'merge', '12', '--repo', 'acme/shop', '--merge']);
});

test('the chat\'s merge goes through the script: its merge and its refusal are what the chat says', async () => {
  const d = repoWithScript('chat'), gh = fakeGh();
  const ok = await mergePr(d, { number: 12 }, { gh });
  assert.equal(ok.ok, true, ok.text); assert.equal(ok.text, 'Merged #12 into develop.');
  assert.equal(readFileSync(path.join(d, 'asked.txt'), 'utf8'), '12');
  assert.equal(readFileSync(path.join(d, 'electron.txt'), 'utf8'), '1', 'run as Node inside the Mac window');
  const no = await mergePr(d, { number: 9 }, { gh });
  assert.equal(no.ok, false); assert.match(no.text, /Reviewer has not reviewed/);
  assert.ok(existsSync(path.join(d, 'asked.txt')));
});
