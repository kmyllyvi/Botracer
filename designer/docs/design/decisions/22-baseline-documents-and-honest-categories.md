# 22 — Baseline documents, and categories that claim only what they measure

> Owner: hal · Status: **binding design decision, nothing shipped** · Date: 2026-09-16
> Builds: `data` (after Kimmo signs off items in §10) · Wording: `belle` owns final copy once the
> claim below is fixed; every string in this doc is a *claim specification*, not final UI text.
> Trigger: two faults found by Kimmo on the Scrum SDLC baseline
> ([`pipelines/02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md)),
> tracked as `backlog.md` → BL-007 B1, B2, B5.
> - *"Baseline shouldn't report any 'savings' ever."*
> - *"Analysis focuses only on costs and calls it 'bottleneck' — bottleneck happens on delivery
>   level (time axis, not costs)."*
>
> Reads: [`product/pipeline-analysis.md`](../product/pipeline-analysis.md) §2, §9 ·
> [`ux/08-analysis-view.md`](../ux/08-analysis-view.md) §3.4, §4, §5, §7 ·
> [`decisions/14-analysis-view-shipped.md`](14-analysis-view-shipped.md) ·
> [`decisions/08-pipeline-subscriptions.md`](08-pipeline-subscriptions.md) §1.2 (the format-bump rule) ·
> [`decisions/16-iterations.md`](16-iterations.md) §1.5 (the scoped exception to it) ·
> `product/parking-lot.md` ("Time as a second value axis").
> Checked against `index.html` 2026-09-16: `LEVELS` (~1179), `validatePipeline` level branch
> (~2034), `DOC_LEGEND` (~2117), `pipelineDoc` (~2146), `pipelineTotals` (~3719),
> `renderVerdict` (~3829), `renderCostCallout` (~3991), `BOTTLENECK_SHARE`/`AUTOMATE_SAVE_SHARE`/
> `GATE_MINUTES_GUARD` (~4042), `leverFor` (~4106), `categoryFor` (~4129), `CATEGORY_LABEL` (~4138),
> `analyzeProcess` (~4191), `buildLedgerRows` (~4238), `analysisHeaderHtml` (~4291),
> `categoryLegendHtml` (~4383), the findings templates (~4511–4665).

---

## Finding

Both faults are the same mistake made twice: **the tool states a claim its arithmetic does not
support, and the claim is louder than the number.**

- *manual → design → savings* is a **comparison between two documents' worth of assumptions**, and
  a baseline is only one of them. It has no design. Every panel of the triptych, the percentage
  chip and the Analysis money line answer a question that should never have been asked of it. On
  the Scrum baseline the tool reports a **5% saving on a process with zero AI in it**.
- *Bottleneck* is a **throughput** word. `analyzeProcess()` computes `share ≥ 25%` of design cost.
  On the baseline it flags **"Implement the story"** — the value-adding work — and classifies every
  queue-forming handoff as **Good**. The advice implied is exactly backwards.

Neither needs new arithmetic, a time axis, or a new field. **This decision changes zero formulas
and adds zero fields.** It adds one accepted *value* to an existing field, suppresses one frame,
and renames three claims. Everything it touches is words and which words are allowed to appear.

**Where I disagree with Kimmo and with the brief, up front** (argued in §8): his instruction is a
floor, not a ceiling. The invented counterfactual problem is not confined to baselines — a crawl
document inherits the same five invented tool minutes inside its headline saving — so suppressing
the frame on baselines fixes the loudest instance and leaves the quiet one. §2.2 therefore also
corrects the *general* claim on every document. And renaming "Good" (§6.3) reverses a word Kimmo
chose himself on 2026-09-15 and has not re-opened; that one is mine, and it is listed in §10.

---

## 1. What `config.manualMinutes` means — settled

### 1.1 The rule (unchanged field, corrected claim)

> **`config.manualMinutes` on any priced step is the by-hand time that step would take, per
> occurrence, if the non-human parts of this document did not exist.**
>
> On `gate` and `augmented` it is *per person, per occurrence* and is usually **observable**,
> because the person is in the step today. On `agent` and `tool` it is the *combined* by-hand
> time of everyone involved (decision 16 §1.2) and is necessarily **counterfactual**, because the
> machine is the reason nobody does it by hand.
>
> The field has **one** meaning — *the manual alternative* — and **two** evidential qualities. The
> document does not record which, and the engine must never imply that it does.

### 1.2 The option chosen, and why the other two are rejected

B1 put three options on the table. **Chosen: keep the field, keep one meaning, fix the claim, and
suppress the frame at document level (§3).**

| Option | Verdict | Why |
|---|---|---|
| **Force `manualMinutes = 0` on `tool` in a baseline** | **Rejected** | It destroys data the author deliberately typed. Either the validator drops it (silently repricing an imported document — precisely what 08 §1.2 exists to prevent) or the engine hides it (a number on the card that does nothing). It also couples a *document-level ambition label* to *per-node value semantics*, so flipping a baseline to crawl would have to **restore** values the tool threw away. And it is a lie in the other direction: the team's existing tooling dividend is real information the baseline is the right place to record. |
| **Split the field** (`manualMinutes` + `counterfactualMinutes`) | **Rejected** | The split pretends an evidential distinction the document cannot actually draw. Every gate minute in the Scrum baseline is as invented as every tool minute — §7 of that doc says so outright: *"every number above is defensible and none is measured."* A split by node type would certify twelve guesses as observations. It also doubles the priced-card field count during crawl, and immediately raises "which one does the ledger plot?", i.e. a second baseline axis. |
| **Keep the counterfactual and label it** | **Chosen** | Zero contract change, zero migration, zero new fields. The fault was never the number; it was the sentence wrapped around it. |

**Migration / compatibility consequence: none.** No field is added, removed, renamed or revalidated.
`validatePipeline`, `pipelineDoc`, `persist`, `snapshotWorkspace` and every stored pipeline are
untouched by §1.

### 1.3 The claim correction this forces on *every* document, not only baselines

Two shipped labels state as fact what is a counterfactual. They are wrong on the seeds too, and
they are the cheapest honest fix in this document:

| Where | Today | Binding claim | Why |
|---|---|---|---|
| `renderVerdict` panel 1 (`v-cap`) | **"Manual today"** | **"If done by hand"** | On the Scrum baseline, €24,318 is *not* what the team spends today. €23,040 is. The extra €1,278 is what five tools would cost if they vanished. "Today" is false on any document containing an agent or a tool — which is all of them. |
| Verdict chip and Analysis header | **"12 human touchpoints (was 17)"** | **"12 human touchpoints · 17 by hand"** | "Was" asserts history. The baseline never had 17; it has 12, and would have 17 without its tooling. `baselineTouch` is a counterfactual count, and the word "was" is the only thing making it a false claim. |
| `#savingsSummary` row 3 | **"You save"** | **"Cheaper than by hand"** (label unchanged in meaning, but it must name the comparand) | "You save" implies money moving relative to the status quo. It is a delta against a counterfactual. |
| Verdict chip | **"77% cheaper than by hand"** | *survives unchanged* | This one already names its comparand. It is the model for the other three. |

Nothing above changes a number. `belle` owns the final strings.

---

## 2. What a baseline document displays instead of the savings triptych

### 2.1 The principle

> **A savings figure is only meaningful when the document states what it is being compared
> against. A baseline states nothing to compare against, so the tool must not compute, display,
> label or chip a saving for it — including a saving of zero.**

A baseline still has three things that are entirely real and that the tool already computes
correctly: **a total cost per iteration, a set of human touchpoints, and structure.** That is the
honest headline.

### 2.2 The verdict bar on a baseline

| Element | Design / unlabeled document (today, unchanged) | **Baseline document** |
|---|---|---|
| `#verdictMoney` | three `v-block`s with two `→` arrows | **one** block: `This process · €23,040/sprint`, secondary `€49,920/mo` when an iteration is set. No arrows, no strike-through, no "You save" block. |
| `#verdictChips` money chip | `77% cheaper than by hand` / `N% dearer` | **absent.** Never a `0% cheaper` chip, never a "nothing to compare" chip in the money slot. |
| `#verdictChips` touchpoint chip | `12 human touchpoints (was 17)` | `12 human touchpoints` — the counterfactual half is dropped, not relabeled. A baseline is not the place to argue about tooling it already owns. |
| Frame note | — | one quiet line: *"Baseline — this process as it runs. Nothing to compare it against yet."* |
| `#savingsSummary` | manual / design / save rows with `.s-formula` lines | **composition**, not comparison: `This process · €23,040/sprint`, formula `seats / sprint + Σ step costs (× people × times)`. The manual and save rows and their formulas are absent. |
| `#costCallout` | priciest-step sentence (decision 08 §3.4 templates, extended by 16 §4.3) | **kept**, restricted to templates with **no savings clause**. Naming the priciest step is a composition statement and is the single most useful line a baseline produces. |
| Top "Est. cost" chip | full design cost per iteration | **unchanged.** It was never a comparison. |

**The empty state must not fire on a baseline.** Today, `t.baseline <= 0` renders *"Set 'by-hand'
minutes on the steps to compare this design against doing it manually."* A baseline with no
by-hand minutes anywhere is the **ideal** baseline — it is a document that refused to invent
counterfactuals. Scolding it is the worst possible outcome of this change. On `level: "baseline"`
the `t.baseline <= 0` branch is skipped entirely and §2.2's single-block bar renders. (Edge case
E2, §7.)

### 2.3 The Analysis view on a baseline

| Element | Design (unchanged) | **Baseline** |
|---|---|---|
| `analysisHeaderHtml` money line | `€24,318 → €23,040 → €1,278/sprint (5% saved)` | `€23,040/sprint`, secondary `€49,920/mo`. No arrow, no percentage. |
| No-baseline banner (`gapBannerHtml`) | fires when `baseline <= 0` | **never fires.** Same reason as §2.2. |
| Human touchpoints stat | `12 (was 17)` | `12` |
| Active human effort stat | `337.75 → 320 person-hours / sprint` | `320 person-hours / sprint` — one figure, the one that is true. |
| Handoffs · Pickups · Per-minute price · Kept-human · Seats/breakeven | unchanged | **unchanged.** None of these is a comparison against a counterfactual. The breakeven in particular survives: seats-vs-API compares two ways of paying for *this* document, not this document against an imagined one. |
| Ledger "this design" bar | solid bar, labeled *this design* | solid bar, labeled **"this process"**. Same number, same geometry. |
| Ledger "by hand" hollow bar | hollow bar per step | **kept** — see §2.4. |
| Ghost / lever bar | drawn when a lever exists | **kept.** "Which step could move one rung" is the single most useful question to ask *of* a baseline: it is the input to designing crawl. Suppressing it would make a baseline less useful than a design for the one job it exists to do. |
| Findings tier 1 (no-baseline) | fires when `baseline <= 0` | replaced by one baseline banner: *"This is a baseline: it records the process as it runs, so there is no design to compare it against and no saving to report."* |

### 2.4 The one carve-out, stated so Kimmo can overrule it

Read literally, *"baseline shouldn't report any savings ever"* could also mean "don't show the
by-hand column at all". **I keep it, per step, on the ledger only**, because:

- the hollow bar is a *per-step fact about that step*, not a headline;
- the team's existing tooling dividend is genuine and the baseline is where it belongs;
- removing it would also remove the ghost bars, which is where the crawl design comes from.

The rules that make this safe, and which are binding:

> On a baseline document, the by-hand counterfactual may appear **only** as a per-step hollow bar
> on the ledger and in **at most one** finding. It may **never** appear as a total in the verdict
> bar, the Analysis money line, a chip, a percentage, or the word "save".

The permitted finding, on a baseline where any `tool` or `agent` step carries minutes:

> *"Five tool steps carry by-hand counterfactuals totalling €1,278/sprint — an estimate of what the
> team's existing tooling replaces. It is not a saving from this document: this document has no
> design."*

If Kimmo wants the column gone entirely, §10 item 2 is where he says so; the change is then a
suppression, not a redesign.

---

## 3. How the tool knows it is a baseline — the contract

### 3.1 `level` gains a fourth value and becomes behavioural

```
LEVELS = ["baseline", "crawl", "walk", "run"]
```

`baseline` sits **first**: it is the zero point of the same "how automated is this whole process"
axis the other three already sit on, not a new axis. That is the entire semantic claim, and it is
what keeps this inside the existing field.

| | |
|---|---|
| Key | `level` (pipeline level, existing, v2) |
| Type | string |
| Accepted values | `"baseline"`, `"crawl"`, `"walk"`, `"run"`, case-insensitive (the existing `String(raw.level).trim().toLowerCase()` already handles this), or `""` / absent |
| Default, new pipeline | `""` — **unchanged.** See §3.3. |
| Unknown value on import | one warning, level dropped to `""`, **never a rejection** — existing behaviour, wider list. Message: `` unknown level "x" — expected baseline, crawl, walk or run. `` |
| Export | unchanged key, unchanged position (between `purpose` and `iteration`) |
| Behaviour | `"baseline"` **suppresses the savings frame** per §2. `"crawl"`, `"walk"`, `"run"`, `""` and absent behave **exactly as today.** |
| Pipeline select label | `name · baseline` — free, via the existing `LEVELS.indexOf(p.level) !== -1` check |
| Analysis level pill | reads `baseline`; its `data-level="baseline"` gets its own CSS treatment (`belle`) — it must **not** reuse the `--accent` fill the three ambition levels share, because it is a different kind of statement |

**What happens to existing values.** Nothing. A `crawl`/`walk`/`run` document imports, prices,
renders and exports byte-identically. A `""` or absent document does too — and that matters,
because it is the status quo for every pipeline in storage and both seeds.

### 3.2 `DOC_LEGEND` sentence

Appended to the existing `level` legend text:

> `level` is how automated this whole process is: `baseline` (as it runs today, nothing to compare
> it against), then `crawl`, `walk`, `run`. A `baseline` document reports its cost and structure
> only — no savings figure, because it names no design to compare against. An unrecognised value is
> ignored on import.

### 3.3 Why the default stays `""` and not `"baseline"`

Tempting argument: most first drafts are as-is maps, so default to baseline. **Rejected.** The cost
of a wrong default is asymmetric. Defaulting to `""` costs an unset dropdown — visible, trivially
fixed. Defaulting to `"baseline"` silently removes the tool's main output (the savings comparison)
from every new pipeline, and the author has no reason to look for a dropdown to explain a missing
panel. Absent means "not stated", and "not stated" must keep behaving as it does today.

### 3.4 Format stays `gate-and-ledger/v3`, and this needs **no** exception

The brief asked me to justify rather than assume, and to weigh decision 16 §1.5 — whose exception
is explicitly scoped and does not carry. Against decision 08 §1.2's three bump criteria:

1. **Does an existing field's meaning change?** **No.** `level` already means "how automated is
   this whole process". `baseline` is a fourth point on that same scale. Compare decision 16, which
   *did* meet this criterion: `runs` changed from "per month" to "per iteration".
2. **Would omitting the field be ambiguous?** **No.** Absent/`""` means "no level stated" and keeps
   today's display. A baseline that doesn't say it is one is indistinguishable from an unlabeled
   design — which is exactly the status quo this value *improves*, not an ambiguity it introduces.
3. **Would an old build silently misprice the document?** **No, and this is the decisive
   difference.** `level` enters no formula, before or after this change. An old build reading
   `level: "baseline"` drops it to `""` **with a warning it already emits** and computes every
   figure identically. What it loses is the *suppression of a frame* — it shows the savings triptych
   it shows today. That is a visible display regression on an explicitly warned-about value, not a
   silent mispricing.

So this is the `config.stage` / `config.mustStayHuman` precedent (additive, no bump, no migration),
not decision 16's exception. **I do not need 16 §1.5 and I am not citing it.** `format` stays
`gate-and-ledger/v3`, `ACCEPTED_FORMATS` is untouched, and there is no migration.

### 3.5 The objection to `level` as the switch, recorded now so lineage doesn't fight it

`level: "baseline"` is a **stand-in for a structural fact the document cannot yet state: that it
names no source to be compared against.** The structurally correct rule is the one
BL-007a
is going to make possible anyway:

> Suppress the savings frame when the document names no source document. Show a saving *relative to
> the named source*, not relative to a per-node counterfactual, when it does.

That rule is strictly better: it fixes B1's quiet half too (a crawl variant would then report its
saving against the baseline, not against five invented tool minutes), and it makes "savings"
mean the same thing in the comparison surface as in the verdict bar.

**Recommendation, binding on BL-007a's design, not on this build:** when lineage lands, lineage
becomes the switch and `level: "baseline"` degrades back to a label. Building it the other way
round — hardening `level` into the permanent cost-model switch — would make lineage arrive as a
competing source of truth for the same question. `data` should implement §2/§3 as a single
`isBaseline(p)` predicate with one call site per suppressed element, so the predicate's *body* can
change later without touching the render code.

---

## 4. Fault 2: what the 25% category actually measures

### 4.1 The prohibition, stated first

> **The tool must not synthesise a bottleneck from cost data.** No computed classification, ledger
> pill, finding template, legend line, chip or constant name may use the word "bottleneck" or any
> synonym that claims throughput (*"constraint"*, *"chokepoint"*, *"where work piles up"*, *"slows
> delivery"*).
>
> The word is permitted in exactly one place: a footer line saying what the tool **cannot** say —
> *"This page prices effort. It has no wait or queue times, so it cannot tell you where delivery is
> constrained."* — with a pointer to the time axis (§9).
>
> **Nor may value-add be synthesised.** A tempting patch is to use `config.stage` (`build` = real
> work, `plan` = overhead) to tell "the work" from "the constraint". That is a judgement the stage
> field was never asked to carry, and it would be the same error in a new costume. Refused.

### 4.2 The four categories: what each asserts, before and after

Precedence is unchanged: **Unmeasured > (25% share) > (10% lever) > (residual)**, first match wins.
Every threshold, every formula and every row's category on every existing document is **identical**
before and after. This table changes only what the tool claims about them.

| # | Today's label | What it actually computes | What the label claims | **Binding new label** | **Binding new claim (definition line)** |
|---|---|---|---|---|---|
| 1 | **Unmeasured** | human step with `manualMinutes = 0`, or `baseline = 0` pipeline-wide | a number is missing | **Unmeasured** *(survives)* | *"A number this step's analysis depends on is missing."* — unchanged. §6.2 records its one real gap. |
| 2 | **Bottleneck** | `nodeDesignCost(n) / pipelineTotals().design ≥ 0.25` | this step constrains throughput | **Cost concentration** | *"25% or more of what this process costs sits in this step. That is where the money is, not necessarily where the delay is: this document records effort, not waiting."* |
| 3 | **Could automate further** | one ladder rung saves `≥ 0.10 × design`, step not marked | this step should be automated, and it is feasible | **Cost lever** | *"Moving this step one rung up the automation ladder would cut cost by 10% or more, before model cost. It ranks by money only: the document has no throughput, quality or risk data to say whether it should move."* |
| 4 | **Good** | none of the above matched | this step is fine | **Nothing flagged** | *"Neither a large share of cost nor a 10%-or-more cost lever. That is all this document can say about it — it has no wait, quality or risk data."* |

Constants are renamed with the categories, because the rules footer prints them by name:

| Today | Binding | Value |
|---|---|---|
| `BOTTLENECK_SHARE` | `COST_CONCENTRATION_SHARE` | `0.25`, unchanged |
| `AUTOMATE_SAVE_SHARE` | `COST_LEVER_SHARE` | `0.10`, unchanged |
| `GATE_MINUTES_GUARD` | `GATE_MINUTES_GUARD` | `5`, unchanged |

`CATEGORY_LABEL` and the `data-category` attribute keys (`bottleneck`, `automate`, `good`,
`unmeasured`) are internal wire names. **Rename the display labels; `data`'s call whether to rename
the internal keys.** If they stay, they need the same comment the `gate`/"Human actor" rename
carries in `AGENTS.md` — internal key stable, UI label different, deliberate.

### 4.3 Sentence templates: the backwards advice, removed

The label was only half the harm. The **Bottleneck** template's closing clause is where the
backwards advice actually lives:

| Case | Today's closing clause | Binding replacement |
|---|---|---|
| gate, unmarked | *"A human actor saves nothing, so the lever is the step itself."* | *"One rung up ({rung}) would cut {¤lever}/{unit}, before model cost — money only; the document can't say whether this step should move."* |
| gate/augmented, marked | *"…so the levers are fewer minutes, fewer people, or fewer times per {unit}, not removing the person."* | **survives**, it is already factual and already respects the marker. |
| augmented, unmarked | *"The lever is the human share ({p}%), not the model."* | *"{p}% of its by-hand time is still human; that share is what a change here would move."* |
| agent | *"The lever is the price per run, or a seat."* | *"Its cost is price per run × count; a seat is the alternative way to pay for it."* |

**One small behaviour addition, and the only thing here that is not a pure rename.** Today, a step
that is both the cost concentration *and* carries the pipeline's largest lever has that lever
**hidden**, because precedence stops at category 2 and the lever is only reported by category 3. On
the Scrum baseline this hides the single biggest arithmetic fact in the document: *Implement the
story*'s one-rung lever is **€6,912/sprint (30% of design)**, larger than every other lever
combined, and the page never mentions it. `leverFor()` already computes it for every row.

> **Binding:** a Cost-concentration row shows its lever figure (ghost bar and the clause above) when
> one exists and the step is not marked must-stay-human. It is reported as **a number, not a
> recommendation**, carrying the same "money only, before model cost" caveat as category 3.

This is in scope because it removes a wrong *omission* created by the same category error, uses an
already-computed value, and adds no new metric.

### 4.4 Other places the word leaks

| Where | Today | Binding |
|---|---|---|
| Seat finding (`seatShare >= BOTTLENECK_SHARE`) | *"…which makes them a bottleneck in cost terms only."* | *"…which makes seats the largest single line in a design that prices no time for {k} human steps."* |
| `categoryLegendHtml` | four definition lines | the four in §4.2's last column |
| Rules footer | prints `25% / 10% / 5 min` under the old names | same numbers, new constant names, **plus** the §4.1 "cannot say" line and the §9 pointer |
| `pipeline-analysis.md` §2.3, §2.7 | source of all of the above | reconciled, not edited here (§11) |

---

## 5. Worked example: the Scrum baseline, before and after

All figures from
[`02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md) §3, with
`level: ""` → `level: "baseline"` and no other edit to the document.

**Inputs:** `iteration {sprint, 2}`, `runs 12`, `rate €72` (€1.20/person-minute), `subscriptions []`,
19 nodes (1 trigger, 12 gate, 5 tool, 1 output), `ipm = 13/6 = 2.1667`.

### 5.1 The verdict bar

| | Today (wrong) | **After** |
|---|---|---|
| Money | `Manual today €24,318/sprint → This design €23,040 → You save €1,278` (secondary `€52,689 → €49,920 → €2,769/mo`) | `This process · €23,040/sprint` (secondary `€49,920/mo`) |
| Chips | `5% cheaper than by hand` · `12 human touchpoints (was 17)` | `12 human touchpoints` |
| Frame note | — | *"Baseline — this process as it runs. Nothing to compare it against yet."* |
| `#savingsSummary` | three rows + three formulas | `This process €23,040/sprint`, formula `seats / sprint + Σ step costs (× people × times)` |
| `#costCallout` | priciest-step sentence | **unchanged** — *Implement the story*, €13,824, 60% |
| Est. cost chip | `€23,040 / sprint` | **unchanged** |

**The €1,278 disappears from every headline.** Not because it was recomputed — it wasn't — but
because it was never an answer to a question this document asks.

### 5.2 The Analysis header

| Stat | Today | **After** |
|---|---|---|
| Money | `€24,318 → €23,040 → €1,278/sprint (5% saved)`, secondary `€52,689 → €49,920 → €2,769/mo` | `€23,040/sprint`, secondary `€49,920/mo` |
| Human touchpoints | `12 (was 17)` | `12` |
| Active human person-hours / sprint | `337.75 → 320` | `320` |
| Handoffs in the process graph | `14` | `14` — **still wrong, and untouched here.** That is B3, a modelling fault (six invented edges), not a claim fault. Named, not fixed. |
| Pickups in the process graph | `12` | `12` — same caveat |
| Kept human by decision | `0 of 12` | `0 of 12` |
| Per-minute price | `€14.40/sprint` | `€14.40/sprint` |
| Seats | `breakeven.kind = "none"` → empty | empty |
| Level pill | `—` | `baseline` |

### 5.3 The categories

Arithmetic identical; `COST_LEVER_SHARE × design = €2,304/sprint` is the lever threshold.

| Step | Design €/sprint | Share | Today | **After** | Lever |
|---|---|---|---|---|---|
| Implement the story | 13,824 | **60%** | Bottleneck | **Cost concentration** | **€6,912 (30%)** — today hidden by precedence, now shown (§4.3) |
| Sprint planning | 1,728 | 7.5% | Good | Nothing flagged | €864 (3.8%) — below threshold |
| Daily standup | 1,440 | 6.3% | Good | Nothing flagged | €720 (3.1%) |
| QA verifies the story | 1,296 | 5.6% | Good | Nothing flagged | €648 (2.8%) |
| Sprint review / demo | 1,080 | 4.7% | Good | Nothing flagged | €540 |
| Sprint retrospective | 864 | 3.8% | Good | Nothing flagged | €432 |
| Backlog refinement | 756 | 3.3% | Good | Nothing flagged | €378 |
| Peer code review | 648 | 2.8% | Good | Nothing flagged | €324 |
| PO writes the story | 576 | 2.5% | Good | Nothing flagged | €288 |
| On-call triage | 432 | 1.9% | Good | Nothing flagged | €216 |
| Manual regression pass | 288 | 1.2% | Good | Nothing flagged | €144 |
| Release go/no-go | 108 | 0.5% | Good | Nothing flagged | €54 |
| 5 × tool | 0 | 0% | Good | Nothing flagged | none (ceiling) |
| **Totals** | | | 1 Bottleneck, 16 Good, 0 Cost lever | **1 Cost concentration, 16 Nothing flagged, 0 Cost lever** | |

**This is the whole point of the rename, in one row.** "Implement the story is a Bottleneck at 60%"
is an instruction to attack the engineering. "Implement the story is 60% of what this process costs
— that is where the money is, not necessarily where the delay is" is a fact, and it is the fact
that makes §4 of the design doc (a quarter of the sprint is meetings) findable rather than
contradicted.

And the 16: "**Good**" told a reader that the handoff to QA, the wait for a reviewer and a release
train that leaves every other sprint are *fine*. "**Nothing flagged**" tells them the truth — the
tool looked at two money thresholds and found nothing, and has no data about any of the three
things that actually gate a Scrum team's delivery.

### 5.4 The findings list

| # | Today | **After** |
|---|---|---|
| 1 | *"Implement the story carries 60% of this design (€13,824 of €23,040/sprint): 960 min × 12 / sprint. A human actor saves nothing, so the lever is the step itself."* | *"Implement the story is 60% of what this process costs (€13,824 of €23,040/sprint): 960 min × 12 / sprint. That is where the money is, not necessarily where the delay is. One rung up (augmented at 50% human share) would cut €6,912/sprint, before model cost — money only; the document can't say whether this step should move."* |
| 2 | — | **new, top of list:** *"This is a baseline: it records the process as it runs, so there is no design to compare it against and no saving to report."* |
| 3 | — | **new (§2.4):** *"Five tool steps carry by-hand counterfactuals totalling €1,278/sprint — an estimate of what the team's existing tooling replaces. It is not a saving from this document: this document has no design."* |
| 4 | *"No reasoning recorded for why X is shaped this way"* × 12 | unchanged here — that is **B4**, `belle`'s collapse/cap, out of scope |
| 5 | *"16 Good steps"* (collapsed) | *"16 steps with nothing flagged"* (collapsed) |
| 6 | pickups/handoffs sentence | unchanged (still carries B3's wrong counts) |

---

## 6. Do Unmeasured and Good survive on a human-heavy document?

### 6.1 Good — no. It does not survive, and it is the worst of the four.

"Good" makes a verdict claim from a **residual**. A step lands there by failing two money tests,
and the label converts that absence of evidence into approval. On the agent-heavy seeds this was
invisible (a `Good` agent step genuinely did save €10,000/mo, so the word accidentally landed).
On the baseline it is applied to **16 steps, including every queue-forming handoff and every
ceremony** — which is exactly the set of steps a scrum master would look at first. The tool
actively vouches for them.

Renamed to **Nothing flagged** (§4.2). The rename costs nothing arithmetically and is the single
highest-value word change in this document. **It reverses a word Kimmo chose himself and has not
re-opened — §10 item 1.**

### 6.2 Unmeasured — yes, with one gap named

The claim (*"a number this step's analysis depends on is missing"*) is exactly what the rule
computes. It survives verbatim. One real gap, named not fixed:

> A human step with `manualMinutes = 0` is flagged. An **agent or tool** step with `0` is flagged
> only when the *whole pipeline* has no baseline. So a document with 12 measured gates and 5 tools
> at zero reports **no data gap at all**, while half its by-hand column is silently missing — and
> its savings figure silently shrinks by exactly the amount the author declined to invent.

That is B1 seen from the other side, and it means **the honest author is punished**: refusing to
invent counterfactuals makes your design look worse, with no flag saying why. It does not bite on
baselines after §2 (there is no savings figure to shrink). It still bites on crawl/walk/run.
**Not fixed in crawl** — the fix is either a third Unmeasured sub-rule or the lineage rule of §3.5,
and the latter dissolves it. Recorded in §10 item 3.

### 6.3 Cost lever — the name survives in spirit, the claim does not

"Could automate further" asserts two things the engine cannot check: that automating it is
**feasible**, and that it **should** happen. It knows one thing: a defined ladder rung, priced,
clears a money threshold. Renamed **Cost lever**, with the claim scoped to money (§4.2) and the
template stripped of "should" (§4.3). The category itself is kept — it is the most actionable
output on the page and the direct input to designing crawl from a baseline.

---

## 7. Edge cases

| # | Case | Binding behaviour |
|---|---|---|
| E1 | `level: "baseline"` on a document that **does** contain agents, augmented steps and seats | Legal and expected — many real baselines already contain AI. The frame is still suppressed (it names no source), the cost is still shown, the seats-vs-API breakeven is still shown. `baseline` says "this is what we do", not "this has no AI". |
| E2 | Baseline with **every** `manualMinutes = 0` | The best case, not an error. `renderVerdict`'s `t.baseline <= 0` empty state, `gapBannerHtml` and the no-baseline finding **all skip**. §2.2's single-block bar and §2.3's header render normally. |
| E3 | Baseline where every priced step is also 0 cost (empty or unpriced) | The existing empty-pipeline / unpriced states are about *missing cost*, not missing comparison. Unchanged. |
| E4 | Switching the level dropdown `baseline ↔ crawl` in the UI | Pure re-render. No node data changes, nothing is dropped or restored, `persist()` writes the new value, undo/redo already carries `level` (`snapshotWorkspace` ~2299). Numbers are identical either way; only the frame differs. |
| E5 | Batch paste of four variants including a baseline | Each pipeline renders its own frame independently. No cross-document state. |
| E6 | `augmented` step on a baseline whose design cost exceeds its own by-hand minutes | The per-step `dearer` flag **survives** (it is a per-step fact, not a headline), reworded to name its comparand: *"costs more than the by-hand alternative recorded for it."* |
| E7 | `mustStayHuman: true` on a baseline step | Permitted by the engine. The design doc argued a baseline shouldn't pre-judge (§7 of `02-scrum-sdlc-baseline.md`), but that is an authoring convention, not a validation rule. No validator change. §10 item 6. |
| E8 | A `baseline` document opened in a build predating this decision | `level` dropped to `""` **with the warning the validator already emits**, savings triptych shown as today, every number identical. Loud, not silent (§3.4 criterion 3). |
| E9 | A `baseline` document with `mustStayHuman` on the concentration row | The lever addition of §4.3 respects the marker exactly as category 3 does: marked ⇒ no lever, no ghost bar, marked sentence template. |
| E10 | `COST_CONCENTRATION_SHARE` on a 3-node pipeline | Every priced step can exceed 25%, so everything reads "Cost concentration". True but useless. Threshold unchanged in this decision; flagged as §10 item 7. |
| E11 | `level: "BASELINE"` / `" Baseline "` on import | Accepted — the existing `trim().toLowerCase()` handles it. No new normalisation code. |
| E12 | A `""`-level document that *is* a baseline in fact | Behaves as today (savings frame shown). The tool cannot know, and must not guess. This is the residual hole that §3.5's lineage rule closes. |

---

## 8. Challenge: arguing against my own conclusions

1. **"You accepted Kimmo's framing wholesale on fault 1."** Not quite, and the disagreement is the
   important part: **suppressing the frame on baselines fixes the loudest instance of B1 and leaves
   the quiet one intact.** A crawl variant derived from this baseline inherits all five invented
   tool counterfactuals *inside its headline saving* and reports them with full confidence. §1.3 and
   §3.5 are my attempt to say so; neither fully closes it. The honest statement is that **this
   decision makes the tool stop lying about baselines and only makes it slightly less wrong about
   designs.**
2. **"`level` is the wrong switch and you say so yourself, then build it anyway."** Yes. §3.5 is a
   concession dressed as a recommendation. The defence is proportionality: the correct switch needs
   lineage, lineage is BL-007a, BL-007a is blocked on this decision, and shipping nothing until
   lineage exists means the tool keeps reporting a 5% saving on an AI-free process for weeks. The
   `isBaseline(p)` predicate is the hedge, and a thin one.
3. **"Keeping the by-hand column on baselines contradicts 'never report savings'."** The strongest
   objection to §2.4. My line — headline versus per-step fact — is a real distinction but a
   *defensible* one rather than an *obvious* one, and a reader who mentally sums twelve hollow bars
   has reconstructed the forbidden number. The mitigation (one finding, no percentage, no chip) is
   friction, not prevention. If Kimmo reads §2.4 as weaselling, he is not wrong, and §10 item 2 is
   a one-line kill switch.
4. **"'Cost concentration' is not a word anyone says."** True, and "Bottleneck" was chosen partly
   because it was vivid. The rename trades memorability for accuracy on exactly the document type
   where accuracy started mattering. If it reads as bureaucratic in use, the right response is a
   better honest word (`belle`'s job), **not** the old one back.
5. **"'Nothing flagged' is a double negative and reads like a failure."** Also true, and it is the
   point: the tool *did* fail to find anything, because it has two money thresholds and no flow
   data. A reader who feels that absence is being told something true. The alternative I rejected,
   "Settled" (`ux/08` §4.4 already floats it), is warmer but sneaks the verdict back in.
6. **"Showing the lever on a concentration row re-introduces 'attack the work'."** The sharpest
   objection to §4.3. €6,912 next to "Implement the story" *is* a suggestion to automate
   engineering, however carefully it is worded. My defence: the number is true, it is the largest
   lever in the document, hiding a true number to prevent a misreading is a worse habit than
   labelling it — and the reader designing crawl from this baseline needs it. But I would not
   fight hard for this one; it is the most droppable item in the doc.
7. **"You changed four labels and fixed no metric."** Correct, and deliberate. Part 1 of B5 was
   scoped as exactly that. The risk is that renaming feels like progress and the time axis (§9)
   stays parked forever because the page no longer visibly lies. Stated so it can be watched.
8. **"The baseline's Handoffs (14) and Pickups (12) are still wrong and you're shipping a page that
   prints them."** Yes. B3 is a modelling fault — six invented edges — not a claim fault, and
   fixing it needs off-flow nodes, which is a contract change. This decision leaves a page that is
   honest about cost and still wrong about structure, which is an uncomfortable half-state and the
   correct one to be in given the crawl guardrail.
9. **"Where Kimmo is wrong."** One place, small: *"bottleneck happens on delivery level (time axis,
   not costs)"* is right about bottlenecks but slightly understates the fault. The category error
   is not that the tool used a time word for a cost measure; it is that **it used a verdict word for
   a measurement** — and it did that four times, not once. "Good" is the same error and he did not
   name it. That is why §6.1 goes beyond the brief.

---

## 9. The time axis: sharpening the parking-lot case, not designing it

Out of scope here and out of stage. What §4.1's prohibition costs us, and what it would take to
earn the word back, is folded into
`product/parking-lot.md` → "Time as a second value axis". The
sharpened case, in summary:

- The baseline is the **first document that proves the gap**, not just argues it: the one step the
  tool flags is the value-adding work, and the three things that actually gate delivery (handoff to
  QA, wait for review, a release train leaving every other sprint) are individually cheap and
  unflagged.
- **Effort ≠ elapsed.** The engine has person-minutes only. A standup is 15 minutes elapsed and 2
  person-hours of effort; the tool knows only the second. No throughput claim is possible from that
  number alone, at any threshold.
- **The cheapest honest first rung already has its data.** A step with `perIteration` *lower than
  the rate work arrives* imposes waiting on everything upstream — the release train at
  `perIteration: 0.5` is the baseline's real constraint, and it is derivable from `perIteration` +
  `iteration.weeks`, both of which already exist. That is a **structural latency flag**, not a
  bottleneck, and it still needs a cadence-to-calendar claim the cost engine does not make. It is
  the right first thing to build when the epic is promoted — and it is explicitly **not** being
  designed here.

---

## 10. Unresolved, or needs Kimmo

> **Resolved 2026-09-16 (Kimmo), items 1, 2 and 4 — all three his agreement with hal's
> recommendation. `data` is unblocked on these; items 3 and 5–8 stand as written.**
>
> 1. **"Good" → "Nothing flagged" is approved.** Kimmo's 2026-09-15 choice of the word "Good" is
>    superseded; `pipeline-analysis.md`'s "Kimmo's decisions" item 1 must be marked as such rather
>    than silently overwritten. His reasoning matched §6.1: it is a verdict the tool cannot
>    support, and correcting one verdict-word while leaving three was the inconsistency.
> 2. **The §2.4 carve-out stands.** "Never report savings" governs the **headline**, not the
>    per-step facts: baselines keep the hollow by-hand bars, the ghost/lever bars and the one
>    labelled counterfactual finding. Accepted with the known limitation on record — a reader who
>    sums twelve hollow bars reconstructs the banned number, and the mitigation is friction, not
>    prevention. The deciding argument was that killing the ghost bars would remove exactly what
>    makes a baseline useful as the input to designing crawl.
> 4. **The general relabel applies to every document**, both seeds and the goaheadand.dev demo
>    included — "If done by hand", "17 by hand". The current wording is a counterfactual on any
>    design that has not been built yet, so it is wrong everywhere, not only on baselines.

1. **Renaming "Good" → "Nothing flagged" reverses his own binding choice** (`pipeline-analysis.md`,
   "Kimmo's decisions", 2026-09-15, item 1: *"Labels are 'Bottleneck' and 'Good'"*). He re-opened
   "Bottleneck" on 2026-09-16 and said nothing about "Good". §6.1 is my argument; he can revert the
   word alone without touching one line of arithmetic.
2. **The §2.4 carve-out:** may a baseline show per-step by-hand bars and one counterfactual finding
   at all, or does *"never report savings"* mean the by-hand column disappears from baselines
   entirely? If the latter, the ghost/lever bars go with it, and a baseline becomes markedly less
   useful as the input to designing crawl. My recommendation is the carve-out; the decision is his.
3. **The honest-author penalty (§6.2):** declining to invent tool counterfactuals shrinks a
   *design's* savings figure with no flag explaining why. Not fixed in crawl. Fixed structurally by
   §3.5's lineage rule; needs a call on whether to patch it sooner.
4. **The §1.3 general relabel** ("Manual today" → "If done by hand", "(was 17)" → "17 by hand")
   changes the headline wording on **every** document including both seeds and the goaheadand.dev
   demo. It is a correctness fix, but it is also the first thing anyone sees.
5. **Default level for new pipelines** stays `""` (§3.3). If Kimmo mostly draws as-is maps first,
   he may want `"baseline"` — I argue against it, and the argument is asymmetric-cost, not
   frequency.
6. **May a baseline carry `mustStayHuman`?** Engine says yes; the baseline design doc argued an
   author shouldn't pre-judge. Convention or rule? I recommend convention (no validator change).
7. **Is 25% still the right cost-concentration threshold** now that the claim is honest? On a
   19-node document it flags one step (right). On a 3–4 node document it flags nearly everything
   (useless). Unchanged here; worth revisiting with a step-count-aware threshold if it annoys in
   use.
8. **`data`'s call:** rename the internal category keys (`bottleneck`/`automate`/`good`) or keep
   them as stable wire names with a comment, like `gate`/"Human actor". No data migration either
   way — the keys are never persisted.

---

## 11. Docs to reconcile when this is built (not edited here)

The shipped analysis docs are deliberately left untouched, per the brief.

- **[`product/pipeline-analysis.md`](../product/pipeline-analysis.md)** — §2.3 category table and
  definition lines; §2.4 ladder (the concentration-row lever, §4.3); §2.7 seat finding wording;
  §9.1/§9.2 worked examples' labels; the "Kimmo's decisions" block (item 1 is superseded); §10's
  first challenge bullet (it predicted exactly this failure and can now be closed as *confirmed*).
- **[`ux/08-analysis-view.md`](../ux/08-analysis-view.md)** — §3.4 legend and definition lines;
  §4.1 findings ranking (the baseline banner enters tier 1); §4.4 collapsed-Good heading; §5
  process header (the baseline variants of the money line, touchpoints and active effort); §7 rules
  footer (constant names + the §4.1 "cannot say" line).
- **[`decisions/14-analysis-view-shipped.md`](14-analysis-view-shipped.md)** — an addendum noting
  which shipped labels this decision supersedes. Do not rewrite its acceptance record.
- **`AGENTS.md`** — *Pipeline store* (`level` accepted values), *Budget calc* / *Savings engine*
  (the baseline suppression and the relabels of §1.3), *Analysis view* (the four categories,
  renamed constants), *Export/Import* (`level` legend sentence, §3.2).
- **[`product/ai-brief.md`](../product/ai-brief.md)** — Part 2's `level` row gains `baseline` and
  the sentence that a baseline reports no savings; any brief text telling a model to produce a
  savings figure must exclude baselines.
- **[`product/critique-brief.md`](../product/critique-brief.md)** — a critique must not propose
  savings for a baseline, and must not use "bottleneck" for a cost share.
- **`backlog.md`** — B1, B2 and B5 part 1 are settled by this doc; B5 part 2
  points at §9. B3 and B4 are explicitly untouched.
- **[`pipelines/02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md)**
  §6.1 and §6.4 (both resolved), §3.4's expected-figures table (the verdict/header rows change),
  and its `.json` — `"level": ""` → `"level": "baseline"`.
- **`product/parking-lot.md`** — updated in this pass (§9).

*Design artifact only. Nothing here authorizes a change to the product's import or schema code;
`data` builds, and only after §10 items 1, 2 and 4 have an answer.*
