# 79. Six must-fix UI checks (U3, U4, U5, U6, U7, U9) (shipped)

Date: 2026-11-13. Built from: `docs/design/ux/38-must-fix-ui-checks.md`, including its "Decided (PM, 2026-11-13)" section (all seven of belle's recommendations accepted). Checks U3, U4, U5, U6, U7, U9 in `loop/publish/WFD-ui-ready.md`.

```
decidedBy: PM (delegated by Kimmo)
decidedOn: 2026-11-13
```

## What shipped (`index.html`, one third marked CSS block "ux/38" at the end of `<style>` plus markup and script)
- **U5 right panel.** The Iteration row stacks (label and help full width, inputs on their own line); `.iteration-note` is `.68rem` in the dim colour like the other help lines. Sweep: Runs, Currency, Loaded rate, Wait per pickup and Subscriptions keep a label column of about 150-170px at the panel width, so they were left alone.
- **U9 empty states.** `.compare-empty`, `.analysis-empty`, `.board-empty`: 2px ink border, square, left-aligned, 16px/800 headline, 14px body; Compare's box left-aligned (`margin:40px 0 0`). `compareEmptyHtml()` copy changed (text only): "Only one level so far." / "This document has no workflow name.", each with the pointer to Canvas. `.empty-inspector` is 13px dim.
- **U7 expanded card.** `.node.is-expanded{ width:300px !important }` (`NODE_W` unchanged), eyebrow never truncates, the stage chip takes the slack and is hidden when Stage view is on. Title stays one line at 17px (the spec's fallback size).
- **U3 header.** One row in every view: the two row shells are gone, `#workflowTopbarControls` and `#workflowTopbarActions` sit inside row 1 as `.wf-only-controls` flex groups; all ids, `data-menu` and aria are unchanged, and `setView()` is untouched. Captions are stacked above 28px selects; Project/Workflow 22ch with a 14ch floor; `#openFileName` max 16ch. The inner `.topbar-spacer` between the Level and File menus was removed (a spacer inside a non-growing group does nothing).
- **U6 wires.** `drawConnections()` measures each card and `connRoutes()` (pure) picks straight, gutter elbow, vertical stack or a bypass lane under all cards (back-edges end on the target's right), with 8px fan-out and an ink arrowhead (`<marker id="connArrow">`; only direct `path` children are cleared). Same hit path, same click-to-delete, same undo.
- **U4 selected step.** `selectedId` (session-only), `selectNode()`/`clearSelection()`/`renderStepPanel()`, `#stepPanel` as first child of `#inspectorBody`, `.node.is-selected` ring (ink inner, yellow outer). A click selects and no longer expands; the chevron expands and also selects. Cleared by pipeline switch, empty canvas or lane click, Escape (when no sheet or menu is open), deleting the node, a restore where the id is gone, and "Show whole workflow". "Open card to edit" expands and scrolls. Every figure comes from `nodeDesignCost()`, `stepCount()`, `stepPeople()`, `pipelineTotals()`, `nodeCostChipText()`, `money()`, `iterationUnit()`, `agentModelDisplayText()`; no calculation changed.

## Differences from the spec (all display or robustness, none touch a figure)
- Wires also redraw from the tail of `updateNodeCostChips()` and when web fonts finish loading. The spec said the chip update does not change card height; in the file it does (it rebuilds the pill rows), and the web font changes card heights by a few pixels after first paint, which left vertical wires 2px inside the card above.
- The "Whole pipeline" line shows seats with `moneySeats()` (two decimals), because AGENTS.md says a standalone seats figure keeps two decimals; the steps part uses `money()`.
- The wrappers are real flex groups (not `display:contents`) so the 8px inner gap and 20px group gap hold.

## Verified
- `node --check` on the extracted inline script: OK.
- Headless Chrome (file://, fresh profile, so the seeded first run, decision 77) with test scripts appended to a scratch copy: no script errors; header 66px on all four views and the tab x unchanged; Project/Workflow/Level text fits at 1440, 1280 and 1100 wide; with the seeded walk (24 cards, 23 wires) zero wire segments cross a card with Stage view on, off, after Tidy and after dragging a card two columns right; wire click deletes and Undo restores it; arrowhead marker survives redraws; a card click selects without expanding, a drag does not select, Escape / empty canvas / "Show whole workflow" clear; gate minutes typing updates the panel cost and card chip with focus kept; selected cost equals the card chip; no eyebrow truncated in any expanded card; deleting every card leaves the panel hidden and no wires, and Undo works; Compare empty state renders left-aligned in a 2px box.
- Not done here: light theme and the real-browser pass (the main session does it).

## Deferred
Everything in each check's "Deferred" list in ux/38: breadcrumb on Tools and Compare, phone layout, folding Undo/Redo, editing in the panel, keyboard selection, multi-select, step share of total, collision avoidance for cards parked in a gutter, a top lane, dashed rework edges, rounded elbows, wrapping titles, per-card width, illustrations, the "Create L2 from L0" button, Analysis and Tools empty-state copy. Known gap: with 17px titles, 16 of the 24 seeded cards still have a title longer than one line (the full text is in the `title` attribute); wrapping needs an auto-growing field, which the spec excludes. Wires are not collision-checked when many cards are expanded at once (300px cards overlap their 306px pitch, as before).

## Docs
`AGENTS.md` reconciled in the same turn: the header description (one row, stacked captions), the card click/expand rule and 300px width, a new "Selected step" bullet, the Connections bullet (routing, arrowhead, redraw triggers), "same bezier" in the off-flow paragraph, and the marked-block list (third block). ux/38 status line changed to "built". Not changed: the stale "three rows" wording inside ux/34 and decision 72 (history, left as it was).
