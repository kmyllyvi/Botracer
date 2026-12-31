# Playbook: model tiers

One table from the kind of task to a model tier to a model, so each task uses the cheapest model
that does it right. The gateway reads it; the Designer's cost model uses the same tiers.

## The rule of thumb
- Mechanical work (formatting, moving data, a fixed rule) is a script, not a model.
- Bulk sorting and drafting: the **cheap** tier, with a check downstream that catches its misses.
- Ordinary judgement (reviewing, summarising for a person): the **standard** tier.
- Unknown causes, steps that can't be undone, anything touching money or a customer's account:
  the **strong** tier.
- Before moving a failing task up a tier, sort its failures: plumbing (bad input, a missing tool,
  a wrong prompt) is fixed where it is; only judgement failures earn a stronger model.

## Settings (`harness/tiers.json`)
- `tiers`: each tier's `model` (a model id the gateway has a price for) and `designer` (the model
  class the designer prices it as, e.g. `Haiku-class`).
- `tasks`: each task kind and its tier. The PM agent confirms this table; the owner may change it (2026-12-16).
- A playbook that runs a model names its kind on a line of its own that starts with `Task kind:` and the kind.

## Running the check
- `node harness/bin/tiers.mjs` (in CI, with the other checks) prints the table. Red when a task
  kind in use (in a gateway call, a playbook or the run log) has no tier, a task names a tier that
  doesn't exist, or a tier's model has no price.
- Changing a tier's model is a decision for the owner, with the cost difference from
  `traces.mjs` beside it.
