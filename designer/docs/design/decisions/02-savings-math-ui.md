# 02 — Savings-math UI (verdict bar + manual baseline + human-gate cost)

> Owner: data · Date: 2026-09-11
> Built from: [../ux/01-cost-first-redesign.md](../ux/01-cost-first-redesign.md) (the smallest
> shippable slice) and [../pipelines/01-cost-model.md](../../../pipelines/01-cost-model.md).

## Finding

The tool priced **only agent nodes** — human-actor (gate) nodes had no cost, and there was no
manual baseline. So "show savings, not just cost" required building **E2 (human-gate cost)** and
the **baseline** together. This slice does both, with the existing five node types (no Augmented).

## Shipped

- **Money model.** Pipeline-level `rate` ($/hr, default 60, editable in the inspector). A gate step
  costs `rate × minutes/60 × runs`. Every step carries an opt-in `manualMinutes` (by-hand time,
  default 0) that feeds the baseline. `savings = baseline − design`.
- **Verdict bar** above the workspace (hidden on the Tools view): *Manual today → This design → You
  save*, plus chips (% cheaper, human touchpoints was/now). The inspector gained a matching savings
  summary with the baseline formula. The top "Est. cost" chip now reflects the **full** design cost
  (agents + gates), not agents only.
- **Per-node inputs.** Gate: "Human min/run" (design) + "By hand: min/run" (baseline). Agent/tool:
  "By hand: min/run". Continuous-typing rule preserved — parsed in the field's own `input` listener,
  no `renderNodes()`.
- **Document contract (additive, still v2).** `pipelineDoc()` exports `rate`; `validatePipeline`
  accepts pipeline `rate` and per-node `minutes`/`manualMinutes` so paste/import round-trips them;
  `DOC_LEGEND` gained a `cost` entry documenting the money model. Old files without these default
  (rate 60, minutes 0).
- Seeded demo updated so savings show on first run (agent 20 by-hand min; gate 6/6).

## Verified

- `node --check` clean; boots with no console errors.
- Seeded demo renders **Manual $13,000 → Design $3,020 → Save $9,980 (77%)**, touchpoints **1 (was
  2)** — arithmetic confirmed by hand (agent 20min×500×$60/hr = $10k baseline; gate 6min = $3k;
  design = $20 sub + $3k gate).
- Editing a by-hand-minutes input recomputes savings live, **keeps focus, and does not re-render the
  node** (the input element stays connected) — the node-internals rule holds.
- Tools view hides the verdict bar; Workflow shows it.
- Copy/export document carries `rate` + per-node `minutes`/`manualMinutes` and `legend.cost`, and
  round-trips through import.

## Deferred (walk / not this slice)

- The **Augmented** (human+AI) node and its 50/50 both-ways cost — a separate approved slice.
- The live *Design with AI / Challenge / Apply & re-price* loop — walk (paste-in/out is the crawl bridge).
- Cost-model weak points from `01-cost-model.md` (batched human work, `human_share` tiering).
- **Deviation to note:** the cost model says "one global rate with per-node override"; this slice
  ships a **single pipeline-level rate** only. Per-node rate override is deferred — flagged so the
  cost-model doc and the build stay honest with each other.

## Docs reconciled this turn (Keep the docs true)

`AGENTS.md` updated: pipeline shape + export shape now include `rate`; the Budget-calc bullet now
describes human-gate cost, the manual baseline, and the `pipelineTotals()` / `renderVerdict()`
savings engine.

Not committed (standing rule).
