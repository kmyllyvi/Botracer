# Pipeline design: <short name>

> Owner: hal · For: [use case](../docs/design/use-cases/NN-slug.md)
> Ambition level: **crawl | walk | run** (this is one of possibly three designs for the same use case)

## Summary
One paragraph: the strategy this design bets on, and the single trade-off that defines it.

## The pipeline
Nodes use the product's fixed vocabulary: **trigger · agent · tool · human-actor · output**.
Describe each node and how they connect (this maps 1:1 onto the canvas).

| # | Node | Type | What it does | If agent: model | If human: role |
|---|---|---|---|---|---|
| 1 | ... | trigger | ... | — | — |
| 2 | ... | agent | ... | claude-sonnet-5 | — |
| 3 | ... | human-actor | ... | — | reviewer |

Connections: 1 → 2 → 3 → ...

## Cost (illustrative — pricing in the tool's `MODELS` is a placeholder, hand-edited)
Per agent node, compare **subscription $/mo** vs **API $/run × runs/mo**, per `CLAUDE.md`'s
budget calc.

| Agent node | Subscription $/mo | API $/run | Runs/mo | API $/mo | Cheaper option | Breakeven runs |
|---|---|---|---|---|---|---|
| 2 ... | | | | | | |

**Human-gate cost**: each `human-actor` node adds a cost too (loaded hourly rate × minutes ×
runs/mo). List them — a design that looks cheap in tokens can be expensive in people.

| Human gate | Role | Minutes/run | Loaded $/hr | Runs/mo | $/mo |
|---|---|---|---|---|---|

**Total monthly cost**: agents + humans. **Human touchpoints surviving**: N.

## The challenge (argue against this design)
Where is it fragile, over-automated, or under-automated? What would a skeptic cut or add?
Which human gate could be removed — and what breaks if it is? Revise above in place after.

## Importable JSON (optional)
A `gate-and-ledger` shaped `{ name, runs, nodes, conns }` block can go here so Kimmo can
import this design straight into the tool via the existing Import (it only checks that
`nodes`/`conns` are arrays). Design artifact only — this does **not** authorize any change
to the product's import code.
