# ux/35 - Baseline comparison row

Status: proposed, not built. Author: BELLE, 2026-10-19. Mockup: [35-baseline-comparison-row.mockup.html](35-baseline-comparison-row.mockup.html)
(11 states, wording and rounding computed live from the rules below; light and dark).
Asked for by Kimmo: rebuild the strip under the header (the verdict bar, `renderVerdict()`) as a **baseline comparison
row** of statements and mostly percentages, with no prices. Builds on ux/34 (32px grid, no Est. cost chip in the header).

Grounding: this is a read of `renderVerdict()` (~5653), `baselineDeltaOf()`/`referenceBaselineOf()` (~8875-8923),
`pipelineTotalsOf()` (~5524), `analyzeProcessOf()` (~6135), `handsOnMinutesOf()` (~7337), `oversightFails()` (~6863) and
the AGENTS.md Savings engine, Analysis and Compare sections. No web check was needed or done.

## Recommendation in four lines

1. **Headline is the percentage. No euro figure is visible in the row.** The euro figures for the cost statement live in
   its hover `title` only (recommended over any visible muted estimate, see "Cost: the tension resolved").
2. **Three of the four requested statements ship** as percentages: cost, human hours, human touchpoints.
3. **"% more automated quality control" does not ship.** The tool has no fact it could be computed from. The fourth slot
   shows a count that can be computed and that keeps the other three honest: **oversight gaps, this design vs the baseline.**
4. **Only the cost statement may carry colour**, and only when cheaper. Everything else is neutral.

## The row

```
x=20                                                                                                  x=1260
| Compared with L0 . baseline   [88% cheaper]  [62% fewer human hours]  [58% fewer human touchpoints]  [1 oversight gap . 0 in the baseline] |
  quiet note line below, only when there is something to say
```

- Continues the ux/34 grid: `padding:8px 20px`, `gap:8px`, `min-height:48px`, items centred, left edge x=20 (same as the
  brand and the Project select above).
- Every statement is **32px high**, `padding:0 12px`, radius 6px, `0.8rem`, no border, fill `--surface-2`, text `--text`,
  the number in bold (`<b>`), `font-variant-numeric: tabular-nums`. Non-interactive: no hover, no pointer, no focus ring
  (they are not buttons; the grey borderless fill is deliberately unlike the bordered 32px buttons above).
- The reference label (`.vr-ref`, 32px line, `0.8rem`, `--text-dim`) says what everything is compared with once, so no
  statement repeats "than the baseline": wide "Compared with L0 · baseline", below 1000px "vs. L0" (the full name stays
  in its `title`). The name comes from `variantLabel(ref)`.
- Width at 1280px: label about 190 + statements about 750 + gaps = about 980 of 1240. At 900px (short label) about 790 of 860,
  one row. Below about 800px the row wraps to a second line (`flex-wrap:wrap`); nothing is clipped or shortened to a stub.
- Markup: `<div class="baseline-row" role="list" aria-label="Comparison with the baseline">`, each statement
  `role="listitem"` with an `aria-label` holding the full sentence and numbers, and `title` the same hover text.
- Colours: only `--surface-2`, `--text`, `--text-dim`, `--good`, `--good-bg`, `--border` (dashed, for unstated slots).
  **No accent blue anywhere in the row**: ux/34 reserves blue for the Project / Workflow / Level selects directly above.
  Blue = where you are; this row = what changed. No conflict.

## Statement templates (exact)

N below is the magnitude of the change as a whole percent, **rounded by one rule** (the mockup runs it):

- magnitude `x` = `|design − baseline| ÷ baseline × 100`
- `x < 0.5` (but not exactly zero) prints `<1`; otherwise round to the nearest whole number
- a value below 100 that would round to 100 prints `99` (never claim 100% for something that is not exactly 100%)
- values equal within float tolerance print **Same** (never "0%")
- "more" and "dearer" may exceed 100 ("212% dearer"); "cheaper" and "fewer" cannot

The sign is carried by the word, never by a minus or plus sign: a fall is never printed "more", a rise never "cheaper".

| Slot | Falls | Rises | Equal |
|---|---|---|---|
| Cost | **N%** cheaper | **N%** dearer | **Same** cost as the baseline |
| Human hours | **N%** fewer human hours | **N%** more human hours | **Same** human hours |
| Human touchpoints | **N%** fewer human touchpoints | **N%** more human touchpoints | **Same** human touchpoints |
| Oversight | **g** oversight gap(s) · **g0** in the baseline (a count, not a percent) | | |

"Fewer" for hours and touchpoints (countable) where Kimmo wrote "less"; open decision 4.
Plural: `1 oversight gap`, `0/2/3 oversight gaps`.

## What feeds each number

| Statement | Source | New code? |
|---|---|---|
| Reference | `referenceBaselineOf(pipelineGroupOf(p) minus p)`, exactly as `baselineDeltaOf()` | no |
| Cost % | `baselineDeltaOf()`: `d.delta`, `d.refTotals`, `d.perMonth`. Value pair is `design`/`designPerMonth` vs the reference's, as the function already chooses. **Guard:** if the reference value is not > 0, do not print a percent (today `d.pct` becomes 0 there, which would print "0% dearer"). | one guard |
| Human hours % | **Person-hours per month**, both documents: for gate `manualMinutes × stepPeople × stepCount`, for augmented `manualMinutes × humanShare × stepPeople × stepCount`, summed, ÷ 60, × `ipm`. This is the existing non-uniform branch of `analyzeProcessOf()` (~6160-6167), i.e. exactly the human time the cost engine prices. | one tiny pure extraction, `humanPersonHoursOf(p)`; `analyzeProcessOf()` output unchanged |
| Touchpoints % | `pipelineTotalsOf().designTouch`, this design vs `refTotals.designTouch` (gate + augmented steps; structure, not frequency) | no |
| Oversight count | per document: number of in-flow work steps for which `oversightFails(n, nodes, conns)` is true. "Marked" = in-flow work steps with `config.riskMarks` non-empty (denominator for the hover text only). | a loop over existing pure functions |

A new pure function `baselineComparisonOf(p, totals, currency, rate, runs)` should assemble these (calling
`baselineDeltaOf()` for cost) so `renderVerdict()` only formats. **Leave `baselineDeltaOf()` itself unchanged**: the
Analysis header and the inspector summary read it.

### Why hours is person-hours per month, and what it is not

Three "human time" figures exist; they disagree on purpose:
- `activeMinutesDesign` (Analysis stat): minutes per run **ignoring people and count** when the document is uniform, person-hours
  per iteration otherwise. Mixing the two modes is why Analysis only compares it when both documents are in the same mode.
- `handsOnMinutesOf` (flow efficiency): excludes off-flow and advisory steps, per person, per run, not × people or × count.
- Cost-engine human time: × people × count, off-flow and advisory included, because they are paid for.

The row uses the third: it is the human time behind the euros, so "88% cheaper" and "62% fewer human hours" are about
the same steps and cannot contradict each other through different step filters. Its hover text names it ("person-hours
per month, hands-on, not elapsed time"). It will not always equal the Analysis "Active human" stat (people and count);
the hover text says why.

**Cannot be stated (slot shows a dashed muted line, never a number):**
- baseline human hours = 0 (no minutes entered): "Human hours: no minutes entered in the baseline"
- no reference at all (the row is a single statement instead, see states)
A design with 0 human hours against a baseline with some is exactly "100% fewer human hours" and is stated.

### Touchpoints, and whether the row may colour anything

Counts every gate and augmented step, off-flow and advisory included, exactly as the verdict chip does today. Baseline
count 0 → "Touchpoints: the baseline has none" (dashed, no percent).

**Colour: touchpoints and hours get none.** Decision 33 §2.1 forbids colour on touchpoints, checkpoints and handoffs in
Compare because a fall can reflect a reclassification as easily as automation; hours has the same weakness (a smaller
typed minutes value is a smaller number, not a better design), and Compare already shows no Δ or colour on waiting and
flow efficiency. This row is Compare's one-line sibling, so it inherits the rule. The single exception is Compare's own
exception: the **cost** delta may be tinted `--good`/`--good-bg`, **only when cheaper**. "Dearer" stays neutral, not red,
which is what the current chip does. Open decision 3 asks Kimmo whether to drop even that tint.

### Cost: the tension resolved ("cost est." vs "no pricing")

Options: (a) a muted euro estimate visible in the row; (b) euros in hover/`title` only; (c) no euros anywhere.
**Recommend (b).** The row stays price-free and uncluttered at a glance (Kimmo's "no pricing"), while "cost est. xxx" is
satisfied for anyone who asks and the claim stays checkable: `title` = "€2,815 per sprint against €23,040 in L0 · baseline.
Seats included. The full figures stay in the right-hand panel." (per month when iterations differ). Limits to accept:
a `title` is hover-only (no touch, not announced reliably), so the same sentence goes into the item's `aria-label`.
(a) reintroduces exactly the numbers being removed; (c) makes the percentage uncheckable from the row.

Consequence for ux/34: the header's Est. cost chip is gone and this row shows no prices, so on Canvas the euros appear only
in the inspector's `#savingsSummary`, on node cost chips, and on the Analysis page. See open decision 1.

## Quality control: do not ship "% more automated quality control"

Look at what exists, honestly:
- **Checkpoints in the flow** (`isCheckpoint`): human approvals. By design they *fall* from L1 to L3 (decision 41: crawl
  has the most approvals, run the fewest). A "% more quality control" would read negative for the better-automated levels, or
  worse, tempt a design to add approvals to look good. Also not automated.
- **Advisory steps**: "runs every time, holds nothing up". The flag exists on agent, tool, gate and augmented; it says
  nothing about whether the step checks quality. A standup or a retro can be advisory.
- **Risk marks + `oversightFails`**: author-stated facts about what a step touches, and whether a person sits where the
  mark needs one. Absent marks mean "not stated", never "safe". It measures *human* oversight where harm is possible, not
  automated checking, and only where marks were typed.
- **Nothing says a step is a check.** The tool never reads titles, fields or reasoning (decision 26 §1.4), so it cannot
  recognise a verifier agent, a test tool or a linter. "Automated quality control" has no input.
- Any such percentage is a score, and the product refuses scores (decisions 26, 38). Building one means inventing the claim.

So no statement of the requested form. **What to show instead (slot 4):** "**g** oversight gap(s) · **g0** in the baseline" -
how many risk-marked steps lack a person where their mark needs one, here and in the baseline. It answers the question the
other three statements raise ("cheaper and fewer humans: did we lose control somewhere dangerous?") using only
`oversightFails()`, the one predicate Risks already uses. Limits stated in its hover text: counts only steps that carry a
risk mark; a person being there does not mean they look; it is a count, not a percentage, because 0 of 0 has no percent.
Shown only when **both** documents have at least one marked in-flow step; otherwise the slot is omitted and the quiet line
says why (below), so absence is explained, never silent and never "0 gaps" by default.

A real "automated checks" measure would need a new author-set fact (e.g. a step role "check") and a schema change. That is
walk-level and out of scope for crawl; noted as open decision 2.

## States (all in the mockup)

| # | When | Row shows | Quiet note line (existing `#verdictFrameNote`) |
|---|---|---|---|
| 1 | Reference found, same currency, data present | label + cost, hours, touchpoints, oversight | none, or the notes in state 4 |
| 2 | Same, design is dearer / has more | same, words flip ("dearer", "more"); tint off | |
| 3 | Rounding edges | "99% cheaper", "<1%", "Same", "100% fewer human hours" | |
| 4 | Different iteration / rate / runs | row unchanged | iteration (reworded, row shows no amounts): "These variants use different iterations — cost and human hours are compared per month." Rate and runs notes verbatim from `baselineDeltaOf()` ("These variants price people differently: €60 and €90/h." / "These variants run at different volumes: 500 and 120 — some of this difference is workload, not automation.") Joined with spaces as today |
| 5 | Different currencies | Cost slot: "Cost: not compared (different currencies)" (dashed); hours, touchpoints, oversight still shown (none involve currency) | "These variants use different currencies (CHF and €) — no cost comparison is shown." |
| 6 | Baseline lacks minutes and/or risk marks | affected slot dashed ("Human hours: no minutes entered in the baseline"); oversight slot omitted | "Oversight is not compared: no step in the baseline carries a risk mark." (or "…in this design…"; neither side marked: no note) |
| 7 | No baseline for the workflow | one dashed statement "No baseline for this workflow yet" | existing text verbatim: "No baseline for this process yet, so there’s no saving to show. A document at L0 · baseline with the same Project and Workflow would give one." |
| 8 | More than one baseline | one dashed statement "More than one baseline for this workflow" | existing text verbatim |
| 9 | This document is the baseline (`isBaseline(p)`) | no percentages, no label: "Baseline — this process as it runs. Nothing to compare it against." + "N human touchpoints" (own count) | none (the sentence moves into the row) |
| 10 | No work steps | one dashed statement "Add steps to compare with the baseline" | |
| 11 | State 1 at 900px | short label "vs. L0" | |

Honesty in state 4: when iterations differ, cost and hours are compared **per month** (as cost already is); touchpoints
and oversight are structure and need no conversion. The rate note matters for cost only; the runs note matters for cost and
hours only. The quiet line states them in one place instead of burying them in each statement.

State 5 is a small change in behaviour: today a currency mismatch hides the whole comparison because `baselineDeltaOf()`
returns only a note. `baselineComparisonOf()` must pick the reference itself and apply the currency check to the cost
slot only. If Kimmo prefers the old all-or-nothing behaviour (open decision 6), state 5 becomes state 7-style.

## What to delete from the current verdict bar

- Markup/JS in `renderVerdict()`: the two `vBlock()` money blocks ("This design", "vs. L0 · baseline"), the per-month
  secondary lines, `secDelta`, the "N% cheaper|dearer than the baseline" chip, and the "N human touchpoints · M in the
  baseline" chip. Replace with one `#verdictRow` built from `baselineComparisonOf()`.
- Elements: `#verdictMoney` and `#verdictChips` (grep for other readers first). **Keep `#verdictBar`** (`setView()` hides it
  outside Canvas) and **keep `#verdictFrameNote`** as the quiet line.
- CSS: `.v-money`, `.v-block`, `.v-cap`, `.v-amt*`, `.v-arrow`, `.v-spacer`, `#verdictChips`. **Keep `.v-chip`**: the
  inspector's agent rows still use it. Add `.baseline-row`, `.vr-ref`, `.vr-stat`.
- **Do not delete the `sumEl` (`#savingsSummary`) writes** that live inside `renderVerdict()`; that inspector block now
  carries the only visible euro delta on Canvas. Move them to their own function unchanged.
- Related: `drawTopTotal()`/`#topTotal` are removed by ux/34; guard or delete that write.
- Unchanged: `baselineDeltaOf()`, `referenceBaselineOf()`, `analysisMoneyLine()` (Analysis keeps its prices and its own
  sentence), `isBaseline()`, Compare.

## Microcopy summary

Statements: see templates. Hover (`title`) texts:
- Cost: "{design} per {unit} against {baseline} in {ref}. Seats included. The full figures stay in the right-hand panel."
- Hours: "{h} person-hours per {unit|month} against {h0} in the baseline. Hands-on time of human and augmented steps × people × times, not elapsed time. Can differ from the Analysis figure, which ignores people and times in simple documents."
- Touchpoints: "{n} human touchpoints against {n0} in the baseline. Counts every human and augmented step, off-flow and advisory included."
- Oversight: "{k} of {m} risk-marked steps have no person where their mark needs one. Baseline: {k0} of {m0}. Counts only steps that carry a risk mark; it cannot see whether the person looks."

## Open decisions for Kimmo

1. **Where does Canvas show euros now?** With the header chip gone (ux/34) and this row price-free, euros appear only in the
   right-hand panel (which can be collapsed) and on node chips. Recommend: accept (row stays calm, title carries the
   figure). Alternative: one muted "€2,815/sprint" at the far right end of this row.
2. **Quality control.** Recommend shipping the oversight-gap count in slot 4 and not the requested percentage. If a true
   "automated checks" measure is wanted, it needs a new author-set field on steps (a schema change), a walk-level decision.
3. **Tint.** Keep green on "cheaper" only (current behaviour, matches Compare's Δ row), or make the whole row neutral?
4. **Wording.** "fewer human hours / touchpoints" (correct for countables) vs your "less".
5. **Hours basis.** Person-hours the cost engine prices (recommended; includes off-flow and advisory steps) vs the
   flow-efficiency "hands-on" figure (excludes them, ignores people) vs the Analysis stat (mode-dependent).
6. **Currency mismatch.** Show hours/touchpoints/oversight anyway (recommended, needs `baselineComparisonOf()`) or keep
   hiding the whole comparison.
7. **Rounding.** Whole percents (recommended, one rule above) vs today's one decimal ("87.8%"); the extra decimal is false
   precision on estimates entered by hand.
8. **Inspector summary.** Keep `#savingsSummary` with its euro delta untouched (recommended), since it is now the one
   place Canvas shows the money.

## Acceptance

- Each statement is 32px high; row min-height 48px; left edge x=20 matches the header; 1280px and 900px each one row.
- No euro figure visible in the row in any state; euros appear only in `title`/`aria-label`.
- A rise is never printed with "cheaper/fewer", a fall never with "dearer/more"; 99.6% prints 99%, tiny changes print `<1%`,
  equal values print "Same".
- States 1-10 render exactly the copy above; no baseline / several baselines / currency mismatch / pure baseline all
  reproduce today's decisions (same reference rule, same notes).
- Only the "cheaper" cost statement is tinted; no accent blue in the row.
- No console error with `#verdictMoney`/`#verdictChips`/`#topTotal` gone; `#savingsSummary` still updates.
