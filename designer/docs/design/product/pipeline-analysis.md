# Pipeline analysis: a page that reads the whole process back to you

> Owner: hal · Next: belle (page UI, `ux/08`, from §4, §6 and §8) · Status: draft; Kimmo's
> answers of 2026-09-15 applied (labels, `mustStayHuman`, variants); critique storage still open;
> nothing shipped · Date: 2026-09-15
> Trigger: Kimmo, 2026-09-15: *"Start planning how the analysis/feedback part could look. It would
> be free text and also some graph showing where the possible bottlenecks are and which parts are
> 'good' or could be further automated etc. I feel like it's a new page."*
> Reads: [../../../AGENTS.md](../../../AGENTS.md) (crawl guardrail, "the unit of analysis is the
> process", touchpoints/handoffs), [how-the-ai-operates.md](how-the-ai-operates.md) (paste loop,
> security boundary), [ai-brief.md](ai-brief.md), [ai-from-scratch.md](ai-from-scratch.md),
> parking-lot.md ("Time as a second value axis"), decisions
> [08](../decisions/08-pipeline-subscriptions.md)/[09](../decisions/09-pipeline-subscriptions-shipped.md)
> (cost model, §1.2 bump rule), [10](../decisions/10-remove-agent-human-toggle.md) (removed
> `humanInLoop`), [11](../decisions/11-canvas-stage-bands.md)–[13](../decisions/13-drag-to-assign-stage-shipped.md)
> and [../ux/07-canvas-stage-bands.md](../ux/07-canvas-stage-bands.md) (stages, additive field precedent).
> Sibling: [critique-brief.md](critique-brief.md), the paste-ready critique brief from §3.
> Checked against `index.html` on 2026-09-15: view toggle (~651), `setView` (~2056), `demoPipeline`
> (~969), `sdlcPipeline` (~999), `autoLayout` (~1055), `validatePipeline` (~1328; node `config` is
> rebuilt key by key at ~1375, return ~1489), `DOC_LEGEND` (~1548), `pipelineDoc` (~1568),
> `persist` (~1673), `snapshotWorkspace` (~1699), `loadWorkspace` (~1797), gate seed fields in
> `addNode` (~1878), `humanCost` (~2654), `stepModelCost` (~2662), `nodeDesignCost` (~2668),
> `nodeManualCost` (~2680), `findPriciestNode` (~2722), `pipelineTotals` (~2769),
> `subscriptionSummary` (~2786), `renderVerdict` (~2815), `renderCostCallout` (~2958).

> **BL-006 note (2026-09-15, added when `data` shipped iterations/people):** this doc's formulas
> (§2.1's `H`, per-minute price; §2.2's metric table; §2.3/§2.4's templates and ladder) describe
> the pre-BL-006 engine, where every step happens `runs` times a month with one person. They are
> still **correct as the special case** where no `iteration` is set and no step has its own
> `perIteration`/`people` — that's the majority of documents today, and §9's worked examples stay
> valid exactly as written. For the general case (a step's own count and head count,
> `person-hours / {unit}` instead of `min/run`), see
> [decisions/16-iterations.md](../decisions/16-iterations.md) §4, which is now the binding
> extension of this doc's rules, not a replacement of them. A full rewrite of this doc's own
> formulas is deferred — flagged here, not done in this pass.

## Kimmo's decisions (2026-09-15), binding

1. **Labels are "Bottleneck" and "Good".** ***Superseded 2026-09-16 by
   [decision 22](../decisions/22-baseline-documents-and-honest-categories.md) §6.1/§10 item 1.***
   Kimmo re-opened this himself: "Bottleneck" claimed throughput the engine cannot measure, and a
   definition line next to a verdict word wasn't enough — decision 22 renamed the four categories
   (**Cost concentration**, **Cost lever**, **Nothing flagged**, **Unmeasured** unchanged) and
   rewrote the templates that carried the backwards advice. The rules themselves (§2.3's
   thresholds, precedence, formulas) are unchanged; only the claim made about them moved. Below,
   "Bottleneck"/"Good" survive as the historical record of what shipped 2026-09-15 through
   2026-09-16 — read them as the prior names for Cost concentration / Nothing flagged.
2. **Add a `mustStayHuman` marker** (§2.6).
3. **Variants: switching pipelines is enough for crawl.** Side-by-side is deferred (§5).
4. **Critique storage: not decided.** The recommendation stands: chat only until two hand runs (§3.3).

## Summary of recommendations

| # | Question | Recommendation |
|---|---|---|
| 1 | What it's for | Answer the questions the canvas can't: **where the money and the people sit, step by step**; **what the next automation move is worth**; **where the run stops for a person**; **which numbers can't be trusted**. |
| 2 | Classifying steps | One category per step from computable rules: **Unmeasured > Bottleneck > Could automate further > Good**, plus flags, each label with its definition line. **One additive field**, `config.mustStayHuman`, on gate and augmented steps: it removes the lever and never exempts a step from Bottleneck. |
| 3 | Free text | Crawl: **computed findings** (templated, like `renderCostCallout`), shown **beside each step's own `reasoning`**. The AI critique runs **by hand through the paste loop** using [critique-brief.md](critique-brief.md) and stays in chat. It only moves into the document (additive `critique` key, contract in §3.4) after two hand runs, if Kimmo decides so. |
| 4 | The graph | Primary: a **step ledger**, one row per step in flow order, with *by hand today* and *this design* bars on one money scale, coloured by category, with the lever as a ghost bar (never on a marked step). Secondary, only when staged: a **stage roll-up**. |
| 5 | Variants | **One pipeline at a time** (decided). Compare by switching. Side-by-side is deferred to walk. |
| 6 | "New page" | A **third view, `Analysis`, in the existing Workflow \| Tools toggle** inside `index.html`. |
| 7 | Crawl slice | The view, process numbers, ledger, computed findings, rules footer, **plus the `mustStayHuman` field** (validator, legend, one canvas control). No stored analysis, no AI in code. |

---

## 1. What the analysis is for

The canvas answers *"what is this process"* and the right panel answers *"what does it cost"*.
Both work one step at a time or give one grand total. Neither **reads the process back as a
whole**, and that's the job Kimmo's primary use (thinking) needs.

What's already on screen: the design total, the manual baseline, savings, "N human touchpoints
(was M)", seats vs API with the pipeline breakeven, and one sentence about the single priciest
step.

**The four questions the page answers that the canvas and panel don't:**

1. **Where do the savings come from, and where is the cost left?** Per step: by hand today vs
   this design, and the gap between them. The verdict bar only gives totals, and the callout names
   only one step. Even that step can be the wrong one to look at: on the SDLC seed it names an €8
   monitor step while three unpriced approvals hide €2,000/mo per minute each (§9.2).
2. **What's the next automation move for each step, and what is it worth?** A one-rung "what-if"
   priced in money (gate → augmented, augmented → a lower human share → agent). It's skipped on
   steps Kimmo has marked as staying human.
3. **Where does the run stop and wait for a person, and how often does work change hands?**
   Handoffs and **pickups** (§2.2) are computed nowhere today. The parking lot names handoffs as
   the crawl stand-in for time.
4. **Which of these numbers can I trust?** Human steps with no minutes, a pipeline with no
   baseline, missing owners and missing reasoning. An analysis built on zeros looks confident, so
   data gaps come first.

**One question it deliberately leaves to a reader (AI or Kimmo), not the engine:** *is this
design right for its purpose?* That covers whether a gate is accountability or habit (unless
marked), whether an agent step could be a script, what's missing, what's in the wrong order, and
whether `runs` matches what the purpose says. See §3.

**What the page is not:** an editor (the marker is set on the canvas), a simulator (what-ifs are
read-only arithmetic), or a report generator.

---

## 2. Classifying every step

### 2.1 Definitions (all from data the document already has)

- **Work step:** `agent`, `augmented`, `tool` or `gate`. Trigger and output are boundaries and are
  never classified.
- **Human step:** `gate` or `augmented`. **Machine step:** `agent` or `tool`.
- **Marked step:** a human step with `config.mustStayHuman === true` (§2.6).
- `runs`, `rate`: pipeline values. `H(m) = rate × m / 60 × runs` (`humanCost`).
- `M(n)` = `nodeManualCost(n)` (by hand today). `D(n)` = `nodeDesignCost(n)` (this design, never
  seats). `S(n) = M(n) − D(n)`.
- `design` = `pipelineTotals().design` (**seats included**, the same denominator
  `findPriciestNode` uses). `baseline` = `pipelineTotals().baseline`.
- `share(n) = D(n) / design`.
- **Surviving human minutes per run:** gate `m`, augmented `m × humanShare`, others 0. Summed,
  this is **active** effort per run, **not** elapsed time.
- **Per-minute price:** `rate / 60 × runs`, what one by-hand minute on a human step adds per month.
- **Role:** the value of a `config.fields` entry labelled "Typical role" (case-insensitive,
  trimmed). Seeded on gates (`addNode` ~1878), not on augmented steps.

### 2.2 Process-level numbers

| Number | Rule | Note |
|---|---|---|
| Manual → design → savings | `pipelineTotals()` | exists (verdict bar) |
| Human touchpoints (was N) | `pipelineTotals()` | exists |
| **Active human minutes / run** | Σ `manualMinutes` (today) → Σ surviving human minutes (design) | new; labelled "active effort, not elapsed time" |
| **Handoffs / run** | count of conns `a → b` between two **work steps** where `a` is human and `b` is machine or the other way round, **or** both are human with two different non-empty roles | new; trigger/output edges don't count; unknown roles undercount, never overcount; a conn with **either** endpoint marked `config.offFlow` (§2.6a) never counts, real or invented |
| **Pickups / run** ("stops for a person") | count of conns into a **human step** from a trigger, a machine step, or a human step with a different non-empty role | new; the structural stand-in for waiting, never shown as a duration; same off-flow exclusion as Handoffs |
| **Kept human by decision** | marked steps: count out of all human steps, and Σ `D(n)` over marked steps | new; e.g. "1 of 1 human steps marked must stay human, €3,000/mo" |
| **Per-minute price** | `rate / 60 × runs` | new |
| Seats vs API | `subscriptionSummary()` | exists (panel) |
| Seat share | `seatTotal / design` | new; seats are a pipeline row, never spread across steps (08 §1.5) |

No "was N" for handoffs: today's roles aren't in the document.

### 2.3 Categories: one per work step, first match wins

> **Renamed by [decision 22](../decisions/22-baseline-documents-and-honest-categories.md) §4/§6,
> 2026-09-16.** "Bottleneck" claimed throughput the engine cannot measure (it has no wait or
> queue time), and "Good" converted a residual — failing two money tests — into a verdict. Both
> are now **Cost concentration** and **Nothing flagged**; "Could automate further" is **Cost
> lever**, its claim scoped to money only. The rules below (thresholds, precedence, ladder) are
> byte-identical; only the label and the sentence wrapped around it changed. The bottleneck
> template's closing clause also carried backwards advice ("a human actor saves nothing, so the
> lever is the step itself") — decision 22 §4.3 replaces it and adds one thing: a Cost
> concentration row now also reports its own lever figure when one exists, previously computed
> but never shown outside category 3.

Each label is shown **with its definition line next to it** (in the ledger legend, not only in the
footer), so the word never stands alone:

- **Cost concentration:** *"25% or more of what this process costs sits in this step. That is
  where the money is, not necessarily where the delay is: this document records effort, not
  waiting."*
- **Nothing flagged:** *"Neither a large share of cost nor a 10%-or-more cost lever. That is all
  this document can say about it — it has no wait, quality or risk data."*
- **Cost lever:** *"Moving this step one rung up the automation ladder would cut cost by 10% or
  more, before model cost. It ranks by money only: the document has no throughput, quality or
  risk data to say whether it should move."*
- **Unmeasured:** *"A number this step's analysis depends on is missing."*

| Precedence | Category | Rule | Threshold, and why | Plain words (template) |
|---|---|---|---|---|
| 1 | **Unmeasured** | (a) human step with `manualMinutes = 0`; **or** (b) any work step when `baseline = 0` | None. A person always takes >0 minutes, so 0 on a human step is a missing number. 0 on an agent/tool is legitimate for a **new** step (08 §2.3), so it only counts as a gap when the whole pipeline has no baseline. **The marker doesn't exempt a step:** a marked step with no minutes is still unpriced | "**{title}** is priced at {¤}0: a {role or 'person'} acts here every run, but no minutes are entered. Each minute adds {¤per-minute}/mo." · (b) "No step has by-hand minutes, so savings and levers can't be computed for **{title}**." |
| 2 | **Cost concentration** | `share(n) ≥ 25%` | A quarter of the whole design in one step is well above an even split for any pipeline with 4+ priced items, and it's the step where a change moves the total. **The marker never exempts a step:** the cost is real, and the marker only records why it stays | unmarked gate, with a lever: "**{title}** is {share}% of what this process costs ({¤D} of {¤design}/mo): {m} min by hand every run. One rung up ({rung}) would cut {¤lever}/mo, before model cost — money only; the document can't say whether this step should move." · **marked** gate/augmented: "…It's marked must stay human, so the levers are fewer minutes per run or fewer runs, not removing the person." · unmarked augmented: "…{p}% of its by-hand time is still human; that share is what a change here would move." · agent: "…its cost is price per run × count; a seat is the alternative way to pay for it." |
| 3 | **Cost lever** | **not marked**, and the step's **next rung** (§2.4) saves `≥ 10%` of `design` | Below a tenth of the total, a redesign isn't worth it when the inputs are ±50% guesses | "If **{title}** became {rung}, the design would drop by up to {¤saving}/mo ({pct}%), before any model cost. Touchpoints {stay at N \| drop to N−1}." |
| 4 | **Nothing flagged** | none of the above | none | agent/tool with `S > 0`: "**{title}** saves {¤S}/mo ({m} min by hand per run)." · agent/tool with `m = 0`: "**{title}** is a new step: nothing by hand to save; costs {¤D}/mo." · unmarked short gate: "**{title}** is a {m}-min sign-off at {¤D}/mo: cheap to keep, with a named owner." · **marked**: "**{title}** stays human by decision: {m} min at {¤D}/mo." |

**The pickup flag, not the label, carries waiting.** A step can be a Cost concentration (cost) and
Waits for a person (structure) at once. Neither claims a measured delay.

**The tool must not synthesise a bottleneck from cost data.** The word "bottleneck" (and any
throughput synonym) is permitted in exactly one place: a rules-footer line naming what the page
*cannot* say, pointing at parking-lot.md → "Time as a second value axis."

### 2.4 The automation ladder (the what-if behind "Cost lever")

One rung up from where the step is now, priced with the existing formulas. The step isn't changed;
this is arithmetic for display only. **Marked steps are skipped entirely: no rung is computed and no
ghost bar is drawn.**

| Now | Next rung | Saving (design drops by) | Guard |
|---|---|---|---|
| gate, `m ≥ 5` | augmented at 50% | `H(m × 0.5)`, before model cost | **5-min guard:** under 5 min, a gate is mostly a sign-off (the brief's approval is 2 min). At 5+ min, the person is doing work an AI could prepare |
| gate, `m < 5` | none | — | sign-off sized |
| augmented, `humanShare > 0.25` | augmented at 25% | `H(m × (humanShare − 0.25))` | — |
| augmented, `humanShare ≤ 0.25` | agent | `H(m × humanShare)`; touchpoints −1 | — |
| agent | none (agent → tool isn't computable) | — | left to the critique |
| tool | ceiling | — | — |
| **any marked step** | **none** | — | **the marker (§2.6)** |

### 2.5 Flags (badges on a step; any number can apply)

| Flag | Rule | Plain words |
|---|---|---|
| **Must stay human** | marked step | "Marked must stay human: this page won't suggest automating it." |
| **Waits for a person** | the step has ≥ 1 incoming pickup (§2.2) | "The run stops here until {role or 'someone'} picks it up." |
| **Unchecked path to output** | an `agent` from which some path of agents/tools reaches an `output` without passing **any** human step (marked or not), walked over off-flow-excluded edges only (§2.6a) | "This agent's work reaches **{output}** without a person seeing it. Fine if mistakes are cheap or caught later, but the numbers can't judge that." |
| **Dead end** | work step with no outgoing connection, **suppressed when the step is off flow** (§2.6a) | "Nothing downstream receives **{title}**'s result." |
| **Orphan** | non-trigger with no incoming connection, **suppressed when the step is off flow** (§2.6a) | "Nothing starts **{title}**." |
| **Unowned** | `gate` with an empty or missing role | "No typical role: an unowned step is where delivery quietly stalls." |
| **No reasoning** | human step, **or** any step with a lever, where `reasoning` is empty. **Stronger wording on a marked step** | unmarked: "No reasoning recorded for why this step is shaped this way." · **marked:** "Marked must stay human, but no reasoning says why." |
| **Dearer than by hand** | augmented with `S(n) < 0` | "This shared step costs more than doing it by hand." |

**The marker doesn't change the unchecked-path rule.** Any human step already counts as a check
on the path, so a marked step protects a path exactly like an unmarked one. Requiring the marker
for protection would flag almost every path in every unmarked pipeline, which is noise, not risk.

**Bias disclosure, required on the page, once, near the categories:** *"These rules can only
suggest automating more. Steps you mark must stay human are left alone, and the unchecked-path flag
points at agents nobody checks. Whether any other step needs more human involvement depends on
risk, which this document doesn't record."*

### 2.6 The `mustStayHuman` marker

**What it records.** A decision, not an effort estimate: *a named person must stay in this step*,
for accountability, compliance, a relationship, or because the human judgement is the point of the
process. It changes **no cost and no touchpoint count**. It changes only what the analysis suggests.

**Field.**

| | |
|---|---|
| Name | `config.mustStayHuman` |
| Type | boolean |
| Carried by | **`gate` and `augmented`** |
| Default | `false`, stored and exported as **absent**; only `true` is written |

**Why augmented too, not gate only.** A shared step can be exactly as non-negotiable as a sign-off
(for example "clinician edits the AI summary"). Without the marker, the ladder would eventually
offer augmented → agent, which removes the person: the very suggestion the marker exists to stop.
On an augmented step the marker suppresses the *whole* ladder, including lowering the human share.
One rule for both types keeps it legible: marked = no automation suggestions. To explore a lower
share, unmark it.

**Why not agent, tool, trigger, output.** "Must stay human" on a machine step is a contradiction.
The honest fix is to change the step's type to augmented or gate. This is also the line decision 10
drew when it removed `humanInLoop`: an agent claiming a human for free. The marker lives only where
a human is already priced.

**Validation on import (`validatePipeline`, node loop, where `config` is rebuilt ~1375).** The
validator rebuilds `config` key by key, so **the field has to be copied explicitly or it's silently
dropped.**

| Condition | Result | Message |
|---|---|---|
| absent, `null`, or `false` on any type | silent, stored as absent | — |
| `true` on gate/augmented | stored `true` | — |
| `true` on agent/tool/trigger/output | warning, dropped | `` where: `mustStayHuman` only applies to gate and augmented steps — ignored. Make this step a gate or augmented if a person must stay in it. `` |
| any non-boolean value (`"true"`, `1`, `"yes"`), any type | warning, dropped | `` where: `mustStayHuman` must be true or false — ignored. `` |

**Why warn on non-booleans instead of coercing `"true"`.** The marker switches off advice. If it
were set by a loose value nobody meant, it would silence the page without anyone noticing, so it
takes an explicit `true`. Dropping it can't make a design look cheaper, because the marker has no
cost effect. That keeps it consistent with 08's omission rule.

**Additive within v3, no version bump.** Decision 08 §1.2 bumps the format when (1) an existing
field's *meaning* changes, (2) omitting a field would otherwise be ambiguous, or (3) an old build
would misprice the document silently. None applies:
1. No existing field changes meaning. `mustStayHuman` is new, and nothing else is read differently.
2. Omission means `false`, which is exactly today's behaviour for every existing document and
   stored pipeline. **No migration**: stored pipelines keep `config` whole (`persist`,
   `snapshotWorkspace`), and absent reads as false.
3. An old build ignores the key and prices the document **identically**, since the marker has no
   cost effect. The only loss is that re-exporting from an old build drops the marker, the same
   accepted loss `config.stage` has (decision 11 §2).

So it's the `config.stage` precedent: `SCHEMA_VERSION` stays `gate-and-ledger/v3`.

### 2.6a The `offFlow` marker

**What it records.** A decision, not a derived fact: *this step runs on its own clock and doesn't
hand work to or from anything* — nothing downstream waits for its result, and it waits for nothing
upstream (a standup, a retro, a recurring digest). Full contract:
[decision 29](../decisions/29-off-flow-steps.md).

**Field.**

| | |
|---|---|
| Name | `config.offFlow` |
| Type | boolean |
| Carried by | **`agent`, `augmented`, `tool`, `gate`** — not `trigger`, not `output` |
| Default | absent, meaning "in the flow"; only `true` is written |

**What it changes.** Exactly the four flow-graph claims in §2.2/§2.5: a marked node's connections
(real or invented, all of them — there is no per-edge exclusion) never count toward Handoffs or
Pickups, and the Dead end / Orphan flags are suppressed on the marked node itself (the same claim
in sentence form — leaving them un-suppressed would trade a wrong count for a burst of phantom
findings on the same document). **It changes no cost, no touchpoint count, no category, no lever
and no ladder rung** — `nodeDesignCost`/`nodeManualCost`/`pipelineTotals` and `categoryFor` never
read it. A marked step still counts toward Human touchpoints (§2.2): a touchpoint is a person in
the process regardless of whether the step sequences anything, so an off-flow step is a human
touchpoint that is **not** a handoff — two different numbers, never collapsed into one.

**Never inferred.** Not from connection count, node type, stage, `perIteration`, or title. A
zero-connection node is ambiguous between "deliberately off flow" and "forgotten and unwired", and
only the author can tell those apart — inferring it would delete the Orphan/Dead-end findings that
exist precisely to catch the second case.

**Validation on import.** Same shape as `mustStayHuman` above: `config` is rebuilt key by key, so
this has to be copied explicitly.

| Condition | Result | Message |
|---|---|---|
| absent, `null`, or `false` on any type | silent, stored as absent | — |
| `true` on agent/augmented/tool/gate | stored `true` | — |
| `true` on trigger/output | warning, dropped | `` where: `offFlow` only applies to agent, augmented, tool and gate steps — ignored. A trigger starts a run and an output ends one; to model a step that runs on its own clock, mark that step instead. `` |
| any non-boolean value | warning, dropped | `` where: `offFlow` must be true or false — ignored. `` |

**Additive within v3, no version bump** — the `config.stage` precedent again: the field enters no
money formula, so an old build drops it in its key-by-key `config` rebuild and prices every figure
identically. One sharper consequence than `mustStayHuman`'s, recorded rather than fixed (decision
29 §6.4): an old build still has the invented flow-edges a document author hasn't removed, so a
downgrade round-trip recomputes the pre-fix (wrong) handoff/pickup count, not just a missing chip.
The mitigation is at the document level, not the schema: remove the edges the marker made
unnecessary (decision 29 §5.2) so even a build with no knowledge of `offFlow` computes the right
structural counts.

**`DOC_LEGEND.fields`, sentence appended after the `config.stage` sentence** (descriptive, no
instruction to a reader):

> `config.mustStayHuman` (optional, gate and augmented only; default false) records a decision that
> a named person must stay in this step. It changes no cost. The analysis never suggests automating
> a marked step. Only `true` counts; any other value is ignored on import.

**Canvas authoring.** One discrete control on gate and augmented cards (a toggle calls
`renderNodes()`, like `mode`). Placement and copy are belle's (`ux/08`). Unlike the removed
`humanInLoop` badge, it has a visible effect: the analysis output changes.

**Brief and critique.**
- [critique-brief.md](critique-brief.md) (updated): the model may **question** a marker, but only
  openly, as a `question-marker` finding that names what fact would justify removing it. It **must
  not** put a marked step in an `automate` or `cut` finding, or propose automating part of it inside
  another finding. It may recommend *adding* a marker with an `add-human` finding.
- [ai-brief.md](ai-brief.md) (**not edited here**; reconcile when `data` ships the field): Part 2
  gains the field, and interview question 5 ("what must stay with a named person") gets turned into
  `mustStayHuman: true` on those steps.

**How far this goes against the sharpest objection.** The first version of this doc ended with:
the computed rules can only argue for less human involvement. The marker partly answers that. The
document now records **one human decision the engine respects and counts**: it stops pushing
automation on marked steps, it reports "N of M human steps kept by decision, ¤X/mo", and it flags a
marker with no reasoning. Where it stops:
- It **protects people who are already in the design**. It can't say that an agent step *should* be
  a person. The unchecked-path flag is still the only computed argument for adding a human.
- It's **binary and unexplained by type**: accountability, compliance and "it's the point" all look
  the same. The *why* lives in `reasoning`, which the engine doesn't read.
- It can be **used to silence the page**: mark everything and the levers disappear. The mitigation
  is visibility: the kept-by-decision total in money and the "marked, but no reasoning" flag.
- It's still **not risk data**. Risk/criticality stays a parking-lot proposal (§7).

**Update (2026-09-17, BL-008a shipped):** the "not risk data" gap above is now filled by a
*separate* field, `config.riskMarks` — see
[`decisions/26-risk-marks-per-step.md`](../decisions/26-risk-marks-per-step.md) §3. The two
markers are **orthogonal axes, not variants of each other**: `mustStayHuman` is a decision about
**ambition** (how automated this step gets — the author's call, no reason required);
`riskMarks` is a set of facts about **assurance** (what this step touches — money, a customer,
an irreversible action, personal data — which is input to how much checking it needs, not to
who does it). A step can carry either, both, or neither, and all four combinations are legal and
expected (decision 26 §3.1). Neither marker may set, suggest, or imply the other, and no ladder
rung is suppressed because a step carries a risk mark (decision 26 §3.2) — only
`mustStayHuman` suppresses the ladder. BL-008a adds **no new category, no new finding, no ledger
change and no threshold** to this document; the Analysis view does not read `riskMarks` at all
yet (decision 26 §3.4). BL-010 may change that once it has a defensible per-step assurance table
to report.

---

### 2.7 Pipeline-level findings (not tied to one step)

- **No baseline** (`baseline = 0`): first, above everything. On a `level: "baseline"` document this
  banner never fires (that state is the ideal baseline, not a gap) — see decision 22 §2.3.
- **Seats are a large share** (`seat share ≥ 25%`, renamed with the category constant to
  `COST_CONCENTRATION_SHARE`, decision 22 §4.4): "Seats are {share}% of this design…", plus the
  seats-vs-API sentence. The no-baseline caveat clause no longer calls this "a bottleneck in cost
  terms only" — it now says *"…which makes seats the largest single line in a design that prices
  no time for {k} human steps."*
- **Seats lose to the API** (`seatDelta < 0`): the existing panel sentence.
- **Kept human by decision:** "{k} of {h} human steps are marked must stay human ({¤}/mo of human
  time kept by decision)." Shown whenever `k > 0`.
- **No output step**: "Nothing marks what this process hands off, or to whom."
- **Design dearer than by hand** (`savings < 0`).
- **Pickups and handoffs**: "The run stops for a person {P} times ({roles}) and changes hands {H}
  times in {N} steps." When any work step is off flow (§2.6a), {N} names how many of the work
  steps the counts were measured over (not the total), and the sentence adds how many more run on
  their own cadence and aren't counted — in the author's own frame, never read as an achievement.

Any share shown while a human step is Unmeasured carries the caveat *"of a design that prices no
time for {k} human steps"*.

### 2.8 What's computable today, and what isn't

> **Updated 2026-10-06 for decisions [59](../decisions/59-handover-wait-estimates.md)/
> [60](../decisions/60-pickup-wait-shipped.md).** The row "Wait / queue time, elapsed lead time,
> critical path: **no**" is split in two. A waiting figure is now computable, but only as the
> author's own estimate: one optional top-level `pickupWaitHours` (an average, in clock hours,
> applied at every pickup) times the Pickups count the engine already has. It is shown per run in
> Flow and Compare and is never priced. Everything that would need a *measured* or *per-step*
> duration stays **no**.

| Signal | From the document? |
|---|---|
| Design/manual cost per step, share, savings, seat share | **yes** |
| Surviving human minutes (active effort) | **yes** |
| Handoffs, pickups | **yes** (roles via the "Typical role" convention) |
| Ladder what-ifs | **yes** |
| A decision that a person must stay in a step | **yes, once `mustStayHuman` ships** |
| A decision that a step runs on its own clock, outside the flow | **yes, `config.offFlow`, decision 29** |
| Dead end, orphan, unchecked path, unowned, missing reasoning | **yes** |
| Waiting per run, hands-on per run, flow efficiency | **yes, only when the author sets `pickupWaitHours`** (decisions 59/60). Waiting = pickups × that average. Hands-on = the design's own in-flow, non-advisory human minutes (gate `m`, augmented `m × humanShare`, agent/tool 0, per person) ÷ 60. Efficiency = hands-on ÷ (hands-on + waiting). Per run (one item through once), never per iteration, never money. Absent reads "not estimated", never 0 h. **What it can't say:** where the wait actually sits (every pickup gets the same average, so a week-long release train reads like a review hand-back); parallel branches add up as if they were sequential; pickups aren't weighted by frequency; rework back-edges count as if the loop ran every time; and hands-on is a lower bound, since agent/tool run time isn't captured. It is not cycle time or lead time. |
| Per-step or per-edge wait, queue time, elapsed lead/cycle time, critical path | **no** (parking lot, Time; the per-step override is recorded there, not proposed) |
| Error / rework rate, quality | **no** |
| Frequency per branch | **no** |
| Criticality / risk / compliance class | **no** (the marker records the decision, not the reason) |
| Determinism (could this agent be a script?) | **no** |
| Seat capacity | **no** (08 objection 1) |
| Purpose vs numbers | **no** for the engine; **yes** for a reader (§3) |

### 2.9 Other additive fields: still no

- **`config.waitMinutes`**: the sum is wrong on branched graphs, and it pulls the Time epic into
  crawl. Crawl uses the free-text field convention `{ "label": "Typical wait", "value": "~1 day" }`,
  which the critique reads and the engine ignores.

  > **Superseded in part, 2026-10-06, by [decision 59](../decisions/59-handover-wait-estimates.md)
  > / [60](../decisions/60-pickup-wait-shipped.md).** `config.waitMinutes` **stays refused as a
  > per-step field.** Kimmo declined per-node config for this (*"I don't want so much config in
  > nodes"*), and decision 59 §1 B's per-step `waitHours` was rejected for the same reason. The
  > **"Typical wait" free-text convention is retired.** A waiting estimate now lives in one
  > top-level number, `pickupWaitHours`: a finite number ≥ 0, clock hours with nights and weekends
  > included, absent meaning "not estimated" and `0` meaning picked up at once. The Flow section
  > multiplies it by Pickups. The engine still never reads a "Typical wait" field, and
  > `pickupWaitHours` is never inferred from one. A document that still carries the field keeps it
  > as plain text with no effect. [critique-brief.md](critique-brief.md) and
  > [ai-brief.md](ai-brief.md) now ask for the pipeline-level number instead. This bullet's
  > objection (the sum is wrong on branched graphs) **still applies to the average × pickups, and
  > is accepted rather than answered** (59 §4.3 item 1, §6).
- **Risk/criticality**: a taxonomy decision, not a field. Parking-lot proposal (§7).

---

## 3. Where the free text comes from

### 3.1 The options, judged

| Source | Strength | Weakness | Crawl? |
|---|---|---|---|
| **A. Computed findings** | Always current, reproducible, explainable, free | Can't judge purpose, risk, order or determinism; biased toward automation (partly offset by the marker) | **Ship** |
| **B. AI critique via paste loop** | Reads purpose and reasoning; catches what numbers can't; can question markers | Stale after edits; unverifiable; injection surface if stored | **By hand now**; storage **not decided** |
| **C. Kimmo's own notes** | His conclusions | A third free-text place | **Use existing `reasoning`** |

### 3.2 Recommendation for crawl: A + C now, B by hand

1. **Computed findings**, ranked: Unmeasured and no-baseline first, then bottlenecks by share,
   levers by saving, seat findings, the kept-by-decision line, structure flags, and the process
   pickups/handoffs sentence. Good steps are collapsed by default. Each finding is tied to node ids.
2. **Each step's `reasoning` beside its findings.** Missing reasoning on a human, lever or marked
   step is itself a flag.
3. **AI critique by hand:** [critique-brief.md](critique-brief.md) plus **Copy**. Read it in chat,
   and act by editing `reasoning`, the marker, or the canvas.

**Why a separate critique brief and not an `analysis` section in [ai-brief.md](ai-brief.md):**
critique must work on any pipeline; a model critiquing its own design is a weak reviewer; the design
brief is already ~2,100 words.

### 3.3 Storage: not decided (recommendation unchanged)

Storing a critique costs five touch points (validator, `pipelineDoc`, `persist`, snapshot,
`loadWorkspace`), a staleness rule, and a surface for untrusted text. **Recommendation: chat only
until two hand runs on real pipelines.** Then Kimmo decides whether he wants it next to the ledger.
§3.4 is the contract if he says yes.

### 3.4 The contract, if a critique enters the document (conditional slice 2, additive)

```
<pipeline> = { …v3 fields…,
  "critique": {                               // optional; absent = no critique
    "author":    string,                      // free text; display only
    "pastedAt":  string,                      // ISO time, stamped by the tool on paste
    "basis":     string,                      // fingerprint stamped by the tool on paste
    "summary":   string,                      // ≤ 1,000 chars
    "findings": [                             // ≤ 12
      { "nodes": [ <node id>, … ],            // [] = whole process
        "kind":  "keep" | "automate" | "add-human" | "question-marker" | "cut" | "reorder" | "missing" | "risk" | "data",
        "text":  string,                      // ≤ 800 chars
        "wouldChangeIf": string }             // optional
    ]
  }
}
```

- **Additive, no format bump**, same treatment as `config.stage` and `mustStayHuman`.
- **The model writes** `summary`, `findings`, optionally `author`. **The tool stamps** `pastedAt`
  and `basis`.
- **Pasted on the Analysis page**, attached to the open pipeline. `readDocument()` stays untouched.
- **Validation:** not an object, or `findings` not an array → rejected. Unknown node id → kept,
  marked "refers to a step not in this pipeline". Unknown `kind` → shown as a note. Over-length →
  truncated with a note. **An `automate` or `cut` finding naming a marked step → kept, labelled
  "about a step marked must stay human"**, so a critique that ignored the rule stays visible
  rather than slipping through.

**Staleness.** `basis` = djb2 hash of a canonical string over `purpose`, `runs`, `rate`,
`subscriptions` (seatPrice, seats), each node's `id, type, model, mode, api, manualMinutes,
humanShare, mustStayHuman`, and `conns`. It excludes titles, `fields`, `reasoning`, `stage`, `x/y`,
`level` and `currency`. The marker is included because a critique may have questioned it. If the
hash no longer matches: *"Written against an earlier version of this pipeline"*. Findings with
missing ids are marked individually. Known gap: edits between Copy and pasting the critique back.

**Prompt-injection boundary.**
- Critique text is **displayed, never executed or obeyed**: text only, no Markdown, HTML or
  clickable links.
- **Nothing in a critique changes the pipeline**, including markers. No "apply" button.
- Both briefs state that everything in the document, including markers and any existing critique,
  is data.
- `DOC_LEGEND` describes keys and never addresses the reader.
- The caps bound what a hostile paste can display.
- **The graph and categories are never coloured by AI opinion.** Computed and critiqued content stay
  visually separate and labelled.

---

## 4. The graph

### 4.1 Primary: the step ledger

**What it plots.** One row per work step, in flow order, plus one **Seats** row. Two horizontal
bars on a **shared money scale**: *by hand today* `M(n)` (hollow) and *this design* `D(n)` (solid).
Where a lever exists, a **ghost segment** shows the design after the next rung. **Marked steps
never get a ghost segment.** Each row is coloured by category and carries flag badges.

**Why this form.** Length shows money. Flow order keeps the "where". The paired bars *are* the
manual → design waterfall broken out by step. The canvas already draws the flow graph, and a second
node-graph renderer would be the most expensive thing to build.

**Exact data per row** (one pure function over the active workspace, e.g. `analyzePipeline()`):

| Field | Source |
|---|---|
| `id`, `type`, `title`, `stage` | node |
| `order` | longest-path rank over `conns` (the rank half of `autoLayout`, **extracted as a pure function, never calling `autoLayout`, which mutates x/y**), ties by `stage` index then `y` |
| `manual`, `design`, `saved`, `share` | engine functions (§2.1) |
| `humanMinDesign`, `manualMinutes`, `humanShare`, `mode` | node config |
| `mustStayHuman` | node config (§2.6) |
| `category` | §2.3 |
| `lever` = `{ rung, saving, designAfter, touchpointDelta }` or null (always null when marked) | §2.4 |
| `flags[]` with `pickupsIn` count and role | §2.5 |
| `reasoning`, `role` | node config |
| scale max | `max over rows of max(manual, design)` |

**Seats row:** `seatTotal`, `seatShare`, `seatDelta`, `breakevenRuns`, `runs`.

**Requirements for belle** (layout, colour, copy are hers):
- Category is never **colour-only**, and **each label's definition line (§2.3) sits next to it**
  in the legend, not only in the footer. Category colours don't collide with node-type or stage
  colours.
- **Unmeasured rows must not look like cheap rows.**
- A marked step visibly reads as "kept human by decision", and the absence of a ghost bar must look
  deliberate, not like "no saving possible".
- Rows sharing a rank get a quiet cue. The canvas is where to see real structure.
- The rules footer (25% / 10% / 5 min, handoff/pickup definitions) and the bias disclosure (§2.5)
  are on the page.
- Clicking a row can jump to the Workflow view with that node in view (belle's call).

### 4.2 Secondary (optional, only when ≥ 1 step is staged): stage roll-up

Five cells, Plan → Operate, plus "Unstaged" if needed. Per stage: work steps, human touchpoints (of
which marked), surviving human min/run, design ¤/mo. Seats excluded. Hidden on unstaged pipelines.
**Not in slice 1.**

**Rejected as the primary:** the process as a coloured flow (duplicates the canvas, no magnitude);
a standalone waterfall (the ledger contains it); human share per stage as the main chart.

---

## 5. Variants

**Decided (Kimmo, 2026-09-15): switching pipelines is enough for crawl.** The Analysis view reads
whichever pipeline is open and re-renders when you switch.

Two cheap things make switching work as comparison:
- **The pipeline select and level stay visible on the Analysis view.** Today `setView` hides
  `#workflowTopbarControls` whenever the view isn't Workflow. Placement is belle's.
- **"By hand today: N min/run" is prominent**, so a baseline that differs between variants is
  visible while switching.

**Deferred (walk): side-by-side variant comparison**, a baseline-equality check across variants, and
"compare with…". All need lineage.

---

## 6. "New page": a third view in the same file

**Recommendation: add `Analysis` to the existing `Workflow | Tools` toggle** (`#viewToggle` ~651,
`setView` ~2056).

Why not a separate `analysis.html`: the engine would exist twice (drift, or a module extraction,
which is the leave-single-file trigger); `localStorage` isn't reliably shared between `file://`
pages; and the goaheadand.dev demo stays one file.

**Seam discipline (for `data`):** the analysis is a new region of **pure reads** over `nodes`,
`conns`, `subscriptions` and the runs/rate inputs. It never mutates workspace state and never calls
`autoLayout`, `persist` or `renderNodes`. `pipelineTotals()` reads `#runsInput`/`#rateInput`,
which stay in the DOM while the workspace is hidden. The page is read-only. The marker is set on the
canvas (§2.6).

---

## 7. Crawl slice vs deferred

### Crawl slice 1

1. **`Analysis` view** in the existing toggle, with the pipeline select and level visible.
2. **Process header:** purpose, level, manual → design → savings, touchpoints (was N), active human
   min/run, handoffs, pickups, **kept human by decision**, per-minute price, seats vs API.
3. **Step ledger** (§4.1).
4. **Computed findings** (§3.2), each with that step's `reasoning`.
5. **Rules footer and bias disclosure**, thresholds as named constants.
6. **`config.mustStayHuman`** (§2.6): validator copy and warnings, the `DOC_LEGEND` sentence, one
   canvas control on gate/augmented cards, and the rule effects. Additive, v3, no migration.

**No stored analysis, no model call.** Zero-code alongside: [critique-brief.md](critique-brief.md)
dogfooded by hand on two real pipelines.

**Seed recommendation (Kimmo/`data` to confirm, ships with 6):** `demoPipeline()`'s "Kimmo reviews &
edits" gets `mustStayHuman: true` and a one-line `reasoning` taken from its own purpose ("The review
is the whole point: it keeps the posts in my voice."). That makes the seed demo the marker exactly
as §9.1 shows.

### Conditional slice 2 (after the dogfood, Kimmo's call)

- Stored `critique` (§3.4) with the staleness banner.
- Stage roll-up (§4.2).
- A **Copy critique brief** button.

### Walk / run (future machinery, not for `data`)

- **Side-by-side variant comparison** and baseline-equality across variants (needs lineage).
- Per-node critique staleness, critique history.
- An in-product model call to generate the critique: never in crawl.
- A real throughput bottleneck: wait/queue time, critical path, cycle time (the Time epic).
- Interactive what-ifs on a scratch copy; an analysis lens on the canvas.
- Risk/criticality, error/rework rates, branch probability, seat capacity.

### Proposed parking-lot entries (for `neo`, who owns parking-lot.md, not added here)

1. **Under "Time as a second value axis":** pickups are the computed crawl stand-in; the free-text
   `"Typical wait"` field convention collects data for the epic; `config.waitMinutes` is deferred
   because Σ is wrong on branched graphs.
2. **"Risk / criticality per step":** the input that would let the engine argue for *adding* a human.
   `mustStayHuman` records a decision to keep one; risk would explain and extend it.
3. **"Quality/error data would back up 'Good'":** per-step error or rework rate, so the label could
   mean more than "no change suggested".

### Docs to reconcile when slice 1 ships (for `data`)

- [ai-brief.md](ai-brief.md) Part 2: the `mustStayHuman` config key and validation rows; Part 1
  interview question 5 maps answers onto the marker.
- `AGENTS.md`: Node types / Export-Import mention the additive `config.mustStayHuman`.

---

## 8. What belle needs, in one list

1. Pipeline select + level visible on this view (§5).
2. Process header numbers (§7 item 2), with "active effort, not elapsed time" wording, and the
   kept-by-decision line.
3. Data-gap findings above everything when present.
4. Step ledger (§4.1): **Bottleneck / Good / Could automate further / Unmeasured, each with its
   definition line beside the label**; unmeasured ≠ cheap; marked steps read as deliberate, with no
   ghost bar; rank ties cued; Seats row.
5. Findings tied to rows, with `reasoning` beside them; Good collapsed.
6. Bias disclosure and rules footer.
7. **`mustStayHuman` control on gate and augmented cards** (not gate only), discrete, with its
   flag on the canvas card if belle wants one.
8. Slice 2 only: critique panel (distinct from computed content, author/date, stale banner, paste,
   `question-marker` findings, "about a marked step" label), stage roll-up.

---

## 9. Worked example, by hand

> **Labels below predate [decision 22](../decisions/22-baseline-documents-and-honest-categories.md)
> (2026-09-16).** Every number, threshold and precedence in §9.1/§9.2 is still correct — decision
> 22 changed zero arithmetic. Read **Bottleneck → Cost concentration** and **Good → Nothing
> flagged** throughout; **Could automate further → Cost lever** doesn't appear in either example.
> The one behaviour change decision 22 adds — a Cost-concentration row also reporting its own
> lever figure — isn't reflected in §9.1's `n4` walkthrough below, since `n4` is marked
> `mustStayHuman` and carries no lever either way.

### 9.1 LinkedIn post pipeline (`demoPipeline`), with the review step marked

**Inputs:** `runs` 500, `rate` €60, Claude Pro €20 × 1. `H(m) = €500 × m`. Steps: `n1` trigger →
`n2` agent "Draft LinkedIn post" (subscription, api 0.03, 20 min) → `n3` tool "Check writing-style
skill" (0 min) and `n2` → `n4` gate "Kimmo reviews & edits" (6 min, role "Kimmo",
**`mustStayHuman: true`**) → `n5` output. **As in the seed today, all `reasoning` is empty.** (With
§7's seed recommendation, `n4` would also carry a reasoning line, and flag 2 below would go away.)

**Process header**

| | |
|---|---|
| Manual → design → savings | **€13,000 → €3,020 → €9,980/mo (77%)** |
| Human touchpoints | **1 (was 2)** |
| Active human min/run | **26 → 6** |
| Handoffs / pickups | **1 / 1** (`n2 → n4`) |
| Kept human by decision | **1 of 1 human steps, €3,000/mo** |
| Per-minute price | **€500/mo** per by-hand minute |
| Seats vs API | covered API €15 vs seat €20: **the seat costs €5/mo more; breakeven 667 runs/mo**, at 500 |

**Ledger** (order: rank 1 `n2`; rank 2 `n4` (y 70), then `n3` (y 280))

| Row | Step | Type | By hand | Design | Saved | Share | Category | Lever (ghost bar) | Flags |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Draft LinkedIn post | agent · seat | €10,000 | €0 | €10,000 | 0% | Good | — | — |
| 2 | Kimmo reviews & edits | gate | €3,000 | €3,000 | €0 | **99%** | **Bottleneck** | **none (marked)** | must stay human · waits for a person · marked, but no reasoning |
| 2′ | Check writing-style skill | tool | €0 | €0 | €0 | 0% | Good | — | dead end · shares rank with row 2 |
| — | Seats (Claude Pro × 1) | pipeline | — | €20 | — | 1% | — | — | seat dearer than API by €5 |

What the marker changed on `n4`:
- **Before:** Bottleneck with a lever badge. Augmented at 50% would save €1,500/mo (50%), drawn as a
  ghost bar at €1,500.
- **After:** still **Bottleneck** (99% of cost; the marker never exempts a step). No ladder, no ghost
  bar, no "could save" sentence. The Bottleneck sentence switches to the marked template. "No
  reasoning" becomes the stronger "marked, but no reasoning says why".

**What the page would say** (computed, in rank order)

1. **Kimmo reviews & edits** carries 99% of this design (€3,000 of €3,020/mo): 6 min by hand every
   run. It's marked must stay human, so the levers are fewer minutes per run or fewer runs, not
   removing the person.
2. **Kimmo reviews & edits** is marked must stay human, but no reasoning says why.
3. The Claude Pro seat costs €5/mo more than running **Draft LinkedIn post** on the API at 500 runs.
   It pays off from 667 runs/mo.
4. 1 of 1 human steps is marked must stay human (€3,000/mo of human time kept by decision).
5. Nothing downstream receives **Check writing-style skill**'s result.
6. The run stops for a person once (Kimmo) and changes hands once in 3 steps.
7. *(collapsed, Good)* **Draft LinkedIn post** saves €10,000/mo (20 min by hand per run). **Check
   writing-style skill** is a new step: nothing by hand to save; costs €0/mo.

**What it would plot:** Row 1 is a long hollow bar with no solid bar. Row 2 has equal hollow and
solid bars at €3,000 in the Bottleneck colour, the must-stay-human badge, and **no ghost**. Row 2′
is empty. The Seats bar is a sliver at €20. No stage roll-up.

**What only a reader catches** (a critique would say this; the engine can't):
- **Purpose vs `runs`:** "a few posts a week" is ~12 runs/mo, not 500 (ASSUMED: 3/week). At 12 runs:
  design €92 (seat €20 + review €72), baseline €312, savings €220 (71%). The seat costs €19.64/mo
  more than the API (€0.36). The review drops to 78% (still a Bottleneck), and seats rise to 22%.
  Every amount is ~40× too high.
- **The marker agrees with the purpose** ("the review step is the whole point"), so a critique would
  `keep` it. If the 6 minutes turned out to be mostly mechanical editing, it could raise a
  `question-marker` finding suggesting a split into a marked sign-off gate and an unmarked augmented
  edit pass. It would do that openly, not as a silent automate suggestion.
- **Order:** the style check should run before the review (a `reorder` finding). That's also why it
  shows up as a dead end.

### 9.2 SDLC dev workflow (`sdlcPipeline`): the honest empty case (unchanged, no markers)

**Inputs:** `runs` 2,000, `rate` €60, Claude Team €20 × 3 = €60. **Every `manualMinutes` is 0.**
Chain: `s1` trigger → `s2` agent (seat) → `s3` gate PO → `s4` agent (seat) → `s5` tool CI → `s6` gate
Eng → `s7` tool staging → `s8` gate Release mgr → `s9` tool prod → `s10` agent (API, 0.004). All
staged, no output node, reasoning empty, no markers.

**Process header:** manual **€0** → design **€68/mo** (seats €60 + `s10` API €8) → savings **not
computable**. Touchpoints **3 (was 0)**. Active human min/run **0 → 0 (unmeasured)**. **Handoffs 6**
(`s2→s3`, `s3→s4`, `s5→s6`, `s6→s7`, `s7→s8`, `s8→s9`). **Pickups 3** (`s3`, `s6`, `s8`). Kept human
by decision **0 of 3**. Per-minute price **€2,000/mo**. Seats save €60/mo vs the API (€120),
breakeven 1,000, at 2,000.

**Categories:** all nine work steps are **Unmeasured**. Flags: `s3`, `s6`, `s8` waits for a person;
`s10` dead end; human steps have no reasoning. None unowned; no unchecked path (no output).

**What the page would say**

1. No step has by-hand minutes, so there's no manual baseline: savings, levers and "was N" can't be
   computed. The €68/mo design prices no human time.
2. **PO approves backlog entry**, **Engineer reviews & merges** and **Release approval** are priced
   at €0. **Each minute on any of them adds €2,000/mo.**
3. Seats are 88% of a design that prices no time for 3 human steps (€60 of €68), which makes them a
   bottleneck in cost terms only. They save €60/mo against the API; breakeven 1,000 runs/mo, you're
   at 2,000.
4. The run stops for a person 3 times (Product Owner, Eng on rotation, Release manager) and changes
   hands 6 times in 9 steps. None of the 3 human steps is marked must stay human.
5. No output step. Nothing downstream receives **Monitor & triage prod signals**' result.

**Contrast with today's panel:** `renderCostCallout` names **Monitor & triage prod signals** as the
priciest step (€8/mo, 12%). That's true, and it points at the least important thing in the pipeline.

A critique would add, for example: at 2,000 runs/mo the PO approves ~100 items a working day, so
either `runs` counts something else, or that gate can't be a per-run approval. It might also
recommend marking **Release approval** (`add-human`).

**Side note:** the SDLC seed demos this page as an empty case. Illustrative minutes (marked
`ASSUMED:` in `reasoning`) would be a separate seed decision for Kimmo.

---

## 10. Challenge (and what changed)

- **"'Bottleneck' and 'Good' overclaim."** ***Confirmed*** — [decision
  22](../decisions/22-baseline-documents-and-honest-categories.md), 2026-09-16. Kimmo chose the
  vivid words on 2026-09-15; the honesty was meant to rest on the definition lines next to the
  labels (§2.3), not a footer nobody reads. The risk named here — *"a Bottleneck row with a
  Waits-for-a-person badge will be read as 'work piles up here'"* — is exactly what happened on the
  Scrum SDLC baseline: the tool flagged **Implement the story** (the value-adding work) and called
  every queue-forming handoff **Good**. The definition line wasn't enough; the word won. Decision 22
  renamed the categories (**Cost concentration**, **Cost lever**, **Nothing flagged**) and rewrote
  the templates so the claim matches what a cost share actually is.
- **"The rules can only ever say 'automate more'."** Partly answered now. The marker lets Kimmo
  record where a person stays, and the page respects and counts it. The unchecked-path flag still
  argues for *adding* a human. Still true: nothing computable says an unmarked agent should become a
  person (§2.6, "How far this goes").
- **"The marker will be used to silence the page."** Marking everything removes every lever.
  *Mitigated, not prevented:* the kept-by-decision money total and the "marked, but no reasoning"
  flag make a blanket marking visible. The critique can question it openly.
- **"The marker should exempt a step from Bottleneck: it's a decision, stop nagging."** *Rejected.*
  The cost is real, and hiding it would make a marked design look cheaper than it is in the one view
  built to show where money sits. The marker changes the *advice* (fewer minutes, fewer runs), not
  the *diagnosis*.
- **"Gate only would be simpler, and belle already assumed it."** *Rejected:* on an augmented step,
  the ladder's last rung removes the person, which is exactly what the marker exists to stop. It's
  one more type in one validator check and one card control.
- **"The thresholds (25% / 10% / 5 min) are arbitrary."** Judgement calls, printed on the page as
  named constants. The 5-min guard misfired on the LinkedIn review. The marker is now the proper fix
  for that misfire, and it was the reason for adding it. *Kept.*
- **"A relative share makes a €60 seat line a Bottleneck."** Yes (SDLC, 88%). Shares carry the
  unmeasured caveat, and data gaps rank first. *Kept.*
- **"Handoffs depend on a free-text label."** Undercounts, never overcounts. *Accepted.*
- **"Linearising a branched graph into rows misleads."** Shared-rank cue; the canvas holds the
  structure. *Accepted.*
- **"Storing the critique is obvious."** Not decided by Kimmo. The recommendation is still chat only
  until two hand runs. *Kept.*
- **"A third view is product furniture."** `AGENTS.md` names process-level comparison as core. It
  reuses an existing toggle. *Kept.*

## Open questions for Kimmo (only ones that change the design)

1. **Critique storage** (still open): decide after two hand runs with
   [critique-brief.md](critique-brief.md). A yes ships §3.4 as slice 2.
2. **Seed:** mark "Kimmo reviews & edits" in `demoPipeline()` with a reasoning line (§7), so the
   demo shows the marker? It changes what the first-run page says.

**Sharpest unresolved objection:** the marker records where a person *stays*, never where a person
is *missing*. Beyond the unchecked-path flag, the computed page still can't say that an unmarked
agent step needs a named human. That answer stays with the critique, which isn't stored or checked,
until the document records risk.
