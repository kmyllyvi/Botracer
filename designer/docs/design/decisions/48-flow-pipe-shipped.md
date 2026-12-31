# 48 — Flow's pipe visual: shipped

> **Status note (2026-09-28): partly superseded by decision
> [49](49-analysis-overview-shipped.md).** In the merge with a parallel one-page-overview branch,
> Kimmo replaced the pipe visual this document records as shipped (the coloured segments, ticks,
> clamp, off-flow row, and the axis-strip page it lived on) with a plain-text rendering of the same
> underlying rule inside decision 49's Flow section. The markup/CSS this document verified was
> removed; the structural classification it verified (`classifyFlowStep()`, the chain functions,
> the `FLOW_*` constants) survives unchanged — see decision 49 §5a for what actually ships now.

> Owner: `data` (build record) · Status: **shipped 2026-09-26**, from `docs/design/ux/21-flow-pipeline-visual.md`
> (approved by Kimmo 2026-09-26) and `docs/design/decisions/47-flow-axis-and-structural-bottlenecks.md`
> (the same-day binding decision record).
> Reads: `ux/21-flow-pipeline-visual.md` §13 ("Build slice for `data`" — the exact checklist this
> entry verifies against), decision 47, `AGENTS.md` → Analysis view (updated alongside this).

---

## 1. What shipped

Everything in ux/21 §13, in one pass:

- **`FLOW_FANIN_BOTTLENECK = 3`, `FLOW_FANIN_WATCH = 2`, `FLOW_PEOPLE_WATCH = 2`** — named
  constants, next to `COST_CONCENTRATION_SHARE`/`COST_LEVER_SHARE`/`GATE_MINUTES_GUARD`.
- **`flowEdges(nodes, conns)`** — the `isOffFlow`-filtered edge list `computeHandoffsPickups()`
  already implies, extracted so the chain/fan-in functions below can share it.
- **`longestChainMembership(nodes, conns)`** — forward + backward rank over flow edges (`rankNodes()`'s
  own mirror, reusing its bounded-relaxation cycle tolerance); `true` iff `forward[n] + backward[n]
  === L`.
- **`longestChainPath(nodes, conns)`** — reconstructs one representative longest end-to-end path,
  for the F2 finding's chain sentence and its click-to-jump list. Not in ux/21 §13's function table
  by name, but required to render that finding; membership alone only says which nodes are *on some*
  longest path, not their order.
- **`flowFanIn(nodeId, nodes, conns)`** — count of distinct flow-edge sources into a step.
- **`classifyFlowStep(n, ctx)`** — §1.3's stricter rule, first-match-wins, verbatim.
- **`stageRollup(stageId, states)`** — worst-of rollup, including the Empty case.
- **`placeClamp(stageInfo)`** — most Bottleneck steps, tie-break most Watch, tie-break leftmost;
  `null` when nothing is Bottleneck.
- **`flowStageGrouping(nodes, conns)`** — the one function both the pipe and the findings read, so
  they can never disagree about the same document's classification. Not named in ux/21 §13's table
  (which listed the classification/rollup/clamp primitives separately) but the natural place to
  compose them once per pipeline without duplicating the grouping logic in two call sites.
- **`flowPipeHtml(p)`**, **`flowPipeStackHtml(p)`**, **`flowStageAxisHtml()`**,
  **`flowOffFlowRowHtml(p)`**, **`flowLegendHtml()`**, **`flowTickHtml(item, pipelineId)`** — the
  visual, §2/§4/§5, exactly as specified: six equal-width segments (five stages + "Not placed"),
  constant width everywhere, a fourth colourless hatch-patterned Empty state, ticks with a non-colour
  critical-chain ring, the clamp, the shared stage axis rendered once under a stack, and the neutral
  off-flow row aligned to the same grid.
- **`flowFindingsHtml(p, g)`** — §8's ordered findings, always describing the **open** pipeline
  (confirmed against the mockup's own stacked-state copy: "Showing the open variant's findings
  here…"), even when the pipe above it is stacked.
- **`flowDeepdiveHtml(p)`** replaces the old placeholder at `index.html`'s old line 5920 — wires
  stacking via `pipelineGroupOf(p)`, falls back to the single-pipe branch under 2 members, per §4.1.
- **`analysisAxis` now defaults to `"flow"`**, not `"cost"` — the one-line change at both reset
  sites (`setView("analysis")` and the module-level declaration) plus the pipeline-switch reset,
  which was already generic and needed no separate edit.
- **CSS**: zero new custom properties. Every colour in the new `.flow-*` classes reads an existing
  token (`--bad`, `--bad-bg`, `--type-gate`, `--type-gate-bg`, `--good`, `--good-bg`, `--border`,
  `--surface`, `--surface-2`, `--text`, `--text-dim`), already defined light+dark. Added a
  `.flow-pipe-outer{ overflow-x:auto }` wrapper (not in the spec's CSS sketch) so a stacked group or
  a narrow viewport scrolls the pipe horizontally within itself instead of the deepdive/page — see
  §3 (deviations) below.
- **Static rules footer** (`index.html`'s always-rendered Analysis footer, not the Cost-only
  `categoryLegendHtml()`): added one paragraph naming the Bottleneck/Watch rule and its three
  constants in words, matching the existing 25%/10% precedent. Left the existing F3 line ("A
  declared-frequency-mismatch check … is designed but not built yet — see the Flow card")
  unchanged — still accurate.
- **`AGENTS.md`** — the Analysis view bullet's Flow paragraph and the `analysisAxis` default
  sentence rewritten to describe what's actually built (see "Docs reconciled" below).
- **`backlog.md`** — BL-012c's status updated (F2 shipped, F3 still deferred) and BL-013's status
  updated (the colour-overlay ask, point 2/3, shipped in scoped/structural form; point 1, literal
  cycle time, remains fully open and undesigned).

## 2. Explicitly not built (deferred, not rejected)

- **F3 / `RATE_MISMATCH_RATIO`** (declared-frequency mismatch between two connected steps) — ux/21
  §9, decision 47 §3's closing paragraph. Held out on purpose: mixing a differently-sourced colour
  trigger into the pipe's one clean rule was refused explicitly. Do not build without a fresh
  instruction.
- **BL-013 point 1** (three named cycle-time segments: issue→PR, merge→production, total) — this
  build is structural (waits, fan-in, head count), never a duration or elapsed-time claim. A `hal`
  pass is still needed before any cycle-time metric is designed.
- Any change to `categoryFor()`, the Cost/Oversight/Gaps deepdives, the axis strip's fixed order, or
  any schema field/format bump/persisted state — none were touched or needed.

## 3. Deviations from the spec, and why

1. **`.flow-pipe-outer{ overflow-x:auto }` wrapper, `min-width:520px` on `.flow-pipe-stack`.** Not
   in ux/21's CSS sketch, which the spec explicitly allows `data` to retune (§13, "the acceptance
   constraint is legibility, not a pixel count"). Without it, a stacked group of 4 rows plus the
   102px label column plus the constant-width pipe (each row ≥ 5×~80px real stages) doesn't fit a
   narrow analysis pane, and the deepdive's own scroll container would otherwise stretch, dragging
   the whole page wider. The wrapper keeps the pipe's own horizontal scroll local to itself —
   verified in §5.4 below.
2. **`flowFindingsHtml`'s reason-picking for a Bottleneck row's fan-in-only case** collapses to a
   generic "N steps feed directly into this one" whenever neither the pickup nor the people/fan-in-
   watch branch produced a reason (i.e., pure fan-in ≥ 3 with no wait at all) — ux/21 §8 item 4 gives
   four example phrasings but not an exhaustive grammar for every combination; this is the one
   case the spec's examples don't cover directly (fan-in ≥ 3 alone, no wait), and the fallback keeps
   the sentence truthful without inventing a fifth named case. Not exercised by the Scrum baseline
   (see §4 — no step there trips the fan-in path), so unverified against a real document; flagged
   for `belle`'s review once a document exists that does.
3. **`flowStageGrouping`/`flowPipeHtml` are recomputed independently per pipe row when stacked**
   (once inside `flowPipeStackHtml`'s loop, once more for the open pipeline's own `g` object passed
   into `flowFindingsHtml`) rather than computed once and threaded through. Correctness is
   unaffected — each computation is pure and reads the same inputs — but it is mild, accepted
   duplication at crawl scale (a handful of nodes per document); not worth threading state through
   for a POC-sized graph.

## 3.1. Post-review fixes (2026-09-26, same day, before commit)

Kimmo's coordinator reviewed the shipped visual at 1400px wide against the Scrum seed and found two
bugs, both fixed in the same pass:

1. **Off-flow chips overlapped.** `.flow-offflow-chip` set a hardcoded `grid-row:1` on every chip,
   so two chips sharing a stage (`Backlog refinement session`/`Sprint planning`, both Plan; `Sprint
   review / demo`/`Sprint retrospective`, both Operate) were drawn at the exact same grid cell,
   hiding one under the other — only 3 of 5 chips were visible. Fix: removed the fixed `grid-row`
   and added `grid-auto-rows:min-content` to `.flow-offflow-grid`; CSS Grid's own sparse
   auto-placement (a definite column, indefinite row) now finds the first free row in that column
   for each chip in turn, stacking same-stage chips into additional rows instead of overlapping.
2. **The clamp was clipped and crossed the pipe wrong.** The old `.flow-clamp` sat entirely
   *above* the pipe (`top:-24px`, icon then label both negative), and `.flow-pipe-outer{
   overflow-x:auto }` computes `overflow-y` to `auto` too (per spec, when one axis is a scrolling
   value the other's `visible` becomes `auto`) — content positioned above y=0 relative to that
   scrolling ancestor is unreachable by scroll (scroll offsets can't go negative), so the label was
   cut off. Fix, matching `docs/design/ux/example-pipeline.jpg` (an I-beam straddling the pipe,
   label below it): replaced the icon+label-both-above layout with a `.flow-clamp-bar` (a vertical
   line, fixed 54px tall, `top:-8px`) that crosses the pipe's own top and bottom edges, followed by
   `.flow-clamp-label` below it — fixed geometry, not content-driven, so it doesn't depend on
   reflow. To keep this inside the scrollable content (not clipped), `.flow-pipe-row` gained a
   `has-clamp` class (only added when that row's own `flowStageGrouping()` result has a `clampId`)
   carrying `padding:12px 0 34px` — enough room that the clamp's negative offset relative to
   `.flow-pipe` lands inside the row's own padding box, never negative relative to any scrolling
   ancestor. Required splitting `flowPipeHtml(p)` into `flowPipeSegmentsHtml(g, pipelineId)` (the
   `.flow-pipe` div alone) plus a new `flowPipeRowHtml(p, opts)` (computes the grouping once, wraps
   in `.flow-pipe-row` with `has-clamp` when warranted) — `flowPipeStackHtml()` now calls
   `flowPipeRowHtml()` for every row (single-pipe and stacked) instead of hand-assembling the row
   div around `flowPipeHtml()`.

Re-verified after the fix: all of §13.1's checks (below) still pass unchanged — the fix touched
only markup structure and CSS, not any classification, rollup or clamp-placement logic. Additional
checks specific to the fix: all 5 off-flow chips render at distinct, non-overlapping bounding
rects; the clamp bar's top edge sits above the pipe's top edge and its bottom edge below it
(straddling, confirmed via `getBoundingClientRect()`), the label's top edge sits at or below the
pipe's bottom edge (below the pipe, not overlapping it), and the whole clamp (bar + label) sits
within `.flow-pipe-outer`'s own bounding box (not clipped) — all confirmed by DOM geometry
inspection and a screenshot at 1400px wide, zero console errors.

## 3.2. Visual weight pass (2026-09-26, same day — ux/21 §14)

Kimmo approved a bolder visual pass, ux/21 §14 "Visual weight," after comparing the shipped result
(§1–§13, plus the §3.1 clipping/overlap fixes) against `docs/design/ux/example-pipeline.jpg` again.
Applied every value in §14 verbatim to the `.flow-*` CSS, CSS-only (no rule, clamp-placement, or
stacking-logic change), with one recorded, spec-anticipated adjustment:

- **`.flow-pipe`**: `height:48px` (was 38px), `border:2.5px solid var(--text)` (was `1.5px solid
  var(--border)`) — §14.1.
- **`.flow-pipe-seg`**: gained a shared `--flow-fill-mix:46%` custom property; the three state
  fills became `color-mix(in srgb, var(--{state}) var(--flow-fill-mix), var(--{state}-bg))`,
  replacing the flat `*-bg` fill — §14.2. Empty's hatch is untouched.
- **Stripe texture** — a new lengthwise (never diagonal) `repeating-linear-gradient` layered on
  top of every non-Empty state fill, `color-mix(in srgb, var(--surface) 28%, transparent)` — §14.3.
- **`.flow-tick`**: `14px` (was 11px); gained `--flow-tick-halo`, a `color-mix(in srgb, var(--text)
  {N}%, transparent)` ring layered under the existing critical-chain ring (now two `box-shadow`
  values, comma-separated, on `[data-chain="1"]`) — §14.4.
- **The clamp** — `.flow-clamp-bar` recoloured neutral (`var(--text)`, was `var(--bad)`) and turned
  into a real I-beam via `::before`/`::after` flanges (22px × 7px), zero new markup; `.flow-clamp`'s
  `top`/`height` grew to `-14px`/`92px` to fit the taller beam; `.flow-clamp-label` grew to
  `.72rem`/800 weight, background became `color-mix(in srgb, var(--surface) 90%, transparent)`,
  text stays `var(--bad)` — §14.5. `.flow-pipe-row.has-clamp` padding grew from `12px 0 34px` to
  **`18px 0 46px`** to match, per §14.5's own instruction.
- **Axis** — `.flow-stage-axis span` baseline thinned to `1px solid var(--border)` (was 2px),
  `padding-top:8px` (was 4px); a new `::before` pseudo-element draws a small centred `1.5px × 6px`
  tick per label — §14.6.
- **Stacked non-open rows** — `.flow-pipe-row[data-open="false"]` now sets `--flow-fill-mix:22%`,
  removes the stripe (`background-image:none`), and scales the pipe (36px/1.5px border), ticks
  (11px) and clamp (thinner beam, smaller flanges, smaller label) down — but never removes or
  hides the clamp itself, per §14.7's explicit instruction. Confirmed: a muted row with its own
  Bottleneck still renders its own full-text clamp label at the smaller size (verified against the
  Scrum baseline row when it's the non-open member of a stacked group — see §5.4 below).

**One recorded adjustment, per §14.9 item 3's own instruction** ("if either check fails in one
theme, adjust that one rule's `color-mix()` percentage — never fall back to a hardcoded hex, never
trade the channel away"): §14.4's suggested `--flow-tick-halo` mix of `var(--text) 35%` measured
under the required 3:1 non-text contrast ratio against the Bottleneck fill in both themes (light
1.88:1, dark 2.09:1 — computed by hand before touching any code, then re-confirmed from the
browser's own resolved colours after). Raised to **`var(--text) 68%`** — the lowest round number
clearing 3:1 against all three states' fills (Bottleneck/Watch/Good) in both themes with a working
margin, not just the one state §14.9 names as the check case. No hardcoded hex was introduced; the
channel (a halo distinct from the tick's own hue) is unchanged, only its opacity.

**Markup**: none. Every §14 change is CSS-only, using the `.flow-clamp-bar` element already in the
DOM from §1–§13's build (confirmed in `flowPipeSegmentsHtml()` — `<span class="flow-clamp-bar"
aria-hidden="true"></span>`, unchanged). `flowPipeHtml()`/`flowPipeRowHtml()`/
`flowPipeSegmentsHtml()` (the §3.1 refactor) are untouched by this pass.

**Verification, §3.2:**

1. **`node --check`** on the extracted script: passes.
2. **Scrum seed §13.1 checks**: re-ran all of them after the CSS pass — segment states, clamp
   stage/label, F2 sentence, bottleneck/watch finding lists all read identically to §4 below
   (unsurprising: §14 touches no classification, rollup, or clamp-placement code, only paint).
3. **Contrast, measured from the browser's own resolved computed styles** (not hand-calculated
   hex — `getComputedStyle()` on the live tick/label elements, including composited transparency
   against whatever's actually behind each element), both `prefers-color-scheme` themes:
   - **Label** (`var(--bad)` text on `color-mix(in srgb, var(--surface) 90%, transparent)`,
     composited over the page's own `body{background:var(--bg)}` — the clamp sits in ordinary
     document flow above/below the pipe via the row's own `has-clamp` padding, not over a coloured
     segment): **light 5.49:1**, **dark 5.71:1** — both clear the required **4.5:1**.
   - **Tick halo** (`color-mix(in srgb, var(--text) 68%, transparent)`) against each state's own
     fill at the shipped `--flow-fill-mix:46%`: **light** Bottleneck 3.77:1, Watch 3.85:1;
     **dark** Bottleneck 3.77:1, Watch 3.28:1 — all clear the required **3:1** (Good state
     confirmed by the same formula via hand calculation, 3.86:1 light / 3.29:1 dark, since the
     Scrum baseline's own stage rollup never produces a Good *segment* to sample live — every real
     stage carries at least one Watch/Bottleneck step, decision 47 §6's own documented residual).
   - Re-checked the muted stacked-row fill (`--flow-fill-mix:22%`, lower saturation, easier
     contrast): light 4.57–4.69:1, dark 4.89–5.29:1 — comfortably clear on every state, both
     themes.
4. **Clamp not clipped, still straddles the pipe correctly** at the new, larger geometry — verified
   both by `getBoundingClientRect()` (bar crosses the pipe's top/bottom edge, label sits below it,
   whole clamp inside `.flow-pipe-outer`'s box) and by a zoomed screenshot showing both I-beam
   flanges and the label clearly, matching the reference image's own proportions closely.
5. **Narrow width**: re-ran the forced-320px `#analysisView` check — `.flow-pipe-stack`'s
   `scrollWidth` (520px) still exceeds `.flow-pipe-outer`'s `clientWidth` (280px) and the pipe
   scrolls within its own box; `.flow-pipe-outer`/`min-width:520px` needed no change (§14.8's own
   prediction, confirmed).
6. **Stacked fixture (in-session only, never saved)**: reused the same temporary two-pipeline
   fixture as §4 item 8 (Scrum baseline + a pasted crawl-level document sharing `process: "Scrum
   SDLC"`). With the crawl fixture open, the **Baseline** row rendered as the muted, non-open row:
   visibly smaller pipe (`height:36px`, `border-width` reporting `1px` from the browser — the
   requested `1.5px` sub-pixel value, not a bug), smaller ticks (`11px` vs. the open row's `14px`),
   no stripe (`background-image:none`, `--flow-fill-mix:22%` confirmed via
   `getPropertyValue`), and its own **Bottleneck: Test clamp still rendered**, smaller
   (`font-size:10.88px` vs. the open row's default), never hidden — directly confirming §14.7's
   "never removes, hides, or displaces the clamp" rule against a document that actually has one.
   Screenshot taken showing both rows stacked (muted Baseline above, bold open Crawl below).
   Discarded with the throwaway Chrome profile afterward — never written to `index.html`'s seeds.
7. **Console**: zero messages/exceptions across theme switches, the paste/import, and both
   screenshots.

## 3.3. Stage-axis alignment fix (2026-09-26, same day — coordinator review)

Kimmo's core ask for this whole feature was literally "the x-axis aligns with my stages" (ux/21's
own trigger quote, §0). The coordinator measured the shipped result at 1400px on the Scrum seed and
found it didn't: `.flow-pipe-seg` ran 263–1137px while `.flow-stage-axis`'s own children ran
362–1140px — the axis started ~99px further right with visibly narrower columns (129px vs. the
pipe's 148px), so every label drifted right of its actual segment (PLAN sat under the Plan/Build
boundary, and so on).

**Root cause, found by reading the render path rather than guessing at the CSS:** `.flow-pipe-row`
was a flex row (`.flow-pipe-row-label` at `flex:0 0 92px` + a 10px gap + `.flow-pipe` at `flex:1`).
`flowPipeRowHtml()` only rendered the label `<span>` **when `opts.label` was set** — true for every
*stacked* row, but the single-pipe (non-stacked, the Scrum seed's own case, §4.1's base branch)
called it with no label at all. With no label element, `.flow-pipe` was the row's only flex child
and rendered flush to the row's left edge — no 92px+10px offset. Meanwhile `.flow-stage-axis` (a
completely separate, sibling grid) always applied a hardcoded `margin-left:102px`, unconditionally
assuming the 92px label + 10px gap the pipe row *usually*, but not always, reserved. The two
disagreed about where the pipe actually started because only one of them was reading the row's real
layout — the other was guessing a constant.

**The fix, per the coordinator's own suggested direction ("one shared grid-template-columns, or
rendering the axis inside the same grid or wrapper as the rows"):**

1. **`.flow-pipe-row` became a two-column CSS Grid** (`92px 1fr`, `column-gap:10px`) instead of
   flex. `flowPipeRowHtml()` now **always** renders the `.flow-pipe-row-label` `<span>` — empty
   when there's no label text — so it always occupies column 1 and `.flow-pipe` always lands in
   column 2, regardless of whether that particular row is labelled. No more content-dependent
   layout.
2. **The stage axis and the off-flow grid were each wrapped in a new shared `.flow-axis-row`**
   (the identical `92px 1fr` / `column-gap:10px` template, with an empty `.flow-axis-spacer` in
   column 1) instead of a bespoke `margin-left:102px` on each one's own grid. `flowStageAxisHtml()`
   and `flowOffFlowRowHtml()` both updated to emit this wrapper.
3. **Both are now children of `#flowPipeStack` itself** (`flowPipeStackHtml()` restructured to
   append the axis row and, when present, the off-flow row *inside* the stack, not as siblings of
   `.flow-pipe-outer`) — the same flex column, the same `min-width:520px`, as every pipe row, so
   all three stretch to the exact same width at the exact same viewport, narrow or wide. This also
   simplified `flowDeepdiveHtml()`, which no longer calls `flowOffFlowRowHtml()` separately.
4. **Two remaining sub-pixel sources, found and fixed by measuring, not by inspection alone:**
   - `.flow-pipe`'s 2.5px border sits *inside* its border-box (global `border-box` sizing),
     insetting its real segment content by 2.5px on each side relative to the shared column it
     occupies — while the borderless axis/off-flow grids started flush with the column edge.
     Added `padding:0 2.5px` to `.flow-stage-axis` and `.flow-offflow-grid` to match that inset.
   - `.flow-offflow-grid` had a shorthand `gap:4px` — meant only to add vertical spacing between
     stacked same-stage chips (§3.1's fix) — which was *also* adding 4px between every column,
     shrinking all seven tracks below the pipe/axis's identical template. Split into
     `row-gap:4px; column-gap:0`. (`.flow-offflow-chip` also gained `min-width:0` while
     investigating — grid items default to `min-width:auto`, which would let long chip text force
     a column wider than its even share; harmless and correct to keep even though the `gap` fix
     turned out to be the dominant cause.)

**Verified, measuring actual rendered boundaries, not reading them off the CSS:**

- **1400px, single pipe (the Scrum seed's own case)**: every `.flow-pipe-seg` boundary vs. the
  corresponding `.flow-stage-axis` child boundary — max difference **1px** across all 7 segments
  (Plan/Build/Test/Deploy/Operate/gap/Not-placed), both left and right edges. `.flow-offflow-chip`
  boundaries vs. their stage's `.flow-pipe-seg` — exact match after the `gap` fix (previously off
  by up to 3px on later columns).
- **Narrow width** (forced `#analysisView` to 320px, same technique as §4 item 5): max difference
  **1px** across all 7 segments; `.flow-pipe-stack`'s `scrollWidth` (520px) still exceeds
  `.flow-pipe-outer`'s `clientWidth` (280px) — the internal horizontal scroll behaviour is
  unaffected by this fix.
- **Dark mode**: re-screenshotted at 1400px: same visual alignment (labels centred under their own
  segments), confirmed by eye against the light-mode screenshot's own layout.
- **Stacked fixture** (same temporary, in-session-only fixture as §3.2 item 6 — never saved): the
  **open** row (2.5px border) matches the shared axis to ≤1px, same as the single-pipe case; the
  **muted, non-open** row (1.5px border, §14.7) matches to ≤2px — a small, expected residual, since
  one shared axis inset (tuned to the open row's 2.5px border, the dominant and explicitly-measured
  case) cannot simultaneously be exact for a *different* border width on a muted row. Not tuned
  further: the muted row is deliberately the secondary, quieter case (§14.7's own framing), and 2px
  is not visually perceptible at the muted row's smaller scale.
- **`node --check`**: passes. **Scrum seed §13.1 checks**: re-ran all of them after this
  restructuring — segment states, clamp stage/label, F2 sentence, bottleneck/watch finding lists
  all read identically (this fix touched only layout/markup structure, no classification/rollup/
  clamp code). **Console**: zero messages/exceptions across the single-pipe, narrow-width, dark-mode
  and stacked-fixture checks.

## 4. Verification results

Run against the shipped Scrum SDLC baseline seed, per ux/21 §13.1, using a headless Chrome instance
(remote-debugging CDP driven from a small Node script, in the absence of a Playwright install in
this environment) loading `index.html` via `file://`:

1. **Per-step classification** — confirmed exact match to §10.1: `regression` and `release-gate`
   classify Bottleneck; `story-write`, `implement`, `review`, `qa-test`, `support` classify Watch;
   `ticket-board`, `ci`, `staging-deploy`, `prod-deploy`, `alerting` classify Flowing well.
2. **Stage rollup** — confirmed: Plan = Watch, Build = Watch, Test = Bottleneck, Deploy =
   Bottleneck, Operate = Watch, Not placed = Empty (no unstaged steps on this seed — DOM query
   returned exactly 6 segment states: `watch, watch, bottleneck, bottleneck, watch, empty`).
3. **Clamp** — renders over Test, labelled `"Bottleneck: Test"` — confirmed via
   `.flow-clamp-label`'s text content.
4. **F2 sentence** — confirmed verbatim: *"The longest chain through this process is 12 steps, and
   the run stops for a person 7 times along it."*
5. **Bottleneck findings list** — exactly 2 cards (`regression`, `release-gate`), each naming the
   people-count factor ("the run stops here, and 2/4 people are named on this step"). **Watch
   findings list** — exactly 5 cards (`story-write`, `implement`, `review`, `qa-test`, `support`),
   each reading "the run stops here, nothing else compounds it."
6. **Pipe width** — confirmed by inspection of the CSS (no rule sets a segment's width as a function
   of its contents; the grid template columns are fixed) and by the DOM (every `.flow-pipe-seg` in a
   given pipe shares the same `grid-template-columns` track sizing regardless of tick count).
7. **Stacking, single-pipe branch** — confirmed: the Scrum baseline alone in its `process` group
   renders one `.flow-pipe-row[data-open="true"]` and the nudge line *"This is the only variant of
   this process on file — give it the same process value as another level's document to see the
   bottleneck move."*
8. **Stacking, multi-row branch** — verified against a **temporary, in-session-only fixture**
   (never written to any seed file or committed): a second pipeline pasted in with `process: "Scrum
   SDLC"`, `level: "crawl"`, two `gate` steps both tagged `stage: "test"` — one with `people: 3`. The
   stack rendered two rows in `baseline → crawl` order, the crawl row (open) carrying the `(open)`
   badge and bold outline; the 3-person gate classified Bottleneck (wait + people ≥ 2), the other
   gate classified Watch (wait alone) — confirming the rule fires identically on a second document.
   Clicking the closed (baseline) row's background called `switchPipeline` + `setView("analysis")`
   and landed back on the Flow deepdive showing the baseline as open — confirmed via
   `document.getElementById("wfName").value` reading the baseline's name afterward. This fixture was
   discarded with the throwaway Chrome profile it lived in; it was never added to `index.html`'s
   seeded pipelines.
9. **Tick click** — clicking a tick for `regression` called `jumpToNode`, switching to the Canvas
   view and applying `.node-jump-highlight` to that node — confirmed via DOM class inspection.
10. **Console** — zero console messages and zero `Runtime.exceptionThrown` events across: initial
    page load, switching to Analysis (Flow default), switching among all four axis cards, the
    fixture paste/import, both stacked-row and tick clicks, and the dark-mode/narrow-viewport checks
    below.
11. **Dark mode** — confirmed via `Emulation.setEmulatedMedia({ features: [{ name:
    "prefers-color-scheme", value: "dark" }] })`: the Bottleneck segment's computed
    `background-color` read the dark-mode `--bad-bg` value (`rgb(46, 30, 29)`), confirming the CSS
    correctly resolves through the existing dark-mode custom-property block with no separate dark
    rule needed.
12. **Narrow viewport** — `Emulation.setDeviceMetricsOverride` did not reliably change
    `window.innerWidth` in this headless setup (a known limitation of driving Chrome via raw CDP
    without a full Playwright/Puppeteer harness), so verification fell back to forcing
    `#analysisView`'s own width to 320px directly and confirming the pipe's own container
    (`.flow-pipe-outer`) scrolls internally (`stack.scrollWidth (520) > outer.clientWidth (280)`,
    `overflowsWithinOuter: true`) rather than stretching the page — the deviation in §3 item 1 is
    what makes this hold. A small (~85px) residual overflow on `#analysisView` itself at 320px comes
    from other, pre-existing Analysis content (header text, stat cards) not introduced by this
    change, and is outside this build's scope — the app makes no general mobile-responsiveness claim
    elsewhere either.

`node --check` on the extracted `<script>` block passed with no errors, both before and after this
change.

## 5. Docs reconciled

- **`AGENTS.md`** → Analysis view bullet: the `analysisAxis` default sentence now says `"flow"`, not
  `"cost"`, and describes the side effect for stacked-row clicks; the old placeholder Flow paragraph
  is replaced with a full description of the shipped pipe, the stricter rule, the clamp, stacking,
  and the findings order, naming every new function. The `RATE_MISMATCH_RATIO`-absence line's
  parenthetical now says "once BL-012c's F3 ships" rather than "once BL-012c ships" (BL-012c is now
  partially shipped).
- **`backlog.md`** → BL-012c's status line updated: F2 shipped, F3 explicitly still deferred,
  pointing at this decision and decision 47. BL-013's status line updated: the colour-overlay ask
  (point 2/3) shipped in a scoped, structural form on the Analysis deepdive, not on the canvas and
  not as literal cycle time; point 1 (the three named cycle-time segments) remains fully open and
  explicitly not authorized by this entry.

## 6. What this does not authorize

Same closing list as decision 47 §8, unchanged by the build: no new schema field, no format bump, no
persisted state; no colour anywhere else on the page beyond decision 47 §2's scoped grant; no F3
build; no change to the axis strip's fixed order; no second graph renderer or per-edge bezier
drawing; no width variation, ever; no new interaction primitive for stacked rows; no lesser-tier
marker replacing the clamp when nothing is Bottleneck.

---

*Build record. Written by `data` after shipping ux/21/decision 47 at Kimmo's direction, 2026-09-26.*
