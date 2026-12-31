# 21 — Flow's real deepdive: the pipe, on the canvas's own stages

> Owner: belle · Status: **APPROVED BY KIMMO 2026-09-26 — built.** §14 is a **styling addendum,
> approved 2026-09-26**, written after `data` shipped §1–§13 and Kimmo asked for more visual
> weight against the reference. §1–§13 (the rule, the layout, stacking) are unchanged by §14 —
> it is CSS only.
>
> **History of this file, so a reader doesn't have to reconstruct it from diffs:**
> 1. First draft: a rank-ordered chip strip, one chip per node, no stage axis.
> 2. Revised same day after Kimmo pointed at a reference image
>    (`docs/design/ux/example-pipeline.jpg`) and asked for a literal pipe on his canvas stages,
>    three colour levels, and (recommended) stacked comparison rows.
> 3. Revised again same day after Kimmo approved the pipe shape but asked for a **stricter
>    bottleneck rule** and a **different clamp-placement rule** (§1.3, §2.7), and moved stacking
>    from "recommended, open question" to **in scope for this build**. `data` shipped this version.
> 4. **This version — §14 added**, after Kimmo compared the shipped result to the reference again
>    and asked for it bolder: thicker pipe, stronger fill, a chunky I-beam, a bolder label, a
>    quieter tick axis. Styling only — no rule, clamp-placement, or stacking logic changes.
>
> Trigger, verbatim, across the four rounds: *"on analysis part I want the focus on Flow, it
> should also have a visual 'pipeline' with color coding where the bottlenecks are and where the
> flow is good"* → *"something like this example-pipeline.jpg — just that the x-axis aligns with
> my stages, and 3 levels green-yellow-red/orange"* → *"yes stricter rule"* → (comparing the
> shipped build to the reference again) *"bolder, closer to the visual weight of the reference."*
>
> Reads: [`decisions/38-analysis-axes.md`](../decisions/38-analysis-axes.md) §2.3/§3 (F1/F2/F3),
> [`decisions/40-analysis-axes-shipped.md`](../decisions/40-analysis-axes-shipped.md) (what shipped:
> strip card + placeholder only), [`ux/16-analysis-axes.md`](16-analysis-axes.md) §7 (the
> placeholder this spec replaces), [`decisions/29-off-flow-steps.md`](../decisions/29-off-flow-steps.md)
> (off-flow exclusion), [`decisions/11-canvas-stage-bands.md`](../decisions/11-canvas-stage-bands.md)
> / [`decisions/33-variant-lineage-and-comparison.md`](../decisions/33-variant-lineage-and-comparison.md)
> (the group/`pipelineGroupOf()`/Compare machinery this spec's stacking reuses),
> [`decisions/47-flow-axis-and-structural-bottlenecks.md`](../decisions/47-flow-axis-and-structural-bottlenecks.md)
> (this spec's own binding decisions, updated alongside it), `AGENTS.md` (Analysis view, Canvas
> stage bands, Tool stack board, Compare view, Node types).

---

## 0. What changed in each revision

**Round 1 → Round 2** (chip strip → pipe): replaced rank-ordered chips with stage-ordered pipe
segments on the canvas's own five `STAGES`; rolled the per-step classification up to each segment
by worst-step-wins; added a clamp+label at the bottleneck; refused to narrow the pipe (no faked
throughput); proposed stacking one pipe per comparison-group member.

**Round 2 → Round 3** (stricter rule, clamp placement, stacking in scope):

1. A wait on the longest chain, alone, is now Watch, not Bottleneck. Bottleneck now needs the wait
   **plus** a second structural factor (headcount or convergence) — see §1.3. High fan-in (3+)
   alone still qualifies as Bottleneck on its own, unchanged.
2. The clamp now marks the stage with the most Bottleneck-classified steps, not the leftmost
   flagged stage — ties broken by Watch-count, then by leftmost. If no stage has a Bottleneck step,
   there is no clamp (§2.7).
3. Stacking (§4) moved into scope for this build, not a recommendation pending a follow-up
   decision.
4. The Scrum baseline worked example (§10) was fully recomputed under the new rule.

**Round 3 → Round 4** (this version — §14, visual weight only): the shipped pipe read thinner and
quieter than the reference. §14 specifies a bolder pipe (thicker, dark-outlined, more saturated
fill, a subtle stripe texture), a real solid I-beam clamp (neutral colour, chunky, overhanging top
and bottom), a bolder label, a quieter literal tick axis, and a two-tier weight for stacked rows
(open row full weight, other rows muted) — all from existing tokens, all with contrast checked, no
change to §1–§13's rule, clamp-placement logic, or stacking behaviour.

---

## 1. The rule: structural Bottleneck / Watch / Flowing well

**Every signal below is already on the document.** No new schema field, no arithmetic that touches
`manualMinutes`, `api`, `rate`, or any other cost input.

### 1.1 Inputs

| Signal | Source | What it means structurally |
|---|---|---|
| **Pickup** | `computeHandoffsPickups().pickupsInByNode[id] > 0` (existing) | the run stops here until a person picks it up |
| **Critical chain membership** | new pure function, §1.2 | this step sits on *some* longest path from a trigger to an output |
| **Fan-in** | count of distinct flow-edge sources into this node (existing `conns`, `isOffFlow`-filtered) | several other steps' outputs must all arrive before this one can start |
| **People** | `config.people` (gate/augmented only, existing) | more than one named person is on this step |

None of these read a cost figure. Decision 22 §4.1's prohibition (never synthesise a throughput
claim from cost data) is satisfied by construction.

### 1.2 Critical chain membership

`rankNodes()` (`index.html:1962`) already computes **forward rank**: longest path from any source
to a node, over given edges. This spec adds its mirror, **backward rank** (longest path from a node
to a sink, over the reversed edge list, same bounded-relaxation algorithm). A node sits on **at
least one** longest end-to-end path iff:

```
forwardRank[n] + backwardRank[n] === L        // L = max(forwardRank) over all nodes
```

Both ranks are computed over flow edges only — the same `isOffFlow` filter
`computeHandoffsPickups()` already applies (decision 29 §3.1). Cycles: bounded to `list.length`
passes, the same tolerance `rankNodes()` already ships. Named function:
`longestChainMembership(nodes, conns)` → `{ [nodeId]: boolean }`, pure, no mutation.

### 1.3 Per-step classification, first-match-wins — **the stricter rule, approved 2026-09-26**

Applied to every step where `isWorkType(n.type) && !isOffFlow(n)`. `trigger`/`output` are never
classified.

```
FLOW_FANIN_BOTTLENECK = 3   // 3+ steps converge directly on this one — a bottleneck on its own,
                             // no wait required
FLOW_FANIN_WATCH       = 2   // 2+ steps converge — a lesser convergence signal by itself, and
                             // (combined with a wait on the chain) enough to escalate to Bottleneck
FLOW_PEOPLE_WATCH       = 2   // 2+ people named on the step — a lesser coordination signal by
                             // itself, and (combined with a wait on the chain) enough to escalate
                             // to Bottleneck
```

1. **Bottleneck** if:
   - `fanIn(n) >= FLOW_FANIN_BOTTLENECK` (convergence alone is enough — unchanged from the first
     rule), **or**
   - `onCriticalChain(n)` **and** `pickupsInByNode[n.id] > 0` **and**
     (`people(n) >= FLOW_PEOPLE_WATCH` **or** `fanIn(n) >= FLOW_FANIN_WATCH`) — a wait on the
     chain, **compounded** by a second structural factor.
2. **Watch** if not Bottleneck, and:
   - `onCriticalChain(n)` **and** `pickupsInByNode[n.id] > 0` (a wait on the chain, **alone**),
     **or**
   - `fanIn(n) >= FLOW_FANIN_WATCH`, **or**
   - `people(n) >= FLOW_PEOPLE_WATCH`.
3. **Flowing well**: everything else.

**Why this is stricter, and why Kimmo's own instinct was right.** Under the first rule (chain +
wait alone → Bottleneck), *every* human step on a fully serial pipeline reads Bottleneck, because a
purely sequential chain makes "wait on the chain" true for every gate/augmented step with a pickup —
the rule couldn't discriminate a genuinely compounded wait from an ordinary one. Requiring a second,
independent structural factor (a named headcount of 2+, or an actual convergence of 2+ upstream
steps) narrows Bottleneck to the wait points that are *also* doing something structurally heavier —
coordinating more than one person, or synchronizing more than one upstream branch. A wait that's
"just" a wait, with nothing else going on, now reads Watch: still worth naming, not worth alarming
over. **The two named constants each serve double duty** — `FLOW_FANIN_WATCH` and
`FLOW_PEOPLE_WATCH` are each a Watch trigger on their own *and* the compounding factor that escalates
a wait to Bottleneck — no new constant is needed for the escalation itself.

`FLOW_FANIN_BOTTLENECK` (fan-in alone) is unchanged and stays an *independent* trigger — a step
three-plus others converge directly on is a synchronization point regardless of whether it also
waits for a person, and regardless of whether it sits on the single longest chain at all.

### 1.4 Rolling the per-step state up to a stage segment

The pipe has one segment per canvas stage (§2). A segment's fill state is the **worst state among
its own on-flow work steps**, worst-wins, same enumeration:

```
stageState(stageId) =
  "bottleneck"  if any on-flow work step with config.stage === stageId is Bottleneck
  "watch"       else if any such step is Watch
  "good"        else if at least one such step exists (all Flowing well)
  "empty"       if no on-flow work step carries this stage at all
```

**This is a rollup, not a new claim** — a `max` over the same three-value (plus Empty) enumeration
§1.3 already computes per step, the same "aggregate an existing per-row category" pattern the Cost
axis's own strip-card headroom sum already uses. **"Empty" stays its own, colourless, hatch-patterned
state** — a stage with zero on-flow work steps is not "Flowing well by default" (§2.2).

**Individual steps are not hidden by the rollup.** Inside a segment, each on-flow work step renders
as a small tick in its own, un-rolled-up colour, ordered left-to-right by `rankNodes()` (ties by
`y`) — a reader can always see which step inside a flagged segment is the actual flagged one.

---

## 2. The visual: a pipe on the canvas's own five stages

### 2.1 Layout

One horizontal pipe, six segments left to right: **Plan · Build · Test · Deploy · Operate · Not
placed**, the first five in the canvas's own fixed `STAGES` order, the sixth reserved for on-flow
work steps carrying no `config.stage`. **All six segments are equal width** — the x-axis is
categorical, not a step-count histogram; a stage with one step and a stage with four look the same
size, matching the reference's own evenly-spaced tick marks. A gap and dashed divider separate "Not
placed" from the five real stages, since it isn't a place on the canvas's stage axis.

```
┌─────────┬─────────┬─────────┬─────────┬─────────┐   ┊ ┌─────────┐
│  PLAN   │  BUILD   │  TEST   │ DEPLOY  │ OPERATE │   ┊ │ Not     │
│  ○      │  ○●●     │  ○○●▲   │  ▲○     │  ○●     │   ┊ │ placed  │
└─────────┴─────────┴─────────┴─────────┴─────────┘   ┊ └─────────┘
                          ▲
                          I  bottleneck: test
                          I
 PLAN      BUILD      TEST      DEPLOY     OPERATE          —
```

(○ = Flowing well, ● = Watch, ▲ = Bottleneck, standing in for coloured ticks, §2.3; shown here in
the shape the Scrum baseline actually produces under the new rule — see §10. §14 changes the *visual
weight* of exactly this drawing, not its layout.)

### 2.2 Segment fill

```css
.flow-pipe{ display:grid; grid-template-columns:repeat(5,1fr) 14px minmax(90px,120px); height:38px; border-radius:8px; overflow:visible; border:1.5px solid var(--border); }
.flow-pipe-seg{ position:relative; display:flex; align-items:center; justify-content:center; gap:3px; border-right:1px solid var(--surface); }
.flow-pipe-seg:nth-child(5){ border-right:none; }
.flow-pipe-gap{ border-right:1.5px dashed var(--border); }
.flow-pipe-seg[data-state="bottleneck"]{ background:var(--bad-bg); }
.flow-pipe-seg[data-state="watch"]{ background:var(--type-gate-bg); }
.flow-pipe-seg[data-state="good"]{ background:var(--good-bg); }
.flow-pipe-seg[data-state="empty"]{
  background-image:repeating-linear-gradient(45deg, var(--border) 0 4px, transparent 4px 8px);
}
.flow-pipe-seg.notplaced{ border-radius:0 8px 8px 0; border:1.5px solid var(--border); border-left:none; }
```

Every colour is an existing token (`--bad-bg`, `--type-gate-bg`, `--good-bg`, `--border`) already
defined for both light and dark mode at `index.html:105-176`. Zero new custom properties.
**§14.2 replaces the three flat `*-bg` fills above with a stronger `color-mix()` blend** — the
layout, grid, and border-radius rules here are otherwise unchanged.

### 2.3 Step ticks inside a segment

```css
.flow-tick{
  width:11px; height:11px; border-radius:50%; border:1.5px solid var(--surface);
  cursor:pointer; padding:0; font-size:0;
}
.flow-tick[data-flow="bottleneck"]{ background:var(--bad); }
.flow-tick[data-flow="watch"]{ background:var(--type-gate); }
.flow-tick[data-flow="good"]{ background:var(--good); }
.flow-tick[data-chain="1"]{ box-shadow:0 0 0 2px var(--text); }         /* critical-chain marker, §5 */
```

Each tick is a `<button>`, click-to-jump (§6), `aria-label` naming the step and its state in words.
Ticks within one segment are ordered by `rankNodes()` (forward rank), ties by `y`. **§14.4 enlarges
the tick and adds a contrast halo** on top of this base rule.

### 2.4 The shared stage axis

One label row, shared by every pipe in the deepdive (a single pipeline, or a whole stacked group,
§4):

```html
<div class="flow-stage-axis">
  <span>Plan</span><span>Build</span><span>Test</span><span>Deploy</span><span>Operate</span>
  <span class="flow-axis-gap"></span><span class="flow-axis-notplaced">Not placed</span>
</div>
```

```css
.flow-stage-axis{ display:grid; grid-template-columns:repeat(5,1fr) 14px minmax(90px,120px); margin-top:6px; }
.flow-stage-axis span{
  text-align:center; font-size:.66rem; font-weight:600; text-transform:uppercase; letter-spacing:.04em;
  color:var(--text-dim); border-top:2px solid var(--border); padding-top:4px;
}
.flow-axis-notplaced{ font-weight:400; font-style:italic; text-transform:none; letter-spacing:0; }
```

Rendered **once**, under every pipe row when stacked (§4) — identical grid column tracks across
rows and the axis line everything up without per-row repetition. **§14.6 quiets this into a thin
baseline with a discrete literal tick per label**, closer to the reference's own ruler-like axis.

### 2.5 Unstaged on-flow steps: the trailing "Not placed" segment

An on-flow work step with no `config.stage` is **never dropped**. It renders as a tick inside the
"Not placed" segment, ordered the same way (`rankNodes()`), classified by the same rule (§1.3), and
rolled into that segment's own fill state (§1.4) exactly like a real stage — reusing the same rule
`stageIndexOf()`/`autoLayout()` already apply elsewhere (an unstaged node sorts after `operate`,
never vanishes).

**Off-flow steps are a different case and stay out of the pipe entirely** (§2.6) — an unstaged
*on-flow* step is a documentation gap; an off-flow step is a deliberate structural fact. Conflating
the two would blur decision 29's distinction.

### 2.6 Off-flow steps: the existing second row, aligned to the same axis

Off-flow steps render in a separate, neutral, unconnected row beneath the pipe, positioned **by
their own `config.stage`** under the same shared grid columns, never coloured, never counted:

```html
<div class="flow-offflow-row">
  <p class="flow-offflow-label">Runs on its own cadence — excluded from flow:</p>
  <div class="flow-offflow-grid"><!-- one neutral chip per off-flow step, under its own stage --></div>
</div>
```

An off-flow step with no stage lands in the same trailing slot, still neutral, still unconnected.
Omitted entirely when the pipeline has zero off-flow steps.

### 2.7 The clamp: marking the bottleneck — placement rule revised 2026-09-26

**The clamp marks the stage with the most Bottleneck-classified steps** — not the leftmost flagged
stage (the first pipe draft's rule, superseded). Ties are broken, in order:

1. **Most Watch-classified steps** (a stage tied on Bottleneck count but carrying more secondary
   signal is the more heavily flagged one overall).
2. **Leftmost** in `Plan → Build → Test → Deploy → Operate → Not placed` order (a stable,
   deterministic final tie-break, never arbitrary).

**Exactly one clamp per pipe row, and only when at least one segment is Bottleneck.** The pipe's own
colours already show every flagged segment; the clamp answers "where is it worst," not "where does
it start."

**If no segment is Bottleneck** (every segment Watch, Good, or Empty): **no clamp renders at all** —
no beam, no label, nothing overlaid on the pipe. The pipe's own Watch/Good/Empty colouring already
carries the full picture at that point, and inventing a lesser marker (an amber "almost-clamp")
would imply a second tier of alarm this spec doesn't want to introduce. Instead, the findings list
(§8) states the fact in words, worded as a lesser claim, never borrowing "bottleneck" language:
*"No stage reaches Bottleneck. {Stage} carries the most Watch signal ({n} steps)."*

**The clamp's own geometry and colour are fully specified in §14.5**, which supersedes this
section's earlier icon/label sketch (a thin single bar, both bar and label coloured `--bad`) with a
chunkier, real I-beam whose *beam* is neutral (`--text`) and whose *label* stays coloured (`--bad`)
— the shipped-build refinement Kimmo asked for.

---

## 3. Pipe width: constant, always — no faked throughput

**Unchanged, including by §14.** Width does not vary anywhere, on any segment, in any row. This
document has no queue length, arrival rate, capacity, or measured wait time. Narrowing the pipe,
even cosmetically, would assert a quantity nothing on the document backs — decision 22 §4.1's
prohibition, applied to geometry instead of colour. The segment fill colour (§2.2/§14.2, §1.4) and
the clamp (§2.7/§14.5) do the entire job the reference's taper did. Stated as its own line in the
deepdive's caveat (§7): *"This pipe never changes width. A narrower pipe would claim less
throughput escapes past the bottleneck — a number this document cannot compute."*

---

## 4. Stacking group members — **in scope for this build, not a future decision**

### 4.1 What ships

**When the open pipeline's comparison group (`pipelineGroupOf(p)`, decision 33) has 2 or more
members, the Flow deepdive stacks one pipe per member**, order `baseline → crawl → walk → run`, same
as Compare, capped at **4**, same as Compare, with the same quiet "+N more" line when the group
exceeds that, under **one shared stage axis** (§2.4). **The open pipeline's row is visually marked**
— a bold border and a small `(open)` label.

**When the group has fewer than 2 members**: exactly one pipe row, the open pipeline — today's base
case, no stacking chrome. One optional quiet line: *"This is the only variant of this process on
file — give it the same `process` value as another level's document to see the bottleneck move."*

### 4.2 Why this needs no new data

Every input (`pipelineGroupOf()`, each member's `level`, each member's own nodes/conns for the
classification in §1) already exists and is already read by Compare. Nothing is computed
differently per member than for a single open pipeline — the stack is a loop over the same
rendering function once per group member.

### 4.3 Read-only, and the interaction contract

- **A stacked row is never draggable, editable, or reorderable.** Order is fixed (`LEVELS` order),
  same as Compare.
- **Clicking a non-open row's background** (not a specific tick) calls `switchPipeline(id)` then
  `setView("analysis")` — the exact two-call sequence Compare's own column-header click already
  uses. Because `analysisAxis` now defaults to `"flow"` on every pipeline switch (decision 47 §1),
  this naturally lands the reader back on this same Flow deepdive, now showing the row they clicked
  as the open pipeline.
- **Clicking a specific tick** (in any row, open or not) calls `switchPipeline(id)` first only if
  that row isn't already open, then `jumpToNode(id)` — the exact "switch, then jump, skip the switch
  if already open" pattern the Tool stack board's own step links already use. No new interaction
  primitive is introduced anywhere in this spec.

### 4.4 Layout when stacked

```html
<div class="flow-pipe-stack">
  <div class="flow-pipe-row" data-open="true">
    <span class="flow-pipe-row-label">Crawl <span class="flow-pipe-open-badge">open</span></span>
    <div class="flow-pipe"><!-- §2 --></div>
  </div>
  <div class="flow-pipe-row" data-open="false">
    <span class="flow-pipe-row-label">Baseline</span>
    <div class="flow-pipe"><!-- §2, this member's own data --></div>
  </div>
  <!-- up to 4 rows total -->
  <div class="flow-stage-axis"><!-- §2.4, rendered once, shared --></div>
  <p class="flow-stack-more">+1 more variant of this process not shown here — see Compare.</p>
</div>
```

Each row's label is the pipeline's own `level` (title-cased; blank/unrecognised level renders the
pipeline's name instead, same fallback Compare already uses). **§14.7 gives the open row (`[data-
open="true"]`) full visual weight and every other row a deliberately muted weight** — same states,
same clamp logic, quieter rendering.

---

## 5. Non-colour encoding

Colour is never the only signal, on any segment or tick:

1. **Segment state has a fill pattern distinct per state**, not colour alone: solid tint for
   Bottleneck/Watch/Flowing, a diagonal hatch for Empty — a colourblind reader distinguishes
   "nothing here" from every coloured state by pattern alone.
2. **Each tick carries its own `aria-label`** stating the step's name and state in words.
3. **Critical-chain membership is a separate, non-colour channel** (an inset ring on the tick,
   §2.3) — present on Bottleneck, Watch, or Flowing-well ticks alike.
4. **The clamp's text label** (`"Bottleneck: {Stage}"`) states the claim in words at the exact spot
   the colour is making it. **When there's no clamp, the "most-Watch" fact is stated in the findings
   list in words** (§2.7's fallback), never conveyed by colour alone.

**§14 strengthens, and never removes, any of the four channels above** — see §14.9.

---

## 6. Interactions

Every tick is a `<button>`, click-to-jump via `jumpToNode()` (`index.html:5707`, unchanged) — same
mechanism every ledger row, finding card and oversight-matrix row already uses. Off-flow chips are
equally clickable. Stacked-row interactions are §4.3. No drag, no reordering, no editing anywhere in
this deepdive.

---

## 7. Deepdive layout, full

```html
<div class="deepdive-panel" data-axis="flow">
  <div class="deepdive-head">
    <h3>Flow</h3>
    <p class="deepdive-caveat">Structure only — computed from who feeds whom, who waits, and how
      many people are named on a step. Not a measured wait time, elapsed time or critical-path
      duration. This pipe never changes width: a narrower pipe would claim less throughput escapes
      past the bottleneck, a number this document cannot compute. See "Time as a second value
      axis" in the parking lot for what a real time axis would need.</p>
  </div>

  <div class="flow-pipe-stack" id="flowPipeStack"><!-- §2, or §4 when stacked --></div>

  <div class="flow-legend" id="flowLegend"><!-- three states + empty + chain marker, in words --></div>

  <div class="analysis-findings" id="flowFindings"><!-- §8 --></div>
</div>
```

---

## 8. Findings below the pipe

Same `.finding-card` shape every other axis uses, ordered:

1. **F2, the chain sentence** (decision 38's F2): *"The longest chain through this process is
   **{d}** steps, and the run stops for a person **{p}** times along it."* A `<details>` lists the
   chain's steps in order, click-to-jump.
2. **The clamp's own sentence**, only when a clamp renders: *"The bottleneck is at **{Stage}** —
   {step names in that segment that are flagged Bottleneck, joined}."*
3. **The no-clamp fallback sentence**, only when no clamp renders and at least one step is Watch:
   *"No stage reaches Bottleneck. **{Stage}** carries the most Watch signal ({n} step(s))."*
4. **The Bottleneck list**, only when non-empty, one `.finding-card` per flagged step, naming which
   factor(s) fired, grouped by stage.
5. **The Watch list**, same treatment, naming which single factor fired, only when non-empty.
6. **All-clear**, when both lists are empty: plain paragraph, no card.
7. **The off-flow count restated in words**, only when non-zero.

No F3 (rate mismatch) sentence anywhere — see §9.

---

## 9. Explicitly out of scope: F3 (declared-frequency mismatch) — deferred, unchanged

Kimmo's request named "bottlenecks" and "where flow is good," answered in full by §1's structural
rule, the pipe, and the longest-chain claim (F2). It did not ask for the rate-mismatch check, and
decision 38 §10 item 3 left its approval open pending the rest of the axis being judged in use
first. Hold for a follow-up once this ships.

---

## 10. Worked example: the Scrum SDLC baseline — recomputed under the stricter rule

Same document, same base facts as before (`AGENTS.md`, decision 29: 9 handoffs, 7 pickups; all 12
on-flow work steps sit on the critical chain).

### 10.1 Per-step reclassification

| Step | Stage | Chain? | Pickup? | People | Fan-in | New state |
|---|---|---|---|---|---|---|
| `story-write` | Plan | yes | yes | 1 | 1 | **Watch** (wait alone, no second factor) |
| `ticket-board` | Build | yes | no | — | 1 | Flowing well |
| `implement` | Build | yes | yes | 1 | 1 | **Watch** |
| `review` | Build | yes | yes | 1 | 1 | **Watch** |
| `ci` | Test | yes | no | — | 1 | Flowing well |
| `staging-deploy` | Test | yes | no | — | 1 | Flowing well |
| `qa-test` | Test | yes | yes | 1 | 1 | **Watch** |
| `regression` | Test | yes | yes | **2** | 1 | **Bottleneck** (wait + people ≥ 2) |
| `release-gate` | Deploy | yes | yes | **4** | 1 | **Bottleneck** (wait + people ≥ 2) |
| `prod-deploy` | Deploy | yes | no | — | 1 | Flowing well |
| `alerting` | Operate | yes | no | — | 1 | Flowing well |
| `support` | Operate | yes | yes | 1 | 1 | **Watch** |

**No step on this document has fan-in ≥ 2** — every Bottleneck comes from the people-count
escalation; every Watch comes from an uncompounded wait.

**Result: 2 Bottleneck, 5 Watch, 5 Flowing well.**

### 10.2 Stage rollup

| Stage | Steps (state) | Rolled-up colour |
|---|---|---|
| **Plan** | `story-write` (Watch) | **Watch (yellow)** |
| **Build** | `ticket-board` (good), `implement` (Watch), `review` (Watch) | **Watch (yellow)** |
| **Test** | `ci` (good), `staging-deploy` (good), `qa-test` (Watch), `regression` (**Bottleneck**) | **Bottleneck (red)** |
| **Deploy** | `release-gate` (**Bottleneck**), `prod-deploy` (good) | **Bottleneck (red)** |
| **Operate** | `alerting` (good), `support` (Watch) | **Watch (yellow)** |
| **Not placed** | *(none — every node in this seed carries a `config.stage`)* | renders Empty/hatched |

### 10.3 Where the clamp lands

Test and Deploy tie at 1 Bottleneck step each. Test wins the tie-break on Watch-step count (1 vs.
0). **Clamp: `Bottleneck: Test`.**

### 10.4 The one honest residual, stated plainly

**No stage on this document reads Flowing well** — every stage still has at least one human step
that waits, so the best any stage can do is Watch. This is an honest reading of an unautomated
baseline, not a rule defect; no tweak is proposed or needed (full argument unchanged from round 3).

---

## 11. Edge cases

| # | Case | Behaviour |
|---|---|---|
| E1 | No edges at all | Every on-flow step reads Flowing well unless `people`/fan-in alone trips Watch/Bottleneck. No clamp renders. |
| E2 | Every work step is off-flow | All five real segments read **Empty** (hatch); the off-flow row holds everything. |
| E3 | A cycle in `conns` | `longestChainMembership()` inherits `rankNodes()`'s bounded-relaxation tolerance. Never throws. |
| E4 | `level: "baseline"` | Unaffected — Flow is a non-comparison axis. |
| E5 | A stage with zero on-flow work steps | Renders **Empty** (hatch), not Flowing well. |
| E6 | An on-flow work step with no `config.stage` | Renders as a tick in the trailing "Not placed" segment, never dropped. |
| E7 | The open pipeline's group has more than 4 members | Show `baseline → crawl → walk → run`, one quiet line naming how many more exist. |
| E8 | The open pipeline has no `process` set, or is alone in its group | One pipe row, no stacking chrome. |
| E9 | Off-flow step with connections still drawn to it | Excluded from the pipe; still renders in the off-flow row. |
| E10 | No stage anywhere reaches Bottleneck | No clamp. Findings state the most-Watch stage in words. |
| E11 | Two or more stages tie on both Bottleneck count *and* Watch count | Leftmost wins, deterministically. |

---

## 12. Open questions for Kimmo

1. **Is there a document shape where "no stage ever reaches Flowing well" would be a genuine
   problem with the rule, rather than an honest reading of an unautomated baseline?** `belle`'s
   read: no — worth Kimmo's own eyes once a real crawl/walk sibling exists, not blocking.
2. **`FLOW_FANIN_BOTTLENECK = 3` / `FLOW_FANIN_WATCH = 2` / `FLOW_PEOPLE_WATCH = 2`** — still
   untested against a real document that trips the fan-in path.
3. **Does the equal-width-segment choice read clearly once real step counts are uneven?**
4. **F3, per §9** — hold for a follow-up.
5. **§14, new**: does the muted-row weight (§14.7) read as "quieter," or does it read as "less
   important" in a way that undersells a non-open variant's own bottleneck? `belle`'s read: the
   clamp staying full-position and fully labelled on every row (only the beam's *size*, not its
   presence, is muted) should prevent that reading, but it's worth Kimmo's eyes on a real stacked
   group once one exists.

---

## 13. Build slice for `data` — exactly what to implement (§1–§13, shipped)

**Functions (new, pure, no mutation, no persistence — same posture as every existing Analysis
function):**

| Function | Signature | Purpose |
|---|---|---|
| `longestChainMembership` | `(nodes, conns) → { [id]: boolean }` | §1.2 — forward + backward rank over flow edges; `true` iff `forward[n] + backward[n] === L` |
| `flowFanIn` | `(nodeId, nodes, conns) → number` | count of distinct flow-edge sources into `nodeId` (reuse `isOffFlow` filter from `computeHandoffsPickups`) |
| `classifyFlowStep` | `(n, ctx) → "bottleneck" \| "watch" \| "good"` | §1.3's first-match-wins rule |
| `stageRollup` | `(stageId, classifiedSteps) → "bottleneck" \| "watch" \| "good" \| "empty"` | §1.4's worst-wins rollup |
| `placeClamp` | `(stageRollups) → stageId \| null` | §2.7 |
| `flowPipeHtml` | `(p) → string` | renders one pipe (§2) for a given pipeline object |
| `flowFindingsHtml` | `(rows, proc, byId) → string` | §8's finding cards |
| `flowDeepdiveHtml` | replaces existing `index.html:5920` | wires stacking (§4) via `pipelineGroupOf(p)` |

**Named constants**, `FLOW_FANIN_BOTTLENECK = 3`, `FLOW_FANIN_WATCH = 2`, `FLOW_PEOPLE_WATCH = 2`,
printed in the shared rules footer.

**`analysisAxis` default** (`index.html:5726`): `"cost"` → `"flow"`.

**Stacking**: reuse `pipelineGroupOf(p)`, `switchPipeline(id)`, `setView`, `jumpToNode(id)` exactly
as they exist today.

**This section is now historical** — `data` has shipped it (see the shipped-vs-spec fixes noted
inline in `index.html`'s own comments: the scroll wrapper `.flow-pipe-outer`, the `has-clamp`
row-padding fix, the off-flow grid row-packing fix). §14 below is the only actionable build item
remaining.

### 13.1 Acceptance checks against the Scrum SDLC baseline seed (already run by `data`)

1. Per-step classification matches §10.1.
2. Stage rollup matches §10.2.
3. Clamp renders over **Test**, labelled `"Bottleneck: Test"`.
4. F2 sentence reads *"The longest chain through this process is 12 steps, and the run stops for a
   person 7 times along it."*
5. Bottleneck findings list shows exactly 2 cards; Watch findings list shows exactly 5.
6. Pipe width is visually identical across every segment.
7. Stacking renders as the single-pipe case on the shipped seed (no sibling exists yet); verified
   separately against a temporary test fixture.
8. Console clean.

---

## 14. Visual weight — approved 2026-09-26 (styling addendum, CSS only)

**Trigger.** The shipped build (§1–§13) matched the reference's *shape* (a pipe on the five
stages, a clamp, three colours) but read thinner and quieter than the reference's own visual
weight: a thin bar, faint tints, a hairline clamp, a small label. Kimmo asked for it bolder,
closer to `docs/design/ux/example-pipeline.jpg`'s own weight: a thick outlined pipe, a saturated
striped fill, a chunky black I-beam overhanging the pipe, a bold colour label, and a quiet tick
axis.

**Scope, stated plainly: styling only.** Nothing in this section changes the classification rule
(§1), the stage rollup (§1.4), the clamp-placement algorithm (§2.7), the stacking logic (§4), the
interaction contract (§6), or any finding's wording (§8). Every value below is either an existing
token or a `color-mix()` built from existing tokens — **zero new hex literals, zero new custom
colour properties** — so dark mode is inherited automatically: `color-mix()` always resolves
through whichever `--bad`/`--good`/`--type-gate`/`--surface`/`--text`/`--border` value is active
for the current theme.

### 14.1 Pipe height and outline

```css
.flow-pipe{
  height:48px;                              /* was 38px */
  border:2.5px solid var(--text);           /* was 1.5px solid var(--border) */
}
```

`var(--text)` is near-black in light mode and near-white in dark mode — in both cases it's the
file's own highest-contrast-against-surface token, giving the pipe a genuinely dark (or, in dark
mode, genuinely bright) outline the way the reference's black outline reads against its white
page, rather than forcing one literal colour into a theme it wasn't tuned for. `border-radius`
(8px / notplaced's 0 8px 8px 0) is unchanged.

### 14.2 Stage fill — stronger, still token-derived

Replace each state's flat `*-bg` background with a `color-mix()` blend toward the full-saturation
token, driven by one shared custom property so muted stacked rows (§14.7) can reuse the same three
rules at a lower mix:

```css
.flow-pipe-seg{ --flow-fill-mix: 46%; }
.flow-pipe-seg[data-state="bottleneck"]{ background:color-mix(in srgb, var(--bad) var(--flow-fill-mix), var(--bad-bg)); }
.flow-pipe-seg[data-state="watch"]{ background:color-mix(in srgb, var(--type-gate) var(--flow-fill-mix), var(--type-gate-bg)); }
.flow-pipe-seg[data-state="good"]{ background:color-mix(in srgb, var(--good) var(--flow-fill-mix), var(--good-bg)); }
```

46% roughly doubles the perceived saturation of the shipped `*-bg`-only fill in both themes while
staying clearly one step lighter than the full-saturation tick colour that sits on top of it
(§14.4) — the segment must always read as the *background* a tick sits on, never compete with it.
**Empty** keeps its existing colourless diagonal hatch (`--border`) untouched — it must never look
like a weaker Good, with or without the new saturation.

### 14.3 Stripe texture — added, lengthwise, quiet

The reference's fill isn't flat; thin lengthwise striations read as "something flowing." Layer a
second background-image on top of the state fill, thin bands running the length of the pipe
(parallel to flow, stacked along the pipe's height) — deliberately **not** diagonal, so it's never
confused with Empty's 45° hatch:

```css
.flow-pipe-seg[data-state]:not([data-state="empty"]){
  background-image: repeating-linear-gradient(
    180deg,
    transparent 0 7px,
    color-mix(in srgb, var(--surface) 28%, transparent) 7px 8px
  );
}
```

`color-mix(..., transparent)` makes this a translucency effect riding on top of whichever state
colour and theme are active — never a hardcoded overlay colour, and legible against both the
bottleneck-red and the flowing-green fill alike since it lightens rather than recolours.

### 14.4 Step ticks on a saturated fill

```css
.flow-tick{
  width:14px; height:14px;                  /* was 11px */
  --flow-tick-halo: 0 0 0 1px color-mix(in srgb, var(--text) 35%, transparent);
  box-shadow:var(--flow-tick-halo);
  border:1.5px solid var(--surface);        /* unchanged — the existing "hole punch" ring */
}
.flow-tick[data-chain="1"]{
  box-shadow:var(--flow-tick-halo), 0 0 0 3px var(--text);   /* halo + chain ring, layered */
}
```

The **halo**, not the tick's own hue, is what guarantees separation from a now-more-saturated
segment: a dark/light hairline (`color-mix` of `--text`) sits just outside the existing white/dark
`--surface` ring regardless of exactly how saturated that particular state's fill lands in either
theme — this is the rule doing the WCAG 1.4.11 non-text-contrast work (§14.9), not the tick's fill
colour. The critical-chain ring is layered **outside** the halo (a second box-shadow value in the
same property, comma-separated) rather than replacing it, so a chain tick keeps both signals at
once.

### 14.5 The I-beam clamp — a real solid shape, neutral beam, coloured label

Two changes, achieved with **zero new markup** (pure CSS on the shipped `.flow-clamp-bar` element
via pseudo-elements):

```css
.flow-clamp{
  top:-14px; height:92px;                   /* was top:-8px; height:72px */
}
.flow-clamp-bar{
  position:relative;
  width:6px; height:64px;                   /* was width:3px; height:54px */
  background:var(--text);                   /* was var(--bad) — the beam is now neutral, like the reference's black beam */
  border-radius:1px;
}
.flow-clamp-bar::before, .flow-clamp-bar::after{
  content:""; position:absolute; left:50%; transform:translateX(-50%);
  width:22px; height:7px; background:var(--text); border-radius:1px;
}
.flow-clamp-bar::before{ top:0; }
.flow-clamp-bar::after{ bottom:0; }
.flow-clamp-label{
  font-size:.72rem; font-weight:800; letter-spacing:.01em;
  color:var(--bad);                         /* label stays the colour-carrying element */
  background:color-mix(in srgb, var(--surface) 90%, transparent);
  padding:1px 6px; border-radius:3px; white-space:nowrap;
}
```

- **The beam is now neutral** (`var(--text)`) — matching the reference's own black I-beam, which
  is state-agnostic (a locator, not a colour claim). **The label alone carries the Bottleneck
  colour** (`var(--bad)`) — this supersedes decision 47 §2's original "one glyph and one text
  label, both in `--bad`"; the icon now reads as "there is a clamp here" (neutral), and the claim
  itself lives in the label's colour and words. Recorded as a superseding refinement in decision 47
  §14, not a silent change.
- **`::before`/`::after` turn the existing single bar into a real I-beam** (top and bottom flanges,
  22px wide, 7px thick) with no HTML template change — `data` edits CSS only.
- **Geometry**: a 64px stem with 7px flanges top and bottom gives a ~78px beam against a 48px pipe
  — roughly **15px overhanging above and below** the pipe's own edges, comfortably reading as
  "sticks out past the pipe on both sides" the way the reference's beam is visibly taller than its
  own (thin) pipe. `.flow-clamp`'s own `top:-14px`/`height:92px` reserves enough room for the beam
  plus the label beneath it without either being clipped.
- **`.flow-pipe-row.has-clamp` padding must grow to match**: the shipped `padding:12px 0 34px`
  should become **`padding:18px 0 46px`** — enough top clearance for the beam's new overhang and
  enough bottom clearance for the taller beam plus the (now bolder) label, following the same
  reasoning the shipped fix already documents inline (`index.html`'s own comment on why this
  padding exists — reserved room on the row itself, never relying on the scroll container).
- **Exactly one clamp per pipe row, only when at least one segment is Bottleneck** — unchanged from
  §2.7.

### 14.6 Axis tick style — quiet, literal ticks under a thin baseline

```css
.flow-stage-axis span{
  border-top:1px solid var(--border);       /* was 2px — a quieter baseline */
  position:relative; padding-top:8px;       /* was 4px, to make room for the tick below */
}
.flow-stage-axis span::before{
  content:""; position:absolute; top:-1px; left:50%; transform:translateX(-50%);
  width:1.5px; height:6px; background:var(--text-dim);
}
```

The five adjacent 1px top borders read as one continuous hairline (edge-to-edge, since the
segments are adjacent grid cells), with one small centred tick per label rising from it — closer
to the reference's own ruler-style baseline than the shipped build's thicker per-segment divider,
and built entirely from the existing grid with one added pseudo-element, no new markup.

### 14.7 Stacked rows: open row full weight, other rows muted

**Full weight only on the open row.** Every non-open row keeps the same states, the same clamp
placement, and the same non-colour encodings, but renders quieter — smaller and less saturated,
never less present:

```css
.flow-pipe-row[data-open="false"] .flow-pipe-seg{ --flow-fill-mix: 22%; }              /* halved from §14.2's 46% */
.flow-pipe-row[data-open="false"] .flow-pipe-seg[data-state]:not([data-state="empty"]){ background-image:none; }  /* no stripe, §14.3 */
.flow-pipe-row[data-open="false"] .flow-pipe{ height:36px; border-width:1.5px; }        /* thinner than the open row's 48px/2.5px */
.flow-pipe-row[data-open="false"] .flow-tick{ width:11px; height:11px; }
.flow-pipe-row[data-open="false"] .flow-clamp{ top:-10px; height:66px; }
.flow-pipe-row[data-open="false"] .flow-clamp-bar{ width:4px; height:44px; }
.flow-pipe-row[data-open="false"] .flow-clamp-bar::before,
.flow-pipe-row[data-open="false"] .flow-clamp-bar::after{ width:15px; height:5px; }
.flow-pipe-row[data-open="false"] .flow-clamp-label{ font-size:.64rem; padding:1px 4px; }
```

**The clamp itself is never removed, hidden, or displaced on a non-open row** — a smaller, thinner
beam still renders wherever that member's own worst stage is, with its own full label text, because
the whole point of stacking (§4) is watching the clamp move between rows; muting it away on every
row but one would defeat the feature it exists to demonstrate. What's muted is *saturation and
scale* (fill mix, stripe presence, pipe/beam/tick dimensions), never *presence, position, or
wording* — see open question 5 (§12) for the one risk this trade-off carries.

### 14.8 Narrow width

Unchanged: `.flow-pipe-outer{ overflow-x:auto }` / `.flow-pipe-stack{ min-width:520px }` already
make the pipe (and now its taller, chunkier clamp) scroll inside its own box below that width.
None of §14.1–14.7 add anything wider than the existing grid's own column tracks — the pipe's
height and the clamp's overhang both grow *vertically*, which the row's own `has-clamp` padding
(§14.5) already accounts for, not the scroll container. No change to `.flow-pipe-outer` or the
`520px` minimum is needed.

### 14.9 Contrast and non-colour encoding — carried over, one item to verify at build time

- **Every non-colour channel from §5 survives, several strengthened**: the Empty hatch is
  untouched; the tick's critical-chain ring is now layered outside a new contrast halo rather than
  being the tick's only ring (§14.4); the clamp's label text is unchanged in *wording*, only in
  size/weight; the no-clamp findings sentence (§2.7) is untouched.
- **Width still never varies by content or state** (§3) — nothing in §14 touches any width rule
  that depends on a segment's state or step count.
- **Contrast check `data` should run at build time** (the same "measured, not read off the code"
  discipline decision 40's own verification used — this spec does not hand-verify exact hex
  contrast ratios, and says so plainly rather than asserting a number it hasn't measured):
  1. `.flow-clamp-label`'s text colour (`var(--bad)`) against its own backing chip
     (`color-mix(in srgb, var(--surface) 90%, transparent)`) should reach **4.5:1** in both themes.
  2. The tick halo (`color-mix(in srgb, var(--text) 35%, transparent)`) against the most saturated
     segment fill it can appear on (Bottleneck, at `--flow-fill-mix: 46%`) should reach **3:1** in
     both themes (WCAG 1.4.11, non-text UI component contrast).
  3. If either check fails in one theme, adjust that one rule's `color-mix()` percentage — never
     fall back to a hardcoded hex, and never trade the halo/ring encoding away to fix a contrast
     gap (fix the ratio, keep the channel).

---

## Report back

- **Files**: this spec (`docs/design/ux/21-flow-pipeline-visual.md`), the mockup
  (`docs/design/ux/21-flow-pipeline-visual.mockup.html`, now showing §14's weight on the Scrum
  seed), and the decision record
  (`docs/design/decisions/47-flow-axis-and-structural-bottlenecks.md`) — all **approved by Kimmo
  2026-09-26**, §1–§13 already shipped, §14 the remaining build item.
- **§14, the values in one place**: pipe `48px` tall, `2.5px solid var(--text)` outline; segment
  fill `color-mix(in srgb, var(--state) 46%, var(--state-bg))` plus a quiet lengthwise stripe;
  ticks `14px` with a `color-mix(var(--text) 35%)` contrast halo layered under the existing
  critical-chain ring; the clamp beam turned into a real I-beam via `::before`/`::after` flanges on
  the existing bar element, recoloured neutral (`var(--text)`), ~15px overhang top and bottom,
  label kept at `var(--bad)`, bolder (`.72rem`/800 weight); the stage axis quieted to a `1px`
  baseline with a small literal tick per label; stacked non-open rows muted via a shared
  `--flow-fill-mix` custom property (46% → 22%) plus smaller pipe/tick/clamp dimensions, clamp
  never hidden.
- **No rule, clamp-placement, or stacking-logic change** — §14 is CSS only, verified against the
  same Scrum baseline numbers §10 already establishes.
- **Remaining risk**: the muted stacked-row weight (open question 5, §12) — worth Kimmo's own eyes
  on a real multi-member group once one exists, since none ships today.
