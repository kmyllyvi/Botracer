# 06 — Color-and-controls pass (light-theme contrast fixes, button sizing/state)

> Owner: data · Date: 2026-09-11
> Built from: [../ux/04-color-and-controls.md](../ux/04-color-and-controls.md) (belle's spec, all
> three sections — §1 color, §2 button sizing, §3 coherence).

## Finding

Kimmo's ask was "nicer coloring" and "the buttons are tiny." Belle's audit found the real cause
wasn't just size: `.icon-btn`'s resting `background` was the literal same token as its `.topbar`
parent (`--surface` on `--surface`), so topbar buttons were legible only by their 1px border.
Separately, four light-theme color tokens (`--accent`, `--good`, `--type-tool`, `--type-gate`)
failed WCAG AA (3.3–4.4:1) against the filled backgrounds they're actually used on; dark theme
was already tuned correctly (6.3–7.3:1) and untouched. This is a CSS-only pass inside the
existing `<style>` block — no markup, no JS listener, no document/schema change.

## Shipped

All three sections, in full, values exactly as specified:

1. **§1 — four light-theme token fixes**, bare `:root` block only:
   - `--accent:#3E7CB1` → `#2F6A96`
   - `--good:#3F8F63` → `#2F7350`
   - `--type-tool:#0E7C86` → `#0B6E77`
   - `--type-gate:#B2600F` → `#9C5209`
   The `@media (prefers-color-scheme: dark)` block and `:root[data-theme="dark"]` block are
   byte-for-byte unchanged (grepped and confirmed post-edit) — they already pass AA.
2. **§2 — button-family sizing and state**, same-class value edits, no new classes:
   - `.icon-btn`: resting `background:var(--surface)` → `var(--surface-2)` (the actual "tiny
     grey chip" fix), `padding 6px 10px` → `9px 14px`, `font-size .72rem` → `.8rem`, added
     `min-height:34px`, `line-height:1.2`, a `transition`, a new `:hover` (`background:var(
     --border)`), first-ever `:active{ transform:translateY(1px) }`, `.primary{ font-weight:700 }`,
     `:disabled{ transform:none }`. Also updated `.icon-btn:disabled:hover`'s resting background
     from `--surface` to `--surface-2` to track the new resting state (not explicitly in the spec's
     CSS block, but required for internal consistency — the disabled-hover rule would otherwise
     regress to the old "invisible" background).
   - `.mode-toggle button`: `padding 5px 0` → `9px 4px`, `font-size .68rem` → `.72rem`, added
     `min-height:32px`, a `transition`, first-ever `:not(.active):hover`, `.active{ font-weight:700 }`,
     `:active{ transform:translateY(1px) }`.
   - `.view-toggle button`: `padding 5px 12px` → `9px 18px`, added `font-size:.82rem` (explicit
     override, was inheriting `.68rem`), `min-height:34px`.
   - `.human-toggle-btn`, `.add-field-btn`: `padding 6px 8px` → `8px 10px`, `font-size .72rem` →
     `.74rem`, added `min-height:32px`, a `transition`, `:active{ transform:translateY(1px) }`.
     Dashed border + transparent resting background kept as-is (deliberate semantic, per spec).
   - Icon-only buttons: `.node-del` 20×20 → 24×24, `.node-note-btn` 20×20 → 24×24, `.kv-del`
     18×18 → 22×22, `.tool-card-del` 16×16 → 20×20 (documented shortfall below, per spec).
3. **§3 — coherence**: shared hover-steps-one-darker and `:active{ transform:translateY(1px) }`
   language across every family above. `:focus-visible` untouched, as specified. Also applied
   the spec's "should, not must" supporting-control bump: `.pipeline-select`, `.wf-name`,
   `.level-select` padding `6px 8px` → `8px 9px`, to keep the topbar row's baseline level now
   that buttons sit at 34px tall.

## Deviations from spec

None in substance. One addition not spelled out in the spec's literal CSS block:
`.icon-btn:disabled:hover`'s background was updated from `--surface` to `--surface-2` to match
the new resting-state token — leaving it at the old value would have made a disabled+hovered
button revert to the pre-fix "invisible" look. This follows the spec's own stated intent (§2a's
rationale for why resting moved to `--surface-2`) rather than contradicting it.

## Known shortfalls carried forward (per spec, not silently dropped)

- **`.tool-card-del` (20×20px) does not reach the WCAG 2.5.8 24×24 target.** The 220px
  `.stage-column` / dense `.tool-card` layout can't fit 24px without a card redesign — deferred
  to a future stage-board layout pass, exactly as the spec calls out.
- **`.kv-del` (22×22px) is a practical ceiling**, not the full 24px, inside a `.kv-field` row
  with 6px padding — same reasoning, documented rather than silently accepted.
- **`.icon-btn.primary:hover{ opacity:.9 }` is a known tight contrast margin** (~4.67:1, passes
  but barely) — left as-is per spec; a future pass could swap it for an explicit lighter accent
  shade if it looks washed out in practice.

## Verified

- Extracted the `<script>` block and ran `node --check` — clean (no JS was touched, this
  confirms the file wasn't corrupted).
- Grepped all three theme blocks post-edit: bare `:root` (lines 13/15/20/21) carries the four
  new values; the `prefers-color-scheme: dark` block and `:root[data-theme="dark"]` block both
  still carry their original, untouched values.
- Grepped for `.field-input`, `.field-select`, `.kv-value`, `.runs-input`, `.rate-input` — none
  of these text-entry classes' rules were touched; no continuous-typing input's markup or
  `input` listener was edited (this pass adds no JS at all).
- The file's existing `prefers-reduced-motion` kill-switch (`*{ transition:none !important;
  animation:none !important; }`) is a universal selector — it neutralizes every `transition`/
  `transform` this pass adds with no gap to note.
- Did not run the live both-themes visual pass in the browser pane — the orchestrating session
  owns that per the task brief.

## Docs reconciled this turn (Keep the docs true)

None needed — `AGENTS.md` doesn't describe button padding, sizing, or the light-theme token hex
values at a level this pass would make stale; grepped for `icon-btn`/`mode-toggle`/`view-toggle`/
`WCAG`/`contrast` and found no mentions to update.

Not committed (standing rule).
