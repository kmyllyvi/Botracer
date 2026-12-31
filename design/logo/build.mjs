// Botracer wordmark: B[mark]T RACER, hand-drawn letter shapes (no font).
// Run: node design/logo/build.mjs  -> botracer-light.svg, botracer-dark.svg
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));

// Letters on a 100-high grid, stroke 22, drawn upright; the whole word is slanted afterwards.
const L = {
  B: { w: 120, d: 'M0 0H100L120 20V38L110 50L120 62V80L100 100H0Z M22 22H98V39H22Z M22 61H98V78H22Z' },
  T: { w: 116, d: 'M0 0H116V22H69V100H47V22H0Z' },
  R: { w: 122, d: 'M0 0H100L120 20V42L104 58L122 100H98L82 62H22V100H0Z M22 22H98V40H22Z' },
  A: { w: 124, d: 'M0 100V30L30 0H124V100H102V70H22V100Z M40 22H102V48H22V40Z' },
  C: { w: 116, d: 'M30 0H116V22H38L22 38V62L38 78H116V100H30L0 70V30Z' },
  E: { w: 116, d: 'M30 0H116V22H22V39H104V61H22V78H116V100H30L0 70V30Z' },
};
const GAP = 14, SLANT = -14, PAD = 30, MARK_W = 104, BORDER = 8;

function svg(theme) {
  const ink = '#111111', yellow = '#FFC400';
  const fg = theme === 'dark' ? '#FFFFFF' : ink;
  const markBorder = theme === 'dark' ? yellow : ink;
  const markDot = ink;
  let x = 0; const parts = [];
  const glyph = (ch, outline) => {
    const g = L[ch];
    parts.push(outline
      ? `<g transform="translate(${x} 0)"><clipPath id="c${ch}${theme}"><path d="${g.d}" clip-rule="evenodd"/></clipPath><path d="${g.d}" fill="none" stroke="${fg}" stroke-width="10" clip-path="url(#c${ch}${theme})"/></g>`
      : `<path transform="translate(${x} 0)" d="${g.d}" fill="${fg}" fill-rule="evenodd"/>`);
    x += g.w + GAP;
  };
  glyph('B', true);
  const b = BORDER, dot = 36;
  parts.push(`<rect x="${x + b / 2}" y="${b / 2}" width="${MARK_W - b}" height="${100 - b}" fill="${yellow}" stroke="${markBorder}" stroke-width="${b}"/>`,
    `<rect x="${x + (MARK_W - dot) / 2}" y="${(100 - dot) / 2}" width="${dot}" height="${dot}" fill="${markDot}"/>`);
  x += MARK_W + GAP;
  glyph('T', true);
  x += 6; // a hair more air between BOT and RACER
  for (const ch of 'RACER') glyph(ch, false);
  const wordW = x - GAP;
  const shift = Math.tan(-SLANT * Math.PI / 180) * 100; // bottom moves left by this much
  const W = Math.ceil(wordW + shift + PAD * 2), H = 100 + PAD * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Botracer">
<title>Botracer</title>
<g transform="translate(${PAD + shift} ${PAD}) skewX(${SLANT})">
${parts.join('\n')}
</g>
</svg>
`;
}
for (const t of ['light', 'dark']) writeFileSync(join(here, `botracer-${t}.svg`), svg(t));
console.log('wrote botracer-light.svg, botracer-dark.svg');
