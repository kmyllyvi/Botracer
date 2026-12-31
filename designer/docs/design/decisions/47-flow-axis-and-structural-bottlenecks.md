# 47 — Flow becomes the default axis; structural bottleneck colouring, scoped colour exception

> **Status note (2026-10-19):** decision [71](71-flow-run-line-shipped.md) gives Flow a new, differently built colour exception: a yellow-to-red glow behind classifier-flagged steps and a pale green band behind connections no person picks up, on a drawn run line (not this document's pipe/stage rollup). The §3 rule and the three constants are unchanged and still the only thing that decides which steps glow.
>
> **Status note (2026-09-28): partly superseded by decision
> [49](49-analysis-overview-shipped.md).** A parallel branch replaced the four-card axis strip this
> document made Flow the default of with a one-page overview (three always-visible sections, no
> axis selection). In the merge, Kimmo kept decision 49's overview layout: the pipe visual, its
> colour exception (§2) and the axis strip (§1) described here were dropped. The structural
> Bottleneck/Watch rule (§3) and the chain/off-flow findings survive, unchanged, rendered as plain
> text inside the overview's Flow section instead of on this document's coloured pipe — see
> decision 49 §5a. This document stays as the record of that design's own reasoning; it no longer
> describes what ships.

> Owner: belle (design record) · Status: **APPROVED BY KIMMO 2026-09-26 — §1–§9 built and shipped;
> §10 is a styling addendum, also approved 2026-09-26, remaining for `data` to apply.**
> Trigger, across four rounds: *"on analysis part I want the focus on Flow, it should also have a
> visual 'pipeline' with color coding where the bottlenecks are and where the flow is good"* →
> (reviewing a reference image, `docs/design/ux/example-pipeline.jpg`) *"something like this
> example-pipeline.jpg — just that the x-axis aligns with my stages, and 3 levels
> green-yellow-red/orange"* → (reviewing the pipe draft) *"yes stricter rule"*, approving: a wait
> alone demotes to Watch; Bottleneck needs a wait plus a second structural factor; the clamp marks
> the most-flagged stage, not the leftmost; stacking ships in the same build pass → (comparing the
> shipped build to the reference again) *"bolder, closer to the visual weight of the reference"*
> (§10).
> Builds: [`ux/21-flow-pipeline-visual.md`](../ux/21-flow-pipeline-visual.md) (the rule, the pipe,
> the stacking, the copy, the build slice for `data`, and §14's styling addendum — binding,
> approved).
> Reads: [`decisions/38-analysis-axes.md`](38-analysis-axes.md) (the four axes, F1/F2/F3, decision
> 38 §10 item 3 leaving F3 open), [`decisions/40-analysis-axes-shipped.md`](40-analysis-axes-shipped.md)
> (what actually shipped), [`decisions/33-variant-lineage-and-comparison.md`](33-variant-lineage-and-comparison.md)
> §2.1 (colourless counts on ambiguous-direction figures) and its `pipelineGroupOf()`/Compare
> machinery (reused by §5 below), [`decisions/11-canvas-stage-bands.md`](11-canvas-stage-bands.md)
> (the five-stage axis this whole visual is built on), `AGENTS.md` (Analysis view, Canvas stage
> bands, Tool stack board, Compare view).
>
> This document exists because decision 38 §2.0 rule 5 and decision 33 §2.1 are binding, written
> rules elsewhere in this repo, and this feature is a **written, scoped exception** to part of
> them — the same treatment decision 16 gave its own format-bump exception (`AGENTS.md`, decision
> 16 §1.5): named explicitly, scoped explicitly, not a precedent for the next thing that wants
> colour.

---

## 1. Analysis opens on Flow, not Cost

**Decided, unchanged across every round.** `analysisAxis` (module-level, session-only,
`index.html:5726`) defaults to `"flow"` instead of `"cost"`, and resets to `"flow"` on every fresh
entry to Analysis (`setView("analysis")`) and on every pipeline switch (`loadWorkspace()`) — the
same reset triggers the current `"cost"` default already uses, only the value changes.

**Why.** Kimmo's own framing puts Flow first. The axis strip's fixed display order (Cost ·
Oversight · Flow · Gaps, decision 38 §2.0 rule 2) is unmoved — only which panel opens by default
changes.

**A useful side effect, confirmed still true after the stricter-rule revision:** because switching
to any pipeline (including a click on a stacked pipe row, `ux/21` §4.3) resets `analysisAxis` to
`"flow"`, clicking between a comparison group's variants naturally keeps landing back on the Flow
deepdive — no extra state-preservation logic needed for stacking to feel continuous.

---

## 2. The colour exception, scoped — a pipe with a rollup, not a chip strip

**Decided.** The Flow deepdive's pipe visual (`ux/21` §2) may use colour to encode its
classification, **on that visual only**:

- **Per-segment fill** — `--bad-bg` (Bottleneck), `--type-gate-bg` (Watch), `--good-bg` (Flowing
  well), plus a fourth, colourless hatch pattern for **Empty** (a stage with no on-flow work steps
  at all — never rendered as "good"). **§10.2 intensifies these three fills via `color-mix()`**
  without changing which token names which state.
- **Per-step ticks inside a segment** — the same three colours at full saturation (`--bad`,
  `--type-gate`, `--good`), so a segment's rolled-up summary colour and its individual steps' own
  colours are both visible at once, at two zoom levels, never collapsed into one number.
- **The clamp** (`ux/21` §2.7) — marking the stage with the **most** Bottleneck-classified steps
  (ties: most Watch, then leftmost) — **not** the leftmost flagged stage, revised 2026-09-26 at
  Kimmo's instruction. Never more than one clamp per pipe row; **no clamp at all** when no segment
  reaches Bottleneck (§4 below, and `ux/21` §2.7/§8 item 3). **§10.5 recolours the clamp's own beam
  neutral (`--text`) and keeps only its text label in `--bad`** — see that section for why this is
  a refinement, not a reversal, of the exception granted here.

**What stays colourless, unchanged, restated for the avoidance of doubt:**

- The **axis strip** (decision 38 §2.0 rule 5, `ux/16` §3.1) — no card gets coloured, including
  Flow's own strip card.
- **Compare view** (decision 33 §2.1) — human touchpoints, checkpoints, handoffs, off-flow counts
  stay uncoloured there; the Δ-vs-baseline row keeps its existing green/red as the one prior
  exception, unaffected by this one. **The Flow pipe's stacked rows (`ux/21` §4) are a different
  surface from the Compare table** — they reuse Compare's *interaction* pattern (switch pipeline,
  reuse the existing view) but render inside the Flow deepdive, not inside `#compareView`, and are
  exempt from Compare's own colour rule for the same reason the Flow pipe itself is: this decision's
  scope, not a relaxation of decision 33 §2.1.
- The **Oversight step × mark matrix** (decision 38 §6.3, `ux/16` §6.3) — its one reused amber
  ("kept human by decision") stays the only colour in that table.

**Why this is a narrower ask than it sounds, and why it's a genuine exception rather than a
reinterpretation:** the Cost deepdive's own step ledger has been coloured since decision 22
(`--bad` for Cost concentration, `--accent` for Cost lever, `--good` for Nothing flagged,
`index.html:1159-1174`) — so colouring a *deepdive* is not unprecedented; decision 33 §2.1 and
decision 38's rule 5 were written about the **strip**, Compare, and the **matrix**, never about a
deepdive's own content. What's new here is that Flow's classification is the first deepdive colour
that classifies **structure** rather than **cost share**, and the first to be **rolled up** (per-stage
worst-of) rather than shown per-row directly — extensions of the same "a deepdive may colour its own
content" precedent, not a new kind of exception.

**Binding going forward.** A future axis wanting colour on its own deepdive should point at this
decision and decision 22's Cost-ledger precedent, and should still write its own scoped record
rather than assuming a blanket "deepdives may use colour" rule exists. It doesn't — each grant is
per-deepdive, per-claim, recorded.

**Non-colour encoding is required alongside it, not optional.** `ux/21` §5 specifies a distinct fill
pattern for Empty, a spoken `aria-label` per tick and per segment, a separate (colourless)
critical-chain marker, the clamp's own text label, and a **worded fallback sentence** in the
findings list for the no-clamp case, so the "no bottleneck, but here's the busiest stage" fact is
never conveyed by absence-of-colour alone. **§10.4 adds a contrast halo to the tick specifically to
keep this channel legible against a more saturated fill** — an additive strengthening, not a trade.

---

## 3. Bottleneck is structural, computed from the graph, never from cost — **stricter rule, approved 2026-09-26**

**Decided, revised.** The original rule (a wait on the critical chain, alone, → Bottleneck) is
**superseded**. The approved rule, in full (`ux/21` §1.3):

> A work step (not `trigger`/`output`, not off-flow) is:
> - **Bottleneck** if `fanIn(n) >= FLOW_FANIN_BOTTLENECK` (3+ steps converge directly — a
>   bottleneck on its own, no wait required), **or** if it's on the process's longest chain **and**
>   the run stops there for a person **and** at least one more factor holds: `people(n) >=
>   FLOW_PEOPLE_WATCH` **or** `fanIn(n) >= FLOW_FANIN_WATCH`.
> - **Watch** if it falls short of Bottleneck but shows a wait on the critical chain **alone**
>   (with no compounding factor), **or** `fanIn(n) >= FLOW_FANIN_WATCH`, **or**
>   `people(n) >= FLOW_PEOPLE_WATCH`.
> - **Flowing well** otherwise.
>
> Off-flow steps are excluded entirely (decision 29 §3.1's existing rule, unchanged).

**Why the change.** The original rule couldn't discriminate a plain, uncompounded wait from a wait
that's also a coordination problem — on a fully serial pipeline (a document with no parallel
branches at all), *every* human step reads Bottleneck under the original rule, which is true but
uninformative: it tells a reader nothing they couldn't infer from "there's a human step here."
Requiring the wait to be **compounded** by a second, independent structural fact (2+ named people,
or 2+ converging inputs) picks out the subset of waits that are also doing something structurally
heavier. This is exactly Kimmo's own instinct ("yes, stricter rule"), and it is validated directly
against the flagship document: see §6, the Scrum baseline no longer reads uniformly.

**The two Watch-level constants now serve double duty** — `FLOW_FANIN_WATCH` and
`FLOW_PEOPLE_WATCH` are each a standalone Watch trigger *and* the compounding factor that escalates
a wait to Bottleneck. No new constant was needed for the escalation itself; only the *combination*
rule changed. `FLOW_FANIN_BOTTLENECK` (fan-in alone) is unchanged from the first rule and remains
an independent trigger, not requiring a wait at all.

**Inputs, exhaustively, unchanged:** `computeHandoffsPickups().pickupsInByNode` (existing), the pure
"critical chain membership" function (`ux/21` §1.2), fan-in counts over `conns` (existing,
`isOffFlow` filtered), and `config.people` (existing, gate/augmented only). **None of these read a
cost figure.** Decision 22 §4.1's prohibition is satisfied structurally, not by caveat.

**The caveat is binding, not optional copy**, printed at the pipe's own headline (decision 38 §2.0
rule 3), unchanged in substance from the previous revision — see `ux/21` §7.

**Named constants**, printed in the shared rules footer alongside `COST_CONCENTRATION_SHARE` /
`COST_LEVER_SHARE` / `GATE_MINUTES_GUARD`:

```
FLOW_FANIN_BOTTLENECK = 3
FLOW_FANIN_WATCH       = 2
FLOW_PEOPLE_WATCH       = 2
```

Values unchanged from the first rule — only how they combine changed. Both Bottlenecks on the Scrum
baseline seed come from the people-count path (`regression`: 2, `release-gate`: 4); no step on that
document trips the fan-in path at all (§6).

**F3 (declared-frequency mismatch) is explicitly not part of this decision** — see `ux/21` §9,
unchanged.

---

## 4. Clamp placement — revised 2026-09-26: most-flagged stage, not leftmost

**Decided, revised.** The clamp (`ux/21` §2.7) marks the stage with the **most** Bottleneck-
classified steps. Ties break first by **most Watch-classified steps**, then by **leftmost** stage in
canvas order (`Plan → Build → Test → Deploy → Operate → Not placed`). **If no stage contains any
Bottleneck step, no clamp renders at all** — not on the leftmost Watch stage, not as a lesser-tier
marker. The pipe's own Watch/Good/Empty colouring already carries the picture at that point; the
findings list states the busiest-Watch-stage fact in words instead (`ux/21` §8 item 3).

**Why "most flagged" rather than "leftmost flagged":** the reference image's own logic ("here is
*the* place it first breaks") made sense when Bottleneck meant "any wait on the chain" and a fully
serial document would have flagged everything from the very first human step onward — leftmost was
functionally "the start of an unbroken red run." Under the stricter rule, Bottleneck is now a rarer,
more specific claim, so "where is it worst" (most Bottleneck steps) is the more informative question
than "where does it start," and the two questions no longer coincide the way they did under the
looser rule.

---

## 5. Pipe width stays constant — no faked throughput

**Decided, unchanged, including through §10.** The reference image narrows its pipe after the
bottleneck to depict lost throughput. This document has no queue length, arrival rate, capacity or
measured wait time — narrowing the pipe, even cosmetically, would assert a quantity nothing on the
document backs, which is decision 22 §4.1's prohibition applied to geometry instead of colour.
**Width is constant across every segment, in every row, always.** The clamp and the segment colour
carry the entire claim the reference used width for — §10's bolder rendering of both makes this
even more true, not less: a thicker outline and a saturated fill are not a width change.

---

## 6. Worked result on the Scrum SDLC baseline — recomputed, reported in full

Per `ux/21` §10, computed by hand against `scrumBaselinePipeline()`:

| Stage | Rolled-up colour |
|---|---|
| Plan | **Watch (yellow)** |
| Build | **Watch (yellow)** |
| Test | **Bottleneck (red)** |
| Deploy | **Bottleneck (red)** |
| Operate | **Watch (yellow)** |

**Clamp: `Bottleneck: Test`** (tied with Deploy on 1 Bottleneck step each; Test wins on Watch-step
count, 1 vs. 0).

**2 steps classify Bottleneck** (`regression`, `release-gate`, both via the people-count escalation
— neither document step trips the fan-in path), **5 classify Watch** (`story-write`, `implement`,
`review`, `qa-test`, `support` — a wait with no compounding factor), **5 classify Flowing well**
(the five tool/automation steps).

**The one honest residual, stated plainly per Kimmo's instruction not to hide it:** no stage on this
document reaches Flowing well — every stage contains at least one human step that waits, so the best
any stage can do is Watch. **This is not a defect in the rule.** It is the accurate reading of a
`level: "baseline"` document that has, by definition, no automation yet. `ux/21` §10.4 names the
smallest change that *would* produce a green stage (removing the human step from one stage entirely,
in a future crawl/walk variant) and confirms no rule change is proposed or needed to get there — the
stacking feature (§7 below) is precisely how that progression becomes visible once such a variant
exists.

---

## 7. Stacking comparison-group members — **in scope for this build**, not deferred

**Decided.** Stacking (`ux/21` §4) ships in the **same build pass** as the single pipe, not as a
follow-up pending separate review. When the open pipeline's comparison group
(`pipelineGroupOf(p)`, decision 33) has 2 or more members, the Flow deepdive stacks one pipe per
member — order `baseline → crawl → walk → run`, capped at 4, exactly Compare's own rule — under one
shared stage axis. Fewer than 2 members: one pipe, the open pipeline, no stacking chrome.

**Why this needs no new data:** every value the stack needs (`pipelineGroupOf()`, each member's
`level`, each member's own nodes/conns for the classification in §3) already exists and is already
read by Compare. Nothing is computed differently per member than for a single open pipeline — the
stack is a loop over the same rendering function.

**Interaction, reusing two existing patterns exactly, inventing neither:**

- Clicking a non-open row's background: `switchPipeline(id)` then `setView("analysis")` — Compare's
  own column-header click sequence, verbatim.
- Clicking a tick inside any row: `switchPipeline(id)` (skipped if already open) then
  `jumpToNode(id)` — the Tool stack board's own step-link sequence, verbatim.

**Read-only, always** — no drag, no reorder, no edit, matching every other generated, read-only
surface in the product (Tool stack board, Compare, the Oversight matrix).

**Note on verification:** the Scrum SDLC baseline has no shipped crawl/walk/run sibling today, so
the stacking *code path* should be verified against a temporary test fixture, not the shipped seed
(`ux/21` §13.1 item 7) — the seed itself will render as the single-pipe branch until such a sibling
exists. **§10.7's muted-row weight applies once such a fixture exists to test it against.**

---

## 8. What this does not authorize

- No new schema field, no format bump, no persisted state — every fact classified or rolled up here
  is derived at render time from `nodes`/`conns` already in memory.
- No colour anywhere else on the page beyond §2's scoped grant.
- No F3 build (§3, last paragraph; `ux/21` §9).
- No change to the axis strip's fixed order (Cost · Oversight · Flow · Gaps) — only which panel
  opens by default (§1).
- No second graph renderer, and no per-edge bezier drawing — the pipe is a fixed six-segment grid
  on the canvas's own stage axis, not a redrawn copy of the connection graph.
- No width variation, ever (§5).
- No new interaction primitive for the stacked rows (§7) — both click behaviours are existing
  patterns, reused.
- No lesser-tier marker to replace the clamp when nothing is Bottleneck (§4) — a worded findings
  sentence carries that fact instead.
- **No new hex literals or new custom colour properties** (§10) — every value in the visual-weight
  addendum is an existing token or a `color-mix()` built from existing tokens.

---

## 9. What `data` built (§1–§9) and what remains (§10)

See `ux/21-flow-pipeline-visual.md` §13 ("Build slice for `data`") for the exhaustive list already
shipped: the eight functions, the three named constants, the CSS token list, the one-line
`analysisAxis` default change, the stacking wiring, and the eight acceptance checks against the
Scrum SDLC baseline seed (§13.1) — including the exact expected classification, stage colours, and
clamp location this decision records above (§6). **§10 below is the one remaining build item**,
styling only.

---

## 10. Visual weight — approved 2026-09-26 (styling addendum)

**Decided.** After `data` shipped §1–§9, Kimmo compared the result to `example-pipeline.jpg` again
and asked for more visual weight: a thicker, dark-outlined pipe; a more saturated, subtly striped
fill; a chunky black I-beam clamp overhanging the pipe; a bolder colour label; a quieter literal
tick axis; and a sensible way for stacked rows to carry this weight without the page turning into a
wall of colour. Full specification, exact CSS, and the WCAG contrast checklist: `ux/21` §14.

**Scope, stated plainly: styling only.** §10 changes no rule, no clamp-placement logic, no stacking
logic, and no finding's wording. Sections 1–9 above are unaffected in substance; where a value they
cite (a colour, a dimension) is superseded by §10, that section now cross-references here.

### 10.1 Zero new colours

Every value in `ux/21` §14 is either an existing token (`--bad`, `--bad-bg`, `--good`, `--good-bg`,
`--type-gate`, `--type-gate-bg`, `--text`, `--surface`, `--border`) or a `color-mix()` built from
two of them. **No new custom property, no new hex literal, anywhere.** Dark mode is inherited for
free — `color-mix()` always resolves through whichever value each token currently holds.

### 10.2 Fill intensified, not recoloured

Each state's flat `*-bg` background becomes `color-mix(in srgb, var(--state) 46%, var(--state-bg))`
— a stronger, still-token-derived fill, plus a quiet lengthwise stripe texture (`ux/21` §14.3) that
never applies to Empty. Which token names which state is unchanged (§2 above).

### 10.3 Pipe and outline

`.flow-pipe` grows from 38px to 48px tall; its outline changes from `1.5px solid var(--border)` to
`2.5px solid var(--text)` — the file's own highest-contrast-against-surface token, functioning as a
"dark outline" in light mode and a "light outline" in dark mode, the same way the reference's own
black outline reads as maximum local contrast rather than a literal colour requirement.

### 10.4 Ticks: enlarged, with a contrast halo

Ticks grow from 11px to 14px and gain a `color-mix(in srgb, var(--text) 35%, transparent)` halo
(`box-shadow`) layered **under** the existing critical-chain ring, so a tick's separation from an
now-more-saturated segment fill is guaranteed by the halo, not by the tick's own hue — this is the
mechanism `data` should verify reaches WCAG 1.4.11's 3:1 non-text contrast minimum (§10.8).

### 10.5 The clamp: neutral beam, coloured label — a refinement of §2's grant

**Superseding §2's original wording** ("one glyph and one text label, both in `--bad`"): the beam
itself is recoloured **neutral** (`var(--text)`), matching the reference's own state-agnostic black
I-beam — a locator, not a colour claim. **Only the label keeps `--bad`.** The single bar element is
turned into a real I-beam via `::before`/`::after` flanges (no new markup), sized to overhang the
pipe by roughly 15px top and bottom. This is a refinement of the colour exception granted in §2, not
a reversal of it: colour still marks the claim, it now marks it in exactly one place (the label)
instead of two (label and beam), which is a narrower use of the exception, not a wider one.

### 10.6 Axis: quieter baseline, a literal tick per label

The per-segment top border thins from 2px to 1px (reading as one continuous hairline across
adjacent segments) and gains a small centred `::before` tick per label — closer to the reference's
own ruler-style axis, no new markup.

### 10.7 Stacked rows: open row full weight, others muted — clamp never hidden

Non-open rows share every rule above at a **lower** fill-mix percentage (46% → 22%, via one shared
`--flow-fill-mix` custom property), no stripe texture, and smaller pipe/tick/clamp dimensions.
**The clamp is never removed, hidden, or repositioned on a non-open row** — only its scale and
saturation shrink. This is deliberate: stacking exists to show the clamp moving between rows (§7),
so muting its *presence* rather than its *size* would defeat the feature. Flagged as open question 5
in `ux/21` §12 — worth Kimmo's own read once a real multi-member group exists to check it against.

### 10.8 Contrast — checked, not asserted

This decision does not hand-verify exact contrast ratios (that would be a number invented rather
than measured). It requires `data` to check, at build time, in both themes: the clamp label
(`--bad` on its `color-mix` backing chip) reaches 4.5:1; the tick halo reaches 3:1 against the most
saturated fill it can sit on (Bottleneck at 46%). If either fails, the fix is adjusting that one
`color-mix()` ratio — never a hardcoded hex, never removing the channel.

---

*Design decision record. Recorded by `belle` at Kimmo's direction; approved 2026-09-26 (§1–§9) and
2026-09-26 (§10, same day, following review of the shipped build). Nothing here or in `ux/21`
authorizes editing `index.html` by any agent other than `data`.*
