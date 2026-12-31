# 71 — Flow run line shipped (ux/33 slice 1)

Date: 2026-10-19. Built from: [ux/33](../ux/33-flow-run-line.md) (belle), approved by Kimmo the same day: the run-line
approach, two rows (People / Automated, tools as dots), the heat overlay (D1) and "yes" to D2, D3, D4. Also
[ux/29](../ux/29-flow-status-redesign.md) §2–§4, §7, §9 (items, head, waiting block, footer), which 33 leaves standing.

## Placement change from Kimmo (overrides ux/33 §6)
*"Make this the TOP view on analysis page — this flow map should be visible by default — the text below should be
collapsed."* So: `#analysisRunLine` is the **first child of the Analysis page**, above the Re-analyse row, the header stat
row and the sections, outside every `<details>`. **All three top-level sections (Flow, Cost, Risks) now start
collapsed**, each keeping its one-line gist in the `<summary>`. This **reverses decision 49 §5a/§5.5** ("start open").
Nested details are unchanged (collapsed).

## Written exception (D1): heat is the only status hue on Analysis
Flow's run line draws a yellow-to-red glow behind Attention and Alert steps (deepening with feeders, people and, if set,
the wait) and a very light green band behind connections that need no person to pick the work up and touch no flagged
step. Risks, Cost and Compare carry none. Neither colour is read from cost, and neither sets a level. This is a scoped
exception to `ux/28` D1 and to decision 47 §2's retirement of colour; it is not the coloured pipe revived (no stage rollup,
no clamp). Level still reads without colour (ring weight, size, barrier). Tokens `--heat-yellow`/`--heat-red`/`--heat-green`
added to all three theme blocks (light, `prefers-color-scheme` dark, manual dark).

## Shipped
- `computeHandoffsPickups()` returns `pickupEdges: [{ from, to, reason }]` (additive; counts unchanged). `reason`
  (`trigger | tool-or-agent | role`) is the D4 class; no role text is read into any output.
- `handsOnMinutesOf(n)`: the one hands-on function; `analyzeProcessOf()`'s reducer now calls it (same figure).
- `flowItemsOf()` (pure wrapper over the unchanged classifier): items `bottleneck` (Alert), `watch` and `rework`
  (Attention), `flow-ok` (Nothing flagged), flow order, counts line, time line (hands-on, waiting into it), "How this was
  decided" with the pickups-counted list (D4), and the status head (badge, "Expected bottleneck: {step}", counts, chain
  with "Show the chain", dim pickups/handoffs/loops/own-clock/advisory line, the existing wait card or "Waiting: not
  estimated.", coverage line). Gist rewritten (status word first).
- `flowLayoutOf()` (pure) + `flowSvgHtml()` + legend: two rows, ranks by `relaxRanks` over forward flow edges, heavy
  longest chain, hatched break per pickup edge (D3: 4 units/hour, min 4, cap 80, true hours in the label; 22 when unset),
  loops below the rows, off-flow shelf, advisory dashed, glow and green per ux/33 §5.3/§5.4. Hover/focus lights a step's
  own connections; click/Enter calls `jumpToNode()`. Delegated handlers bound once on `#analysisRunLine`.
- D2: the old stage x variant lane chart (untouched) sits in Flow's collapsed "Evidence: steps and cost by stage, every
  version"; the stage strip is not built. `flowFindingsHtml()` and its cards ("Flowing well" line included) are removed.
  Footer "How this section is read" prints `FLOW_FANIN_BOTTLENECK`/`FLOW_FANIN_WATCH`/`FLOW_PEOPLE_WATCH`.

## Judgment calls
- SVG floor is **0.74** of natural width (spec 0.8): at 0.8 the L2/L3 documents scroll sideways in the page's 920 px column
  and the output (the end of the run) sits off screen. Upscaling is capped at 1.1x so narrow documents do not balloon.
- A break is drawn once per target when two pickups land on one step (the wait label was printing twice, "88hh").
- The right margin was widened (+64 units) so the last column's label and the output are not clipped; the shelf starts
  24 units right of x0 so its caption does not touch the first dashed step.
- The panel has its own short heading ("How the work moves") and the same gist as the Flow summary.
- Counts on the Attention line include rework items, matching ux/33 §12 (L2 = 4 steps + 1 rework = 5).

## Figures checked against the engine (ux/33 §12/§13), no mismatch in the engine
Seed (L0), `05` (L2), `10` (L3), no wait and at 8 h: Alerts/Attention/Nothing flagged, glow heat values (incl. 0.85 for
`prod-escalation` at 8 h), pickups 7/5/5, handoffs 9/9/7, loops 0/1/2, chain 12/17/17 with 7/4/2 stops, own-clock 5/4/3,
People-row steps 7/5/3, green **2 of 14 / 8 of 22 / 12 of 26**, waiting/hands-on/efficiency 56 h/24.7 h/31%, 40 h/7.9 h/17%,
40 h/2.1 h/5%. All as hand-derived. Two reading notes, not mismatches: the green denominator is *all* flow connections
including loop-backs (the spec's "loops included"), and the People-row count excludes a trigger the layout drops into that
row. Bottleneck/Watch id sets and chain figures are identical to the removed `flowFindingsHtml()` on every
document tested (the seed plus nine `pipelines` JSON files, including the cyclic Trial-A ones).

## Deferred
Slice 2 (stacked run lines in "Other versions": `flowLayoutOf` already takes `opts.S` and a pipeline's own nodes/conns, so
a compact scale is the missing part), slice 3 (Flow model read), per-stage boxes in Evidence, routing for skip connections,
the cadence rule, a heat on/off toggle (ux/33 §13's cheapest retreat if green reads as a grade).

## Known limits
Adjacent flagged People steps can collide labels (dense one-person flows: Trial-A baseline). Connections that skip a
column pass behind a step (ux/33 §4.10). The wait deepens a glow by at most 0.15 and changes no level, ring, barrier or order
(ux/33 §13: set the wait term to 0 for a strict reading of decisions 59/60).

## Drift reconciled
AGENTS.md Analysis view: page order, "starts collapsed", Flow findings replaced by items + run line, `pickupEdges`,
`handsOnMinutesOf`, wait card placement, the colour exception. `ux/29` header, `ux/33` status, `ux/28` D1 note, decision 47
status note. Decision 49 §5a's "start open" is superseded here (49 itself left unedited).

## Verified
`node --check` on the extracted script. jsdom harness (outside the repo) over the seed, `05`, `10` and every other
pipelines file: run line is the first child of the page; all three sections collapsed, no `open` anywhere in
`#analysisSections`; header stat row, Cost and Risks HTML byte-identical to before (apart from `open`); no NaN/undefined
in any SVG; workspace and `localStorage` unchanged by rendering; a marker string in `fields`/`reasoning`/`purpose` never
appears in Flow output; a title with markup is escaped; hover/focus/click/Enter behave; re-render does not stack handlers
(bound once). Visual check: headless Chrome screenshots of the rendered page (light and dark, seed, L3 at 8 h, Trial-A).
