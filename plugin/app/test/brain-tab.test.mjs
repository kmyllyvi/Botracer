// H62 (E14): the app's Brain tab shows one picture and "Build your AI brain" marked coming,
// and nothing in it can be pressed. Static guard on plugin/app/index.html; the real-app check is a
// headless Chrome run on the served app (see the card).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('Home has a Brain tab', () => {
  const tabs = html.match(/const HTABS = (\[.*\]);/);
  assert.ok(tabs, 'HTABS found');
  assert.ok(JSON.parse(tabs[1].replace(/'/g, '"')).some(([id, label]) => id === 'brain' && label === 'Brain'));
  assert.match(html, /homeTab === 'brain'\) body = brainBody\(\)/);
});

test('the tab shows the picture and "Build your AI brain" marked coming, with nothing to press', () => {
  const src = html.match(/function brainBody\(\) \{[\s\S]*?\n\}\n/);
  assert.ok(src, 'brainBody found');
  const out = new Function(`${src[0]}; return brainBody();`)();
  assert.match(out, /<svg [^>]*role="img"/, 'one picture');
  assert.equal((out.match(/<svg /g) || []).length, 1, 'only one picture');
  for (const part of ['What the project knows', 'Outside tools', 'The Brain', 'AI agents', 'The harness']) assert.ok(out.includes(part), part);
  assert.match(out, /Build your AI brain<\/span><span class="mark">coming<\/span>/);
  assert.doesNotMatch(out, /<button|<a |<input|data-act|data-htab|onclick/, 'nothing in the tab can be pressed');
});
