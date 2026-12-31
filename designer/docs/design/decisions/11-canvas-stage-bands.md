# 11 — Stage tagging + canvas stage bands (contract decision)

**Status:** shipped 2026-09-14 as BL-002 — see
[12-canvas-stage-bands-shipped.md](12-canvas-stage-bands-shipped.md) for what shipped then.
**Superseded in part, 2026-09-14 (same day, after Kimmo saw the shipped dropdown):** the
authoring mechanism in §3 and the "no drag-to-retag" line in §6 are overturned by this
revision. Kimmo: *"oh I wanted rather swimlanes/boxes than each node having stage dropdown.
Drag n drop to right state/swimlane."* The data contract below (§2: `config.stage`, its
vocabulary, validation) is **unchanged** — this was always meant to be additive and stays
additive. Only *how a human sets the field* changes. Full interaction spec is in the revised
[`ux/07-canvas-stage-bands.md`](../ux/07-canvas-stage-bands.md); this file's §3, §4 and §6 are
amended below to match, and ships as new backlog item
BL-003, not a
re-open of BL-002.

**Superseded in part again, 2026-09-14 (same day, after Kimmo verified BL-003):** Kimmo —
*"perfect! well almost, can the swimlane width be dynamic as well, so if a card goes <50%
outside it widens so cards can also fit next to each other?"* This is a **rendering-layer**
change only — no part of §2 (the contract) is touched. New **§8** below specifies the lane
width/offset formula and the correction it requires in `stageIndexForX`. Ships as new backlog
item BL-004. Full layout spec (states,
copy, worked formula with inline comments) is in the revised
[`ux/07-canvas-stage-bands.md`](../ux/07-canvas-stage-bands.md) §2d — this section is the
short contract-adjacent summary; `ux/07` §2d is authoritative on the algorithm.

## 1. What's being added (original, unchanged)

Kimmo's original ask: bring the Tool stack board's "grouped by SDLC stage" idea to the main
workflow canvas — "somehow visually have the nodes in right steps of the SDLC (at least). By
default but optional."

Two additive pieces:

1. **A per-node `config.stage` field** — optional, one of the same five ids the Tool stack
   board already uses (`STAGES`: `plan`, `build`, `test`, `deploy`, `operate`), or unset.
2. **A canvas visual grouping** driven by that field — colored background swimlanes behind
   the nodes, a small stage chip on each tagged node, and stage-aware placement folded into
   the existing "Tidy" button. See `ux/07-canvas-stage-bands.md` for the full layout spec.

## 2. Contract: additive, no format bump (unchanged by this revision)

`config.stage` is a plain optional key inside `node.config`, the same free-form object that
already carries `fields`, `model`, `manualMinutes`, etc. It does **not** change
`SCHEMA_VERSION` (`gate-and-ledger/v3` stays `v3`).

- **Vocabulary:** exactly the five `STAGES` ids already defined for the Tool stack board —
  `plan | build | test | deploy | operate`. No new taxonomy. Case-insensitive on import,
  trimmed; stored lowercase.
- **Validation (`validatePipeline`):** if `config.stage` is present and not one of the five
  ids, treat it as unset and push one warning per offending node. Never a hard rejection.
- **Missing/absent `config.stage`:** valid, means "unstaged."
- **`DOC_LEGEND.fields`:** the sentence from §5 (unchanged).

Nothing here changes with the interaction revision: the document contract is identical
whether the field was set by a dropdown or by a drag-drop. A reader of the exported JSON with
no access to the UI can't tell which authoring mechanism produced any given `config.stage`
value, and doesn't need to. **Still true after §8** — lane width is display-only geometry,
never written to the document, never read by `validatePipeline`.

## 3. Where it's authored — REVISED

> Original text (shipped as BL-002, now removed as the mechanism):
> *"A `<select>` row, one per node... changing it calls `renderNodes()`..."* — kept in
> `ux/07`'s history block, not repeated here.

**Current:** `config.stage` is set, changed, or cleared by dragging the node's header
(`.node-head`) — the existing drag gesture that already repositions nodes — and dropping it
with its horizontal center inside one of the five stage lanes' `x`-ranges. Landing inside a
lane sets `config.stage` to that lane's id; landing outside all five (left of Plan or right of
Operate) clears it. This only happens while the Stage view toggle is on; with it off, drag is
exactly the pre-feature reposition-only behavior — `config.stage` is never read or written by
`onMove`/`onUp` in that state.

This is now the **only** authoring mechanism — no per-node `<select>`, no inspector control.
See `ux/07` §3 for the full interaction spec (live drop-target highlight, the "why not keep
both" reasoning, and the accessibility gap this leaves for a future pass). This is still a
data-layer decision file, not the UX file, but it's worth stating here because it changes
what "authored" means for the contract in §2: the field is set exclusively by a positional
gesture now, not a form control, which is why the bootstrap question in §4 mattered enough to
resolve explicitly.

**§8 note:** the lane a drop lands "inside" is now determined by each lane's *current*
(possibly grown) `x`-range, not a fixed `i * COL_W` slice — see §8's correction to
`stageIndexForX`. This changes *which lane a borderline drop is attributed to* in the exact
cases where an earlier lane has grown, but does not change the authoring mechanism itself.

## 4. `autoLayout()` becomes stage-aware, additively (unchanged by this revision)

`autoLayout(list, links)` today ranks nodes by longest-path over connections (dependency
order) and lays them left-to-right in that rank. This decision adds a **primary sort key**:
when at least one node in `list` has `config.stage` set, place by `STAGES` index first
(unstaged nodes sort after `operate`, i.e. rightmost), and use the existing dependency-rank
computation only as the **tie-breaker column within the same stage**. When no node in the list
has a stage set, `autoLayout` behaves exactly as it does today.

This still does **not** create an "auto-arrange on stage change" trigger. Dragging a node
into a lane sets its tag (§3) but does not itself re-run `autoLayout()` or move any other
node — Tidy (the existing button) is still the only thing that rearranges positions. The
revision changes *what sets the tag*, not *what moves nodes*.

**§8 note:** `autoLayout()` needs **no changes** for dynamic lane width. It places every
same-stage node at the identical fixed `x = ORIGIN_X + stageRank * COL_W` and staggers only
`y` — with `ORIGIN_X = 30` and `NODE_W = 236`, that leaves every tidied node 40px inside its
lane's default right edge, so no tidied node ever triggers lane growth. Lane width and
`autoLayout()`'s placement math never need to read from or write to each other; see `ux/07`
§2d's "Tidy / autoLayout()" subsection for the full reasoning.

## 5. `DOC_LEGEND` addition (unchanged)

Append to `fields` (exact sentence, appended after the existing `manualMinutes` sentence):

> `config.stage` (optional, any node type) tags a step with the SDLC stage it belongs to —
> one of `plan`, `build`, `test`, `deploy`, `operate`. Unset is valid and means unstaged;
> unrecognized values are ignored on import.

## 6. Explicitly out of scope — REVISED

- **No new taxonomy or per-project custom stages.** Reuses `STAGES` verbatim. (Unchanged.)
- ~~**No enforcement.** A node's `config.stage` and its canvas `x`/`y` position are
  independent. Dragging a "Build"-tagged node into the "Deploy" band does not retag it, error,
  or snap it back. The band is a reference backdrop, not a container.~~ **Overturned by this
  revision.** Dragging a node between lanes *is* now how `config.stage` is set (§3). What's
  still true and stays true: dragging never snaps or moves the node's `x`/`y` to fit a lane —
  only the tag changes, position is whatever the user dropped. So the position-independence
  claim survives in a narrower form: **position stays free; the tag no longer does.**
- **No inspector-panel control.** Still true — and now the only place stage lives at all,
  since the node-card dropdown is also removed (§3). There is exactly one authoring surface
  (the lanes), not zero-or-two.
- **No per-pipeline "stage view" toggle persisted in the document.** Unchanged — workspace
  view state, per `ux/07` §2c.
- **Seed data:** unchanged — only `sdlcPipeline()` pre-tagged, `demoPipeline()` left untagged.
- **No collision-avoidance placement (§8/BL-004).** Dynamic lane width makes room for a
  manually-dragged card; it does not auto-place a second card into a free slot, and it doesn't
  detect literal card-on-card overlap. `AGENTS.md`'s "no node-overlap prevention" rough edge
  stands, unreversed.

## 7. Change list for whoever builds this — REVISED for BL-003

Original BL-002 change list (already shipped, listed here for reference — do not redo):
`STAGES`, `validatePipeline`, `DOC_LEGEND.fields`, `autoLayout()`'s stage-aware sort,
`sdlcPipeline()` seed tags. None of these change in this revision.

**New/changed for BL-003:**

- `nodeBodyHtml()` / `stageSelectHtml()`: **remove** the stage `<select>` row from all six
  node types. `stageSelectHtml()` itself can be deleted once nothing calls it.
- `renderStageBands()`: remove the `anyTagged` early-return — render the five lanes and
  headers whenever `stageViewOn` is true, tagged or not (`ux/07` §2b/§4).
- Node-header drag handler (the existing `onMove`/`onUp` pair on `.node-head` mousedown,
  ~line 2291 in `index.html`): add, gated on `stageViewOn`,
  - in `onMove`: compute the dragged node's center-x against the five lane ranges and toggle
    `.drop-target` on the matching `.stage-band` (mirroring `startToolDrag()`'s existing
    `columnAt()`/`.drop-target` pattern for the tool board, ~line 1897–1908),
  - in `onUp`: recompute the same test at final position, set or delete `n.config.stage`
    accordingly, clear any leftover `.drop-target` class, patch the stage chip, `persist()`.
- Toggle (`#btnStageView`) `title` attribute: update per `ux/07` §2c's new copy.
- No changes needed to `validatePipeline`, `DOC_LEGEND`, `autoLayout()`, or either seed
  function — all untouched by this revision.

## 8. Dynamic lane width — NEW, BL-004 (contract-adjacent summary; `ux/07` §2d is authoritative)

**Why:** `COL_W` (306) leaves only 70px past a card's own width (`NODE_W`, 236) — not enough
room for two same-stage cards to sit side by side after a manual drag. Kimmo hit this
immediately after verifying BL-003 and asked for lane width to respond to overflow.

**Formula** (full derivation and comments in `ux/07` §2d):

```
// per lane i, left to right, using each earlier lane's already-resolved width
laneLeft(0) = 0
laneLeft(i) = laneLeft(i-1) + laneWidth(i-1)

// per lane i, over nodes n tagged to STAGES[i]
localX    = n.x - laneLeft(i)
overflow  = (localX + NODE_W) - COL_W
// 0 < overflow < NODE_W*0.5  → this node wants laneWidth = COL_W + overflow
// overflow <= 0 or >= NODE_W*0.5 → this node contributes COL_W (no growth)
laneWidth(i) = max(COL_W, max over qualifying nodes of (COL_W + overflow))
```

- **Growth direction:** rightward only. A lane never grows left to chase a card whose left
  edge pokes into the previous lane — that's accepted as harmless visual overlap of tints
  (nodes render above bands), not fixed. Growing rightward only avoids needing to reflow every
  earlier lane's offset retroactively.
- **Recompute timing:** on every `renderStageBands()` call only (full render, and once more
  explicitly at the end of a drag's `onUp`) — never inside `onMove`. This is what keeps a lane
  visually stable for the duration of one drag and avoids per-frame thrash.
- **Floor:** `max(COL_W, ...)` — never narrower than `COL_W`, matching the existing "always
  render at least `COL_W`" rule from §2b.
- **Shrink-back:** not a separate code path. Because width is recomputed from scratch each
  call, a lane that no longer has an overflowing node simply evaluates back to `COL_W` on the
  next render — same mechanism as growth, not a special case.
- **`autoLayout()`:** no changes (§4 note above).
- **`stageIndexForX` — required correction, not optional.** The shipped BL-003 version
  (`Math.floor(centerX / COL_W)`) assumes every lane is exactly `COL_W` wide, which stops being
  true once a lane grows. It must instead scan a cached `laneBounds` array (the same
  `{left, width}` pairs `renderStageBands()` computes and uses to position the bands) and
  return the index whose range contains `centerX`, or `-1` if none does. Both call sites
  (`onMove`'s live highlight, `onUp`'s tag decision) already call this one function, so fixing
  it once keeps both consistent with what's actually on screen — same "can't drift" property
  BL-003 established for the fixed-width case.
- **Known, accepted consequence:** growing an earlier lane shifts every later lane's rendered
  position right, without moving any node's stored `x`/`y`. A node tagged to a later stage can
  therefore visually drift into an earlier lane's widened tint even though `config.stage` is
  still correct. Accepted, not fixed — bands are backdrop, not enforced containers (§6); Tidy
  resolves it by fully repositioning every node and collapsing every lane back to `COL_W` in
  the same action. Full reasoning in `ux/07` §2d.

**Change list for `data` (BL-004):**

- `renderStageBands()`: replace the fixed `i * COL_W` left/width assignment with the
  `laneLeft`/`laneWidth` computation above; cache the resulting `{stage, left, width}` array
  (e.g. module-level `laneBounds`) for `stageIndexForX` to read.
- `stageIndexForX(centerX)`: rewrite to scan `laneBounds` instead of dividing by `COL_W`.
- `onUp` (node-header drag handler): add a call to `renderStageBands()` at the end, inside the
  existing `if (stageViewOn)` block, unconditionally (not only when the tag changed) — a
  reposition within the same lane can change overflow without changing `config.stage`.
- No changes to `validatePipeline`, `DOC_LEGEND`, `autoLayout()`, either seed function, or the
  document contract in §2.
