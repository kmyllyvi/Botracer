# 73 — Baseline comparison row shipped (ux/35)

Date: 2026-11-07. Built from: [ux/35](../ux/35-baseline-comparison-row.md) and its mockup, on the ux/34 grid (decision 72). Kimmo was
away; the spec's recommendations were taken for every open decision: **percentages, no visible prices** (euros only in `title` and
`aria-label`), an **oversight-gap count instead of a "quality control %"**, green tint **only on "cheaper"**, wording **"fewer"**,
hours = **person-hours as the cost engine prices them**, **whole percents**, a **currency mismatch blocks the cost statement only**,
and the inspector's `#savingsSummary` euro delta **stays untouched**. No schema, format or export change.

## Shipped
- `humanPersonHoursOf(p)`: person-hours per iteration (gate `manualMinutes × people × count`; augmented × `humanShare`; ÷ 60). It is
  the former non-uniform branch of `analyzeProcessOf()`, extracted; `analyzeProcessOf()` now calls it (same figure, same order of
  summation; Scrum L0 still reads 320 person-hours / sprint on Analysis).
- `oversightCountOf(p)`: risk-marked in-flow work steps and how many `oversightFails()` flags. No new rule.
- `baselineComparisonOf(p, totals, currencySym, rate, runs, own)`: assembles the facts. It calls `baselineDeltaOf()` (unchanged) for
  cost and notes, picks the reference with `referenceBaselineOf()` itself so that a currency mismatch can block the cost slot alone,
  and prices the reference through `pipelineTotalsOf()`. `own` is the open workspace as a plain pipeline-shaped object, so the
  function reads no globals.
- `renderVerdict()` now only formats: `#verdictRow` (`.baseline-row`) with `.vr-ref` ("Compared with L0 · baseline", "vs. L0" below
  1000px) and `.vr-stat` statements (32px, `role="listitem"`); `#verdictFrameNote` is the quiet line and now lives inside
  `#verdictBar` (so it hides with it outside Canvas). All eleven spec states are implemented; the rounding rule is `cmpPctText()`
  (`<1`, never 100 unless exact, "Same" for equal).
- `renderSavingsSummary()` split out of the old `renderVerdict()`, markup unchanged, so `#savingsSummary` keeps its euro delta.
- Removed: `#verdictMoney`, `#verdictChips`, `.v-money/.v-block/.v-cap/.v-amt*/.v-arrow/.v-spacer`. `.v-chip` kept (inspector rows).

## Guards (from the spec's hazard list)
- Reference cost not > 0: dashed "Cost: the baseline has no cost to compare", never "0% dearer".
- Baseline human hours 0: dashed "Human hours: no minutes entered in the baseline"; baseline touchpoints 0: dashed too.
- Oversight statement shown only when both documents carry a risk-marked in-flow step; otherwise omitted with a one-line reason.
- Different iterations: cost and hours both compared per month (same `unit !== unit` test `baselineDeltaOf()` uses); the iteration note
  is reworded because the row shows no amounts; rate and runs notes are `baselineDeltaOf()`'s own sentences, verbatim.

## Deferred / not built
- "% more automated quality control": not built, by the spec's own argument (nothing in the document says a step is a check; any
  such percentage is a score). A real measure needs a new author-set step field and is walk-level.
- A muted euro figure in the row (spec open decision 1, alternative): not built; on Canvas euros now appear only in the inspector
  panel, node chips and Analysis.
- Pre-existing quirk kept: "same iteration" is decided by iteration *name* only (so two `sprint` iterations with different weeks
  compare per iteration); `baselineDeltaOf()` already did this for cost and the hours slot mirrors it so the two cannot disagree.

## Verified
`node --check` on the inline script. Headless Chrome on the Scrum SDLC seed plus its crawl/walk/run documents: L0 prints the baseline
sentence and 12 touchpoints; L1/L2/L3 print 31/71/88% cheaper, 32/72/90% fewer human hours, Same/33/58% fewer touchpoints and the
oversight count; the cost figure matches the spec's worked example (EUR 2,815 vs 23,040) and `#savingsSummary` reads the same as
the old text did (−€20,225/sprint (87.8%)); the seed baseline still costs EUR 23,040 / sprint and reads 320 person-hours. A CHF variant
shows the dashed cost statement with hours, touchpoints and oversight intact. Narrow (900px) shows "vs. L0" on one line.

## Doc drift reconciled in AGENTS.md
Topbar/identity text ("an aligned `5rem 13rem` grid", the Duplicate/Delete buttons), the "Est. cost chip" sentence, the verdict-bar
description in Savings engine (two money blocks, chips, notes), the baseline-document display sentence, Export/Save/About button
placement, the Analysis view's "Tidy and Stage view" hide note and the Stage view "toolbar toggle" wording. `backlog.md` has no
matching open item (only an old historical line mentioning the Est. cost chip), so no backlog entry was added.
