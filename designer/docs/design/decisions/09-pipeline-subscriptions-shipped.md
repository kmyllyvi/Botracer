# 09 — Pipeline-level subscriptions, one minutes field, currency (shipped)

> Owner: data · Date: 2026-09-14
> Built from: [08-pipeline-subscriptions.md](08-pipeline-subscriptions.md) (hal, binding — cost
> model, contract, migration, formulas) and [../ux/06-pipeline-subscriptions.md](../ux/06-pipeline-subscriptions.md)
> (belle, layout/copy/the hard continuous-typing constraint). Ships
> BL-001.

## What shipped

All of decision 08 §9's crawl scope, in one commit (contract, migration and engine could not be
split across commits without leaving stored pipelines half-converted, per 08's own guardrail):

- **Document contract v3.** `format: "gate-and-ledger/v3"`. New pipeline-level `currency`
  (display symbol, default `"€"`) and `subscriptions: [{ plan, seatPrice, seats }]` (default
  `[]`). Per-node `config.sub` and `config.minutes` are gone — `config.mode` (`"subscription"` |
  `"api"`, default `"api"` in a v3 document) and the single `config.manualMinutes` field (agent,
  augmented, tool, gate — never trigger/output) are the whole per-step contract now.
  `validatePipeline()` implements every rule in 08 §1.8 (currency normalisation, subscription-line
  validation, the v3 `minutes`-is-not-a-field warnings/fallback, the two seat-usage cross
  warnings) with the exact message wording from that table.
- **One legacy migration, one marker, both parts in one branch.** `migrateLegacyDocument()`
  (import) and `migrateStoredPipeline()` (localStorage load) share `deriveLegacySubscriptions()`
  (one seat per model actually used in subscription mode, priced at the highest legacy price seen,
  0-price groups skipped) and `mergeLegacyMinutesNode()` (gate/augmented: `manualMinutes` wins if
  already > 0, else falls back to the old `minutes`; agent/tool: `manualMinutes` untouched,
  `minutes` dropped; trigger/output: both dropped). `!Array.isArray(p.subscriptions)` is the one
  idempotency marker for stored pipelines — verified twice-migrated is a no-op (second call
  returns `null`, no note). `buildMigrationNote()` reuses hal's exact template and only writes the
  clauses that actually changed something.
- **Cost engine.** `pipelineTotals().design = seatTotalOf(subscriptions) + Σ nodeDesignCost(n)`;
  `subscriptionSummary()` returns the pipeline-level breakeven (`coveredApiTotal` vs `seatTotal`,
  `breakevenRuns`, `null` if no covered step has a price). `nodeDesignCost()`/`stepModelCost()`
  never include seats. Touchpoints-today now exclude trigger/output by construction and by rule.
  The "Est. cost" chip and verdict bar include seats.
- **Node cards.** `costInputsHtml()` collapsed to exactly one minutes input per type (gate,
  augmented, agent, tool), with a type-specific hint; trigger/output have none. Chips follow the
  08 §3 table verbatim, including the "unpriced"/"no seat" wording with **no** color escalation
  (belle's explicit simplification call, ux/06 §3.2) — chip color stays fixed by node type.
  Node-tip copy updated for agent and gate per ux/06 §3.3.
- **Right panel.** Currency row and Subscriptions block (`renderSubscriptions()`,
  `wireSubscriptionInputs()`, `updateSubscriptionAmounts()`) live outside `#agentList`/`#totals`,
  exactly per ux/06 §0's hard constraint — verified by hand that typing in the currency input or
  any subscription-line field never triggers a rebuild of a container holding another input.
  Steps list restructured to show mode pill + model + API-equivalent; Model cost & breakeven block
  replaces the old All-subscription/All-API/Current-mix rows. Both persistent seat warnings
  (`unpriced`, `seats cover nothing`) render in `#subsWarning`. The migration note is a
  session-only, dismissible block at the top of the panel.
- **Seeds.** `demoPipeline()` and `sdlcPipeline()` are v3-native (`currency: "€"`, one
  `subscriptions` line each, single `manualMinutes` per node). Numbers below.

## What was deferred (all named already in decision 08 §9 / ux/06 §9 — nothing new cut here)

- Line linking (`config.plan` reference) and per-line breakeven.
- Seat capacity / utilisation / rate-limit modelling.
- A cross-pipeline subscription registry.
- A "new step" flag (08 §2.3's precise fix — not built; the brief's "move minutes, don't invent
  them" instruction is the crawl mitigation, enforced nowhere in code).
- Currency conversion / `Intl` formatting / per-line currencies.
- Plan tiers, annual billing, minimum seats, usage caps, a `note` on a line.
- Per-node `rate` override.
- The optional `designIfAllApi` readout (08 §2.2, explicitly cut by belle for panel density).
- Any second migration (08 §1.2's stop rule stands: a second migration is the trigger to leave
  single-file, not a reason to add a registry now).
- The known separate batch-paste partial-failure bug (backlog note) — untouched, out of scope for
  this item.

## Verification

1. `node --check` on the extracted `<script>` block: passes.
2. **The actual product code**, not a reimplementation, run against the acceptance numbers.
   Since no browser-automation tool was available in this session (no Chrome/computer-use MCP
   loaded), a Node harness stubs just enough of `document`/`localStorage` for the whole IIFE to
   load without crashing, exposes the real internal functions (`pipelineTotals`,
   `subscriptionSummary`, `validatePipeline`, `migrateStoredPipeline`, `money`, …) on a test
   global, and calls them directly — the formulas under test are the shipped ones, not a manual
   recomputation. Results, against decision 08's hand-worked numbers:
   - **Seed LinkedIn post**: design €3,020.00, baseline €13,000.00, covered-API €15 vs €20 seat,
     breakeven 667 runs/mo. ✅ exact match.
   - **Seed SDLC**: design €68.00, seats save €60.00/mo, breakeven 1,000 runs/mo. ✅ exact match.
   - **`ai-brief.md` worked example** (pasted as a v3 document with the 5 steps described in the
     brief — draft/match-po/mismatch/approve/other plus a trigger and output): imports with
     **zero errors, zero warnings**; design €339.48, baseline €1,815.00, savings €1,475.52 (81%),
     2 human touchpoints (was 5). ✅ exact match on every figure.
   - **v2 legacy document → migration**: two agent steps each with `sub:20` (legacy per-step
     charge, €40/mo total) collapse to one `subscriptions` line, `seatPrice:20, seats:1`; a gate
     with `minutes:3, manualMinutes:3` (equal) produces no clause; a gate with only legacy
     `minutes:5` promotes cleanly to `manualMinutes:5` with no clause (nothing was lost); a
     trigger with a stray `manualMinutes:5` loses it, and the migration note says so. `currency`
     defaults to `"€"`.
   - **Idempotency**: calling `migrateStoredPipeline()` a second time on an already-migrated
     stored pipeline is a no-op (`null` note, no change) — confirms reload doesn't re-migrate or
     re-show the note.
   - **Round-trip**: `pipelineDoc()` on the seeded demo pipeline, re-validated through
     `validatePipeline()`, comes back with identical `currency`, `subscriptions` and totals; the
     exported node JSON contains no `sub` or `minutes` keys.
   - **Warning states**: a subscription-mode step with an empty `subscriptions` array produces
     the "steps use mode subscription but... cost €0/mo" warning; a funded seat with no covered
     step produces "cover nothing"; a negative `seatPrice` is warned and read as 0; fractional
     `seats` is warned and ceil'd.
3. **Not verified**: an actual `file://` click-through in a live browser (no browser-automation
   tool available this session — same limitation noted in decision 03's log). The Node harness
   above runs the real, unmodified functions, which is why the numeric claims are trustworthy, but
   nobody clicked a currency input and watched focus survive a keystroke. If Kimmo wants that
   literal check: open `index.html` via `file://`, type in the Currency field and a subscription
   line's Seat price field one character at a time and confirm the cursor never jumps, then Export
   → Paste the same JSON back in and confirm identical totals.

## Docs reconciled this turn (Keep the docs true)

- `AGENTS.md`: pipeline-store shape now lists `currency`/`subscriptions`; Active workspace lists
  them as cloned/persisted/undo-tracked state; Persistence describes the load-time v3 upgrade and
  its idempotency marker; Seeded examples note both seeds are v3-native; Node rendering states the
  one-minutes-input-per-card rule and that seats never appear on a node; Budget calc and Savings
  engine rewritten for pipeline-level seats, `stepModelCost()`, and the gate-saves-nothing/
  today-touchpoints-exclude-trigger-output rules; Export/Import lists the v3 shape and the
  migration/round-trip rules; Node types' augmented paragraph drops `config.sub`; Known rough
  edges now names the one real migration and its stop rule; "Where this is going" now says
  `gate-and-ledger/v3`.
- `backlog.md`: BL-001 marked Done below, with this file linked as the decision log.

Not committed — standing rule, the session commits only when Kimmo asks.
