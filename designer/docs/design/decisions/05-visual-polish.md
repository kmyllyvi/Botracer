# 05 — Visual polish pass (palette tag, cost chip, ledger detail, priciest highlight)

> Owner: data · Date: 2026-09-11
> Built from: [../ux/03-visual-polish.md](../ux/03-visual-polish.md) (belle's spec, all four items).

## Finding

The verdict bar, manual baseline, savings math and the six node types (crawl-safe slices 02 and
03) were shipped, but nothing on the canvas carried a cost signal until the inspector was opened,
the ledger stated totals without arithmetic, and `#agentList`'s augmented rows showed only the
model-cost side (the exact gap `AGENTS.md`'s Budget-calc bullet already flagged). This is a paint
pass over `nodeDesignCost()` / `computeAgentCost()` / `humanCost()` / `pipelineTotals()` — no new
inputs, no new document fields, no new node types.

## Shipped

All four items from the spec, in full:

1. **Palette `NEW` tag** — `.block-tag` after "Add augmented step" only, `aria-hidden="true"`.
   `renderPalette()` renders it conditionally on `def.type === "augmented"`.
2. **Per-node cost chip** — first child of `.node-body`, agent/augmented/gate only (trigger/tool/
   output get none, `nodeDesignCost()` is 0 for them). Text via `nodeCostChipText(n, runs, rate)`:
   `Sub/API $X/mo` for agent, `$X/mo` (`.chip-warn`, reuses `--type-gate`/`-bg`) for gate, `$X · N%
   human + AI` (`.chip-augmented`, reuses `--type-augmented`/`-bg`) for augmented — `N%` is the
   **live** `humanShare`, never a hardcoded 50%.
3. **Ledger detail:**
   - 3a: `renderVerdict()`'s `#savingsSummary` now emits one `.s-formula` mono line under each of
     Manual/Design/Save (always-shown, per the spec's "no click-to-expand — state would reset on
     rebuild anyway" reasoning). `.s-foot` is no longer emitted; its CSS rule is left dormant
     (marked with a comment) rather than deleted, per the spec's "your call" note.
   - 3b: `renderInspector()`'s `#agentList` map appends `↳ human N% — $X` / `↳ AI (sub|api) — $X`
     (`.agent-row-split`, `--type-augmented` tint) for `n.type === "augmented"` rows only, reusing
     the `c = computeAgentCost(...)` already computed in that callback. This closes the exact gap
     the old Budget-calc bullet named.
   - 3c: `#costCallout` — a static, computed interpretive sentence naming the single strictly-
     priciest node (unique max > 0, else empty — `.cost-callout:empty{display:none}` added so an
     empty callout doesn't leave a visible padded box). Two fixed templates (gate vs agent/
     augmented) exactly as specified, pure string interpolation, no button, no model call.
4. **Priciest-step highlight** — `.node.node-priciest` reuses the file's own
   `input:focus-visible`/etc. treatment verbatim (`border-color` + `outline: 2px solid var(--accent)`),
   plus a `title="Priciest step in this design — N% of the total."` attribute. Same "unique max > 0"
   rule as the callout; no highlight on a tie or all-zero pipeline.

**The one engineering decision (per spec):** `findPriciestNode()` is the single shared helper for
the chip loop's priciest lookup, the highlight, and the 3c callout. `updateNodeCostChips()` loops
`nodes` and, for each node currently in the DOM, patches only `.node-cost-chip.textContent` and
toggles `.node-priciest` + `title` via targeted `querySelector` — never `innerHTML`. It's called
from the tail of both `renderNodes()` (full rebuild) and `renderInspector()` (the existing
convergence point every continuous-typing listener already hits: `minutes`, `manualMinutes`,
`humanSharePct`, `sub`, `api` on nodes, `runsInput`/`rateInput` in the sidebar). No new listener
wiring — this rides the existing convergence point, exactly as specified.

## Verified

- `node --check` on the extracted `<script>` — clean.
- Loaded `file://index.html` under Playwright (chromium), exercised the seeded SDLC pipeline —
  zero console errors across every check below.
- **Focus-safety acceptance test (the load-bearing one):** typed into a gate node's `minutes`
  field and, separately, an augmented node's `humanSharePct` field via synthetic `input` events.
  In both cases: the node's `.node-cost-chip` text updated live to the new value, `document.
  activeElement` remained the same input element throughout, and `document.querySelector('.node
  [data-id="..."]')` returned the **same DOM node reference** captured before typing (i.e.
  `renderNodes()` was never called mid-keystroke — only `renderInspector()` → `updateNodeCostChips()`
  patched the chip in place).
- **Chip visibility:** confirmed via DOM inspection that trigger/tool/output nodes render no
  `.node-cost-chip` element at all, while agent/gate/augmented do (including `$0/mo` on a
  freshly-zeroed gate, per spec — an honest current value, not hidden).
- **Augmented chip live %:** set `humanSharePct` to 80 on a fresh augmented node; chip read
  `"$480,020 · 80% human + AI"` — confirms the percent is live, not the spec's illustrative 50%
  example.
- **Priciest highlight + tie/zero handling:** the seeded SDLC pipeline's two agent nodes tie at
  $20/mo each — confirmed `findPriciestNode()` returns `null` and no node gets `.node-priciest` or
  a `title`. Raising one gate's minutes to make it uniquely priciest correctly moved the highlight
  and the `title` text onto that node, and correctly cleared from the tie.
- **Callout templates:** verified both fixed sentence forms render with the right numbers —
  `"PO approves backlog entry is the priciest step — $800,000/mo, 100% of this design. 400 min/run
  at $60/hr — the lever here is minutes, not model choice."` (gate) and `"Augmented is the priciest
  step — $480,020/mo, 100% of this design. Check whether subscription pricing is still the cheaper
  mode as usage changes."` (augmented) — and that it renders nothing on the tied-agent case above.
- **Ledger formula lines:** with by-hand minutes set, `#savingsSummary` renders the three `.s-formula`
  lines (`Σ by-hand min × runs × $/hr`, `Σ agent + augmented + human-actor cost, per step`,
  `manual − design`) under their respective rows.
- **Augmented split rows:** `#agentList` for an augmented node renders both `↳ human N% — $X` and
  `↳ AI (sub|api) — $X` sub-lines beneath the existing cost-compare/breakeven block.
- Verdict bar ↔ Tools view toggle exercised (click "TOOLS", click "WORKFLOW") — unaffected, no
  console errors.
- Visual screenshots taken (Playwright) of the palette `NEW` tag, the per-node chips (including
  the amber `chip-warn` gate chip), and the priciest-highlight + callout together — all match the
  spec's markup/CSS intent.

## Deferred

Nothing from the spec's four items was deferred — all four shipped as specified. Per the spec's
explicit crawl boundary (restated, not reopened here): no AI-action buttons, no live `Design with
AI` / `Challenge` / `Apply & re-price` loop — the verdict bar had none before this pass and has
none after it. No new document field, no `pipelineDoc()` change, no `validatePipeline()` change,
no new node types, no new colour tokens, no `box-shadow`/`color-mix`.

## Docs reconciled this turn (Keep the docs true)

`AGENTS.md`'s Savings-engine bullet said an augmented node's human-share cost "is not part of"
`#agentList`'s row — that's now stale (3b closes it). Updated the bullet, and folded in a short
mention of the cost chip / priciest highlight / computed callout so the Node-rendering and
Savings-engine descriptions stay accurate to what's on screen.

Not committed (standing rule).
