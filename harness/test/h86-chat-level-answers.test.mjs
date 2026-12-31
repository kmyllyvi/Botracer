// H86 review finding 2: the app's setup assistant must know the default level. suggest_answer checks its value
// against SETUP_KEYS, so the level list has to carry 5 (the default, "run toward your goals") and idk, and idk
// must stay text when stored (Number('idk') is NaN). The prompt must say what 5 means.
import assert from 'node:assert/strict';
import { test } from 'node:test';

let C = null;
try { C = await import('../../plugin/app/chat.mjs'); } catch { /* needs `npm install` in plugin/app */ }

test('the assistant may suggest the default level 5 and "I don\'t know"', { skip: !C && 'chat.mjs needs npm install in plugin/app' }, () => {
  const { SETUP_KEYS, answerValue, systemPrompt } = C._internal;
  assert.ok(SETUP_KEYS.level.includes('5'), 'level 5 is an allowed answer');
  assert.ok(SETUP_KEYS.level.includes('idk'), 'idk is an allowed answer');
  assert.equal(answerValue('level', '5'), 5);
  assert.equal(answerValue('level', 'idk'), 'idk');
  assert.equal(answerValue('team', '1-2'), '1-2');
  const sp = systemPrompt('~/shop');
  assert.match(sp, /- level: 5 \| 1 \| 2 \| idk/);
  assert.match(sp, /5 = run toward your goals, the default/);
  assert.doesNotMatch(sp, /on their own, 1 or 2/);
});
