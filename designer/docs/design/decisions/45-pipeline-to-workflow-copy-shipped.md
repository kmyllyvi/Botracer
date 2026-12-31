# 45 — "Pipeline" → "Workflow" copy pass, and "Workflow" view → "Canvas", shipped

> Owner: data · Date: 2026-09-25 · Status: shipped.
> Built from: [../ux/19-pipeline-to-workflow-copy.md](../ux/19-pipeline-to-workflow-copy.md),
> approved by Kimmo 2026-09-25. Applied after ux/18 (process-level tool stack, decision 43) and
> ux/17 (loop visibility top 3, decision 44) both landed, per the spec's own sequencing
> precondition (§1) — confirmed met before starting.

## What shipped

Copy-only pass over every **user-visible** string in `index.html` that said "pipeline"/"Pipeline",
plus the view-toggle rename "Workflow" → "Canvas" (button text only). No control, schema, formula
or wire name changed.

- All 64 numbered sites in ux/19 §§2–9 applied: the view-toggle button text (`#viewToggle`'s first
  button now reads "Canvas"; both "Go to Workflow" buttons now read "Go to Canvas"), the topbar's
  pipeline-identity control (label, aria-labels, titles — element ids/classes unchanged, per the
  spec's hard constraint), every import/export/validation message, the three `DOC_LEGEND` rewrites
  (§5.1), the two pre-existing ux/18 strings it sits next to (§6, #37/#38), the Analysis view (§7),
  the Compare view (§8), and all 9 sites (not 5 — see below) sharing the literal `"Untitled
  pipeline"` fallback (§9), replaced with `replace_all` since every occurrence was character-for-
  character identical.
- The paired edit to `docs/design/product/in-file-readme.md` §2 (4 of its 5 flagged lines are
  mechanical, one — "A workflow is a pipeline document…" — a rewrite per §5.1, since a mechanical
  swap would have produced "a workflow document" doing two jobs in one sentence). Applied
  identically to the in-file `<script id="readme">` block in `index.html`; verified byte-identical
  after edit (see Verification below).
- `AGENTS.md`'s two passages describing the shipped UI (lines ~605, ~794: "alongside Workflow/
  Tools" → "alongside Canvas/Tools"; `` `Workflow | Tools | Analysis | Compare` `` → `` `Canvas |
  Tools | Analysis | Compare` ``).
- **One additional site beyond the spec's 64**, found by the acceptance grep and fixed for the same
  reason the other 64 were: `renderNodes()`'s empty-canvas hint, `"Click a block on the left to
  start building this pipeline."` → `"...this workflow."` This string is pre-existing (not
  introduced by ux/17/ux/18) and wasn't in ux/19's enumeration — an omission in the spec's audit,
  not a deliberate exclusion (it isn't named in §0 or §11 as staying, and leaving it would have
  failed the spec's own acceptance grep). Flagging it here per the task brief's instruction to note
  any site the spec's numbering predates.

## What did not change (per the spec's hard constraint, §0)

The `pipelines` JSON key, `format: "gate-and-ledger/v3"`, every code identifier
(`pipelineDoc()`, `pipelineTotals()`, `switchPipeline()`, etc.), every element id/CSS class
(`#pipelineSelect`, `#pipelineField`, `.pipeline-identity`, `.pipeline-select`, …), the
`gateledger.*` `localStorage` keys, the internal view-router key `"workflow"`
(`data-view="workflow"`, `setView("workflow")`), and `slug()`'s internal fallback string
(`s||"pipeline"`). All confirmed still present verbatim. No migration, no format bump.

## Verification

- `node --check` on the extracted `<script>` block: passes.
- The in-file `<script id="readme">` block and `docs/design/product/in-file-readme.md` §2 content
  compared programmatically after the edit: byte-identical (5561 chars each). Confirmed the block
  still starts immediately after `<meta charset="utf-8">` on its own line, and contains neither
  `</script` nor `<!--`.
- A jsdom harness (loaded `index.html` with `runScripts: "dangerously"`) confirmed: the view toggle
  reads `Canvas · Tools · Analysis · Compare` and each button's `.active` state switches correctly
  on click; the Scrum baseline seed is present at load; `pipelines/
  04-scrum-sdlc-crawl.json` and `05-scrum-sdlc-walk.json` each import via the Paste sheet with an
  empty `pasteMsg` (zero warnings, sheet auto-closes); a batch paste of
  `{"pipelines":[...]}` containing both documents also imports cleanly with zero warnings; no
  `window.onerror` fired at any point.
- Acceptance grep: `grep -n '[Pp]ipeline' index.html`, manually audited every remaining hit — all
  are either exempted wire names/ids/classes (§0), code comments (developer-facing, out of scope
  for a copy pass), or the historical `RETIRED_SEED_NAMES` literal (matches an old stored
  pipeline's actual on-disk name from before the terminology decision — changing it would break
  the removal match against already-stored data, not a UI string).

## Deferred / out of scope

Nothing was deferred — this was a copy-only pass with no crawl/walk/run judgment calls. Per ux/19
§11, left alone on purpose: every decision record (`docs/design/decisions/*.md`), the numbered UX
specs themselves (`ux/01`–`18`, prose untouched beyond ux/19's own confirmation that their *new*
strings needed no edit), the `pipelines/*.md`/`*.json` example documents, and
`backlog.md`/`docs/design/decisions/41-level-definitions.md` (out of scope, shown modified in git
status from other in-flight work — not touched here).
