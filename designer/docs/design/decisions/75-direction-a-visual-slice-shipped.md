# 75. Direction A "Swiss signage", slice 2: the visual-only parts (shipped)

Date: 2026-11-11. Built from: the direction-a frames in `docs/design/product/direction-a/` (since 2026-11-13 `design/designer/` at the repo root) (01 Canvas rail
and cards, 02 Tools, 04 Compare, 05 expanded card). Kimmo chose "Visual-only parts" on 2026-11-11, after
being told the rest (one-row header, selected-step inspector, Analysis run-line redraw) changes behaviour.
Related: decision 74 (slice 1, the reskin), decision 72 (three-row header, still kept).

## What shipped
One new marked CSS block after decision 74's ("Direction A, slice 2"), plus three small render-only JS
edits. No state, data, event or persistence change; `node --check` clean.
- **Add rail (01):** the palette is a 104px column headed "Add" with six 52px type tiles (trigger ink,
  agent cobalt, augmented the 50/50 split, tool green, human orange, output white with an ink border)
  and a short word under each. JS: `BLOCK_DEFS` gained a `short` word, `renderPalette()` writes it as
  `.block-short` and sets the button `title` to "<long title> — <tip>". The long title, tip and NEW tag stay
  in the DOM, hidden in the rail only (the tool picker sheet reuses those classes and is unchanged).
  The h2 reads "Add" with the old text as its title.
- **Collapsed card (01):** the icon badge is hidden (the 8px top bar already carries the type), the
  divider is gone, padding 14px, title 16px. The stage chip hides on collapsed cards **only while Stage
  view is on** (the lanes already say the stage); with Stage view off it still shows.
- **Expanded card (05):** no icon, ink-filled stage chip, 19px/800 title with a 2px ink underline, a
  big mono cost line, sentence-case 13px/700 field captions above 2px ink inputs, cost inputs stacked
  caption-over-box (People and Times side by side), ink-segmented flow-state and Subscription/API
  controls, "Must stay human" as a bordered row with a switch (yellow-tinted `--hl` when on), risk marks
  as a 2x2 grid of check boxes, free-text fields as label box beside value box, plain "+ Add field".
- **Tools (02):** the workflow line becomes the cobalt caps eyebrow above a 44px title, 2px ink level
  chips in mono, lanes with a 2px ink top rule and "01 Intent / 02 Build / 03 Run" numbering (CSS
  counter), 20px/800 tool names, every level badge on a card ink-filled, step lines with a boxed mono
  level tag and a rule between lines.
- **Compare (04):** cobalt caps context line, table framed by 2px ink rules top and bottom only, 1px rule
  column dividers, cobalt group captions, bold row labels, a 30px/800 total-cost row (new
  `compare-cell-total` class on that row's cells), and the **open document's column tinted `--hl`** with
  "· open" after its name. JS: a post-render pass in `renderCompare()` adds `is-open-col` by walking the
  grid in source order. The reference column's yellow underline from decision 74 is dropped so yellow
  means one thing on this table (the Δ row still says "reference").

## Deviations (deliberate)
- **Copy kept.** The frames' headings ("What this process runs on", "Four ways to run one process", "Human
  only", "Where the step sits in the flow", "Paid as") are not applied; the app's own wording stays. Copy
  is a ux decision, not a restyle.
- **Expanded card width.** The frame is 300px; cards stay `NODE_W` (236px), because connection endpoints
  are computed from `NODE_W` and a wider card would detach its wires.
- **No yellow ring on the expanded card.** In the frame it marks selection; the app has no selection, and
  yellow already means "priciest" and "dragging".
- **Palette note hidden.** "Autosaves to this browser…" does not fit a 104px rail; the same path is in the
  File menu. Say if it should come back somewhere.
- **Tools cards stay collapsible** (the frame shows them open); expanding is existing behaviour.
- **"03 TEST" numbering** on the expanded card's stage chip is not added (it would need the stage index in
  JS); the chip reads "Test".

## Not built (behaviour or renderer changes, held for Kimmo)
One-row header (conflicts with decision 72); selected-step inspector (no selection state exists); the
Analysis run line, off-flow shelf, KPI row and section redraw (SVG renderer).

## Phone width
The page has no viewport meta, so phones render the 980px desktop layout zoomed out; there is no phone
layout to restyle. The slice was checked that way at 375px and nothing overlaps. A `max-width:740px`
rule tightens the Tools/Compare gutters for narrow desktop windows.

## Doc drift reconciled
`AGENTS.md` "Running it" (second marked block) and the collapsed-card bullet (icon badge hidden);
`design/designer/README.md` (repo root) "Shipped so far".

## Verified
`node --check` on the extracted script. In the browser pane over a local static server, on the Scrum SDLC
seed: Canvas (rail, collapsed cards, an expanded human-actor card), Tools (two cards opened), Compare at
1440x900 light and dark, and at 375x812. The rail's Trigger tile adds a node and Undo removes it; the Tool
tile still opens the picker sheet. No console errors.
