# 33 — Flow as a drawn run line: the path, the breaks, the barriers, the heat, the loops

> Owner: belle · Status: **approved by Kimmo 2026-10-19 (D1 to D4 all yes); slice 1 shipped per decision [71](../decisions/71-flow-run-line-shipped.md) with one placement change: the run line is the top of the Analysis page and the text sections below it start collapsed. Slice 2 (stacked levels) and slice 3 (model read) are not built.** Revised 2026-10-19 after Kimmo's reviews of the first and second drafts.
> Trigger: Kimmo, 2026-10-19: *"Flow still doesn't visibly show 'the flow' or bottlenecks. It just marks numbers
> and colored dots, but it's hard to interpret anything from those. I'd say less scientific, more visual approach."*
> First review: likes the run-line approach; is the Tools row needed; *"maybe a yellow->red color overlay where expected
> bottlenecks are on that run line"* (decides D1). Second review: *"add also a very light green on heat overlay where flow
> is good"* (§5.4).
> **Relationship to `ux/29`.** Supersedes `ux/29` in part; not a third design. 29 is left unedited; add a
> "superseded in part by 33" line to its header when you accept this.
>
> | `ux/29` section | Under 33 |
> |---|---|
> | §2 levels and item catalogue, §4 item copy and "How this was decided", §7 waiting block, §8 model slot, §9 microcopy, §13 checks | **Stand, unchanged.** |
> | §3 layout | **Replaced** by §6 below. |
> | §5 stage strip with hands-on and waiting per stage | **Not built in slice 1.** Stage is no longer drawn (§5.6). |
> | §5.4 "Other versions" line | **Replaced** by the stacked run lines (§7). |
> | D1 (Flow is strictly flow), D3 (model slot) | **Stand.** |
>
> Binding and unchanged: decision 47 §3 (Bottleneck/Watch rule, three constants), decision 22 §4.1 (no throughput
> claim from cost data), decisions 29/57 (off-flow, advisory), decision 51 (back-edges are rework), decisions
> 59/60 and `ux/26` (wait is per run, hours, feeds no flag), decision 33 (no step paired across variants).
> Mockup: `docs/design/ux/33-flow-run-line.mockup.html` (toggles: wait unset or 8 h; heat overlay on or off, covering yellow,
> red and green). **Hand-derived.** Every fact about the Scrum documents was traced by hand from `pipelines/02`, `05`,
> `10` against `classifyFlowStep`, `computeHandoffsPickups`, `findBackEdgeKeys`, `flowFanIn`, and typed into the mockup as
> data; the engine was not run. The all-agent document is invented; the 8 h wait is illustrative. **Rendering:** the
> coordinator confirmed panels 1 and 2 of the previous version render; the pale green is new and I could not open it.
> Code: none. `data` builds only §11 slice 1.

---

## Open decisions for Kimmo

**D1 is decided (Kimmo, 2026-10-19): a heat overlay on the run line, Flow only: yellow-to-red where bottlenecks are expected,
and a very light green where the work moves without a person picking it up.** Recorded in §5.3, §5.4 and §10; `data` logs it
in `decisions/` as the written exception to `ux/28` D1 and decision 47 §2. Three questions remain; saying "go" accepts all three
at my recommendation.

| # | Question | Recommendation |
|---|---|---|
| **D2 What this replaces** | The run line leads Flow. The stage strip (`ux/29` §5.1) is not built; the old stage × variant lane chart is demoted, untouched, into a collapsed "Evidence: steps and cost by stage, every version". **Stage disappears from the picture.** | **Yes.** Stage is author-set on the canvas and was never the order work moves in. It still shows in a step's tooltip and item. |
| **D3 Gap length = the wait** | When `pickupWaitHours` is set, each break is drawn that long (4 units per hour, minimum 4, capped at 80, label always the true value) and the columns after it move right. Unset: a fixed break. | **Yes.** It turns "7 pickups" into something you can see. Cost: one footer caveat (§9); the wait also deepens a flagged step's glow (§5.3), flagged in §13. |
| **D4 (from `ux/29` D4)** | Say why each pickup was counted, by reason class, without quoting any field. | **Yes**, unchanged. A break is drawn per pickup, so Trial-A's 12 (roles that differ by a suffix) would show as 12 gaps for one person. |

Decided without asking: **two rows (People, Automated), tools as small round dots** (§3); the longest chain as the heavy line;
stage not drawn; no queue or backlog icon.

---

## 1. What is wrong, in Kimmo's terms

`ux/29`'s head and items are text, its stage strip is boxes with numbers, the shipped lane chart is dots and euro bars. Nothing
*moves*: you cannot see a path, where it hands to a person, or where it piles up. Dot colours restated identity the lane already gave.

## 2. What a reader must see without reading a number

| Question | Mark | Derived from |
|---|---|---|
| **(a) The path, trigger to output** | Steps in order, left to right, joined by lines; the **longest chain is the heavy line**. Two rows make the path dip into the People row and come back. | `rankNodes()`, `longestChainMembership()` |
| **(b) Where it changes hands to a person and waits** | A **break**: the line stops, a hatched gap with two end caps, then resumes into the person's step. Wait set: the gap is that long and labelled (`8 h`). | new `pickupEdges` (§10) |
| **(c) Where it piles up / converges** | A **yellow-to-red glow** behind the line around the step (§5.3) plus the colourless marks that stay: Alert is biggest, filled, heavy-ringed with a **barrier** in front; Attention a heavy ring. People named: dots under the step. | `classifyFlowStep()` unchanged |
| **(c2) Where it runs clear** | A **very light green band** behind connections that need no person to pick the work up and touch no flagged step (§5.4). | pickup edges + the same classifier |
| **(d) Rework loops** | A dashed line leaving the step, dropping below the rows, running back and rising into the earlier step with an arrowhead, `↺ rework`. | `flowBackEdges()` |
| **(e) Off to the side** | **Off flow:** a shelf under the rows, dashed, no connections. **Advisory:** a small dashed step the line reaches and does not leave. | `isOffFlow()`, `isAdvisory()` |

Numbers are secondary labels: hands-on time under each person's step, the wait over each gap, people dots. The rest is the
head's one dim line, as in `ux/29`.

## 3. Why these marks, and what I rejected

- **Two rows, People and Automated.** The rows exist to answer *does a person pick this up*. Agent to tool is machine to
  machine: not a handover. Three rows made the line zig-zag between Agents and Tools for nothing and cost about 70 units of
  height. **Agent vs tool is kept by shape and hue:** a **square** is an agent (violet) or a person (amber), a **round dot** is
  a tool (teal, smaller). A tool is still a station because tools get flagged (L3's CI step; the all-agent Alert is a tool) and
  need a tooltip and a click; "ticks on the line" cannot carry that. **Pickup breaks are unchanged**: still the gap before a
  step in the People row, drawn from the same edges, so as legible as before.
- **A barrier and a glow, not a queue.** A stack of dots would say "work piles up here"; the tool cannot know that (decision 22
  §4.1). The barrier says what the wiring says. Glow is labelled **"expected bottleneck, from the wiring"**; never "queue",
  "backlog", "slow".
- **Green says "no flag here", not "this is good".** Absence of a structural flag is all the tool can see (§5.4). It is pale and
  quiet so it never competes with red, and it carries no word like "efficient", "fast" or "healthy".
- **Gap length is the author's number.** Only the gap you typed stretches. Steps never get wider for minutes or euros.
- **Hue is for identity (actor type) and for heat.** Heat is the only status hue.
- **No frequency.** A loop or escalation branch is drawn as if it runs every time.
- Grounding for rows and gaps: §14.

## 4. The layout algorithm (crawl-buildable, no library)

A pure function `flowLayoutOf(nodes, conns, opts) -> layout` (no globals, no free text) and a string builder
`flowSvgHtml(layout)`. **The mockup's script is a working version of steps 1 to 9 and of the heat and green rules (§5.3, §5.4);
port it.** Units are SVG viewBox units; the SVG scales to its container.

1. **Which nodes.** *Live* = every node not `offFlow`. *Edges* = `flowEdges()`. *Back-edges* = `flowBackEdges()`. *Shelf* =
   `offFlow: true` nodes (edges to them not drawn). An unconnected live node sits at column 0 with no line.
2. **Rank.** `relaxRanks(live, forwardEdges)` (what `rankNodes()` does): longest path, back-edges excluded. Column = rank.
3. **Chain.** `longestChainMembership()`. A forward edge is on the **heavy line** when both ends are chain members and the rank
   step is exactly 1 (reproduces `longestChainPath()`'s route on all three Scrum files).
4. **Row.** `gate`, `augmented` -> People. `agent`, `tool` -> Automated. A trigger takes the row of its first target (document
   order), default Automated. An **output** sits in a thin gutter above the rows.
5. **Sub-rows.** Two live steps with the same (row, rank) stack vertically, 40 units apart, **longest-chain step first**.
6. **Column x.** `x[0] = x0`; `x[r] = x[r-1] + pitch + gapBefore[r]`, `gapBefore[r]` = break length when a pickup edge lands on a
   step of rank `r`. Break length: wait unset -> 22; else `clamp(4 x hours, 4, 80)`. **0 h is a 4-unit break, not omitted.**
7. **Connections**, under the steps. Forward: out of the right of the source, one rounded elbow just before the target, in at the
   left. A **pickup edge** ends in the break (6 solid, the gap, solid to the step). Edges into an Alert step end at its barrier.
   Edges **into an output** leave sideways, rise to the gutter and run right. **Loops** leave the source's right side, drop to a
   track below the rows (shortest nearest), run back and rise into the target's bottom. The edge into an advisory step has no break.
8. **Shelf.** Below the loop tracks, one slot per off-flow step, document order.
9. **Overlay**, drawn after the row bands and before connections: **green first, then glows**, so red always sits on top.
10. **Known limit.** A connection that skips columns is drawn behind any step it passes; hovering or focusing a step lights its
    own connections and fades the rest (§8). Do not add routing in crawl.
11. **Width.** `width:100%`, never scaled below 0.8 of natural width; below that the container scrolls sideways (native
    `overflow-x:auto`; no drag-to-pan, no zoom, no minimap). The items list is the full-fidelity version of a 40-step document.
    That is the nearest this gets to the pan/zoom non-goal; say if it should never scroll.

Sizes (full / compact stack): square 22 / 14, Attention 28 / 18, Alert 36 / 24; **tool dot 14 / 9, Attention 22 / 14, Alert 30 /
20**; advisory and shelf 19 / 12; pitch 50 / 42; row heights 92 (People, 40 when empty) / 68 and 34 / 28; gutter 34 / 18; loop
track 14 / 9; glow ry 46 / 24; green band 24 / 13 thick, blur 3 / 2.

## 5. The marks, exactly

### 5.1 A step
| State | Look |
|---|---|
| Nothing flagged | Tinted shape (`--type-*-bg`), 1.6 border in the actor hue. |
| **Attention** | Same tint, **2.6 ink border**, larger, **yellow glow**. |
| **Alert** | **Solid actor hue**, **3.4 ink ring**, largest, a 4-wide **barrier** 8 units in front, **red glow**. |
| Off flow (shelf) / advisory | Surface fill, **dashed** actor-hue border, smaller; advisory captioned "holds nothing up". **No glow.** |
| Shape | Person and agent: rounded **square**. Tool: **round dot**. Augmented: square, left half filled (not in the mockup documents). |
| Trigger / output | Small hollow circle `start`; double ring `done`. No actor hue. |

Level survives greyscale in three steps (thin, heavy ring, heavy ring + fill + barrier), so the overlay is redundant by design.

### 5.2 Labels (full size only)
- Labelled when Alert, Attention, or in the People row: the title, 13 characters a line, 2 lines, ellipsis, bold for Alert, with a
  surface-colour halo (also keeps text legible over a glow). Full title in the tooltip and items.
- *Changed 2026-12-16 (Kimmo: an unnamed box tells the reader nothing):* every other step in the Automated row is labelled too,
  smaller (9.5) and dim, sized to the room to the nearest step in its row (6 to 13 characters a line), so people's steps and
  flagged steps still lead. Off-flow steps keep their shelf label; advisory steps keep "holds nothing up". Test:
  `designer/tests/runline/run.mjs`.
- Under a People step: people dots (2 to 4) or `×N`, then hands-on minutes per person (`ux/29` §4.2). Over a gap, only when a
  wait is set and above 0: `8 h`.

### 5.3 Yellow to red: expected bottleneck (D1)
A soft elliptical glow behind the line, centred on each Attention or Alert step, `rx` ≈ 0.95 pitch plus half the break in front of
it (so it covers the wait), `ry` = the row height. Two shared radial gradients, yellow and red; each step blends them by its heat
`h` (yellow opacity `0.8 x (1-h)`, red `0.8 x h`). No colour is computed in JS, so dark mode works from tokens alone.

**Heat value, structural inputs only. Never cost, minutes, seats or euros.**

```
raw    = 0.1 x (feeders - 1) + 0.1 x (min(people, 5) - 1)       // feeders = distinct sources into the step, a loop-back counts (flowFanIn)
         + (wait set ? min(0.15, pickups_into_step x hours / 100) : 0)
Alert:     h = 0.60 + min(0.40, raw)        // orange to red
Attention: h = 0.15 + min(0.30, raw)        // yellow to amber
```
- **Which steps glow is the classifier's answer** (decision 47 §3, untouched); `raw` only picks the shade inside the class. It
  never moves a step between Attention and Alert and never reorders the items.
- **The wait deepens a shade by at most 0.15 and changes no level, ring, barrier or order.** See §13 on decisions 59/60.
- **Worked values** (hand-derived): L0 regression 0.70, release go/no-go 0.90, each Attention step 0.15 (+0.08 at 8 h for one
  pickup). L2 release gate 0.80, `implement` 0.25. L3 prod-escalation 0.70 (0.85 at 8 h), `spec-write` and `ci` 0.25. All-agent
  dedupe 0.80.
- **Label, always:** *"Glow: expected bottleneck, from the wiring (yellow on watch, red where several steps converge or several
  people). Not a measured queue."* Tooltips: *"Alert, expected bottleneck (from the wiring): ..."*.

### 5.4 Very light green: moves without a person picking it up (Kimmo, second review)
**Definition, graph only.** A forward connection `a -> b` gets the green band when **all** of these hold:
1. it is **not a pickup edge** (`pickupEdges`, so no person picks the work up at `b`; this includes person-to-person edges where
   the role text is identical, the "same person" case), and
2. **neither end is Attention or Alert** (`classifyFlowStep` returns nothing for both; a trigger counts as unflagged), and
3. **neither end is advisory**, and `b` is **not an output** (the output bus is drawn in the gutter), and the edge is not a loop-back.

Reading it per stretch: consecutive green connections merge into one continuous band, so a run of automated (or same-person)
steps between two pickups or two flagged steps reads as one pale stretch. Where a flagged step or a person's pickup sits, the band
stops. It is a **property of the connection, not a status of a step**: it sets no level, adds nothing to a count or the gist,
reorders no item and appears in no tooltip as a verdict.

- **Look.** Band centred on the connection (centre of one step to centre of the next, following the same elbow), 24 / 13 units thick
  with a small blur, `--heat-green` at group opacity .34. The yellow/red glows reach 0.8, so red dominates by construction; green
  is drawn first, glows over it.
- **Label, always:** *"Pale green: moves without a person picking it up (from the wiring)."* Never "efficient", "fast", "healthy",
  "good flow", "smooth" (decision 22 §4.1: no throughput claim). It cannot know a CI run takes six hours; the footer says so.
- **Why not "no wait"?** A tool step can run for hours and the tool cannot see it. The claim is only that no *person* has to pick
  it up, which is exactly what a pickup edge counts.
- **Without colour:** green carries nothing the heavy line, the absence of breaks and the unflagged rings do not already show. It is
  there to make the quiet stretches visible, not to add information.
- **Does L3 read greener than L0?** Yes, by hand-count (connections drawn green of connections in the flow, loops included in the
  denominator): **L0 2 of 14** (CI to staging, deploy to alerting), **L2 8 of 22**, **L3 12 of 26** (a continuous stretch from the
  merge queue to the incident fix, plus test-write to ticket board to implement). The mockup computes and prints these.

### 5.5 The legend
One wrapping line under the drawing, drawn with the same marks: square · dot · Attention ring · Alert barrier · the glow sentence
(§5.3) · the pale-green sentence (§5.4) · pickup gap · loop · heavy line · shelf.

### 5.6 Not drawn, deliberately
Stage (tooltip and items only), cost, seats, per-iteration count, risk marks, tool identity, any wait attributed to one step.

### 5.7 Colour tokens, scope and the repo exception
- **Tokens to add (the only new colours): `--heat-yellow`, `--heat-red`, `--heat-green`.** Light `#F2C230` / `#E2432F` /
  `#7ED3A0`; dark `#D9A91F` / `#E5604F` / `#4FB27F`. **Add all three to both dark blocks** in `index.html` (the
  `prefers-color-scheme` block and the manual-theme block; the product keeps the dark values in two places). Dark values are dimmer
  so overlays do not glare on `#181C25`. Contrast of labels over a glow was reasoned from the values, not measured.
- **Scope: Flow only. Risks stays hue-free**, Cost and Compare carry none. Risks' levels state harms and unexamined areas, a hue
  there would rank harms (decision 26 §6.2: no score, no ramp), and its Alert is not a quantity that deepens. Flow's overlay encodes
  structure the classifier already computes. The repo exception to write: *"Flow's run line draws a yellow-to-red glow behind
  Attention and Alert steps (deepening with feeders, people and, if set, the wait) and a very light green band behind connections
  that need no person to pick the work up and touch no flagged step. It is the only status hue on the Analysis page. Risks, Cost and
  Compare carry none. Neither colour is read from cost, and neither sets a level."*
- **Not the coloured pipe revived** (`ux/21`, decisions 47/48): no stage rollup, no clamp naming a "most-flagged stage", no width
  statement. Per step and per connection, with a colourless fallback.

## 6. Section layout, top to bottom

```
▸ Flow  ▲ Alert — Expected bottleneck: {step} (+1 more) · 2 alerts · 5 attention · 56 h waiting per run   (gist)
 status head: badge + headline, counts, chain sentence + "Show the chain", dim pickups line, waiting block  (ux/29 §3.2)
 THE RUN LINE (full width, about 280 units tall)
   PEOPLE     ·start·──▒▒──[■]────[■]──▒▒──[■]  ...  ▒▒──[■]──▶ done      people row (tinted band)
   AUTOMATED   (■ agents, ● tools; pale green stretches, glows behind flagged steps)   automated row
   ┄┄┄ ↺ rework ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄                    loop tracks
   ON THEIR OWN CLOCK  [▢] [▢] [▢] ...                                       shelf
 legend (one wrapping line)
 Alert / Attention / Nothing flagged items, flow order             (ux/29 §4, unchanged)
 Other versions of this process: stacked run lines                 (slice 2, §7)
 Model read · not part of the status                               (slice 3, ux/29 §8)
 ▸ Evidence: steps and cost by stage, every version                (the old lane chart, untouched)
 ▸ How this section is read                                        (ux/29 §9 footer + §9 below)
```
The head stays above the drawing, as in the mockup. If the drawing starts too far down on a laptop screen, moving head lines 3 to 5
under it is a one-line change; I did not make that call for you.

## 7. Comparing levels: stacked run lines (slice 2)

In "Other versions of this process": one **compact** run line per member of the group, ordered by `sortVariantsByLevel()`, capped at 4.
Mockup panel 2 shows L0, L2, L3.

- **Same scale in every row** (one pitch per column, one unit per hour; all rows share the widest viewBox width).
- **Left cell:** level label (`variantLabel(p)`), `{P} pickups`, `{W} waiting` when set, "the run stops for a person {n}× along the
  longest chain". Click calls `switchPipeline(id)` then `setView("analysis")`.
- Compact rows keep rings, barriers, breaks, **glows and green**; no labels, hands-on or wait text (tooltips only). The stack reads as
  three silhouettes: how far the path dips into the People row, how often it breaks to get there, where it is hot, how much is pale green.
- **Rows are never joined or aligned by step** (decision 33). Each row is laid out by pure functions over that pipeline's own
  `{nodes, conns, pickupWaitHours}`, never the workspace globals.

| (hand-derived, §12) | L0 baseline | L2 walk | L3 run |
|---|---|---|---|
| Steps in the People row | 7 | 5 | 3 |
| Stops for a person **along the longest chain** | 7 | 4 | 2 |
| Pickups, **all connections** | 7 | 5 | 5 |
| Loops back | 0 | 1 | 2 |
| Connections drawn pale green | 2 of 14 | 8 of 22 | 12 of 26 |
| At 8 h: waiting / hands-on / efficiency | 56 h / 24.7 h / 31% | 40 h / 7.9 h / 17% | 40 h / 2.1 h / 5% |

You expected fewer human breaks in the run. **That holds on the heavy line (7, 4, 2) and not in the total (7, 5, 5):** at L3 the
person-breaks moved onto escalation and issue-report branches, and the factory owner's step is the Alert. The picture shows it
because a break on the heavy line and one on a side branch look different. Whether that is a better design is not the tool's call.

## 8. Interaction and accessibility (read-only)

- **Hover / focus a step:** its own connections go full strength, the rest fade to 20%. Delegated `mouseover`/`focusin` handlers
  bound once on `#analysisSections` (the section is rebuilt as a string each render). Stations carry `data-id`, connections
  `data-f`/`data-t`. The green and glow groups are not connections and do not fade.
- **Click a step:** `jumpToNode(id)` (open row) or `switchPipeline` then `jumpToNode` (another row), as `nodeLink()` does.
- **Tooltip / aria-label per step:** title, then level and reason: *"Release go/no-go. Alert, expected bottleneck (from the wiring):
  4 people named, the run stops here for a person, on the longest chain."* Tab order: Alert, Attention and People-row steps only.
- **The SVG** is `role="img"` with an `aria-label` stating the head's counts; the head, chain list and items are the text equivalent.
  The overlay is decorative for assistive tech: everything it shows is also in the items and the counts.
- **Dark mode:** only tokens: `--surface-2` row band, `--type-*`, `--text`, `--text-dim`, and the three `--heat-*`.
- Touches **no node editing**: `renderAnalysis()` rebuilds the section; nothing calls `renderNodes()`, `persist()`, `autoLayout()`
  or pushes undo.

## 9. Copy (new strings only; everything else is `ux/29` §9)

- Head and gist headline: **`Expected bottleneck: {step}`** (was `Bottleneck at {step}`); item headlines and rule text unchanged.
- Rows: `PEOPLE` `AUTOMATED`; shelf `ON THEIR OWN CLOCK`; terminals `start`, `done`; advisory `holds nothing up`.
- Empty People row: *"No step in the flow is done by a person."* A fact, not a verdict.
- Loop: `↺ rework`; tooltip *"Rework: {from} loops back to {to}. Laps are not priced."* Break tooltip: *"A person picks the work up at
  {step}."* plus, when set, *"{h} h wait per pickup (your estimate)."*
- Footer, added to "How this section is read":

> *Top row: steps a person does. Bottom row: steps an agent or a tool does (a square is an agent, a dot is a tool). Steps run left to
> right in the order they are reached. Distance does not mean time, except the gap at each pickup, which is as long as the wait you
> set. The heavy line is the longest chain. The glow marks where the wiring makes the run stop or merge: yellow for a step on watch,
> red where several steps converge or several people are named, deeper with more of either and, if you set a wait, with more hours
> waiting into it. Pale green marks connections where no person has to pick the work up and no flagged step is involved. Both are read
> from how the steps are connected, not measured: they do not know how long a step takes or how much work is waiting, and neither reads
> cost. Connections are drawn as if they run every time, loops and escalation branches included.*

## 10. Code seams (contracts; `data` decides the shape)

- `computeHandoffsPickups()` also returns `pickupEdges: [{ from: id, to: id }]` (it already builds `pickupsList`). **Additive; counts
  unchanged; existing callers ignore it.** The only engine change.
- `flowLayoutOf(nodes, conns, { pickupWaitHours, scale })`, pure. Reads `type`, `offFlow`, `advisory`, edges, `people`,
  `manualMinutes`/`humanShare` (shared hands-on function, `ux/29` §11), the classifier and `pickupEdges`. **No title, field,
  reasoning or role text is read to place or mark anything**; a title is printed only as a label/tooltip (`escapeHtml()`). It also
  returns `clearEdges` (§5.4) and each flagged step's `heat` (§5.3).
- `flowSvgHtml(layout)` returns the SVG string. New CSS in the existing `<style>`:

```css
:root { --heat-yellow:#F2C230; --heat-red:#E2432F; --heat-green:#7ED3A0; }  /* and in BOTH dark blocks: #D9A91F / #E5604F / #4FB27F */
.analysis-sec[data-section="flow"]{ --flag:var(--text); }                  /* barrier, Alert ring, gap caps: ink */
.rl-wrap{ overflow-x:auto; }
.rl-svg{ display:block; width:100%; height:auto; font-family:inherit; }
.rl-svg g.st{ cursor:pointer; outline:none; }
.rl-svg g.st:focus-visible > :first-child{ stroke:var(--accent); stroke-width:3; }
.rl-svg.hov .edge{ opacity:.2; } .rl-svg.hov .edge.hl{ opacity:1; }
.rl-legend{ display:flex; flex-wrap:wrap; gap:6px 18px; font-size:.74rem; color:var(--text-dim); margin-top:10px; }
.stack-row{ display:grid; grid-template-columns:168px 1fr; gap:10px; align-items:center; padding:8px 0; border-top:1px solid var(--border); }
```
Reuse as-is: `.analysis-sec`, `.risk-head*`, `.st-badge`, `.risk-item*`, `.lane-switch-btn`, `.analysis-level-pill`, `nodeLink()`. The green
band uses one SVG `feGaussianBlur` filter (stdDeviation 3, userSpaceOnUse region sized to the figure). Docs to reconcile when built:
`AGENTS.md` Analysis view (add the exception sentence in §5.7), `ux/28` D1 note, decision 47 §2, and a `decisions/` entry recording D1.

## 11. Slices

**Slice 1, the smallest:** `pickupEdges`; `flowItemsOf` (levels, `ux/29` slice 1 items 1, 2, 4); `flowLayoutOf` + `flowSvgHtml` for
the **open document, full size**, with glow and green, wait unset or set (D3); legend; hover/focus/click; head, items and "Show the
chain" as in 29; old lane chart demoted into Evidence; footer; the three heat tokens. No stack, no model slot, no stage boxes.
**Slice 2:** the stack (§7). **Slice 3:** the model read (`ux/29` §8). **Later, not for `data`:** per-stage boxes in Evidence; routing
for skip connections; the cadence rule (needs your fresh instruction).

## 12. Worked examples (hand-derived; the mockup draws these)

| | L0 baseline (`02`) | L2 walk (`05`) | L3 run (`10`) |
|---|---|---|---|
| In-flow steps / off-flow | 12 / 5 | 18 / 4 | 19 / 3 |
| Longest chain, steps | 12 | 17 | 17 |
| Pickup edges (into) | story-write, implement, review, qa-test, regression, release-gate, support | story-approve, pr-review, qa-issue, release-gate, incident-decision | intent-accept, intent-query x2, prod-escalation x2 |
| Handoffs | 9 | 9 | 7 |
| Loop-backs (edge) | none | qa-issue -> implement | rework -> ci; intent-query -> spec-write |
| **Alert** (glow h, no wait) | regression 0.70, release-gate 0.90 | release-gate 0.80 | prod-escalation 0.70 |
| **Attention** (glow h) | story-write, implement, review, qa-test, support: 0.15 each | story-approve, pr-review, incident-decision 0.15; implement 0.25; + 1 rework | intent-accept 0.15; spec-write, ci, intent-query 0.25; + 2 rework |
| Green connections | ci→staging, prod-deploy→alerting (2 of 14) | 8 of 22 | 12 of 26 |
| Hands-on (min, per person) | 1,480 | 475 | 125 |

L0 agrees with `ux/29` §10.2 and decision 47 §6. L2 and L3 are new derivations. `qa-issue` and `intent-query` are off the longest chain,
so a pickup into them is a pickup but not a "stop on the chain". **All-agent panel (invented):** trigger, collectors (two agents, one
tool) fan into one dedupe tool (Alert, 3 feeders, h 0.80), a drafting agent (Attention, 2 feeders incl. the loop from the fact-checker),
an advisory lint tool, a post tool, one off-flow audit. 0 pickups, 0 handoffs, 1 loop; green only on the trigger's fan-out and
fact-check to post. The People row is empty and says so.

## 13. What I am not sure about

- **Green can be read as approval.** I kept it very pale (group opacity .34 against glows to .8), gave it no word like "good", and
  tied it to a stated, narrow fact. A stretch can still be green and slow in reality (a six-hour CI run); the footer says the tool
  cannot see that. If it reads as a grade in use, the cheapest retreat is the toggle in the mockup becoming the default off.
- **Green sits next to Attention steps, not instead of them.** A step on watch for fan-in is not "bad flow", and its neighbours'
  green is not "good flow"; the two overlays answer different questions (where the wiring forces a stop or a merge, vs. where no
  person has to pick it up). Worth watching in review.
- **The wait now touches colour.** Decisions 59/60 say the wait "feeds no flag". It still feeds none: level, ring, barrier, order and
  items are unchanged. But it can darken a glow by up to 0.15. Strict reading: set the wait term to 0 (one line in §5.3).
- **A heat gradient implies an ordering the tool did not compute.** 0.90 vs 0.70 is my formula (feeders, people, hours), not decision
  47's. It is printed in the footer and bounded to a shade inside a class, but it is a new rule and needs your yes.
- **Label legibility.** L3 at full size is about 1,120 units wide; at ~980 px that scales to 0.87, so labels render near 9 px; the 0.8
  floor then scrolls. I could not see it on a screen.
- **Skip connections pass behind steps** (§4.10); I traced the main ones by hand, not every pair.
- **Stage vanishes from the picture** (D2). A thin stage tick under each step is the cheapest way back; not added because it
  re-introduces a second axis.
- **The gap makes distance partly time** (D3); capped at 80 units, so 20 h and 40 h look alike (the label keeps the true value).
- **Hand-derived, not run.** Verify §12 against the engine before `data` treats it as the acceptance table. The green counts in
  particular are new and unchecked.

## 14. Grounding (two searches, 2026-10-19, standard mode)

- **Swimlane maps are the standard tool for showing where handoffs happen**; training material describes marking rework loops and
  waiting periods directly on the map and calls handoffs the weak links. Supports rows by actor, breaks and drawn loops.
- **Value stream maps** draw process time and wait time on one timeline, the gap between steps being the wait, and treat the largest
  queue as the first target. Supports the gap and the hands-on vs waiting pairing (already in `ux/26`). **They measure; this tool has an
  estimate and a count**, hence no queue icon and overlays labelled "from the wiring".
- Nothing found on cumulative flow diagrams, and I did not confirm any tool's exact marks. I did not search for heat-overlay
  conventions; the yellow-to-red ramp and the pale green are Kimmo's direction, not a researched pattern.

Sources:
- [Practical Process Mapping: cross-functional swim lane analysis (MRCPA)](https://www.mrcpa.org/training-certifications/lean/practical-process-mapping/)
- [Swim lane map (Minnesota Dept of Health QI toolbox)](https://www.health.mn.gov/communities/practice/resources/phqitoolbox/swimlanemap.html)
- [Insurance claims resolution swimlane template (Miro)](https://miro.com/templates/insurance-claims-resolution-swimlane-by-deanne-watt/)
- [Value stream vs process flow (Fabrico)](https://www.fabrico.io/es/blog/value-stream-vs-process-flow/)

## Smallest shippable slice I recommend

**Slice 1** (§11): the run line for the open document at full size, with the heat overlay (glow and green), `pickupEdges` as the only
engine change, under the unchanged status head and above the unchanged items. At D2 = yes, D3 = yes, D4 = yes it needs three new colour
tokens, no schema field and no format change, and touches nothing in Risks, Cost or the header stats.
