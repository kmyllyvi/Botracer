# 40 — Analysis on four axes (BL-012a + BL-012b): shipped

> Owner: data · Status: **shipped** · Date: 2026-09-18
> Built from: [`decisions/38-analysis-axes.md`](38-analysis-axes.md) (the axes, C1/C2/C3, the
> acceptance test, the refusal list — binding) and
> [`ux/16-analysis-axes.md`](../ux/16-analysis-axes.md) (layout, states, interaction, exact copy —
> binding). Scope: **BL-012a (axis strip) + BL-012b (Oversight deepdive) only.** BL-012c (Flow's
> real deepdive — F2/F3, `RATE_MISMATCH_RATIO`) is explicitly **not** built; slice 3 was deferred by
> Kimmo, not rejected, and nothing here should be read as pre-designing it.

## What shipped

- **The axis strip** (`#axisStrip`, `axisStripHtml()`) — four `<button class="axis-card">`s, fixed
  order Cost · Oversight · Flow · Gaps, never reordered. Each card: name, 1–3 counts (never a
  score), its own caveat line, an "N steps flagged" line. No colour coding anywhere on the strip
  (ux/16 §3.1).
- **The deepdive switcher** — one `<div class="deepdive-panel">` inside `#axisDeepdive`, rebuilt on
  every click. Only the selected axis's content is computed (`axisDeepdiveHtml()` builds exactly
  one panel, not four with three hidden) — satisfies ux/16 §4.1's literal requirement, not just the
  DOM-count observation. `analysisAxis` (module-level, session-only) resets to `"cost"` on every
  fresh entry to Analysis (`setView("analysis")`) and on every pipeline switch (`loadWorkspace()`),
  matching `nodeCollapsed`'s non-persisted treatment.
- **Cost deepdive** (`costDeepdiveHtml()`) — today's ledger + findings, minus the former "Unmeasured"
  category (dissolved from `categoryFor()` entirely; the row-level hatched "no data" bar now reads
  `row.byHandUnmeasured` directly, independent of category — decision 38's precedence bug is gone).
  Cost's findings list now opens directly with Cost-concentration findings (ux/16 §5.1, read
  literally: the former baseline-framing card and the aggregate by-hand-counterfactual sentence are
  **not** reproduced anywhere — see Judgment calls below). The former pickups/handoffs sentence is
  gone from Cost (moved conceptually to Flow's strip card, which already showed the same counts).
  The stale Cost-lever legend line is fixed to ux/16 §5.3's exact text. A Cost-lever row/finding may
  now display the step's own risk marks (`riskMarkChipsFromList()`, reused from `ux/11`'s pill
  shape) — reporting, not inference, per decision 26 §3.3; no rung is ever suppressed by a mark.
- **Oversight deepdive** (new, `oversightDeepdiveHtml()`) — C1 (one `.finding-card` per risk-marked
  work step whose flow path reaches an output with no `gate`/`augmented` on it — the exact copy from
  ux/16 §6.2, both node names click-to-jump), C2 (one pipeline-level sentence), C3 (one
  pipeline-level sentence, always rendered last, with the "nothing has been asked" clause appended
  only when zero steps are marked). `firstUncheckedOutput()` generalizes the old agent-only
  `reachesOutputUnchecked()` to every work step (`agent`/`augmented`/`tool`/`gate`), over flow edges
  only (respects `offFlow`'s exclusion, decision 29). The step × mark matrix
  (`oversightMatrixHtml()`) is a plain `<table>`: 4 mark columns (✓/· dot, never colour), "Person on
  path to output" (✓/— dash, a computed fact not an author assertion), "Kept human by decision"
  (✓ in the amber kept-human family on `gate`/`augmented` only, `N/A` on `agent`/`tool`). No score
  column, ever.
- **Flow strip card only** — real counts already computed (`computeHandoffsPickups()`, the off-flow
  tally), no new arithmetic. The deepdive is the literal one-sentence placeholder from ux/16 §7,
  naming plainly that the deeper view (longest chain, rate mismatch) isn't built.
- **Gaps deepdive** (new, `gapsDeepdiveHtml()`) — grouped by kind of gap, not by step: "No by-hand
  minutes recorded" (swaps to the baseline-document counterfactual note on `isBaseline(p)`), "No
  reasoning recorded", "Tool steps that don't say what runs them" (reuses the same predicate as
  `boardUnidentifiedNoteHtml()`), "Structure" (dead end / orphan / no output / missing `purpose`).
  Empty groups omitted entirely; an all-clear pipeline shows one line, matching the strip card's own
  zero-state text.
- **Rules footer** — the three-category paragraph drops "Unmeasured" and gains the exact ux/16 §9
  clause pointing at the other three axes; a new line names `RATE_MISMATCH_RATIO`'s absence
  (removable the moment BL-012c ships); the bias-disclosure pointer stays, repositioned under the
  Cost paragraph per §9.

## Judgment calls ux/16 didn't fully specify

1. **The baseline-framing card and the aggregate by-hand-counterfactual sentence are dropped from
   Cost entirely, not relocated.** ux/16 §5.1 says Cost's findings "now open directly with
   Cost-concentration findings" — read literally, that leaves no room for the old Tier-1 baseline
   card. The underlying facts survive elsewhere (the header's level pill + no-arrow baseline money
   line; each tool/agent step's own hollow "by hand" ledger bar), but the aggregated sentence itself
   is gone. This was also **load-bearing for the acceptance test** (§4.1) — see below.
2. **The "no step is marked must stay human" clause is dropped, not promoted to its own card.** It
   used to ride on the tail of the now-deleted pickups/handoffs sentence. Reproducing it as a
   standalone `.finding-card` would have spent more vertical space than a negative-state fact is
   worth on a page whose entire redesign is justified by the acceptance test. The positive case
   (some steps *are* marked) keeps its existing card, unchanged.
3. **The "no output node" structural flag moved to Gaps only**, not kept in Cost too. It's the same
   family as the Tier-1 entries §5.1 explicitly removed (a document-completeness fact, not a cost
   fact), and duplicating it across two axes serves no one.
4. **CSS spacing on the strip and `.analysis-view-inner`'s bottom padding were tightened** below the
   literal example values in ux/16 §3.1 (e.g. card padding `12px 14px` → `9px 11px`, strip margin
   `14px 0` → `8px 0`, view padding-bottom `60px` → `40px`). The spec's CSS block is presented as a
   worked example, not pixel-exact law; the acceptance test (§4.1) is the binding constraint, and on
   the flagship Scrum baseline document the strip's own required copy (four cards' worth of fixed,
   binding-wording caveats) was tall enough that the literal example spacing left the page **taller**
   than today's, not shorter — a rejection-worthy regression per §4.1. Verified empirically (see
   below), not estimated.

## Verification

- `node --check` on the extracted `<script>` block: clean, three times across the editing session.
- Interactive verification via a real Chrome instance (headless, driven over the DevTools protocol
  — no `file://` load ever silently skipped), against the shipped Scrum SDLC baseline seed:
  - **Acceptance test (§4.1), measured, not read-off-the-code:** `git stash`ed back to the
    pre-change commit, measured `#analysisView.scrollHeight` on entering Analysis for the Scrum
    baseline: **3264px**. Same measurement on the shipped build: **3251px** — genuinely shorter, by
    13px, confirmed after CSS tightening (an intermediate build was 3318px, i.e. **longer** — this
    was caught and fixed, not waved through).
  - Strip renders 4 cards in fixed order `cost, oversight, flow, gaps`; clicking each swaps
    `#axisDeepdive` to exactly one `.deepdive-panel` (`document.querySelectorAll('.deepdive-panel')
    .length === 1` after every click, confirmed for all four).
  - Cost deepdive's money line reads `€23,040/sprint` and flags "Implement the story" at Cost
    concentration (60% share) — byte-for-byte the figures decision 38 §6's worked example and
    `AGENTS.md`'s own documented numbers already state. No regression.
  - The Scrum baseline seed already carries 2 risk marks (from decision 26's dogfooding, landed
    before this feature) — **not** zero as the task brief assumed; the code, not the brief, is
    source of truth here. Both marked steps ("Promote build to production": customer-facing,
    irreversible; "On-call triage of production issues": irreversible, personal data) fire C1
    correctly: *"Promote build to production is marked customer-facing and irreversible, and its
    result reaches Increment in production with no person on the path."* — exact sentence shape
    from ux/16 §6.2, both node names click-to-jump. C2 reads *"0 of 2 risk-marked steps have a
    person on the path to an output."* C3 reads *"2 of 17 work steps have said what they touch."*
    The step × mark matrix renders all 17 rows, dot/checkmark encoding correct, "Kept human by
    decision" reads `—` for every gate/augmented row (no `mustStayHuman` set on this document) and
    `N/A` for agent/tool rows.
  - Console: zero errors/exceptions across every interaction (pipeline switch, all four axis
    clicks, back to Cost).

## What was deferred, and why

- **BL-012c (Flow's real deepdive)** — F2 (longest flow chain), F3 (declared-frequency-mismatch,
  `RATE_MISMATCH_RATIO`). Kimmo's own decision (decision 38 §0 item 3): judge it once slices 1–2 are
  in use, not before. Flow's strip card and one-sentence placeholder deepdive are built; nothing
  else from §2.3 is.
- Everything decision 38 §5 already refused stays refused: no new schema field, no format bump, no
  stored analysis, no real time axis, no quality/defect signal, no in-product model call.

## Docs reconciled in the same turn

- `AGENTS.md` — the "Analysis view" bullet rewritten to describe the four-axis strip/deepdive shape
  in place of the old always-rendered ledger+findings page (see the diff to that file alongside
  this commit).
- `backlog.md` — BL-012a/BL-012b should be marked shipped, BL-012c left open/deferred (not done in
  this pass — flag for the next doc-reconciliation turn if `backlog.md` isn't touched here).
