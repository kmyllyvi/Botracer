# 04 — Color-and-controls pass (crawl-safe)

> Owner: belle · Status: draft · Date: 2026-09-11
> Grounded in a direct audit of `index.html`'s `<style>` block (all three theme blocks: bare
> `:root`, `@media (prefers-color-scheme: dark)`, `:root[data-theme="dark"]`) plus manual
> WCAG 2.1 AA contrast math (relative-luminance formula) and touch-target sizing against
> WCAG 2.5.8 (target size, 24×24 CSS px). Companion to
> [`01-cost-first-redesign.md`](01-cost-first-redesign.md) and
> [`03-visual-polish.md`](03-visual-polish.md) — **does not touch anything those shipped**
> (verdict bar, cost chips, priciest-step highlight). This pass is the chrome around that
> work: topbar, palette, node buttons, form controls.

## Why this pass, and the restraint it works under

Kimmo's ask was "nicer coloring" and "the buttons are tiny" — not a reskin. Per `AGENTS.md`,
this is still the **goaheadand.dev demo**: legible in 30 seconds, no product furniture. So
every change below is either (a) a numeric bump to spacing/sizing on a class that already
exists, or (b) a small, targeted edit to a color token's *value* — never a new visual
language, never a new component family. Nothing here adds an element, a JS listener, or a
markup attribute: **this entire spec is CSS-only**, inside the existing `<style>` block, on
classes already present in the current HTML. No node-internals risk — it doesn't touch any
continuous-typing input's markup or its `input` listener, only sizing/color of buttons and
static containers.

---

## Findings (what justifies this pass)

### Critique: three button "systems" that don't read as one, and one that's invisible at rest

- **`.icon-btn`'s resting background is identical to its parent.** `.topbar{background:
  var(--surface)}` and `.icon-btn{background:var(--surface)}` — **the same token.** At rest,
  every topbar button (Undo, Redo, New, Duplicate, Delete, Tidy, Copy, Paste, Import) is
  legible only by its 1px `--border` outline. That's the real cause of "tiny grey chips" —
  not just size, but zero background separation from the bar they sit on.
- **`.mode-toggle button` already gets this right** (`background:var(--surface-2)` at rest,
  against a `--surface` parent — real separation) but **has no `:hover` state at all** for
  its non-active buttons — dead on interaction. Two systems, two different bugs, no shared
  fix.
- **Nothing in the file defines an `:active`/pressed state**, anywhere — not one button in
  `index.html` gives tactile down-click feedback. Combined with the flat resting states
  above, the whole control surface reads static rather than considered.
- **Type colors (`--type-agent`, `--type-tool`, etc.) only ever appear inside the canvas**
  (node icons, cost chips). The topbar and palette chrome carry none of that palette — hence
  "reads flat/grey" outside the canvas specifically.

### Accessibility: touch targets

| Class | Current size | WCAG 2.5.8 min (24×24) | Verdict |
|---|---|---|---|
| `.icon-btn` (topbar) | padding 6px 10px, font .72rem → ~28px tall | 24px | Passes narrowly, feels cramped for a demo tool |
| `.mode-toggle button` (in-node) | padding 5px 0, font .68rem → ~24–25px tall | 24px | Right at the line |
| `.view-toggle button` (Workflow/Tools tab) | padding 5px 12px, font .68rem → ~24–25px tall | 24px | Right at the line — and this is top-level navigation, not a minor control |
| `.human-toggle-btn`, `.add-field-btn` | padding 6px 8px, font .72rem → ~26px tall | 24px | Passes narrowly |
| `.node-del`, `.node-note-btn` | 20×20px | 24px | **Fails** |
| `.kv-del` | 18×18px | 24px | **Fails** |
| `.tool-card-del` | 16×16px | 24px | **Fails**, worst offender |

None of these are mobile targets (44px) — this is a mouse-driven desktop tool — but several
sit *below* the WCAG AA minimum outright, and the rest sit *at* it with no margin, which is
exactly what reads as "tiny" in a live demo where precise clicking matters.

### Accessibility: color contrast (WCAG 1.4.3, text ≥ 4.5:1)

Computed via the standard relative-luminance formula, not estimated:

| Token pair | Usage | Light theme | Dark theme |
|---|---|---|---|
| `--accent-ink` on `--accent` | `.icon-btn.primary`, `.mode-toggle button.active`, `.view-toggle button.active` | **4.44:1 — fails** | 7.29:1 — passes |
| `--type-gate` on `--type-gate-bg` | `.human-toggle-btn.active`, `.node-cost-chip.chip-warn`, `.node-icon-badge` | **4.03:1 — fails** | 6.96:1 — passes |
| `--type-tool` on `--type-tool-bg` | `.block-icon.type-tool`, `.node-icon.type-tool` label pairing | **4.35:1 — fails** | 7.14:1 — passes |
| `--good` on `--good-bg` / `--surface` / `--surface-2` | `.v-chip.good`, `.v-amt.save`, `.s-row.save` | **3.30–3.95:1 — fails all three** | 6.27–7.14:1 — passes all three |
| `--type-agent` on `--type-agent-bg` | node/palette icon | 5.37:1 — passes | (not re-checked, dark values already tuned) |
| `--type-output` on `--type-output-bg` | node/palette icon | 5.18:1 — passes | passes |
| `--type-augmented` on `--type-augmented-bg` | `.node-cost-chip.chip-augmented`, `.agent-row-split` | 5.09:1 — passes | passes |
| `--bad` on `--bad-bg` / `--surface` | `.icon-btn.danger:hover`, `.sheet-msg .bad` | 4.58–5.54:1 — passes | not re-checked, dark already tuned |
| `--text-dim` on `--surface` / `--surface-2` | body of the UI | 5.98:1 / 5.00:1 — passes | 5.53:1 / 4.91:1 — passes |

**Pattern:** every dark-theme value already clears AA with real margin (6.3–7.3:1) — dark
mode was tuned for contrast when it was built. Four light-theme values were not: `--accent`,
`--type-gate`, `--type-tool`, `--good`. All four are the *exact* colors used as filled
backgrounds with light/white text on top — the one context where a mid-saturation color needs
to be meaningfully darker than it "looks right" at a glance. This is a token-value problem,
not a design problem — fixed by nudging four hex values, not restructuring anything.

---

## 1. Color — four token fixes, light theme only

Every token below already exists in **all three** theme blocks (`:root`, the
`prefers-color-scheme: dark` block, and `:root[data-theme="dark"]`) — this pass edits only
the light-theme (`:root`) value of four of them. The two dark blocks already pass AA (see
table above) and are **left untouched** — re-verified above, not assumed. This is the correct
reading of "define every color in all three theme blocks": these tokens were already defined
in all three; only the failing values change.

```css
:root{
  /* was #3E7CB1 → 4.44:1 white-on-accent (fails AA text). New value: 5.79:1. */
  --accent:#2F6A96;
  ...
  /* was #3F8F63 → 3.30–3.95:1 across its three real usages (all fail). New: 4.76–5.69:1. */
  --good:#2F7350;
  ...
  --type-tool:#0B6E77;     /* was #0E7C86 → 4.35:1 (fails). New: 5.27:1. */
  --type-gate:#9C5209;     /* was #B2600F → 4.03:1 (fails). New: 5.08:1. */
}
```

No other property in either dark block changes. Note as a side effect, not the goal: all four
new values are simply *deeper* versions of the same hue — this is what "nicer coloring" looks
like without a reskin. The palette gets richer because the failing colors were the washed-out
ones; fixing contrast and fixing "flat" turn out to be the same fix here.

**Nothing else in the type/stage palette changes** — `--type-agent`, `--type-output`,
`--type-augmented`, `--stage-*`, `--bad`/`--bad-bg` all already pass and are correctly tuned;
touching them would be scope creep with no accessibility or critique justification.

---

## 2. Controls — button-family sizing (the "not tiny" fix)

Every row below is a same-class value edit — no new classes, no markup change.

### 2a. `.icon-btn` (topbar: Undo/Redo/New/Duplicate/Delete/Tidy/Copy/Paste/Import/Export,
sheet buttons Cancel/Load/Done)

```css
.icon-btn{
  background:var(--surface-2);              /* was var(--surface) — stop disappearing into the topbar */
  border:1px solid var(--border);
  color:var(--text-dim);
  border-radius:6px;
  padding:9px 14px;                          /* was 6px 10px */
  font-size:.8rem;                           /* was .72rem */
  font-weight:600;
  min-height:34px;                           /* new — explicit target, was ~28px */
  line-height:1.2;                           /* new — predictable height across browsers */
  cursor:pointer;
  white-space:nowrap;
  transition: background-color .12s ease, border-color .12s ease, color .12s ease; /* new; respects the file's existing prefers-reduced-motion kill-switch */
}
.icon-btn:hover{ background:var(--border); color:var(--text); border-color:var(--accent); }
.icon-btn:active{ transform:translateY(1px); }              /* new — first :active state in the file */
.icon-btn.danger:hover{ background:var(--bad-bg); color:var(--bad); border-color:var(--bad); }
.icon-btn.primary{
  background:var(--accent); color:var(--accent-ink); border-color:var(--accent);
  font-weight:700;                            /* was 600 — the one filled button should read heavier than ghost buttons */
}
.icon-btn.primary:hover{ opacity:.9; }
.icon-btn:disabled{ opacity:.35; cursor:default; transform:none; }
```

Why the hover moved from `background:var(--surface-2)` to `background:var(--border)`: resting
state now occupies `--surface-2` (previously the hover color), so hover needs its own step —
reusing `--border` as a background (not just a line color) needed no new token and is already
proven readable: `--text` on `--border` computes to 11.9:1 (light) / 10.8:1 (dark).

Before → after, concretely: a topbar button goes from **~28px tall / 11.5px text / invisible
at rest** to **34px tall / 12.8px text / visibly a distinct control at rest**, with a real
pressed state for the first time.

### 2b. `.mode-toggle button` (in-node Subscription/API toggle)

```css
.mode-toggle button{
  flex:1; border:none; background:var(--surface-2); color:var(--text-dim);
  padding:9px 4px;                 /* was 5px 0 */
  font-size:.72rem;                /* was .68rem */
  min-height:32px;                 /* new */
  font-weight:600; text-transform:uppercase; letter-spacing:.04em; cursor:pointer;
  transition: background-color .12s ease, color .12s ease;
}
.mode-toggle button:not(.active):hover{ background:var(--border); color:var(--text); }  /* new — was no hover at all */
.mode-toggle button.active{ background:var(--accent); color:var(--accent-ink); font-weight:700; }  /* font-weight new */
.mode-toggle button:active{ transform:translateY(1px); }  /* new */
```

### 2c. `.view-toggle button` (Workflow / Tools — the app's top-level tab, deserves more
weight than an in-node toggle)

```css
.view-toggle button{
  padding:9px 18px;      /* was 5px 12px */
  font-size:.82rem;      /* was inherited .68rem from .mode-toggle button — explicit override */
  min-height:34px;       /* new — matches .icon-btn's topbar scale, not the smaller in-node one */
}
```

### 2d. `.human-toggle-btn`, `.add-field-btn` (the dashed "optional/creates something" family)

```css
.human-toggle-btn, .add-field-btn{
  padding:8px 10px;      /* was 6px 8px */
  font-size:.74rem;      /* was .72rem */
  min-height:32px;       /* new */
  transition: border-color .12s ease, color .12s ease, background-color .12s ease;
}
.human-toggle-btn:active, .add-field-btn:active{ transform:translateY(1px); }  /* new */
```
Resting `background:transparent` + dashed border is **kept as-is** — that's a deliberate,
already-working semantic (dashed = "this creates or toggles something optional"), not a
flatness bug. Only sizing and press-state change.

### 2e. Icon-only buttons

| Class | Before | After | Note |
|---|---|---|---|
| `.node-del` | 20×20px | 24×24px | meets WCAG 2.5.8 exactly |
| `.node-note-btn` | 20×20px | 24×24px | meets WCAG 2.5.8 exactly |
| `.kv-del` | 18×18px | 22×22px | practical ceiling inside a `.kv-field` row with 6px padding; documented shortfall, not silently ignored |
| `.tool-card-del` | 16×16px | 20×20px | **does not reach 24px** — the 220px `.stage-column` / dense `.tool-card` layout can't fit it without a card redesign. Deliberately deferred to a future stage-board layout pass, not this one. |

No SVG/glyph size changes needed — all four render a text glyph (`×`) or a fixed-size `<svg>`
already centered by flex; only the button box grows.

---

## 3. Coherence — one button system, not three

The fixes above already converge the three families onto shared language:

- **Resting-state separation**: `.icon-btn` now follows the pattern `.mode-toggle` already
  used correctly (`--surface-2` chip against a `--surface` parent). One rule, not two.
- **Hover**: every family now steps `--surface-2` → `--border` (or, for dashed buttons,
  `--border`-tinted border + `--accent`/`--type-gate` text) — the same one-step-darker
  logic everywhere.
- **Active/pressed**: `transform:translateY(1px)` on every clickable button class — first
  time this exists anywhere in the file, and it's one shared rule, not per-class tuning.
- **Focus-visible**: unchanged — `input:focus-visible, select:focus-visible,
  button:focus-visible{ outline:2px solid var(--accent); outline-offset:2px; }` already
  covers every class touched here with no edits needed. The `--accent` darkening in §1
  slightly *increases* the ring's contrast against `--surface`, a strict improvement, not a
  risk.
- **Primary vs ghost vs dashed vs danger vs icon-only** stays a five-way semantic system
  (filled/accent = the one primary action per group; bordered/neutral = default action;
  dashed/transparent = optional/creates something; bordered-turns-red-on-hover = destructive;
  borderless square = inline node chrome) — this pass doesn't add a sixth kind, it makes the
  five read consistently at rest, on hover, and on press.

### Supporting controls (lower priority, note only)

`.pipeline-select`, `.wf-name`, `.level-select` currently use `padding:6px 8px` — once the
topbar buttons sit at 34px, these will look a half-step shorter in the same row. **Should,
not must**: bump their vertical padding to `8px 9px` to keep the row's baseline level. Not
included as a required edit here — flag for `data` to eyeball once the button change lands,
since the actual visual delta depends on each control's font metrics.

---

## Deliberately left out (protecting the 30-second-legible constraint)

- **No per-type accent stripe on node cards.** Considered giving each node a
  `border-top: 3px solid var(--type-agent)` (etc.) to push type color into the chrome, not
  just the icon. Rejected: it would need a `data-type` attribute added in `renderNodes()`
  (a markup change, out of "CSS-only"), and more importantly it fights
  `.node.node-priciest{ border-color:var(--accent); }` — that rule's `border-color` shorthand
  would repaint the stripe back to accent on the one node where the type-color signal matters
  least to lose (the priciest node already has its own strong highlight). Not worth the
  cascade risk for a marginal gain — the node icon and cost chip already carry the type
  color.
- **No border-radius unification.** The file already has a coherent radius hierarchy by
  surface weight (pills for `.v-chip`, ~6–8px for buttons, 10–12px for cards) — nudging
  `.icon-btn` from 6px to match `.human-toggle-btn`'s 8px would be taste, not a finding.
  Left alone.
- **No replacement of `.icon-btn.primary:hover`'s `opacity:.9`.** Recomputed: at 90% opacity
  over the topbar's white background, the corrected accent still contrasts white text at
  ~4.67:1 — passes, if barely. Flagged here as a known tight margin rather than silently
  accepted; `data` can swap it for an explicit slightly-lighter accent shade later if it ever
  looks washed out in practice, but it isn't a failure today.
- **No new color tokens.** All four fixes are value edits to tokens that already exist in all
  three theme blocks. Nothing new was "genuinely needed."
- **No touch to `.field-input`/`.field-select`/`.kv-value`/`.runs-input`/`.rate-input`.** These
  are text-entry fields, not buttons — already reasonably sized (padding 6–7px, ~12.5px type)
  and not what "tiny buttons" was about. Read them per the brief, found no finding worth
  acting on.
- **Nothing from 03's cost-signal work is touched** — `.node-cost-chip`, `.cost-callout`,
  `.node-priciest`, `.s-row`/`.s-formula` are untouched by this spec; they inherit the
  corrected `--good`/`--type-gate`/`--type-tool` values automatically wherever they already
  reference those tokens, which only sharpens contrast, never changes their layout.

---

## Crawl-safe slice / what `data` builds

**All of it, in one pass** — unlike the earlier specs, everything here is a CSS value edit
inside the existing `<style>` block. There is no JS, no new markup, no document/schema
surface, and nothing that risks the node-internals focus rule (`AGENTS.md`'s continuous-typing
guard doesn't apply — no input's markup or listener is touched). If `data` wants to split it
for review purposes, do it in this order:

1. **§1 color token fixes** (4 lines) — fixes 4 real AA failures, ships first since it's the
   highest-value, lowest-risk change.
2. **§2 button/touch-target sizing** — the literal "buttons are tiny" fix.
3. **§3 coherence additions** (new hover/`:active` rules) — small, additive, no regressions
   possible since nothing currently has these states to conflict with.

## Report back for Kimmo

- The topbar buttons were reading flat because `.icon-btn`'s resting background was
  **literally the same token as the topbar itself** (`--surface` on `--surface`) — that's
  the real "tiny grey chip" cause, not just the ~28px height.
- Four color tokens fail WCAG AA in light theme only — `--accent`, `--good`, `--type-gate`,
  `--type-tool` — all in the 3.3–4.4:1 range against their paired backgrounds; dark theme was
  already tuned correctly (6.3–7.3:1 across the board). Fixed by darkening each by a few hex
  steps within its existing hue — no new colors, no reskin.
- `.tool-card-del` (16×16px) is the one control that can't reach the 24px WCAG target within
  this pass without a stage-board layout change — called out explicitly rather than silently
  left small.
