36 — Topbar cleanup shipped
===========================

Date: 2026-09-18
Built from: `docs/design/ux/15-topbar-cleanup.md` (approved).

## What shipped

CSS/markup-only, per spec §5's crawl-safe shippable slice (items 1–4):

1. `#pipelineSelect` shrunk to a compact switcher (`max-width:56px`, was `180px`); `#wfName`
   given `flex:1 1 160px; max-width:420px` so it actually claims the row's reserved space and
   shows the full pipeline name instead of double-truncating alongside the select
   (`index.html` CSS ~L142–152).
2. `#pipelineSelect`/`#wfName`/`#levelSelect`/`#processInput` wrapped in a new
   `<div class="pipeline-identity">` (flex, `gap:8px`, `align-items:center`, `min-width:0`) so
   the four controls read as one cluster, distinct from the view toggle and cost chip
   (`index.html` markup ~L1091–1106, CSS ~L153).
3. Row 2's third `.topbar-group` (Tidy/Stage view/Copy/Paste/Import/Export/Save) split into
   three groups separated by two more `.divider-v`s: view prefs (Tidy, Stage view) · clipboard
   (Copy, Paste) · file I/O (Import, Export, Save, the file input) — mechanical markup move
   only, no button/id/handler/class touched (`index.html` ~L1128–1145).
4. Process field placeholder shortened from `"Process — none"` to `"Process"`
   (`index.html` ~L1103).

Spec §1c (row-1 `flex-wrap` for narrow widths) was flagged optional/cheap in the brief and was
**deferred** — not included, since it touches row-level wrapping behavior beyond the three
components above and wasn't needed to ship the crawl-safe slice cleanly.

## Bug fix (spec §4)

`ensureScrumBaseline()` only seeds the baseline pipeline when entirely absent from storage; it
never backfills new fields (like `process`) onto an already-stored copy from before that field
existed — the same failure mode `fixScrumBaselineLevel()` was written to fix for `level` after
decision 22. Added `fixScrumBaselineProcess()` (`index.html` ~L2461–2472), same shape/pattern as
`fixScrumBaselineLevel()`: idempotent, scoped to `SCRUM_BASELINE_ID` only, backfills
`process: "Scrum SDLC"` when absent/blank. Called at the same point in the load sequence, right
after `fixScrumBaselineLevel()` (~L6047–6049). No format bump — this is in-memory/storage state
repair, not a document schema change.

## Verified

- `node --check` on the extracted `<script>` block: passed.
- Re-read the edited markup region (`index.html` ~L1075–1146) to confirm matching tags and valid
  nesting (four `.pipeline-identity` children inside `#workflowTopbarControls`; four
  `.topbar-group`s + three `.divider-v`s in row 2, up from three groups + two dividers).
- No browser/screenshot tool was available in this session to load the `file://` URL and
  exercise the change live — deferred to a manual check by Kimmo; the change is CSS/markup-only
  and touches no JS logic paths beyond the two backfill-fix additions, which were reviewed by
  reading the code (mirrors `fixScrumBaselineLevel()` exactly).

## Deferred

- Spec §1c (`flex-wrap` on `.topbar-row1` for narrow widths) — optional per spec, not included
  this pass.

## Addendum, 2026-09-18 — superseded by decision 37 (not a rewrite of the shipped record above)

[Decision 37](37-topbar-identity-cluster-revision.md) supersedes items 1 and 4 above, plus the
§1c deferral, in response to Kimmo flagging item 1's result as a regression the same day:

- **Item 1's `#pipelineSelect` shrink to `max-width:56px`.** Kimmo's read: a closed `<select>` at
  56px shows two or three letters of whatever pipeline is open — illegible, not "a compact
  switcher." Decision 37 restores it to `min-width:160px; max-width:240px` (the code's current
  state) and, rather than re-tweaking the width a second time, resolves the double-truncation
  properly: `#pipelineSelect` stays the default-visible identity control, and `#wfName` (the full
  name, editable) is hidden by default and revealed only via a new `#btnRenamePipeline` toggling
  `.is-renaming` on a new `#pipelineField` wrapper. None of that — `#pipelineField`,
  `#btnRenamePipeline`, `.is-renaming` — exists anywhere in this document; it's decision 37 only.
- **Item 4's placeholder, `"Process — none"` → `"Process"`.** Decision 37 changes it again, to
  `"e.g. Sprint delivery"`, once the new `.topbar-field-label` captions (also decision 37, lifted
  from `.total-chip .label`) take over the labeling job the placeholder was doing alone.
- **The §1c deferral.** Decision 37 §R3 promotes row-wrap on `.topbar-row1` from optional to
  included — the wider identity cluster (real select width + rename button + three captions) needs
  the narrow-width escape hatch more than the original 56px sliver did. It shipped after all, just
  not in this pass.

Items 2 (`.pipeline-identity` wrapper) and 3 (row-2 group split) above are unaffected and still
describe the current code. Nothing above changes what shipped in this commit was *correct given
what it knew* at the time — the record stands as the record of what was built and verified on
2026-09-18, before Kimmo's same-day feedback. This addendum exists so a reader hitting this file
later isn't misled by a width value and a deferral the product has since moved past.
