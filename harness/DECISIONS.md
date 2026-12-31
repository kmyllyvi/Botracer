# Decisions

> The owner's decisions on rows the level table fired. This page is their one home: the tripwire
> (`harness/bin/tripwire.mjs`) and `status.mjs` read it, so a change here is a change to what they
> report. An entry headed `## <step> <word> ...: row D` is tripwire step `<step>-<word>`
> (B1 push → B1-push). An accepted risk with no revisit date counts as open.

## B1 push: row D approval
- **Step:** B1, push to GitHub (irreversible, confidential), no person before it.
- **Decision:** accept the risk
- **By:** Kimmo, 2026-11-07
- **Reason:** owner-only repo, no production, no users. The private-name gate (in the hook and
  before every push) plus the Reviewer agent replace a person. Only `sprint/NN` is pushed
  automatically; `develop` changes only by Kimmo's merge. Automatic push stays off until the
  private-name gate is proven red and green (Step 5).
- **Revisit:** 2026-12-27. Kept by Kimmo at the 2026-11-15, 2026-11-23 and 2026-12-02 revisits
  (2026-12-02: "as recommended": nothing changed, no near-miss since 2026-11-08, Kimmo merges and
  pushes by hand).

## B2 sim run: row D approval
- **Step:** B2, sim run (money), no per-run go-ahead.
- **Decision:** accept the risk
- **By:** Kimmo, 2026-11-07
- **Reason:** a confirmed sprint budget (since 2026-11-08: at most about 2 hours of agent work in any 5-hour usage window) caps spend; over it,
  the loop stops and asks. Since 2026-12-02 the sprint plan's `simBudgetUsd:` line is the sim budget,
  and `harness/bin/sim-budget.mjs` (run by `sim/run.sh` before every run) refuses a run that could
  pass it (H-SIM-SPEND; seeded in `prove.mjs` as `worst-sim-spend`).
- **Revisit:** 2026-12-27. Kept by Kimmo at the 2026-11-15, 2026-11-23 and 2026-12-02 revisits
  (2026-12-02: "as recommended", with the spend gate built first).
