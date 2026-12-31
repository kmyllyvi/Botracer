# 05 — Type-and-icon scale-up pass (crawl-safe)

> Owner: belle · Status: draft · Date: 2026-09-11
> Grounded in a direct audit of `index.html`'s `<style>` block. Companion to
> [`04-color-and-controls.md`](04-color-and-controls.md), which has already shipped (working
> tree confirms `.node-del`/`.node-note-btn` are 24×24, `.icon-btn` is 34px tall, etc.) — **this
> pass does not re-open anything 04 decided.** Box sizes, colors, hover/active states, and the
> five-way button semantic system from 04 are untouched. This pass is strictly: (1) the glyphs
> *inside* those now-correctly-sized boxes, which 04 left small, and (2) a global type-scale
> step. Also does not touch `01-cost-first-redesign.md` or `03-visual-polish.md`'s verdict bar,
> cost chips, or priciest-node highlight — those inherit the type-scale change automatically
> (their `rem` values scale with everyone else's) and are not otherwise edited.

Kimmo's verbatim ask: *"look at those tiny notepad and x-close icons! they should [be] at
least 2x size, I would generally bump up all fonts +1 at least."*

Two independent fixes below. **Ship them as two slices**, not one — see the closing section
for why.

---

## 1. Node-header icon glyphs — CSS-only, zero layout risk

Current state (verified in the live `<style>` block, not assumed):

```css
.node-note-btn svg{ width:12px; height:12px; }     /* inside a 24×24 button (04) */
.node-del{ ...; font-size:.85rem; line-height:1; } /* a text "×" glyph, inside a 24×24 button (04) */
.node-icon svg{ width:13px; height:13px; }         /* inside a 22×22 box — 04 did not touch this box */
.node-icon-badge svg{ width:7px; height:7px; }     /* inside a 12×12 badge circle — 04 did not touch this either */
```

### 1a. `.node-note-btn` — the "tiny notepad"

```css
.node-note-btn svg{ width:24px; height:24px; }   /* was 12px — exactly 2x, fills the 24×24 button */
```

Why exact fill is safe, not edge-to-edge: the note icon's own path
(`viewBox="0 0 16 16"`, path spans roughly x:1.6–12.5, y:1.5–13.5) already carries about a 10%
margin on each side *inside its own coordinate space*. Scaling the whole viewBox up to 24×24
carries that inset with it — the rendered ink will sit with visible breathing room inside the
button, not touch its edges, even though the SVG's bounding box now exactly equals the button's.
No viewBox edit needed, no new markup — this is a pure `width`/`height` change on an SVG that
already exists.

### 1b. `.node-del` — the "tiny x-close"

This is a font glyph, not an SVG, so the fix is `font-size` + `line-height`, not `width`/`height`:

```css
.node-del{
  ...
  font-size:1.5rem;   /* was .85rem — 1.76x the em box; see note below on why this, not literal 2x */
  line-height:1;      /* unchanged — already correct, keeps the line box exactly = font-size = 24px */
}
```

Why `1.5rem` (24px at today's implicit 16px root) and not a literal 2x jump to `1.7rem`
(27.2px): the button box is 24×24 (04's WCAG-target size) with no internal padding — a
`line-height:1` glyph at 27.2px would produce a 27.2px line box, 3.2px taller than its own
button, and could visually overflow the button's rounded corners. Capping at `1.5rem` makes the
line box land at **exactly** the button's height (24px), so there is zero vertical overflow risk
— and because a font's `×` glyph ink occupies roughly 50–60% of its em square (side bearings are
part of every font's own metrics, the same reason the note icon above doesn't look edge-to-edge
either), the *visible stroke* grows by close to the same ~1.76x as the em box, which reads as
"roughly 2x, unmistakably no longer tiny" without touching 04's box size. If this still reads as
not-quite-2x once seen live, the next lever is to grow the button box past 24×24 — but that
re-opens 04's WCAG-sizing decision and is out of scope here.

### 1c. `.node-icon` and `.node-icon-badge` — deliberately **not** touched

Kimmo named the notepad and the × specifically; he did not name the header's type icon (agent/
tool/gate/etc. glyph) or the small human-co-owner badge on augmented nodes. Leaving them alone
is the right call, not just literal scope discipline:

- Their boxes (22×22 and 12×12) were **not** part of 04's sizing pass either — 04 only grew
  `.node-del`/`.node-note-btn`/`.kv-del`/`.tool-card-del` to WCAG targets because those are
  *clickable controls*; `.node-icon` is a passive label, not a target, so the WCAG argument that
  justified growing the other two doesn't apply here.
- The node header at 236px width is already a tight flex row: icon (22px) + gap (8px) +
  `.node-title` (flex:1, the thing that most needs the space) + note button (24px) + gap + delete
  button (24px). Growing `.node-icon`'s box to match would eat into `.node-title`'s only real
  breathing room, on a card width this spec is explicitly not touching (see §2's "do not
  change" list).
- These two are **px-sized, not `rem`-sized** — the global type-scale in §2 has *zero* effect on
  them either way, so leaving them alone here doesn't leave them permanently behind; if the type
  icon reads as too small once §2 ships, that's a fast, separate follow-up (two `px` values), not
  a reason to hold this pass.

---

## 2. Global type-scale — the "+1 to all fonts" step

### The mechanism decision

The file is overwhelmingly `rem`-based (dozens of values from `.6rem` to `1.3rem`), and
**no root `font-size` is set anywhere** — `html,body{height:100%;}` only sets height, so the
browser's implicit `16px` default is what every `rem` in the file currently resolves against.
That's actually the easy case for Option A: there's no existing root value to reconcile, just
one to add.

**Recommendation: Option A, a single root lever, with three small width insurance bumps and one
named opt-out exception.** Not a hybrid grid of per-family tweaks — the risk audit below shows
the layout tolerates a modest uniform step everywhere except one place the code already flags
itself as tight, which is cheap to handle as a single named exception rather than abandoning the
uniform approach.

```css
html{ font-size:17px; }   /* new — was unset (implicit 16px). Fold into the existing
                              html,body{height:100%;} rule or add adjacent to it — data's call. */
```

**Pin it to a real number: 16px → 17px, a uniform ×1.0625 (6.25%) step on every `rem` value in
the file.** Concretely: the smallest text in the app (`.6rem` badges, tags) grows ~0.6px; the
largest (`1.3rem` verdict amount) grows ~1.3px — every value effectively gets "+1" in rough
proportion to its own size, which is what a real type-scale step does (small labels don't
balloon, primary reading text gets the most visible bump). This is deliberately the *first*
step, not a final one: it's one CSS declaration, trivially reversible, and if it reads as too
timid once seen live on Kimmo's actual monitor, moving to `18px` is the same one-line change —
ship 17 first because it's the largest step the audit below can clear with confidence, not
because 18 is wrong.

### Why not go further, or split per-family (Option B)

A uniform root bump risks overflow specifically where a layout is **both** fixed-width **and**
already dense at today's size. The audit below found exactly one place the code *already*
admits this in an inline comment (the composed-capability tool-card row), and one more the
audit itself flags as worth a second look (`.mode-toggle`'s "Subscription" label). Everywhere
else — topbar, inspector, palette, node body — has enough slack that a 6.25% text-only growth
(padding stays literal `px`, unaffected) is very unlikely to break. That's a strong case for the
uniform lever plus two targeted exceptions, not a system of per-family bumps everywhere.

### Named opt-out (the one place already flagged as tight in-code)

```css
.tool-card-picks .field-select{ font-size:10.88px; }  /* was .68rem — pin to today's literal
                                                           16px-root value so this row does not
                                                           grow with the rest of the app */
.tool-card-pick-sep{ font-size:11.52px; }              /* was .72rem — same reasoning */
```

The existing in-code comment above `.tool-card-picks` says outright: *"`.stage-column` is 220px
with 10px padding, tight but workable **at this font size**."* That's the file itself telling us
this row has zero margin today. Rather than gamble a 6.25% growth against a layout the author
already called fragile, opt these two selectors out of the scale explicitly — everything else in
the 220px `.stage-column` (labels, the tool-card title, the delete button) still scales normally;
only the two-select composed-capability row (self-hosted LLM's model × runtime pick, see
`docs/design/decisions/04-self-hosted-llm-tools.md`) stays pinned at its current rendered size.

### Small width insurance bumps (px, unrelated to the root lever, cheap margin)

These are fixed-`px` container widths holding `rem`-sized text; growing them slightly gives the
now-bigger text the same breathing room it had before, at negligible visual cost:

```css
.runs-input{ width:80px; }        /* was 76px — right-aligned number, 4–5 digit runs/month values */
.pipeline-select{ max-width:180px; } /* was 170px */
.wf-name{ min-width:168px; }      /* was 160px */
```

### Explicitly **do not** change (fixed widths that stay fixed)

- **`.node` width (236px)** — the biggest trap here isn't visual, it's data: the seeded
  `sdlcPipeline()` demo hard-codes ten nodes' `x`/`y` positions assuming today's card width.
  `AGENTS.md` already lists "no node-overlap prevention" as a known, accepted rough edge —
  widening the default card width would make that theoretical overlap into an actual one on the
  exact demo pipeline this tool ships to show off. Not this pass's problem to solve.
- **`.stage-column` width (220px), `.palette` width (232px), `.inspector` width (308px)** —
  widening any of these is a layout change, not a type-scale change; the one place inside
  `.stage-column` genuinely at risk (`.tool-card-picks`) is handled by the opt-out above instead.
- **`.canvas` min-width/min-height (1360×760px)** — already generous and dynamically grown by
  `fitCanvasSize()` per node position; unaffected by text growth.

### Overflow checklist for `data` (spot-check after the root bump lands, in priority order)

1. **Topbar row**, full width: Undo/Redo/New/Duplicate/Delete/Tidy/Copy/Paste/Import/Export +
   brand + workflow name + pipeline select + level select + total-cost chip, at common demo
   window widths (≈1440px and ≈1280px). It's a non-wrapping flex row with no `overflow-x` — the
   single highest-risk surface in the file if the cumulative +6.25% text growth pushes total
   content width past the window.
2. **`.mode-toggle button` "Subscription" label** (the agent/augmented node's mode toggle,
   ~104px flex slot inside a 236px card, uppercase, `letter-spacing:.04em`) — the single
   longest word at the smallest font size sitting in the tightest flex slot in the file. Not
   opted out above because the audit's own width math clears it with a small margin, but it's
   the closest call that *wasn't* pre-flagged in-code, so it's worth an actual look, not just
   arithmetic.
3. **`.tool-card-picks` opt-out** — confirm the override actually renders unchanged next to the
   now-larger tool-card label/title beside it in the same 220px column.
4. **`.node` body at 236px** — `.node-title` (flex, scrolls/truncates internally, not a hard
   break) and the `.kv-field` rows; low risk, cheap to eyeball.
5. **`.runs-input`** at 80px with a 4–5 digit value (e.g. `12000`) — confirm no clipping at the
   high end of a plausible runs/month input.

If any of these clips or wraps, the fix is a further named exception in the same style as
`.tool-card-picks` above (pin that one selector's `font-size` to a literal `px` value) — not a
reason to abandon the root lever for the rest of the app.

---

## Deliberately left out

- **No new type-scale system** — no `clamp()`, no breakpoints, no second root step queued up.
  One value, one step, reversible in one line. Consistent with the "no product furniture"
  reading of `AGENTS.md`: a demo tool doesn't need a responsive type system, it needs to not be
  tiny on the screen it's actually demoed on.
- **`.block-icon` (palette, 16px svg) and `.tool-card-icon` (stage board, 12px svg) are
  untouched.** Kimmo named two specific glyphs; sweeping every icon in the file because two were
  complained about would be scope creep in the same direction 04 explicitly avoided (see 04's
  own "deliberately left out" — it also resisted touching things not actually flagged).
- **No change to `.node`, `.stage-column`, `.palette`, `.inspector` widths.** Named above with
  reasons, most importantly the `sdlcPipeline()` overlap risk for `.node`.
- **No JS, no markup, no schema/contract change.** Every edit above is either an SVG
  `width`/`height`, a `font-size`/`line-height`, or a container `width`/`max-width`/`min-width` —
  all CSS-value edits inside the existing `<style>` block, on selectors that already exist.

---

## Crawl-safe slice — split into two, ship in this order

**§1 (icon glyphs) and §2 (type-scale) are independent and should ship as two separate slices,
not one commit:**

1. **5a — icon glyphs (§1).** Two selectors, `width`/`height`/`font-size` only, zero layout
   risk, nothing to eyeball afterward beyond "does it look right" — ship this first, immediately.
2. **5b — global type-scale (§2).** One root declaration + two small opt-out overrides + three
   width bumps. Gate this on the five-point overflow checklist above — it's the one part of this
   spec that changes a *global* multiplier rather than a single class, so it needs an actual look
   in the browser at realistic window widths before calling it done, not just a value diff.

Nothing in either slice touches a continuous-typing input's markup or `input` listener (title,
cost fields, node fields, notes textarea) — this is pure sizing/typography on static chrome and
button glyphs, so the `AGENTS.md` node-internals focus rule isn't in play, but noting it
explicitly per the standing instruction to call this out whenever a spec touches node editing
surfaces at all.
