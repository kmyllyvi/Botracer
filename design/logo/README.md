# Botracer wordmark

Two versions, both B[mark]T RACER with hollow BOT and solid RACER.

## 02 (the one picked, 2026-11-25)

Saira Expanded 800 Italic (OFL), letters turned into paths, so no font is needed to show it. The
mark is slanted 12° to match the italic. Files: `botracer-02-light.*` and `botracer-02-dark.*`
(SVG, PNG 1273×228, @2x 2546×456, transparent). Rebuild with `build-02.mjs` (how to run it is at
the top of the file).

## Drawn version

B[mark]T RACER: the app's yellow square (ink frame, ink dot) stands in for the O. BOT is hollow,
RACER is solid, the whole word leans 14°. The letters are drawn as shapes in `build.mjs`, not
set in a font, so the logo needs no font to show.

| File | Use on |
|---|---|
| `botracer-light.svg` / `.png` / `@2x.png` | White or light backgrounds |
| `botracer-dark.svg` / `.png` / `@2x.png` | Ink (#111) or dark backgrounds |

PNGs have a transparent background (1129×160 and 2258×320). Change a letter or spacing in
`build.mjs`, run `node design/logo/build.mjs`, then export the PNGs again from the SVGs.

At small sizes (under ~200px wide) the hollow B and T get thin; a solid small version is still
to do if we need one.

## Tab icon

The square on its own, upright (a slant blurs at 16px): `favicon.svg`, `favicon-16.png`,
`favicon-32.png`, `favicon-512.png`, and `apple-touch-icon.png` (180, white ground). The
installer app carries it inline in `plugin/app/index.html`. For a website:

```html
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
```
