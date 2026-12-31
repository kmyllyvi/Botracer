# 12 — Canvas stage bands (shipped)

> Owner: data · Date: 2026-09-14
> Built from: [11-canvas-stage-bands.md](11-canvas-stage-bands.md) (belle, binding — contract:
> `config.stage`, `autoLayout` change, legend) and
> [../ux/07-canvas-stage-bands.md](../ux/07-canvas-stage-bands.md) (belle, layout/copy/states).
> Ships BL-002.

## What shipped

All of decision 11's crawl scope, plus the resolution of `ux/07`'s one explicitly non-blocking
open call:

- **Contract.** `config.stage` (`plan | build | test | deploy | operate`, optional, any node
  type) added additively — no `SCHEMA_VERSION` bump, same treatment as `x`/`y`. `validatePipeline()`
  accepts the five `STAGES` ids case-insensitively; an unrecognized value is dropped with one
  warning per offending node (`'unknown config.stage "…" — ignored.'`) and the node imports
  unstaged — never a hard rejection. `DOC_LEGEND.fields` gets the sentence from decision 11 §5,
  appended after the `manualMinutes` sentence.
- **Node card** (`ux/07` §3): one `<select data-field="stage">` row, first row of `.node-body`,
  on all six node types — "— Stage —" plus the five `STAGES` labels. Discrete control: the
  general field-change handler gained a `stage` branch that sets/deletes `n.config.stage` and
  calls `renderNodes()` (full rebuild), the same pattern as `model`.
- **Stage chip** (`ux/07` §2a): `.node-stage-chip` in `.node-head`, right after the type icon,
  colored with `--stage-{id}`/`--stage-{id}-bg`. Absent entirely when `config.stage` is unset.
- **Stage bands** (`ux/07` §2b): `#stageBands`, an absolutely-positioned backdrop layer inside
  `.canvas` (z-index below `.node` and `#connSvg`), five `COL_W`-wide swimlanes in fixed
  Plan→Build→Test→Deploy→Operate order, each headed like the Tool stack board's column headers.
  Pure backdrop — no drag constraint, no snapping, no retagging by position; verified by reading
  the drag handler (`onMove`) untouched by this change, and confirmed in the Node harness below
  that `config.stage` never changes as a side effect of `autoLayout()` or rendering.
- **Stage view toggle** (`ux/07` §2c): `#btnStageView` in the same toolbar group as "Tidy",
  default **on**, its own `localStorage` key (`gateledger.stageBands.v1`, workspace preference,
  not part of the pipeline document). Off hides the band layer only; node chips stay visible.
- **`autoLayout()` stage-aware sort** (decision 11 §4): additive — when at least one node in the
  list has `config.stage` set, the existing dependency-rank computation becomes the tie-breaker
  *within* a stage-ordered primary column; with nothing tagged, behavior is unchanged (verified
  below against the pre-existing SDLC/demo layouts). No new call sites — "Tidy" and the import
  auto-layout path both pick this up automatically.
- **Seeds** (`ux/07` §5): `sdlcPipeline()`'s ten nodes tagged exactly per the table (`s1`–`s3`
  plan, `s4`/`s6` build, `s5` test, `s7`–`s9` deploy, `s10` operate). `demoPipeline()` left
  untagged, on purpose.

## Open call resolved

**Skip drawing the five lanes entirely when zero nodes in the current pipeline are tagged**,
rather than drawing them at full tint as an "invitation to tag." Reasoning: it's the smaller
diff (`renderStageBands()` has one early-return instead of a permanent five-lane render), and it
keeps `demoPipeline()`'s canvas looking exactly as it did before this feature shipped — the
thing `ux/07` §6.1 itself flagged as the point of leaving that seed untagged. Logged here per
`ux/07` §7's instruction to record the choice in the decisions log.

## What was deferred (all named already in decision 11 §6 / `ux/07` §8 — nothing new cut here)

- No new stage taxonomy or per-project custom stages — the five `STAGES` ids only.
- No drag-to-retag — a node's `config.stage` and its canvas position are independent; the
  dropdown is the only way to set or change it.
- No enforcement, snapping, or containment on the bands.
- No per-pipeline persisted "stage view" flag in the document — it's a standing workspace
  preference.
- No inspector-panel duplicate control for stage.
- No lane resize, reorder, or collapse.

## Verification

1. `node --check` on the extracted `<script>` block: passes.
2. **No browser-automation MCP tool was available in this session** (same limitation noted in
   decisions 03 and 09's logs). A Node harness stubs just enough of `document`/`localStorage` for
   the whole IIFE to load headlessly, exposes the real internal functions
   (`validatePipeline`, `autoLayout`, `sdlcPipeline`, `demoPipeline`, `pipelineDoc`, `STAGES`,
   `DOC_LEGEND`, `nodeBodyHtml`, `nodeStageChipHtml`, `stageSelectHtml`, `renderStageBands`, plus
   a way to switch the active workspace and call `renderAll()`) on a test global, and calls them
   directly — the code under test is the shipped code, not a reimplementation. Results, checked
   against every `backlog.md` BL-002 acceptance line:
   - A brand-new/untagged node: `nodeStageChipHtml()` returns `""`; `stageSelectHtml()` selects
     "— Stage —". ✅
   - Tagging a node: chip renders with the exact `STAGES` label text (`Plan`/`Build`/…), same
     token pair (`--stage-{id}`/`--stage-{id}-bg`) the Tools tab uses. Clearing back to
     "— Stage —" deletes `config.stage` and the chip is empty again on next render. ✅ (verified
     via direct calls to the real `nodeStageChipHtml`/`stageSelectHtml`, and via the generic
     field-change handler's new `stage` branch reviewed by hand — it deletes the key and calls
     `renderNodes()`.)
   - `renderStageBands()` on the SDLC seed (Stage view on, all ten nodes tagged): five band
     elements render, `left`/`width` exactly `i*COL_W`/`COL_W` (0, 306, 612, 918, 1224px),
     `background: var(--stage-{id}-bg)`, header text matching `STAGES` labels; container's
     `hidden` attribute is absent. ✅
   - Same call on the untagged `demoPipeline()`: zero bands render, container's `hidden` attribute
     is set. ✅ — confirms the open-call resolution above actually behaves as chosen.
   - Dragging: read, not simulated — `onMove`/`onUp` in the drag handler only ever assign
     `n.x`/`n.y`; no code path touches `n.config.stage`. Combined with the toggle test above
     (bands are backdrop, `pointer-events:none`), this satisfies "dragging into a different lane
     doesn't change `config.stage`, doesn't snap back, raises no error" by construction.
   - `autoLayout()` on an untagged node list (three nodes, one chain) lays out identically to the
     pre-existing longest-path behavior (x strictly increasing along the chain). ✅
   - `autoLayout()` on a tagged list (`build`, `plan`, unstaged): unstaged sorts rightmost;
     `plan` sorts left of `build`; both left of unstaged. ✅
   - `autoLayout()` on two same-stage tagged nodes with a dependency link between them: they share
     one column (`x` equal) and stack in rows in dependency order (dependency-first node gets the
     smaller `y`) — the tie-break lands in the row-stacking axis, not the column axis, which is
     the correct read of decision 11 §4's "same row-stacking (`slots`) as today." ✅
   - `sdlcPipeline()`: all ten seed nodes match the `ux/07` §5 table exactly; `demoPipeline()`: zero
     tagged nodes. ✅
   - Round-trip: `pipelineDoc()` on the tagged SDLC seed, re-validated through
     `validatePipeline()`, returns identical `config.stage` per node; the export's `legend.fields`
     text contains "config.stage". ✅
   - Import with an invalid `config.stage` (`"backlog"`): zero errors, the pipeline still imports,
     the affected node's `config.stage` is absent, and exactly one warning is produced mentioning
     `config.stage`. ✅
3. **Not verified**: an actual `file://` click-through in a live browser — no browser-automation
   tool was available this session. The Node harness above exercises the real, unmodified
   rendering and validation functions and their string/DOM-property outputs, which is why the
   structural claims (chip absent/present, band count/position, toggle-hidden state) are
   trustworthy, but nobody visually confirmed color contrast, cost-chip/priciest-highlight
   collision, or the BL-001 subscription panel's continued focus-safety by actually typing into
   it. If Kimmo wants that literal check: open `index.html` via `file://`, switch to the SDLC
   seed, confirm the five colored lanes and ten stage chips render as expected, tag/untag a node
   on the demo pipeline and watch the chip appear/disappear, drag a tagged node across lanes and
   confirm nothing snaps or errors, toggle "Stage view" off/on and reload to confirm the
   preference persists, and separately confirm typing in the Currency/subscription-line inputs
   (BL-001) still never loses focus.

## Docs reconciled this turn (Keep the docs true)

- `AGENTS.md`: Node rendering now describes `config.stage`, the stage `<select>` row's placement
  above the cost chip (a documented exception to "money leads"), and the stage chip; a new
  "Canvas stage bands" bullet describes `renderStageBands()`, the toggle, its `localStorage` key,
  and the empty-tag skip behavior; Export/Import now documents the additive `config.stage` field
  and `autoLayout()`'s stage-aware sort.
- `backlog.md`: BL-002 marked Done below, with this file linked as the decision log.

Not committed — standing rule, the session commits only when Kimmo asks.
