# 11 — Risk marks: four chips, both shells

> Owner: belle · Status: ready to build (crawl-safe) · Date: 2026-09-17
> Answers: `docs/design/decisions/26-risk-marks-per-step.md` §5 (the chip brief), §8.8, §9 items
> 1/2/7 (Kimmo's answers). Read that file's §2 before touching any copy below — this spec
> compresses it, it does not replace it as the source of the four judgment tests.
> Fits: `AGENTS.md` "Node rendering" / "Collapsed/expanded node cards" (decision 15/17 — a fact
> visible in one shell is visible in both), decision 15/17's discrete-vs-continuous split, the
> existing `mustStayHuman` toggle as the interaction precedent.

## 0. What this is, in one paragraph

`config.riskMarks` is an optional array of zero to four closed-vocabulary strings —
`money` / `customer-facing` / `irreversible` / `personal-data` — on `agent`, `augmented`, `tool`
and `gate` nodes only. Kimmo has decided (decision 26 §9.1) they render as **four independent
small chips, not one aggregated chip**. This spec is the visual and copy design for those four
chips: where they sit in both shells, how the four toggles work on the expanded card, and the
label/hint text. It touches no formula, no category, no finding — decision 26 §3.4 already ruled
that out, and this spec doesn't reopen it.

## 1. The trap, and how this spec avoids it

Decision 26 §5 flags colour as the danger: a red/amber ramp would be this file's first *ordinal*
palette and would contradict "four independent facts, not a threat gradient." This spec sidesteps
the trap structurally rather than trying to pick a "safe" set of four hues:

**All four marks render in exactly one, shared, neutral treatment. The marks are told apart by
label text, never by colour.** There is one new visual family (an outlined, square-cornered
badge — see §2), and every mark uses it identically. No mark is "more colourful" or "more
prominent" than another; two marks together look like two of the same kind of thing, not a
two-segment gradient.

This also solves requirement 2 (§5: *"which marks, not how many"*) more reliably than an icon
system would in a 30-second-legible tool — a reader has to learn icon-to-meaning mapping, but
reads a three-word label instantly. It costs some horizontal space; §5's own crowding worry
is addressed in §4 below by making the badges compact and giving them their own trailing
cluster in the pill row, not by trying to compress them into icons or a count.

## 2. Visual treatment — the new badge family

**New CSS class: `.tag-pill.tag-riskmark`** (extends the existing `.tag-pill` base — same flex/
padding/font-size baseline already used by the cost, count, people and must-stay-human pills —
so it drops into the existing `.pcard-tags` flow with no layout rework). Overrides:

```css
.tag-pill.tag-riskmark{
  border-radius:4px;              /* was 999px on the pill base — square-cornered, not a pill */
  background:transparent;
  border:1px solid var(--border);
  color:var(--text-dim);
  font-weight:600;                /* not 700 — must-stay-human is bold+filled, this isn't */
}
```

Why this reads as a *different kind of fact* from its neighbours, not a variant of any of them:

| | Cost / Count / People | Must-stay-human | Risk marks |
|---|---|---|---|
| Shape | filled pill, `border-radius:999px` | filled pill, `border-radius:999px` | **outlined, `border-radius:4px`** |
| Fill | `var(--surface-2)` solid | `var(--type-gate-bg)` solid, warm | **transparent** |
| Weight | 600 | 700 (bold) | 600 |
| Prefix | none | `✓ ` | none |
| Colour | neutral grey | warm amber (`--type-gate`) | **neutral grey, same as cost/count** |

The deliberate choice: risk marks are **not** warm/amber like must-stay-human (that would read as
a variant or intensifier of it — exactly what decision 26 §3.2 forbids implying), and they are
**not** given their own hue either (that reopens the severity trap one badge at a time — a
"customer-facing-coloured" chip next to an "irreversible-coloured" chip still reads as a mini
palette, just spread across four marks instead of one). Outline-vs-fill is a *shape* distinction,
which is categorical (present/absent, like `.pcard-desc:empty`), not ordinal.

**No new colour tokens are needed.** `var(--border)` and `var(--text-dim)` already exist and are
already used for low-emphasis chrome elsewhere in the file (e.g. `.pcard-eyebrow`). This also
means dark mode needs no new pair — both tokens already have dark-mode values.

**Optional, not required for the crawl slice:** a one-letter or short glyph prefix per mark
(`€` for money, etc.) if `data` wants a little more at-a-glance distinction once built and
viewed at actual card width. Not spec'd further here — if pursued, it must stay the same neutral
`--text-dim` colour on every mark (no per-mark hue), same "shape not colour" rule. The label text
alone is the requirement; a glyph is a nice-to-have `data` can skip.

## 3. Display labels (wire values stay exactly as decision 26 §6.4 fixed them)

| Wire value (fixed, cross-repo) | Display label | Why |
|---|---|---|
| `money` | **Money** | Matches the wire value; no ambiguity to solve |
| `customer-facing` | **Customer-facing** | Kept as one word-pair, not shortened — "External" was considered and rejected, it drops the "no colleague reads it first" nuance that's the whole point of the definition |
| `irreversible` | **Irreversible** | Matches the wire value |
| `personal-data` | **Personal data** | Space instead of hyphen for the display string only — the hyphen is a wire-format convention (matches `config.stage`'s kebab-case), not a reading convention |

Same precedent as `gate` → "Human actor" (`AGENTS.md`, Node types): wire value stable, display
string free. No further renaming is needed — none of the four mark names hit a clarity problem
the way `gate` did.

## 4. Placement — collapsed shell

Risk-mark chips join the existing `.pcard-tags` row (`pcardTagsHtml()`), as a **trailing cluster,
after must-stay-human**, separated from the priced-fact tags in front of it by a small visual
gap so the two groups don't blend:

```
[€42/sprint] [×0.5 / sprint] [2 people] [✓ Must stay human]  |  [Irreversible] [Customer-facing]
└──────────── priced facts, existing order, unchanged ─────┘  gap  └── risk marks, canonical order ──┘
```

- **Order within the group is always the canonical order** — `money`, `customer-facing`,
  `irreversible`, `personal-data` — regardless of the order the author toggled them in. This
  matches decision 26 §4.2's document-level canonical order and deliberately reuses it for
  display too: a fixed, always-identical order is one more small signal that this is *not* a
  ranking (a ranking would put the "worst" one first; a fixed alphabetical-ish order never does).
- **The gap** is a small `margin-left` on the first risk-mark chip when at least one priced tag
  precedes it (built in JS inside `pcardTagsHtml()`, same as the rest of that function — no new
  empty-state CSS needed, since an empty risk-mark set simply contributes nothing to the
  concatenated string, exactly like every other tag in that function today).
- **Zero marks: nothing renders.** No placeholder, no "0 risk marks", no empty slot — same
  `:empty` discipline the whole pill row already has. Expect this to be the common case (~80% of
  steps, decision 26 §7).
- **Two marks together (the shipped worked example — `prod-deploy`: `customer-facing` +
  `irreversible`; the on-call step: `personal-data` + `irreversible`)** is the case to check by
  eye once built: two roughly-100px-wide outlined badges plus whatever priced tags already exist,
  wrapping onto a second line inside `.pcard-tags` (which already wraps — `flex-wrap:wrap` is
  already set) rather than overflowing the 236px card. Wrapping is expected and fine; it is not a
  bug to fix.

## 5. Placement — expanded shell

Decision 17's rule: a fact visible collapsed must be visible expanded, and the write surface only
exists expanded. Two things live on the expanded card:

### 5.a Read: the chips again, same visual treatment

The same four-chip cluster (only the marks actually set — zero to four) renders once, near the
top of `.node-body`, directly under the cost chip / before the type-specific inputs — same
"facts about this step lead" ordering principle the cost chip already establishes (AGENTS.md:
"money leads inside the node too"). This is a read-only echo — the toggles below are the only
write surface, per §6.

If the set is empty, this line renders nothing (same `:empty` collapse as everywhere else in this
file) — there's no need for a placeholder row while the card is expanded and the toggle section
right below it already makes it obvious nothing is set.

### 5.b Write: the toggle section

A new labelled block appended to `nodeBodyHtml()` for `agent`, `augmented`, `tool` and `gate`
only — the same four types that can carry the field (decision 26 §1.3) — positioned **after**
the type's existing fields and, on `gate`/`augmented`, directly **below** the must-stay-human
toggle (kept as two visually separate blocks, not merged — see §5.c), **before** the footer tip:

```html
<div class="riskmarks-section">
  <div class="riskmarks-heading">What this step touches</div>
  <div class="riskmarks-toggles">
    <button type="button" class="riskmark-toggle" data-mark="money"
            aria-pressed="false" title="Moves, commits, prices or authorises money —
            not: this step is expensive to run.">Money</button>
    <button type="button" class="riskmark-toggle" data-mark="customer-facing"
            aria-pressed="false" title="Reaches someone outside the team with no
            colleague reading it first — not: it's about customers, done internally.">Customer-facing</button>
    <button type="button" class="riskmark-toggle" data-mark="irreversible"
            aria-pressed="false" title="Undoing it needs another system, another
            person, or it can't be undone at all — not: merely annoying to undo.">Irreversible</button>
    <button type="button" class="riskmark-toggle" data-mark="personal-data"
            aria-pressed="false" title="Reads, stores or transmits data about an
            identifiable person — not: a person merely performs this step.">Personal data</button>
  </div>
  <div class="node-tip-small">Facts about what this step touches, judged by you — not
    inferred from its type or cost, and separate from whether it must stay human.</div>
</div>
```

**Heading wording — "What this step touches", not "Risk marks".** The field's internal/wire
name can stay `riskMarks` (matches decision 26's own naming throughout, and "risk" alone isn't
on the banned-word list — only "risk level/score/severity/high/low/critical/safe/compliant/
unsafe" are banned). But the *card's* heading leads with hal's own framing from §1.2 — "properties
of what the step touches" — because it primes the right question (*what does this step touch?*)
rather than the wrong one (*how risky is this?*), before the author has even read a single
toggle. This is a deliberate, small piece of copy doing real work, not a synonym swap.

**Per-toggle hint text lives in the native `title` attribute**, not as four permanently-visible
paragraphs. With four toggles, printing all four hints inline would add real height to every
`agent`/`augmented`/`tool`/`gate` card whether or not anything is marked — the opposite of the
"only for what exists" discipline this file already keeps. A hover/focus tooltip keeps the
section to one compact row of four buttons at all times; the judgment test is still one hover
away, and keyboard users reach it the same way `title=""` already works on the truncated subtitle
elsewhere in this file (`AGENTS.md`/decision 17 precedent). Each tooltip is the compressed
definition + "not this" clause from decision 26 §2.1–§2.4 (see §7 below for the exact four
strings and how they were compressed).

### 5.c Kept as two separate blocks on gate/augmented, not merged

`gate` and `augmented` cards already have the must-stay-human toggle. The risk-marks toggle block
sits directly below it but is visually its own block — own heading, own hint line, a
`margin-top` gap and (optionally) a `1px` `--border` top rule between them if `data` finds them
reading as one control once built. This is not optional politeness: decision 26 §3 spends a whole
section keeping ambition (`mustStayHuman`) and assurance (`riskMarks`) conceptually separate, and
merging their write surfaces into one visual block would undo that the moment someone builds the
card, regardless of what the copy says. Two headings, two buttons-groups, never one.

## 6. Interaction — discrete toggle, same path as must-stay-human

Each of the four buttons is a **closed-vocabulary toggle**, not a text field, not a tag input —
clicking `data-mark="money"` can only ever add or remove the literal string `"money"` from
`n.config.riskMarks`. There is no way, anywhere in the UI, to type a fifth value.

Exact mutation path (mirrors `mustHumanToggleHtml()`'s handler, `~index.html:3299-3304`):

1. `pushUndo()` (same as the must-stay-human handler).
2. Toggle membership: if `"money"` is in `n.config.riskMarks`, remove it; else add it. If the
   resulting array is empty, **delete `n.config.riskMarks` entirely** (never store `[]` — decision
   26 §4.2, "an empty set is written as absence").
3. `renderNodes()` (full re-render — this is a discrete action, not continuous typing; no
   `updateNodeCostChips()` involvement, per decision 26 §5's constraint — nothing here is derived
   from a field that changes mid-keystroke).
4. `persist()`.

`aria-pressed` on each button mirrors membership, same as `must-human-toggle`'s
`aria-pressed="true"` pattern. Pressed-state styling: fill `var(--surface-2)`, border
`var(--text)`, text `var(--text)`, weight 700 — the same "outline → filled-neutral" state change
`must-human-toggle` uses (border-only → solid), but staying in the same neutral grey family
rather than switching to amber, so a pressed risk-mark toggle still never resembles a pressed
must-stay-human toggle.

```css
.riskmark-toggle{
  border:1px solid var(--border); background:transparent; color:var(--text-dim);
  border-radius:4px; padding:4px 9px; font-size:.72rem; font-weight:600; cursor:pointer;
}
.riskmark-toggle:hover{ border-color:var(--text-dim); color:var(--text); }
.riskmark-toggle[aria-pressed="true"]{
  border-color:var(--text); background:var(--surface-2); color:var(--text); font-weight:700;
}
```

No checkmark prefix on the pressed state (unlike must-stay-human's `✓ `) — the fill + border
change is enough, and adding the same `✓ ` glyph to a pressed risk-mark toggle would be the exact
"reads as a variant of must-stay-human" failure this spec is built to avoid.

## 7. The four hint strings (title attribute) — compressed from decision 26 §2, not paraphrased

Each pairs the definition with the single most important "not this" clause. Where §2 lists
several "not this" items, the one chosen is the one decision 26 itself calls out as the likeliest
misreading (explicitly for `money`, by inference for the other three — the one that names the
cheapest-to-make mistake).

| Mark | Hint (title="") |
|---|---|
| Money | *"Moves, commits, prices or authorises money — not: this step is expensive to run."* |
| Customer-facing | *"Reaches someone outside the team with no colleague reading it first — not: it's about customers, done internally."* |
| Irreversible | *"Undoing it needs another system, another person, or it can't be undone at all — not: merely annoying to undo."* |
| Personal data | *"Reads, stores or transmits data about an identifiable person — not: a person merely performs this step."* |

These are card-sized compressions of §2.1–§2.4's definition + test + "not this," per decision 26
§5's explicit instruction ("hint text compresses §2, it does not paraphrase it"). An author who
needs more than this should open `docs/design/decisions/26-risk-marks-per-step.md` §2 directly —
this card is not trying to replace that document, only to remind someone who already read it
once.

## 8. `legend` microcopy — UI-facing companion, not a duplicate

Decision 26 §4.4 already drafted the exported-document `legend` sentence (that text belongs to
`hal`/`data`, unchanged by this spec). The on-canvas equivalent — the one line shown in §5.b's
`.node-tip-small` — is intentionally shorter and reads as an instruction to the author in the
moment, not a document-legibility sentence for an offline reader:

> *"Facts about what this step touches, judged by you — not inferred from its type or cost, and
> separate from whether it must stay human."*

This keeps the two required clauses from decision 26 §4.4 (nothing is inferred; this is a
different question from automation/`mustStayHuman`) in one sentence, without repeating the
legend's fuller per-mark definitions — those live in the four tooltips (§7) and in decision 26
§2 itself, not duplicated a third time on the card.

## 9. Zero-marks and two-marks worked example, read back

**Ticket board and transitions (`tool`, unmarked):** collapsed pill row shows only its existing
stage chip in the header — no cost tag today (the existing tool cost-chip gap, unrelated to this
spec), and nothing at all from `.pcard-tags`. No change from today.

**Promote build to production (`tool`, `customer-facing` + `irreversible`):** collapsed pill row:
existing count tag (`×0.5 / sprint`, since it carries `perIteration`), a small gap, then
`[Irreversible]` `[Customer-facing]` in canonical order — two compact outlined badges, no colour,
wrapping to a second line if the card is narrow. Expanded: the same two badges echoed near the
top of the body, and below the existing fields, a "What this step touches" block with all four
toggle buttons, two of them (Irreversible, Customer-facing) shown pressed (filled, bold).

**On-call triage of production issues (`gate`, `personal-data` + `irreversible`, no
`mustStayHuman`):** collapsed: cost pill, count pill (if set), people pill (if >1), then the
gap, then `[Irreversible]` `[Personal data]`. Expanded: must-stay-human toggle block (unpressed,
since this baseline step doesn't mark it — a real instance of decision 26 §3's "marked, not
must-stay-human" cell), then, as its own block below, the risk-marks toggle section with
Irreversible and Personal data pressed. Reads as two separate, honest facts about the step —
never as "this step is riskier, so a human should stay."

## 10. Crawl-safe slice — all of it

Everything in this spec is one shippable slice, matching decision 26's own framing (additive
field, no format bump, no new formula):

- The `.tag-pill.tag-riskmark` badge style and its placement in `pcardTagsHtml()`'s existing
  trailing group (§2, §4).
- The read-only echo near the top of `.node-body` on the expanded card (§5.a).
- The four-toggle write section on `agent`/`augmented`/`tool`/`gate` cards, with the discrete
  toggle → undo → re-render → persist path (§5.b, §6).
- The four display labels, four tooltip strings, and the `.node-tip-small` line (§3, §7, §8).

Nothing here needs a schema version bump, a new `localStorage` key, or a new document field beyond
`config.riskMarks` itself (already specified by decision 26, not this document). `data` builds
straight from this spec plus decision 26 §1/§4 for the data-layer contract (validation,
serialization, `legend`).

## Smallest shippable slice I recommend

Ship it as one PR — the read-only chips (collapsed + expanded echo) and the write toggles are one
visual/interaction unit, same reasoning as decision 15/17's "don't ship half a card shape." The
Scrum baseline seed's two pre-marked steps (decision 26 §9 item 7) are the natural first thing to
look at once built — they're the two-simultaneous-marks case this spec designed for, not a
hypothetical.
