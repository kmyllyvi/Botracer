# 01 — Cost model

> Owner: hal · Status: draft · Date: 2026-09-11
> Answers [00-cost-model-brief](00-cost-model-brief.md). This is the one cost model every priced
> pipeline design uses. Feeds `belle` (the ledger readout) and, once approved, `data` (the build).
> All pricing is **illustrative placeholder** — hand-edited per node, never live rate data.

> **Superseded in part (2026-09-14, decided by Kimmo, not yet shipped):** see
> [../docs/design/decisions/08-pipeline-subscriptions.md](../docs/design/decisions/08-pipeline-subscriptions.md).
> - **Subscriptions are pipeline-level.** Seat cost = Σ lines (`seatPrice × seats`), charged once
>   per pipeline. Each agent/augmented step is on subscription (0 marginal) or API
>   (`api × runs`). The per-agent breakeven becomes one pipeline-level breakeven.
> - **One minutes field per step** (`manualMinutes`: how long a person takes by hand). A gate pays
>   it in the design too, so it saves nothing. Augmented pays `human_share` of it. Agent and tool
>   count it in the baseline only. Trigger and output have none. The separate design `minutes` is
>   gone.
> - **Currency** is a per-pipeline display symbol, default `€`, no conversion.
>
> Rows and sections marked *[superseded by 08]* describe the old model. Batched human work, the
> per-node rate override and the live engine are unchanged by 08.

> **Partly shipped (2026-09-11):** human-gate cost, the per-node `manualMinutes` baseline, and
> design-vs-baseline savings are built (see [../docs/design/decisions/02-savings-math-ui.md](../docs/design/decisions/02-savings-math-ui.md)).
> `rate` shipped as a single pipeline-level value — the per-node override below is **not** built yet.
>
> **Shipped (2026-09-11):** the augmented row — `agent cost + loaded_rate × (minutes ×
> human_share)/60 × runs`, `human_share` default 0.5, counted as one shared touchpoint (see
> [../docs/design/decisions/03-augmented-node.md](../docs/design/decisions/03-augmented-node.md)). The named weak points
> below (batched human work, per-node rate override, most-expensive-step callout, a live
> cost-reasoning engine) remain design-only — still correctly out of crawl.

## Globals

- `runs` — runs per month, one value per pipeline (already in the model).
- `loaded_rate` — fully-loaded labour cost. Default **60/hr**, illustrative, hand-editable.
  One global default; a node may override it (see weak points).
- Minute-based human cost is always `loaded_rate × minutes/60 × runs`.
- *(08)* `subscriptions` — pipeline-level seat lines `{ plan, seatPrice, seats }`;
  `seat_total = Σ seatPrice × seats`. `currency` — display symbol, default `€`, no conversion.

## One formula per node type

*(08)* `m` = the step's `manual_minutes` (how long by hand).

| Type | Monthly cost (design) | Human minutes? | Token cost? |
|---|---|---|---|
| trigger | `0` | no (*(08)* no minutes field) | no |
| output | `0` | no (*(08)* no minutes field) | no |
| tool | flat `$/mo` (subscription/hosting), default small — not built | baseline only | no |
| agent | *[superseded by 08]* ~~subscription `$/mo` **vs** `api_$per_run × runs` — report both + breakeven~~ → on subscription: `0` (seats cover it); on API: `api_per_run × runs` | baseline only | yes |
| human-actor | *[superseded by 08]* ~~`loaded_rate × minutes/60 × runs`~~ → `loaded_rate × m/60 × runs` (same as its baseline: saves nothing) | yes | no |
| **augmented** | **agent cost + `loaded_rate × (`** *[08: `m`, was `minutes`]* **`× human_share)/60 × runs`** | yes (reduced) | yes |

*(08)* Pipeline design cost = `seat_total + Σ node costs`.

**Augmented** is the union of the agent and human-actor models — the only node that costs both
ways. `human_share` default **0.5** (the 50/50 decision), one hand-editable value per node.

## Minimum inputs per node

- **agent:** model (picks illustrative `api_$per_run` from `MODELS`), mode (subscription | API),
  `manual_minutes`. *[superseded by 08]* ~~`subscription_$mo`~~ — the seat price now lives on the
  pipeline's subscription lines, not the node. Breakeven is derived, not entered.
- **human-actor:** *[superseded by 08]* ~~`minutes` per run~~ → `manual_minutes` per run, the one
  field. (`loaded_rate` inherited unless overridden.)
- **augmented:** the agent inputs **plus** `human_share` (default 0.5). *(08)* Its
  `manual_minutes` is the fully-manual time; there is no separate `minutes`.
- **tool:** `manual_minutes`; `flat_$mo` (default small, e.g. 10) — not built.
- **trigger / output:** none.

## Manual baseline (the comparison, not a variant)

Per the decision in 00: a per-node **`manual_minutes`** value, **default 0 (opt-in)** so the tool
never invents savings. It answers "if a person did this step by hand, how long?"

```
baseline_mo = Σ over tool, agent, augmented, gate ( loaded_rate × manual_minutes/60 × runs )
savings_mo  = baseline_mo − design_mo
savings_pct = savings_mo / baseline_mo
```

Notes:
- *[superseded by 08]* ~~A **human-actor** node's `manual_minutes` usually equals its `minutes`
  (the work didn't shrink).~~ → A human-actor has one field. It appears identically in baseline
  and design, so it contributes **zero** savings. If an agent now does part of a human actor's
  work, move those minutes onto the agent.
- An **augmented** node's `manual_minutes` is the *full* manual time; the design only pays
  `human_share` of it — that gap is where the savings on that step come from.
- An **agent** or **tool** node that replaced manual work carries the `manual_minutes` of the work
  it displaced, with design-side human cost `0` — the cleanest savings.
- *(08)* Trigger and output carry no minutes and never count as a touchpoint today.
- No storage, no lineage: baseline is recomputed from the nodes on screen. Crawl-safe.

## Payback — two kinds

1. *[superseded by 08]* ~~**Per-agent, in runs** (existing, keep): `breakeven_runs = subscription_$mo / api_$per_run`.
   "Above N runs/mo, subscription wins."~~ → **Pipeline-level, in runs:**
   `breakeven_runs = ceil(seat_total / Σ api_per_run of subscription-mode steps)`. "Above N
   runs/mo, the seats are cheaper than running the covered steps on the API." (08 §2.2.)
2. **Design vs manual** (new): `savings_mo` is the headline. If an **optional** `build` (setup
   cost) is entered, `months_to_recoup = build / savings_mo`. Build cost stays optional — in
   crawl most designs show ongoing savings only, no build number forced.

## What every priced design reports

For the ledger (`belle`) and the verdict bar:

1. `design_mo` — total monthly cost of the design (*(08)* including seats).
2. `baseline_mo` and `savings_mo` (+ `savings_pct`).
3. **Surviving human touchpoints / handoffs** — count of human-actor + augmented nodes (augmented
   counts as a *shared* touchpoint), vs. the manual count (*(08)* steps with `manual_minutes > 0`,
   trigger/output excluded).
4. *[superseded by 08]* ~~Per-agent subscription-vs-API breakeven-in-runs.~~ → Seat total, API
   total, and the pipeline-level seats-vs-API breakeven (08 §7).
5. The **single most expensive step**, called out (*(08)* steps only; seats are never a step).
6. Every number expands to its formula (the E4 legibility requirement).

## Where the model is not yet defensible (hand-off)

Ranked, sharpest first:

1. **Batched / queued human work breaks `minutes × runs`.** If a person reviews 20 runs in one
   sitting, per-run minutes overstates cost (context-switch time isn't paid 20×). This is the
   single weakest assumption. Crawl answer: keep `minutes × runs` and let the user hand-edit; a
   proper "batch size" input is **walk**.
2. **`human_share` = 0.5 is a guess.** Real copiloting varies wildly (AI drafts in seconds but a
   human still reads everything → ~0.9; AI does the bulk → ~0.2). Default stays 0.5; the value is
   editable; **tiering** one step into different shares per case is walk.
3. **One global `loaded_rate`.** A junior reviewer and a senior approver cost differently. Crawl:
   per-node override of the rate; a roles/rate table is walk.
4. **`api_$per_run` is itself an estimate** — it scales with input/output size, which the tool
   doesn't model. Keep it a hand-edited placeholder (as `MODELS` already is); do **not** build a
   token estimator (walk/run, and explicitly not an orchestrator).
5. *(08)* **Seat capacity isn't modelled.** A subscription-mode step costs 0 at any volume; the
   pipeline breakeven says when seats are *cheaper*, never whether they can *carry the load*.
   Walk.
6. *(08)* **New human steps overstate savings.** With one minutes field, a review step the design
   adds (not done today) puts its minutes in the baseline too, and savings are overstated by its
   cost. Kimmo accepted this for simplicity. The brief tells models to move minutes from the step
   being checked rather than invent them (08 §2.3). A "new step" flag is the exact fix, deferred.

**Sharpest single objection for the next reviewer:** the whole savings number leans on
`minutes × runs` being linear, and batched human work is the case where that's most wrong and most
common. If a pitch number has to survive scrutiny, that's where it gets challenged first.
