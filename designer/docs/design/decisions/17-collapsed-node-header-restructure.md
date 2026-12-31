# 17 — Collapsed/expanded node header restructure: muted type eyebrow + bold editable title

> Owner: data · Date: 2026-09-15
> Built from: [../ux/09-collapsed-node-cards.md](../ux/09-collapsed-node-cards.md) §9 ("Direction
> change (2026-09-15b)" — the final, locked section, both open questions resolved by Kimmo) and
> [../ux/09-collapsed-node-cards-mockup.html](../ux/09-collapsed-node-cards-mockup.html) section 7
> ("Locked — final"). Modifies the shipped state from
> [15-collapsed-node-cards-shipped.md](15-collapsed-node-cards-shipped.md).

## Why

Decision 15 shipped a collapsed pill card with a single-row header: icon badge + bold title +
chevron. Kimmo asked for a second header row separating the node's fixed type name from its own
editable title, so a canvas full of, say, Agent cards reads by the user's own step names first,
not by six identical "Agent task" labels.

## What shipped

**Two-row header, in both the collapsed pill and the expanded classic card:**

- **Row 1 (fixed, never editable):** icon (unchanged) + `TYPE_LABEL[n.type]` as a small, uniformly
  **muted** uppercase eyebrow (`.pcard-eyebrow`, `~.62rem/600`, `var(--text-dim)` — no per-type
  color; the icon badge already carries that signal) + the stage chip, when set
  (`.node-stage-chip`/`.pcard-head-stage`, same color tokens). Expanded only, row 1 also keeps the
  existing always-visible note/delete buttons.
- **Row 2 (editable):** the same `n.title` field as before — not a new field — relocated here and
  restyled **bold/dominant** (`~.92rem/700`, `var(--text)`): collapsed, a read-only
  `.pcard-subtitle` span kept live by the title input's own listener (no `renderNodes()`);
  expanded, the actual `<input class="node-title pcard-subtitle-input">`.

**Stage chip relocation.** The stage chip moved out of the collapsed tag-pill row into header row
1 (both shells), per the task brief and the locked mockup's fuller example (§7, `pcard7a`). This
is a **resolution of an inconsistency** in `ux/09-collapsed-node-cards.md` itself: §9.2's prose
says the collapsed header stays stage-chip-free ("unchanged for the collapsed state"), and §9.4
still lists Stage as part of the tag-pill row, but the locked mockup's own `pcard7a` example (the
fullest, most-complete demonstration in §9's own "Locked — final" section) shows the stage chip in
row 1 and *not* in the tag row. The task brief handed to `data` also stated plainly "Stage chip
also lives on this row." Given the direct instruction plus the mockup's own pixel truth, `data`
built stage-in-row-1-only, not stage-in-both-places. `pcardTagsHtml()` now emits only cost and
must-stay-human; row 1 carries the sole stage signal, in both shells. Flagging this for the record
since it contradicts the "unchanged" and "unaffected" claims in §9.2/§9.4's prose — a doc-vs-doc
inconsistency, not a `data` improvisation past the locked spec.

**2-line description.** `.pcard-desc`'s CSS changed from single-line ellipsis truncation to
`-webkit-line-clamp: 2` — same derived value (`nodeDescText()`), same `:empty` omission rule, no
schema change of any kind, per §9.3 (locked).

**Tag-pill row.** Unchanged shape otherwise — cost (mode-aware, neutral pill) and must-stay-human
(warm accent pill) — per §9.4.

**Compatibility verified, unaffected in principle:**
- Continuous-typing rule preserved: the title input's own `input` listener still mutates `n.title`
  directly and patches `.pcard-subtitle`'s `textContent`/`title` without calling `renderNodes()`.
- Drag exclusions unchanged in substance: the expanded title input keeps the `.node-title` class
  (alongside the new `.pcard-subtitle-input` styling class), so the existing
  `e.target.closest(".node-title")` exclusion in the drag `mousedown` handler still matches it with
  no new exclusion needed. `bindHeadDrag()` is now bound to `.pcard-head-wrap` (collapsed) instead
  of the old `.pcard-collapsed-head` — same click-vs-drag distance test, same click-to-expand
  behavior.
- `updateNodeCostChips()`'s `data-role="cost-text"` hook is untouched — it doesn't target anything
  inside the restructured header rows.
- The stage-band drag-to-tag `onUp` handler (BL-003/BL-004) was updated to insert/remove the stage
  chip after `.pcard-eyebrow` in row 1 (both shells) instead of after `.node-icon` in the old
  single-row header / at the front of the collapsed tag row — same live-patch shape (no
  `renderNodes()`), new target selector.

## Verified

- `node --check` on the extracted `<script>` block — passes.
- Headless-Chrome screenshots of the seeded LinkedIn and SDLC pipelines (via a `--headless`
  Chrome invocation, `--dump-dom` for class-name/structure checks and `--screenshot` for visual
  confirmation): collapsed Trigger/Agent/Human-actor/Tool cards render the two-row header with a
  small muted eyebrow and a bold subtitle; the SDLC pipeline's staged nodes show the stage chip in
  row 1 (both collapsed and expanded) alongside the eyebrow, not duplicated in the tag row; a
  long gate description wraps to 2 lines; expanding a Trigger and an Agent card (via a scripted
  chevron click) shows the same eyebrow/bold-title split in the expanded header, with note/delete
  buttons still present and the title now an editable input.
- Did not re-verify dark/high-contrast themes pixel-for-pixel — all new/changed CSS reuses
  existing tokens already defined in all three theme blocks (`--text-dim`, `--text`,
  `--stage-*-bg`), so no new per-theme rules were needed.

## Deferred / not built

- Nothing — per `ux/09-collapsed-node-cards.md` §9.7, both prior open questions were resolved by
  Kimmo before this build, so there is no follow-up fork riding on a future decision.
- Carried over, unaffected by this slice (per decision 15, still true): no
  `--type-trigger`/`--type-output` icon-badge color tokens; no `config.description` field; the
  tool cost-chip gap remains flagged, not fixed.

## Docs reconciled in this turn

- `AGENTS.md`'s "Node rendering" and "Collapsed/expanded node cards" bullets updated to describe
  the two-row header, the eyebrow/subtitle class names (`.pcard-eyebrow`, `.pcard-subtitle`,
  `.pcard-subtitle-input`, `.pcard-head-stage`), and the stage chip's new row-1-only placement.
