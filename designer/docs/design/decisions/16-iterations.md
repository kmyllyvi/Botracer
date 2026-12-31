# 16 — Iterations and people: per-step frequency within a named iteration

> Owner: hal · Status: **decided** (scope: Kimmo, 2026-09-15, via
> BL-006;
> the open items this doc raised were resolved the same day, see §11). Not shipped.
> UI: [`../ux/10-iterations.md`](../ux/10-iterations.md) (belle) answers §7.3. `data` builds from
> §1–§6 and §8, with ux/10 for layout and copy.
> Built from: BL-006 (scope, breakeven rule, draft acceptance criteria), decision
> [08](08-pipeline-subscriptions.md) (cost model, §1.2 bump rule, omission rule), decision
> [03](03-augmented-node.md) (one touchpoint per step), decision [11](11-canvas-stage-bands.md)
> (additive-field precedent), [../product/pipeline-analysis.md](../product/pipeline-analysis.md)
> (Analysis rules), [../product/ai-brief.md](../product/ai-brief.md) Part 2.
> Checked against `index.html` on 2026-09-15: runs input markup (~972), `numFrom` (~1422),
> `validatePipeline` (~1622), `DOC_LEGEND` (~1854), `pipelineDoc` (~1874), `persist` (~1978),
> `snapshotWorkspace` (~2006), `restoreSnapshot` (~2033), `loadWorkspace` (~2104), `humanCost`
> (~3106), `seatTotalOf` (~3108), `stepModelCost` (~3114), `nodeDesignCost` (~3120),
> `nodeManualCost` (~3132), `nodeCostChipText` (~3147), `findPriciestNode` (~3174),
> `currentRuns` (~3217), `pipelineTotals` (~3223), `subscriptionSummary` (~3240),
> `breakevenSentence` (~3271), `renderVerdict` (~3281), `renderInspector` (~3333),
> `renderCostCallout` (~3419), `drawTopTotal` (~3445), `fmt` (~3449), `leverFor` (~3528),
> `analyzeProcess` (~3611), `buildLedgerRows` (~3640), `analysisHeaderHtml` (~3689),
> `ledgerSeatsRowHtml` (~3840), `ledgerHtml` (~3864), `bottleneckSentence` (~3888),
> `goodSentence` (~3912), `unmeasuredGroupSentence` (~3926), `findingsHtml` (~3932),
> `btnNewPipeline` (~4198).

## Finding

The engine has one frequency, `runs` (per month), and one head count, which is always one.
A Scrum process can't be described honestly with either. Planning happens once a sprint with six
people, standup ten times with six people, story work fifteen times with one person. Today an
author has two options. They can fold ceremony time into per-story minutes, which keeps the totals
right but the canvas no longer shows what happens. Or they can split the process into several
pipelines, which can't be added up or compared across crawl/walk/run.

The decided fix is three additive fields: a named **iteration**, a per-step **count**, and a
per-step **head count** on human steps. The engine stops asking "how many runs a month" and asks
"how many times does *this step* happen per iteration, and with how many people". Only seats need
calendar time, because seats are priced per month.

**Invariant this doc protects above everything else:** a document with no `iteration`, no
`perIteration` and no `people` computes to exactly today's numbers. §3.1 proves it formula by
formula.

---

## 1. Document contract

### 1.1 Pipeline level

```
<pipeline> = {
  "format": "gate-and-ledger/v3",                    // unchanged, no bump: a decided exception to 08 §1.2 (§1.5)
  "name", "purpose", "level",                        // unchanged
  "iteration": { "name": string, "weeks": number },  // NEW, optional; absent = one month
  "runs": number,                                    // MEANING WIDENED: default times per iteration
  "rate", "currency", "subscriptions",               // unchanged
  "nodes", "conns"                                   // unchanged shape; config additions in 1.2
}
```

| key | type | default | written on export |
|---|---|---|---|
| `iteration` | object with exactly `name` and `weeks` | absent = **one calendar month**, unit label `"month"` | only when valid and set. Placed after `level`, before `runs`, because it defines the unit of `runs`. Only the two keys are written |
| `iteration.name` | non-blank string, trimmed | none (required when `iteration` is present) | trimmed value, as written (no case change) |
| `iteration.weeks` | finite number > 0; fractions allowed (`1` weekly, `0.2` a working day, `13` a quarter) | none (required when `iteration` is present) | as stored |
| `runs` | number ≥ 0 (unchanged validation, default 500) | unchanged; with an `iteration` set, a missing `runs` warns (§2, R1) | always, as today |

- **`runs`** keeps its key. Its meaning is now "default times per iteration": how many times a step
  happens in one iteration unless the step says otherwise. With no `iteration`, that's "per month",
  exactly today's meaning.
- **No conversion ever happens to `runs`.** Adding an `iteration` to a pipeline whose `runs` was
  written per month reinterprets the same number per iteration. This is deliberate: the engine can't
  know whether the author meant to convert. The UI shows a one-time, session-only reminder and
  never converts (ux/10 §4).
- **A named month.** `{ "name": "month", "weeks": 4 }` is valid and gives
  `iterationsPerMonth = 1.0833`, not 1. Only an **absent** `iteration` is the exact calendar month.
  No warning.

### 1.2 Node `config`

| key | carried by | type | default | written on export |
|---|---|---|---|---|
| `config.perIteration` | agent, augmented, tool, gate | finite number ≥ 0; fractions allowed (`0.5` = every other iteration) | absent = inherit `runs` | **only when set, including `0`**. Absent and `0` mean different things: absent inherits, `0` means "doesn't happen this iteration" |
| `config.people` | gate, augmented | integer ≥ 1. **A non-integer number > 0 is rounded up** (`2.5` → `3`), with a warning on import, the same rule as `seats` (08 §1.8) | absent = 1 | **only when > 1**. `people: 1` (or anything that rounds up to 1, e.g. `0.5`) is stored as absent |

Neither key is seeded by `addNode()`, and neither is added to either seed.

**Why round `people` up (decided 2026-09-15).** Dropping a fractional head count to 1 would be the
one invalid value here that makes a design *cheaper* (a 2.5-person gate priced as one person).
Rounding up keeps 08's omission rule ("leaving a field out, or getting it wrong, never makes a design
cheaper") and matches how `seats` already treats fractions.

**What `people` multiplies, exactly** (decided, restated so it can't drift):

| cost term | multiplied by `people`? |
|---|---|
| gate design: human time | **yes** |
| gate baseline | **yes** |
| augmented design: human share of time | **yes** |
| augmented design: model cost (API) | **no** |
| augmented baseline | **yes** |
| agent / tool anything | n/a, the key isn't carried |
| touchpoints (design or today) | **no**, still one per step (decision 03) |

**What `manualMinutes` means now, per type.** It stays one field (decision 08 §1.4), but head count
changes how to read it:

- **gate, augmented:** minutes **per person, per occurrence**. `people` multiplies it.
- **agent, tool:** minutes by hand **per occurrence, for everyone involved combined**
  (person-minutes). There is no `people` on these types, so a step that took six people 15 minutes
  by hand today is written `manualMinutes: 90`. **Accepted as a known crawl limitation** (Kimmo,
  2026-09-15; §10.1, §11 item 3). The legend, the H2 warning and the agent/tool card hint (ux/10
  §5.2) all say this out loud.

### 1.3 Helpers (names for `data`; one place for each rule)

```
iterationOf(p)          → { name, weeks } if valid, else null      // defensive: stored data is never re-validated
iterationsPerMonth(it)  → it ? (52/12) / it.weeks : 1              // exactly 1 when absent, never routed through weeks
iterationUnit(it)       → it ? it.name : "month"
hasOwnCount(n)          → type ∈ {agent, augmented, tool, gate}
                          && typeof config.perIteration === "number" && isFinite(...) && ≥ 0
stepCount(n, runs)      → hasOwnCount(n) ? config.perIteration : runs
stepPeople(n)           → type ∈ {gate, augmented} && typeof config.people === "number"
                          && isFinite(config.people) && config.people ≥ 1
                          ? Math.ceil(config.people) : 1          // defensive ceil; import and canvas already store integers
stepHumanCost(n, minutesPerPerson, runs, rate)
                        → humanCost(minutesPerPerson × stepPeople(n), stepCount(n, runs), rate)
uniformRuns()           → no iteration AND no work step hasOwnCount   // §4.4: when "per run" still means one thing
```

`humanCost(minutes, count, rate) = rate × minutes / 60 × count` keeps its body. Only the third
argument's meaning changes, from "runs/mo" to "this step's count per iteration".

**Route every human-time term through `stepHumanCost`.** Seven call sites compute human time today
(§3.3). If each one multiplies by `stepPeople` separately, one of them will get missed. With a single
helper that can't happen.

In the workspace, the iteration is read from two static inputs (`#iterationNameInput`,
`#iterationWeeksInput`, ux/10 §1) by `currentIteration()`, the same way `currentRuns()` reads
`#runsInput`. If the name is blank or the weeks value isn't > 0, `currentIteration()` returns
`null`. The pipeline then computes per month, the same fallback as import.

### 1.4 Workspace, persistence, undo

- **Pipeline store shape:** `{ id, name, purpose, level, iteration?, runs, rate, currency,
  subscriptions, updatedAt, nodes, conns }`. `iteration` is absent when there's none.
- **`persist()`:** `p.iteration = currentIteration()` when valid, otherwise `delete p.iteration`.
  So a half-typed iteration is never stored as an invalid object.
- **`snapshotWorkspace()` / `restoreSnapshot()`:** include the two **raw input strings** (not the
  validated object), so undo restores exactly what was on screen, half-typed state included.
  `perIteration` and `people` live in `nodes[].config` and are already in the snapshot.
- **`loadWorkspace()`:** fills both inputs from `p.iteration` (blank when absent).
- **`btnNewPipeline`:** no `iteration` (per month). Duplicate already deep-copies.
- **No `localStorage` migration and no marker.** Absent means month, which is how every stored
  pipeline already computes. `STORAGE_KEY` unchanged.
- **Continuous typing:** all four inputs (iteration name, weeks, a card's "times / {unit}", a card's
  "people") mutate state directly and never call `renderNodes()`. Live figures are patched through
  `renderInspector()` → `updateNodeCostChips()` (AGENTS.md rule). The iteration inputs live in
  static markup that `renderInspector()` never rebuilds, like `#runsInput`.
  - Card "times": blank deletes `config.perIteration`. A value that parses to a finite number ≥ 0
    sets it, fractions included.
  - Card "people": blank, unparseable, or < 1 deletes `config.people`. Otherwise
    `c = Math.ceil(value)`: `c > 1` stores `c`, and `c = 1` deletes the key. The typed text in the
    input is **not** rewritten mid-keystroke. The rounding is silent on the canvas, where the
    rounded value shows in the cost chip at once. The import warning (H4) exists because a pasted
    document gives no such live feedback.

### 1.5 Version: stays `gate-and-ledger/v3`, a written exception to decision 08 §1.2 (decided)

No format bump and no migration, the same treatment as `config.stage` and `config.mustStayHuman`.

**This is a deliberate exception, recorded here so it isn't cited as precedent without its reason**
(Kimmo, 2026-09-15). Decision 08 §1.2 bumps the format when (1) an existing field's *meaning*
changes, (2) omitting a field would be ambiguous, or (3) an old build would misprice the document
silently. BL-006 doesn't meet (2): absent always means month, one person, inherit `runs`. It
**does** meet (1) and (3), which `config.stage` and `mustStayHuman` never did: `runs` means "per
iteration" once `iteration` is set, and a pre-BL-006 build ignores all three keys and silently
prices every step at `runs` per month with one person.

Why the exception holds in crawl: there is one reader build (Kimmo's current `index.html`) plus
pasted model output that is re-validated on import. A bump without a migration would only buy a
warning in stale copies. **The exception doesn't carry over.** The next field that meets
criterion 1 or 3 is judged against 08 §1.2 again, on its own reasons, not on "BL-006 stayed v3".
If this pipeline JSON ever gets a second reader outside the browser (the walk trigger in
`AGENTS.md`), revisit the exception at that point.

Round-trip guarantees:
- Export → import keeps `iteration`, `perIteration` (including `0`) and `people` (> 1). A second
  export matches the first apart from `exportedAt`. A fractional `people` in the source comes back
  rounded up, with the warning shown once on the first import.
- A document without the three keys exports exactly as today. There's no `iteration: null`, no
  `perIteration`, and no `people: 1`.
- An older build reading a BL-006 document ignores the three keys and prices every step at `runs`
  per month with one person, silently. This is the accepted cost of the exception above.

### 1.6 `DOC_LEGEND` / `pipelineDoc`

`pipelineDoc(p)` adds `iteration: p.iteration` between `level` and `runs`, **only when
`p.iteration` is set** (omit the key otherwise, don't write `null`).

`DOC_LEGEND` changes (exact text; descriptive, never addressing the reader):

- **New key `iteration`:** "Optional { name, weeks }: the period the team plans and counts work in,
  e.g. { \"name\": \"sprint\", \"weeks\": 2 }. Every count and every money figure is per iteration.
  Omitted means one calendar month, labelled 'month'. Seats are priced per month and converted
  using weeks: seats per iteration = seat total ÷ ((52/12) ÷ weeks)."
- **New key `runs`:** "Default number of times each step happens per iteration (per month if there
  is no iteration). A step's config.perIteration overrides it for that step."
- **`fields`, appended after the `config.mustStayHuman` sentence:** "config.perIteration (optional;
  agent, augmented, tool, gate) is how many times this step happens per iteration, overriding
  runs; 0 means it doesn't happen, and fractions are allowed (0.5 = every other iteration). Omitted
  means the step happens runs times. config.people (optional; gate and augmented only; whole number,
  default 1; a fraction is rounded up on import) is how many people take part each time; it
  multiplies the step's human time in both the design and the baseline, but not model cost and not
  the touchpoint count. On gate and augmented steps config.manualMinutes is per person; on agent and
  tool steps it is the combined by-hand time of everyone involved."
- **`fields`, existing `manualMinutes` sentence:** "…per run" becomes "…each time the step
  happens".
- **`cost`, replaced:** "Money model, per iteration (per month if there is no iteration). count =
  config.perIteration if set, else runs. people = config.people on gate/augmented, else 1. H(m) =
  rate × m × people / 60 × count. seatTotal = Σ subscriptions (seatPrice × seats) per month, charged
  once; per iteration it is seatTotal ÷ ((52/12) ÷ iteration.weeks). A step in mode \"api\" costs
  config.api × count; in mode \"subscription\", 0 marginal. A gate costs H(manualMinutes); an
  augmented step costs its model cost plus H(manualMinutes × humanShare). Design = seats per
  iteration + Σ step costs. Manual baseline = Σ H(manualMinutes) over agent, augmented, tool and
  gate steps. Savings = baseline − design. Per month = per iteration × (52/12) ÷ weeks."
- **`nodeTypes.agent`:** unchanged. **`nodeTypes.augmented`:** append "Head count (config.people)
  multiplies the human part only."

---

## 2. Validation (`validatePipeline`)

**Warn, then drop or round. Nothing rejects.** Order matters: `iteration` is validated **before**
the node loop, so node warnings can name the unit. `where` = `node N ("title")`. `{unit}` = the
validated iteration name, or `month`. `{runs}` = the validated `runs`.

| # | Condition | Result | Message |
|---|---|---|---|
| V1 | `iteration` absent or `null` | silent, absent | — |
| V2 | `iteration` present, not a plain object (string, number, array, boolean) | warning, dropped | `` `iteration` must be { name, weeks }, e.g. { "name": "sprint", "weeks": 2 } — ignored; figures are per month. `` |
| V3 | object, `name` missing / not a string / blank after trim, **and** `weeks` valid | warning, dropped | `` `iteration.name` is missing — `iteration` ignored; figures are per month. Name the period your team plans in, e.g. "sprint". `` |
| V4 | object, `weeks` missing / not a number / not finite / ≤ 0, **and** `name` valid | warning, dropped | `` `iteration.weeks` must be a number of weeks greater than 0 (e.g. 2 for a two-week sprint) — `iteration` ignored; figures are per month. `` |
| V5 | both `name` and `weeks` invalid | **one** warning, dropped | `` `iteration` needs a name and a number of weeks greater than 0, e.g. { "name": "sprint", "weeks": 2 } — ignored; figures are per month. `` |
| V6 | extra keys inside `iteration` (e.g. `days`, `length`) | silent, not stored | — (if they replaced `weeks`, V4 fires and names it) |
| V7 | `weeks` as a numeric string (`"2"`) | as V4 | Louder than `runs`/`rate`, which default silently. Losing an iteration changes every unit on the page, so it has to be visible |
| R1 | `iteration` valid **and** `runs` missing, or not a finite number ≥ 0 | warning, `runs` → 500 | `` `runs` is missing — read as 500 per {unit}. Set `runs` to how many times a typical step happens per {unit} (e.g. stories per sprint). `` |
| P1 | `perIteration` absent or `null`, any type | silent, absent | — |
| P2 | `perIteration` present (not null) on trigger/output, **any value** | warning, dropped | `` where: `perIteration` doesn't apply to trigger and output steps — ignored. `` |
| P3 | agent/augmented/tool/gate, `perIteration` not a finite number, or < 0 | warning, dropped (inherits) | `` where: `perIteration` must be a number ≥ 0 (times per {unit}) — ignored; this step happens `runs` ({runs}) times per {unit}. `` |
| P4 | agent/augmented/tool/gate, number ≥ 0 (incl. `0`, fractions) | stored | — |
| H1 | `people` absent, `null`, or exactly `1`, on any type | silent, absent | — |
| H2 | `people` present (not null, not 1) on agent/tool/trigger/output, **any value** | warning, dropped | `` where: `people` only applies to gate and augmented steps — ignored. On an agent or tool step, put the by-hand time of everyone involved into `manualMinutes`. `` |
| H3 | gate/augmented, `people` not a finite number (`"6"`, `true`, `NaN`), or ≤ 0 (`0`, `-2`) | warning, read as 1 (absent) | `` where: `people` must be a whole number ≥ 1 — read as 1. `` |
| H4 | gate/augmented, `people` a finite non-integer > 0 (`2.5`, `0.5`) | warning, **rounded up**; stored when the result is > 1, absent when it is 1 | `` where: 2.5 people read as 3. `` (the value as written, then `Math.ceil`; wording mirrors the seats rule in 08 §1.8, "2.5 seats read as 3.") |
| H5 | gate/augmented, integer ≥ 2 | stored | — |

**Interactions, decided:**

- **One warning per key per node.** P2 wins over P3 (the type is the problem, not the value). H2
  wins over H3/H4.
- **R1 is the only warning about a key that already existed.** It fires only when an `iteration` is
  present, so documents without one keep today's silent `runs` default and get no new warnings
  (identity acceptance, §8.2). R1 is checked after V1–V5: an invalid `iteration` is dropped first,
  and R1 doesn't fire for it.
- **H3 vs H4:** `people: 0.5` is a positive fraction, so H4 applies: read as 1 and stored absent,
  with the "0.5 people read as 1." warning. `people: 0` or `-1` is H3. A numeric string (`"6"`) is
  H3, not coerced, the same strictness as V7 and P3.
- **`people` on a gate/augmented with `manualMinutes: 0`:** stored, no warning. The Analysis view's
  Unmeasured rule already flags the missing minutes.
- **`perIteration` with no `iteration`:** valid, no warning. The count is per month.
- **`perIteration: 0` on a subscription-mode step:** valid. It counts as a covered step with its own
  count of 0 (§3.4).
- **`perIteration` equal to `runs`:** stored as written. It's still an own count, so it **doesn't**
  scale with `runs` and is excluded from the breakeven threshold. Intentional: the author pinned it.
- **Seat import warnings** (08 §1.8, "subscriptions cost ¤X/mo…") stay per month. They describe the
  seat price as entered, and seat prices are monthly.
- **Nothing here touches `migrateLegacyDocument()`.** Legacy documents can't carry these keys.

`validatePipeline` rebuilds `config` key by key, so `perIteration` and `people` must be copied
explicitly, the same as `mustStayHuman`. The returned pipeline gains `iteration` only when valid.

---

## 3. Cost engine

### 3.1 Formulas

Notation: `it` = the active iteration or null. `ipm = iterationsPerMonth(it)`. `c(n) =
stepCount(n, runs)`. `p(n) = stepPeople(n)`. `m(n) = manualMinutes`, 0 on trigger/output.
`H(n, x) = rate × x × p(n) / 60 × c(n)`. **All money is per iteration unless named `…PerMonth`,
except `seatTotal`, which is the monthly seat price as entered.**

```
seatTotal          = Σ lines ( seatPrice × seats )             // per MONTH, as entered (unchanged)
seatsPerIteration  = seatTotal / ipm

stepModelCost(n)   = isApi(n) ? api × c(n) : 0                 // no people

nodeDesignCost(n)  =
  agent      → stepModelCost(n)
  augmented  → stepModelCost(n) + H(n, m(n) × humanShare)
  gate       → H(n, m(n))
  tool, trigger, output → 0

nodeManualCost(n)  =
  agent, tool          → rate × m(n) / 60 × c(n)               // p(n) is 1 by construction
  gate, augmented      → H(n, m(n))
  trigger, output      → 0                                     // make this explicit (see note)

design             = seatsPerIteration + Σ nodeDesignCost(n)
baseline           = Σ nodeManualCost(n)
savings            = baseline − design
savingsPct         = round(savings / baseline × 100)          // unit-free (§3.2)

designPerMonth     = design   × ipm                            // = seatTotal + Σ nodeDesignCost × ipm
baselinePerMonth   = baseline × ipm
savingsPerMonth    = savings  × ipm

touchpointsDesign  = count( gate + augmented )                 // unchanged: no people, no count
touchpointsToday   = count( agent|augmented|tool|gate with m(n) > 0 )   // unchanged
```

**Identity proof (no `iteration`, no `perIteration`, no `people`).** `ipm = 1` exactly, `c(n) =
runs`, `p(n) = 1`. So `seatsPerIteration = seatTotal`, `H(n, x) = rate × x / 60 × runs` (08's `H`),
`design = seatTotal + Σ nodeDesignCost` (08 §2.1), and `…PerMonth = …`. Every figure matches
decision 08 §2.1 term for term. `ipm` must be the literal `1`, not `(52/12)/(52/12)`, so the
identity doesn't rest on floating-point luck.

**Note on `nodeManualCost` for trigger/output.** Today it's `humanCost(config.manualMinutes, …)`
on every type. The validator strips minutes from trigger/output, but a hand-edited stored pipeline
could still carry them, and they'd count. Decision 08 §5 says they're ignored. While touching this
function, return 0 for those types. This is an existing drift, not a new rule.

### 3.2 Why shares and thresholds don't change

Every step cost is a per-iteration figure, and so is `seatsPerIteration`. Converting to per month
multiplies **every** term by the same `ipm`. So any ratio of two engine figures is the same in
either unit: `savingsPct`, `share(n) = D(n)/design`, seat share, a lever's saving as a share of
design, and the priciest-step percentage. `BOTTLENECK_SHARE` (25%) and `AUTOMATE_SAVE_SHARE` (10%)
therefore need no change, and the priciest step is the same step in either unit.

One trap: this only holds if seats enter as `seatsPerIteration`. Any call site that mixes the
monthly `seatTotal` with a per-iteration step cost breaks the ratio. §3.3 lists them.

### 3.3 Call sites that must change (for `data`)

**Read `runs` directly and must use `stepCount` / `stepPeople` (via `stepHumanCost`):**

| function | today | change |
|---|---|---|
| `stepModelCost` (~3114) | `api × runs` | `api × stepCount(n, runs)` |
| `nodeDesignCost` (~3120) | `humanCost(m, runs)`, `humanCost(m × share, runs)` | `stepHumanCost(n, m, …)`, `stepHumanCost(n, m × share, …)` |
| `nodeManualCost` (~3132) | `humanCost(m, runs)` | per §3.1 table |
| `nodeCostChipText` (~3154, ~3159) | gate/augmented `humanCost(…, runs)` | `stepHumanCost`; unit label per §7 |
| `renderInspector` (~3347, ~3357) | `apiCost = api × runs`; augmented split `humanCost(…, runs)` | `api × stepCount`; `stepHumanCost` |
| `renderCostCallout` (~3433, ~3437, ~3439) | `humanCost(…, runs)`; "at R runs/mo" | `stepHumanCost`; the step's own count and unit (§4.3) |
| `subscriptionSummary` (~3248–3257) | `apiPerRun × runs` | §3.4 |
| `leverFor` (~3528) | `humanCost(m × k, runs)` | `stepHumanCost(n, m × k, …)` (§4.2) |
| `analyzeProcess` (~3620–3629) | minutes sums; `perMinutePrice = rate/60 × runs` | §4.4 |
| `renderVerdict` formula text (~3310) | "Σ by-hand min × R runs × €/hr" | ux/10 §13; the numbers come from `pipelineTotals()` |

**Mix `seatTotal` with step costs and must use `seatsPerIteration`:**

| function | today | change |
|---|---|---|
| `pipelineTotals` (~3223) | `design = seatTotal + …` | `design = seatsPerIteration + …`; return both `seatTotal` (monthly) and `seatsPerIteration` |
| `renderCostCallout` (~3441) | `seatTotal > priciest.cost`; "Subscriptions (€S/mo)" | compare and print `seatsPerIteration` |
| `analyzeProcess` (~3630) | `seatShare = seatTotal / design` | `seatsPerIteration / design` |
| `ledgerHtml` (~3865) | `scaleMax` over `seatTotal` | `seatsPerIteration` |
| `ledgerSeatsRowHtml` (~3856–3857) | bar width and amount | `seatsPerIteration` |
| `findingsHtml` Tier 4 (~3978) | "(€seatTotal of €design)" | `seatsPerIteration` |
| `subscriptionSummary` (~3256–3257) | `seatDelta`, `breakevenRuns` | §3.4 |
| `renderInspector` "Model cost" (~3388) | `seatTotal + apiTotal` | `seatsPerIteration + apiTotal` |

**Stay monthly on purpose:** subscription line totals and the seat-total readout in the
subscriptions block (`renderSubscriptions`, `updateSubscriptionAmounts`), the `#subsWarning` texts,
and the import seat warnings. These show the seat **price** as entered, not a share of an
iteration's cost. When an iteration is set, the block adds a secondary "≈ ¤X / {unit}" line
(ux/10 §6).

**Display rounding for `seatsPerIteration`** is ux/10 §8: a separate `fmtSeats()` formatter
(always 2 decimals) at the three places the figure appears on its own (subscriptions secondary
line, breakeven comparison, Analysis Seats row and its finding). Everywhere else keeps `fmt()`.
The engine never rounds. Every comparison, share and `ceil` in this doc uses the unrounded value.

**Safer shape:** have `pipelineTotals()` and `subscriptionSummary()` stop returning a bare
`seatTotal` key and return `seatTotalPerMonth` plus `seatsPerIteration` instead. Then every call
site above fails loudly until it has been touched. That's `data`'s call.

### 3.4 Seats vs API, and the breakeven (decided rule, edge cases settled)

```
covered[]                    = subscription-mode agent/augmented steps
  each: { node, apiPerRun: api, count: c(n), ownCount: hasOwnCount(n), apiTotal: api × c(n) }
coveredApiTotal              = Σ covered apiTotal                        // per iteration, at current counts
seatDelta                    = coveredApiTotal − seatsPerIteration       // > 0 seats save; < 0 seats cost more
fixedCoveredApi              = Σ covered with ownCount      ( api × perIteration )
inheritingCoveredApiPerRun   = Σ covered without ownCount   ( api )

breakeven =
  if covered is empty or seatTotal = 0            → none            (existing states: nothing / "unpriced")
  else if every covered step has api = 0          → "no-api-price"  (existing sentence)
  else if inheritingCoveredApiPerRun = 0          → "comparison-only"
  else if fixedCoveredApi ≥ seatsPerIteration     → "any-volume"
  else                                            → "threshold",
       breakevenRuns = ceil( (seatsPerIteration − fixedCoveredApi) / inheritingCoveredApiPerRun − 1e-9 )
```

`subscriptionSummary()` returns `breakeven: { kind, runs }` (`runs` only on `"threshold"`) in place
of the bare `breakevenRuns`, along with `seatsPerIteration`, `coveredApiTotal`, `seatDelta`,
`fixedCoveredApi`, `inheritingCoveredApiPerRun`.

**The comparison** is shown for `threshold`, `any-volume` and `comparison-only`: *seats ¤X / {unit}
vs ¤Y / {unit} if the covered steps were paid per API call, at their current counts*, plus which
side is cheaper and by how much (`seatDelta`). For `no-api-price` the existing sentence replaces
the whole block, because comparing against ¤0 says nothing (ux/10 §7.2).

**Threshold, shown only for `"threshold"`:** *seats pay off **from** N runs / {unit}; you're at R*.
"From", not "above": at `N = ceil(…)` seats are already no dearer (checked in §8.1). Exact copy for
all four kinds is ux/10 §7.

Edge cases, decided:

| case | kind | what's said | why |
|---|---|---|---|
| no covered step inherits `runs` (all have `perIteration`) | comparison-only | comparison only, no threshold, no "any volume" | Nothing covered scales with `runs`, so a threshold "in runs" is meaningless and "at any volume" is vacuous. The comparison already says which side wins. (BL-006: "show the comparison only.") |
| inheriting covered steps exist, but all have `api = 0` (and some own-count step is priced) | comparison-only | comparison only | Changing `runs` can't change the API side. A threshold would divide by zero. This is different from "no API price", because the fixed steps are priced. **ux/10 §7.2's trailing sentence doesn't fit this case (§12, ux/10 follow-ups)** |
| every covered step has `api = 0` | no-api-price | existing "No API price on the covered steps yet to compare." | unchanged (08 §5) |
| `fixedCoveredApi ≥ seatsPerIteration` (inheriting step present) | any-volume | "seats are cheaper at any number of runs" | API = fixed + inheriting × runs ≥ fixed ≥ seats for every runs ≥ 0. A tie (`=`) counts as any-volume: at 0 runs the two are equal, and above 0 seats win |
| `runs = 0` | whatever the counts give | comparison at 0 for inheriting steps; the threshold is still computed and shown against "you're at 0" | The threshold doesn't depend on current `runs` |
| `perIteration: 0` on a covered step | counts as fixed, contributes 0 | — | It's an explicit count |
| covered steps, `seatTotal = 0` | none; existing "unpriced" state | unchanged | 08 §1.8 |
| seats, no covered step | none; existing "seats cover nothing" state | unchanged | 08 §1.8 |
| no `iteration`, no `perIteration` | threshold / no-api-price exactly as today | "runs / month" | `fixed = 0`, `inheriting = coveredApiPerRun`, `seatsPerIteration = seatTotal` ⇒ `ceil(seatTotal / coveredApiPerRun)`, 08 §2.2 |

**Compute on unrounded values.** `seatsPerIteration` is 13.846…, not 13.85. The `− 1e-9` inside
`ceil` absorbs float noise like `20.000000000004 → 21`, which today's code can also hit.

**There is no "pays off after N iterations".** Seats and API calls both recur (BL-006), so the rule
has no time-to-breakeven.

---

## 4. Analysis view effects

### 4.1 Units

- **Money follows the pipeline unit.** Header money line, ledger bars and amounts, axis ticks,
  Seats row, every finding sentence, kept-by-decision sum and the no-baseline banner are all per
  `{unit}`. A per-month secondary figure appears on the header money line only, and only when an
  `iteration` is set (ux/10 §3b). Ledger and findings carry no per-month figures, to keep them
  readable.
- **Shares and thresholds are unit-free** (§3.2): 25%, 10%, seat share, pct saved. No change.
- **`GATE_MINUTES_GUARD` (5 min) reads `manualMinutes` per person, per occurrence**, not
  `m × people` and not `m × count`. The guard asks whether the step is sign-off-sized or work-sized.
  A two-minute sign-off by six people is still a sign-off, and head count and frequency are already
  in the saving that the 10% rule tests.

### 4.2 Categories, ladder and findings

- **Ladder savings** (`leverFor`) use the step's own count and people: gate → augmented 50% saves
  `H(n, m × 0.5)`; augmented → 25% saves `H(n, m × (share − 0.25))`; augmented → agent saves
  `H(n, m × share)`. Rungs, guard and marker rules are otherwise unchanged. **No new rung for
  "fewer people" or "fewer times"**: those are design choices, not automation, and the ladder only
  prices automation. They do appear as levers in text (next bullet).
- **Bottleneck sentence facts:** `{m} min × {people} people × {count} / {unit}` in place of "{m}
  min by hand every run". The `people` clause is omitted when `people` is 1. The **marked**
  template's levers become "fewer minutes, fewer people, or fewer times per {unit}, not removing
  the person", because head count and frequency are now real levers on a kept step.
- **Good sentences:** "… min by hand per run" becomes per occurrence with the count, e.g. "saves
  ¤150 / sprint (10 min by hand × 15 / sprint)". A step with `perIteration: 0` gets the design-cost
  template at ¤0. It is **not** Unmeasured, because the count is explicit.
- **"Each minute adds ¤X" (Unmeasured), decided:** per step, `X = rate / 60 × c(n) × p(n)` per
  `{unit}`. It uses the step's own count and people, never `runs` (BL-006 scope 5). **Group
  sentence:** when every step in the group has the same `c × p`, one figure ("each minute on any of
  them adds ¤X / sprint"). Otherwise each name carries its own figure ("… adds ¤6 on Sprint
  planning and ¤60 on Daily standup / sprint"). Without that split, a single figure would be wrong
  for all but one step.
- **Categories and precedence:** unchanged. Unmeasured still means `m = 0` on a human step, whatever
  its `people`.

### 4.3 Priciest-step callout (`renderCostCallout`)

Same templates, with the step's own frequency and head count. Gate: "{m} min by hand × {people}
people × {count} / {unit} at ¤R/hr". Agent/augmented-API: "It runs on the API {count} times /
{unit}". The seats clause compares and prints `seatsPerIteration`. Percentages are unit-free.

### 4.4 Process header metrics: touchpoints, active effort, "per run"

**What "per run" means once counts differ (decided).** At step level, **"per run" means "each time
this step happens"** (one occurrence). `manualMinutes`, `api` and the ladder all read that way.
At pipeline level, a "per run" figure only makes sense when every step happens once per run, i.e.
`uniformRuns()`: no `iteration` and no step with its own count. Once any step has its own count, a
standup (10 / sprint) and a story step (15 / sprint) can't be summed "per run", and the only common
denominator is the iteration, which is also what money uses.

Why the predicate includes "no `iteration`", not only "no own counts": the brief requires all three
variants to share `iteration`. Keying the metric's unit to `iteration` keeps it stable while you
switch between crawl, walk and run, even when a variant removes the only step with its own count.
Every existing document (no `iteration`, no `perIteration`) keeps today's per-run figures exactly.

| metric | `uniformRuns()` true (every existing doc) | otherwise |
|---|---|---|
| **Human touchpoints (was N)** | unchanged | **unchanged: one per step.** `people` never counts. `perIteration` never counts, including `0`. Touchpoints describe the shape of the process, and letting a count of 0 remove one would let an author make a design look leaner by typing a number |
| **Active human effort** | "min / run": today Σ `m × p` over work steps → design Σ gate `m × p` + augmented `m × share × p`. With no `people` this is exactly today's figure | "**person-hours / {unit}**": today Σ `m × p × c / 60` → design Σ gate `m × p × c / 60` + augmented `m × share × p × c / 60`. Still "hands-on effort, not elapsed time" |
| **Handoffs, pickups** | "/ run", as today | Same structural counts over `conns`, **not weighted by count**. Relabelled so they don't claim "/ run" ("in the process graph", ux/10 §9). Weighting an edge needs a frequency *per edge*, and an edge between a 1/sprint and a 15/sprint step has none. Deferred (§9) |
| **Per-minute price** | `rate / 60 × runs` "/ month", as today | `rate / 60 × runs` per `{unit}`, labelled as the price of one more by-hand minute **for one person on a step that happens `runs` times**. Per-step figures live in the Unmeasured findings (§4.2) |
| **Kept human by decision** | unchanged | Σ `nodeDesignCost` of marked steps, per `{unit}` |

Person-hours per iteration always equal `baseline ÷ rate` (today) and the human part of design ÷
`rate` (design). That makes a handy acceptance cross-check (§8.1).

**A variant comparison trap that remains:** month-based variants (no `iteration`) where one variant
has a step with its own count and another doesn't will switch this metric's unit between them. The
brief's instruction to set an `iteration` whenever cadences differ makes this rare. Accepted.

---

## 5. Stored data and seeds

- No change to `demoPipeline()` or `sdlcPipeline()`. Both stay per month with no counts or people,
  and the identity acceptance test runs against them.
- No change to `migrateStoredPipelines()` or `buildMigrationNote()`. Legacy documents have no
  iteration, and their note stays per month.
- A Scrum seed would be a separate decision for Kimmo. §8.1 is shaped so it could become one.

---

## 6. Edge cases (summary)

| case | behaviour |
|---|---|
| `iteration` absent | `ipm = 1`, unit "month", no secondary per-month figure, everything as today |
| `iteration.weeks` very small (`0.2`, a day) | `ipm = 21.67`; seats per iteration small; valid |
| `iteration.weeks` large (`52`) | `ipm = 0.083`; seats per iteration = 12 × monthly; valid |
| iteration half-typed on canvas | per-month fallback live; not persisted; quiet note (ux/10 §2) |
| `iteration` present, `runs` missing on import | R1 warning, `runs` = 500 per {unit} |
| `runs = 0` | inheriting steps cost 0; steps with their own counts still cost; breakeven §3.4 |
| `perIteration: 0` | step costs 0 in design and baseline; still a touchpoint (design, and today if `m > 0`); counts as fixed in breakeven |
| `perIteration` fractional | multiplies as written (`0.5` = every other iteration) |
| `people` fractional (`2.5`) | rounded up to 3 (H4 warning on import; silent on canvas) |
| `people` on a gate with `m = 0` | ¤0; Unmeasured; "each minute adds rate/60 × c × p" |
| augmented with `people > 1`, `humanShare = 1` | design human = baseline, plus the model: dearer than by hand; the existing "dearer" flag |
| step added by the design that doesn't exist today | 08 §2.3 trade-off unchanged, now measured in person-minutes per iteration |
| a conditional per-story branch (15% of stories) | **keep average minutes on an inheriting step** (brief rule, 1.5 min). Don't use `perIteration: 2.25`, because it would stop scaling with `runs` and drop out of the breakeven threshold. Use `perIteration` for a *different cadence*, not for a *probability* |
| variants with different `iteration` | displayed as-is; the brief forbids it; not warned in crawl |

---

## 7. Labels and units the UI must follow (information only; layout and copy are ux/10)

### 7.1 Rules

1. **The unit is the iteration name, as written** (`sprint`, `Sprint`, `PI`), or `month` when there
   is no iteration. Every money figure carries it. No pluralising is needed with "/ {unit}".
2. **Money leads per iteration.** Verdict bar (manual → design → save), top "Est. cost" chip, node
   cost chips and pills, inspector agent rows and model cost, ledger, findings, callout.
3. **A per-month figure is secondary and appears only when an `iteration` is set.** It never appears
   as a duplicate "/ month · / month". It goes on the verdict bar and the Analysis header money line
   and nowhere else (ux/10 §3). Per-month = per-iteration × `ipm`, from `pipelineTotals()`, never
   re-derived in render code.
4. **Pipeline-level count word stays "runs"**: "Runs / {unit}" next to the iteration inputs, and in
   the breakeven ("from N runs / {unit}"). Not "volume", not "flow".
5. **Step-level count input reads "times / {unit}"**, with the inherited `runs` value as a
   placeholder, so blank visibly means "inherits". A typed `0` must look different from blank.
6. **"people"** input only on gate and augmented cards. The minutes label on those cards says it's
   per person.
7. **Seat prices stay monthly where they're entered** ("Seat price / mo", line totals). The
   conversion to per iteration shows wherever seats are part of a total, plus the secondary line in
   the subscriptions block.
8. **"≈" on the standalone converted seat figure** (adopted, ux/10 §6): €13.85 / sprint is an
   amortisation, not a bill.
9. **Formula lines** (`.s-formula`) name the real terms (ux/10 §13).
10. **`seatsPerIteration` shown on its own uses `fmtSeats()` (2 decimals)**; every other amount
    keeps `fmt()` (ux/10 §8).

### 7.2 Figures that must be available to render (all from engine functions)

`iterationUnit`, `ipm`, `seatsPerIteration`, `seatTotal` (monthly), totals per iteration and per
month, per step `stepCount`, `hasOwnCount`, `stepPeople`, `subscriptionSummary().breakeven.kind`,
`breakeven.runs`, `uniformRuns()`.

### 7.3 Questions for belle: answered in ux/10

| # | question | answer in `ux/10-iterations.md` |
|---|---|---|
| 1 | where iteration name/weeks sit; relabel of runs | §1: above Runs; "Runs / {unit}" |
| 2 | half-typed iteration state | §2: quiet `.sub` note, month fallback |
| 3 | where the per-month secondary appears | §3: verdict bar and Analysis header only |
| 4 | converting `runs` when an iteration is added | §4: never; one session-only reminder |
| 5 | card layout and pill echoes for times/people | §5 |
| 6 | per-iteration line in the subscriptions block | §6: yes, "≈ ¤X / {unit}", iteration-gated |
| 7 | breakeven wording for the four kinds; fixed vs inheriting | §7: "from N"; covered-steps line |
| 8 | money formatting of converted seats | §8: `fmtSeats()`, 2 decimals, three places |
| 9 | long iteration names | §10: truncate in pills/chips only; `maxlength="24"` on the input |
| 10 | Analysis header labels under `uniformRuns()` | §9 |
| 11 | minutes label once `people` exists | §5.2: "Minutes by hand / person, each time" |

---

## 8. Worked examples (acceptance values)

The engine values below are unrounded. On-screen strings follow `fmt()`, or `fmtSeats()` for a
standalone `seatsPerIteration` (ux/10 §8). Rate €60/h throughout, so `rate/60 = €1` per
person-minute.

### 8.1 Scrum sprint, the BL-006 acceptance pipeline

**Inputs.** `iteration: { name: "sprint", weeks: 2 }`, `runs: 15`, `rate: 60`, `currency: "€"`,
`subscriptions: [ { plan: "Claude Team", seatPrice: 30, seats: 1 } ]`.

| id | type | title | mode · api | m | people | perIteration | count used |
|---|---|---|---|---|---|---|---|
| start | trigger | Sprint starts | — | — | — | — | — |
| plan | gate | Sprint planning | — | 120 | 6 | 1 | 1 |
| standup | gate | Daily standup | — | 15 | 6 | 10 | 10 |
| digest | agent | Summarise blockers for standup | subscription · 0.50 | 0 | — | 10 | 10 |
| refine | augmented | Refine stories | api · 0.09, humanShare 0.5 | 60 | 3 | 1 | 1 |
| build | augmented | Implement story | subscription · 0.40, humanShare 0.5 | 240 | 1 | — | 15 (inherits) |
| review | gate | Code review | — | 30 | 1 | — | 15 (inherits) |
| ci | tool | CI and merge | — | 10 | — | — | 15 (inherits) |
| done | output | Increment shipped | — | — | — | — | — |

(`api` values are hand-edited placeholders, as `MODELS` intends.)

**Conversion.**
`ipm = (52/12) / 2 = 52/24 = 13/6 = 2.1667` sprints / month.
`seatsPerIteration = 30 ÷ 13/6 = 180/13 = 13.846…`. Via `fmtSeats()` this shows as
**"≈ €13.85 / sprint"** ✓ (BL-006; ux/10 §8).

**Per step, per sprint** (`H = €1 × minutes × people × count`):

| step | design | baseline | arithmetic |
|---|---|---|---|
| Sprint planning | **€720** ✓ | €720 | 120 × 6 × 1 = 720 |
| Daily standup | **€900** ✓ | €900 | 15 × 6 × 10 = 900 |
| Summarise blockers | €0 | €0 | subscription; m = 0 |
| Refine stories | €90.09 | €180 | model 0.09 × 1 = 0.09 (**no × people**); human 60 × 0.5 × 3 × 1 = 90; baseline 60 × 3 × 1 = 180 |
| Implement story | €1,800 | €3,600 | subscription; human 240 × 0.5 × 1 × 15 = 1,800; baseline 240 × 15 = 3,600 |
| Code review | €450 | €450 | 30 × 1 × 15 |
| CI and merge | €0 | €150 | tool; baseline 10 × 15 |
| Seats | €13.846 | — | 180/13 |

**Augmented people check** ✓: with `people: 1` on Refine stories, human = 30, model = 0.09,
baseline = 60. With `people: 3`, human = 90, model **still 0.09**, baseline = 180. Touchpoints are
the same either way.

**Totals.**

| | per sprint | per month (× 13/6) |
|---|---|---|
| Manual today | **€6,000** (720+900+180+3,600+450+150) | **€13,000** |
| This design | **€3,973.94** (13.846 + 720 + 900 + 90.09 + 1,800 + 450) | **€8,610.20** (= 3,960.09 × 13/6 + 30) |
| You save | **€2,026.06** | **€4,389.80** |
| % saved | round(2,026.06 / 6,000 × 100) = **34%** | 34% (unit-free) |

On screen (`fmt()`): €6,000 → €3,974 → €2,026 / sprint; secondary €13,000 → €8,610 → €4,390 / mo
(ux/10 §3). Cross-check: design per month = seats **€30** + step costs 3,960.09 × 13/6 = 8,580.195.
Adds up.

**Touchpoints:** design = gates plan, standup, review + augmented refine, build = **5**. Today =
steps with m > 0: plan, standup, refine, build, review, ci = **6** (digest has 0). "5 (was 6)". The
6 people on planning and standup add nothing ✓.

**Seats vs API (§3.4).** Covered: digest (own count 10, api 0.50), build (inherits, api 0.40).
- `coveredApiTotal = 0.50 × 10 + 0.40 × 15 = 5 + 6 = €11 / sprint`
- `seatDelta = 11 − 13.846 = −2.846` → seats cost **€2.85 / sprint more** than the API at current
  counts.
- `fixedCoveredApi = 5`, `inheritingCoveredApiPerRun = 0.40`
- `breakevenRuns = ceil((13.846 − 5) / 0.40) = ceil(8.846 / 0.40) = ceil(22.115) = **23**` ✓ →
  "Seats pay off from 23 runs / sprint — you're at 15."
- Check: at 22 runs the API costs 5 + 8.80 = 13.80 < 13.846 (API cheaper). At 23 it costs
  5 + 9.20 = 14.20 > 13.846 (seats cheaper). So the wording is "from 23".

Variants of the same pipeline:
- **Only the fixed step covered** (build switched to `mode: "api"`): covered = digest only,
  `inheriting = 0` → **comparison-only**: "Seats €13.85 / sprint vs €5 / sprint on the API", no
  threshold ✓. (Design rises by build's model cost 0.40 × 15 = €6 → €3,979.94.)
- **Any-volume:** digest `perIteration: 30` (fixed €15 ≥ €13.846), build still covered →
  **any-volume**: "Seats are cheaper at any number of runs / sprint."
- **No API price:** digest and build both `api: 0` → "No API price on the covered steps yet to
  compare."

**Analysis view (per sprint, design D = €3,973.94).**

| step | D | share | lever (per step count × people) | lever / D | category |
|---|---|---|---|---|---|
| Implement story | 1,800 | 45% | → aug 25%: 240 × 0.25 × 1 × 15 = 900 | 23% | **Bottleneck** (precedence) |
| Daily standup | 900 | 23% | m 15 ≥ 5 → aug 50%: 15 × 0.5 × 6 × 10 = 450 | 11.3% | **Could automate further** |
| Sprint planning | 720 | 18% | m 120 → aug 50%: 120 × 0.5 × 6 × 1 = 360 | 9.1% | Good |
| Code review | 450 | 11% | 30 × 0.5 × 1 × 15 = 225 | 5.7% | Good |
| Refine stories | 90.09 | 2% | → aug 25%: 60 × 0.25 × 3 × 1 = 45 | 1.1% | Good |
| Summarise blockers | 0 | 0% | none (agent) | — | Good (new step, €0) |
| CI and merge | 0 | 0% | none (tool) | — | Good (saves €150) |
| Seats | 13.85 | 0.3% | — | — | row |

- Header: **€6,000 → €3,974 → €2,026 / sprint (34%)**, secondary €13,000 → €8,610 → €4,390 /
  month. Touchpoints **5 (was 6)**. `uniformRuns()` is false, so active effort reads
  **100 → 66 person-hours / sprint** (6,000 min → 3,960 min; = baseline ÷ €60 and human design ÷
  €60 ✓). Per-minute price **€15 / sprint** (€1 × 15, one person, a step at the default count).
- Standup finding: "If Daily standup became augmented at 50% human share, the design would drop by
  up to €450 / sprint (11%), before any model cost. Touchpoints stay at 5."
- **Unmeasured per-step figures** (if planning and standup both had `m = 0`): planning €1 × 1 × 6 =
  **€6 / sprint per minute**, standup €1 × 10 × 6 = **€60 / sprint per minute**. They differ, so the
  group sentence carries both figures.

**Why this matters (contrast):** written the old way (one `runs = 15`, people folded into minutes),
planning becomes 720 person-min × 15 = €10,800 / sprint, fifteen times its real cost. It would be
the Bottleneck, and the Analysis view would point at the wrong step.

### 8.2 Identity: LinkedIn seed (`demoPipeline`), unchanged

No `iteration`, no `perIteration`, no `people`. `ipm = 1`, `c = runs = 500`, `p = 1`.
Design = 20 + 6 × 1 × 500 = **€3,020 / month**. Baseline = 26 × 500 = **€13,000 / month**. Savings
**€9,980 (77%)**. Breakeven: fixed 0, inheriting 0.03, seats 20 → ceil(20 / 0.03) = ceil(666.67) =
**667 runs / month**, at 500. Active effort **26 → 6 min / run** (`uniformRuns()` true). All match
[pipeline-analysis §9.1](../product/pipeline-analysis.md) and 08 §4. **No new import warnings**
(R1 needs an `iteration`, so it can't fire). The SDLC seed likewise stays at €68 / month and
breakeven 1,000.

### 8.3 Month fallback with an own count

No `iteration`, `runs: 500`, plus one gate "Monthly steering review" `m: 60`, `people: 4`,
`perIteration: 1`. Cost = €1 × 60 × 4 × 1 = **€240 / month**, not 60 × 500 = €30,000.
`uniformRuns()` is now false, so the Analysis header shows person-hours / month.

### 8.4 Import rounding and warnings (acceptance)

Take §8.1 and change it one way at a time, then import:

| change | warning (exact) | result |
|---|---|---|
| planning `people: 2.5` | `node 2 ("Sprint planning"): 2.5 people read as 3.` | stored `people: 3`; planning = 120 × 3 × 1 = **€360 / sprint** (not €120, which is what dropping to 1 would give); re-export writes `3` |
| planning `people: 0.5` | `node 2 ("Sprint planning"): 0.5 people read as 1.` | stored absent; €120 / sprint |
| planning `people: 0` | `` node 2 ("Sprint planning"): `people` must be a whole number ≥ 1 — read as 1. `` | stored absent; €120 / sprint |
| review `people: 2` on the agent "Summarise blockers" instead | `` node 4 ("Summarise blockers for standup"): `people` only applies to gate and augmented steps — ignored. On an agent or tool step, put the by-hand time of everyone involved into `manualMinutes`. `` | dropped; no cost change |
| remove `runs` (keep `iteration`) | `` `runs` is missing — read as 500 per sprint. Set `runs` to how many times a typical step happens per sprint (e.g. stories per sprint). `` | every inheriting step at 500 |
| `iteration: { name: "sprint", weeks: "2" }` | `` `iteration.weeks` must be a number of weeks greater than 0 (e.g. 2 for a two-week sprint) — `iteration` ignored; figures are per month. `` | per month; R1 does **not** also fire |

(Node numbers are the positions in the §8.1 table, trigger = 1.)

---

## 9. Crawl scope vs deferred

**Crawl (ship, BL-006):** §1 contract; §1.4 workspace/undo; §2 validation; §3 engine and call sites;
§4 Analysis effects; §1.6 legend; the ux/10 surfaces; §8 as acceptance values.

**Deferred (not built; don't pull in):**
- **Elapsed / calendar time:** lead time, wait/queue time, cycle time. Different metric, own fields
  (`parking-lot.md`, walk).
- **Rework-loop probabilities** (QA bounces, review rounds). Fold into minutes for now.
- **Per-step rate overrides** (PO vs dev vs QA). `rate` stays one pipeline value. A six-person
  ceremony is priced at one loaded rate.
- **Build / maintenance cost of the automation itself** (investment-vs-savings breakeven). The gap
  most likely to flatter "run". For `neo` / `hal`'s parking lot.
- **`people` on agent/tool** as a baseline-only multiplier. Accepted crawl limitation (§11 item 3);
  it would be additive later.
- **Count-weighted handoffs/pickups** (needs per-edge frequency).
- **A "fewer people / fewer times" ladder rung.**
- **Side-by-side variant comparison and lineage**, and any cross-variant check that `iteration` and
  person-minutes per iteration match.
- **Iteration calendars** (holidays, uneven sprints, "13 sprints a year"). `weeks` is the whole
  model.
- **A format bump** for these keys. Decided against (§1.5), to be revisited only at the walk
  trigger.

---

## 10. Self-challenge (and what changed)

1. **"`manualMinutes` now means per person on human steps and all-hands on agent/tool. That's two
   meanings for one key."** True, and it bites exactly in the exercise BL-006 exists for. When the
   run variant replaces a six-person standup with an agent, the agent's `manualMinutes` must be
   written as 90, which is the by-hand multiplication BL-006 wanted to remove. *Kept the decided
   scope* (people on gate/augmented only), which Kimmo has since accepted as a known crawl
   limitation. Mitigated by the legend sentence (§1.6), the H2 warning text that says what to do,
   the agent/tool card hint (ux/10 §5.2), and a brief rule (§12). **Still the sharpest.**
2. **"Switching the active-effort metric between min/run and person-hours/iteration is two metrics
   pretending to be one."** Considered always showing person-hours per iteration. Rejected: it
   changes the seeds' displayed figure and breaks the identity promise for no gain when every step
   does happen once per run. *Kept the switch*, keyed to `iteration` for cross-variant stability
   (§4.4).
3. **"`perIteration: 0` should remove the touchpoint: the step doesn't happen."** Rejected.
   Touchpoints are structure. A count-driven touchpoint would let a number silence the count the
   verdict bar leads with. If the step really doesn't exist, delete it.
4. **"An omitted `perIteration` can make a design cheaper or dearer, which breaks 08's omission
   rule."** The rule says omission never makes a design *cheaper*. Inheriting `runs` is the only
   default that reproduces pre-BL-006 behaviour, and no direction-safe default exists (the "safe"
   value for planning is 1, for a story step it's `runs`). *Accepted*, with P3's warning making
   invalid values visible. (For `people` a direction-safe rule does exist, rounding up, and it was
   adopted: §1.2, H4.)
5. **"The guard should use m × people: a 2-min, 6-person gate is 12 person-minutes of work."**
   Rejected (§4.1). The guard classifies the step, and the 10% rule already sees head count through
   the saving. In §8.1, planning's 120 × 6 × 1 still fails the 10% test and standup's 15 × 6 × 10
   passes. Frequency and people decide it, not the guard.
6. **"Seats per sprint are fiction: nobody pays €13.85."** Yes, it's amortisation. It's the only way
   to put a monthly bill on the same axis as per-sprint work. *Revised:* "≈" on the standalone
   figure (adopted in ux/10 §6). The subscription block stays monthly.
7. **"Weighting handoffs by count is easy: use the downstream step's count."** Not in general: a
   15/sprint step handing to a 1/sprint step batches, it doesn't hand off 15 times. *Deferred.*
8. **"Validate `iteration` weeks strings silently like `runs`."** Rejected (V7). Losing the iteration
   changes every unit on screen.
9. **"Staying v3 against 08's own rule is convenience dressed as a decision."** Partly. The
   exception is now written down with its reason and its expiry (§1.5), so the next field can't
   borrow it silently.

---

## 11. Resolved 2026-09-15

Items keep their original numbers, because ux/10 cites them.

| # | item | resolution | where it now lives |
|---|---|---|---|
| 1 | Staying v3 contradicts decision 08 §1.2 (criteria 1 and 3 apply) | **Keep `gate-and-ledger/v3`** (Kimmo). Recorded as a deliberate, written exception to 08's bump rule, with its reason and when to revisit it | §1.1, §1.5, §9, §10.9 |
| 2 | "Seats pay off *above* 23" is off by one | **"From N"** (belle; checked in §8.1) | §3.4, §8.1, ux/10 §7.2 |
| 3 | `people` only on gate/augmented, so agent/tool `manualMinutes` is combined person-minutes | **Accepted as a known crawl limitation** (Kimmo). Mitigated by the legend, the H2 wording, and the agent/tool card hint | §1.2, §10.1, ux/10 §5.2 |
| 4 | `fmt()` shows €13.85 as €14 | **`fmtSeats()`**: 2 decimals, used only where `seatsPerIteration` appears on its own (three places). The engine stays unrounded (belle) | §3.3, §7.1 item 10, §8, ux/10 §8 |
| 5 | Warning for a document with `iteration` but no `runs` | **Kept** (Kimmo) as validation row R1 | §1.1, §2 R1, §8.4 |
| 6 | Fractional `people` dropped to 1 makes a design cheaper | **Rounded up (`ceil`) with a warning**, consistent with `seats` (Kimmo). Canvas rounds silently | §1.2, §1.3, §1.4, §2 H3/H4, §8.4 |

---

## 12. Docs to reconcile (when `data` ships; not edited here)

- **`AGENTS.md`**
  - *Pipeline store:* shape gains optional `iteration`. `runs` = default times per iteration.
  - *Active workspace / Persistence:* iteration inputs, persisted only when valid, raw strings in the
    undo snapshot, no migration.
  - *Node rendering:* "times / {unit}" input on priced cards, "people" on gate/augmented (both
    continuous-typing; people rounds up); chip unit; count/people pills.
  - *Budget calc:* `seatsPerIteration`; breakeven kinds (threshold / any-volume / comparison-only /
    no-api-price) replace the bare `breakevenRuns`; `fmtSeats()`.
  - *Savings engine:* `stepCount`/`stepPeople`/`stepHumanCost`; design = seats per iteration + steps;
    per-month figures; touchpoints unchanged by people or count; "Est. cost" chip per iteration.
  - *Export/Import:* `iteration` in `pipelineDoc` (only when set); `perIteration` and `people` rules;
    V/R/P/H warnings including the people round-up; **still v3, as a written exception to decision
    08 §1.2 (this doc §1.5)**. The "Where this is going" paragraph on the JSON contract should
    mention the exception too.
  - *Node types:* augmented paragraph gains "`config.people` multiplies the human share only"; gate
    gains `people`; `perIteration` on all priced types.
  - *Analysis view:* units, `uniformRuns()` metric switch, per-step "each minute adds", ladder with
    count × people.
- **`docs/design/product/ai-brief.md`**
  - *Part 2, document shape:* `iteration` key. `runs` comment "runs per month" → "default times per
    iteration (per month without an iteration)".
  - *Part 2, config keys:* `perIteration` (priced types), `people` (gate/augmented, whole number,
    fractions rounded up). `manualMinutes` per person on gate/augmented, combined on agent/tool.
  - *Part 2, cost model:* heading "(monthly; runs = runs/mo)" → per iteration with the §3.1 formulas;
    seats conversion; breakeven kinds with "from N". **Replace** "Every step scales by the same
    `runs`" with: steps inherit `runs` unless `perIteration` is set; use average minutes for a
    conditional branch of a per-run step, `perIteration` for a different cadence (§6).
  - *Part 2, validation:* "Loaded with a note" gains V2–V5, R1, P2–P3, H2–H4 ("fractional `people`
    rounded up"). "Silently defaulted" gains `iteration` (→ month), `perIteration` (→ inherits),
    `people` (→ 1).
  - *Part 1:* interview asks the team's iteration and each recurring step's cadence and head count.
    All three variants share `iteration` as well as `runs`. **The minutes invariant becomes
    person-minutes per iteration**: Σ `manualMinutes × people × count` must be equal across
    variants (with agent/tool minutes already combined). The comparison table's "/mo" columns become
    "/ {iteration}".
  - *Worked example:* stays valid as a no-iteration document. Optionally add §8.1 as a second
    example.
  - *Unrelated staleness noticed:* Part 2 still documents `humanInLoop` on agents, which decision 10
    removed. For whoever reconciles next.
- **`docs/design/product/pipeline-analysis.md`:** §2.1 (`H`, per-minute price, surviving minutes
  with people and count), §2.2 table (metric switch), §2.3/§2.4 templates and ladder formulas, §2.5
  none. §9 worked examples stay valid (no iteration).
- **`docs/design/product/critique-brief.md`** / pipeline-analysis §3.4 (conditional slice 2 only):
  the staleness `basis` hash must include `iteration`, `perIteration` and `people`.
- **`docs/design/ux/08-analysis-view.md`:** header labels, per ux/10 §9.
- **`docs/design/decisions/08-pipeline-subscriptions.md`:** optional one-line pointer under §1.2 to
  this doc's §1.5 exception (08 is a decided doc; `data`/Kimmo's call whether to annotate it).
- **`docs/design/ux/10-iterations.md` follow-ups for belle** (mismatches found while
  cross-checking; ux/10 not edited here):
  1. §7.2 / §7.4 `comparison-only` copy ("every covered step has its own count") is false in the
     second comparison-only case of §3.4: inheriting covered steps exist, but all have `api = 0`.
     It needs a second sentence or a neutral one.
  2. §5.2 card "times" input uses `step="1"` and §1 weeks uses `step="0.5"`, but the contract
     allows fractions (`perIteration: 0.5`, `weeks: 0.2`). Browsers will flag those valid values
     as `:invalid`. Use `step="any"`.
  3. §5.2 "people" input doesn't mention the round-up rule (§1.4): typing `2.5` prices 3 people,
     while the input still shows `2.5`.
  4. §8's `fmtSeats()` list of three places misses the priciest-step callout's seats clause
     (§4.3, "Subscriptions (¤S) cost more than any single step"), which also prints
     `seatsPerIteration` on its own.
  5. §14 says a no-iteration pipeline is "identical to today's build" and cites "§0 of decision
     16". This doc guarantees identical *numbers* (§3.1, §8.2), not identical UI, and ux/10's own
     §5.2 changes card labels and adds inputs on every existing card. There is no §0 here; the
     invariant is in "Finding" and §3.1.
- **`backlog.md`:** BL-006 "Source of truth" → this file and ux/10. Finalise acceptance criteria
  against §8 (including §8.4 and the "from 23" wording). On ship, a `17-iterations-shipped.md`
  decision log in the 09/12/14 pattern.

**Sharpest unresolved objection (accepted for crawl):** `manualMinutes` is per person on
gate/augmented steps but all-hands on agent/tool steps (§1.2, §10.1). So the crawl → run exercise,
where a meeting becomes an agent, still needs the author to multiply people into minutes by hand,
and the person-minutes baseline invariant depends on them doing it correctly.
