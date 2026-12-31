# 43 — Process-level tool stack board: shipped

> Owner: data · Status: **shipped** · Date: 2026-09-25
> Built from: [`ux/18-process-level-tool-stack.md`](../ux/18-process-level-tool-stack.md) (belle),
> approved by Kimmo 2026-09-25. Static mockup at
> [`ux/18-process-level-tool-stack.mockup.html`](../ux/18-process-level-tool-stack.mockup.html) was
> the visual/derivation target. Supersedes the *board* half of
> [`decisions/32-tool-identity-on-nodes.md`](32-tool-identity-on-nodes.md) and
> [`ux/14-tool-identity.md`](../ux/14-tool-identity.md) §3–§8 (the generated board) — §1/§2 of that
> spec (the `config.toolKind`/`toolModel`/`toolRuntime` field, its validation, its node-side
> picker, its collapsed chip) are untouched.

## What shipped

- **Scope reused, not reinvented.** The Tools view now calls `pipelineGroupOf(p)` — the exact
  function Compare (decision 33) already uses — to find every stored pipeline sharing the open
  pipeline's `process` value, and shows one board for the whole group. A pipeline with no
  `process` set, or alone in its group, still renders the board directly (a group of one is
  today's default state, not an error) — no new empty state was added for this case (ux/18 §7.2).
- **Merged product identity** (`toolboardIdentityOf()`, `MODEL_PRODUCT`) — a card is the product,
  never the step type or price tier that named it. `tool` nodes still resolve via the unchanged
  `boardIdentityOf()`. `agent`/`augmented` nodes now resolve through a small, view-local lookup,
  `MODEL_PRODUCT`, that keeps only the vendor half of `config.model` and discards the price tier:
  `"Claude — Sonnet-class"` and `"Claude — Opus-class"` both map to `claude` (the exact merge
  Kimmo's own example asked for), `"GPT — mainstream"`/`"Gemini — mainstream"` map to two
  view-only identities (`product:gpt`/`product:gemini`, since `TOOL_DEFS` has neither yet), and
  `"Small/fast model"` is deliberately absent from the map — it names a tier, not a product, so it
  gets no card at all, silently. `MODEL_PRODUCT` touches no schema, no `TOOL_DEFS` entry, no
  node-picker option — display-only, read by this view alone.
- **Column fold** (`TOOLBOARD_COLUMNS`) — a pure display-side lookup folding the five canvas
  stages into three columns: `plan → Intent`, `build+test → Build`, `deploy+operate → Run`.
  `config.stage` keeps its five values and its one true source (dragging a node into a canvas
  stage band); nothing about the canvas, `renderStageBands()`, or `autoLayout()` changed. The
  third column is named **"Run"** — Kimmo's final call after reviewing the mockup, reverting an
  earlier "Ship" rename from the first draft. Its collision with the level-filter chip's own "Run"
  label is a **known, accepted, deferred overlap** — not resolved here, and not to be silently
  fixed with a rename without a fresh instruction.
- **Level badges and filter** — each card shows one `.analysis-level-pill` badge per distinct
  level (`LEVELS`-ordered) that named it, across the *currently included* contributions only. A
  multi-select level-filter row (`toolsLevelFilter`: All/Baseline/Crawl/Walk/Run, default All,
  reusing `.riskmark-toggle`'s own chip visual language) narrows which member pipelines' nodes
  feed the board — a card badged only for a deselected level disappears entirely, keeping the
  badge row and the filter in sync by construction. Session-only, never persisted, reset on every
  fresh entry to the Tools view (`setView("tools")`) and on every pipeline switch
  (`loadWorkspace()`) — the same treatment `analysisAxis` gets.
- **Cross-pipeline, cross-step-type dedup** — one card per `(identity, column)` spanning every
  node in every included member pipeline, regardless of which document or step type named it. Each
  step's jump line now names its own pipeline first (`.pipe`), since a card can merge steps from
  more than one document; clicking a step calls `switchPipeline()` then `jumpToNode()` — the exact
  two-call pattern Compare's column-header click already uses — skipping the switch when that
  step's pipeline is already the one open.
- **States carried forward, generalized**: the "Not yet placed in a stage" region (now below three
  columns instead of five, spanning both identity sources); the quiet unidentified-count line
  (now counting both `tool` steps with no `toolKind` and agent/augmented steps whose model has no
  `MODEL_PRODUCT` entry, across the whole level-filtered group); the whole-board-empty state
  (copy names the process and its design count when the group has more than one member); a new
  filter-narrowed-to-zero note, distinct from whole-board-empty, when the group has real products
  but the current level selection matches none of them.
- **Verified against the real Scrum SDLC documents** (the built-in baseline seed +
  `pipelines/04-scrum-sdlc-crawl.json` + `05-scrum-sdlc-walk.json`, all three already
  sharing `"process": "Scrum SDLC"` and already carrying `ticket-board`'s `toolKind: "linear"` —
  that retype had already landed in an earlier session, so no data edit was needed as part of this
  ship). A jsdom harness loaded the real `index.html`, seeded the three documents as one group,
  and asserted the rendered board against the mockup's own derivation table exactly: Intent —
  Claude (2 steps, Crawl·Walk); Build — Linear (3, Baseline·Crawl·Walk), CI runner (6,
  Baseline·Crawl·Walk), Claude (9, Crawl·Walk); Run — CI runner (3, Baseline·Crawl·Walk), Sentry
  (3, Baseline·Crawl·Walk), Claude (5, Crawl·Walk); no unplaced region, no unidentified-steps note
  (matching the mockup's "don't invent" states). A Walk+Run filter narrowed every visible badge to
  Walk only (no run-level document exists yet); selecting Run alone emptied the board with the
  filter-empty note, not the whole-board-empty state. Workflow/Analysis/Compare and the canvas
  itself were confirmed unaffected.

## What was deferred, and why

- **The "Run" naming collision (ux/18 §6/§10 item 1)** — explicitly left open by Kimmo's own
  instruction. Not a defect; do not disambiguate without being asked again.
- **A real `TOOL_DEFS` entry for GPT/Gemini** (ux/18 §5.3, §9) — the view-only `MODEL_PRODUCT`
  labels stand in for now; promoting either to a real tool-picker option is a separate, later
  decision, not required for this view to be correct.
- **Any further card-merging across columns** (ux/18 §8, confirmed as shipped, not a gap) — e.g.
  the two "CI runner" cards in Build and Run stay two cards. This was reviewed against the mockup
  and kept on purpose.
- **No new schema, no new `localStorage` key, no MCP/backend work** — none was in scope and none
  was built. `config.stage`, `config.toolKind`/`toolModel`/`toolRuntime`, `config.model` and
  `process` already meant exactly what this view needed.

## Fix (2026-09-25, same day, approved by Kimmo)

The level filter's "All" chip dropped every group member whose `level` is empty
(`!mp.level`/`""` — every workflow made with New) even when "All" was selected, since
`toolboardActiveLevels()` returns only `LEVELS` (`baseline|crawl|walk|run`), which never contains
`""`. A level-less workflow, and its correctly-identified tool/agent/augmented steps, vanished
from the board entirely, under any filter state. Fixed in `renderStageBoard()`'s group-membership
check: "All" now bypasses the level check altogether (`!toolsLevelFilter.has("all") &&
activeLevels.indexOf(lvl) === -1`), so a level-less workflow's contributions appear under All and
only under All — the specific chips (Baseline/Crawl/Walk/Run) are unaffected and still match
exactly those four values. `toolboardCardHtml()`'s level-badge row already guarded on `c.level`
being truthy, so a level-less contribution correctly gets no badge — no change needed there.
Compare (decision 33) was checked and does **not** share this bug: it has no level filter at all;
unleveled members sort last (`LEVELS.indexOf === -1` → `LEVELS.length`) but are never excluded, so
they still appear (subject only to the existing 4-column cap).

## Docs reconciled in this ship

`AGENTS.md`'s "Tool stack board" bullet was rewritten in the same turn to describe the
process-level board (grouping via `pipelineGroupOf()`, the merged identity space, the three-column
fold, the level filter, the deferred naming collision) rather than the old per-pipeline,
model-vs-tool-disjoint board decision 32 shipped. A second, unrelated drift found while editing
that section was also fixed: the Canvas stage bands bullet referenced `startToolDrag()` and a
`.stage-column` class from the old drag-and-place tool board mechanism, both already removed by
decision 32 — that dangling reference predated this ship and has been corrected to describe the
current (read-only) Tool stack board instead.
