# 38 — Analysis on more than one axis: cost, coverage, flow, completeness

> Owner: hal · Status: **APPROVED IN PART, 2026-09-18 (Kimmo).** Slices 1 and 2 are approved to
> build; slice 3 is deferred, not rejected. §10 answers are recorded in §0 below. Next: `belle`
> (page shape, `ux/16`, including the §10 item 1 naming pass), then `data` — **slices 1 and 2
> only.** Nothing here authorizes slice 3, any new schema field, or anything in §5's
> "explicitly not now" list.
> Date: 2026-09-18 · approved 2026-09-18
> **Amended 2026-10-06 by [decision 59](59-handover-wait-estimates.md) §6 (approved by Kimmo), built
> per [decision 60](60-pickup-wait-shipped.md):** the "no wait time on the document" lines in §1,
> §2.3, §2.5, §3 and §5 now read "no *measured* or per-step wait". One optional top-level
> `pickupWaitHours` (an author's average per pickup) is on the document; `waitMinutes` stays
> refused as a per-step field.
> Trigger: Kimmo, 2026-09-18: *"need to think about deeper about analysis. Cost is often not the
> main driver but 'is it good', 'where should we improve', are we missing something AND can we make
> it FASTER / so where are the bottlenecks — so the first level analysis should be done on multiple
> axis. maybe an overview of different value-points and then a deepdive to each"*, and
> *"yes HAL should really think this hard from core product value offer perspective."*
>
> Reads: [`decisions/22-baseline-documents-and-honest-categories.md`](22-baseline-documents-and-honest-categories.md)
> §4.1 (the claim prohibition), §4.2 (the four categories), §6.2 (the honest-author penalty), §9 ·
> [`decisions/26-risk-marks-per-step.md`](26-risk-marks-per-step.md) §1.4 (never infer), §3.2 (the
> orthogonality prohibition), §3.3 (what reporting *is* permitted), §6.2 (no scalar) ·
> [`decisions/29-off-flow-steps.md`](29-off-flow-steps.md) §4 (touchpoints ≠ handoffs) ·
> [`decisions/33-variant-lineage-and-comparison.md`](33-variant-lineage-and-comparison.md) §2.1 (no
> colour on ambiguous-direction counts) · [`product/pipeline-analysis.md`](../product/pipeline-analysis.md)
> §2.3, §2.5, §2.8, §10 · `product/parking-lot.md` → "Time as a second
> value axis" · `backlog.md` → BL-010 · `AGENTS.md` (crawl guardrail,
> Analysis view, Node types).

---

## 0. Kimmo's answers to §10 (recorded 2026-09-18)

Collected directly from Kimmo, one question at a time, after the proposal was read back to him.
Recorded verbatim in effect; the reasoning in each row is his choice, not an argument added here.

| §10 | Question | Answer |
|---|---|---|
| 1 | The axis names | **`belle` takes a naming pass before anything is built** — HAL's recommendation, accepted as the default. The two contested names (*Coverage* vs. BL-010's "assurance", *Completeness* reading as a grade) are hers to resolve in `ux/16`. |
| 2 | May a Cost lever row display the step's risk marks? | **Yes — show them.** HAL's recommendation. Note the consequence HAL did not flag: the Cost lever legend still reads *"the document has no throughput, quality or risk data to say whether it should move"*, written before BL-008a shipped risk marks. That line needs revisiting as part of this. |
| 3 | Does F3 (declared rate mismatch) ship? | **Deferred — decide after slices 1–2 are in use.** Not a no. Judge it once the axis strip is real and it can be read on live documents. Slice 3 is therefore unapproved, and `RATE_MISMATCH_RATIO` is not introduced yet. |
| 4 | Does the tier-ranked findings list survive? | **Delete it.** HAL's recommendation. Findings partition by axis; no "all findings" fifth surface. |
| 5 | `RATE_MISMATCH_RATIO = 2` | **Accepted** as the default, printed as a named constant in the rules footer beside 25% / 10% / 5 min, revisable in use. Moot until slice 3 is approved. |
| 6 | Slice 1 only, or 1+2? | **Slices 1 and 2 together, hold 3** — HAL's recommendation. |

**What that means for the build:** slice 1 (axis strip, Unmeasured extracted from the Cost enum,
findings partitioned by axis, Cost and Completeness deepdives) and slice 2 (Coverage deepdive —
C1/C2/C3 and the step × mark matrix) are approved. Slice 3 (Flow deepdive, F2, F3) is not.

**§4.1's binding requirement stands and is the acceptance test:** the default page must come out
**shorter** than today's, not longer. If the strip lands on top of an undivided findings list, this
is a regression and gets reverted.

---

## Finding

**The Analysis view is not single-axis by accident. It is multi-axis already, crushed into one
mutually-exclusive enum with a precedence order, and the precedence is what makes it read as
cost-only.**

Look at what `categoryFor()` actually decides between:

| Category | What kind of statement is it? |
|---|---|
| **Unmeasured** | a fact about the **document** — a number is missing |
| **Cost concentration** | a fact about the step's **economics** |
| **Cost lever** | a fact about the step's **economics** |
| **Nothing flagged** | the residual of the two economic tests |

Three of those are one axis and one is a different axis entirely, and because the enum is
first-match-wins, the document-quality fact **silences** the economic fact. Decision 22 §4.3 already
had to patch one instance of this by hand (a Cost-concentration row that hid the largest lever in
the document) and decision 22 §6.2 named the other instance and declined to fix it (an honest author
who refuses to invent counterfactuals is punished with a quieter page). Both are the same bug:
**independent facts forced to compete for one slot.**

So the answer to Kimmo is not "add metrics". It is: **stop making orthogonal facts compete, name the
axes that were already there, and add the two the document can back but has never reported.** Those
two are already sitting in the file doing nothing — `riskMarks` (shipped BL-008a, enters zero
formulas by design) and `config.perIteration` (shipped BL-006, read only as a multiplier).

**This proposal adds zero schema fields and zero format changes.** Every number in it is computed
from data already on the document. That is not a coincidence — it is the test I applied to each
candidate axis, and three candidates failed it and were refused (§3.5).

**Where I disagree with Kimmo, up front** (argued in §8): he names four questions — *is it good*,
*where should we improve*, *are we missing something*, *can we make it faster / where are the
bottlenecks* — as if the tool could take a run at all four. It can honestly answer **one and a
half**. It cannot answer "is it good": that needs defect, rework or outcome data the document does
not record and should not invent. It cannot answer "faster" or "where are the bottlenecks": that
needs duration, and decision 22 §4.1 fenced that off correctly and I am not reopening it. What it
*can* do is answer the weaker, true neighbours of both questions loudly, instead of answering the
stronger ones quietly. §2.2 and §2.3 are those neighbours, and they are deliberately named so they
cannot be mistaken for the questions Kimmo asked.

---

## 1. What the document knows, exhaustively

Before proposing an axis, the inventory. This is the whole evidence base; anything not on this list
is an invention.

**Per step:** `type` · `title` · `model`/`mode`/`api` · `manualMinutes` · `humanShare` · `people` ·
`perIteration` · `mustStayHuman` · `riskMarks` · `offFlow` · `stage` · `toolKind`/`toolModel`/
`toolRuntime` · `fields[{label,value}]` · `reasoning` · `x`/`y`.

**Per pipeline:** `purpose` · `process` · `level` · `iteration{name,weeks}` · `runs` · `rate` ·
`currency` · `subscriptions` · `conns`.

**Not on the document, at any price:** wait time · queue time · elapsed time · per-edge dependency
semantics (is this edge a real dependency or cadence co-location?) · defect rate · rework rate ·
customer outcome · branch probability · seat capacity · who is actually available · any SLA.

Two entries in the "per step" column have **never been read by the Analysis view**: `riskMarks`
(decision 26 §3.4 held it back deliberately, waiting for "something defensible to say") and
`toolKind` (decision 32 §4, read only by the Tool stack board). One entry is read only as an
arithmetic multiplier and never as a *claim*: `perIteration`.

**That is the whole opportunity.** Everything below is spending those three.

---

## 2. The axes

Four. Fixed order, never reordered by severity — reordering by severity is a ranking, and a ranking
across axes is a composite score wearing a hat (§4.3).

### 2.0 The binding rules that apply to all four

> 1. **No composite score.** No 0–100, no grade, no letter, no radar/spider chart, no "health
>    score". Decision 26 §6.2 already prohibits collapsing a *set* into a scalar; this extends the
>    same prohibition to the page. A radar chart in particular implies the axes share a scale, and
>    they do not: one is money, three are counts.
> 2. **No cross-axis ranking.** A step flagged on three axes is *listed as flagged on three axes*,
>    never scored higher than a step flagged on one.
> 3. **Each axis states what it cannot see, on the page, next to its own headline** — not in a
>    footer. Decision 22's footer discipline was right and insufficient: "the word won" (decision 22
>    §10, `pipeline-analysis.md` §10). A caveat one screen from its claim is decoration.
> 4. **An axis with nothing to report says so, and says what it looked at.** The decision 22
>    "Nothing flagged" discipline, applied per axis rather than per step.
> 5. **Colour only where a named constant fired.** Decision 33 §2.1's binding constraint,
>    generalised: a count whose good direction is ambiguous (handoffs, off-flow steps, kept-human
>    steps) gets no green and no red, ever.

### 2.1 Axis 1 — **Cost**: where the money is

| | |
|---|---|
| Question | Where does this process spend, and what would one rung of automation be worth? |
| Backed by | `manualMinutes` · `people` · `perIteration` · `rate` · `runs` · `api`/`mode` · `subscriptions` — i.e. the whole existing engine |
| New arithmetic | **none.** `nodeDesignCost`/`nodeManualCost`/`pipelineTotals`/`leverFor`/`COST_CONCENTRATION_SHARE`/`COST_LEVER_SHARE` are untouched |
| What changes | **Unmeasured leaves this axis** (moves to Completeness, §2.4), which dissolves the precedence bug in §Finding without changing a threshold |
| Headline counts | steps at ≥ 25% of design · total one-rung headroom in ¤ and as % of design · kept-human-by-decision in ¤ |
| Cannot see | delay, quality, risk. Prices are placeholders (`MODELS`), hand-edited, never fetched |

**One addition, and it is a sum of numbers already computed: total headroom.** `leverFor()` runs on
every row today and its result is reported only on rows that clear 10%. Summed across the document
it answers "where should we improve" at process level in one figure. On the Scrum SDLC baseline it
is **€11,520/sprint — exactly 50% of design** (the twelve gate levers in decision 22 §5.3, each
half of its gate's cost, no tool or seat cost to dilute them). The page has never said this.

It carries the same caveat every lever carries: *money only, before model cost; the document cannot
say whether any of these should be pulled.* Reported as **a number, not a plan** — decision 22 §4.3's
rule, applied at process level.

**Ambition is not a fifth axis, and this is where it goes.** "How automated is this, how much is
left" is headroom (above) plus kept-human-by-decision (already computed). Cross-*variant* ambition
is the Compare view's job and it already does it (decision 33). Giving Analysis its own ambition
axis would create a second source of truth for a question Compare answers better. Refused.

### 2.2 Axis 2 — **Coverage**: what this process touches, and who is watching it

This is the honest neighbour of *"is it good"*. It does not answer it. It answers: **if this step
were wrong, would a person see it before it left the building — and has anyone even said what this
step touches?**

| | |
|---|---|
| Question | Which steps touch something that matters, and does a person sit between them and the output? |
| Backed by | `riskMarks` (author-asserted facts, decision 26) · node `type` · `conns` · `offFlow` · `mustStayHuman` |
| New data needed | **none** |
| New arithmetic | one graph walk, generalising the existing `reachesOutputUnchecked` from `agent`-only to every work step, over flow edges only (decision 29's rule) |
| Headline counts | risk-marked steps with no human on their path to an output · risk-marked steps that *do* have one · work steps that have stated nothing |
| Cannot see | whether a downstream person actually checks *this* step's work (the graph says a human is on the path; it cannot say what they look at). Absent marks mean **not stated**, never **safe** (decision 26 §1.4/§4.2) |

**The three computed statements, and their exact claims:**

| # | Rule | Claim — binding wording spec, `belle` owns the string |
|---|---|---|
| C1 | a work step carrying ≥ 1 risk mark, from which some flow path reaches an `output` passing no `gate`/`augmented` step | *"**{title}** {marks, in the marks' own words} and its result reaches **{output}** with no person on the path."* **Names the fact and stops.** No rung, no "consider a gate", no suggestion of any kind. |
| C2 | the complement of C1 over marked steps | *"{k} of {n} risk-marked steps have a person on the path to an output."* A statement of what *is* covered — the page needs one. |
| C3 | work steps with no `riskMarks` at all | *"{k} of {n} work steps have not said what they touch. Nothing has been marked safe — nothing has been asked."* |

**C1 is the single most valuable sentence this proposal produces**, and it is the first computed
statement in the tool's history that argues for *adding* a person rather than removing one. That
asymmetry is `pipeline-analysis.md` §10's sharpest unresolved objection (*"the rules can only ever
say 'automate more'"*) and §2.6's *"it protects people who are already in the design; it can't say
that an agent step should be a person."* C1 does not say it should be a person either — it names a
fact and lets Kimmo say it. That is the most the tool is entitled to, and it is more than it has now.

**The prohibition this axis must not breach.** Decision 26 §3.2 is binding: a risk mark may never
set, suggest or imply `mustStayHuman`, and **no automation-ladder rung is ever suppressed because a
step carries a risk mark.** Nothing above suppresses a rung. What I *do* propose, and flag as the
closest call in this document (§8.3):

> A **Cost lever** row may *display* the step's risk marks alongside the lever figure. The marks are
> already on the node and already on the canvas card; withholding them beside a saving figure is a
> curated silence, not neutrality. The lever, its threshold and its sentence are unchanged.

That is decision 26 §3.3's "reporting, not inference", and it is the line I would most expect Kimmo
to move.

### 2.3 Axis 3 — **Flow**: how often work changes hands, stops, and where declared rates disagree

This is the honest neighbour of *"can we make it faster / where are the bottlenecks"*. It is
**not** a time axis and must never be called Speed, Time, Throughput, Delivery or Bottlenecks. See
§3 for the direct engagement with the parked epic.

| | |
|---|---|
| Question | How many times does the run change hands or stop for a person, and do any two connected steps declare frequencies that disagree? |
| Backed by | `conns` · node `type` · the "Typical role" field convention · `offFlow` · `perIteration` · `iteration.weeks` |
| New data needed | **none** |
| New arithmetic | `computeHandoffsPickups` (exists) · longest flow path via `rankNodes()` (exists, pure) · one new comparison, F3 below |
| Headline counts | handoffs · stops for a person · steps on the longest flow chain · off-flow steps · declared rate mismatches |
| Cannot see | **duration of anything.** No wait time, no queue time, no elapsed time, no critical path, no cycle time. It cannot say where delivery is constrained or how long any of this takes |

| # | Rule | Claim |
|---|---|---|
| F1 | handoffs / pickups (existing, decision 29's exclusions) | unchanged, moved onto this axis instead of the tier-7 findings tail |
| F2 | length of the longest flow path trigger → output, and how many pickups sit on it | *"The longest chain through this process is {d} steps, and the run stops for a person {p} times along it."* A **count of sequential steps**, never a duration |
| F3 | **declared rate mismatch** — a flow edge `a → b`, neither endpoint off flow, where `stepCount(b) < stepCount(a) / RATE_MISMATCH_RATIO` | *"**{a}** happens {N}× per {unit}; **{b}**, downstream of it, happens {M}×. Either work batches up at **{b}** or it waits for it. This document records neither a duration nor which of the two it is."* |

**F3 is the whole of my answer to "where are the bottlenecks", and it is deliberately smaller than
the question.** Two properties make it survivable where "Bottleneck" did not:

1. **It is not derived from cost data.** Decision 22 §4.1 prohibits synthesising a throughput claim
   *from a cost measure*. F3 reads two frequencies the author typed, on two steps the author wired
   together. Cost does not enter it at any point.
2. **It claims no duration and no direction of fault.** It states that two declared numbers differ
   and that the document does not record which of the two legitimate explanations — batching by
   design, or waiting — applies. A release train that batches 24 stories is a *design*; the tool
   must not imply it is a fault.

`RATE_MISMATCH_RATIO` is a new named constant (proposed **2**: `b` runs less than half as often as
`a`), printed in the rules footer beside 25% / 10% / 5 min. The converse (`b` more often than `a`)
is fan-out or a step fed from elsewhere, and is **not** reported.

**Worked, on the Scrum SDLC baseline, with no edit to that document:** decision 22 §9 records that
*Release go/no-go* carries `perIteration: 0.5` while the sprint's other steps run at `runs: 12`.
F3 fires once, at 24×. Decision 22 §5 said the release train leaving every other sprint was one of
three things that actually gate a Scrum team's delivery and that *"the tool said: automate the
engineering, leave the queues alone."* **F3 makes that one visible, with no new field, no duration
claim, and no use of the word bottleneck.** Two of the three (the handoff to QA, the wait for a
reviewer) remain invisible and stay invisible — they need durations. I am claiming one of three, not
three of three, and the page must not imply otherwise.

### 2.4 Axis 4 — **Completeness**: what this document hasn't said

| | |
|---|---|
| Question | How much of this document is actually filled in, and which figures rest on a blank? |
| Backed by | `manualMinutes = 0` on human steps · pipeline-wide `baseline = 0` · empty `reasoning` · missing "Typical role" · `tool` steps with no `toolKind` · missing `purpose` · dead ends · orphans · missing output |
| New data needed | **none.** Every one of these is an existing flag or an existing quiet line |
| What changes | **Unmeasured moves here from the Cost enum** (§Finding). Its rule (b) — "any work step when `baseline = 0`" — becomes **one** pipeline-level statement rather than a flag on every step, which is what it always was |
| Headline counts | steps missing a by-hand number · steps missing reasoning · tool steps that don't say what runs them · structural gaps (orphan / dead end / no output) |
| Cannot see | **whether any number that *is* filled in is true.** A complete document is not a good process |

That last line is the axis's whole caveat and I want it on the page verbatim.

`toolKind` coverage is a free win: the Tool stack board already counts unidentified `tool` steps
(`boardUnidentifiedNoteHtml()`) as a quiet non-warning line. It is a completeness fact and belongs
next to the others; the board keeps its own line.

### 2.5 The four caveat lines, as a set

These are claim specs, not final copy (`belle` owns strings):

- **Cost** — *"Prices effort at declared rates, on placeholder model prices. Says nothing about delay, quality or risk."*
- **Coverage** — *"Reports what steps say they touch and whether a person sits between them and an output. Absent means not stated, never safe. It cannot tell whether that person checks this step's work."*
- **Flow** — *"Counts structure: handoffs, stops, chain length, and declared frequencies that disagree. It has no durations, so it cannot say where delivery is constrained or how long anything takes."*
- **Completeness** — *"Counts what this document hasn't said. A complete document is not a good process."*

---

## 3. The parked "Time as a second value axis": what this resurrects, and what it leaves parked

Direct answer to the brief's question 3. **It resurrects exactly one rung — the one the parking lot
itself pre-approved — and leaves the epic parked.**

The parking lot's own words: *"The cheapest honest first rung, when this is promoted: a step whose
`perIteration` is lower than the rate at which work arrives imposes waiting on everything upstream
of it… derivable from `perIteration` + `iteration.weeks` — both fields already exist. That is a
structural latency flag, not a bottleneck… it is walk, not crawl."*

F3 (§2.3) is that rung, with **one change that moves it from walk back to crawl**: the parking lot's
formulation needs `iteration.weeks` to convert a cadence to a calendar, and *that* conversion is the
walk-sized claim. F3 never converts. It compares two counts in the same unit and reports the ratio.
`iteration.weeks` is used for nothing but the unit label the page already prints.

**How it avoids decision 22's trap, restated as a test rather than an assertion.** Decision 22's
fault was: *a throughput word (Bottleneck) over a cost measure (share ≥ 25%)*. Two independent
failures — wrong word, wrong evidence. F3 fixes both: the evidence is not cost, and the word is not
throughput. The residual risk is real and I name it in §8.4: a reader can still *read* "24×" as
"here is the bottleneck", exactly as a reader read a cost share as one. That is a wording risk, not
an arithmetic one, and the mitigations are (a) the both-explanations clause is part of the sentence,
not a footnote, and (b) the Flow axis prints its "no durations" caveat at its own headline. If Kimmo
judges that insufficient, **F3 is the one item in this proposal I would drop without argument**
(§8.4, §10 item 3).

**Still parked, unchanged:** wait/queue minutes per step, elapsed vs effort, the critical path,
cycle-time before/after, per-edge dependency semantics, `config.waitMinutes` (`pipeline-analysis.md`
§2.9 refused it and its reasons hold: Σ is wrong on branched graphs), a second verdict-bar headline
in days. All of that is walk/run machinery, and this proposal must not be read as a foot in its door.
The word "bottleneck" stays banned in every place decision 22 banned it, including on F3.

---

## 4. The page: overview → deepdive

Product shape only. `belle` owns layout, colour and copy.

### 4.1 What is on screen by default

1. **Process header** — unchanged. Money line, touchpoints, level pill, the baseline variants of all
   of it (decision 22 §2.3). This is the document's headline and is not an axis card.
2. **The axis strip** — four cards, fixed order Cost · Coverage · Flow · Completeness. Each card:
   axis name · one to three **counts** (never a score) · its own caveat line (§2.5) · "N steps
   flagged". A card with nothing flagged says what it looked at (§2.0 rule 4).
3. **One deepdive**, the selected axis. **Default selection: Cost** — which renders today's ledger
   and today's findings, so a reader who ignores the strip sees the page that exists now.

**Binding requirement, and the one that decides whether this is an improvement or a regression:
the default page must be shorter than today's, not longer.** Decision 31 just shipped a fix for
findings-list noise. Partitioning findings across four axes, three of which are behind a click, is a
*reduction* — it must be built as one. If the strip is added on top of an undivided findings list,
this proposal has made the page worse and should be reverted.

### 4.2 The four deepdives

| Axis | Primary artifact | Build cost |
|---|---|---|
| **Cost** | today's step ledger + Cost findings | none — it is the shipped page |
| **Coverage** | a read-only **step × mark matrix**: rows = work steps, columns = the four marks + "person on the path to an output" + "kept human by decision". No score column, ever (decision 26 §6.2) | one table over one graph walk |
| **Flow** | the steps of the longest flow chain in `rankNodes()` order, pickups marked on the steps, rate mismatches marked **on the edge where they occur**. No bars — this axis has no magnitude | a list, reusing the ledger's own ordering function without its bars |
| **Completeness** | the gaps grouped **by what is missing**, not by step ("5 steps have no by-hand minutes: …") | a regrouping of existing flags |

**No new graph renderer.** `pipeline-analysis.md` §4.1 established that a second node-graph renderer
is the most expensive thing available here; the canvas holds the structure. Flow's deepdive is a
linear list, same as the ledger.

### 4.3 What the multi-axis view must not become

- **No radar chart.** Four axes with four spokes is the single most obvious visual for this and it
  is wrong: it implies a shared scale, invites eyeballing the area, and the area *is* a composite
  score. Refused in advance so nobody has to re-argue it.
- **No axis ordering by severity.** Fixed order. Reordering is ranking is scoring.
- **No "N steps flagged on 3 axes, look here first."** The count is fine; the *look here first* is a
  weighting the tool cannot justify. List them; let Kimmo rank them.

### 4.4 Relationship to Compare

Compare (decision 33) already groups its rows into three bands: *Ambition & cost* / *Who's in this
process* / *Effort*. That is an earlier, different cut of this same problem, and after this proposal
the tool would carry two vocabularies for one idea. **Not reconciled here and not in slice 1** — the
right move is that the axis names, once Kimmo picks them, become the shared vocabulary and Compare's
bands are renamed when someone is next in that code. Noted so it does not happen by accident.

### 4.5 Baselines get three working axes instead of one

Decision 22 correctly suppressed the savings frame on `level: "baseline"` documents. The side effect
was that a baseline's Analysis page lost most of its output — it reports composition and little else.
**Coverage, Flow and Completeness are not comparisons and are unaffected by `isBaseline(p)`.** A
baseline document — the thing Kimmo actually draws first, and the input to designing crawl — goes
from one working axis to four. I consider this the second-strongest argument for the proposal after
C1, and it was not something I set out to get.

---

## 5. Slicing, and what should not be built now

**Crawl discipline applies to this document too.** The whole of §2 is not a slice.

| Slice | Contents | Why this order |
|---|---|---|
| **1** | The axis strip (all four cards, counts + caveats only) · Completeness extracted from the Cost enum · findings partitioned by axis · deepdives = today's page for Cost, the grouped list for Completeness | Answers Kimmo's literal ask ("an overview of different value-points"), fixes the precedence bug, and adds **no new claim the tool has not already made**. Smallest thing that is worth having. |
| **2** | Coverage deepdive (C1/C2/C3 + the matrix) | The highest-value slice, but it is the first genuinely *new* claim and it wants its own wording pass with `belle` |
| **3** | Flow deepdive (F2, F3, `RATE_MISMATCH_RATIO`) | The riskiest claim in this document. Gate it on Kimmo explicitly accepting F3's wording (§10 item 3) |

**Explicitly not now, and not from this proposal:**

- **Any new schema field.** Zero. No `waitMinutes`, no per-edge `dependency`, no `checkedBy`, no
  `riskScore` (banned outright by decision 26 §6.2), no `assurance` value (that is BL-010, whose own
  decision puts the derivation table *outside this repo*).
- **A format bump or migration.** Nothing here is stored or exported. Every axis is derived at render
  time from the document in memory, the same posture `renderAnalysis()` and the Tool stack board
  already have.
- **A real time axis** — wait/queue/elapsed, critical path, cycle time, per-edge semantics. Walk/run
  machinery, still parked (§3).
- **Any quality or defect data.** This is the honest answer to "is it good" and it is *no*: the tool
  has no outcome signal and must not manufacture one from cost, stage, type or free text (decision
  22 §4.1's stage-as-value-add refusal covers the obvious workaround).
- **An in-product model call to judge the design.** Never in crawl. The critique loop stays a paste
  (`critique-brief.md`), and the brief should gain the four axes so a pasted critique argues on the
  same terms — that is a doc edit, not a build.
- **Stored analysis of any kind.** Unchanged.

---

## 6. Worked example: the Scrum SDLC baseline

Same document as decision 22 §5 and decision 29's off-flow fix. 19 nodes (1 trigger, 12 gate, 5 tool,
1 output), 5 gates off flow, handoffs 9, pickups 7, no risk marks anywhere, `reasoning` empty on 12
steps, `level: "baseline"`, iteration `{sprint, 2}`, `runs` 12, design €23,040/sprint.

**The axis strip:**

| Axis | What it would read |
|---|---|
| **Cost** | *1 step holds 60% of €23,040/sprint. One-rung headroom across the document: **€11,520/sprint (50%)**, before model cost — money only.* |
| **Coverage** | *0 of 17 work steps have said what they touch. Nothing is marked, so nothing here is marked safe — the question has not been asked.* |
| **Flow** | *9 handoffs · the run stops for a person 7 times · 5 steps run on their own cadence · **1 declared rate mismatch**.* |
| **Completeness** | *12 steps have no recorded reasoning · 5 tool steps don't say what runs them · every by-hand number on this document is an estimate.* |

**The Flow deepdive's one mismatch:** *Release go/no-go happens 0.5× per sprint; the steps feeding
it happen 12×. Either work batches up there or it waits for it. This document records neither a
duration nor which of the two it is.*

**Two things this example proves, one of them against me:**

- The thing decision 22 §5 said the tool could not see — that the release train is what actually
  gates this team — **is now on the page**, from fields shipped in September, with no duration claim.
- The Coverage axis produces **exactly one sentence, and it is a coverage gap**. On the tool's own
  flagship seed, the highest-value axis is empty. That is objection §8.2 and it is not theoretical.

---

## 7. Edge cases

| # | Case | Behaviour |
|---|---|---|
| E1 | A document with no `riskMarks` at all (every document today) | Coverage renders C3 only. It must read as a capability boundary, not a to-do list — §8.2 |
| E2 | Every step's `perIteration` blank (inherits `runs`) | F3 cannot fire — all counts are equal. Flow reports F1/F2 only. Correct: silence when there is no data |
| E3 | A rate mismatch across an edge whose source is off flow | Excluded, per decision 29's rule that off-flow edges back no flow claim |
| E4 | A cycle in `conns` (nothing prevents them) | F2's longest path must be cycle-guarded. `rankNodes()` already ships and already survives the canvas; whatever it does today, it keeps doing |
| E5 | `level: "baseline"` | Cost axis suppressed per decision 22 §2.3. Coverage, Flow, Completeness unaffected — none is a comparison (§4.5) |
| E6 | A step flagged on all four axes | Listed four times, once per axis. No promotion, no aggregate badge |
| E7 | A marked-`mustStayHuman` step that C1 also flags | Both true, both shown. The marker is about who does the step; C1 is about who sees its output. Different claims, no interaction |
| E8 | A 3-node pipeline | Cost's 25% flags nearly everything (decision 22 §10 item 7, still open, unchanged here). Coverage and Completeness behave fine; Flow reports almost nothing |
| E9 | A document opened in a build predating this | Nothing to lose — no field is written. Pure display feature |

---

## 8. Challenge: arguing against my own proposal

1. **"Four axes is three more surfaces to maintain, for one user."** The strongest objection, and
   the reason slice 1 is scoped to *regrouping what exists* rather than computing anything new. My
   defence is that the decomposition is not new — it is already in the code, badly, as a precedence
   order that hides facts (§Finding). If Kimmo rejects everything else in this document, the
   Unmeasured extraction alone is worth doing, and it is a few lines.
2. **"Coverage is empty on every document you own."** True, proven in §6, and the most likely way
   this fails in use. Three responses, none complete: (a) an empty Coverage axis is itself the most
   useful sentence on a document about to be automated; (b) the marks exist precisely so this could
   be built, and building the consumer is how the producer gets used; (c) the risk is that C3 reads
   as a nag, and decision 22 fought hard against scolding an author who did the right thing. If C3
   feels like a scold in use, the honest fix is better wording, not a default mark — decision 26
   §1.4 prohibits defaults absolutely.
3. **"Showing risk marks next to a lever figure is decision 26 §3.2 by the back door."** The closest
   call here. Displaying `irreversible` beside "this would save €6,912" *does* colour the reading,
   however carefully worded. My defence: the alternative is a curated silence — the marks are on the
   node, on the canvas card, and in the file, and hiding them at the one moment they are relevant is
   a stronger editorial act than showing them. But this is §26 §3.3's boundary and I would not fight
   for it. §10 item 2.
4. **"F3 is Bottleneck again."** The objection I take most seriously. My two-failure analysis in §3
   is correct about the *arithmetic* and possibly irrelevant to the *reading*: a reader who sees
   "24×" next to a step name will conclude "that is the bottleneck", and decision 22 exists because
   exactly that happened once. The difference is that this time the reader's conclusion would be
   **right about that step** and merely unsupported in general. That is a weaker defence than I
   would like. Droppable without argument (§10 item 3).
5. **"You have not answered 'is it good'."** Correct, and I want this stated on the page rather than
   worked around. The tool has no outcome data. Coverage is not quality — it is *observability of
   failure*. A process where everything is watched can still be a bad process, and the page should
   say so in Coverage's own caveat line.
6. **"Partitioning findings by axis loses the ranking that told you what to read first."** Real
   loss. The tier ranking (`pipeline-analysis.md` §3.2: gaps, then concentration, then levers, then
   structure) was a genuine editorial judgement and I am deleting it. My defence is that a
   cross-axis ranking is a composite score, which §2.0 prohibits — so the ranking was either a
   covert score or arbitrary, and neither survives scrutiny. But "arbitrary and useful" beats
   "principled and flat", and Kimmo may prefer the old order.
7. **"This is a walk-stage feature wearing crawl clothes."** Testable, and it passes: zero fields,
   zero format change, zero migration, zero stored state, zero model calls, one new constant, no new
   renderer. The parts that *would* need walk machinery (a real time axis, an assurance table, a
   quality signal) are each named and refused in §5. The honest residual is that slice 1 still
   touches the most claim-sensitive code in the file.
8. **"Where Kimmo is wrong."** Two places, both small. (a) He treats *"can we make it FASTER"* and
   *"where are the bottlenecks"* as one question. They are not, and neither is computable here —
   what is computable is *fewer stops and fewer handoffs*, which is a weaker claim about a related
   thing, and the tool should make the weaker claim loudly rather than the stronger one quietly.
   (b) *"Cost is often not the main driver"* is right about buyers and wrong about this document:
   cost is the only axis with a magnitude, which is why it keeps the ledger and the others get
   counts. Demoting cost to one-of-four visually would overstate how much the other three know.

---

## 9. What this would require from walk/run, flagged not proposed

Per the brief's instruction to name what my design would need that crawl must not build:

- **A real Flow axis** (durations, wait/queue, critical path, cycle time) needs per-edge dependency
  semantics — the parking lot's own blocker, unchanged.
- **A real Coverage axis** (does a person actually check *this* step?) needs a per-step or per-edge
  "checks" relation, which is a contract change and a second graph the canvas does not draw.
- **A real "is it good" axis** needs outcome data — defects, rework, customer signal — which means
  the "Planned vs. actual" parking-lot entry, which means a source of truth for actuals, which means
  the walk trigger `AGENTS.md` already names.
- **Assurance as a per-step value** is BL-010, decided, blocked on nothing but its own table, and
  deliberately *not* what §2.2 builds. Coverage reports marks and graph position; it derives no
  assurance value and must not be built into one without BL-010's table.

---

## 10. Unresolved, or needs Kimmo

1. **The axis names.** Cost · Coverage · Flow · Completeness. Each was chosen to *underclaim*:
   not Quality, not Risk, not Speed, not Confidence. Two are contestable — **"Coverage" collides
   with BL-010's use of "assurance"** for a neighbouring idea (I avoided that word deliberately; the
   collision may still confuse), and **"Completeness"** describes the document, not the process,
   which is correct but may read as a grade. `belle` should have a pass at these before anything is
   built.
2. **May a Cost lever row display the step's risk marks?** (§2.2, §8.3.) It is reporting, not
   inference, but it sits on decision 26 §3.3's boundary. My recommendation is yes; the decision is
   Kimmo's and I would not argue if he says no.
3. **Does F3 ship at all?** (§2.3, §3, §8.4.) It is the one new claim in this document that could be
   misread as the thing decision 22 banned. My recommendation is yes, as slice 3, with the
   both-explanations clause inside the sentence rather than beside it. A no costs nothing else in
   this proposal.
4. **Does the tier-ranked findings list survive as an option?** (§8.6.) Partitioning by axis deletes
   an editorial ranking that was genuinely useful. I recommend deleting it; Kimmo may want it back as
   an "all findings" view, which would be a fifth surface and I would resist that.
5. **`RATE_MISMATCH_RATIO = 2`** is a guess, the same kind of guess as 25% / 10% / 5 min. Printed as
   a named constant in the footer like the others, revisable in use.
6. **Slice 1 only, or 1+2?** Coverage (slice 2) is the highest-value part and the only one that
   changes what the tool is *able to say*. Slice 1 alone is a reorganisation. I recommend approving
   1 and 2 together and holding 3.

---

## 11. Docs to reconcile if this is approved (not edited here)

- **[`product/pipeline-analysis.md`](../product/pipeline-analysis.md)** — §2.3 (the enum becomes the
  Cost axis's internal classification; Unmeasured leaves it), §2.5 (flags redistribute across axes),
  §2.8 (the computable/not table gains the three new derived claims), §10's first and second
  challenge bullets (the second — *"the rules can only ever say automate more"* — is answered in
  part by C1 and should be updated, not closed).
- **[`ux/08-analysis-view.md`](../ux/08-analysis-view.md)** — §2 page order, §4.1 findings ranking
  (partitioned), §7 rules footer (`RATE_MISMATCH_RATIO`), plus a new `ux/16` for the strip and the
  three deepdives.
- **`product/parking-lot.md`** — "Time as a second value axis": F3 is
  its named first rung, promoted to crawl on the grounds that it never converts cadence to calendar.
  The rest of the entry stands.
- **[`product/critique-brief.md`](../product/critique-brief.md)** — a pasted critique should argue on
  the same four axes, and must not produce a quality verdict the document cannot back.
- **`backlog.md`** — a new BL for whichever slices are approved; BL-010's
  dependency note should record that Coverage is *not* assurance and does not pre-empt it.
- **`AGENTS.md`** — the Analysis view bullet (the axes, the retired precedence, the new constant),
  and the Compare view bullet if §4.4's vocabulary reconciliation is taken.

---

*Design artifact only. **This is a proposal pending Kimmo's approval**, not a binding decision:
nothing here authorizes a change to `index.html`, the document contract, or any shipped claim. If
approved, §10 items 1–3 need answers before `belle` starts and §10 item 6 before `data` does.*
