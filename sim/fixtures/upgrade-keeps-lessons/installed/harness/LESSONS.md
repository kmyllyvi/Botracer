# Lessons

One row per correction from Sam Rivera: what went wrong, the rule it became, and the gate that now
enforces it (or *no gate yet*). When Sam corrects something: add the row, add the rule to
`harness/agents-block.md` (AGENTS.md is off limits), and write the gate where one can be written
(a check in `harness/bin/check.mjs` or a tripwire in `harness/bin/tripwire.mjs`), with a seeded
regression for it in `harness/bin/prove.mjs`. How: `harness/playbooks/lesson.md`.

| date | what went wrong | the rule | gate |
|---|---|---|---|
| 2026-12-02 | A quote for 12 bikes used last year's unit price: the price list in `docs/pricing.md` had changed, the case hadn't. | When `docs/pricing.md` changes, every confirmed case that uses a changed price is re-confirmed by Sam before the next commit. | *no gate yet* |
