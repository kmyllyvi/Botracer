// Refine's spending stop: was a hard-coded $1, which real refines hit ("The PM stopped: error_max_budget_usd").
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env.BOTRACER_APP_HOME = mkdtempSync(path.join(tmpdir(), 'botracer-refine-budget-'));
delete process.env.BOTRACER_REFINE_BUDGET;
const WORK = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'work.mjs')).href;
const W = await import(WORK);

test('the stop is $3 by default, not $1', () => assert.equal(W.REFINE_BUDGET_USD, 3));

test('reaching the stop says so in plain words', () => {
  const m = W.refineStopMessage('error_max_budget_usd');
  assert.match(m, /spending stop \(\$3\)/);
  assert.match(m, /nothing was written/);
  assert.doesNotMatch(m, /error_max_budget_usd/);
});

test('other stops keep their reason', () => assert.equal(W.refineStopMessage('error_max_turns'), 'The PM stopped: error_max_turns'));

test('BOTRACER_REFINE_BUDGET sets it; junk falls back to 3', () => {
  const val = v => execFileSync(process.execPath, ['--input-type=module', '-e', `import(${JSON.stringify(WORK)}).then(W => console.log(W.REFINE_BUDGET_USD))`],
    { env: { ...process.env, BOTRACER_REFINE_BUDGET: v } }).toString().trim();
  assert.equal(val('7'), '7');
  assert.equal(val('abc'), '3');
});
