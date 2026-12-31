# ux/39 - Five "Later" UI checks (L1, L2, L3, L4, L6)

Status: built (decision 80, 2026-11-14). Author: BELLE, 2026-11-14. Product name: Botracer Designer.
Source of the checks: `loop/publish/WFD-ui-ready.md` (Later table). L5 (phone) is out of scope by PM decision.
Target look: `design/designer/` (Direction A) - `03-analysis.png` is the Analysis frame.

Grounding: read `designer/AGENTS.md` (first 571 lines: header and menus, node cards, selected step, connections, savings
engine), `ux/38` for format, the Analysis frame, and the real code in `index.html`. Line numbers below are from the
2026-11-14 file and will drift; search by the name. **No live web check was run.** The keyboard audit (L6) is from a
read of the CSS and the key handlers, not from tabbing through a running page, and no comparable-product check was done.
`data` should confirm each L6 gap by actually tabbing before fixing it; the acceptance steps below are that walk.

**Hard rules for every slice**
- No figure and no calculation changes. Nothing below reads, adds or reorders a number. `flowLayoutOf()`, the flow
  analysis and `heat`/`lvl` values stay exactly as they are; L1 changes only how they are drawn.
- Single file, `file://`, no library, no build step. Plain DOM, CSS, inline SVG.
- Visual overrides go in a fourth marked block "ux/39" at the very end of `<style>`, after "ux/38". Do not edit the older rules.
- Node internals rule: L6 touches node cards. Every new card handler below is a class toggle or a call to the existing
  `selectNode()` / `setNodeCollapsed()`; none calls `renderNodes()` or `renderInspector()` on a keystroke, and no input
  element is added, removed or re-created, so a focused field keeps focus. The Analysis changes (L1 to L3) touch no input;
  Analysis is a full string rebuild by design (`renderAnalysis()`).

Recommended build order (smallest first, each independent): L4, L3, L2, L6, L1.

---

## L1 - Analysis keeps the look (square marks, ink borders, no glows)

**Today.** `flowSvgHtml()` (the run line, `#analysisRunLine`, built by `runLinePanelHtml()`) draws: blurred pale-green bands
(`<filter>` with `feGaussianBlur`, group `rl-green`, opacity .34), radial-gradient ellipse glows behind flagged steps
(`.glow` groups, `glowRy`, `--heat-yellow` to `--heat-red`), steps as `rect rx:6` with a 1.6 stroke in the type colour,
elbows and loops with `Q` curves (`rr = 6`), and the legend swatches (`runLineLegendHtml()`) with `rx` 4 to 6.
The panel frame is already `2px solid var(--ink)` (rule `.runline-panel, .compare-table`).

**Change (crawl, ships).** Draw-only, all inside `flowSvgHtml()` and `runLineLegendHtml()`, plus a few CSS lines.
1. **No glows.** Delete the blur `<filter>`, both `radialGradient`s (`GlowY`, `GlowR`) and the `.glow` ellipses. Replace
   each flagged step's glow with a **hard-edged square plate** behind the step: a `rect` with `rx` 0, side `size + 14`,
   centred on the step, fill `var(--heat-yellow)` when `n.heat < 0.5`, `var(--heat-red)` when `n.heat >= 0.5`, opacity 1,
   no stroke. `data-heat` and `data-for` stay on the plate's group. (The old two-ellipse blend encoded the same 0 to 1 value
   as a colour mix; two flat steps is the crawl version. Depth by plate size is deferred.) Draw plates after the green
   bands and before the connections, same order as the glows.
2. **Green band flat.** Keep the pale-green meaning (clear connection) but drop the blur: remove `filter:url(#...)`, keep
   `stroke:var(--heat-green)`, set `stroke-linecap:butt; stroke-linejoin:miter`, opacity .34 stays. Width stays `bandW`.
3. **Square marks, ink borders.** In `station()`: `rx` 0 on every `rect` (step, the augmented half, the alert bar); stroke
   `var(--ink)` instead of the type colour, width 2 (alert 3, watch 2.6 stays); fills stay the type colours already used
   (`var(--type-*)` / `-bg`), so cobalt / orange / green still tell types apart. Tool stays a circle (the frame draws tools
   as dots; the legend already says "Dot: a tool"). Advisory and shelf steps keep their dashed outline, now in `var(--ink)`.
4. **Square corners on wires.** Set `rr = 0` in the forward-edge loop, the output branch and the back-edge loop
   (`r2 = 0`), so elbows are right angles, as on the Canvas wires (ux/38 U6). Add `stroke-linejoin:miter` to those strokes.
5. **Legend swatches** in `runLineLegendHtml()`: `rx` 0 everywhere; the "Glow" swatch becomes two flat squares
   (`--heat-yellow`, `--heat-red`) and its text changes (see L2). `--flag` and `--heat-*` tokens stay as they are.
6. Text-only follow-up: the sentence in `flowFooterHtml()` that says "The glow marks where..." becomes "A yellow or red
   square behind a step marks where ..." (same meaning, no new claim). It is only in the collapsed Flow section.
7. CSS, in the ux/39 block: `.rl-svg rect, .rl-svg path{ rx:0; }` is not needed (set in the string); only
   `.rl-svg{ shape-rendering:crispEdges; }` is optional and recommended for the plates.

**Acceptance (one minute).** Seeded L2 walk example, Analysis. Zoom the run line: no blurred edge anywhere, no gradient,
no rounded corner on any step, plate, wire elbow or legend swatch; every step has a dark border; "Approve prod deploy" has a
red square behind it, "Review the change" a yellow one. In the console,
`document.querySelectorAll('#analysisRunLine radialGradient, #analysisRunLine filter').length` is 0 and no `rect` has a
non-zero `rx`. Figures under the run line (touchpoints, hours, handoffs, pickups, cost) are identical to before. Dark theme:
borders and plates still read.

**Deferred.** The frame's solid-ink step marks (type colour dropped); plate size or number by `heat`; hatched pickup bars in
place of the current hatch pattern; the frame's off-flow shelf row restyle; moving the title above the run line.

---

## L2 - Analysis explains itself in one line

**Today.** Above the fold: the head line (`.runline-head`: "How the work moves" plus `flowGistHtml()`), the SVG, then
`.rl-legend` with ten items from `runLineLegendHtml()` (each a long sentence, one over 25 words), then `p.lane-caveat`, a
three-sentence paragraph ("People above, automated steps below. ... Hover or focus a step ... The text below is collapsed.").

**Change (crawl, ships).** Edit `runLinePanelHtml()` only.
1. **One caption, two sentences.** Replace the `p.lane-caveat` text with:
   "People above, automated steps below, in the order steps are reached. Only a pickup gap stretches, and only when you set a wait."
   Drop "Hover or focus a step ... The text below is collapsed." from the paragraph; the hover/click behaviour moves into the
   key (below) and into each step's existing `aria-label`/`<title>`.
2. **Legend on demand.** Wrap `.rl-legend` in a native `<details class="rl-key">` with `<summary>Key</summary>`, closed by
   default, placed right-aligned in `.runline-head` (or directly under the caption; either keeps it above the figures).
   Native `<details>` gives Enter/Space and keyboard focus with no JS and no state (it resets to closed when Analysis
   rebuilds, which is fine: Analysis has no continuous-typing input). Summary styled like `.vr-link` (underline on hover),
   with the L6 focus ring.
3. **Shorter key text** (each item at most 8 words, same ten items, same order, in a two-column grid
   `.rl-legend{ display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px 24px; }`):
   Square: person or agent. Dot: tool. Heavy outline: attention. Barrier and fill: alert. Yellow or red square: expected
   bottleneck, from the wiring, not measured. Pale green: moves without a person. Hatched gap: a person picks up, wait you set.
   Dashed loop: rework. Heavy line: longest chain. Dashed, on shelf: runs on its own clock.
4. The long explanations already live in the collapsed Flow section footer (`flowFooterHtml()`); nothing is lost.

**Acceptance (one minute).** Open Analysis at 1440x900. Under the run line there is one short paragraph (two sentences) and a
closed "Key" control; no eight-item legend is visible. Tab to "Key", press Enter: ten short items appear; press Enter again:
they hide. The cost stats row is visible above the fold without scrolling. Word count of the visible caption is under 40.

**Deferred.** Moving the legend into the frame's one-line header strip; icon-only key; a "what is this?" link to About.

---

## L3 - Purpose is not cut in Analysis

**Today.** `analysisHeaderHtml(p, proc, hasWork)` builds `<div class="analysis-purpose"><span class="field-label">Purpose &amp; context</span><p title="...">`.
CSS (`.analysis-purpose p`): `white-space:nowrap; overflow:hidden; text-overflow:ellipsis`. The full text is only in the
`title` tooltip (not keyboard- or touch-reachable) and on Canvas. This was deliberate in ux/22 section 1 (one line, keep the
header short); this spec relaxes it for long purposes only.

**Change (crawl, ships).**
1. Allow the paragraph to wrap, clamped to 3 lines: `.analysis-purpose p{ white-space:normal; display:-webkit-box;
   -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; text-overflow:clip; max-width:80ch; }`. A purpose that
   fits in 3 lines shows in full with no control.
2. When (and only when) the text is clamped, show a text button after it: "Show all" / "Show less" (`.vr-link` look,
   `<button type="button" data-role="purpose-toggle" aria-expanded="false">`). Click toggles a class `is-open` on
   `.analysis-purpose` (`is-open p{ -webkit-line-clamp:unset; display:block; }`) and swaps the label. Class toggle only: no
   re-render, no persist. Emit the button `hidden` in `analysisHeaderHtml()`; show it from the tail of `renderAnalysis()`
   when `p.scrollHeight > p.clientHeight + 1`, and run the same check once more in `document.fonts.ready`.
3. Keep the `title` attribute. The Purpose field on Canvas (`#purposeInput`, continuous typing) is not touched.

**Acceptance (one minute).** On Canvas set Purpose to about 400 characters, switch to Analysis: three lines, then "Show all";
Enter/click shows the whole text and "Show less". With the seeded example's short purpose: no button. With no purpose: still
"No purpose recorded." Switch to Canvas and back: closed again. No `...` ends a line without a control to read the rest.

**Deferred.** Editing Purpose from Analysis; a Purpose block on Compare.

---

## L4 - Tools says "All" consistently

**Today.** `renderStageBoard()`, in the `lanesHtml` map: an empty lane gets `<div class="board-lane-empty">No card at this
level.</div>`, whatever the filter. Under "All" (`toolsLevelFilter.has("all")`, which includes level-less workflows) "at this
level" is wrong. The other empty wordings in the same function: the whole-board empty "This process names no tools yet..."
(correct as is), and `filterEmptyNoteHtml`: "No workflow in this group is at the selected level(s) yet." (shown only when not "All").

**Change (crawl, ships; text only).** One line at the `board-lane-empty` site, computed once above the `map`:
- "All" selected: **"No tool in this workflow."**
- exactly one level chip active: "No tool at this level."
- two or more level chips: "No tool at these levels."
Also change `filterEmptyNoteHtml` to "No workflow in this group is at that level yet." (one chip) / "... at those levels yet."
(more), removing "(s)". "Card" never appears in a user-facing empty line: the board's unit is a tool.

**Acceptance (one minute).** Seeded example, Tools, "All": every empty lane reads "No tool in this workflow." Click "L2 · walk"
(Run, etc. whichever has an empty lane): "No tool at this level." Select two chips: "No tool at these levels." No lane ever says "card".

**Deferred.** Hiding empty lanes; a per-lane count.

---

## L6 - Keyboard reaches everything

Audit by reading code (`:focus-visible` rules, `keydown` handlers, `tabindex`, menu code). **Not yet confirmed by tabbing;
confirm each gap first.**

**Already fine (do not touch).** Global ring on `input, select, button:focus-visible` (`outline:2px solid var(--accent)`,
cobalt, offset 2; also on the four view tabs, Undo/Redo, menu triggers `[data-menu]`, chevrons, `.node-del`, filter chips).
Menus: `closeMenus()`, Escape closes and returns focus to the trigger, arrows/Home/End move, Tab closes
(`document.addEventListener("keydown", ...)` near the menu helper). Escape closes all eight sheets (`importPlanSheet`,
`riskReviewSheet`, `pasteSheet`, `noteSheet`, `aboutSheet`, `reanalyseSheet`, `toolPickSheet`, `newDocSheet`) and clears the
selected step when no sheet or menu is open. Run-line steps are `tabindex=0 role=button` with Enter/Space; ledger and
oversight rows too (`wireJump`).

**Gaps found.**
| # | Gap | Where |
|---|---|---|
| G1 | **A card cannot be selected or reached from the keyboard.** Collapsed `.pcard-head-wrap` is mouse-only (`bindHeadDrag`, `mousedown`); only the chevron button is a tab stop. Without it the selected-step panel (U4) is unreachable. | `renderNodes()`, `.pcard-collapsed` |
| G2 | **Escape does not collapse an expanded card.** The only card-related Escape clears the selection (`selectedId`); the card stays open. The Later table note ("Escape closed the expanded card") does not match the code. | Escape handler, `document.addEventListener("keydown"` near `step-clear` |
| G3 | **Focus rings in yellow only on white.** Inspector fields, card fields and `.vr-link` set `outline:2px solid var(--yellow); outline-offset:0` (rules `.inspector input:focus-visible ...`, `.node-body .field-select/.field-input:focus-visible`, `.vr-link:focus-visible`). Yellow (#FFC400) on white is about 1.6:1, far under the 3:1 a focus indicator needs. | ux (Direction A) blocks |
| G4 | **Rows with `tabindex=0` show focus only as a background tint.** `.ledger-row.clickable`, `.oversight-row.clickable`, `.compare-colhead` change background to `--hl` (pale yellow) and nothing else. Also `pre#reanalysePromptText` (tabindex 0) has no ring beyond the global one, which does not cover `pre`. | CSS 1448, 1585, 1855-1856 |
| G5 | **Run-line step focus is a stroke colour change only.** `.rl-svg g.st:focus-visible > :first-child{ stroke:var(--accent); stroke-width:3 }` and `outline:none` on the group. After L1 the stroke is ink, so the change is subtle. | CSS `.rl-svg g.st` |
| G6 | **Ports and wires are mouse-only.** Connecting two cards (`.port`, drag) and deleting a wire (click on the hit path), and moving a card (drag), have no keyboard path. | `drawConnections()`, `.port` |
| G7 | **Possible clipped rings** (unconfirmed): the chevron and `×` sit in the card's rounded/overflowing header; offset-2 outlines may be cut by `overflow:hidden`. | `.pcard-chevron`, `.node-del` |

**Change (crawl, ships): G1 to G5.**
1. **G1, cards.** In `renderNodes()` markup, give the collapsed `.pcard-head-wrap` `tabindex="0" role="button"` and
   `aria-label="{title}, select step"`, `aria-pressed` kept in step with `.is-selected` (class toggle in `selectNode()` /
   `clearSelection()`, which already exist; set the attribute there too). Enter or Space on it calls `selectNode(n.id)` and
   `preventDefault()` (Space must not scroll). Not on the expanded card: its title input, buttons and fields are already real
   controls. Tab order is DOM order (card order); arrow-key movement between cards is deferred. This does not add a render path
   and changes no input. Add the same `:focus-visible` ring as G3's (below) with `outline-offset:-2px` so the card's overflow
   does not clip it.
2. **G2, Escape on a card.** In the existing Escape handler, before the selection branch: if focus is inside a `.node.is-expanded`
   (`document.activeElement.closest(".node.is-expanded")`) and no sheet or menu is open: blur the active element if it is an
   input (commits the edit, the same path the Cmd+Z handler already uses), call `setNodeCollapsed(id, true)` (class toggle), then
   `focus()` the card's collapsed head. Do **not** also clear the selection on that same press; the second Escape does that
   (existing branch). A card with a typed-but-uncommitted value keeps it (continuous-typing inputs already write state per keystroke).
3. **G3, one focus ring family.** In the ux/39 block, define one ring and apply it to every focusable thing, replacing the
   yellow-only ones:
   `--focus-ring: 2px solid var(--ink)` and a yellow halo. Rule: `:where(button,input,select,textarea,summary,[tabindex]):focus-visible{ outline:2px solid var(--ink); outline-offset:2px; box-shadow:0 0 0 5px var(--yellow); }`,
   then re-state the three yellow-only selectors (inspector fields, `.node-body .field-*`, `.vr-link`) with the same declarations
   so they win on specificity (or use the same selector list). Where the halo would be clipped (inspector scroll area, menus,
   card heads) use `outline-offset:-2px; box-shadow:none` instead; the ink outline alone is enough (about 18:1 on white). Dark
   theme: `--ink` flips light, so the same rule works. Keep `.menu-item:focus-visible` as it is (inset ring plus yellow background).
4. **G4.** Add the G3 ring to `.ledger-row.clickable`, `.oversight-row.clickable`, `.compare-colhead` and `pre#reanalysePromptText`
   (`outline-offset:-2px`).
5. **G5.** In `flowSvgHtml()` `station()`, for each focusable step also emit a hidden square `<rect class="st-focus" ... rx="0"
   fill="none" stroke="var(--ink)" stroke-width="3">`, 8px bigger than the plate, `display:none`;
   `.rl-svg g.st:focus-visible .st-focus{ display:block; }`. Remove the `stroke` change on `:first-child` and the `outline:none`
   stays (the rect is the ring). Draw-only; no layout change.
6. **G7** gets fixed by the offset rule in item 3 once confirmed.

**Acceptance (one minute).** Fresh load at 1440x900, mouse away. (a) Press Tab from the page start: focus visits brand/tabs,
Project, Workflow, Level, Undo, Layout, Level menu, File menu, in order, and each shows a ring you can see on white without
squinting. (b) On File: Enter opens, arrows move, Escape closes and focus is back on File. (c) Tab onto a collapsed card: ring
shown; Enter selects it (the panel shows "AGENT - SELECTED"); Tab to its chevron, Enter expands; click into its title, press
Escape: the card collapses, focus is on its head, nothing typed is lost; Escape again clears the selection. (d) Tab through
the inspector inputs: each ring is visible. (e) On Analysis: Tab to a run-line step: a square ring; Enter jumps to Canvas.
(f) Open About: Escape closes it. In dark theme repeat (a) and (c).

**Deferred (state the gap plainly, do not paper over it).** Connecting cards, deleting a wire and moving a card from the
keyboard (G6) - a walk feature, a real design problem (a "connect to..." picker is the likely shape). Arrow keys between
cards; skip-to-content link; focus trap in sheets (confirm they return focus on close; `toolPickSheet` already has `returnFocusEl`).

---

## Smallest shippable slice

**L4 + L3 + L2** are the cheapest and pass on their own: one string, one CSS clamp plus a toggle, one caption and a native
`<details>`. Then **L6 items 3 to 5** (CSS and an SVG rect; no behaviour risk), then **L6 items 1 and 2** (the two small
handlers). **L1** last: it is the most code (the run-line string builder) and the only one a reviewer must diff visually; do it
after L2 so the legend is rewritten once.

## Open questions for the PM

1. **The Analysis frame itself still has soft glows** (`03-analysis.png`: yellow and red blurred halos, pale-green band), while
   the L1 check says no glows. Which wins? Recommendation: the check (flat square plates, as drafted); update the frame later
   so design and product agree.
2. **May the Purpose line grow to 3 lines (relaxing ux/22 section 1's single line)?** Recommendation: yes, only when the text is
   longer than 3 lines; short purposes look the same as today.
3. **Is a mouse-only way to connect, delete wires and move cards acceptable for "keyboard reaches everything" in crawl?**
   Recommendation: yes, written as a known gap; the check list reads "every control gets a visible ring, Escape closes menus
   and cards", which G1 to G5 meet. Keyboard wiring is a separate walk item.
4. **Should Escape inside a card's text field collapse the card?** Recommendation: yes (it matches menus and sheets and keeps the
   typed value); if it surprises people mid-edit, limit it to Escape pressed with focus on the card chrome, not inside an input.
5. **One focus ring (ink outline with yellow halo) replacing cobalt on buttons and yellow-only on fields?** Recommendation: yes,
   one family; if the PM wants to keep cobalt, G3 still needs the three yellow-only rules fixed.
6. **Is the key legend in a native `<details>` acceptable (resets to closed on every Analysis rebuild)?** Recommendation: yes;
   remembering the open state would need session state for no gain.

## Decided (PM, 2026-11-14)

All six open questions go with belle's recommendation:

1. The L1 check wins over the old Analysis frame: flat square plates, no glows. The frame `design/designer/03-analysis.png` is updated later.
2. The Purpose line may grow to 3 lines, only when the text overflows (relaxes ux/22 §1).
3. Connecting, deleting wires and moving cards stay mouse-only in crawl; a documented gap (G6).
4. Escape inside a card's text field collapses the card and keeps the typed value.
5. One ink-and-yellow focus ring replaces the cobalt and yellow-only rings.
6. The legend sits in a native `<details>` that resets to closed on each Analysis rebuild.

L5 (phone) is out of scope until a public teaser is decided. Build order as in the spec: L4, L3, L2, L6 items 3–5, L6 items 1–2, L1. No figure or calculation changes.

```
decidedBy: PM (delegated by Kimmo)
decidedOn: 2026-11-14
```
