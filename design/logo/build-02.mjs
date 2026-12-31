// Botracer wordmark "02": Saira Expanded 800 Italic, BOT hollow, RACER solid, mark slanted.
// Letters are turned into paths, so the SVGs need no font.
// Needs the Saira TTF instanced at ital 1, wdth 125, wght 800 (Google Fonts css2 API, non-browser UA)
// and opentype.js:  node design/logo/build-02.mjs <saira.ttf> <dir containing node_modules/opentype.js>
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const [, , ttf, modDir] = process.argv;
const opentype = createRequire(join(modDir, 'x.js'))('opentype.js');
const font = opentype.loadSync(ttf);
const here = dirname(fileURLToPath(import.meta.url));

const S = 200;               // font size in SVG units (mockup: 46px)
const em = (v) => v * S;
const PAD = em(0.2);
const base = em(1);          // baseline y before padding

function build(theme) {
  const ink = '#111111', yellow = '#FFC400', fg = theme === 'dark' ? '#FFFFFF' : ink;
  let x = 0; const out = []; const box = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
  const text = (str, hollow) => {
    const p = font.getPath(str, x, base, S, { kerning: true });
    const d = p.toPathData(2); const bb = p.getBoundingBox();
    box.x1 = Math.min(box.x1, bb.x1); box.x2 = Math.max(box.x2, bb.x2); box.y1 = Math.min(box.y1, bb.y1); box.y2 = Math.max(box.y2, bb.y2);
    out.push(hollow
      ? `<path d="${d}" fill="none" stroke="${fg}" stroke-width="${em(0.035)}" stroke-linejoin="miter"/>`
      : `<path d="${d}" fill="${fg}"/>`);
    x += font.getAdvanceWidth(str, S, { kerning: true });
  };
  text('B', true);
  // the mark: .74em x .72em, border .075em, dot 36%, margin .05em each side, skewX(-12deg) about its centre
  x += em(0.05);
  const w = em(0.74), h = em(0.72), b = em(0.075), top = base - h;
  const cx = x + w / 2, cy = top + h / 2, dw = w * 0.36, dh = h * 0.36;
  out.push(`<g transform="translate(${cx} ${cy}) skewX(-12) translate(${-cx} ${-cy})">` +
    `<rect x="${x + b / 2}" y="${top + b / 2}" width="${w - b}" height="${h - b}" fill="${yellow}" stroke="${theme === 'dark' ? yellow : ink}" stroke-width="${b}"/>` +
    `<rect x="${cx - dw / 2}" y="${cy - dh / 2}" width="${dw}" height="${dh}" fill="${ink}"/></g>`);
  x += w + em(0.05);
  text('T', true);
  text('RACER', false);
  return { body: out.join('\n'), box };
}
for (const t of ['light', 'dark']) {
  const { body, box } = build(t);
  const sw = em(0.035) / 2; // half the hollow stroke sits outside the letter
  const x0 = box.x1 - sw, y0 = box.y1 - sw;
  const W = Math.ceil(box.x2 + sw - x0 + PAD * 2), H = Math.ceil(box.y2 + sw - y0 + PAD * 2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Botracer">
<title>Botracer</title>
<g transform="translate(${(PAD - x0).toFixed(2)} ${(PAD - y0).toFixed(2)})">
${body}
</g>
</svg>
`;
  writeFileSync(join(here, `botracer-02-${t}.svg`), svg);
  console.log(t, W, H);
}
