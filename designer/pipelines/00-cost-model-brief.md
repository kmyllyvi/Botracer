# 00 — Cost-model brief for HAL

> Owner: neo (brief) → hal (to answer) · Status: open · Date: 2026-09-10
> This is not a pipeline. It's the assignment `hal` should answer before pricing any pipeline,
> so every priced design uses one defensible cost model. Reads:
> market/01-positioning, market/02-learning-from-calculators.

## Why you're being briefed

The moat sentence (01-positioning) rests on **per-step human-gate cost being legible and credible
in a priced design**, and 02 establishes that the number must be expressed as **savings vs. a
manual baseline**, not just cost. Your pricing decides whether that holds up in a pitch. Before you
price a specific use case, settle the model below so it's consistent across every `pipelines/`
doc.

## The questions to answer

1. **Human-gate cost — the smallest defensible formula.**
   Baseline proposal: `monthly_cost = loaded_hourly_rate × (minutes_per_run / 60) × runs_per_month`.
   - What's the minimum set of inputs per human-actor node? (proposal: loaded rate, minutes/run — runs/mo is the pipeline-global `runs` value already in the model)
   - What's a sane default loaded rate, and how is it flagged as illustrative (the placeholder
     discipline `MODELS` already uses)?
   - Where does this break? (e.g. batched review — one human handles 20 runs in one sitting;
     wait/idle time vs. active time; salaried vs. contractor). Name the breakages; don't solve
     them all in crawl — flag which are walk.

2. **The manual baseline — lightweight comparison, DECIDED.**
   Kimmo's call (2026-09-11): the baseline is a **lightweight comparison, not a separate saved
   pipeline or a variant with lineage.** Do **not** design it as a "zeroth variant" that has to be
   stored, versioned, or diffed. It is derived, in place, from the current design.
   - Mechanism: a per-node **"if a human did this: N minutes"** value. The baseline monthly cost is
     `Σ (loaded_rate × manual_minutes/60 × runs/mo)` over the nodes — i.e. what the process would
     cost if every step were done by hand. Savings = baseline − design cost.
   - This reuses the human-gate formula from Q1 (a human gate is just a step whose manual work
     *survives* into the design). No new storage, no variant machinery — crawl-safe by construction.
   - Define: does the manual-minutes value live on every node type, or only where a manual
     equivalent is meaningful? What's the default (0 = "not counted", so baseline is opt-in per
     node and never invents savings)?

3. **Payback / breakeven, two kinds.**
   - Existing: sub-vs-API breakeven *in runs/mo* per agent node. Keep.
   - New (from TinyCommand): payback of the *design vs. the manual baseline* — savings/mo and, if a
     build/setup cost is ever entered, months-to-recoup. Define the formula; keep build-cost input
     optional (don't force it in crawl).

4. **What each priced design must report** (so `belle` can design the readout and `data` can build
   it): total monthly cost; monthly savings vs. baseline; surviving human touchpoints/handoffs;
   per-agent sub-vs-API breakeven; the single most expensive step. All must expand to their formula
   (the E4 legibility requirement).

5. **The Augmented (copilot) node — DECIDED as a 6th node type.**
   Kimmo's call (2026-09-11): add **"Augmented"** — a person working *with* an AI — as a
   first-class node type (trigger · agent · tool · human-actor · **augmented** · output). It is the
   center of the "design *with* AI" thesis, and it's the only step that costs **both ways at once**:
   token/subscription cost **and** human minutes.
   - **Default split: 50/50 — keep it simple.** By default the human does half the manual work and
     the AI covers the other half. So for an augmented step whose fully-manual equivalent is `M`
     minutes: `human_cost = loaded_rate × (M × 50%)/60 × runs`, **plus** the agent cost (same
     subscription-vs-API model as the agent node). The 50% is a single hand-editable value per node
     — the simple default, not a fixed rule.
   - Net effect vs. manual: ~half the human time saved, minus the token cost added — exactly the
     "interesting middle" the savings math needs to make visible.
   - Vocabulary/contract note for later (`data`): this is **additive** — a new `type` string,
     new colour/icon, cost logic that unions the agent and human-actor models. It does **not**
     rename `gate` or touch existing data, so it doesn't trip the migration rule. Still a deliberate
     vocabulary change — build only from an approved artifact.
   - For you (`hal`): price it, and say where 50/50 is misleading (e.g. AI drafts in seconds but
     human still reviews the whole thing → closer to 90% human; or AI does the bulk → 20%). Name
     those; the default stays 50/50.

## Constraints (from AGENTS.md — do not cross)

- Design the model; **do not** propose a live cost-reasoning engine, MCP, or schema versioning —
  those are walk/run. A static, hand-editable model with illustrative defaults is the crawl target.
- `MODELS` pricing stays an illustrative placeholder, labelled as such.
- Output is a design artifact only; it authorizes no change to product code. `data` builds the
  crawl-safe slice from your model once Kimmo approves.

## Deliverable

Write `pipelines/01-cost-model.md`: the formulas, the per-node input list, the defaults and
how they're flagged, the named breakages (with crawl/walk tags), and the exact list of numbers a
priced design reports. Hand off by naming the sharpest place the model is not yet defensible.
