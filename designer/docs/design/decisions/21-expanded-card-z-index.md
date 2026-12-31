# 21 — Expanded node card sits above neighbours (z-index only)

**Date:** 2026-09-16
**Built from:** direct instruction from Kimmo (no separate design artifact; this is a one-rule
crawl fix to an existing regression in the collapsed/expanded card work, decision 15 / `ux/09`).

## Problem

An expanded node card (`.node.is-expanded`) could render partially under a neighbouring node
(collapsed or expanded) that happened to sit later in DOM order, making the expanded card's
content unreadable where it overlapped.

## Rejected option: auto-reflow on expand

Not done, deliberately. Moving/nudging neighbours on expand would:

- Violate the standing rule that the canvas never moves a node unless explicitly asked (Tidy is
  the opt-in; decision 11 / `ux/07` — even dropping a node in a stage lane "never moves or snaps
  its x/y").
- Let `nodeCollapsed` — session-only, not persisted, not part of the exported document (decision
  15) — permanently rewrite `x`/`y`. That's both a state-ownership violation and irreversible:
  collapsing again wouldn't restore the prior position, so the layout would drift every time a
  card was opened just to read it.

## What shipped

One CSS rule: `.node.is-expanded{ z-index:2; }`, sitting between the base `.node`/`#connSvg`
level (`z-index:1`) and `.node.dragging` (`z-index:5`, pre-existing). This reuses the exact
precedent already in the file (`.node.dragging` raises the card being interacted with) rather
than inventing a layering system.

Effects, reasoned from the existing rules (`.node{ z-index:1 }`, `#connSvg{ z-index:1 }`,
`.stage-bands{ z-index:0 }`, `.node.dragging{ z-index:5 }`):

- An expanded card (`z-index:2`) now paints above sibling nodes and above `#connSvg`
  (`z-index:1`), so connection wires no longer cross over an expanded card's content.
- Collapsed cards keep `z-index:1`, identical to before — their relationship to `#connSvg` and
  to each other is unchanged.
- `.dragging` (`z-index:5`) still outranks `.is-expanded` (`z-index:2`), so dragging an expanded
  card still visually wins over other expanded cards.
- `.node-priciest` (an outline/border-color change, no z-index) and the stage bands
  (`z-index:0`) are unaffected — neither participates in this stack.
- Multiple cards expanded at once all share `z-index:2`; exact paint order among them is
  DOM-order and was left unspecified, per the "no layering system" guardrail below.

## Verification

- `node --check` on the extracted `<script>` block: passes.
- **Browser verification was not possible this session** — no browser/computer-use tool was
  actually available despite being described in the environment; this was flagged up front
  rather than at the end, per Kimmo's instruction. The z-index ordering above was reasoned
  statically from the full, unambiguous set of z-index rules in the stylesheet (five values
  total: `0, 1, 1, 2, 5` for bands, node/connSvg, is-expanded, dragging), not run against pixels
  in a real browser. Kimmo should confirm the two-overlapping-nodes test case (position two
  nodes so they overlap, expand one, confirm it's fully readable and wires don't cross it)
  before trusting this fully.

## Deferred (by design, not oversight)

- Any focus-raising on click, hover-raise, or general layering/z-index system — the fix is the
  one rule above, nothing more.
- Overlap detection or prevention on drag — still a known rough edge (AGENTS.md), unrelated to
  this fix and out of scope.
