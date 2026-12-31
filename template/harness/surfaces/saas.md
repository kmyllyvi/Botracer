# Surface: SaaS-native

For work done inside a SaaS tool (billing, a CRM, a help desk) where there is no code to gate. The
discipline lands as a **checklist** of the recurring steps, each ticked with a date, plus
**outside checks**: small commands that look at the tool from outside (an export, an API read) and
exit 0 when what should be true is true.

## Set up
- Write the checklist, one line per recurring step, in `harness/surfaces/<tool>.md`:
  `- [ ] Reconcile payouts with the bank | every 7 days`
- Name it in `harness/surfaces.json`:
  `{ "name": "Billing", "kind": "saas", "checklist": "harness/surfaces/billing.md", "checks": [{ "name": "no unpaid invoice older than 30 days", "command": "node scripts/unpaid-check.mjs" }] }`.
  A check reads with a read-only key, named in `harness/connections.json`, never written here.
- When someone does a step: `node harness/bin/surfaces.mjs --tick "Reconcile payouts with the bank" --by Ana`.
  It writes today's date on that line. Ticking by hand works too: `| done 2026-12-02 by Ana`.

## What is checked
`node harness/bin/surfaces.mjs` is red for an item never ticked, an item overdue (its last date is
older than its interval), a line with no interval, and an outside check that fails.

## Never
The checks only read. A red item asks a person to do the step; the script never does it.
