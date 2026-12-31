# 20 — Node subtitle: 2px smaller, flush left, wrap to 2 lines

**Date:** 2026-09-16
**Built from:** direct instruction from Kimmo, correcting geometry set by decision
[17](17-collapsed-node-header-restructure.md) / `docs/design/ux/09-collapsed-node-cards.md` §9
(row 2 of the two-row node header). Test set: `pipelines/02-scrum-sdlc-baseline.json`,
whose real step titles ("Manual regression pass before release", "On-call triage of production
issues") were getting cut at one line.

## What shipped

Three CSS-only changes to row 2 of the node header (`.pcard-head-row2`, the row carrying `n.title`),
identical in both the collapsed and expanded shell except where noted:

1. **Font 2px smaller.** `.pcard-subtitle` and `.pcard-subtitle-input` both drop from `.92rem`
   (14.72px) to `12.7px`, kept identical to each other as before.
2. **Flush left.** `.pcard-head-row2`'s left padding changes from `60px` (collapsed, cleared the
   icon badge) / `40px` (expanded, cleared the smaller icon) to `10px` in both shells — the card's
   own base left padding, same value `.pcard-head-row1` already uses. Row 2 now starts under the
   icon, not after it.
3. **Two lines when needed, collapsed only.** `.pcard-subtitle` (the collapsed, read-only `<span>`)
   gets `display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical` with
   `white-space:normal` — the same line-clamp idiom `.pcard-desc` already uses for the node
   description (decision 17 / ux/09 §9.3). One line when it fits, wraps to two, then ellipsises.

## What was deferred, and why

**The expanded shell's subtitle (`.pcard-subtitle-input`) stays single-line.** It is a real
`<input>`, which cannot wrap. Two options existed:

- Leave it single-line (shipped). The expanded card is the *editing* state — the full value is
  always reachable by caret, scrolling within the input, even if not all visible at once. Both
  shells still share the new font size and the new flush-left alignment; only the wrap behavior
  differs.
- Convert it to a `<textarea>` for true two-line editing in both shells. Rejected: this field is a
  **continuous-typing** input under AGENTS.md's node-rendering rule — its `input` listener mutates
  `n.title` directly and must never call `renderNodes()` (or focus is lost mid-keystroke), and it
  also live-patches `.pcard-subtitle`'s `textContent` so the collapsed echo doesn't go stale
  mid-edit. A `<textarea>` changes Enter-key semantics (newline vs. no default action) and is a
  bigger surface to get that discipline wrong on, for a cosmetic win only — the crawl guardrail's
  "at most a contained markup change" instruction pointed the same way. This asymmetry (collapsed
  wraps, expanded doesn't) is recorded as deliberate in `ux/09` §9.8, not a loose end.

No schema change, no new field, no truncation config, no tooltip system — pure CSS/markup, same
scope as decisions 15/17.

## Verification

- `node --check` on the extracted `<script>` block: passes.
- Markup at the two `.pcard-head-row2` render sites (~line 3044 collapsed, ~line 3062 expanded)
  is unchanged — this is a pure CSS change, so no new render path to break. The title `input`
  listener's live-patch of `.pcard-subtitle` (~line 3196) is untouched.
- Reviewed row 1 vs. row 2 padding side by side (`.pcard-head-row1`/`.pcard-head-row2` both
  `10px` left, in both the collapsed and `.node-head-2row` expanded rules) — confirmed flush and
  consistent between shells.
- Card height budget: `fitCanvasSize()` reserves a flat `n.y + 320` per node regardless of content
  (`index.html` ~line 2924) — untouched by this change and already generous enough to absorb one
  extra wrapped subtitle line without clipping.
- Did not exercise a live browser session in this pass (no browser-automation tool was available
  in this environment); verification here is static (syntax check + markup/CSS review against the
  render call sites and the existing `.pcard-desc` line-clamp precedent it reuses). Kimmo should
  spot-check the SDLC baseline import visually before treating this as fully closed.

## Docs reconciled

- `docs/design/ux/09-collapsed-node-cards.md` — added §9.8 documenting the corrected row-2
  geometry and recording the collapsed/expanded wrap asymmetry as deliberate, since §9.5's
  original geometry (60px/40px indent, single-line collapsed subtitle) is now stale.
- `AGENTS.md` — no change needed; it does not document row-2 pixel geometry, only the
  continuous-typing/discrete-action rendering rule, which this change respects rather than alters.
