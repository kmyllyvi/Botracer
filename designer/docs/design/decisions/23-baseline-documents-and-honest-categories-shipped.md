# 23 — Baseline documents and honest categories (shipped)

> Owner: data · Date: 2026-09-16
> Built from: [22-baseline-documents-and-honest-categories.md](22-baseline-documents-and-honest-categories.md)
> (hal, binding), §10 items 1, 2 and 4 resolved by Kimmo the same day. Ships
> `backlog.md` → BL-007 B1, B2, B5 part 1.

## Why

Two faults Kimmo found dogfooding the Scrum SDLC baseline: the tool reported a 5% saving on a
process with zero AI in it (the saving was entirely five invented tool-counterfactual minutes),
and the Analysis view called the value-adding step ("Implement the story", 60% of cost) a
**Bottleneck** while calling every queue-forming handoff **Good** — a throughput word applied to a
cost measure, with the advice implied exactly backwards.

## What shipped

This was a **claims correction, not an engine rewrite** — zero new fields, zero changed formulas.
Every money figure is identical before and after; only what the tool *claims* about those figures
changed.

1. **`level: "baseline"`**, a fourth `LEVELS` value, first on the axis (`baseline < crawl < walk <
   run`). Default stays `""`. `format` stays `gate-and-ledger/v3` — `level` enters no formula, so
   an old build drops an unrecognised value with the warning it already emits and prices every
   figure identically; no bump needed (decision 22 §3.4). Added to `LEVELS`, the level `<select>`,
   `DOC_LEGEND.level` (new key), and the "unknown level" warning message.
2. **One `isBaseline(p)` predicate** (`!!p && p.level === "baseline"`), per hal's §3.5
   recommendation — every suppression call site reads this, not `level === "baseline"` directly,
   so BL-007a's lineage rule can replace the body later without touching render code.
3. **Baseline documents display composition, not comparison** (decision 22 §2):
   - `renderVerdict()`: one money block (`This process · €X/unit`), no arrow, no percentage chip,
     a touchpoint chip with no "was N" half, a quiet frame note ("Baseline — this process as it
     runs. Nothing to compare it against yet."), `#savingsSummary` shows composition only. The
     `t.baseline <= 0` empty-state scold never fires on a baseline.
   - `analysisHeaderHtml()`: one money figure, no arrow/percentage; touchpoints with no "(was N)";
     active-effort stat shows only the design-side figure. The no-baseline gap banner and finding
     never fire on a baseline.
   - **Kept per decision 22 §2.4** (Kimmo's explicit carve-out, §10 item 2): the per-step hollow
     by-hand bars, the ghost/lever bars, and `#costCallout` all survive unchanged on a baseline —
     the suppression is the headline comparison only, never the per-step facts. One permitted
     finding (`baselineCounterfactualSentence()`) totals up any agent/tool by-hand counterfactuals
     when present, explicitly labeled "not a saving from this document."
4. **The four category renames** (decision 22 §4/§6): Bottleneck → **Cost concentration**, Could
   automate further → **Cost lever**, Good → **Nothing flagged**, Unmeasured unchanged. Constants
   renamed with them: `BOTTLENECK_SHARE` → `COST_CONCENTRATION_SHARE`, `AUTOMATE_SAVE_SHARE` →
   `COST_LEVER_SHARE` (same values, 0.25/0.10). The backwards advice lived in the template, not
   just the label — `bottleneckSentence()`'s gate clause ("a human actor saves nothing, so the
   lever is the step itself") is replaced by hal's templates; a Cost-concentration row now also
   **shows its own lever figure** when one exists and the step isn't marked (previously computed
   by `leverFor()` but only ever reported on a Cost-lever row — the single biggest arithmetic fact
   on the Scrum baseline, €6,912/sprint on "Implement the story," was silently omitted before this
   change). The rules-footer static markup gained the honest four-line definition and the one
   place "bottleneck" is still permitted: a line naming what the page cannot say, pointing at
   `parking-lot.md` → "Time as a second value axis."
5. **The general relabel** (decision 22 §1.3), on every document, not only baselines: "Manual
   today" → "If done by hand", "(was N)" → "· N by hand", "You save" → "Cheaper than by hand". A
   design's manual figure is a counterfactual — what by-hand would cost — never a record of what
   the team spends today, since agent/tool `manualMinutes` is by construction uncosted labor
   nobody currently does.

## My call on §10 item 8 (internal category keys)

**Kept as stable wire names** (`bottleneck`/`automate`/`good`/`unmeasured` — `categoryFor()`'s
return value, `CATEGORY_LABEL`'s keys, the `data-category` attribute). Only the display label and
definition text changed. Reasons: these keys are read in several places (`ledgerRowHtml`,
`categoryLegendHtml`, `findingsHtml`'s tier filters, CSS `[data-category="..."]` selectors) and
renaming them is a larger, riskier diff for zero behavioural gain — the keys are never persisted
or exported, so there's no contract reason to touch them. This is the exact `gate`/"Human actor"
precedent AGENTS.md already documents; I added the same "internal key stable, UI label different"
comment at the `categoryFor()`/`CATEGORY_LABEL` definitions and in AGENTS.md's Analysis view
bullet.

## Verified

- `node --check` on the extracted `<script>` block: passes.
- `pipelines/02-scrum-sdlc-baseline.json`: valid JSON; `"level"` changed from
  `""` to `"baseline"`.
- **No browser tool was available this session** — I could not load `index.html` in a live
  `file://` pane or exercise the Analysis view visually, so the following is verified by code
  review and formula tracing against decision 22 §5/§8's worked figures, not by screenshot:
  - Every function touched (`renderVerdict`, `analysisHeaderHtml`, `ledgerRowHtml`,
    `ledgerSeatsRowHtml`, `bottleneckSentence`, `findingsHtml`, `categoryLegendHtml`) changes
    strings only — I did not touch `pipelineTotals()`, `nodeDesignCost()`, `nodeManualCost()`,
    `subscriptionSummary()`, `categoryFor()`'s thresholds, or `leverFor()`'s formulas. The LinkedIn
    seed's €13,000 → €3,020/month arithmetic and the SDLC seed's load path are therefore unchanged
    by construction, not re-verified by running them.
  - Traced the Scrum SDLC baseline (`level: "baseline"`, `iteration {sprint, 2}`, `runs 12`,
    `rate €72`) through the new code by hand against decision 22 §5/§8's expected output:
    `renderVerdict()` takes the `isBaseline` branch → one block, `€23,040/sprint` /
    `€49,920/mo` secondary, touchpoint chip `12 human touchpoints` (no "· 17 by hand" — that half
    is dropped in the baseline branch specifically, per decision 22 §2.2's table row 3).
    `categoryFor()` is unchanged arithmetic → "Implement the story" still lands in the `bottleneck`
    wire category at 60% share (now labeled **Cost concentration**), the other 16 work steps still
    fail both money tests (now labeled **Nothing flagged**), 0 steps clear the 10%
    `COST_LEVER_SHARE` threshold other than Implement's own un-taken lever. `findingsHtml()` opens
    with the fixed baseline banner, then (since all 5 tool steps carry `manualMinutes > 0`) the one
    counterfactual finding, before the Cost-concentration finding for Implement — which now also
    reports its own lever, €6,912/sprint (30%). No €1,278 saving appears in any headline anywhere
    in this trace.
  - **I recommend Kimmo verify live rendering** — this is code review, not observation, and this
    file has enough independent template branches (baseline vs. non-baseline × has-work vs. empty
    × has-baseline vs. no-baseline) that a live check would catch anything the trace missed.

## What was deferred (per the decision doc's own scope, not my call)

- **B3** (six invented cadence edges making Handoffs/Pickups wrong on the Scrum baseline) —
  explicitly out of scope, a modelling fault not a claims fault (decision 22 §5.2, §8 item 8).
- **B4** (findings-list noise from 12 "no reasoning" flags) — explicitly out of scope, `belle`'s
  collapse/cap.
- **The time axis / real bottlenecks** — explicitly parked; the crawl guardrail given to me
  forbade a time axis or step-count-aware thresholds. The rules-footer's new "cannot say" line and
  `parking-lot.md`'s already-sharpened "Time as a second value axis" entry are the pointer.
- **§10 item 3** (the honest-author penalty — declining to invent tool counterfactuals silently
  shrinks a *non-baseline* design's savings figure) — named by hal, not fixed here; his own doc
  says it's dissolved by the lineage rule (§3.5) when BL-007a lands, not a crawl fix.
- **§10 item 5** (default level for new pipelines) — left at `""` per hal's explicit recommendation
  and asymmetric-cost argument; not revisited.
- **§10 item 7** (25% cost-concentration threshold on small pipelines) — left at 0.25, unchanged,
  per the brief's explicit crawl guardrail against step-count-aware thresholds.
- **Existing `localStorage` copies of the Scrum baseline seed** keep `level: ""` — the seed is
  only (re-)added by `ensureScrumBaseline()` when missing by id, so a browser that already has this
  pipeline saved won't retroactively pick up `level: "baseline"`. No migration was written for
  this, matching the "seed change, not a migration" precedent every other seed edit follows; a
  reader can re-import the updated JSON or start fresh storage to see it.

## Docs reconciled in this pass

- `AGENTS.md`: Pipeline store (`level`'s accepted values and behaviour), Seeded examples (the
  third seed, `scrumBaselinePipeline()`/`SCRUM_BASELINE_ID`, not previously documented at all),
  Savings engine (baseline suppression + the §1.3 relabel), Analysis view (the four renamed
  categories/constants, the baseline variants, the internal-wire-name convention), Export/Import
  (the `level` legend sentence).
- `docs/design/product/pipeline-analysis.md`: "Kimmo's decisions" item 1 marked superseded (not
  overwritten); §2.3 category table/definitions and §2.4 heading renamed; §2.7 seat-finding
  wording; §9's worked examples got a disclaimer note (labels predate decision 22, numbers
  unchanged) rather than a full rewrite of 100+ lines of historical illustration; §10's first
  challenge bullet closed as confirmed, with the Scrum baseline named as the proof case it
  predicted.
- `docs/design/ux/08-analysis-view.md`: §3.4 legend/definitions + internal-wire-name note; §4.1
  findings ranking (baseline branch in tier 1, renamed tier labels); §4.4 heading and content
  renamed from "Collapsed Good/Settled" to "Collapsed 'Nothing flagged' steps"; §5 process header
  gained both the general relabel note and a baseline-variant paragraph; §7 rules footer updated
  with renamed constants and the new "cannot say" line.
- `docs/design/decisions/14-analysis-view-shipped.md`: addendum appended (acceptance record left
  untouched) noting which shipped labels decision 22 supersedes.
- `docs/design/product/ai-brief.md`: Part 2's `level` row gained `"baseline"`; a paragraph telling
  a model not to produce a savings row or figure for a baseline variant if asked to generate one.
- `docs/design/product/critique-brief.md`: added instructions that a critique must not propose a
  saving for a `"level": "baseline"` document and must not call a cost share a "bottleneck."
- `backlog.md`: B1, B2 and B5 part 1 marked settled under "Blockers found by the baseline trial,"
  linking to decision 22 and this log; B3/B4 explicitly noted as untouched.
- `pipelines/02-scrum-sdlc-baseline.md`: header's ambition-level line, §3.4's
  expected-figures table (rewritten for the post-decision-22 baseline rendering, old figures
  preserved as historical note), §6.1 and §6.4 marked resolved with pointers to decision 22, and
  its `.json` companion updated to `"level": "baseline"`.
- `docs/design/product/parking-lot.md` — already updated by hal as part of authoring decision 22;
  no further change needed here.

## Addendum (2026-09-16, same day) — live-browser follow-up

Kimmo verified this slice live and found one template decision 22 §6 explicitly deletes had
survived outside `analyzeProcess()`: `#costCallout` (the on-canvas priciest-step callout,
`renderCostCallout()`) kept both its own copy of the backwards-advice clause and its own
unconditional "% of this design" on a gate-type priciest step — verbatim on the Scrum baseline:
"a human actor saves nothing, so the lever is cutting or shortening this step," and "60% of this
design" on a document that names no design. Same category error as the deleted `bottleneckSentence`
clause, just not caught by the first pass because it's a separate template, not a second call site
of the one I fixed.

**Fixed, claims only, zero arithmetic change** (`renderCostCallout()`, all three branches —
gate/augmented/agent-tool):
1. Deleted the gate branch's backwards-advice clause; replaced with the same cost-share claim
   `bottleneckSentence()` now makes ("That's where the money is, not necessarily where the delay
   is"), not a directive.
2. "of this design" → `isBaseline(currentPipeline()) ? "what this process costs" : "this design"`
   in all three branches, reusing the existing `isBaseline()` predicate rather than a second test.

**Audited the rest of the file for the same drift** (title attributes, hint text, tooltips —
Kimmo's own audit covered the verdict bar, `#savingsSummary`, the Analysis header, findings and
rules footer and found them correct; this pass covered what he flagged as unchecked) and found two
more real instances, both fixed the same way:
- `updateNodeCostChips()`'s `.node-priciest` `title=` attribute ("Priciest step in this design —
  N% of the total.") — same unconditional "this design" on the canvas hover tooltip. Same
  `isBaseline()` swap, worded "this process" on a baseline (matches `designLbl` below).
- **`ledgerSeatsRowHtml()`** and **`findingsHtml()`'s Tier 4 seat finding** both already receive a
  `baseline` boolean parameter (used two lines away for `designLbl`/`Cost of a design…` branching)
  but their seat-share note text ignored it and always said "this design" / "a design that prices
  no time for N human steps" even when called with `baseline: true`. Latent, not exercised by
  Kimmo's own trial because it's gated behind `proc.seatShare >= COST_CONCENTRATION_SHARE`, which
  the Scrum baseline (no subscriptions) never crosses. Fixed to branch on the parameter already in
  scope, `"this process"` on baseline, the existing text otherwise — no new predicate, no new
  parameter threaded.

**Verified:** `node --check` on the extracted `<script>` block passes. Traced the Scrum baseline's
"Implement the story" gate row by hand: `isBaseline(currentPipeline())` is `true` for that
document, so `designPhrase` is `"what this process costs"` and the sentence reads "Implement the
story is the priciest step — €13,824/sprint, 60% of what this process costs. 960 min by hand × 12 /
sprint at €72/hr. That's where the money is, not necessarily where the delay is." — no backwards
advice, no baseline-false design claim, €13,824 and 60% unchanged. **No browser tool was available
this session either** — this is code review and hand-tracing, not a screenshot; Kimmo said he'd
re-verify live, which is the check this fix still needs.

No docs required reconciling for this addendum — it's a bug fix inside a slice AGENTS.md already
describes correctly (the Savings engine / Analysis view bullets don't mention `#costCallout`'s
specific wording at this level of detail, and decision 22/23's own text already states the intent
this fix now actually delivers).
