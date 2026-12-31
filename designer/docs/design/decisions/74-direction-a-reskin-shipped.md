# 74. Direction A "Swiss signage" reskin, slice 1 (shipped)

Date: 2026-11-11. Built from: the Doop frame "A · Canvas" (1440x900, exported to `docs/design/product/direction-a/`, since 2026-11-13 `design/designer/` at the repo root) as briefed in chat; Kimmo approved slice 1 on 2026-11-11 and chose "Reskin only". Related: `docs/design/ux/36-canvas-alt-direction.md`, decision 72 (three-row header, kept), decision 73 (comparison row, restyled), decision 64/71/33 (no new hue on Risks, Cost, Compare).

## What shipped
Tokens, fonts and chrome across Canvas, Tools, Analysis and Compare. No DOM, id, layout rule, JS or figure changed (JS untouched; `node --check` clean).
- **Font:** Inter Tight 400-800 replaces Instrument Sans; one Google Fonts `<link>` (`Inter+Tight:wght@400;500;600;700;800` + IBM Plex Mono). Mono is now also used for money and numbers in the inspector, chips and the comparison band.
- **Tokens:** the three theme blocks were rewritten. Old semantic names kept and remapped; spec names added (`--ink --dim --rule --lane --yellow --cobalt --orange --green --hl`), plus `--ink-on --on-type --split-fill --chip-bg --band-*` helpers. `--shadow` is `none`.
- **Radii:** every `border-radius:Npx` in the stylesheet became `0` (87 declarations). Only circles (ports, lane dots, tip dots, the note dot) keep `50%`.
- **Header:** 2px ink bottom rule; yellow brand mark (CSS `::before` on `.brand-name`); segmented view tabs (ink-filled active, `--hl` hover); 32px Undo/Redo with 1px #CCC border; Layout/Level as plain text triggers; File as a yellow button with a 2px ink border, 34px; Project/Workflow/Level as a breadcrumb (native selects kept; Level ink-filled, mono).
- **Canvas:** lanes `--lane` with dashed dividers and "01 Plan" numbering by CSS counter (labels untouched in JS); ink 1.6px connections; node cards with a 2px ink border and an 8px type-colour bar (`.node::before`, picked with `:has(.badge-*)`); yellow 5px ring for priciest and dragging; chips per spec; ports nudged 1px so connection endpoints do not move (card border went 1px to 2px).
- **Inspector:** 2px ink left border; inspector inputs 36px, 2px ink, 15px/600.
- **Comparison row:** ink band, yellow 800 caption, mono 22px numbers, 15px #DDD labels, `--band-good` light green for the "cheaper" statement.
- **Analysis / Tools / Compare:** 2px ink borders on primary panels, caption styling, ink-filled level pills. Heat tokens and the run line were not touched. No new hue on Risks, Cost or Compare; the Compare delta row keeps its existing green/red.

## Dark-mode values chosen
Ink and white invert (`--ink #F2F2F0`, `--bg #0E0E0E`, `--surface #151515`, `--surface-2 #1F1F1E`, `--rule #333`, `--dim #A8A8A4`, `--lane #1C1C1B`), yellow stays `#FFC400`. Lightened: cobalt `#8DA2FF`, orange `#FF8A63`, green `#4FC48A`; text shades `--type-gate #FF9A78`, `--type-tool #4FC48A`, augmented solid `#C696B1`; `--hl #3A3412`. Icons on type fills turn dark (`--on-type #111`). The comparison band stays black (`#000`) with white text so the yellow caption keeps 11.8:1. All dark text/background pairs checked at 7:1 or better except the decorative breadcrumb separator.

## Deviations from the brief (all deliberate)
- **Orange and green text.** The spec orange `#E8562A` is 3.6:1 on white and green `#1E8E5A` 4.1:1, both under AA for text. Fills and bars use the spec values; anything that is text (`--type-gate`, `--type-tool`, must-stay-human, warnings, the "kept human" tile) uses darker shades (`#B8390F`, `#1E7A4A`, 5.0:1 and 5.3:1). White on the orange/green icon badges is 3.6:1 and 4.1:1, which meets 3:1 for graphics but not 4.5:1; no text sits on them.
- **Augmented as text/SVG.** A gradient cannot colour text or an SVG fill, so `--type-augmented` is a solid blend (`#915081`); the 50/50 split is used on the card bar, icon badge and lane dots.
- **Stage tints.** `--stage-*-bg` are all the lane neutral now, so Analysis lane cells and risk cells lose their per-stage tint (stage text colours remain, retuned to AA). This follows "no new hue" on Risks/Cost.
- **Chip matrix.** Decisions 26/29/57 used round vs square outline to separate flow-state from risk marks. With every corner square that cue is gone; flow-state chips are dashed instead, must-stay-human keeps its warm tint, risk marks stay plain ink outlines.
- **Eyebrow** is 10px with .08em tracking (not .12em) so "HUMAN ACTOR" still fits beside the stage chip. Mono chips use `padding:2px 6px` and -.02em so rows do not wrap and grow cards into their neighbours.
- **Heat tokens** were left exactly as in the file (`#F2C230 / #E2432F / #7ED3A0`); the brief's quoted values (`#FFC93C / #E5484D / #DDF2E3`) differ from what the file holds, and the instruction was not to touch them.
- **Brand text** stays "Botracer" with the "workflow designer" sub-line (the brief's "Workflow Designer" would need a DOM text change; the page title is Botracer).
- **Inspector selected-step title (28px/800)** is not applied: the inspector has no selected-step title (it is the document-level "Budget & tooling" panel). Nothing to style.

## Deferred
The one-row header; the Canvas card and inspector layout from the frame; the run line, Compare table and Analysis redraws; a real selected-node state (only priciest and dragging carry the yellow ring today).

## Doc drift reconciled
AGENTS.md "Running it" (fonts, look, token names, where the override block lives); the header-selects description ("blue-tinted") and the Canvas stage-bands description ("tinted with `--stage-{id}-bg`"). No other doc states the old font.

## Verified
`node --check` on the extracted inline script. Headless Chrome (file://) on the Scrum SDLC seed plus its crawl and walk documents, all four views in light and dark; header rows, comparison band and node chips checked for clipping and overlap (the first pass wrapped the chips and grew cards into their neighbours; fixed). No console errors reported by the browser log.
