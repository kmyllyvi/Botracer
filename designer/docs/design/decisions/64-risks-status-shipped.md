# 64 — Risks, oversight and gaps: status first, shipped

Date: 2026-10-09. Built from: [`ux/28-risks-status-redesign.md`](../ux/28-risks-status-redesign.md) (belle),
approved by Kimmo 2026-10-09: "let's have 3: nothing flagged, attention, alert and build it now".
All three slices (§11) shipped in one pass.

## Kimmo's choices
1. **Three levels: Alert, Attention, Nothing flagged.** "Look here" is gone from the spec, the mockup,
   the microcopy and the code. (Internal wire names are `alert` / `look` / `ok`; never persisted.)
2. **No colour.** Shape and words only (D1 option A). The `--bad` exception is not built.
3. **Model read is session-only.** No new document field, no schema change.
4. **No in-product model call.** Copy prompt, paste answer back.
5. **No deliberate-absence opt-out.** The monitoring rule keeps firing (D5).
6. **Document gaps never drive status** (D6). Both new Attention rules ship as specified (D7a `self-only`,
   D7b `none-stated`).

## Shipped
- `riskItemsOf(nodeList, connList)`: pure, reads no globals and no free text. Items `oversight-gap`
  (Alert; wraps `oversightFails()`, which stays the one predicate, ux/24 sentences verbatim),
  `self-only`, `off-flow-marked`, `no-test`, `none-stated` (Attention), `oversight-ok`,
  `stage-populated` (Nothing flagged), and `no-watch` (L1: Alert or Attention). Sorted latest stage
  first, then pipeline-level, then unstaged. `personBeforeState`, `firstUncheckedOutput`,
  `firstPersonAfter`, `oversightFails` are untouched.
- Lifecycle gate G: a stage rule runs only if an in-flow work step is placed in Deploy. L1 is Alert only
  when a marked in-flow Build/Test/Deploy step exists and every work step has a stage; otherwise
  Attention (the unstaged downgrade names the unstaged steps). L2 `no-test` is Attention only.
- Section: status head (badge, headline, counts, coverage line), summary gist leading with the badge,
  stage strip (hidden when no step has a stage), "Other versions of this process" line (each variant's
  own status via `riskItemsOf`, never paired step to step), items with a collapsed "How this was
  decided", a collapsed Nothing flagged group (C2 inside, verbatim), the evidence matrix, "Document
  gaps · N" and "How this section is read" as collapsed groups. Three inline SVG silhouettes, no new token.
- Removed from Risks: `riskLaneCell()`, `riskMarkLegendHtml()`, the `.lane-mark.mk-*` rules, the per-row
  lane note, `isGapRow()`, `annotateRiskFlags()`, `oversightAxisData()`, `oversightFindingsHtml()`
  (nothing else read them). `laneGridHtml()` and Flow's lane chart are unchanged.
- Model read slot: "Copy risk-review prompt" (brief + the tool's own items as plain text + the document
  via `pipelineDoc()`), "Paste the answer" opening `#riskReviewSheet` (static markup outside
  `#analysisSections`, reusing `.sheet`), structured and plain renderings, every model string through
  `escapeHtml()` with length caps, unknown node ids shown as plain text, a stale line when `updatedAt`
  is later than the paste, labelled "not part of the status", neutral dashed styling.

## Judgement calls
- The model read is a module map `riskReviews[pipelineId]` (spec §6.6): it survives switching pipelines
  within the session and is gone on reload, and one pipeline's read never shows on another. It is **not**
  reset on a pipeline switch the way `nodeCollapsed` is; say if you want the stricter reset.
- Summary line follows the §3.1 rule "(+N more)" when there are two or more alerts; the spec's own Trial-A
  examples omit it.
- `oversight-ok` prints "Person before an output: Yes." only when the step carries `customer-facing`
  (the spec's §9.1 example printed it for an irreversible-only step).
- The brief is embedded as the spec drafted it (`RISK_REVIEW_BRIEF`); `hal` still owns its wording.

## Verified
`node --check` on the extracted script; headless Chrome against scratch copies with a test harness:
Trial-A baseline opens with the Operate Alert first, then the Vercel Alert, 1 Nothing flagged; Scrum seed
gives Alert (Promote build to production), `stage-populated`, `oversight-ok`, no monitoring alert; a
no-stage copy runs no stage checks and hides the strip; a no-marks copy gives Attention (`no-watch`,
`none-stated`); the decision 52 regression fixture gives the Alert, and with the migration as a human step
gives `self-only`; paste escaping, error messages and Remove; Flow and Cost sections, the Analysis header
and verdict HTML byte-identical to the previous build on the Scrum seed and Trial-A.

## Deferred
- Stored `critique` (D3), BL-014e (`Typical role`), the loop-never-closes rule, D1 option B, dismissal /
  "not wired on purpose" (D5), an in-product model call (D4): not for crawl, as the spec says.
- Docs still to reconcile by their owners: `product/critique-brief.md` (add the risk-review sibling),
  decision 38 §2.2 (statuses are a presentation of C1/C2/C3 plus the lifecycle rule), `product/ai-brief.md`
  if it mentions the Risks section. `ux/22` §4 got a superseded-in-part note; `AGENTS.md` Analysis view
  updated in the same pass.
- Drift noted: `AGENTS.md` described the Risks section's lane chart, `riskLaneCell()` and C1/C2/C3
  cards; rewritten. `ux/28` carried "Look here"; renamed to "Attention".
