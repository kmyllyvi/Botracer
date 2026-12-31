// H1: tilde() shows the home folder itself as ~ (and only real home paths get ~).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homedir } from 'node:os';
import { tilde } from '../lib.mjs';

test('the home folder itself is ~', () => {
  assert.equal(tilde(homedir()), '~');
});

test('a folder inside home is ~/x', () => {
  assert.equal(tilde(homedir() + '/x'), '~/x');
});

test('a path that only starts with the same letters stays as it is', () => {
  const p = homedir() + 'x';
  assert.equal(tilde(p), p);
});
