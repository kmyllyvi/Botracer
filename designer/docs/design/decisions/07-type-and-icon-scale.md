# 07 — Type-and-icon scale-up pass (node-header glyphs + global type scale)

> Owner: data · Date: 2026-09-11
> Built from: [../ux/05-type-and-icon-scale.md](../ux/05-type-and-icon-scale.md) (belle's spec,
> both slices — §1 icon glyphs, §2 global type-scale).

## Finding

Kimmo's ask: "look at those tiny notepad and x-close icons! they should [be] at least 2x size,
I would generally bump up all fonts +1 at least." Belle's audit found the note-button SVG at
12px inside its now-24×24 button (04), the delete "×" glyph at `.85rem` font-size in the same
box, and no root `font-size` set anywhere in the file — every `rem` value resolved against the
browser's implicit 16px. Two independent fixes, shipped as two slices per the spec.

## Shipped

**5a — node-header icon glyphs** (CSS-only, zero layout risk):
- `.node-note-btn svg`: `width/height 12px` → `24px` (exact fill of the existing 24×24 button;
  the SVG's own viewBox inset keeps visible breathing room).
- `.node-del`: `font-size .85rem` → `1.5rem` (24px at the new 17px root — was pinned to land
  the line-box at exactly the button's 24px height rather than a literal 2x/27.2px jump, per
  the spec's own math), `line-height:1` unchanged.
- `.node-icon svg` (13px) and `.node-icon-badge svg` (7px) left untouched, exactly as specified
  — grepped post-edit to confirm.

**5a follow-up fix (post-live-verification bug, same date):** the coordinator's live browser
pass caught that the note SVG was rendering 12px wide × 24px tall (stretched, not scaled)
despite the `width:24px;height:24px` rule being applied. Root cause: `.node-note-btn` never set
its own `padding`, so it inherited the browser's default `<button>` UA padding (~1px 6px) —
that left only a 12px-wide content box (24 − 6 − 6) inside the fixed 24×24 button, and the
`display:flex; align-items:center; justify-content:center` parent shrank the SVG to fit that
12px content box. The old 12px glyph happened to fit inside the padding exactly, which is why
this went unnoticed until the glyph was bumped to 24px. Fix, both in `.node-note-btn`:
```css
.node-note-btn{
  ...
  padding:0;   /* new — removes the default <button> UA padding (~1px 6px) that was
                  shrinking the content box to 12px wide */
  ...
}
.node-note-btn svg{ width:24px; height:24px; flex:0 0 auto; }  /* flex:0 0 auto added so the
  svg can no longer be compressed by the flex-center parent now that there's no padding
  hiding the mismatch */
```
Verified via CSS box-model math (can't measure rendered pixels via `node --check`): with
`padding:0` and `border:none`, the padding edge of `.node-note-btn` equals its full 24×24
border-box (box-sizing:border-box is global in this file), so the flex-centered SVG's
available content box is the full 24×24 — `flex:0 0 auto` at `width/height:24px` then renders
as a clean 24×24 square, not stretched. `.has-note::after`'s `top:2px;right:2px` dot is
positioned relative to that same padding/border edge, which is unchanged by the padding
removal (padding edge = border edge whenever `border:none`, regardless of the padding value) —
so its corner placement is unaffected. `.node-del` (the "×") was not touched by this fix, per
the coordinator's explicit instruction — it was independently confirmed correct (24×24 box,
25.5px glyph, centered, not clipped) in the same live pass.

**5b — global type scale**:
- `html{ font-size:17px; }` added (folded next to the existing `html,body{height:100%;}` rule)
  — a uniform ×1.0625 step on every `rem` value in the file, was previously unset.
- Named opt-out, pinned to literal px (the composed-capability tool-card row the code already
  flags as tight): `.tool-card-picks .field-select` `.68rem` → `10.88px`, `.tool-card-pick-sep`
  `.72rem` → `11.52px`.
- Three width-insurance bumps: `.runs-input` 76→80px, `.pipeline-select` max-width 170→180px,
  `.wf-name` min-width 160→168px.
- `.node` (236px), `.stage-column` (220px), `.palette` (232px), `.inspector` (308px), and
  `.canvas` min-size left untouched, exactly as specified.

## Deviations from spec

None. Every value shipped matches the spec's literal CSS blocks.

## Verified

- Extracted the `<script>` block and ran `node --check` — clean (no JS was touched by this
  pass at all; all edits are CSS-only).
- Grepped `.node-icon svg` / `.node-icon-badge svg` post-edit — still 13px/7px, confirming the
  excluded selectors weren't touched.
- Grepped `.node` / `.stage-column` / `.palette` / `.inspector` / `.canvas` post-edit — widths
  unchanged.
- Confirmed `:focus-visible` rules and the `prefers-reduced-motion` kill-switch are untouched
  (both sit outside every selector this pass edited).
- Static arithmetic check on `.runs-input` (highest-risk width item, #5 on the spec's
  checklist): `.mono` font at `.85rem` × 17px root ≈ 14.45px, tabular-nums, 5 digits (e.g.
  `12000`) plus 12px horizontal padding and a 1px border comfortably clears the new 80px width
  with margin — no clipping expected at the box-model level.
- The coordinator's live browser pass caught the `.node-note-btn` padding bug documented above
  (12px-wide/24px-tall stretch) and independently confirmed `.node-del` renders correctly
  (24×24 box, 25.5px glyph, centered, not clipped) — both now resolved/confirmed post-fix.

**Left to the orchestrating session's live browser pass** (per the task brief, and because
these need actual rendering, not arithmetic):
1. Topbar full non-wrapping button row at ~1440px and ~1280px — the spec's own #1 highest-risk
   item; text-width math across a dozen mixed elements isn't reliable to hand-verify.
2. `.mode-toggle button` "Subscription" label in its ~104px flex slot — the spec's own
   closest-call item (uppercase, letter-spacing, bold-on-active, glyph widths not computable
   without a renderer).
3. `.tool-card-picks` opt-out rendering unchanged next to the now-larger tool-card title in the
   same 220px column — CSS values confirmed pinned correctly; visual confirmation not done.
4. `.node` body at 236px (`.node-title` truncation, `.kv-field` rows) — low risk per spec, not
   independently eyeballed.
5. Both light and dark theme, since this pass didn't touch theme tokens but the type-scale
   change interacts with every themed surface simultaneously.

## Deliberately left out (per spec)

- No new type-scale system (`clamp()`, breakpoints, a second root step) — one value, one step,
  reversible in one line.
- `.block-icon` (palette, 16px svg) and `.tool-card-icon` (stage board, 12px svg) untouched —
  not named by Kimmo, out of scope.
- No JS, no markup, no schema/contract change — every edit is an SVG `width`/`height`, a
  `font-size`/`line-height`, or a container `width`/`max-width`/`min-width`.

## Docs reconciled this turn (Keep the docs true)

None needed — `AGENTS.md` and `docs/design/README.md` don't mention font sizes, icon glyph
dimensions, or a type scale at any level this pass would make stale (grepped, no hits).

Not committed (standing rule).
