# 82. Golden runner, round 2 (WFD-GOLDEN-2) (shipped, with drift)

Date: 2026-11-14. Built from: `loop/publish/WFD-golden-cases-2.md` (confirmed by the PM, Q1/Q2/Q4 settled) and decision 81. No change to `index.html`; no expected value was changed to match the page.

## What shipped
- `designer/tests/golden/expected-round2.json`: G7-G11, G12a, G12b, 73 figures, each case citing its table row. Only figures the table states and the page displays.
- `run.mjs` runs both rounds by default (`--round 1` / `--round 2` for one). New check kinds read structure the page already carries: the Flow item's `data-level` per `data-step` (class per step, rework count), the chain sentence's two numbers, the Cost ledger row's category pill and lever bar (euros, not percent text, Q4), the Risks `data-item` counts, the step x mark matrix cells, and the count of import warnings after Paste Load. G11 (v2 file) goes through Paste like any user import (`expectWarnings`); G12b preloads G12a for the comparison row.
- Round 1 unchanged: 41/41.

## Deliberately not asserted (open questions)
Migration note wording (Q5), coverage denominator (Q6), the wording of the oversight-gap comparison statement (Q7), head with several Alerts (Q3), G8 handoffs (one derivation only), G9 checkpoints and G12 person-hours (not shown on the page for these files).

## Result: 69 of 73 match, 4 drift (all G11)
G11 cost, breakeven, API-at-50-runs and seat-saving figures differ. One cause: the page reads a v2 step with no `mode` (`classify`) as API, the table (decision 08 §1.6 part A) says legacy absent mode is subscription. Page €1,365 vs key €1,345; breakeven 75 vs 38 runs; API at 50 runs €20 vs €40; "API cheaper by €10" vs "seats cheaper by €10". The seat line (€30), touchpoints (3) and the single warning match. Reported to the PM; fixed in decision 83 (full run now 114/114).

## Notes
- Rounded displays: G9 person-hours 43.33 shows 43.
- Seats-vs-API: the table says "seats dearer by €150"; the page says "the API cheaper by €150" (same fact).
- `AGENTS.md` "Running it" updated for round 2.
