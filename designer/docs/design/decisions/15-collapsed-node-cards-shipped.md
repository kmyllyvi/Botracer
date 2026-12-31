# 15 — Collapsed node cards: pill-card collapsed state (shipped)

> Owner: data · Date: 2026-09-15
> Built from: [../ux/09-collapsed-node-cards.md](../ux/09-collapsed-node-cards.md) (belle — see
> its §0 supersession map) and the approved mockup
> [../ux/09-collapsed-node-cards-mockup.html](../ux/09-collapsed-node-cards-mockup.html) §4/§5.
> Two open design questions were resolved by Kimmo before build (recorded below).

## Why

A 10-node pipeline rendered as ten 150–250px-tall expanded cards, each repeating the same fact
in two or three places (minutes-by-hand hint + footer tip saying the same thing). Kimmo asked
for a collapsed-by-default card matching a reference design: icon badge + bold title, a thin
divider, a derived one-line description, and a wrapping row of tag pills (cost is one pill among
several, not a uniquely-styled chip).

## Decisions taken before build (per the task brief)

- **Trigger/Output icon badges: neutral gray, no new color tokens.** `--type-trigger`/
  `--type-output` were **not** added; both badges reuse `var(--text-dim)` as a solid fill.
- **Stage pill keeps its stage color** (`--stage-{id}`/`--stage-{id}-bg`), the one deliberate
  deviation from the mockup's otherwise-neutral tag-pill palette — per AGENTS.md, the stage chip
  is the only at-a-glance signal for `config.stage`.

## What shipped

**Collapsed pill card** (`.pcard-collapsed`, shown by default): icon badge (`.pcard-icon-badge`,
solid `--type-{type}` fill, white glyph) + bold title (`.pcard-title`, truncated with ellipsis +
native `title=""` tooltip) + a chevron (`.pcard-chevron`); a divider; a one-line description
(`pcardDescHtml()` / `nodeDescText()` — `config.model` for agent/augmented, `config.fields[0].value`
for gate/tool, omitted entirely for trigger/output and whenever the source is empty — never a new
schema field, never a placeholder); a wrapping tag-pill row (`pcardTagsHtml()`) — stage (colored),
cost (`nodeCostTagHtml()`, reusing `nodeCostChipText()` verbatim so mode is folded into the text,
never a separate pill), must-stay-human (only when `config.mustStayHuman === true`). Missing facts
render no pill at all (`.pcard-tags:empty`/`.pcard-desc:empty` collapse to zero height via CSS).

**Expanded card** (`.pcard-expanded`, unchanged content): the classic `.node-head`/`.node-body`
exactly as it rendered before this slice, plus one net-new chevron button in the header (always
visible, collapses back). The cost chip stays at the top of `.node-body`, per the spec's §5 —
no header relocation.

**Copy trims (§1/§7).** Removed the redundant per-field `cost-hint` span on the gate and
augmented minutes rows (`costInputsHtml()`); trimmed both footer tips to the single-sentence
versions in the spec's before/after table. Agent/tool hints and footers were left untouched, per
the spec (they weren't redundant with each other).

**Collapse/expand mechanic.** Session-only, non-persisted: a module-level `nodeCollapsed` map
keyed by node id (`nodeCollapsed[id] !== false` ⇒ collapsed; absent ⇒ collapsed by default),
parallel to `laneBounds`. `setNodeCollapsed()` toggles a `.is-expanded` class directly on the
node's own `<div class="node">` — no `renderNodes()` call, no schema/document/localStorage
change. Reset to empty whenever `loadWorkspace()` swaps pipelines (ids aren't unique across
pipelines). `addNode()` marks a freshly created node expanded (`nodeCollapsed[n.id] = false`)
before pushing it, so new nodes open with something to fill in, per the spec's exception.

**Click affordance.** Both the chevron and a plain click anywhere on the collapsed header expand
the card; the collapsed header is also the drag handle (`bindHeadDrag()`, bound to both the
collapsed and expanded heads with the same exclusion list —`.node-title`/`.node-del`/
`.node-note-btn`/`.pcard-chevron` — that already existed). A real drag (any mouse movement
between mousedown/mouseup) repositions the node exactly as before and never toggles collapse;
a movement-free mousedown+mouseup on the collapsed head is treated as a click and expands.

**Stage-band drop-to-tag gesture — extended, not changed.** The existing drag-to-tag logic
(BL-003/BL-004) is untouched; it now additionally patches the collapsed pill's stage tag
(`.pcard-tags .tag-stage`) alongside the expanded header's `.node-stage-chip`, so the visible
stage tag stays correct regardless of which shell is showing when a node is dropped into a lane.

**Live-patch selectors updated for the new shell.** `updateNodeCostChips()` (driven by
continuous-typing fields: minutes, human-share %, api, currency, subscriptions, runs, rate) now
patches every element carrying `data-role="cost-text"` — both the expanded `.node-cost-chip` and
the collapsed pill's cost tag — instead of a single `.node-cost-chip` query, so both stay live
without a re-render. Two more continuous-typing listeners got the same direct-DOM-patch
treatment so the collapsed pill doesn't go stale while its inputs are being edited: the title
`input` listener now also sets `.pcard-title`'s `textContent`/`title`, and the gate/tool
`fields[0]` value listener also patches `.pcard-desc` when `idx === 0`. Neither calls
`renderNodes()` — same continuous-typing/discrete-action split AGENTS.md requires.

**`.node-priciest` and drag mechanics** are unaffected: the outline is still toggled on the outer
`.node` div, independent of which shell is visible.

## Verified

- `node --check` on the extracted `<script>` block — passes.
- Headless-Chrome screenshots (via an iframe test harness dispatching real mouse events) of the
  seeded LinkedIn pipeline, confirming: trigger/agent/gate/tool nodes render collapsed with the
  expected badge colors, derived descriptions, and tag pills (including `On subscription` for
  the agent card, `€3,000/mo` + `✓ Must stay human` for the gate card, no cost tag for the tool
  card); clicking a collapsed header expands it to the classic card with trimmed copy (no
  duplicate minutes hint, the new one-sentence footer tip) and a working collapse chevron;
  dragging a collapsed card by its header repositions it and, with Stage view on, drops it into
  a new lane and updates its collapsed stage tag pill — all without the card toggling to
  expanded (movement, not a click).
- Did not separately re-verify dark/high-contrast themes pixel-for-pixel; all new CSS reuses
  existing tokens already defined in all three theme blocks (`--type-*`, `--stage-*-bg`,
  `--surface-2`, `--text-dim`), so no new per-theme rules were needed.

## Deferred / not built

- **No `--type-trigger`/`--type-output` tokens** — Kimmo's decision, recorded above.
- **No `config.description` field** — the derived description stays derived; a real field is a
  schema change (walk), not this slice's job, per the spec's §3-revised-a and §8.
- **The tool cost-chip gap** (tools are priced via `manualMinutes` but never render a cost
  chip/tag) is carried over as a flagged, not-fixed open note — unchanged from the spec.
- **No hover-reveal note/delete strip on the expanded header** — the spec's §2 explored this for
  the expanded state but flagged it as independent of the collapsed-card direction change; not
  requested in this slice's brief, so the expanded header keeps its current always-visible
  note/delete buttons, just with the added chevron.
