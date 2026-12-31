# 18 — Iterations and people: shipped (BL-006)

> Owner: data · Status: **shipped** · Date: 2026-09-15
> Built from: [16-iterations.md](16-iterations.md) (hal, binding contract/formulas/breakeven rule)
> and [../ux/10-iterations.md](../ux/10-iterations.md) (belle, layout/copy/build order), with the
> five corrections from decision 16 §12 applied during the build (see "Corrections applied" below).
> Approved for build by Kimmo, 2026-09-15.
>
> Numbered 18, not 17: [17-collapsed-node-header-restructure.md](17-collapsed-node-header-restructure.md)
> (uncommitted, in-tree work from the collapsed-node-cards slice) had already taken 17 by the time
> this build started. Preserved, not touched by this slice except where noted below.

## What shipped

**Contract** (decision 16 §1, additive within `gate-and-ledger/v3`, no format bump — a written
exception to decision 08 §1.2, recorded there and in `AGENTS.md`):
- Pipeline-level `iteration: { name, weeks }`, optional, sitting between `level` and `runs` in
  the store shape, `persist()` and `pipelineDoc()`. Absent = one calendar month. `runs` keeps its
  key, widened to "default times per iteration".
- Node-level `config.perIteration` (agent, augmented, tool, gate; number ≥ 0, fractions allowed,
  written only when set including `0`) and `config.people` (gate, augmented only; whole number
  ≥ 1, written only when > 1, a fraction rounded **up** on import).

**Engine** (decision 16 §3): `currentIteration()`, `iterationsPerMonth()`, `iterationUnit()`,
`hasOwnCount()`, `stepCount()`, `stepPeople()`, `stepHumanCost()`, `uniformRuns()`, `fmtSeats()`,
`moneySeats()` — new helpers. Every call site decision 16 §3.3 named was updated: `stepModelCost`,
`nodeDesignCost`, `nodeManualCost`, `nodeCostChipText`, `renderInspector`, `renderCostCallout`,
`subscriptionSummary`, `leverFor`, `analyzeProcess`, `renderVerdict`, `pipelineTotals`,
`ledgerHtml`, `ledgerSeatsRowHtml`, `findingsHtml`. `pipelineTotals()` and `subscriptionSummary()`
now return `seatTotalPerMonth` + `seatsPerIteration` instead of a bare `seatTotal`, and
`subscriptionSummary()` returns `breakeven: { kind, runs? }` (`none` / `no-api-price` /
`comparison-only` / `any-volume` / `threshold`) in place of the old bare `breakevenRuns`.

**Validation** (`validatePipeline`, decision 16 §2): iteration validated before the node loop
(V1–V7, R1), `perIteration` (P1–P4) and `people` (H1–H5) validated per node. Nothing rejects; every
invalid value warns and is dropped or rounded. Exact warning wording checked against decision 16
§8.4's table (see Verification).

**UI** (ux/10, 8-step build order, all steps shipped):
1. Iteration name/weeks inputs above Runs; Runs relabels live to "Runs / {unit}"; a quiet `.sub`
   half-typed note; a one-time, session-only "Runs now means per X" reminder.
2–3. Card "Times / {unit}" input (agent, augmented, tool, gate) and "People" input (gate,
   augmented), in a shared `.step-count-row`; minutes labels reworded per type
   ("Minutes by hand / person, each time" vs. "Minutes by hand, each time" with the
   combined-people hint on agent/tool).
4. Collapsed pill echoes: Count (`×N / {unit}`) and People (`N people`) pills, ordered
   Stage → Cost → Count → People → Must-stay-human.
5. Verdict bar + Analysis header secondary per-month line, shown only when an iteration is set.
6. Subscriptions block's "≈ ¤X / {unit}" secondary line; `fmtSeats()` (2 decimals).
7. Breakeven block rewrite: always-shown comparison sentence, one of four trailing sentences
   ("from N", not "above N"), a fixed-vs-inheriting covered-steps line, and a per-kind formula
   line.
8. Analysis view unit labels, `uniformRuns()`-keyed ("Active human min/run" ↔ "… person-hours /
   {unit}"; "Handoffs / run" ↔ "Handoffs in the process graph").

**Live-patch discipline preserved:** all four new continuous-typing inputs (iteration name,
iteration weeks, card "times", card "people") mutate state in their own listener and call
`renderInspector()` only, never `renderNodes()`. `updateNodeCostChips()` was extended to also
reassign `.pcard-tags`' `innerHTML` on every keystroke — safe because that row holds only
decorative pills, no inputs — so the Count/People pills stay live without new patch plumbing.

## Corrections applied (decision 16 §12)

1. `comparison-only` breakeven copy worded to cover both sub-cases (no covered step inherits
   `runs`, *or* the inheriting ones all have `api = 0`) rather than claiming "every covered step
   has its own count".
2. `step="any"` on the card "times" input and the iteration "weeks" input (the contract allows
   fractional `perIteration`/`weeks`; `step="1"`/`step="0.5"` would flag valid values `:invalid`).
3. The "People" card input shows a live "priced as N" hint, patched from the input's own listener
   the instant a fraction is typed — before the value is even committed to `config.people` — so
   the rounding is visible, not silent.
4. `fmtSeats()` is used at **four** standalone-`seatsPerIteration` call sites, not three: the
   subscriptions secondary line, the breakeven comparison, the Analysis Seats row/finding, and the
   priciest-step callout's seats clause.
5. Treated "no iteration = identical" as a numeric invariant (verified against decision 16 §8's
   worked values), not a pixel-identical-UI claim — the card inputs are new UI on every existing
   card.

## Verification

**`node --check`** on the extracted `<script>` — passes, before and after every edit.

**Node/DOM-stub harness** (same style as BL-001/BL-003/BL-005's logged verification): a `vm`
context stubs `document.getElementById` (backed by real, settable `.value` objects for
`runsInput`/`rateInput`/`iterationNameInput`/`iterationWeeksInput`/`currencyInput`, generic no-op
stubs for everything else) and `localStorage`, then runs the actual, unmodified extracted script
and exposes the real engine functions (`pipelineTotals`, `subscriptionSummary`, `nodeDesignCost`,
`nodeManualCost`, `stepHumanCost`, `leverFor`, `analyzeProcess`, `buildLedgerRows`, `uniformRuns`,
`validatePipeline`, `pipelineDoc`, `demoPipeline`, `sdlcPipeline`, `fmtSeats`, `breakevenSentence`,
…) for direct calls. 63 checks, all passing, including every value in decision 16 §8:

- §8.1 Scrum pipeline: per-step design/baseline for all 8 work steps (planning €720, standup
  €900, refine €90.09/€180, build €1,800/€3,600, review €450, ci €0/€150, digest €0) match exactly.
  `seatsPerIteration = 13.846153846153847` → `fmtSeats` → `"13.85"`. Totals: design €3,973.94,
  baseline €6,000, savings €2,026.06 (34%), per-month €8,610.19/€13,000/€4,389.80 (small floating
  rounding on the last cent, within the acceptance tolerance). Touchpoints 5 (was 6).
  `subscriptionSummary`: `coveredApiTotal = 11`, `fixedCoveredApi = 5`,
  `inheritingCoveredApiPerRun = 0.4`, `seatDelta ≈ -2.846`, `breakeven.kind = "threshold"`,
  `breakeven.runs = 23`. Sentence contains "from 23 runs / sprint" and "you're at 15", per hal's
  own flagged correction (decision 16 §11 item 2). The three named variants (fixed-only covered →
  `comparison-only`; digest bumped to a fixed count that outprices seats → `any-volume`; both
  covered steps' `api` zeroed → `no-api-price`) all produced the expected `kind`.
  Analysis: `uniformRuns()` is `false`; active effort 100 → 66 person-hours/sprint (= baseline ÷
  rate and human-design ÷ rate, the doc's own cross-check); Implement story's share ≈45%
  (Bottleneck), Sprint planning ≈18%, Daily standup ≈23%.
- §8.2 identity: `demoPipeline()` (LinkedIn seed) with no iteration set gives `uniformRuns() ===
  true`, design €3,020/mo, baseline €13,000/mo, savings €9,980/mo, breakeven kind `"threshold"`,
  `runs = 667` — unchanged from pre-BL-006 numbers, and no `iteration`/`perIteration`/`people` were
  read from the seed (it carries none).
- §8.3 month fallback with an own count: a single gate, no `iteration`, `manualMinutes: 60`,
  `people: 4`, `perIteration: 1`, `runs: 500` → design €240/mo (not €30,000), and `uniformRuns()`
  is `false` even with no `iteration` set, because the step has its own count.
- §8.4 import rounding/warnings, wording checked verbatim against the table: `people: 2.5` →
  `` node 2 ("Sprint planning"): 2.5 people read as 3. `` (stored `3`); `people: 0.5` → `` …0.5
  people read as 1. `` (stored absent); `people: 0` → `` …`people` must be a whole number ≥ 1 —
  read as 1. `` ; `people` on the agent step → `` …`people` only applies to gate and augmented
  steps — ignored. On an agent or tool step, put the by-hand time of everyone involved into
  `manualMinutes`. `` ; removing `runs` with an `iteration` present → `` `runs` is missing — read
  as 500 per sprint. Set `runs` to how many times a typical step happens per sprint (e.g. stories
  per sprint). `` ; `iteration.weeks: "2"` (a string) → `` `iteration.weeks` must be a number of
  weeks greater than 0 (e.g. 2 for a two-week sprint) — `iteration` ignored; figures are per
  month. ``, with R1 confirmed **not** also firing (the iteration is dropped before R1 is
  checked). Export → import round-trip keeps `iteration`, the rounded `people: 3`, and
  `perIteration: 10`.
- SDLC seed sanity: unchanged at design €68/mo, breakeven kind `"threshold"`, `runs = 1000` —
  matches the figure `AGENTS.md`'s Savings-engine bullet and decision 09 already claimed.

**Live browser check:** attempted via headless Chrome (`--headless=new --dump-dom`) against the
built `index.html`, with the sandbox disabled for that one command (Chrome needs to write crash/
profile directories the default sandbox doesn't allow — the same category of sandbox-caused
failure the environment's own guidance describes). The run produced a full DOM dump before the
underlying Chrome instance later hung on unrelated Google Updater/GPU-process housekeeping in this
machine's profile (confirmed via `pkill`, no residual processes). From the dump: the app booted
into the LinkedIn seed with **no console/page JS errors** (`grep -i "uncaught\|referenceerror\|
typeerror\|syntaxerror"` over stderr returned nothing — every "error" line was Chrome-internal
crashpad/updater/GPU noise), the new iteration inputs are present with the correct default state
(`iterationNameInput` placeholder `"month"`, `runsUnitLabel` text `"month"`), the top chip reads
`"€3,020/month"` (matches the identity check), and a gate node's cost chip reads `"€3,000/month"`
(matches `nodeCostChipText`'s formula for that seed). **Not verified live:** interactive typing/
focus-retention in the four new continuous-typing inputs, and undo/redo through them — the headless
session didn't survive long enough for scripted interaction. These are covered instead by code
review: the four listeners follow the exact shape (`fieldEl.addEventListener("input", …)` mutating
`n.config`/reading the DOM value directly, calling `renderInspector()` only) that every other
continuous-typing field in this file already uses and that `AGENTS.md`'s node-rendering rule
requires, and `snapshotWorkspace()`/`restoreSnapshot()` were extended to carry the two raw
iteration input strings the same way `runsInput`/`rateInput` already are.

## Deviations from the specs

- **Decision log numbered 18, not 17** — see the header note above.
- **`renderInspector()`'s breakeven block** got the fuller ux/10 §7.3 covered-steps
  breakdown line and a per-kind §7.4 formula line; the shared `breakevenSentence()` helper used
  elsewhere (ledger, findings) stays the compact comparison + one trailing sentence, per its own
  "share the string builder" precedent — ux/10 doesn't explicitly say the compact helper should
  also carry the covered-steps line, and adding it everywhere would have made the ledger's Seats
  row and the findings card noticeably more crowded than their existing siblings.
- **Tag-pill truncation** (ux/10 §10 — ellipsis + `title` for an overlong iteration name in a
  pill) was **not built**. Today's `.tag-pill` CSS wraps the whole row rather than truncating one
  pill, and no per-pill `max-width`/`text-overflow` rule exists yet for *any* pill in this file
  (decision 15/17 didn't need one either). Adding one scoped to just the new Count pill would be
  inconsistent with the existing Cost/People/Must-stay-human pills, which don't truncate either.
  Deferred as a small follow-up, not specific to BL-006.

## Deferred (per decision 16 §9, unchanged — not built, not pulled in)

Elapsed/calendar time; rework-loop probabilities; per-step rate overrides; build/maintenance cost
of automation itself; `people` on agent/tool as a baseline-only multiplier; count-weighted
handoffs/pickups; a "fewer people/fewer times" ladder rung; side-by-side variant comparison and
lineage; iteration calendars; a format bump for these keys.

## Docs reconciled in this turn

- **`AGENTS.md`** — Pipeline store (`iteration?` in the shape), Active workspace
  (`currentIteration()`, half-typed fallback), Persistence (`persist()`'s iteration write/delete
  rule), Node rendering (times/people inputs, unit-aware chip text, count/people pills, the
  `.pcard-tags` live-patch), Budget calc (`seatsPerIteration`, the four breakeven kinds,
  `fmtSeats()`), Savings engine (`stepCount`/`stepPeople`/`stepHumanCost`, per-month secondary
  figures, touchpoints unchanged by count/people), Export/Import (`iteration` in `pipelineDoc()`,
  the P/H warning rows, the written v3 exception), Node types (augmented's `people` sentence, the
  `perIteration` pointer), Analysis view (`uniformRuns()` label switch, per-step count/people in
  templates, `fmtSeats()` on the Seats row), and the "Where this is going" JSON-contract paragraph
  (points at decision 16 §1.5's exception).
- **`docs/design/product/ai-brief.md`** Part 2 — document shape (`iteration` key, `runs` comment),
  config keys (`perIteration`, `people`, the per-person-vs-combined `manualMinutes` split), cost
  model (rewritten per-iteration with the four breakeven shapes), validation (new warning/default
  rows). Part 1 — added an iteration/cadence/head-count interview question, reworded the minutes
  invariant to "`manualMinutes × people × count`", and the comparison table's `/mo` columns to
  `/ {iteration}`. **Removed the stale `humanInLoop` reference** in the config-keys list (decision
  10 removed the field from the codebase; Part 2 had kept documenting it) and marked judgement
  call #2 resolved instead of open.
- **`docs/design/product/pipeline-analysis.md`** and **`docs/design/ux/08-analysis-view.md`** —
  each gained a short pointer note flagging that their formulas/labels are the correct special
  case (no iteration, no step with its own count) and pointing at decision 16 §4 / ux/10 §9 for the
  general case. **Not** rewritten formula-by-formula in this pass — flagged as deferred, not
  silently left stale.
- **`docs/design/decisions/08-pipeline-subscriptions.md`** §1.2 — one-line pointer to decision 16
  §1.5's written exception, so 08's own bump rule doesn't read as violated without explanation.
- **`docs/design/ux/10-iterations.md`** and **`backlog.md`** — not edited (ux/10 is belle's spec,
  cited as-built above with corrections; BL-006's backlog entry is updated separately, see below).
- **`docs/design/product/critique-brief.md`** — **not reconciled.** Decision 16 §12 flags that its
  staleness-hash (`basis`) should include `iteration`/`perIteration`/`people`; this wasn't touched
  in this pass. Flagged, deferred.

## What's left for someone else

- `critique-brief.md`'s staleness-hash update (above).
- A full formula-by-formula rewrite of `pipeline-analysis.md`/`ux/08-analysis-view.md` for the
  general (non-uniform) case, if that's ever worth doing rather than pointing at decision 16.
- Tag-pill truncation for an overlong iteration name (ux/10 §10).
- A Scrum seed pipeline (decision 16 §5 notes this would be "a separate decision for Kimmo").
