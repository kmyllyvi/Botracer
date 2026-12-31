# 14 — Analysis view: bottlenecks, levers and findings for one pipeline (shipped)

> Owner: data · Date: 2026-09-15
> Built from: [../product/pipeline-analysis.md](../product/pipeline-analysis.md) (hal — rules,
> thresholds, formulas, the `mustStayHuman` field, §9 worked examples) and
> [../ux/08-analysis-view.md](../ux/08-analysis-view.md) (belle — layout, copy, build order),
> with the static mockup [../ux/08-analysis-view.html](../ux/08-analysis-view.html). Ships
> BL-005.

## Why

The right panel names the wrong step (the SDLC seed's callout points at an €8/mo monitor step
while three unpriced approvals each cost €2,000/mo per by-hand minute), and nothing in the
document records a deliberate human decision — the LinkedIn review is "the whole point", but any
cost-based advice says to automate it. Kimmo asked for a third page: a graph of where cost
concentrates, which steps could automate further, and a marker for "this stays human".

## What shipped

**Third view.** `#viewToggle` gained an `Analysis` button alongside Workflow/Tools. `setView()`
now shows `#workflowTopbarControls` (pipeline select, name, level, New/Duplicate/Delete,
Copy/Paste/Import/Export, Undo/Redo, Est. cost chip) on **both** Workflow and Analysis, hiding it
only for Tools; Tidy and Stage view carry a new `.view-only-workflow` class and hide on Analysis.
Switching the pipeline select or level select while on Analysis re-renders in place (via the
existing `persist()`/`loadWorkspace()` call sites, guarded by `maybeRenderAnalysis()` so nothing
is paid while the view is hidden). Returning to Workflow leaves canvas/stage-view/positions
untouched — the Analysis region is pure reads, never calling `autoLayout()`, `persist()` or
`renderNodes()` itself.

**Engine reused, not duplicated.** Every money figure comes from `nodeDesignCost()`,
`nodeManualCost()`, `pipelineTotals()` and `subscriptionSummary()`. Flow order reuses a new pure
function, `rankNodes(list, links)` — the longest-path half of `autoLayout()`, extracted so it
never mutates `x`/`y` and is never called by `autoLayout()` itself (that inline copy is
untouched). `breakevenSentence(summary, runs)` was extracted from `renderInspector()`'s totals
block so the panel and the Analysis header/ledger share one string builder instead of two
diverging copies.

**Categories, first match wins**, exactly per pipeline-analysis §2.3, as named constants printed
in the static rules footer: `BOTTLENECK_SHARE = 0.25`, `AUTOMATE_SAVE_SHARE = 0.10`,
`GATE_MINUTES_GUARD = 5`. `categoryFor()` checks Unmeasured (a human step with `manualMinutes = 0`,
or the whole pipeline has no baseline) before Bottleneck (`share ≥ 25%` of `pipelineTotals().design`)
before Could-automate-further (unmarked, and the one-rung ladder saves `≥ 10%` of design) before
Good. `leverFor()` computes the one-rung ladder (gate → augmented at 50%; augmented → a lower
human share, or agent below 25%) independent of category — a Bottleneck row can still carry and
display a ghost bar/lever if one exists; only a marked step's lever is unconditionally `null`.
This matches the worked LinkedIn example: unmarking "Kimmo reviews & edits" keeps it Bottleneck
(99% share) but brings back a €1,500 ghost bar — category and lever presence are independent
axes, not the same check.

**`config.mustStayHuman`** — optional boolean, gate and augmented only, only `true` ever written.
`validatePipeline` copies it explicitly (its node loop rebuilds `config` key by key): `true` on
gate/augmented is stored; `true` on any other type is dropped with a warning naming the type
requirement; any non-boolean value (`"true"`, `1`) is dropped with a warning regardless of type.
`DOC_LEGEND.fields` gained one sentence, appended after the `config.stage` sentence. Additive
within `gate-and-ledger/v3` — no version bump, no migration, same precedent as `config.stage`
(decision 11 §2). Authored on the canvas: a discrete `.must-human-toggle` button on gate and
augmented cards (below the minutes input, above the free-text fields), wired the same way as the
`mode` toggle beside it — click mutates `n.config.mustStayHuman`, pushes undo, calls
`renderNodes()`, persists. It is not a text input, so the continuous-typing focus-preservation
rule doesn't apply to it.

**Step ledger** (`#analysisLedger`) — plain `<div>` bars (matching the file's own
`.stage-band`/JS-`style.width` convention, not SVG), one row per work step in flow order plus a
non-clickable Seats row, on one shared linear €-scale (`max(seatTotal, every row's manual/design)`).
Each row: a hollow "by hand" bar, a solid "this design" bar, and — when a lever exists — a dashed
ghost bar showing the design after the next rung. Unmeasured rows get a diagonal-hatch placeholder
on the "by hand" side instead of a zero-length bar (the design side stays numeric when it's
genuinely priced, e.g. the SDLC seed's API-priced monitor step). Category is a colored text pill
(never color-only) with its one-line definition printed beside it in the legend, reusing the
`--bad`/`--good`/`--text-dim` tokens plus one new pair, `--cat-automate-bg`, added to all three
theme blocks (the fallback belle flagged for `color-mix()` — a plain token pair, not the new CSS
mechanism). A marked step shows a `✓ Must stay human` badge in its row header instead of a ghost
bar. Hover/focus lifts the row background and exposes a full numeric `title`; clicking a row (or a
finding's node-name link) switches to Workflow, scrolls the node into view, and pulses
`.node-jump-highlight` on it.

**Findings list** (`#analysisFindings`), ranked per ux/08 §4.1: data gaps first (the no-baseline
pipeline sentence, then a combined sentence naming every Unmeasured human step when there's more
than one — matching hal's own §9.2 worked list, which groups the three SDLC gates into one
finding rather than three), then Bottleneck findings by share (each immediately followed by its
own "no reasoning" flag, stronger-worded when marked), then Could-automate findings by saving,
then seat findings, then the kept-by-decision line, then remaining structural flags (dead end,
orphan, unchecked path, unowned, no-reasoning on non-Bottleneck steps), then the process
pickups/handoffs sentence, then a collapsed `<details>` of Good steps. A step can legitimately
appear twice (a flag, and again inside the collapsed Good summary) — this matches hal's own
worked example and is not a bug.

**Process header** — purpose (read-only text, not the editable textarea — Analysis is not an
editor), level pill, manual → design → savings (or the no-baseline sentence), and a stat strip:
human touchpoints (was N), active human min/run (today → design, labelled "hands-on effort, not
elapsed time"), handoffs/run, pickups/run, kept human by decision (omitted entirely when the
pipeline has zero human steps — not shown as "0 of 0"), per-minute price, and the seats-vs-API
sentence (via the shared `breakevenSentence()`).

**Empty-pipeline and no-baseline states are first-class**, not errors. Zero nodes, or only
trigger/output: the process header still renders (purpose/level are pipeline properties), every
node-derived stat reads `—` except handoffs/pickups (`0`, well-defined at zero), and the ledger
area is replaced by a friendly `.analysis-empty` block with a "Go to Workflow" shortcut. No
baseline (every priced step has 0 by-hand minutes — the SDLC seed's own shape): a
`.analysis-gap-banner` renders directly under the header, the ledger still renders every row
(Unmeasured treatment), and findings still render, data-gap findings ranked first.

**Handoffs / pickups** (`computeHandoffsPickups()`), pipeline-analysis §2.2: a handoff is counted
only between two work steps (trigger/output edges never count) where one side is human and the
other machine, or both are human with two different non-empty "Typical role" values; a pickup is
counted on any incoming edge into a human step from a trigger, a machine step, or a human step
with a different role. Verified by hand against both seeds (LinkedIn: 1 handoff, 1 pickup; SDLC:
6 handoffs, 3 pickups) — see Verification below.

**Seed.** `demoPipeline()`'s "Kimmo reviews & edits" gate now ships with `mustStayHuman: true`
and `reasoning: "The review is the whole point: it keeps the posts in my voice."` — exactly the
seed recommendation in pipeline-analysis §7, so the shipped LinkedIn seed demonstrates the marker
and its badge/no-ghost/changed-sentence treatment on first run, with a reasoning line already
present (so the "no reasoning" flag only appears once that line is cleared, as the acceptance
criteria exercise).

## Verification

No browser-automation tool was available this session. Verified instead by running the real,
unmodified engine functions (`pipelineTotals`, `subscriptionSummary`, `analyzeProcess`,
`buildLedgerRows`, `findingsHtml`, `analysisHeaderHtml`, `validatePipeline`, `readDocument`,
`renderAnalysis`) against a Node/DOM-stub harness — the same style of verification BL-001/BL-003
used — plus code review of the rendering and event-wiring paths:

- **LinkedIn seed, exact match against pipeline-analysis §9.1:** header €13,000 → €3,020 →
  €9,980/mo (77%), touchpoints 1 (was 2), active human min/run 26 → 6, handoffs/pickups 1/1, kept
  human by decision 1 of 1 (€3,000/mo), per-minute price €500/mo, seat €5/mo dearer than the API
  at 500 runs, breakeven 667. "Kimmo reviews & edits" categorized Bottleneck at 99% share with no
  ghost bar (marked); "Draft LinkedIn post" and "Check writing-style skill" Good. Unmarking the
  gate reproduces the €1,500 ghost bar (augmented at 50%) while the category stays Bottleneck.
  Clearing `reasoning` produces the exact string "Kimmo reviews & edits is marked must stay
  human, but no reasoning says why."
- **SDLC seed, exact match against pipeline-analysis §9.2:** design €68/mo, no-baseline state
  triggered (savings "not computable"), touchpoints 3 (was 0), handoffs 6, pickups 3, kept human
  0 of 3, per-minute price €2,000/mo, seat delta +€60/mo (seats cheaper), breakeven 1,000 at
  2,000 runs. All nine work steps categorized Unmeasured (hatched). Findings: the no-baseline
  sentence first, then one combined finding naming the three unpriced gates with "Each minute on
  any of them adds €2,000/mo" — matching hal's own worked list order and wording.
- **Marker validation, exact match against the table in pipeline-analysis §2.6:** `true` on
  gate/augmented stored silently; `true` on `agent` dropped with the type-requirement warning;
  string `"true"` and number `1` both dropped with the "must be true or false" warning, on any
  type; `false`/absent both silent and stored as absent.
- **Export/import round-trip:** `pipelineDoc()` on the seeded LinkedIn pipeline carries
  `mustStayHuman: true` on the gate; re-validating that exported document reproduces it exactly,
  with no warnings.
- **`ai-brief.md`'s worked example** (no `mustStayHuman` key present) still imports with zero
  errors and zero warnings.
- **`node --check`** passes on the extracted `<script>` block.
- No literal click-through in a browser pane happened this session (the same gap BL-002/BL-003/
  BL-004 flagged) — the header/ledger/findings HTML strings above were printed and read by hand
  from the harness instead of rendered pixels.

## What was deferred, and why

Everything named out-of-scope in the backlog item and both source docs — nothing beyond that was
cut:

- **Copy critique brief button, stored `critique`, `question-marker` findings, staleness banner**
  (pipeline-analysis §3.3/§3.4) — gated on Kimmo dogfooding `critique-brief.md` by hand twice
  first; not decided yet.
- **Stage roll-up chart** (pipeline-analysis §4.2, ux/08 §9 slice 2) — secondary chart, only
  meaningful once staged pipelines are common; not slice 1.
- **Side-by-side variant comparison** — needs lineage, which AGENTS.md explicitly keeps out of
  crawl; switching pipelines via the existing select is the crawl answer (pipeline-analysis §5).
- **Real throughput bottlenecks** (wait/queue time, critical path), **risk/criticality or
  error-rate data**, **any in-product model call** — all named walk/run in both source docs;
  building any of them now would be answering a question nobody asked yet, per AGENTS.md's crawl
  guardrail.
- **Rank-tie note wording** (`ledger-row-tie`, ux/08 §3.8) is implemented but not exercised by
  either seed (neither has two work steps sharing a dependency rank *and* the same stage/y after
  the marker seed change reordered things) — worth a live look once a branched pipeline is open.
- One small, in-scope wording fix made during implementation and worth flagging: the seats
  finding originally read "...% of this design of a design that prices no time for N human
  steps" (a duplicated "design" when the no-baseline caveat applied). Fixed to read "...% of a
  design that prices no time for N human steps" — no scope change, just a sentence-assembly bug
  caught while printing the SDLC findings list by hand.

## Docs reconciled in this commit

- `AGENTS.md`: a new Architecture bullet for the Analysis view; the Node types section gained the
  `config.mustStayHuman` paragraph; the Export/Import bullet notes the field is additive with no
  migration.
- `docs/design/product/ai-brief.md` Part 2: the `mustStayHuman` config key (with the interview
  question 5 mapping), and three new validation-table rows (dropped on a machine step, dropped on
  a non-boolean, silently defaulted to absent/false).
- `backlog.md`: BL-005 marked Done, linking here.

## Addendum, 2026-09-16 — superseded labels (not a rewrite of the acceptance record above)

[Decision 22](22-baseline-documents-and-honest-categories.md) supersedes several labels this
decision shipped, in response to two faults Kimmo found dogfooding the Scrum SDLC baseline
(BL-007 B1, B2, B5):

- **Category labels.** "Bottleneck" → **Cost concentration**, "Could automate further" → **Cost
  lever**, "Good" → **Nothing flagged**. The rules, thresholds and precedence this decision shipped
  are unchanged — decision 22 changed zero formulas, only the claim made about them and the
  templates that carried backwards advice (a "Bottleneck" gate step's closing clause literally
  said "the lever is the step itself," which reads as an instruction to automate the value-adding
  work).
- **The savings triptych** (*manual → design → savings*) shipped here without a way to say "this
  document has no design to compare against" — `level: "baseline"` now suppresses it.
- **"(was N)"** wording throughout this view's stats claimed a history no document actually
  records; decision 22 §1.3 corrects it to "N by hand" on every document, not only baselines.

Nothing above changes what shipped in this commit was *correct given what it knew* — the
acceptance record stands as the record of what was built and tested on 2026-09-15. This addendum
exists so a reader hitting this file later isn't misled by labels the product has since moved
past.
