# 63 — By-hand minutes on agent and tool steps withdrawn: shipped

Date: 2026-10-08. Built from: [62](62-by-hand-minutes-on-agent-steps.md) §12 (build spec) and §13
(the seed), accepted by Kimmo 2026-10-08, slices 1 and 2 together. HAL's extra note: a seed-only
clean-up of stored copies.

## Shipped
**Slice 1 (removal)**
- `manualMinutes` exists on gate and augmented only. `validatePipeline` never writes it on
  agent/tool; one document-level warning counts the dropped values (exact §12.1 strings); absent,
  `null` or `0` is silent; a stray `minutes` on agent/tool gets its own "ignored" line; the `people`
  warning on agent/tool now points at augmented. `pipelineDoc()` omits an inert agent/tool
  `manualMinutes` on export, on a copy.
- Engine: `nodeManualCost()` is gate/augmented only; `pipelineTotalsOf()` drops `baseline`,
  `savings`, `pct`, `baselineTouch`, `baselinePerMonth`, `savingsPerMonth`; `analyzeProcessOf()` drops
  `activeMinutesToday`; the ledger row's `manualMinutes` is 0 on agent/tool and gains `api`.
- Cards: agent/tool lose the minutes input and hint; `addNode()` stops seeding the key; gate label
  "Minutes per person, each time", augmented "Whole-step minutes per person, each time" plus the live
  `humanShareEchoHtml()` line; node tips and the rate-row hint reworded.
- Verdict bar, Analysis header and Cost line show the design's own cost only (no triptych, no
  scold); hollow ledger bars, the Seats "not billed by hand" row and the `scaleMax` dependence on
  by-hand figures are gone; `noHumanTimeOf()` replaces `totals.baseline <= 0` for the seats caveat;
  bottleneck/good/callout/"dearer"/gap sentences reworded per §12.6-§12.7.
- `DOC_LEGEND` (gate, fields, cost, level/invariant 1) and the in-file readme (intro, invariant,
  procedure step 4, minimal example) rewritten per §12.8.
- Seed: five tool steps lose `manualMinutes` and their "By-hand counterfactual" field;
  `toolFields(note)` takes one argument. Design unchanged at 23,040/sprint.

**Slice 2 (reference)**
- `referenceBaselineOf(list)`, `baselineDeltaOf()`, `analysisMoneyLine()`; Compare now calls
  `referenceBaselineOf()` for its reference (output unchanged). Verdict bar, Analysis header (money,
  touchpoints and active-effort "· N in the baseline") and Cost line/gist show Compare's delta, with
  the none / several / currency / iteration / rate / runs notes.

**Beyond §12 (HAL's note):** `fixScrumBaselineAgentMinutes()` strips `manualMinutes` and
"By-hand counterfactual" fields from a stale stored copy of the seed only (`SCRUM_BASELINE_ID`,
idempotent, the `fixScrumBaselineLevel()` shape). No other stored pipeline is migrated (62 §5.3).

## Verification
`node --check` on the extracted script: clean. Headless Chrome on a scratch copy of `index.html`
with a test hook (no browser pane available to this agent), no console errors. Importing the
re-issued 02/04/05/06/07: no warnings; designs 23,040.00/sprint, 15,922.42, 14,904.42, 4,125.00/mo,
830.00/mo. The pre-62 04 JSON (`3e7cc08^`): exactly one warning, "12 agent and tool steps...".
With the seed as baseline: 04 verdict -7,118/sprint (30.9% cheaper, "12 human touchpoints · 12 in the
baseline"), 05 -8,136 (35.3%, "10 ... · 12"); Compare's cells unchanged (-7,118 / -8,136); Analysis
header active effort "217 · 320 in the baseline". 07 (baseline): single block and frame note, no
hollow bars. Readme example imports with no notes; lone design shows the "No baseline for this
process yet" note. A palette-added agent/tool has no `manualMinutes`; an inert stored value is
omitted on export and left in the store. Stale seed copy cleaned, other nodes' fields untouched.
Augmented echo patches live from both inputs without losing the input.

## Departures from the spec
- `humanShareEchoHtml()` always renders its wrapper (hidden by `:empty` at 0 minutes) instead of
  rendering nothing, so the input listeners can patch it without `renderNodes()`.
- The Compare ledger/legend checks in §12.10 for "ledger scale sized to `triage`" were not
  measured in the page; the code change (scale = max of `design` and seats) was. 
- `buildMigrationNote()` still says "by hand" in legacy-migration notes (§12.1: legacy merge unchanged).

## Deferred
41 A1 P2 (declared-EXTRA row in Compare), P4 (level conformance), supervision time (62 §9, parking
lot gap 5), decision 56's `assumed` token. `belle`'s optional wording pass on the §12 strings.

## Docs reconciled
AGENTS.md: Node rendering (minutes input, labels, share echo), Seeded examples, Savings engine
(manualMinutes, `pipelineTotals` shape, the triptych/label-correction paragraph replaced by the
reference rule), Analysis view (ledger, no-human-time, gaps), Export/Import (agent/tool drop
warning, `pipelineDoc` omission, no migration), Compare view (shared reference rule), Node types
(augmented). Drift noted: 62's line numbers were stale by ~40 lines; searched by function name.
