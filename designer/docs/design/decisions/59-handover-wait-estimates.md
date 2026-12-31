# 59 — Handover wait: one average, times the pickups the tool already counts

> Owner: hal · Status: **decided (Kimmo, 2026-10-06).** §0 records his answers. Q2 and Q5 replaced
> the per-step design this proposal first argued for (§1 B). Nothing is built yet. · Date: 2026-10-06
> Builds: `belle` (the one input next to `rate`, plus every string), **then** `data`.
> Wording: `belle` owns every final string. Quoted sentences here are *claim specifications*.
> **Amends:** [decision 38](38-analysis-axes.md) §1, §2.3, §2.5, §3 and §5 (the "no wait time on the
> document" lines, listed exactly in §6), and [`product/pipeline-analysis.md`](../product/pipeline-analysis.md)
> §2.9. **Extends** [decision 56](56-assumed-figures.md)'s document-level vocabulary by one token
> (§3). 56 is decided but not built.
> Trigger: Kimmo, 2026-10-06, in conversation: *"how well, if at all, are we considering time/cost
> of handover gaps?"* Then: *"I think it's hard to put a cost on 'waiting time' in general but we can
> find a handover and give a hint to human to estimate how long this handover might be on avg. good
> example code review - sometimes they sit in for days, but minimum hours"*, *"so it calculates
> mostly to cycle time"*, and *"everything is a rough figure, there's no way around it."*
>
> Reads: [38](38-analysis-axes.md) §1, §2.3, §3, §5 · `product/parking-lot.md`
> → "Time as a second value axis" · [`pipeline-analysis.md`](../product/pipeline-analysis.md) §2.2
> (pickups), §2.9 (`waitMinutes` refused) · [56](56-assumed-figures.md) §2.2, §3, §4.2 ·
> [57](57-advisory-steps.md)/[58](58-advisory-steps-shipped.md) (no pickup into an advisory step) ·
> [29](29-off-flow-steps.md) §6.4 and [08](08-pipeline-subscriptions.md) §1.2 (the format-bump
> test) · [16](16-iterations.md) (pickups aren't weighted by frequency) · [26](26-risk-marks-per-step.md)
> §1.4 (never infer) · [33](33-variant-lineage-and-comparison.md) §2.1 (no colour on ambiguous
> counts), §2.5 (comparability strip), §8.3 (the `…Of(p)` seam) · [41](41-level-definitions.md) §3.4
> · [51](51-cycles-as-rework-shipped.md) (back-edges) · `backlog.md` BL-007c.
>
> Checked against `index.html` 2026-10-06: the in-file readme `<script type="text/markdown"
> id="readme">` (lines 2–98: procedure steps 1–4, the minimal example) · `validatePipeline` (2376;
> top-level `rate` read at 2782 as a finite number ≥ 0) · `DOC_LEGEND` (2836; `.cost` 2853) ·
> `pipelineDoc()` (2883: `… runs, rate, currency, subscriptions …`) · `isOffFlow()` 5378,
> `isAdvisory()` 5382 · `computeHandoffsPickups()` 5436 (pickups land only on `isHumanType` steps,
> never on an advisory one, never via an off-flow endpoint, and back-edges count) ·
> `analyzeProcessOf()` 5577 (`proc.hp`) · `flowFindingsHtml()` 6515 · `gapsAxisData()` 6610 /
> `gapsGroupsHtml()` 6636 (the "Structure" group carries pipeline-level lines such as missing
> `purpose`) · `isGapRow()` 6691 · `renderCompare()` 7132 (it builds a plain object for
> `analyzeProcessOf()` at 7154; comparability strip 7168–7172, with the `rate` line at 7171;
> "Effort" band 7276; "Pickups" secondary row 7286). Seed: Scrum SDLC baseline (1888–1953).

---

## 0. Kimmo's answers to §12 of the proposal (recorded 2026-10-06)

Relayed by the coordinator. Quoted where he gave words, otherwise recorded as answered.

| # | Question | Answer |
|---|---|---|
| 1 | Build now, as a crawl building block? | **Yes, crawl.** The input, the hint, the Flow figures and the Compare rows ship together. |
| 2 | Two flat per-step keys, `waitHours`/`waitHoursWorst`? | **Replaced.** *"handover happens between two steps, basically it's two nodes human-human interaction. since the tool already counts hand overs it's fine to estimate no of hand-overs x avg time or so. I don't want so much config in nodes."* Instead there's **one pipeline-level average** (§2), multiplied by the existing **Pickups** count. Kimmo chose Pickups over Handoffs, and over a new human→human-only count. **One number, no worst case.** That last part is *recorded by inference* from "less config", not stated by him. He can override it (§11 item 1). |
| 3 | Which step types carry a wait? | **Moot.** There's no per-step field. |
| 4 | Clock hours, nights and weekends included? | **Yes.** `belle` decides whether ≥ 48 h displays as days. |
| 5 | Sum along the longest chain? | **Replaced.** It's whole-graph **pickups × average**, stated plainly. The structural limits (§4.3) are stated and accepted. Seed example: *"7 pickups × ~8 h ≈ 56 h of waiting per run."* |
| 6 | Hands-on = the design's own human minutes? | **Yes.** Per run, across the graph: `gate`/`augmented`, with `agent`/`tool` at 0. Efficiency = hands-on ÷ (hands-on + waiting). |
| 7 | Compare rows uncoloured, no Δ, coverage stated? | **Yes.** Two rows, "Waiting per run" and "Flow efficiency", uncoloured, no Δ. When variants' averages differ, the comparability strip says so, as it already does for `rate`. A variant with no average reads "not estimated". |
| 8 | The hint as a gap only? | **Yes.** One pipeline-level line in the gaps when pickups > 0 and no average is set. No per-step marks, no lane marks, no import warning. |
| 9 | Readme: explain any changed wait across variants? | **Yes.** Model authors set the average, mark it `ASSUMED` under decision 56 when guessed, and explain in the document any change to it across variants. Unchecked. |

---

## Finding

The tool finds every handover. It never says how long one takes.

What exists is structural: **Handoffs** and **Pickups** (`computeHandoffsPickups`), the `waits`
flag, the longest chain and its stops, and Bottleneck/Watch. All of these are counts, none timed or
priced. Decision 38 kept it that way on purpose. The parking lot defers time to walk.

So a code review's 45 minutes of work is on the document, but the day it sat waiting for a
reviewer isn't. A walk variant that removes a pickup reads only as "pickups 7 → 6", never as the
hours it saved. A handover's *effort* (rebuilding context) is still priced only where the author
folds it into `manualMinutes`. That's fine, and nothing here changes it.

**This decision adds one optional pipeline-level number, one gap line, one Flow card and two Compare
rows. No money.** No cost formula, category, lever, count, flag or threshold changes. `format`
stays `gate-and-ledger/v3` (§5.4).

---

## 1. Options

| | Option | Verdict |
|---|---|---|
| A | **One pipeline-level average × Pickups** | **Chosen** (Kimmo, §0 Q2). One input. The count it multiplies is already computed, already shown, and already means "the run stops and waits" (pipeline-analysis §2.2). |
| B | Per-step `config.waitHours` + `config.waitHoursWorst`, summed along the longest chain (this proposal's first draft) | **Rejected by Kimmo**: *"I don't want so much config in nodes."* It was more precise per step but needed an input on four card types, a hint per step, and a path choice that picked the wrong branch on the seed. |
| C | Per-edge wait on `conns` | Rejected. `conns` is rebuilt to bare `{from, to}`, so it would be dropped silently (57 §1 D). |
| D | × Handoffs, or × a new human→human count | Rejected by Kimmo in favour of Pickups. Handoffs include agent→person and person→agent changes where nobody necessarily waits, and a new count is a new definition to maintain. |
| E | Price waiting (rate × hours, cost of delay) | Rejected. *"hard to put a cost on 'waiting time'."* Nobody is paid to wait, and cost of delay needs a value-per-day figure the document doesn't have (22 §4.1). |
| F | Critical path / wait-weighted longest path | Deferred (walk), as the parking lot says. |

---

## 2. The field

| | |
|---|---|
| Key | `handoverHours`, top level |
| Means | the **average** time work sits before a person picks it up, at each place the run stops for a person (each **pickup**) |
| Unit | clock hours, nights and weekends included (§0 Q4). Kimmo's "sits for days" is calendar time. `manualMinutes` stays effort; the two are never converted into each other |
| Type | finite number ≥ 0, fractions allowed |
| Written | only when set, **including `0`** ("every handover is picked up at once", e.g. a mob team). Placed right after `rate` in `pipelineDoc()`: `… runs, rate, handoverHours, currency, …` (56's `assumed`, when built, still sits between `currency` and `subscriptions`) |
| Default | **absent, meaning "not estimated"**. Never read as zero |
| Enters a formula | no money formula and no structural count. It's read only by the time figures in §4 |
| Never inferred | from pickups, roles, type, stage, cadence, `fields` text (a "Typical wait" field included), `reasoning` or level (26 §1.4) |
| Store / workspace | an optional pipeline-store field, like `iteration`, read live from one input beside `rate`. `persist()` writes it when valid and deletes the key otherwise, the same pattern as `currentIteration()`/`currentRate()` |

**Why "handover" when it multiplies Pickups:** it's Kimmo's word, and the legend sentence (§5.3)
says "per pickup". The collision with **Handoffs**, a different count, is a real reading risk (§10.1).

---

## 3. Joining decision 56's assumed figures

> **2026-10-06:** the token is **`pickupWaitHours`**, the shipped wire name (§11, [decision 60](60-pickup-wait-shipped.md)), not `handoverHours`. Decision 56 has been amended in place with that name (56 §2.2, §3.1–§3.3, §4.1–§4.3, §6 item 8).

There's no time-specific "rough" caveat (Kimmo: everything is rough). Stated vs. assumed is
decision 56's job, and this field joins it:

- **56 §2.2's document-level vocabulary** becomes `runs`, `rate`, `handoverHours`, `subscriptions`
  (canonical order). The top-level `assumed` list takes it like any other token:
  `"assumed": ["runs", "handoverHours"]`.
- **56 §4.2's top-level table gains one row**, mirroring its "`subscriptions` listed while the list
  is empty" row: `handoverHours` listed in `assumed` with no `handoverHours` set → that token is
  dropped with a warning ("there's no average handover wait to mark as a guess").
- **The Flow card (§4.2) gains 56's clause** when the token is listed. Claim spec: *"The average
  handover wait is marked as assumed."* **56's R1 line** (under the Cost money line) does **not**
  name it, because no Cost figure uses it. R1 names only the tokens Cost reads. This **amends 56
  §3.3's** "Flow … not about numbers" row.
- **56 §3.2's "Figures marked as assumed" gap group** names it at the document level ("average
  handover wait").
- Build order doesn't matter: whichever ships second adds the token to a closed list. Neither way
  bumps `format`.

---

## 4. Readers

Let *P* = `computeHandoffsPickups(nodes, conns).pickups` (already on `proc.hp`), *h* =
`handoverHours`.

### 4.1 The hint: one pipeline-level gap line

When *P* > 0 and *h* is absent, `gapsAxisData()` sets one boolean and `gapsGroupsHtml()` adds one
line to the **Structure** group, beside "Missing *purpose*". It's the same kind of fact: something
the document as a whole hasn't said. Claim spec (§0 Q8):

> *"The run stops for a person 7 times. No average handover wait is set, so this page can't say how
> long work sits between steps. A rough number in hours is enough."*

No per-step list, no `isGapRow()` change, no lane mark, no `flaggedCount` change, never a warning on
import, never in the verdict bar. With *P* = 0 the line never appears.

### 4.2 Flow: waiting, hands-on, efficiency

One finding card in `flowFindingsHtml()`, directly after the chain sentence, **only when *h* is
set**. Every document that exists today renders an identical Flow section.

| Figure | Definition |
|---|---|
| Waiting per run | *P* × *h* |
| Hands-on per run | Σ over work steps that are neither off-flow nor advisory: `gate` → `manualMinutes`; `augmented` → `manualMinutes × humanShare`; `agent`/`tool` → 0. Per person (not × `people`), ÷ 60 → hours |
| Flow efficiency | hands-on ÷ (hands-on + waiting). Omitted when both are 0 |

Claim spec:

> *"The run stops for a person **7** times. At an average handover wait of **8 h**, work waits about
> **56 h** per run. Hands-on time across the same steps is at least **24.7 h**. Flow efficiency:
> **31%**."*

Plus 56's clause (§3) when `handoverHours` is in `assumed`.

- **Per run, never per iteration.** One piece of work through the process. Never × `count`, never ×
  `people`. It's the one figure on the page not per {unit}, and the card says so.
- **Hands-on is the design's own human time, not Σ `manualMinutes`.** On `agent`/`tool` steps,
  `manualMinutes` is the by-hand counterfactual nobody spends in this design (22 §1.3). It's a
  **lower bound**: agent and tool run time isn't captured, and effort isn't the calendar time the
  work spans. Off-flow steps are excluded because they don't happen per run. Advisory steps are
  excluded because the work doesn't wait for them, the same reason their pickup is dropped (57 E1).
- **No "cycle time" or "lead time".** Which of the two this is depends on what the trigger is, and
  the tool can't know that. The card says "per run".
- **Not fed into `classifyFlowStep`**, any flag, or Bottleneck/Watch.

### 4.3 The structural limits, stated and accepted (§0 Q5)

Stated once in the Flow rules text (`belle` places it), not as a hedge in the sentence:

1. **Parallel branches add as if they were sequential.** Two reviews running at the same time count
   as two waits.
2. **Pickups aren't weighted by frequency** (BL-006's deferral). On the seed, *Release go/no-go*
   (every other sprint) and *On-call triage* (incidents, not stories) each count as one pickup per
   run, like *Peer code review*. Hands-on carries the same limit: every step counts once per run.
3. **Every pickup gets the same average.** A review that sits for days and a hand-back that sits for
   minutes both get *h*.
4. **Rework back-edges count** (pickups are structural over drawn edges, 51), as if the loop were
   taken every run. Its repeat cost stays unpriced (BL-007c).

### 4.4 Compare

Two rows in the **Effort** band, under "Active human effort", from each column's own pipeline via
`analyzeProcessOf()`. Compare builds a plain object at 7154, so `data` must pass `handoverHours`
into it.

| Row | Cell |
|---|---|
| **Waiting per run** | `56 h` · sub `7 pickups × 8 h`. **`not estimated`** when that column has no `handoverHours`, never `0 h` |
| **Flow efficiency** | `31%`. `not estimated` likewise |

**Uncoloured, no Δ** (33 §2.1). A fall here can come from reclassification (a review marked advisory
loses its pickup) or from a smaller typed average, not only from a better design.

**Comparability strip** (33 §2.5's register, next to the `rate` line):

- averages differ: *"These variants assume different average handover waits: 8 h and 4 h. Some of
  the difference in waiting is that assumption, not the design."*
- set in some columns only: *"No average handover wait is set in run."*

The rows stay in both cases. Each cell states its own figure.

**The payoff, worked:** a walk variant that marks *Peer code review* advisory, at the same 8 h,
reads `pickups 7 → 6` **and** `waiting 56 h → 48 h`. That's the eight hours the redesign is for.

### 4.5 Not touched

Every money figure (verdict bar, Est. cost, Cost section, categories, levers, ledger, seats,
breakeven); touchpoints, checkpoints, handoffs, pickups, fan-in, the `waits` flag, Bottleneck/Watch;
oversight; the Tool stack board; lane charts.

---

## 5. The document contract

### 5.1 Placement

```json
{ "format": "gate-and-ledger/v3", "name": "…", "level": "baseline",
  "runs": 12, "rate": 72, "handoverHours": 8, "currency": "€",
  "assumed": ["handoverHours"], "subscriptions": [], "nodes": [ … ], "conns": [ … ] }
```

### 5.2 `validatePipeline`

Read once at the top level, like `rate`. **Nothing here ever rejects a document.**

| Input | Behaviour | Warning (claim; `belle` words it) |
|---|---|---|
| absent / `null` | absent | silent |
| not a finite number (`"8"`, `"8h"`, `NaN`, an object) | dropped | "`handoverHours` must be a number of hours ≥ 0, the average wait at each pickup." |
| negative | dropped | "a wait can't be negative." |
| `0` | **kept** | silent: a real value |
| a large value (e.g. 400) | kept | silent. No upper bound; a backlog wait of weeks is real |
| set while the document has 0 pickups | kept | silent. It's legal and multiplies to 0 h; a later edit may add a pickup |
| per-step `config.waitHours` / `waitHoursWorst` (the rejected §1 B shape) | not copied | no special branch: dropped like any other unrecognised `config` key |

**Deliberately not warned about:** pickups > 0 with no average (§4.1's job, never an import's), and
a "Typical wait" free-text field (never read).

### 5.3 `DOC_LEGEND` and the in-file readme

- New top-level entry `DOC_LEGEND.handoverHours` (claim spec): *"Optional. The average time, in
  clock hours (nights and weekends included), that work sits before a person picks it up, applied at
  every pickup: each place the run stops for a person. 0 means picked up at once; absent means not
  estimated, never zero. It changes no cost and no count. The analysis multiplies it by the pickups
  to show waiting per run next to hands-on time. Never inferred."*
- `DOC_LEGEND.cost` gains: *"Waiting is time, not money: no figure here includes handoverHours."*
- **Readme, procedure step 1**: interview item (3) gains *"…and how long work typically sits before
  someone picks it up, in hours."*
- **Readme, procedure step 3** stays as is. `handoverHours` is **not** added to the list of values
  variants must share (§0 Q9). Step 4 gains *"If a variant changes `handoverHours`, its reasoning
  says why (e.g. reviews are now picked up within the hour)."* That's a document-level reason, so it
  goes in the trigger's `reasoning`. Text only, never checked.
- Procedure step 2 needs only 56's edit: a guessed average is `ASSUMED:` and listed in the
  document's `assumed`.
- Minimal example: unchanged. It stays the smallest document that imports with no notes.

### 5.4 `format` stays `gate-and-ledger/v3`

Against 08 §1.2, as 29 §6.4 and 56 §4.4 apply it:

1. **Does an existing field's meaning change?** No. `rate`, `runs`, `manualMinutes` and `conns` read
   exactly as before.
2. **Is absence ambiguous?** No. It means "not estimated", which is how every existing document
   reads. That's why the card is omitted rather than showing 0 h.
3. **Would an old build silently misprice?** No. The key enters no money formula and no structural
   count. Unknown top-level keys are ignored on import, so an old build drops it and prices and
   counts identically. The downgrade loses only the time figures. That's cleaner than
   `offFlow`/`advisory`, whose downgrade moves a count.

Additive, no bump, no migration, no `ACCEPTED_FORMATS` change, no 16 §1.5 exception cited.

---

## 6. What this reverses in decision 38, exactly

38 should carry a dated pointer here, like 41 carries one to 57.

| 38 | Today's text | Becomes |
|---|---|---|
| §1, "Not on the document, at any price" | "wait time · queue time · elapsed time · …" | an **average** handover wait is on the document as an author estimate. Per-step wait, queue time and elapsed time are still not recorded |
| §2.3, Flow "Cannot see" | "duration of anything. No wait time, no queue time, no elapsed time, no critical path, no cycle time." | "No measured duration, no critical path, no cycle time. Waiting is the author's average × the pickups." |
| §2.5, Flow caveat | "It has no durations, so it cannot say where delivery is constrained or how long anything takes." | `belle` rewrites it to the above. No shipped string quotes it |
| §3, "Still parked" | "… `config.waitMinutes` …" | `waitMinutes` stays refused as a per-step field (Kimmo, §0 Q2). The rest stays parked: elapsed vs. effort, critical path, cycle-time before/after, per-edge semantics, a days headline |
| §5, "Explicitly not now" | "Any new schema field. Zero. No `waitMinutes` …" | one top-level field, `handoverHours`, is added. No per-step wait field. The rest of the bullet stands |

pipeline-analysis §2.9's objection ("the sum is wrong on branched graphs") **still applies, and is
accepted rather than answered** (§4.3 item 1). Decision 22 §4.1 isn't breached: no figure here is
derived from cost data.

---

## 7. Worked example: the Scrum SDLC baseline

No edit to the seed. Its 7 pickups (`computeHandoffsPickups`, off-flow ceremonies excluded): *PO
writes the story* (from the trigger), *Implement* (from the board), *Peer code review*, *QA
verifies* (from staging deploy), *Manual regression*, *Release go/no-go*, *On-call triage* (from
alerting).

**As shipped:** Flow is unchanged. The Structure group gains *"The run stops for a person 7 times.
No average handover wait is set …"*.

**With `handoverHours: 8`** (an example value, listed in `assumed`):

| | |
|---|---|
| Waiting per run | 7 × 8 h = **56 h** |
| Hands-on per run | in-flow gates: 40 + 960 + 45 + 90 + 240 + 45 + 60 = 1,480 min = **24.7 h** (tool steps 0; the five off-flow ceremonies excluded) |
| Flow efficiency | 24.7 ÷ (24.7 + 56) = **31%** |
| Card | *"The run stops for a person 7 times. At an average handover wait of 8 h, work waits about 56 h per run. Hands-on time across the same steps is at least 24.7 h. Flow efficiency: 31%. The average handover wait is marked as assumed."* |

**What the example shows against itself:** the release train is the real queue, roughly a week. At
an 8 h average it reads as 8 h, the same as a review hand-back (§4.3 item 3). A team that knows this
has to raise the average for everything, and then the review waits are overstated. One number can't
say "most handovers are hours, one is a week." That's the price of no per-node config, and Kimmo
accepted it.

---

## 8. What this does NOT do

- **Money for waiting**, cost of delay, a lever or a category.
- **Per-step or per-edge waits**, or a worst case (§0 Q2; the worst case by inference).
- **Weight pickups** by frequency, max across parallel branches, or a critical path.
- **A queueing model** (WIP, arrival rates, utilisation), or a wait derived from `perIteration`.
- **Feed Bottleneck/Watch** or any flag.
- **Price the rework loop's repeat** (BL-007c stays open).
- **Warn at import or connection time.**
- **Infer or default the average**, or hold it invariant across variants.
- **A days headline** in the verdict bar or Est. cost chip, or a time-specific "rough" caveat.

---

## 9. Acceptance criteria (for `data`)

1. `validatePipeline` reads `handoverHours` per §5.2, one fixture per row. `pipelineDoc()` writes it
   right after `rate`, only when set, `0` included. A round-trip through the workspace input keeps it.
2. The Scrum seed and every document in `pipelines/` import with no new warnings.
   Without the key, their Flow section and every existing Compare cell are byte-identical.
3. On the seed with `handoverHours: 8`: 56 h, 24.7 h, 31%. With `0`: 0 h waiting, 100%.
4. `pipelineTotalsOf()`, every category, lever, ledger bar, handoff, pickup, checkpoint, flag and
   oversight result are identical with and without the key.
5. Compare: both rows uncoloured, no Δ. "not estimated" where the key is absent. The strip states
   differing or missing averages.
6. With 56 built: `handoverHours` in `assumed` without the key is dropped with a warning. When listed,
   the Flow card carries 56's clause and Cost's R1 line does not.
7. No string says "cycle time", "lead time" or "cost of waiting".

---

## 10. Challenge (what remains after Kimmo's answers)

1. **"Handover" multiplies Pickups, not Handoffs.** The page shows both counts, and a reader can
   multiply the wrong one in their head. The legend and the Compare sub-line (`7 pickups × 8 h`)
   name the count every time. If that isn't enough, `pickupWaitHours` is the more exact wire name,
   and it's cheap to switch before `data` builds and expensive after.
2. **One average flattens the one queue that matters** (§7). This is the sharpest remaining
   objection. A release train or a weekly CAB is usually most of the waiting, and an average can't
   single it out. The escape, if documents keep hitting this, is a single per-step override on
   `gate`/`augmented` only. That's the config Kimmo just declined, so it's recorded, not proposed.
3. **Unweighted pickups overcount** (§4.3 item 2). On the seed, on-call triage and the every-other-
   sprint release each add a full wait to every story. Accepted.
4. **Variants can launder the average.** A run variant can set 2 h where the baseline had 8 h and
   look four times faster with no design change. The strip line (§4.4) names it and the readme asks
   for a reason. Neither is checked (33 forbids step correspondence, and there's no reason-checker).
5. **Is this the time epic by the back door?** No. It's one number times an existing count, with
   every piece of epic machinery refused in §8. A per-run hours row will invite "and now the
   critical path". That's a request for a fresh decision.

---

## 11. Still open for Kimmo (small)

> **Superseded by Kimmo, 2026-10-06:** both items below are answered. **No worst case** (item 1
> confirmed, one number only), and the wire name is **`pickupWaitHours`**, not `handoverHours`
> (item 2 went the other way from this document's recommendation). Everywhere this document says
> `handoverHours`, read `pickupWaitHours`. Built as [decision 60](60-pickup-wait-shipped.md).

1. **No worst case** was inferred from "less config" (§0 Q2). Confirm, or add
   `handoverHoursWorst` as a second top-level number. Recommendation: confirm. Two averages double
   the config for a range nobody can source.
2. **Wire name** `handoverHours` vs. `pickupWaitHours` (§10.1). Recommendation: `handoverHours`,
   his word, with "per pickup" in every label. Decide before `data` builds.

---

## 12. Brief for `belle`

- **One input** beside `rate` in the inspector: "Average handover wait, hours". A static input that
  `renderInspector()` never rebuilds, read live like the rate and iteration inputs, with a blank
  placeholder ("not estimated"). Nothing on node cards.
- **Display:** storage is hours. ≥ 48 h may render as days (24-h clock days) as long as the unit is
  always printed and Compare uses the same rule.
- **Strings:** the gap line (§4.1), the Flow card and its rules line (§4.2–4.3), the two Compare row
  labels and cells, the two strip lines (§4.4), the legend and readme sentences (§5.3), and 38's
  Flow caveat rewrite (§6).
- **Words to avoid:** "cycle time", "lead time", "delay cost", "idle", "bottleneck" next to the
  waiting figure, "rough", "estimate only".

---

## 13. Docs to reconcile when built (not edited here)

- Decision 38: a dated amendment pointer to §6.
- Decision 56: §2.2's vocabulary, §4.2's top-level table row, the §3.3 "Flow" row, and §4.3's legend
  sentence for the top-level `assumed` gain `handoverHours` (§3). **Done 2026-10-06, as
  `pickupWaitHours`** (see the note at the top of §3).
- `product/pipeline-analysis.md` §2.9 (`waitMinutes` stays refused per step; a pipeline average
  exists; the "Typical wait" convention superseded) and §2.8's computable table.
- `product/parking-lot.md` → "Time as a second value axis": first rung taken as an average × pickups;
  the rest stands; §10.2's per-step override recorded there.
- `AGENTS.md`: Pipeline store (`handoverHours?`), Export/Import (placement, warnings, no bump),
  Analysis view (gap line, Flow card), Compare view (two rows, uncoloured, strip lines).
- In-file readme and `docs/design/product/in-file-readme.md`: procedure steps 1 and 4.
  `product/ai-brief.md`/`critique-brief.md`: ask for the average.
- `backlog.md`: a new item pointing here (I can't write outside `docs/design/`; the coordinator
  pastes it).

*Design artifact. Decided by Kimmo 2026-10-06 (§0). It authorizes `data` to build the scope above
once `belle`'s pass (§12) is done. It authorizes no change beyond that scope.*
