# 19 — Two-row topbar (layout fix)

> Owner: data · Date: 2026-09-16
> Built from: Kimmo's direct instruction (no design artifact — this is a pure layout fix to an
> existing screen, not a new affordance; see AGENTS.md's crawl guardrail, respected below).

## Why

`.topbar` was a single fixed-height (60px) flex row with no horizontal scroll. At normal window
widths the right-hand controls — Copy/Paste/Import/Export and especially the Est. cost chip —
overflowed past the visible edge and were unreachable.

## What shipped

Split `.topbar` into two stacked rows (`.topbar-row1`, `.topbar-row2`), per the brief's
recommended semantic split — no deviation taken:

- **Row 1 — identity/context:** brand, view toggle (Workflow/Tools/Analysis), pipeline select,
  name input, level select, spacer, Est. cost chip.
- **Row 2 — actions:** Undo/Redo · New/Duplicate/Delete · Tidy/Stage view/Copy/Paste/Import/
  Export (`#fileImport` stays hidden inside this last group, unchanged).

`.topbar` is now `display:flex; flex-direction:column` with `padding:8px 20px` and no fixed
height (each row is `min-height:34px`, actual height follows content — honest per the brief,
not a hidden fixed height pretending to be two rows). `.divider-v`'s `margin` was retuned from
`12px 0` (tuned to the old 60px single row) to `4px 0` to fit the shorter per-row height.

**The `display:contents` problem, solved without hacking around it.** The old
`#workflowTopbarControls{ display:contents }` let one wrapper's children flatten into the single
topbar flex row, so a single `.hidden` toggle hid the whole workflow-only control set. That can't
span two now-separate rows. Fixed by introducing a `.wf-only-controls` **class** (still
`display:contents` for the row-1 portion, which stays flattened into row 1) applied to *two*
elements — the row-1 wrapper (`#workflowTopbarControls`, now just pipeline select/name/level/
spacer/cost chip) and row 2 in its entirety (`#workflowTopbarActions`, which needs a real
`display:flex` since it *is* a full row, not a flattened fragment). `setView()` now does
`document.querySelectorAll(".wf-only-controls").forEach(el => el.hidden = view === "tools")`
instead of touching one id. Caught and fixed a specificity tie during self-review: since
`.topbar-row2.wf-only-controls{ display:flex }` and `.wf-only-controls[hidden]{ display:none }`
tie at (0,2,0) specificity, the later rule would win regardless of `hidden`, silently keeping row
2 visible on the Tools view. Added `.topbar-row2.wf-only-controls[hidden]{ display:none }`
((0,3,0), unambiguous) to close that.

`.view-only-workflow` (Tidy, Stage view) and `.view-only-analysis` are untouched — they're still
per-button classes inside row 2, orthogonal to the row split.

Behaviour preserved exactly, matching the brief's three cases:
- **Tools view:** both rows' workflow-only content hidden; brand + view toggle (row 1) stay.
- **Analysis view:** pipeline select/name/level/cost chip (row 1) and Undo/Redo/New/Duplicate/
  Delete/Copy/Paste/Import/Export (row 2) all stay; only Tidy/Stage view hide
  (`.view-only-workflow`).
- **Workflow view:** everything visible.

No ids were removed or renamed (`btnUndo`, `btnTidy`, `btnCopyJson`, `fileImport`, etc. — all
survive verbatim), so every existing `getElementById`/click-listener wiring keeps working
untouched.

## Verified

- `node --check` on the extracted `<script>` block — passes (checked twice, before and after the
  specificity fix above).
- Static review of `setView()` and the new markup: confirmed `.wf-only-controls` is present on
  exactly the two intended elements, no duplicate ids introduced (`grep`-checked against the
  full file), and no other JS reaches into `#workflowTopbarControls`'s children assuming the old
  flat structure.
- Rough width check by hand (brief's "no scroll at ~1100px" bar): row 1's fixed-width members
  (brand, divider, 3-button view toggle, divider, 180px-max pipeline select, 168px-min name
  input, level select, ~140px cost chip) sum to roughly 950–1000px including gaps; row 2's seven
  buttons plus two dividers sum to roughly 700–800px. Both comfortably clear the old combined
  ~1750px+ single-row total that caused the overflow, and each should individually fit inside
  1100px, though I did not confirm this pixel-for-pixel in an actual rendered window.

## Deferred / explicitly not verified

- **No live browser/screenshot check was performed.** This session had no browser or
  screenshot-capable tool available (unlike decision 15's headless-Chrome pass) — only
  file read/write and shell. Everything above is static-analysis verification (markup review,
  CSS specificity trace, `node --check`). Kimmo should eyeball the three views and the ~1100px
  width case before treating this as closed; flagging this rather than silently asserting a
  visual check that didn't happen.
- **No overflow menu, no responsive breakpoints, no icon-only mode** — none were requested and
  none were added, per the crawl guardrail in the brief.
- **Icon-btn padding in row 2 left unchanged** — the brief allowed shrinking it if needed; the
  rough width check above suggests row 2 already fits without it, so it wasn't touched. If the
  live check above finds otherwise, that's the first thing to reach for.
