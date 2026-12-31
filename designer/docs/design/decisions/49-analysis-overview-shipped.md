# 49 — Analysis as one overview (ux/22): shipped

> Owner: data · Status: **shipped** · Date: 2026-09-27, revised 2026-09-28 (merge with decision 47/48)
> Built from: [`ux/22-analysis-overview.md`](../ux/22-analysis-overview.md) (binding — Kimmo's five
> calls in §5 are final) and its mockup, `docs/design/ux/22-analysis-overview.mockup.html`. Supersedes
> in part: `ux/16-analysis-axes.md` §1/§4 (the one-axis-at-a-time strip + deepdive) and decision
> [40](40-analysis-axes-shipped.md)'s shipped shape. Everything else in decisions 38/40 (the C1/C2/C3
> rules, the category thresholds, the refusal list) carries over unchanged — this is a page-layout
> change, not a rules change.
>
> **Merge note (Kimmo, 2026-09-28):** this document (originally numbered 47) collided with a
> parallel branch's decision 47/48 (the flow pipe visual, `docs/design/decisions/
> 47-flow-axis-and-structural-bottlenecks.md` and `48-flow-pipe-shipped.md`). Kimmo's resolution:
> this one-page overview layout wins and is renumbered 49 (its source doc renumbered
> `ux/21-analysis-overview.md` → `ux/22-analysis-overview.md`); the pipe visual, its colour
> exception and the axis strip are dropped; the structural Bottleneck/Watch rule and chain findings
> from decision 47/48 survive as plain text inside this overview's Flow section (see §5a below).
> The three top-level `<details>` sections (Flow/Cost/Risks) now open by default, reversing this
> document's own §5 Q5 — see §5a. Decisions 47 and 48 stay in the tree with a status note pointing
> here; do not delete them, they're still the record of that design's own reasoning.

## What shipped

- **Header stat row** (unchanged stats: human touchpoints, active human person-hours/min, handoffs,
  pickups, kept human by decision) with two edits: purpose clamps to one line (`title` attribute
  carries the full text on hover), and per-minute price is gone from the header — it now lives in
  the Cost section's own `.cost-kv` line.
- **Three `<details class="analysis-sec">`** — **Flow**, **Cost**, **Risks, oversight and gaps** —
  replacing the four-card axis strip + single deepdive panel. Fixed order, never reordered. All
  three start **collapsed**; each `<summary>` carries a one-line gist (counts only, no score). Open/
  closed state is session-only and never persisted — trivially so, since `renderAnalysis()` fully
  rebuilds `#analysisSections`' innerHTML with no `open` attribute on every entry/switch. There is no
  `analysisAxis`-equivalent selection variable any more; it, `axisStripHtml()`, `axisDeepdiveHtml()`,
  and the four `*CardHtml()` wrapper functions are deleted.
- **Flow and Risks share a stage × variant lane chart** (`laneGridHtml()`): one row per pipeline in
  `pipelineGroupOf(currentPipeline())`, ordered baseline → crawl → walk → run
  (`sortVariantsByLevel()`, factored out of Compare's own column sort so both order identically). The
  open pipeline's row is outlined and pilled "open"; clicking any other row's name calls
  `switchPipeline(id)` then `setView("analysis")` — Compare's own column-header behaviour, reused
  verbatim, so the reader stays on Analysis rather than bouncing to Canvas. Columns are the five
  `STAGES`, plus "Not placed" only when some step in the group has no stage.
  - **Flow's cells** (`flowLaneCell()`): dots in flow order, filled with the step's `--type-*`
    colour; off-flow steps after a thin separator as dashed rings; a neutral bar under each stage
    for that stage's share of the *row's own* design cost, with the € figure. **No per-stage
    label** — no "bottleneck", no "most cost" (§5 item 1: on the real Scrum documents the costliest
    stage is Build in all three variants, not Test, and the bars alone carry that fact).
  - **Risks' cells** (`riskLaneCell()`): one mark per step, first match wins, shape carries the
    meaning — filled square with "!" (C1: risk-marked, no person before the output), hollow square
    (risk-marked, a person is on the path), dashed ring (`isGapRow()`: no reasoning, no by-hand
    minutes, or a `tool` step with no `toolKind`), amber ring (`mustStayHuman`), amber dot (any
    other `gate`/`augmented` step), faint grey dot (nothing to report). No colour ramp; the one
    reused amber signal is the same "kept human" family decision 26 already established.
- **Cost section** (`costSectionHtml()`) — today's headline money line, per-month secondary figure,
  and ranked findings stay visible up front, followed by per-minute price and a "N steps with
  nothing flagged" count; the step ledger and the rules footer each move into their own nested
  collapsed `<details class="inner-details">` (`ledgerHtml()`/`costRulesFooterHtml()`, unchanged
  content, just relocated). This is today's Cost deepdive with two parts folded away — no new
  figure, no new rule.
- **Risks, oversight and gaps section** (`risksSectionHtml()`) merges the former Oversight and Gaps
  axes into one: the lane chart and its legend, then C1/C2/C3 (`oversightFindingsHtml()`, unchanged),
  then the Gaps groups (`gapsGroupsHtml()`, extracted from the old `gapsDeepdiveHtml()` minus its own
  head — the section supplies one caveat for the whole thing), then the step × mark matrix
  (`oversightMatrixHtml()`, unchanged) in a nested collapsed details.
- **The static `#analysisFooter`** is gone. Its category-threshold paragraph moved into Cost's nested
  "How these are computed" details; the handoff/pickup definitions are covered by the header stats'
  own `.hint` text and Flow's caveat paragraph; the "must stay human" definition moved into the Risks
  legend; the frequency-mismatch-deferred line moved into the same nested Cost details.
- **`buildLedgerRowsOf(pNodes, pConns, proc)`** — a pipeline-parametrized twin of `buildLedgerRows()`,
  the same extraction pattern decision 33 §8.3 used for `analyzeProcessOf()`/`pipelineTotalsOf()`.
  `buildLedgerRows(proc)` is now a one-line wrapper (`return buildLedgerRowsOf(nodes, conns, proc)`)
  — byte-identical for the open pipeline. `variantLaneData(gp)` prices a sibling pipeline through
  this twin plus `analyzeProcessOf()`, the same "never touch the open workspace's globals for
  someone else's document" rule Compare already follows.

## §5a — merge resolution with decision 47/48 (Kimmo, 2026-09-28)

1. **Top-level sections open by default.** This document's own §5 Q5 said the three
   `<details class="analysis-sec">` start collapsed. Kimmo reversed that call in the merge review:
   they now start **open** (`analysisSectionHtml()` always writes the `open` attribute). Nested
   `<details>` — the step ledger, the "How these are computed" rules footer, the step × mark
   matrix — are unaffected and still start collapsed; they don't go through
   `analysisSectionHtml()`. Still session-only either way: `renderAnalysis()` fully rebuilds this
   markup on every entry/switch, so nothing is persisted.
2. **Flow's structural Bottleneck/Watch rule survives as text, not a coloured pipe.** Decision
   47/48 built a separate pipe visual (`flowPipeStackHtml()`/`flowTickHtml()`/`stageRollup()`/
   `placeClamp()`, colour-filled segments, a clamp) for this rule, with its own colour exception to
   decision 38's "no colour ramp" rule. That whole visual, the axis strip it lived on, and the
   colour exception are dropped. What's kept: `flowEdges()`, `longestChainMembership()`,
   `longestChainPath()`, `flowFanIn()`, `classifyFlowStep()` and the `FLOW_FANIN_BOTTLENECK`/
   `FLOW_FANIN_WATCH`/`FLOW_PEOPLE_WATCH` constants — the stricter rule approved 2026-09-26,
   unchanged. A new `flowFindingsHtml(p)`, open-pipeline-only, renders it as plain text/links below
   the Flow section's existing lane chart: the chain sentence (length + how many pickups stop it,
   with a click-to-jump `<details>` list), the Bottleneck list, the Watch list (each naming which
   factor fired), an all-clear line, and the off-flow count restated in words. No clamp sentence
   (there's no stage-rollup state to clamp onto any more) and no colour anywhere in this output —
   `nodeLink()`/`findingCardHtml()`, the same primitives every other finding on this page already
   uses. Dead code removed with the visual: `oversightDeepdiveHtml()` (superseded by
   `risksSectionHtml()`), `flowCardHtml()`/`stageRollup()`/`placeClamp()`/`flowStageGrouping()`/
   `flowTickHtml()`/`flowPipeSegmentsHtml()`/`flowPipeHtml()`/`flowPipeRowHtml()`/
   `flowStageAxisHtml()`/`flowPipeStackHtml()`/`flowOffFlowRowHtml()`/`flowLegendHtml()`/
   `flowDeepdiveHtml()`, `wireFlowClicks()`, `analysisAxis` and `axisDeepdiveHtml()` (both already
   retired by this document, but develop's copy of `axisDeepdiveHtml()` reappeared in the merge and
   was removed again), and the pipe/tick/clamp/off-flow-row CSS block (`.flow-pipe*`, `.flow-tick`,
   `.flow-clamp*`, `.flow-offflow*`, `.flow-legend*`, `.flow-stack-*`) — `.flow-allclear` alone was
   kept, since the new text findings still use it.
3. **Stage bars now reconcile with the row total (fix).** The Flow lane chart's per-stage cost bars
   only ever summed the *steps* placed in that stage; seats (`proc.totals.seatsPerIteration`) are
   pipeline-level, not a step, so on any document with subscription cost (crawl, walk) the five
   stage cells summed to less than the row's own design total — the exact gap this document's own
   "Follow-up fix" section (below) already named but didn't close. Fixed by giving `laneGridHtml()`
   an optional `extraCols` parameter and adding one more column, **Seats**, to the Flow chart only
   (`FLOW_SEATS_COL`, `flowLaneCell()`'s `col.id === "__seats__"` branch) — same bar/money
   treatment as a stage cell, neutral colour (`.lane-bar`'s own default, no new CSS). Stages + Seats
   now sum to the row's own design total; the Flow caveat paragraph states this. Verified headless
   against the Scrum baseline/crawl/walk fixtures: baseline `3060+15912+1584+108+2376+0.00 = 23,040`;
   crawl `2774+9582+977+84+2274+230.77 ≈ 15,922`; walk `2570+9007+893+120+2083+230.77 ≈ 14,904` —
   each equal to that row's own header money figure.
4. **"N steps with nothing flagged" now renders once, not twice** — see the Judgment call above,
   now marked fixed.
5. Docs renumbered in the same turn: this document `47` → `49`, its source spec
   `ux/21-analysis-overview.md` → `ux/22-analysis-overview.md` (and its mockup) — the numbers were
   claimed by the parallel branch's decision 47/decision 48 and `ux/21-flow-pipeline-visual.md`,
   which stay in the tree with a status note pointing here (see those files).

## Judgment calls ux/22 didn't fully specify

1. **The "nothing flagged" count was shown twice on Cost** — once as its own `.cost-kv` line (per
   §3's literal list: "per-minute price and the 'nothing flagged' count") and once as the pre-existing
   collapsed findings group listing each such step. Originally left as a quiet duplication (read
   literally, §3 asks for the count as a new, separate line). **Fixed 2026-09-28** (Kimmo's merge
   review, item 5): the standalone `.cost-kv` count is removed; the fact now renders exactly once,
   as the existing collapsed findings group's own summary line (which also lists the steps, not
   just the count — strictly more useful than the line it replaces).
2. **The Risks section's per-row lane note** (`"N unchecked · M gaps"`) counts *that row's own*
   `c1`/`gap` flags, computed by `variantLaneData()` for every sibling exactly like the open row —
   not a re-read of `gapsAxisData()` (which is scoped to the open pipeline's `nodes` global and stays
   that way, since the Gaps *groups* listing under the chart is intentionally open-pipeline-only per
   §4's text: "Below it come today's C1/C2/C3 sentences and the Gaps groups").
3. **`isGapRow()`** is a new, small pure function collapsing `gapsAxisData()`'s three per-kind tests
   (no minutes, no reasoning, no toolKind) into one boolean per step, needed because the lane chart's
   dashed-ring mark is per-step while `gapsAxisData()`'s shape is per-kind-of-gap. No new test was
   invented — it's the same three predicates, read once instead of grouped three ways.
4. **`sortVariantsByLevel()`** was factored out of Compare's own inline sort (previously duplicated
   nowhere, now shared by two call sites) rather than left duplicated, since Analysis' lane rows and
   Compare's columns must order identically and AGENTS.md's own editing discipline asks that a shared
   rule not drift into two copies.

## Verification

- `node --check` on the extracted `<script>` block: clean.
- Headless Chromium (Playwright, `executablePath: /opt/pw-browsers/chromium`), loading
  `index.html` via `file://` and batch-pasting `pipelines/04-scrum-sdlc-crawl.json`
  and `05-scrum-sdlc-walk.json` (the seeded Scrum baseline already carries `process: "Scrum SDLC"`,
  so all three group together):
  - Opening Analysis on crawl: header reads **€25,410 → €15,922 → €9,488/sprint (37% saved)**,
    **13 handoffs**, **7 pickups**, **kept human by decision 3 of 12**. The design figure now
    matches the verdict bar and Compare (see the seats fix below). The figure first quoted as the
    acceptance target, €15,692, was the buggy one.
  - Three `<details class="analysis-sec">` render, titled Flow / Cost / Risks, oversight and gaps.
    Originally verified all closed by default; **as of the 2026-09-28 merge (§5a item 1) they open
    by default instead** — re-verified headless (Chrome `--headless=new --dump-dom`, batch-pasting
    the baseline/crawl/walk fixtures): every section carries `open` on first render, for every
    pipeline in the group, with no console errors.
  - Each lane chart renders exactly 3 rows (baseline, crawl [outlined, "open" pill], walk); the
    Flow chart's per-stage bars/€ figures and the Risks chart's marks (filled "!" on "Promote build
    to production" and "On-call developer decides hotfix or backlog" in all three rows; dashed
    rings only on the baseline row, matching its 17 missing-reasoning gaps and zero gaps on
    crawl/walk) match the worked example in ux/22's own intro.
  - Clicking a lane row's name switches the open pipeline (`switchPipeline()` verified via `#wfName`
    changing) and stays on the Analysis view (`#analysisView.hidden === false` after the click).
  - Ledger-row and finding-node-link jumps (`jumpToNode()`) still switch to Canvas and highlight the
    node — unchanged wiring, now inside a nested `<details>` rather than a top-level deepdive.
  - Compare view: column order and figures unaffected by the `sortVariantsByLevel()` refactor
    (baseline → crawl → walk, same as before).
  - Baseline pipeline (`level: "baseline"`) and the empty-pipeline state (a freshly created,
    stepless pipeline) both still render their existing suppressed/empty variants correctly —
    `isBaseline(p)` and the no-work early-return are untouched.

## What was deferred, and why

- Everything decision 38 §5 and decision 40's own deferral list already refused stays refused: no
  new schema field, no format bump, no stored analysis, no real time/wait axis, no quality/defect
  signal, no in-product model call, no step-level diff between variants (decision 33's guardrail —
  a lane chart row is never paired cell-for-cell against another row; each row's steps are read from
  its own flow order only).
- **BL-012c (Flow's real deepdive)** — F2 (longest flow chain), F3 (declared-frequency-mismatch,
  `RATE_MISMATCH_RATIO`) — still not built. ux/22 didn't ask for it either; Flow's caveat paragraph
  still states plainly that the deeper view isn't built.
- No colour ramp anywhere added — the lane charts use shape (dots vs. rings vs. squares) and the file's
  existing token palette (`--type-*`, the amber kept-human family) exclusively; the only red/green on
  the page remains the pre-existing "% cheaper than by hand" figure, per §5 item 2.

## Docs reconciled in the same turn

- `AGENTS.md` — the "Analysis view" bullet rewritten to describe the header + three collapsible
  sections in place of the four-card axis strip + single deepdive panel (see the diff to that file
  alongside this commit), including the new lane-chart mechanics and the `buildLedgerRowsOf()`
  extraction.

## Follow-up fix: seats were missing from Analysis for the open workflow

The lane chart put the open workflow (priced through `analyzeProcess()`, the workspace wrapper)
next to its siblings (priced through `analyzeProcessOf(p)`). The open row came out €230.77/sprint
lower than it did when the same workflow was a sibling. Cause: since BL-007a (decision 33 §8.3),
`analyzeProcess()` has built its pipeline-shaped object without `subscriptions`. Every Analysis
figure for the open workflow therefore left out seats, while the verdict bar (`pipelineTotals()`)
and Compare included them. The fix adds `subscriptions: subscriptions` to the wrapper, one line.
The Scrum baseline seed has no seats and doesn't change. Crawl and walk each have €500/month of
seats (€230.77/sprint), and their Analysis header, ledger shares and seats row now include it.
The per-stage cost bars left seats out, because seats belong to the whole workflow, not to a
stage — **closed by the 2026-09-28 merge's Seats column, §5a item 3.** Verified headless: the
Analysis header equals `pipelineTotals()` for crawl (€25,410 → €15,922) and walk
(€25,614 → €14,904), and the Flow rows read €23,040 / €15,922 / €14,904 whichever workflow is
open — and, as of §5a item 3, the row's own five stage cells plus its new Seats cell now sum to
that same figure.
