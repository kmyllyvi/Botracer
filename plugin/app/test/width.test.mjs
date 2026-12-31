// H20: the installer's own screens adapt to the window width (1100-1920 px), not only the designer.
// Static guard on plugin/app/index.html; the done-when also needs a real Chrome run at
// 1100, 1280, 1440 and 1920 wide (no sideways scroll, no overlap) before the item is done.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');

// Collect @media (max-width:N) blocks with their bodies (brace-matched).
function mediaBlocks(src) {
  const out = [];
  const re = /@media\s*\(\s*max-width\s*:\s*(\d+)px\s*\)\s*\{/g;
  let m;
  while ((m = re.exec(src))) {
    let depth = 1, i = re.lastIndex;
    while (i < src.length && depth) { if (src[i] === '{') depth++; else if (src[i] === '}') depth--; i++; }
    out.push({ width: Number(m[1]), body: src.slice(re.lastIndex, i - 1) });
  }
  return out;
}

test('body min-width is gone or below 1100px', () => {
  const body = css.match(/(^|[}\s])body\s*\{([^}]*)\}/);
  assert.ok(body, 'body rule found');
  const mw = body[2].match(/min-width\s*:\s*(\d+)px/);
  if (mw) assert.ok(Number(mw[1]) < 1100, `body min-width is ${mw[1]}px; must go or drop below 1100`);
});

test('no element keeps a fixed min-width of 1100px or more', () => {
  const wide = [...css.matchAll(/min-width\s*:\s*(\d+)px/g)].map(m => Number(m[1])).filter(n => n >= 1100);
  assert.deepEqual(wide, [], 'a min-width >= 1100px forces sideways scroll in a half-width window');
});

test('narrow-window rules cover the shell (rail, top bar, chat bar), not only the Overview', () => {
  const blocks = mediaBlocks(css).filter(b => b.width >= 1100);
  const shell = blocks.filter(b => !/body\[data-screen=home\]/.test(b.body) || /\.rail|\.top|\.chat/.test(b.body))
    .map(b => b.body).join('\n');
  for (const part of ['.rail', '.top', '.chat']) {
    assert.ok(shell.includes(part),
      `no @media (max-width >= 1100px) rule touches ${part}; it must wrap or shrink at 1100-1280 wide`);
  }
});

test('narrow-window rules reach the other screens, not only Overview tiles', () => {
  const body = mediaBlocks(css).filter(b => b.width >= 1100).map(b => b.body).join('\n');
  const selectors = [...body.matchAll(/([^{}]+)\{/g)].map(m => m[1].trim());
  const nonOverview = selectors.filter(s => !/^\.ov|data-screen=home/.test(s));
  assert.ok(nonOverview.length > 0, 'every >=1100px rule today targets the Overview only');
});
