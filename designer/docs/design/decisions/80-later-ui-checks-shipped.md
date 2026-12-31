# 80. Five "later" UI checks (L1, L2, L3, L4, L6) (shipped)

Date: 2026-11-14. Built from: `docs/design/ux/39-later-ui-checks.md`, including its "Decided (PM, 2026-11-14)" section (all six of belle's recommendations accepted). L5 (phone) is out of scope; G6 (connect, delete a wire, move a card from the keyboard) stays a documented mouse-only gap.

```
decidedBy: PM (delegated by Kimmo)
decidedOn: 2026-11-14
```

## What shipped (`index.html`, one fourth marked CSS block "ux/39" at the end of `<style>` plus markup and script)
Built in the spec's order.
- **L4 Tools wording.** One `laneEmptyText` above the lane map: "No tool in this workflow." (All), "No tool at this level." (one chip), "No tool at these levels." (several). The filter note reads "...at that level yet." / "...at those levels yet.". "Card" appears in no empty line.
- **L3 Purpose.** `.analysis-purpose p` wraps and clamps to 3 lines (80ch). A `Show all` / `Show less` text button (`hidden` by default) is revealed by `syncPurposeToggle()` only when `scrollHeight > clientHeight + 1`; it runs at the tail of the header build, on `document.fonts.ready` and on resize. Class toggle `is-open` plus `aria-expanded`; no re-render, nothing persisted, so it is closed again after leaving Analysis.
- **L2 caption and key.** The caption is the spec's two sentences; the ten legend items moved into a closed native `<details class="rl-key"><summary>Key</summary>`, two-column grid, shorter text.
- **L6 G3 focus ring family.** One rule, `html :is(button,input,select,textarea,summary,[tabindex]):focus-visible`: 2px `--ink` outline, offset 2, 5px `--yellow` halo. The three yellow-only rules are overridden (inspector, `.node-body` fields, `.vr-link`). Where a halo is clipped (inspector, card chrome including chevron, note and delete buttons, the Add rail) the outline goes inside (offset -2, no halo). Menu items keep their inset ring. Dark theme: `--ink` flips light, so the same rule works.
- **G4.** The same inside ring on `.ledger-row.clickable`, `.oversight-row.clickable`, `.compare-colhead` and `pre#reanalysePromptText`.
- **G5.** Each focusable run-line step carries a hidden square `.st-focus` rect (8px outside the heat plate), shown on `:focus-visible`.
- **G7.** The inside-offset rule covers the chevron, note and delete buttons.
- **L6 G1 cards.** The collapsed `.pcard-head-wrap` is `tabindex=0 role=button`, `aria-label="{title}, select step"`, `aria-pressed` updated by `selectNode()`/`clearSelection()` and set at render. Enter or Space on the head itself selects (`preventDefault`, so Space does not scroll). No render path added.
- **L6 G2 Escape.** In the existing keydown handler, before the selection branch: with focus inside `.node.is-expanded` and no sheet or menu open, blur an input, `setNodeCollapsed(id, true)`, focus the collapsed head, return. The second Escape clears the selection (existing branch). A typed value stays (state is written per keystroke).
- **L1 Analysis draws square.** In `flowSvgHtml()`/`runLineLegendHtml()`: the blur `<filter>`, both radial gradients and the glow ellipses are gone. Each flagged step gets a hard-edged square plate (side = step size + 14, yellow below heat 0.5, red from 0.5; `data-heat`/`data-for` kept, class `plate`). The green band is flat (butt caps, mitre joins, same width and opacity). Every step, the augmented half and the alert bar are `rx` 0 with a 2px `--ink` stroke (alert 3, watch 2.6); tools stay circles; shelf and advisory keep their dashed outline, now in ink. Elbows and loops are right angles. Legend swatches are square, and the Glow swatch is two flat squares. The Flow footer sentence now says "A yellow or red square behind a step marks...". `shape-rendering:crispEdges` on the SVG (text stays smooth).

No figure or calculation changed: `flowLayoutOf()`, `analyzeProcess()`, `heat` and `lvl` are untouched. The Analysis stat row on the seeded walk example is unchanged (8 touchpoints, 89 person-hours, 9 handoffs, 5 pickups, 1 of 8 kept, EUR 90 and EUR 6,612 per sprint).

## Differences from the spec
- The focus rect is 22px larger than the step (8px outside the 14px plate), not 8px: the ring has to enclose the plate.
- Added, beyond the spec: pressing Enter on a card's chevron from the keyboard now moves focus to the chevron of the shell that just appeared (the clicked one is hidden, so focus used to fall to the page body, which broke the Tab, Enter, Escape walk). Only when the click came from the keyboard (`detail === 0`).
- The "heat" legend item and the Hatched-gap item use the spec's own wording, which is 9 and 11 words (the spec says at most 8); kept verbatim.
- The old rule `.rl-svg g.st:focus-visible > :first-child{ stroke }` was left alone (older rules are not edited); it never applied because the shapes set stroke inline. The new ring is the rect.
- Two tiny `rx=".6"` rects remain on the Analysis page: they are the glyph inside the "gist" icon, not run-line marks.

## Verified
- `node --check` on the extracted inline script: OK.
- Headless Chrome over the DevTools protocol (file://, fresh profile so the seeded first run opens the walk; real Tab, Enter, Space and Escape key events), light and dark:
  - Tab order from page start: Canvas, Tools, Analysis, Compare, Project, Workflow, Level, Layout, Level menu, File, "Compare all levels", then the Add rail. Every stop has a 2px ink outline (rgb 17,17,17 light, 242,242,240 dark) and the yellow halo where it fits; inside-ring stops have `box-shadow:none`. Undo/Redo are disabled on a fresh document, so they are skipped.
  - Collapsed card: Tab reaches the head, ring shown; Enter selects ("Trigger - selected" in the step panel, `aria-pressed` true); Space does not scroll.
  - Tab to the chevron, Enter expands (focus stays on the chevron); type into the title; Escape: card collapsed, focus on its head, typed text kept, still selected; Escape again clears the selection.
  - Analysis: 0 `filter`, 0 gradients, 0 `.glow`, 0 rect with rx not 0 in `#analysisRunLine`; five plates (four yellow 0.15 to 0.25, one red 0.80); `<details class="rl-key">` closed on load, Tab to "Key", Enter opens ten items, Enter closes; caption 23 words; step Tab shows the square `.st-focus`.
  - Purpose: seeded short text, no button; 450-character text: 3 lines (54px) plus "Show all"; Enter shows the full text and "Show less"; Canvas and back: closed again; empty: "No purpose recorded.".
  - Tools: with one chip and with several, lanes read "No tool at this level." and "No tool at these levels."; on a trimmed one-tool document under All, "No tool in this workflow."; filter note "...at that level yet."; no empty line contains "card".
  - No script errors or console errors in either theme.
- Not done here: Safari/Firefox (`-webkit-line-clamp` and `:is()` are widely supported); a visual review of the dark Analysis by a person.

## Deferred
- G6: connecting cards, deleting a wire and moving a card from the keyboard (PM-accepted gap; a "connect to..." picker is the likely shape).
- From ux/39's own lists: the solid-ink step marks of the frame, plate size by heat, hatched pickup bars, the off-flow shelf restyle, a title above the run line, hiding empty Tools lanes, arrow keys between cards, a skip-to-content link, focus traps in sheets. L5 (phone) is out of scope.
- The frame `design/designer/03-analysis.png` still shows the soft glows; belle updates it later (PM decision 1).

## Docs
`AGENTS.md` reconciled in the same turn: the run-line paragraph (flat plates, square marks, Key, the Purpose clamp), a new "Keyboard and focus" bullet (ring family, card head, Escape, G6 gap), the Tools level-filter paragraph (empty-lane wording), and the marked-block list (fourth block "ux/39"). ux/39 status changed to "built". Drift noted: ux/39 and the AGENTS.md "heat" paragraph still said "glow" in places; the Flow footer text and the CSS comment now say "square".
