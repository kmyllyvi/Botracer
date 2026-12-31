# 68 — Project › Workflow › Level: shipped (offline edition)

Date: 2026-10-17. Built from: decision [67](67-project-workflow-level.md) (accepted 2026-10-17) and
[ux/31](../ux/31-project-workflow-level.md) + its mockup (the UI spec of record; where it differs from 67 on UI
detail, ux/31 wins). Offline edition only: decision 66 (online teaser, `EDITION`, locks, deploy script) is a
separate later build and nothing from it was built.

## Shipped
- **Topbar.** Three native `<select>`s (`#projectSelect`, `#workflowSelect`, `#levelNav`) in a fixed
  `5rem 13rem` grid (`.topbar-field` is `display: contents`), always three rows. Measured in headless Chrome at
  1400, 700 and 500 px viewports: label left edges equal, box left edges equal, "Workflow" not clipped, block
  312 px wide (fits a 390 px viewport's container). `#wfName`, the rename button, the topbar `New` button and the
  process text field are removed; Duplicate and Delete stay.
- **Navigation.** Choosing an existing entry calls `switchPipeline()`. Project reopens its last-open document this
  session (`lastOpenByProject`, session-only), else its first workflow's lowest level. Workflow keeps the current
  level when that workflow has it, else opens its lowest. Level always lists L0–L3; a level with no document is
  "Create L{n} from L{m}" (nearest lower level that has one), a missing L0 is "Create L0 (blank)".
  `createLevel(n)` deep-copies the source (so nodes, connections, subscriptions, rate, runs, iteration, purpose
  and pickup wait carry), sets level/project/workflow, opens it, leaves the source untouched.
- **New project… / New workflow…** open `#newDocSheet` (`.sheet.sheet-narrow`, Escape/backdrop/Cancel, focus
  returns to the selector, Enter submits). Each creates an empty L0 · baseline. Inline `.sheet-msg` errors for an
  empty name and for a name matching an existing one by `slug()` in that scope.
- **Edge cases.** No process → listed under the project's Workflow list as `{stored name} · unsorted`, its Level
  box shows only its own level or "no level", no Create entries. Process but no level → an extra "no level" entry
  after L3. Two documents at one triple → `L1 · crawl` and `L1 · crawl (2)` (`levelSuffixOf`, store order).
  "No project" is a normal bucket shown only while some document has none.
- **Inspector.** A "Where this sits" block above Purpose & context: Project and Workflow (`<input>` + datalist,
  continuous-typing, `input` → `persist()` only, selects and datalists refresh on `change`), Level (discrete
  select, same undo-snapshot trick as before). Blank deletes the key. The hint switches to "Give it a workflow
  to file it with the others." while the workflow is empty.
- **Data.** New optional top-level `project`: copied explicitly in `validatePipeline` (non-string → dropped with a
  warning, blank → absent silently), written by `pipelineDoc()` before `process`. `process`/`level` keep wire
  names and values. `groupKeyOf(p)` = `groupSlug(project) + "|" + groupSlug(process)`; `pipelineGroupOf` uses it,
  so Compare, the Tools board, the Analysis lane chart, Risks "other levels", `referenceBaselineOf`/
  `baselineDeltaOf` (via the group) never merge two projects' same-named workflow. `format` stays
  `gate-and-ledger/v3`; no stored-pipeline migration.
- **Derived names.** `longNameOf(p)` = `{Project} › {Workflow} › L{n}` when the document has both process and
  level, else the stored `name`. Used by `document.title`, the Export file name (`trial-a-…-l1.json`), the delete
  confirmation, the exported `name`, and the `## The workflow: …` line in the Re-analyse and risk-review prompts.
  `persist()` no longer touches `p.name`. Compare, the Tools board, the Flow lane chart and Risks show the level
  label (`variantLabel`) with Project › Workflow stated once (new `.compare-context` line; the Tools board's and the
  Flow caption's existing notes reworded). Small pills show `L1` with the full label as `title` and screen-reader
  text; the Tools level-filter chips read `L0 · baseline` … `L3 · run`.
- **Documentation.** `DOC_LEGEND.project` and `.name` added, `.process` and `.level` reworded (L0–L3), the cost
  sentence now says "same project and process values"; the in-file `#readme` gains a "Project, workflow, level"
  section, L-labels beside the level words, `project` in procedure step 3 and in the minimal example.
- **Seed.** The Scrum baseline now has `project: "Example team"` (it already had `process: "Scrum SDLC"`).
  A stored copy from an earlier build is not touched and sits under "No project".

## Deferred
- All of decision 66: no `EDITION` config, no feature locks or "(switched off)" text, no invite modal, no
  Reset example, no deploy script, no "Trial-A" build check. Nothing online was built.
- Compare across workflows in a project (67 §7: stays "versions of one workflow"). The short form
  `{Workflow} · L{n}` has no visible home and was not rendered (ux/31 §3).
- Moving the cost chip / view toggle out of row 1 (ux/31 Q6): not needed, the block fits.

## Departures from ux/31 (judgement calls, each small)
- **Create with no lower level.** ux/31 §5.3 defines "from the nearest lower level" and a blank L0, but not L1/L2 when
  only a *higher* level exists (e.g. only L3). Built as "Create L{n} from L{m}" using the nearest *higher* level; if
  there is none at all, "Create L{n} (blank)". Never offered for L0.
- **Blank documents keep the shared frame facts.** "Create L0 (blank)" starts with no steps and no seats but copies
  purpose, iteration, runs, rate, currency and pickup wait from the open document (readme procedure step 3: variants
  share them), so Compare doesn't open on a volume/rate mismatch. "New project…"/"New workflow…" start from plain
  defaults (500 runs, €60, empty purpose), since there is no sibling to inherit from.
- **No level pill beside a level label.** Where the label already is the level (`L1 · crawl` in Compare heads,
  Flow lane rows, Risks "other levels"), the small pill was dropped as redundant; the Analysis header keeps its pill.
- **Level `<select>` in the inspector** reads "not set" instead of ux/31's "no level" for the empty option; the
  topbar Level box says "no level".
- **Scrum seed project name** "Example team" is my choice (ux/31 names none for the offline seed).
- The ux/31 mockup's offline sheet placeholder used "Trial-A"; the shipped placeholders are generic
  ("e.g. Customer support", "e.g. New feature", "e.g. Bug fixing") and `DOC_LEGEND.project` uses "Customer care".

## Verified
- `node --check` on the extracted script: clean.
- Headless Chrome, `file://`, no console/`window.onerror` errors across all scenarios. A throwaway harness (outside
  the repo) injected a script at the end of the IIFE and drove the real handlers:
  - Scrum seed figures **byte-identical** to the previous build (HEAD): design 23,040/sprint, 12 touchpoints,
    9 handoffs, 7 pickups, 320 active minutes, 19 nodes, 14 connections.
  - Trial-A `06-…-adapted`, `08-…crawl`, `09-…walk` JSON imported with `"project": "Trial-A"` added in memory
    (files untouched): one group of 3, no import warnings. Level list `L0 · baseline / L1 · crawl / L2 · walk /
    Create L3 from L2`; navigation across levels; Create L3 from L2 copied 19 nodes, source stayed `walk`.
  - New workflow ("Bug fixing") and New project sheets: empty-name and case/spacing-duplicate refusals, blank L0
    created and opened, "Create L2 from L0" and L3 from L2 offered correctly; a second project with the same
    workflow name forms its own group (1 vs 4).
  - Inspector: typing in Workflow updated storage without touching the selects; `change` refreshed them; clearing
    Project deleted the key and moved the document to "No project".
  - Unsorted, level-less and duplicate-triple documents reachable with the specified labels; delete confirmation
    and prompt headers use the long form.
  - Compare (heads `L0 · baseline` … `L3 · run`, Δ row, context line), Analysis (lane rows, money line −€559 /
    40.3% cheaper), Tools board and verdict bar ("vs. L0 · baseline") priced exactly as before.
- Not verified by exercise: the real file download and the File System Access Save path (only the derived name
  string was checked); the Escape key and the focus-return on the new sheet were wired, not driven; the page's own
  390 px layout overflows horizontally in the view-toggle row (the identity block itself fits) — not compared with
  the previous build.

## Doc drift
- `AGENTS.md` reconciled in this turn: Where this is going (variant lineage), Architecture → Pipeline store (shape,
  new Project › Workflow › Level paragraph), Export/Import (shape, `project` validation, derived `name`), Analysis
  view (selector sentence), Tool stack board (level-filter labels), Compare view (group key, labels), Seeded
  examples (Scrum seed project).
- `docs/design/product/in-file-readme.md` is the source of the in-file `#readme` and still holds the pre-67 text;
  it is a dated design record, so only a pointer was added at its top.
- `pipelines/*.json` still carry stored names such as "… — crawl (agents build…)"; they import
  unchanged (the name is re-derived once a document is filed) and were not edited.
- A stale code comment at `index.html` ~2171 mentions the Trial-A trial document by name. It is a comment in
  source, not output; decision 66's "no Trial-A in the built file" check will need to either strip comments or
  have this one reworded.
