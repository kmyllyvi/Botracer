# 01 — Cost-first / AI-first redesign

> Owner: belle · Status: draft · Date: 2026-09-11
> Companion spec to the mockup [`01-cost-first-redesign.html`](01-cost-first-redesign.html).
> Grounded in market/01-positioning,
> market/02-learning-from-calculators, and the cost
> model in [pipelines/01-cost-model](../../../pipelines/01-cost-model.md).

> **Shipped (2026-09-11):** the smallest slice — verdict bar + manual baseline + ledger savings
> math, five node types — is built and verified. See [../decisions/02-savings-math-ui.md](../decisions/02-savings-math-ui.md).
>
> **Shipped (2026-09-11):** the Augmented node (§B core mechanic) — sixth type, `human_share`
> (default 0.5), both-ways cost, counted as one shared touchpoint. See
> [../decisions/03-augmented-node.md](../decisions/03-augmented-node.md). **Not yet built** (still
> design-only, §C/§D polish and the live AI loop): the per-node canvas cost chip, the ledger's
> expand-to-formula sub-lines, the palette `NEW` tag, the most-expensive-step highlight, and the
> `Design with AI` / `Challenge this design` actions with the HAL callout (a live cost-reasoning
> engine — out of crawl per AGENTS.md).

## The problem with the current UI

The nodes dominate; the money is a right sidebar; the AI is nowhere. So it reads as *a builder*,
which is the one category the positioning says we must not be mistaken for. Three fixes drive this
redesign: **lead with money, make the AI visible, show savings not just cost.**

## Principles

1. **Money and AI hit the eye before the nodes.** A full-width verdict bar sits between the topbar
   and the canvas.
2. **Report savings, not cost.** Always show `Manual today → This design → You save`. Never a bare
   cost.
3. **Every number is legible.** Each figure expands to its formula (answers the "estimate
   credibility" risk in positioning).
4. **The canvas is secondary,** not gone. It's where the human+AI design becomes editable.

## Components

### A. Verdict bar (new — the hero)
- Left, against a divider: **AI actions** — `✦ Design with AI` (primary), `⤬ Challenge this
  design` (ghost).
- Centre: the money triptych — `Manual today` (struck through) → `This design` → `You save`
  (green), mono figures.
- Right: two chips — `NN% cheaper than by hand` (good), `N human touchpoints (was M)` (warn).

### B. Palette — now six blocks
Order top-to-bottom: Trigger · Agent · **Augmented** · Tool · Human actor · Output.
- **Augmented** is visually distinct: a purple→amber gradient dot (blend of agent-purple and
  human-amber), a `NEW` tag, subtitle "a person + AI, together". This is the only new type.

### C. Canvas nodes
- Each work node carries a small **cost chip** in its body (mono): agent shows `API $X/mo`, human
  shows `$X/mo` in the warn colour, augmented shows `$X · ½ human + AI` in the augmented colour.
- The most expensive step gets a subtle highlight (border + halo).

### D. Cost ledger (right — replaces "Budget & tooling")
- Two groups: **Manual today — the baseline** (the human-time sum) and **This design** (per node).
- Each row: swatch + name + mono value; rows expand to a mono `formula` line.
- The **augmented** row expands to *two* sub-lines — `↳ human 50%` and `↳ AI` — the both-ways cost.
- Totals rules under each group. A **HAL callout** proposes-and-challenges (e.g. drop `human_share`
  to 20% for routine tiers, with the trade named) and offers `Apply & re-price` / `Keep`.

## What to reuse from `index.html` (for `data`)
- Type colour tokens already exist for trigger/agent/tool/gate(human)/output — **add one**:
  `--type-augmented` as the purple→amber gradient, defined in **all three theme blocks** (light,
  `prefers-color-scheme:dark`, `[data-theme=dark]`), same as every other themed token.
- The Subscription/API `.mode-toggle` look is the reference for the augmented node's `human_share`
  control and for the verdict bar's AI-action buttons.
- Fonts already loaded: Instrument Sans (UI) + IBM Plex Mono (all figures/formulas).
- Keep the existing `Purpose & context` field — it becomes the top of the pitch-ready document.

## Crawl-safe slice (what `data` can build now) vs. walk

**Crawl-safe — build from this spec once approved:**
- The verdict bar layout and the money triptych (arithmetic over nodes; no backend).
- The manual baseline via a per-node `manual_minutes` field (opt-in, default 0).
- Per-step human + augmented cost, the both-ways augmented row, and formula-expand (E2 + E4).
- The `Augmented` node type — **additive** to `BLOCK_DEFS`/`ICONS`/`TYPE_LABEL` and the cost logic;
  does not rename `gate`, no migration.
- Static "most expensive step" and interpretive callouts (computed, not model-driven).

**Walk — leave as design, do not build in crawl:**
- The **live** `Design with AI` / `Challenge` / `Apply & re-price` loop. Crawl-safe placeholder:
  those buttons open a **paste-in / paste-out** modal (paste a process → paste HAL's returned JSON
  → Import), per AGENTS.md's "cheap first version". Live model reasoning is walk.
- `human_share` tiering, per-role rate tables, batch-size inputs (all from the cost model's weak
  points) — walk.

## Node-internals rule (reminder for `data`)
The augmented node's `human_share`, `minutes`, and cost inputs are continuous-typing fields — they
must mutate state in their own `input` listener **without** calling `renderNodes()`, or focus is
lost mid-keystroke (per AGENTS.md). Discrete actions (mode toggle, add/delete node) re-render.

## Smallest shippable slice I recommend
**The verdict bar + manual baseline + the ledger's savings math**, using the existing five node
types first. That alone converts the tool from "shows cost" to "shows savings" — the single biggest
positioning win — and it does not depend on the new Augmented type. Ship that, then add the
Augmented node as the second slice.

## Open question for the next role
For `data`: the verdict bar competes with the topbar for vertical space on small windows — is it
always visible, or does it collapse to a one-line summary below a threshold? For `hal`/`neo`: does
the "surviving human touchpoints" count treat an augmented node as 0.5 of a touchpoint, or 1 shared
one? The mockup says "1 shared"; confirm.
