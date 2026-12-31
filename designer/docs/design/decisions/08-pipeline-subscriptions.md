# 08 — Pipeline-level subscriptions, one minutes field, currency (v3)

> Owner: hal · Status: **decided** (Kimmo confirmed 2026-09-14; the open questions are resolved
> in §10). Not shipped. Next: `belle` designs the right panel and the node cost fields from §7;
> `data` ships the crawl slice (§9).
> Built from: Kimmo's cost-model decisions of 2026-09-14 (binding, quoted below). Supersedes the
> per-agent subscription/breakeven rows and the separate design/by-hand minutes of
> [../pipelines/01-cost-model.md](../../../pipelines/01-cost-model.md), and the
> "shared seat" workaround in [../product/ai-brief.md](../product/ai-brief.md).
> Checked against `index.html` on 2026-09-14: `MODELS` (~800), `demoPipeline` / `sdlcPipeline`
> (~864/892), `validatePipeline` (~999), `DOC_LEGEND` (~1146), `pipelineDoc` (~1164),
> `loadFromStorage` (~1188), `snapshotWorkspace` (~1276), `loadWorkspace` (~1368), `addNode`
> (~1412), `costInputsHtml` (~1656), `nodeBodyHtml` (~1681), field listener (~1833),
> `computeAgentCost` → `renderCostCallout` (~2090–2321).

## Finding

Two problems in the current cost model.

**Seats are charged per step.** `computeAgentCost()` charges `config.sub` on every
agent/augmented node in subscription mode. Three steps that one person runs through one $20 seat
cost $60, and adding a step raises subscription cost even though nobody buys another seat. The
ai-brief worked around this with `sub` on one node and `"sub": 0` on the others. That kept the
total right, but the document then said something false: one step "owns" a seat that all three
use.

**Human-time steps carry two minutes fields that mean nearly the same thing.** Gate and augmented
cards have "Human min / run" (`minutes`, design cost) and "By hand: min / run" (`manualMinutes`,
baseline). For a gate they are usually equal. For augmented the cost model said `minutes` is "the
fully-manual equivalent", which again is `manualMinutes`, while the UI label suggested "time left
after AI". Two inputs, one idea, and room for them to disagree.

Kimmo's decisions (2026-09-14), binding:

1. Subscriptions are **pipeline-level**. Subscription cost = Σ lines (price/mo × seats). It does
   not depend on the number of agent steps. It is **never shown on nodes**. Totals (top
   "Est. cost" chip, verdict bar) include it.
2. Each agent and augmented step is either **on subscription** (0 marginal model cost) or
   **API** (price/run × runs/mo). The per-node breakeven becomes a **pipeline-level breakeven**.
3. A pipeline has zero or more lines `{ plan, price/mo, seats }`.
4. **Currency** is configurable per pipeline, as a display symbol with no conversion. **Everything
   defaults to `€`**, migrated pipelines included.
5. **One minutes field per card**: *how long a person takes to do this step by hand.* Gate: counts
   in the baseline and the design. Augmented: counts in the baseline; the design pays `humanShare`
   of it. Agent/tool: baseline only. Trigger/output: no minutes field. Accepted trade-off: a
   human step added by the design that doesn't exist today inflates the baseline (§2.3).

## 1. Document contract

### 1.1 New top-level fields

```
<pipeline> = {
  "format":        "gate-and-ledger/v3",
  "name", "purpose", "level", "runs", "rate",        // unchanged
  "currency":      string,                           // NEW: display symbol, e.g. "€", "$", "CHF"; default "€"
  "subscriptions": [ <line>, ... ],                  // NEW: may be empty
  "nodes", "conns"                                   // unchanged shape; see 1.3 for config
}
<line> = { "plan": string, "seatPrice": number, "seats": number }
```

- **`subscriptions`**: pipeline-level list of subscription lines. Default `[]`.
  - `plan`: free text naming the plan ("Claude Team", "ChatGPT Plus"). It isn't tied to
    `MODELS`, because plans aren't models. Default `"Subscription N"` (N = 1-based position).
  - `seatPrice`: price **per seat, per month**, in the pipeline's currency. Default 0.
  - `seats`: whole number ≥ 0. Default 1.
- **`currency`**: a short **display symbol**, prefixed to every money figure in the pipeline
  (`rate`, `seatPrice`, `api`, all totals). No conversion, because every price is a placeholder.
  **Default `"€"` everywhere**: new pipelines, v3 documents without it, and migrated v1/v2
  documents and stored pipelines.

**Why `seatPrice` and not `price`.** A model that sees `"price"` next to `"seats": 3` will
sometimes write the line total there, and the validator can't catch it. `seatPrice` can't be read
as a total. (Confirmed.)

**Why a symbol, not an ISO code.** Nothing is converted, so the only job is display. A symbol is
what gets shown and needs no lookup table. Models naturally write codes, so the validator accepts
`EUR`/`USD`/`GBP` (case-insensitive) and normalises them to `€`/`$`/`£` without a warning. Any
other string of 1–4 characters is kept verbatim (`"CHF"`, `"SEK"`, `"kr"`). Display rule: if the
symbol ends in a letter, add a space (`CHF 20`), otherwise don't (`€20`).

### 1.2 Version: this is a `v3` bump, not additive `v2`

> **Note (2026-09-15, BL-006):** decision
> [16](16-iterations.md#15-version-stays-gate-and-ledgerv3-a-written-exception-to-decision-08-12-decided)
> §1.5 takes a **written exception** to this section's own bump rule for `iteration`/
> `perIteration`/`people` — those fields meet criteria 1 and 3 below (a field's meaning changes;
> an old build mis-prices silently) but stay `v3` anyway, because there is one reader build and
> the pasted-model-output path is re-validated on import. The exception doesn't set a precedent
> for the *next* field that meets these criteria — see 16 §1.5's own reasoning before citing it.

`SCHEMA_VERSION = "gate-and-ledger/v3"`, and `ACCEPTED_FORMATS` gains v3 (v1 and v2 stay accepted
and are migrated). Reasons, in order of weight:

1. **Field meanings change.** Per-node `sub` used to be charged per node; after 08 it is charged
   nowhere. Per-node `minutes` used to be the design's human time; after 08 it doesn't exist,
   and `manualMinutes` feeds the design as well as the baseline. The same v2 file would price
   differently, and decision 01's rule is "bump when field *semantics* change".
2. **Omission has to mean something unambiguous.** On v2, a new document that leaves out
   `subscriptions` would look like a legacy file, and a seat line would be invented for it from
   `MODELS` prices. With v3, `format` settles it.
3. **Old builds degrade loudly, not silently.** An older build reading a v3 file shows
   `unknown format "gate-and-ledger/v3" — read as gate-and-ledger/v2`. It ignores
   `subscriptions`/`currency` and refills per-node `sub` from `MODELS`. v3 gates have no
   `minutes`, so the old build prices them at 0. The note tells the author why totals differ.

**Guardrail note.** A version bump plus **one** legacy branch (which now does both the
subscription move and the minutes merge, §1.6) is still crawl-sized. There is no migration
registry and no chained migrations. It is, however, the codebase's **first real migration**.
`AGENTS.md` names "schema versioning and migrations" as part of the walk trigger for leaving
single-file. **If a second migration is ever needed, stop and treat it as that trigger.**

### 1.3 Per-node `config` changes

| key | before (v2) | after (v3) |
|---|---|---|
| `mode` (agent, augmented) | `"subscription"` \| `"api"`; anything else → subscription | **kept, same name and values.** `"subscription"` now means "covered by the pipeline's seats, 0 marginal model cost". **Default when absent → `"api"`.** Aliases `"sub"`, `"seat"`, `"seats"` → subscription, silently. Any other value → api, with a warning |
| `sub` (agent, augmented) | per-node $/mo, charged per node | **removed.** Not stored, not exported. Ignored with a warning if present in a v3 document |
| `api` (agent, augmented) | per-run price override, default from `MODELS` | unchanged |
| `model` | normalised to a `MODELS` name | unchanged |
| `manualMinutes` | by-hand minutes, baseline only, every type | **the one minutes field**: how long a person takes to do this step by hand, per run. Agent, augmented, tool, gate. What it feeds depends on type (§1.4). **Not used on trigger/output** |
| `minutes` (gate, augmented) | design human time (gate: all of it; augmented: × `humanShare`) | **removed.** Not stored, not exported. In a v3 document: read as `manualMinutes` when that is missing or 0 (gate/augmented), otherwise ignored, with a warning either way (§1.8) |

**Keep `mode`, don't rename it.** The values still say exactly what the step does. Renaming
breaks every existing document for no gain in clarity.

**Default `mode` = `"api"` in v3 documents.** A subscription step with no seats is free, so an
omitted `mode` that defaulted to subscription would silently make a design look cheaper. Rule:
**leaving a field out never makes a design cheaper.** On the canvas, `addNode` defaults to
`"subscription"` if the pipeline has at least one line with `seats > 0`, and `"api"` otherwise.
(Confirmed.)

### 1.4 One minutes field: keep `manualMinutes`, drop `minutes`

**Decision: the v3 key is `config.manualMinutes`.** `config.minutes` goes away.

Why this key, for a model reading the document cold:

1. **It describes itself on every type that has it.** The field now lives on agent and tool nodes
   as well as human ones. On an agent, `minutes` reads like the agent's runtime.
   `manualMinutes` can only mean "time a person spends by hand", which is exactly Kimmo's
   definition.
2. **It is already where the value lives.** Every priced type already carries `manualMinutes`
   (UI, validator, brief), while `minutes` was only on gate/augmented. Keeping `manualMinutes`
   means agent and tool nodes in every existing document and stored pipeline migrate with **no
   change at all**. Only gate/augmented nodes need a merge rule.
3. **It keeps the baseline invariant readable.** The brief's rule "the sum of `manualMinutes` is
   equal in all three variants" keeps its wording and now covers all human time.

The small cost: on a gate, "manual" minutes are also paid by the design, which the name doesn't
say. The legend and brief state it in one sentence ("a human actor still does the work, so the
design pays the same minutes").

**What the one field feeds, per type:**

| type | card field | baseline | design |
|---|---|---|---|
| trigger, output | none | — | — |
| tool | minutes by hand | `manualMinutes` | 0 |
| agent | minutes by hand | `manualMinutes` | model cost only |
| augmented | human share % + minutes by hand | `manualMinutes` | model cost + `manualMinutes × humanShare` |
| gate (human actor) | minutes by hand | `manualMinutes` | `manualMinutes` (a gate saves nothing) |

This settles the old brief question about what augmented `minutes` means: it's the full by-hand
time, and `humanShare` is the part the design still pays.

### 1.5 Line linking: **unlinked**

A subscription-mode step does not name the line that covers it. "On subscription" means "covered
by the pipeline's seats". (Confirmed.)

| | Unlinked (chosen) | Linked (`config.plan` → line id) |
|---|---|---|
| Contract | `mode` only; lines need no id | lines need a stable `id`; steps reference it; dangling references need a rule |
| Legibility for a model | readable by implication: step `model` + line `plan` | explicit, but a typo in a reference is a new error class |
| What it enables | pipeline-level breakeven; "unpriced" and "seats cover nothing" warnings | per-line breakeven, model/plan mismatch warnings |
| UI | per-step toggle stays Subscription \| API | per-step line picker puts subscription details **on the node**, against decision 1 |
| Future cost | adding linking later is **additive** (optional `config.plan`) | removing linking later would be **breaking** |

**What this gives up:** with Claude Team × 3 + ChatGPT Plus × 1, the one breakeven mixes both
plans, and nothing flags a GPT step "covered" by a Claude-only seat list. The panel lists each
covered step with its model (§7), so a person can see a mismatch.

### 1.6 Migration (legacy → v3)

**When it runs.** On import: when `format` is `gate-and-ledger/v1`, `gate-and-ledger/v2`, or
absent, **and** `subscriptions` is absent or `null`. An unknown format string is read as v3 (the
existing "read as current" behaviour), with no migration. On load from `localStorage`: for every
stored pipeline where `subscriptions` isn't an array (see 1.7). **One branch does both parts
below**, so there is one marker and one migration.

**Part A: subscriptions.** Shared function, e.g. `deriveLegacySubscriptions(nodes)`:

1. Legacy `mode` rule stays in force: `"api"` → api, anything else → subscription. (The v3
   `"api"` default applies only to v3 documents.)
2. Collect agent + augmented steps in subscription mode. Each step's legacy price is its numeric
   `config.sub` if present, otherwise `MODELS[model].sub`.
3. **Group by (normalised) model name. One line per group:** `plan` = the model name,
   `seatPrice` = the **highest** legacy price in the group, `seats` = **1**. Skip groups whose
   price is 0. (Confirmed.)
4. Strip `sub` from every node.
5. `currency` = `"€"` if absent (Kimmo, 2026-09-14: everything is €; the figures were
   placeholders either way).

**Part B: minutes merge.** Shared function, e.g. `mergeLegacyMinutes(node)`, per type:

| type | rule | when a value is lost |
|---|---|---|
| gate, augmented | `manualMinutes` = old `manualMinutes` if > 0, **else** old `minutes` | if both > 0 and they differ: `minutes` is dropped |
| agent, tool | `manualMinutes` unchanged; `minutes` dropped | never (legacy `minutes` was ignored on these types) |
| trigger, output | both dropped | if `manualMinutes` > 0: it used to count in the baseline and now doesn't |

Then strip `minutes` from every node, and strip `manualMinutes` from trigger/output.

**Why "by-hand wins, design minutes are the fallback" for both gate and augmented** (not
"augmented keeps `minutes`"):
- **One rule for both human-time types**, easy to state in a note.
- **`manualMinutes` already *is* the new meaning.** It was always "how long by hand".
- **The baseline stays the same across variants.** Variants from the brief were built to have
  equal `manualMinutes` sums. Promoting `minutes` would break that equality wherever a variant
  had shortened a step.
- **The fallback protects the design cost.** `manualMinutes` was opt-in (default 0), and many
  gates only ever had `minutes` (e.g. anything built before decision 02). Taking `manualMinutes`
  unconditionally would price those gates at 0, a design made cheaper by omission.

**Migration note.** One note per pipeline (an import warning, or the one-time panel note for
storage), listing only what changed. Template:
> Upgraded to gate-and-ledger/v3. Subscriptions: per-step prices moved to pipeline
> `subscriptions` (one seat per model): Claude — Sonnet-class €20 × 1. Subscription cost was
> €40/mo (charged on every step), now €20/mo — set `seats` to match who uses them. Minutes: one
> by-hand field per step now. "Finance lead approves" kept 3 min by hand, dropped 2 design min
> (design +€110/mo). "Intent captured" (trigger) dropped 5 by-hand min (baseline −€250/mo).

The subscription sentence appears only if a line was derived. A minutes clause appears only for a
dropped non-zero value that changed a number, or for a trigger/output that lost baseline time.
Gates whose `minutes` equalled `manualMinutes` (e.g. the LinkedIn demo) and agent/tool nodes
produce no clause. Amounts use the current `runs` and `rate`.

**Why seats = 1 and not "seats = number of steps".** The old per-step charge is the bug decision
1 fixes, and keeping the old total would carry that bug into the new shape. Documents written
with the brief's old `sub: 0` workaround migrate to exactly the one seat they meant.

**Round-trip guarantees.**
- v3 export → v3 import: same `currency`, `subscriptions`, totals; nodes without `sub` or
  `minutes`. A second export matches the first except for `exportedAt` and default keys the
  validator fills on first import (e.g. `reasoning: ""`, `manualMinutes: 0`). Those are stable
  from then on.
- v1/v2 → import → export: comes out as **v3**. This is one-way, and the legacy file itself is
  never rewritten.
- v3 → an older build: loads with an "unknown format" warning, prices seats per node again,
  and prices gates at 0 (no `minutes`). Degraded, but flagged.
- `legend` and other unknown top-level keys are still ignored on import.

### 1.7 `localStorage`

`STORAGE_KEY` stays `"gateledger.v1"`. Stored pipelines never pass through `validatePipeline`,
so `loadFromStorage()` runs both parts of §1.6 on each pipeline where
`!Array.isArray(p.subscriptions)`. That check is the single marker for the whole v3 upgrade, so
it is idempotent and needs no version field. Then `saveStore()`. The note is shown once per page
load for each migrated pipeline, held in memory and not persisted (§7, item 9).

Active workspace: `subscriptions` and `currency` belong with `runs`/`rate`. Deep-clone them
on `loadWorkspace()`, write them back in `persist()`, include them in `snapshotWorkspace()` /
`restoreSnapshot()` (undo), and give them defaults in `btnNewPipeline` (`subscriptions: []`,
`currency: "€"`, plus the `rate: 60` it is currently missing). Duplicate already deep-copies.

### 1.8 Validation rules and exact messages

`where` = `subscription line N ("plan")` or `node N ("title")`. `¤` = the pipeline's currency
(after defaulting). **Error** = that pipeline is rejected. **Warning** = loaded, with a note.

| Condition | Result | Message |
|---|---|---|
| `subscriptions` present, not null, not an array | error | `` `subscriptions` must be an array of { plan, seatPrice, seats }, or omitted. `` |
| a line that isn't an object | error | `subscription line N is not an object.` |
| `plan` missing/blank | silent default | → `"Subscription N"` |
| `seatPrice` missing, non-number, negative, non-finite | warning, → 0 | `` where: `seatPrice` must be a number ≥ 0 (per seat, per month) — priced at 0. `` |
| `seats` missing | silent default | → 1 |
| `seats` non-number, negative, non-finite | warning, → 1 | `` where: `seats` must be a whole number ≥ 0 — read as 1. `` |
| `seats` fractional | warning, → `ceil` | `where: 2.5 seats read as 3.` |
| `currency` absent/null | silent default | → `"€"` |
| `currency` `EUR`/`USD`/`GBP` (any case) | silent normalise | → `€`/`$`/`£` |
| `currency` not a string, blank, or longer than 4 characters | warning, → `€` | `` currency "…" isn't a short display symbol (e.g. "€", "$", "CHF") — shown as €. `` |
| v3: node `mode` present but not `api`/`subscription`/alias | warning, → api | `` where: mode "…" isn't "subscription" or "api" — priced as api. `` |
| v3: `config.sub` on one or more steps | **one** warning per pipeline | `` config.sub on N steps is ignored in gate-and-ledger/v3 — subscription prices live in the pipeline's `subscriptions` list. `` |
| v3: gate/augmented with `minutes` > 0 and `manualMinutes` missing or 0 | warning, `minutes` → `manualMinutes` | `` where: `minutes` is not a v3 field — read as `manualMinutes` (how long a person takes by hand). `` |
| v3: gate/augmented with `minutes` > 0 and `manualMinutes` > 0, different | warning, `minutes` dropped | `` where: `minutes` is not a v3 field — ignored; `manualMinutes` (N) is this step's by-hand time. `` |
| v3: agent/tool with `minutes` > 0 | warning, dropped | `` where: `minutes` is not a v3 field — ignored; use `manualMinutes` for by-hand time. `` |
| v3: trigger/output with `manualMinutes` or `minutes` > 0 | warning, dropped | `` where: trigger and output steps carry no minutes — ignored. `` |
| legacy: anything migrated | **one** warning | the §1.6 note |
| ≥1 subscription-mode step **and** seat total = 0 | warning | `` N steps use mode "subscription" but the pipeline's subscriptions cost ¤0/mo — their model cost counts as 0. Add a `subscriptions` line with seats, or set those steps to mode "api". `` |
| seat total > 0 **and** no subscription-mode step | warning | `` subscriptions cost ¤60/mo but no step uses mode "subscription" — the seats are charged and cover nothing. `` |

**Warn, don't ignore silently, on trigger/output minutes.** The author believes the time counts.
Silently dropping it lowers the baseline without saying so. The same reasoning applies to
`config.sub`.

**The v3 `minutes` fallback is the omission rule again.** A model trained on the old brief will
write `"minutes": 2` on a gate and nothing else. Dropping that would price the gate at 0.

The two seat warnings are **also persistent panel states** (§7), because canvas edits can create
them. Duplicate `plan` names are allowed without a warning.

### 1.9 Contract example (v3, shape only)

```json
{
  "format": "gate-and-ledger/v3",
  "name": "SDLC dev workflow",
  "currency": "€",
  "runs": 2000,
  "rate": 60,
  "subscriptions": [ { "plan": "Claude Team", "seatPrice": 20, "seats": 3 } ],
  "nodes": [
    { "id": "s4", "type": "agent", "title": "Implement change",
      "config": { "model": "Claude — Sonnet-class", "mode": "subscription", "api": 0.03, "manualMinutes": 0 } },
    { "id": "s6", "type": "gate", "title": "Engineer reviews & merges",
      "config": { "manualMinutes": 0 } },
    { "id": "s10", "type": "agent", "title": "Monitor & triage prod signals",
      "config": { "model": "Small/fast model", "mode": "api", "api": 0.004 } }
  ],
  "conns": [ { "from": "s4", "to": "s6" }, { "from": "s6", "to": "s10" } ]
}
```

(Trimmed and without `purpose`, so it loads with a "no purpose" note. The full, warning-free
example is in the brief.)

### 1.10 `DOC_LEGEND` / `pipelineDoc`

- `pipelineDoc()` adds `currency` and `subscriptions` (between `rate` and `nodes`).
- `DOC_LEGEND` gains `subscriptions` ("Pipeline-level AI seats: list of { plan, seatPrice (per
  seat, per month), seats }. Charged once per pipeline, whether or not steps use them, however
  many steps they cover.") and `currency` ("Display symbol for every money figure; no
  conversion.").
- `DOC_LEGEND.fields`: remove `config.sub` and `config.minutes`. Describe `config.mode` as
  "'subscription' = covered by the pipeline's seats (no per-run cost) | 'api' = config.api ×
  runs/mo; default 'api'". Describe `config.manualMinutes` as "how long a person takes to do this
  step by hand, per run. Always counts in the manual baseline. A gate's design pays all of it, an
  augmented step's design pays humanShare of it, agents and tools pay none. Not used on
  trigger/output."
- `DOC_LEGEND.nodeTypes`: agent "Priced either on the pipeline's subscription seats or per run on
  the API."; gate "…costs its by-hand minutes in the design too, so it saves nothing."; augmented
  "…the model plus humanShare of manualMinutes."
- `DOC_LEGEND.cost`: the formulas in §2, written out.

## 2. Cost engine

### 2.1 Formulas

Notation: `runs` = runs/mo, `rate` = loaded rate per hour, `¤` = the pipeline currency.
`m(n)` = `n.config.manualMinutes`, treated as 0 on trigger/output. `H(x)` = `rate × x / 60 × runs`.
`isSub(n)` / `isApi(n)` = agent/augmented with that `mode`.

```
seatTotal         = Σ lines ( seatPrice × seats )
stepModelCost(n)  = isApi(n) ? api × runs : 0

nodeDesignCost(n) =                                   // a step's OWN cost; never seats
  agent      → stepModelCost(n)
  augmented  → stepModelCost(n) + H( m(n) × humanShare )
  gate       → H( m(n) )
  tool, trigger, output → 0

nodeManualCost(n) = H( m(n) )                         // 0 for trigger/output

design     = seatTotal + Σ nodeDesignCost(n)          // = seats + API + human
baseline   = Σ nodeManualCost(n)
savings    = baseline − design
savingsPct = round(savings / baseline × 100)
touchpointsDesign = count( gate + augmented )         // unchanged; seats aren't touchpoints
touchpointsToday  = count( agent|augmented|tool|gate with m(n) > 0 )   // trigger/output excluded
Est. cost chip    = design                            // includes seats (confirmed)
Verdict "This design" = design                        // includes seats (confirmed)
```

Rearranged, savings shows where they come from:

```
savings = Σ agent,tool H(m)  +  Σ augmented H(m) × (1 − humanShare)  −  seatTotal  −  apiTotal
```

Gates drop out entirely: a human actor contributes the same amount to both sides. The panel can
say this outright (§7).

**Touchpoints today: trigger/output excluded** by construction (they have no minutes field) and
by rule (the counter ignores any stray value in stored data). A gate with 0 minutes still counts
as a design touchpoint, as today: a named owner is a handoff even when their time isn't entered.

### 2.2 Pipeline-level breakeven (seats vs API)

```
coveredApiPerRun = Σ isSub steps ( api )
coveredApiTotal  = coveredApiPerRun × runs            // "if the covered steps ran on the API"
seatDelta        = coveredApiTotal − seatTotal        // > 0: seats save this; < 0: seats cost this much more
breakevenRuns    = coveredApiPerRun > 0 ? ceil(seatTotal / coveredApiPerRun) : null
designIfAllApi   = design − seatTotal + coveredApiTotal   // optional readout
```

Shown only with at least one covered step and `seatTotal > 0`. Otherwise the panel shows the
matching state (§7). `breakevenRuns = null` means "no API price to compare", not "seats always
win".

### 2.3 The accepted trade-off: human steps that don't exist today

With one field, a human step the design **adds** (a new review or approval nobody does today) puts
its minutes into the baseline as well as the design. Today's true cost is `B`, but the tool shows
`B + H`, and the design shows `D + H`. **Displayed savings `B − D` overstate the true savings
`B − D − H` by exactly `H`**, the new step's time cost. The same holds for an added augmented
step (overstated by `H(m)`). The "was N" touchpoint count is also one too high. Kimmo chose this
for simplicity (2026-09-14).

**How it's handled in crawl (instruction in the brief, nothing in code):** never invent baseline
time. A new human step gets its minutes **by moving them from the step whose work it takes over
or checks**, so the variant's total `manualMinutes` stays equal to today's. Example: today a
person writes the query in 10 min. In the design, an agent drafts and a person reviews for 2 min:
agent `manualMinutes: 8`, review gate `2`. The baseline stays 10 and the design pays the 2 review
minutes, so the numbers are exact. Often the more honest shape is a single **augmented** step
(`manualMinutes: 10`, `humanShare: 0.2`), which needs no split at all.

The distortion only remains when a new check needs **more** time than the work takes today, or
checks work nobody did. The brief then asks the model to keep totals equal anyway and write
`EXTRA: N min not in the baseline` in that step's `reasoning`. The design is then understated by
the extra time, which is visible in the document rather than hidden in the savings.

### 2.4 `MODELS` and code consequences

- `MODELS.api` → the per-step `config.api` default (unchanged).
- `MODELS.sub` → **no longer charged.** Suggested seat price only: (a) legacy migration when a
  node has no numeric `sub`; (b) default `seatPrice` for a new panel line (the most common
  covered model's `sub`, or `MODELS[0]`; `plan` prefilled with that model name); (c) the brief's
  model table. Keep the internal key name; add a one-line comment.
- The model `<select>` listener stops writing `config.sub`. `addNode` seeds neither `sub` nor
  `minutes`. Augmented and gate seed `manualMinutes: 0`. Trigger/output seed no minutes.
- `computeAgentCost()` shrinks to `{ apiTotal, current }`. New `subscriptionSummary()` returns
  `{ seatTotal, covered:[…], coveredApiPerRun, coveredApiTotal, seatDelta, breakevenRuns,
  apiSteps:[…], apiTotal, state }`.
- Every read of `config.minutes` switches to `config.manualMinutes`: `nodeDesignCost`,
  `nodeCostChipText` (gate, augmented), `renderInspector`'s augmented split, and
  `renderCostCallout`'s gate template. `costInputsHtml` renders one minutes input for
  gate/augmented/agent/tool (plus human share % on augmented), and the `"minutes"` branch of the
  field listener goes away. That input stays a continuous-typing field (`renderInspector()` only).
- Every hard-coded `"$"` in render code goes through one `money(x)` helper (§1.1 display rule).

## 3. On-canvas effects

Seats never appear on a node. Chips and the priciest-step highlight use `nodeDesignCost()`, which
**excludes** seats by construction.

**Node cost fields (one minutes input per card):**

| type | inputs |
|---|---|
| gate | minutes by hand / run |
| augmented | human share % · minutes by hand / run |
| agent, tool | minutes by hand / run |
| trigger, output | none |

Wording and help text are belle's call. The meaning to convey is "how long a person takes to do
this step by hand", with a type-specific hint: gate "the design pays this too"; augmented "the
design pays the human share of this"; agent/tool "what this step saves".

**Chips:**

| Node | State | Chip text |
|---|---|---|
| agent | api | `API €0.48/mo` |
| agent | subscription, `seatTotal > 0` | `On subscription` (no amount: "€0" would read as "free") |
| agent | subscription, `seatTotal = 0` | `Subscription · unpriced` (warning state) |
| augmented | api | `€X · 60% human + AI` (X = API + H(m × share)) |
| augmented | subscription, `seatTotal > 0` | `€X · 60% human + seat` (X = H(m × share)) |
| augmented | subscription, `seatTotal = 0` | `€X · 60% human · no seat` |
| gate | — | `€X/mo` (X = H(m)) |

`updateNodeCostChips()` already runs at the end of `renderInspector()`, so line and minutes edits
keep chips live with no new listener.

**Priciest-step highlight and callout** now mean "the single most expensive *step*". Percentages
use the full `design` (seats included). Templates:
- gate: "`<b>Title</b>` is the priciest step — €X/mo, N% of this design. M min/run by hand at
  €R/hr — a human actor saves nothing, so the lever is cutting or shortening this step."
- agent (always API): "…It runs on the API at R runs/mo; the lever is the model's price per run,
  or moving it onto a subscription seat."
- augmented: if human-share cost ≥ model cost → "…the lever is the human share (P%), not the
  model."; otherwise the agent template.
- Optional: if `seatTotal` > the priciest step's cost, add "Subscriptions (€S/mo) cost more than
  any single step."

## 4. Seeds

Prices come from `MODELS` placeholders, and plan names are illustrative.

- **`demoPipeline()` (LinkedIn post).** `currency: "€"`,
  `subscriptions: [ { plan: "Claude Pro", seatPrice: MODELS[0].sub, seats: 1 } ]`. Draft agent:
  `mode: "subscription"`, `manualMinutes: 20`, no `sub`. Review gate: `manualMinutes: 6` (was
  `minutes: 6, manualMinutes: 6`, so nothing is lost). Design = €20 + 6 min × €60/hr × 500 =
  **€3,020**; baseline = 26 min × €500 = **€13,000**. Both unchanged. Breakeven: covered API
  €15 < €20 seat, **667 runs/mo**. The seat loses at this volume, and that is left visible on
  purpose. (Unrelated to 08: the purpose says "a few posts a week" while `runs` is 500.)
- **`sdlcPipeline()`.** `currency: "€"`, `rate: 60`,
  `subscriptions: [ { plan: "Claude Team", seatPrice: MODELS[0].sub, seats: 3 } ]`. The two Sonnet
  agents stay subscription, monitor stays API. No minutes are set anywhere, same as today. Design
  = €60 + €8 = **€68** (was €48). Breakeven: covered API €120 vs €60 seats, **seats save €60/mo,
  breakeven 1,000 runs/mo**. Still no baseline, so the verdict bar keeps its "set by-hand
  minutes" prompt, as today.
- **Stored copies aren't re-seeded.** Kimmo's stored SDLC copy migrates via §1.7 (Sonnet €20 × 1).
  Don't bump `SDLC_ID`. To get the new seed, delete the stored copy and reload.

## 5. Edge cases

| Case | Behaviour |
|---|---|
| Subscription steps, zero lines | Steps cost 0. Import warning + persistent panel state "unpriced". Chips show unpriced. No breakeven. Not silently priced from `MODELS`. |
| Lines, no subscription steps | Seats are still charged (confirmed). Import warning + panel state "seats cover nothing". |
| `seats = 0` / `seatPrice = 0` | Allowed. Line total 0. If the seat total is 0 while steps are covered → unpriced state. |
| Covered steps all `api = 0` | `breakevenRuns = null`; "no API price to compare". |
| `runs = 0` | Everything run-scaled is 0; seats lose by their full total. |
| Gate with `manualMinutes = 0` | Costs 0 in design and baseline; still a design touchpoint; not a "today" touchpoint. |
| Augmented with `humanShare = 1` | Design pays all its minutes plus the model: this step costs more than by hand. Allowed; savings show it. |
| New human step not in today's process | §2.3: move minutes from the step it checks; otherwise `EXTRA:` in reasoning. |
| Stray minutes on trigger/output (stored data, hand-edited) | Ignored by the engine and the touchpoint counter; import warns (§1.8). |
| Self-hosted model on subscription | Allowed but usually wrong; the brief says use `api` with a per-run hosting price. |
| Variants with different currencies | Displayed as-is, not converted, not warned. |

## 6. Self-challenge (and what changed)

- **"Charging seats that cover nothing is punitive."** Rejected: a seat you pay for costs money.
  Kept the charge and **added the "cover nothing" warning**.
- **"Default `mode: api` will annoy Kimmo on the canvas."** *Revised: UI default depends on
  whether seats exist; document default stays `api`.*
- **"Unlinked seats make a multi-vendor breakeven meaningless."** Partly conceded. *Revised: the
  panel lists covered steps with their model.*
- **"Migration changes Kimmo's stored totals without asking."** *Revised: the one-time panel note.*
- **"Merging the minutes loses a real distinction: a gate's review often gets shorter once an
  agent prepares the work."** True, and that is where the two fields disagreed. Under the merge,
  the shorter review is modelled by **moving the saved minutes onto the agent** that now does
  that part (the brief's worked example does exactly this: approval 3 → 2, agent 6 → 7). The
  totals come out identical and the document says why. *Kept the merge; made the split explicit
  in the brief.*
- **"The fallback from `minutes` in v3 keeps a dead field alive."** It does, as read-only input
  with a warning, never written. Dropping it would make old-brief documents price gates at 0.
  *Kept.*
- **"Is `v3` walk machinery?"** The string is not. The migration is the first of its kind (now
  with two parts in one branch), hence the §1.2 stop rule.

## 7. Right panel and node fields: what they must show (for `belle`)

Information only. Layout, grouping, copy and styling are belle's call. **Nothing subscription-
related appears on a node.**

**Right panel:**

1. **Currency**: editable per pipeline (symbol, default `€`). The rate label follows it.
2. **Subscription lines**, each with `plan` (text), `seatPrice` per seat/mo, `seats`, line total,
   and remove. Plus **add line**, prefilled per §2.4.
3. **Seat total** `Σ seatPrice × seats`, with its formula.
4. **Covered steps**: each subscription-mode agent/augmented step with title, **model** and
   API-equivalent `api × runs`; count and `coveredApiTotal`.
5. **API steps**: title, model, `api × runs`; `apiTotal`.
6. **Model cost** = seat total + API total (replaces "All-subscription / All-API / Current mix").
7. **Pipeline breakeven**: `coveredApiTotal` vs `seatTotal`, which is cheaper and by how much, and
   `breakevenRuns` next to current `runs`, with a formula line. Optional: `designIfAllApi`.
8. **States** (persistent): *unpriced* · *seats cover nothing* · *no API price to compare* ·
   *nothing to show*.
9. **Migration note** (one-time, in memory, per migrated pipeline): the §1.6 text.
10. **Augmented rows**: `↳ human P% of M min — €X` and `↳ AI — €Y` (or "on subscription").
11. **Savings summary formula lines (changed):**
    - Manual today: `Σ by-hand min × runs × €rate/hr` (all steps with minutes)
    - This design: `seats + Σ API steps + human-actor by-hand min + augmented share of by-hand min`
      (all × runs × €rate/hr)
    - You save: `manual − design`. Optionally, the rearranged form from §2.1, which makes
      "human actors save nothing" visible.
12. **Touchpoints chip**: "N human touchpoints (was M)", where M counts steps with by-hand minutes
    (trigger/output never count). Unchanged wording, sharper definition.
13. **Priciest-step callout**: §3 templates.

**Removed from the panel:** the per-node Subscription vs API card, the per-node breakeven, and
"All-subscription".

**Node cards (belle, §3):** one "minutes by hand / run" input on gate, augmented, agent and tool,
with the type-specific hint; human share % stays on augmented; no minutes on trigger/output. The
old "Human min / run" input is removed.

**Hard constraint for the panel build (`AGENTS.md` continuous-typing rule).** `renderInspector()`
rebuilds `#agentList` / `#totals` with `innerHTML` on every keystroke. Line inputs and the
currency input **must not live inside a container that `renderInspector()` rebuilds**. Use
static markup (like `runsInput`/`rateInput`), or rebuild the list only on add/remove and patch
totals via `textContent`.

Tips to update: the agent tip becomes something like "seats pay off above the pipeline breakeven;
unattended volume usually belongs on the API". The gate `node-tip` ("Minutes/run drives its cost;
by-hand minutes set what it would cost done manually") becomes one sentence about the single
field ("How long this takes by hand. A human actor pays it in the design too, so this step saves
nothing"). The agent `node-tip` points at the subscription section.

## 8. Objections not resolved

1. **Seat capacity isn't modelled, so a subscription step is free at any volume.** The breakeven
   says seats are *cheaper*, never that they can *carry the load*. **Sharpest.** Crawl
   mitigation is text only. A seat-capacity input is walk.
2. **New human steps overstate savings** (§2.3). Mitigated by the "move minutes, don't invent
   them" instruction. Unenforceable in code: nothing knows which steps exist today.
3. **Seats are org-level; lines are per pipeline.** A seat used by five pipelines is charged in
   all five. Fine for comparing variants, wrong if pipelines are ever added up. A registry is
   deferred.
4. **The baseline ignores subscriptions already paid today.** Savings overstated by any such
   sunk seat. Crawl: leave it.

## 9. Crawl scope vs deferred

**Crawl (ship):** `currency` + `subscriptions`; `v3`; the one legacy branch (subscriptions +
minutes merge) shared by import and storage load; validator rules §1.8; engine §2; node fields,
chips and callouts §3; seeds §4; `DOC_LEGEND`/`pipelineDoc`; panel §7.

**Deferred (not built):**
- Line linking and per-line breakeven (additive later).
- Seat capacity / utilisation / rate-limit modelling.
- A cross-pipeline subscription registry.
- A "new step" flag (exclude a step's minutes from the baseline). This is the precise fix for
  §2.3 and would be additive later (e.g. `config.newStep: true`), but Kimmo chose simplicity.
- A separate design-minutes override for gates (the distinction the merge removed).
- Currency conversion, `Intl` currency formatting, per-line currencies.
- Plan tiers, annual billing, minimum seats, usage caps.
- Per-node `rate` override. Tool/hosting flat monthly costs (don't overload lines for these).
- A `note` on a line.
- Any migration beyond this one (§1.2 stop rule).

## 10. Resolved questions (Kimmo, 2026-09-14)

| # | Question | Resolution |
|---|---|---|
| 1 | Currency defaults | **All `€`**, migrated pipelines included; configurable per pipeline |
| 2 | `seatPrice` vs `price` | `seatPrice` (recommendation adopted) |
| 3 | Missing `mode` in v3 | `api`; UI default depends on seats (adopted) |
| 4 | Migration seats | one seat per model at the highest price, totals drop, note (adopted) |
| 5 | Totals include seats | **Yes**: Est. cost chip and verdict bar are complete totals; "never on nodes" is the rule |
| 6 | Seats covering no steps | charged, with a warning (adopted) |
| 7 | Line linking | unlinked (adopted) |
| 8 | Two minutes fields | **merged into one** (`manualMinutes`), §1.4 |

All adopted recommendations still hold after the merge. None of them touches minutes. The
currency change only affects the migration default and message symbols.

## Docs reconciled this turn

- [../product/ai-brief.md](../product/ai-brief.md): v3 shape, single `manualMinutes`, the
  "move minutes, don't invent them" instruction, recomputed worked example. **Depends on 08
  shipping.**
- [../product/ai-from-scratch.md](../product/ai-from-scratch.md): dependency notes.
- [../pipelines/01-cost-model.md](../../../pipelines/01-cost-model.md): status note,
  superseded markers, merged minutes, trade-off added to weak points.

**`AGENTS.md` changes for `data`'s reconcile step** (not edited here):
- **Architecture → Pipeline store:** shape adds `currency`, `subscriptions`.
- **Active workspace:** subscriptions/currency cloned, persisted, in the undo snapshot.
- **Persistence:** load-time v3 upgrade (subscriptions + minutes merge), idempotent marker
  `Array.isArray(p.subscriptions)`.
- **Seeded examples:** subscription lines, `€`, single minutes field.
- **Node rendering:** one minutes input on gate/augmented/agent/tool, none on trigger/output; chip
  text depends on seat total; chip/callout read `manualMinutes`.
- **Budget calc:** rewrite (pipeline seats, per-step mode, pipeline breakeven; no per-node `sub`
  or breakeven).
- **Savings engine:** the "human-actor nodes cost `rate × config.minutes/60 × runs`" and
  augmented "`config.minutes × config.humanShare`" sentences become `manualMinutes`; design =
  seats + nodes; gates save nothing; touchpoints today exclude trigger/output; "every node carries
  an opt-in `config.manualMinutes`" becomes "every priced node (not trigger/output)"; top chip
  includes seats.
- **Node "fields":** unaffected.
- **Export/Import:** v3; `currency`/`subscriptions` in `pipelineDoc`; `sub` and `minutes` gone
  from node config; v1/v2 migration and round-trip rules; v3 `minutes` fallback warning.
- **Node types:** the augmented paragraph ("plus `config.humanShare` … of `config.minutes` as
  human time") becomes `manualMinutes`; `config.sub` gone.
- **Known rough edges:** "no migration" is no longer true (one legacy branch, stop rule at a
  second).
- **"Where this is going":** format now `gate-and-ledger/v3`.
