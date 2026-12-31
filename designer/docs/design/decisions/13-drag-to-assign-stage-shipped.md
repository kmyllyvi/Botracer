# 13 — Drag-to-assign stage (shipped, supersedes part of BL-002)

> Owner: data · Date: 2026-09-14
> Built from: [11-canvas-stage-bands.md](11-canvas-stage-bands.md) §3/§4/§6/§7 (revised) and
> [../ux/07-canvas-stage-bands.md](../ux/07-canvas-stage-bands.md) (revised — see its revision
> banner). Ships BL-003,
> which supersedes part of BL-002
> (see [12-canvas-stage-bands-shipped.md](12-canvas-stage-bands-shipped.md) for the historical
> record of what BL-002 originally shipped — that file is left as-is).

## Why

Kimmo saw BL-002's shipped per-node `<select>` and said: *"oh I wanted rather swimlanes/boxes
than each node having stage dropdown. Drag n drop to right state/swimlane."* — a rejection of the
dropdown, not a request for both. Belle revised decision 11 and `ux/07` accordingly; this entry
records what shipped against that revision.

## What shipped

- **Dropdown removed.** `stageSelectHtml()` deleted entirely; the `stageRow` prepended to every
  branch of `nodeBodyHtml()` (all six node types) is gone. The generic field-change handler's
  `field === "stage"` branch (which only ever fired for that `<select>`) is also removed as dead
  code — there is now exactly one authoring path, not a live one plus an inert one.
- **Bands always render when Stage view is on.** `renderStageBands()` lost its `anyTagged`
  early-return (the BL-002 "skip lanes until something is tagged" call, reversed per decision 11
  §7 / `ux/07` §4). Five lanes and headers now render whenever `stageViewOn` is true, tagged or
  not — they're the drop target now, so they can't wait for the first tag to exist.
- **Drag-to-assign**, added to the existing `.node-head` `mousedown`/`mousemove`/`mouseup` chain
  in `renderNodes()` (the same gesture that already repositions a node):
  - A new helper, `stageIndexForX(centerX)`, does the lane-membership test once: `Math.floor(
    centerX / COL_W)`, clamped to `-1` when outside the five lanes (`0..STAGES.length-1` inside).
    Both the live highlight and the on-drop decision call this one function, so they can't drift
    from each other.
  - `onMove`: while `stageViewOn`, computes the dragged node's center-x (`n.x + NODE_W/2`) on
    every frame and toggles `.drop-target` on the `.stage-band` matching `stageIndexForX`'s
    result — the exact class `startToolDrag()` already uses for `.stage-column` on the Tool
    stack board (searched by `data-stage`, not `elementFromPoint`, since `#stageBands` is
    `pointer-events:none` and would never be hit by it — the spec's own centerX/COL_W-range test
    was the right approach for that reason, not just convenience).
  - `onUp`: recomputes the same test at the final position. Inside a lane → `n.config.stage` set
    to that lane's id. Outside all five → `delete n.config.stage`. If the tag actually changed,
    the `.node-stage-chip` in that node's `.node-head` is patched directly (removed and
    re-inserted via `nodeStageChipHtml()`, `querySelector`-scoped, not a full `renderNodes()`) —
    this is the "chosen path" decision 11 §3 left open (`data`'s call), picked because the drag
    has already fully rebuilt position and connections live during `onMove`; a full `renderNodes()`
    on drop would be redundant work and would re-attach every node's listeners for no reason.
  - **Gated on `stageViewOn` as a real code-path guard**, not a UI omission: both `onMove`'s
    highlight logic and `onUp`'s tag read/write are wrapped in `if (stageViewOn)`. With Stage
    view off, the block is untouched code — position-only, exactly pre-feature behavior, and
    `config.stage` is provably never read or written during that drag.
  - Dropping in a lane never touches `n.x`/`n.y` beyond wherever the user actually dropped it —
    no snap-to-column, confirmed by inspection (`onUp` only ever assigns `n.config.stage`, never
    `n.x`/`n.y`, in the new block).
- **CSS**: one new rule, `.stage-band.drop-target{ background:var(--surface-2) !important; }`,
  parallel to the existing `.stage-column.drop-target` rule, reusing the same visual vocabulary
  (a background/tint change, no new border or shadow treatment).
- **Toggle copy**: `#btnStageView`'s `title` updated to the exact sentence in `ux/07` §2c: "Show
  canvas grouped by SDLC stage. Drag a node into a lane to tag it — position stays wherever you
  drop it. Drag past Operate to clear the tag."
- **Untouched, as specified**: `validatePipeline`, `DOC_LEGEND`, `autoLayout()`'s stage-aware
  sort, both seed functions (`demoPipeline()`/`sdlcPipeline()`). The contract (decision 11 §2) is
  unchanged — this was an interaction-layer revision only.

## Verification

1. `node --check` on the extracted `<script>` block: passes.
2. **No browser-automation tool was actually available in this session**, despite the task
   description referencing `mcp__Claude_Browser__*` tools — they were not present in this
   session's tool list. This is a real gap against the ask ("USE THEM to actually verify in the
   browser") and is flagged here rather than silently worked around. In its place:
   - Isolated logic verification: extracted the real, unmodified `STAGES`, `COL_W`, `NODE_W`,
     `stageIndexForX`, and `nodeStageChipHtml` functions from the shipped code into a small Node
     harness and called them directly (not reimplemented). Results: a node at `x=0` (center 118)
     resolves to lane 0 (`plan`); a node dragged to `x=918` (center inside lane 3) resolves to
     `deploy`; a node with center `< 0` or past the fifth lane's right edge resolves to `-1`
     (clear); `nodeStageChipHtml()` returns the expected chip markup for a valid stage, `""` for
     unset or an unrecognized value.
   - Code review (not execution) for the parts a pure-function harness can't reach without a full
     DOM: the `onMove`/`onUp` gating on `stageViewOn`, the `.drop-target` toggle logic mirroring
     `startToolDrag()`, the chip-patch path, and that no code path assigns `n.x`/`n.y` from the
     new stage logic.
   - Confirmed via `grep` that no reference to `stageSelectHtml`, `stageRow`, or
     `node-stage-select` remains anywhere in `index.html` — the dropdown is fully gone, not just
     unreachable.
3. **Not verified this session** (the real gap): an actual `file://` click-through — dragging a
   node with the mouse, watching the live `.drop-target` highlight follow the cursor, confirming
   the chip updates on drop, and confirming Stage-view-off dragging leaves an existing tag
   untouched after toggling back on. Kimmo should do this literal check before trusting the
   interaction; the harness above proves the arithmetic and gating are correct, not that the
   mouse events fire and repaint as expected in a live browser.

## What was deferred (named already in `ux/07` §8 / BL-003's scope — nothing new cut here)

- No snap-to-lane positioning.
- No keyboard-accessible equivalent for setting stage (the dropdown incidentally gave one; noted
  in `ux/07` §8 as a gap for a future accessibility pass, not scoped into this slice).
- No inspector-panel control.
- Everything already out of scope for BL-002 that this doesn't touch: new taxonomy, lane
  resize/reorder/collapse, per-pipeline persisted view state.

## Docs reconciled this turn (Keep the docs true)

- `AGENTS.md`: the Node rendering bullet no longer describes a per-node stage `<select>` — it now
  says `config.stage` has no form control and is set exclusively by drag-to-lane. The Canvas stage
  bands bullet is rewritten: lanes always render when Stage view is on (the BL-002 skip-when-
  untagged behavior is gone), and the bullet now describes the drag-to-assign mechanism, its
  `stageViewOn` gate, and the `.drop-target` highlight reuse.
- `backlog.md`: BL-003's acceptance criteria checked off below and the item marked Done, linking
  this file.

Not committed — standing rule, the session commits only when Kimmo asks.

---

## BL-004 addendum — Dynamic swimlane width

> Owner: data · Date: 2026-09-14
> Built from: [11-canvas-stage-bands.md](11-canvas-stage-bands.md) §8 and
> [../ux/07-canvas-stage-bands.md](../ux/07-canvas-stage-bands.md) §2d (Revision 2). Ships
> BL-004, triggered right after Kimmo
> verified BL-003: *"perfect! well almost, can the swimlane width be dynamic as well, so if a
> card goes <50% outside it widens so cards can also fit next to each other?"*

### What shipped

- **`renderStageBands()`** no longer assigns each band a fixed `i * COL_W` left/width. It now
  computes, left to right, one `{stage, left, width}` entry per lane into a new module-level
  `laneBounds` array:
  - `left` for lane 0 is `0`; for lane `i>0` it's the previous lane's resolved `left + width`
    (cumulative, rightward-only growth).
  - `width` starts at `COL_W` and, for every node currently tagged to that lane, computes
    `localX = n.x - left`, `overflow = (localX + NODE_W) - COL_W`; when `0 < overflow <
    NODE_W * 0.5` the lane's width is raised to `max(width, COL_W + overflow)`. A node at or
    past 50% of its own width past the default edge, or fully inside it, contributes nothing.
  - Floored at `COL_W` always (the `width = COL_W` starting value already guarantees this — no
    separate floor clamp needed).
  - `laneBounds` is reset to `[]` when Stage view is off (bands aren't drawn, so there's nothing
    to hit-test against).
- **`stageIndexForX(centerX)`** rewritten from `Math.floor(centerX / COL_W)` to a linear scan of
  the same `laneBounds` array, returning the index whose `[left, left+width)` range contains
  `centerX`, or `-1` if none does. Both call sites (`onMove`'s live `.drop-target` highlight,
  `onUp`'s tag decision) already called this one function, so the fix applies to both without
  touching their call sites.
- **`onUp`** (the node-header drag handler) gained one line: inside the existing
  `if (stageViewOn)` block, after the tag set/clear and chip patch, it now calls
  `renderStageBands()` unconditionally — not only when the tag changed, since a reposition
  *within* the same lane can change how far a card overflows without changing `config.stage`.
  `onMove` is untouched — no width recompute during drag, per `ux/07` §2d's "when this
  recomputes" rule.
- **No changes** to `validatePipeline`, `DOC_LEGEND`, `autoLayout()`, either seed function, the
  document contract, or any CSS rule — `.stage-band` was already positioned via inline
  `style.left`/`style.width` set from JS, so no fixed-width CSS needed removing.

### Verification

1. `node --check` on the extracted `<script>` block: passes.
2. **No browser-automation tool was available in this session** (same gap as BL-003, noted
   above — despite the task referencing `mcp__Claude_Browser__*` tools, they were not present
   in this session's tool list). In its place:
   - **Isolated logic harness**: extracted the real, unmodified lane-width computation and
     `stageIndexForX` verbatim from the shipped code into a small Node script and ran 8
     scenarios against them directly (not reimplemented, not approximated):
     - No tagged nodes → all five lanes exactly `COL_W`, contiguous at `i * COL_W`.
     - A node overflowing a lane's default right edge by 50px (well under `NODE_W * 0.5` =
       118px) → that lane grows to exactly `COL_W + 50`; the next lane's `left` shifts right by
       the same 50px; earlier lanes unaffected.
     - A node overflowing by exactly `NODE_W * 0.5` (118px, the boundary) → excluded, no
       growth (confirms the strict `<` in the spec, not `<=`).
     - A node overflowing by more than 50% (150px) → excluded, no growth.
     - Two nodes tagged to the same lane, one driving growth and one placed within the
       resulting wider bounds → both nodes' full `[x, x+NODE_W]` ranges fit inside the lane's
       resolved `[left, left+width]` — confirms the lane makes room for both without asserting
       anything about auto-placement.
     - A node overflowing lane 0 (Plan) by 30px → Plan grows to 336, Build's `left` shifts to
       336. A drop at `centerX=320` (past the *old* fixed 306 boundary but inside Plan's new
       336-wide range) resolves to lane 0 (Plan), not Build — confirms `stageIndexForX` uses the
       grown bounds, not the old fixed-`COL_W` division. A drop at `centerX=340` (past Plan's
       new edge) correctly resolves to Build. A drop past Operate's resolved right edge, and a
       drop left of Plan, both resolve to `-1` (clear the tag).
     - Removing the overflowing node from the input (simulating drag-away/delete/retag) →
       the lane's width evaluates back to `COL_W` on the next call — confirms shrink-back needs
       no separate code path, per spec.
     - Five nodes placed at `autoLayout()`'s exact tidy formula (`x = ORIGIN_X + rank*COL_W`,
       `ORIGIN_X=30`) — confirms `rightEdge < laneDefaultRight` (40px slack) holds for every
       rank 0–4, and that feeding those positions through the lane-width computation yields all
       five lanes at exactly `COL_W` — confirms Tidy needs no code changes, matching decision
       11 §8 / `ux/07` §2d's claim rather than assuming it.
     - All 8 scenarios passed on the first run after fixing two arithmetic errors in the test
       setup itself (not the implementation) — the harness script and its output are not
       retained in the repo (throwaway verification only).
   - **Code review** (not execution) for the parts a pure-function harness can't reach without a
     real DOM/mouse: confirmed `onMove` has no `renderStageBands()` call (width doesn't shift
     mid-drag), confirmed `onUp`'s new call sits inside the existing `if (stageViewOn)` guard
     and runs unconditionally (not gated on the tag having changed), confirmed `.stage-band`'s
     CSS has no fixed-width rule that would fight the inline `style.width` JS now sets, and
     confirmed `fitCanvasSize()` (which sizes `.canvas`, and by extension `#stageBands` via
     `inset:0`) reads only node positions, never lane width, so canvas growth and lane growth
     can't conflict.
   - Confirmed by reading (not modifying) `autoLayout()`, `validatePipeline`, `DOC_LEGEND`, and
     both seed functions that none of them were touched by this change (diff review, not grep,
     since the edit was scoped to exactly `renderStageBands()`, `stageIndexForX()`, and one line
     in `onUp`).
3. **Not verified this session** (the real gap, same as BL-003): an actual `file://` click-through
   — dragging a node so it visibly overflows a lane and watching the tint grow, dragging a
   second node in beside it, watching a lane shrink back after moving the driving node away, and
   pressing Tidy to watch lanes collapse. The harness above proves the arithmetic; it doesn't
   prove the browser repaints the way the spec describes. Kimmo should do this literal check
   before trusting the visual behavior.

### Algorithm vs. spec — confirmed match, no deviation

The shipped formula matches decision 11 §8 / `ux/07` §2d exactly:
`laneLeft(i) = laneLeft(i-1) + laneWidth(i-1)`,
`overflow = (n.x - laneLeft(i) + NODE_W) - COL_W`,
`laneWidth(i) = max(COL_W, max over qualifying nodes with 0 < overflow < NODE_W*0.5 of (COL_W +
overflow))`. No deviation was needed.

### What was deferred (named already in `ux/07` §2d / §8, BL-004's own scope — nothing new cut)

- No collision-avoidance, shelf-packing, or auto-placement of a dropped card into a free slot —
  the lane makes room; the user still places the second card. `AGENTS.md`'s existing "no
  node-overlap prevention" rough edge stands, unreversed.
- No user-facing resize handle or manual lane-width override.
- No lane reordering or collapse.
- No left-edge growth — confirmed rightward-only, matching the accepted "band can visually drift
  from an already-placed later-stage node" consequence documented in `ux/07` §2d (data is never
  wrong, only cosmetic tint; Tidy resyncs it).

Not committed — standing rule, the session commits only when Kimmo asks.
