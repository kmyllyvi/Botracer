# 22 — Analysis as one overview: every axis on one page, each section collapsible

> **Addendum (Kimmo, 2026-09-28, recorded in decision [49](../decisions/49-analysis-overview-shipped.md)
> §5a):** §5 item 5 below ("sections start collapsed") is reversed — the three top-level sections
> now open by default; nested `<details>` are unaffected. This spec's Flow section also gained a
> text-only carry-over of a parallel branch's structural Bottleneck/Watch rule (chain length,
> pickups, Bottleneck/Watch lists, off-flow count) below the lane chart, and the Flow lane chart
> gained a Seats column so stages + seats reconcile to the row total. See decision 49 §5a for the
> full account; this document is otherwise unchanged from what Kimmo approved on 2026-09-27.

> Owner: belle · Status: **decided (Kimmo, 2026-09-27), ready to build**. See §5 for the five calls.
> Date: 2026-09-27
> Trigger: Kimmo's own sketch (2026-09-27). It shows the Analysis page as a single overview: a stat
> row, then a **Flow** chart with one lane row per variant, then **Cost**, then "Risks / Oversight /
> Gaps" drawn as a similar lane chart. Each section can expand and collapse. The ask was for the same
> data as now, shown differently.
> Supersedes in part: `ux/16-analysis-axes.md` §1/§4, the one-axis-at-a-time strip plus deepdive.
> Everything else in decisions 38 and 40 carries over.
> Builds on: decision 22 (honest labels), decision 29 (off-flow), decision 33 (process groups and
> the no-step-correspondence guardrail), decision 26 (risk marks, no colour ramp).
> Mockup: `docs/design/ux/22-analysis-overview.mockup.html`. Its figures are the app's own engine
> output (`analyzeProcessOf()`/`buildLedgerRows()`/`oversightAxisData()`/`gapsAxisData()`), run
> headlessly over the Scrum baseline seed and `pipelines/04-…crawl.json`/`05-…walk.json`.
> The figures in Kimmo's sketch (€22,278 → €12,917, 12 handoffs) come from edited local copies. The
> repo documents give €25,410 → €15,922 and 13 handoffs. (The mockup shows €15,692 because of a seats bug in the open-workflow path, since fixed; see decision 49.) The layout is what's being judged here.

## 0. What changes

| Today (ux/16) | This spec |
|---|---|
| Header, then a four-card axis strip, then one deepdive panel. Only the selected axis is built. | Header stat row, then three `<details>` sections: **Flow**, **Cost**, **Risks, oversight and gaps**. All three start **collapsed**, and each one shows its gist in the summary line (§5 Q5). |
| Flow has a count card and a placeholder deepdive. | Flow gets a stage × variant **lane chart**. |
| Oversight and Gaps are separate axes with separate lists. | They merge into one section with a second lane chart on the same grid. Today's lists, and the step × mark matrix, sit under it. |
| The step ledger is the Cost deepdive's body. | The ledger moves into a nested collapsed "Step ledger" inside Cost. The headline money line and the ranked findings stay visible. |

No figure changes and no document change. There is one new aggregation: the sum of `nodeDesignCost()` per
stage, for each variant. It's a sum of numbers the engine already produces, not a new formula.

## 1. Header

The header keeps today's stats (touchpoints, active person-hours, handoffs, pickups, and "kept human
by decision" in amber), laid out as the sketch has them. Purpose shrinks to one clamped line, with the
full text on hover. **Per-minute price moves out of the header into Cost.** It equals
`rate / 60 × runs`, the same for every variant of a process, and it answers no question on the
overview.

## 2. Flow: stage × variant lanes

- **Rows** are the open workflow's process group (`pipelineGroupOf()`, the same function Compare
  and the Tools board use), ordered baseline → crawl → walk → run. The open row gets a heavy outline
  and an "open" pill. Clicking any other row's label calls `switchPipeline()`, which is Compare's
  column-header behaviour. A workflow with no group renders one row.
- **Columns** are the five canvas stages. A sixth "Not placed" column appears only when some step
  has no stage. The sketch shows it on every row, but in these documents it would always be empty.
- **Dots** are the steps in `rankNodes()` order, filled with their type colour (the existing
  `--type-*` tokens). Off-flow steps come after a thin separator as dashed rings. That keeps the
  decision 29 distinction visible: a touchpoint that is not a handoff.
- **Under each stage** there's a neutral bar for that stage's share of the variant's own design cost,
  with the € figure. There is **no per-stage callout** (no "bottleneck", no "most cost" label, §5 Q1).
  The bars speak for themselves.

## 3. Cost

Cost shows the headline money line, the per-month secondary figure, then the ranked findings list
(cost concentration, cost levers, seats), then per-minute price and the "nothing flagged" count. The
step ledger and the rules footer each sit in a nested collapsed `<details>`. This is today's Cost
deepdive with two parts folded away, not new content.

## 4. Risks, oversight and gaps

> **Superseded in part (2026-10-09):** the lane chart as this section's lead, its six-shape legend and
> the always-visible caveat paragraph were replaced by a status head, a stage strip and item list. See
> [`28-risks-status-redesign.md`](28-risks-status-redesign.md) and decision
> [64](../decisions/64-risks-status-shipped.md). Flow keeps its own lane chart.

The section uses the same lane grid as Flow, so the eye can go straight down. Each step gets one mark,
first match wins. **Shape carries the meaning, colour never does it alone:**

1. filled square with "!": risk-marked, no person before the output (C1)
2. hollow square: risk-marked, a person is on the path
3. dashed ring: the step has a gap (no reasoning, no minutes, or a tool step that doesn't name its tool)
4. amber ring: kept human by decision
5. amber dot: a person does this step
6. faint grey dot: nothing to report

Below the chart come today's C1 sentences, the C2 sentence and the Gaps groups, then the step × mark
matrix in a nested collapsed section. For the Scrum documents, the chart shows at a glance what the
current page makes you click through four cards to see:

- Promote-to-production is unchecked in all three variants.
- Incident triage is unchecked in all three variants.
- The baseline's only gaps are 17 missing reasonings.

## 5. Decisions (Kimmo, 2026-09-27)

The sketch raised five conflicts with earlier decisions. Kimmo's calls:

1. **Stage marker: dropped.** The sketch's "Bottleneck: Test" goes. Decision 22 retired
   "bottleneck", since this page has cost data, not wait data. On the real documents the costliest
   stage is Build in all three variants, not Test. No replacement label either: the per-stage cost
   bar carries the fact.
2. **Shape, not colour.** Dots take their step-type colour. Risk and gaps are carried by shape
   (§4). No red or green verdicts. Decisions 33 §2.1 and 38 §2.0 rule 5 stand unchanged.
3. **All variants as rows.** Analysis shows the whole process group. The open workflow is
   outlined, and a row click switches workflow. Compare stays as the side-by-side numbers table. No
   step is paired across variants, so decision 33's guardrail holds.
4. **Title: "Risks, oversight and gaps".** Not "How to improve". Oversight names facts and never
   suggests a fix (decision 38). Cost levers remain the page's only suggestions.
5. **Sections start collapsed.** The page opens as the header plus three one-line summaries. This
   replaces ux/16's one-axis-at-a-time rule with a different way of keeping the default page short.
   Open/closed state is session-only and never persisted, the same treatment `analysisAxis` got.

## 6. Not in scope

No new document fields. No colour ramp. No step-level diff between variants. No "where it waits"
analysis. Flow F2/F3 (longest chain, rate mismatch) stay deferred as before.
