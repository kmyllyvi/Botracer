# 35 — Variant lineage + Compare view: shipped

> Owner: data · Status: **shipped** · Date: 2026-09-18
> Built from: [`decisions/33-variant-lineage-and-comparison.md`](33-variant-lineage-and-comparison.md)
> (data model + comparison logic) and [`ux/13-compare-view.md`](../ux/13-compare-view.md) (visual
> design). Both are binding specs; this note records what was actually built, the regression
> verification for the engine refactor, and what was deferred.

## Part 1 — the engine refactor (decision 33 §8.3), landed first and verified in isolation

`pipelineTotals()`, `subscriptionSummary()` and `analyzeProcess()` read module globals
(`nodes`/`conns`/`subscriptions`) and DOM inputs (`currentRuns()`/`currentRate()`/
`currentIteration()`) directly, so none of them could price a pipeline that wasn't the open
workspace. Each gained a pipeline-parametrized twin:

- `pipelineTotalsOf(p)` — takes `{ nodes, subscriptions, runs, rate, iteration }`.
- `subscriptionSummaryOf(p, runs, rate)` — takes `{ nodes, subscriptions, iteration }` plus the
  same `runs`/`rate` args the original always took.
- `analyzeProcessOf(p)` — takes `{ nodes, conns, subscriptions, runs, rate, iteration }`, and
  internally calls the two above plus a new `uniformRunsOf(p)`.

Every line inside each `*Of()` function is copied verbatim from the pre-refactor body — a pure
extraction, not a rewrite. The original zero-argument functions became thin wrappers passing the
exact same live values they always read (`nodes`, `subscriptions`, `currentRuns()`,
`currentRate()`, `currentIteration()`), so the open pipeline's figures are unchanged.

**Regression verification** (no browser available in this environment — see the caveat at the end
of this note): a Node.js harness loaded the extracted `<script>` block with DOM/localStorage
stubbed, called `pipelineTotalsOf()`/`analyzeProcessOf()` directly against the real Scrum SDLC
baseline seed, and compared every figure to decision 33 §5.2's worked-example table:

| Figure | Computed | Expected (decision 33 §5.2) |
|---|---|---|
| Baseline design/sprint | €23,040.00 | €23,040 |
| Human touchpoints | 12 | 12 |
| Handoffs | 9 | 9 |
| Pickups | 7 | 7 |
| Active human effort | 320.0 person-hrs/sprint | 320 |
| Seats/sprint | €0.00 | €0.00 |

A hand-built crawl variant (six steps → `augmented` with the humanShare values from decision 33
§5.1's table, one subscription line, `release-gate` marked `mustStayHuman`) reproduced:

| Figure | Computed | Expected |
|---|---|---|
| Crawl design/sprint | €19,400.12 | €19,400.12 |
| Δ vs baseline | −€3,639.88 | −€3,639.88 |
| Seats/sprint | €96.92 | €96.92 |
| Touchpoints | 12 | 12 |
| Handoffs | 9 | 9 |
| Active human effort | 268.1 person-hrs/sprint | 268.1 |

All six figures matched to the cent/tenth. This is the strongest confirmation available without a
live browser that the refactor changed *where the inputs come from*, never the arithmetic.

## Part 2 — the `process` field

Top-level, optional string, written only when non-empty, sitting between `purpose` and `level` in
both `pipelineDoc()`'s export and `validatePipeline`'s rebuilt pipeline object. Grouped by
`slug()`-normalized value, never an id/pointer. `validatePipeline` never rejects on it; a non-string
value is dropped with decision 33 §4.2's exact warning text. `DOC_LEGEND` gained the `process` entry
and one appended sentence on `level` ("Two variants of one process may share a level, and a process
need not have a baseline."), both verbatim from decision 33 §4.3. `format` stays
`gate-and-ledger/v3` — `process` enters no formula and no structural claim. The Scrum SDLC baseline
seed gained `"process": "Scrum SDLC"` so it's ready to pair with a future crawl/walk/run variant.

`isBaseline()` was **not** touched, per decision 33 §8.1's explicit deferral — confirmed by reading
its body before and after this change; it is still `level === "baseline"` only.

## Part 3 — the Compare view

- A fourth `#viewToggle` button, always visible, never hidden/disabled based on group size.
- A `process` combo input (`<input list>` + `<datalist>`) in the topbar beside Level, continuous-
  typing, populated from distinct raw `process` values in the store (not deduped by `slug()`, so a
  near-duplicate is visible before it's committed) — `renderProcessOptions()`, refreshed on
  load/switch/new/dup/delete/import, not per keystroke.
- The table: a CSS grid (not a literal `<table>`) with a sticky first column, up to 4 columns
  ordered baseline→crawl→walk→run (ties by store order, unleveled last), a quiet "N more in this
  group" line beyond 4. 7 primary rows in 3 labeled bands (Ambition & cost / Who's in this process /
  Effort), 5 secondary rows below a plain divider (Pickups, Seats, Breakeven, Steps by type, Kept
  human by decision) — demoted by size/weight only, no accordion.
- **The binding constraint**: touchpoints, handoffs and off-flow steps carry **zero** colour coding
  — only the Δ row gets green/red. Verified by harness: the delta cell carries `.cheaper`/`.costlier`
  classes; the touchpoints/handoffs/off-flow cells never contain the string `"delta"` anywhere near
  them.
- Reference-column logic: exactly one `level: "baseline"` member → Δ row renders against it (its own
  header gets the accent underline); zero or multiple baselines → the Δ row is replaced by
  decision 33 §3.5's exact note text, never rendered with dashes.
- Comparability strip: currency/iteration/rate/runs disagreement across the visible columns, each
  stated as a fact ("These variants price people differently: €72/h and €80/h."), never a verdict.
  Currency disagreement additionally suppresses the Δ row entirely (§2.5's rule).
- Column header click → `switchPipeline(id)` (persist current, swap `currentId`, `loadWorkspace()`)
  then `setView("analysis")` — the same two-call sequence a ledger-row jump already performs
  elsewhere in the app, reused rather than reinvented.
- Two empty-state copy variants (no `process` set vs. alone in its group), matching ux/13 §5's exact
  wording, verified via harness.
- Static footer line: "This table compares the cost of running each design — not the cost of
  building or maintaining the automation it depends on."

**One bug found and fixed during verification**: the first draft of `renderCompare()`'s per-column
`analyzeProcessOf()` call omitted `subscriptions` from the plain pipeline-shaped object it built,
silently zeroing every column's seat cost and mispricing the Δ row by exactly the seat total. Caught
by the harness (the crawl variant's Δ came out −€3,737 instead of −€3,639.88, off by ~€97 ≈
seatsPerIteration) before this shipped — fixed, then re-verified to the cent.

## What was deferred (all named in decision 33/ux/13 as optional or explicitly out of scope)

- **The `updated` date line on column headers** (ux/13 §3.2.1) — pending Kimmo's confirmation per
  decision 33 §9 item 2, never built. Adding it later is a pure addition with no layout change.
- Everything decision 33 §6 names out of scope by construction: no merge, no diff, no
  derived-variant generation, no cross-variant editing, no per-step alignment, no composite score.
- `isBaseline()`'s body — deliberately unchanged, decision 33 §8.1's own boundary.

## Verification caveat

This environment has no browser tool available to this agent (Read/Edit/Write/Bash only). All
verification above is `node --check` (syntax) plus Node.js harnesses that load the extracted
`<script>` block with DOM/localStorage stubbed and call the pure computation functions
(`pipelineTotalsOf`/`analyzeProcessOf`/`validatePipeline`/`renderCompare`/`boardIdentityOf`, etc.)
directly, comparing output to the design docs' own worked-example numbers. `renderCompare()` itself
was exercised end-to-end against a stubbed `#compareView` element and its `innerHTML` inspected for
every required substring/class (empty states, Δ colour classes, absence of colour on
touchpoints/handoffs, comparability-strip variants, reference-note variants). A real browser check
(the harness's own DOM/CSS rendering, actual click-through, console-error check) was not possible in
this session and should be treated as still owed before this is called fully verified.

## Docs reconciled in the same turn

- `AGENTS.md` — Pipeline store, Export/Import, Savings engine/Budget calc (the engine is now
  callable over a pipeline object), and a new Compare view section.
- `backlog.md` — BL-007a marked shipped; the BL-007 epic status line updated now that its actual
  blocker (this build) has landed.
