# 09 — Collapsed node cards (header + body)

> Owner: belle · Status: draft — revised after mockup review · Date: 2026-09-15
> Triggered by: Kimmo's screenshot of an expanded Human-actor (`gate`) node card, plus a
> follow-up note about the header row. Grounded in the actual `index.html` render path —
> `renderNodes()` → `nodeBodyHtml()` / `fieldsSectionHtml()` / `costInputsHtml()` /
> `mustHumanToggleHtml()` — not the AGENTS.md prose summary of it.

## 0. Direction change (2026-09-15, after mockup review)

Kimmo reviewed the first mockup and asked for the **collapsed card's visual structure** to
change to match a reference card from elsewhere: icon badge (solid color, rounded square) +
bold title header → thin divider → one-line description → a **wrapping row of tag pills**
(cost is one pill among several, not a uniquely-styled chip). This supersedes the collapsed
*layout* decisions below — not the reasoning that got us here. Concretely:

| Section | Status | Why |
|---|---|---|
| §1 Redundant text audit / copy trims | **Unaffected — still holds** | Copy-only, independent of card shape |
| §2 Header row redesign (hover-reveal note/delete, title truncation) | **Superseded for the collapsed state** — the collapsed header is now the icon-badge/title/chevron row in §2-revised, with no note/delete at all (see below). *Still holds for the expanded state* — expanded keeps the classic `.node-head` with hover-reveal note/delete and title truncation, since expanded content is out of scope for this direction change. | The reference card's collapsed header has no room or need for a note/delete strip — those actions live behind expand |
| §3 Collapsed default state / what stays visible per type | **Superseded — replaced by §3-revised below** | The "what's visible collapsed" answer is no longer "header chips" but "description line + tag pills"; the underlying per-type decisions (what data exists to show) carry over, just re-homed into the new structure |
| §4 Cost chip relocation into the header | **Superseded** | Cost is no longer a special always-in-header chip; it's one tag pill among several in the collapsed pill row (see §3-revised). Expanded still shows the classic `.node-cost-chip` at the top of the body — reverted to the pre-this-spec placement there, see §5 |
| §5 What's inside the expand | **Unaffected — still holds**, with one addition: the expanded card's header goes back to being the classic `.node-head` from today's build (icon, title, stage chip, hover-reveal note/delete), and the cost chip is back at the top of `.node-body` rather than the header — i.e. §4's relocation is reverted, since the header's job in the collapsed state is now done by the pill row instead | Simplicity: don't invent two different places cost can live (header vs. pill) depending on state; expanded already has an established slot for it in `.node-body` |
| §6 Compatibility checks (drag, stage bands, priciest highlight) | **Unaffected in principle**, only the CSS selectors named change (see §3-revised's implementation note) | The underlying mechanics (drag exclusions, lane math, outline-on-`.node`) don't care what's inside the card |
| §7 Copy before/after table | **Unaffected — still holds** | Independent of layout |
| §8 Crawl-safe slice | **Revised — see §8-revised** | The shippable slice is now "the pill-card collapsed state", not "header reflow + chip relocation" |

Read §1, §5 (as amended above), and §7 as-is. Read §2, §3, §4 as historical record of the first
exploration (also kept in the mockup's §6 "Superseded" section for visual comparison) — replaced
by §2-revised / §3-revised below.

## 1. Redundant text audit

Every priced node type currently explains the same fact in **two or three separate places**.
Concrete instances, by node type, with exact current strings from `index.html`:

| Node type | Where it repeats | Current strings |
|---|---|---|
| **Human actor (`gate`)** | field hint + footer tip say the same thing twice | `costNumRow` hint: *"The design pays this too — a human actor saves nothing."* / footer `.node-tip`: *"How long this takes by hand. A human actor pays it in the design too, so this step saves nothing."* |
| **Augmented** | field hint + footer tip overlap ("both ways"/"share this step") | `costNumRow` hint: *"The design pays the human share of this."* / footer `.node-tip`: *"A person and AI share this step. It costs both ways — the model, plus the human share of the by-hand time."* |
| **Augmented** | must-stay-human hint is *not* redundant (unique info about the ladder) — keep it | `mustHumanToggleHtml` hint: *"A person and AI share this step — the ladder won't suggest lowering the human share or moving it to a full agent."* |
| **Agent / Tool** | field hint + footer tip both describe the same minutes field from opposite framing | `costNumRow` hint: *"What this step would save if automated."* / footer tip (agent): *"Subscription or API — see Subscriptions in the panel…"* (tool): *"Deterministic call — no model cost. Watch rate limits and auth scope instead."* — agent/tool footers are actually *not* redundant with their hint (different facts), so leave those two alone. |

**Rule going forward: one fact, one sentence, one location.** Concretely:

- **Remove the per-field `cost-hint` span entirely** from `costNumRow()`'s minutes row for
  `gate` and `augmented` (the two cases where it duplicates the footer `.node-tip`). Keep the
  footer tip as the single explanation, trimmed to one clause:
  - Human actor footer tip → **"By-hand time. A human actor pays it in the design too — this
    step never saves money, only the ladder (Analysis) can shorten it."** (one sentence, states
    the fact and where to act on it, replacing two overlapping sentences with one).
  - Augmented footer tip → **"Costs both ways: the model, plus the human share of by-hand
    time."** (drop "A person and AI share this step" — that's already conveyed by the type name,
    the chip's `↳ human N% + AI` split, and the Must-stay-human hint right above it).
- **Leave agent/tool hints and footers alone** — they don't currently repeat each other.
- This is copy-only and free-standing from the collapse work below; `data` can ship it
  independently of the layout change if useful as a smaller first PR.

This is not an onboarding-text purge (AGENTS.md's "no onboarding" non-goal is about product
chrome, not domain facts) — each surviving sentence states something the number alone doesn't
(*why* a gate step can't save money, *why* augmented costs twice). The cut is specifically the
second copy of the same sentence, not explanation as a category.

## 2. Header row redesign — superseded, see §0 and §2-revised

*(Kept verbatim below as historical record; applies to the **expanded** state only now.)*

**Current header**, left to right, in a 236px-wide card: type icon (22px) · stage chip
(0–~46px, only when tagged) · title `<input>` (flex:1) · note/reasoning button (24px) · delete
button (24px). With a stage chip present this is five elements competing for ~180px of usable
width after icon/buttons — the title routinely has under 100px, which is why "Kimmo reviews
&..." truncates mid-word in the screenshot.

**Redesign — two things change, applies to the expanded card's header:**

**a. Only two controls stay permanently in the header row:** the type icon and the title. The
stage chip stays (it's load-bearing — it's the *only* place `config.stage` is visible at a
glance, per AGENTS.md's canvas-stage-bands section) but renders **after** the title, not
between icon and title, so a long title doesn't get squeezed by a chip on both sides.

**b. Note (reasoning) and delete move to a hover/focus-reveal action strip**, not permanent
header occupants:
- Default (not hovered, not focused): header shows icon → title → stage chip only. Nothing else.
- On `:hover` or `:focus-within` of `.node-head`: a small right-aligned strip fades in
  (`opacity 0→1`, ~120ms, no layout shift — position `absolute`, `right:6px`, over the tail of
  the title, matching the `.node-note-btn.has-note` dot pattern already in the CSS for
  "has content" signaling) containing the existing note button and delete button, unchanged in
  behavior. Keyboard users get the same reveal via `:focus-within` so tab order still reaches
  both buttons — don't gate this behind mouse-only `:hover`.
- Rationale: deleting or opening reasoning notes are real actions worth keeping one hover away,
  but they don't need runway on the 90%-of-the-time collapsed, unhovered card. This is the same
  trade the note-dot indicator already makes (show state passively, put the action behind
  intent).
- **Does not change** which DOM elements exist or their `data-role` — only their CSS visibility
  and stacking, so `data` doesn't need to touch the event-binding code in `renderNodes()`
  (`el.querySelector(".node-del")`, `el.querySelector('[data-role="note-toggle"]')` keep working
  as-is), and the existing exclusion in the drag `mousedown` handler
  (`e.target.closest(".node-del")` / `.node-note-btn`) still applies unchanged.

**c. Title truncation:** `.node-title` gets `text-overflow: ellipsis; overflow: hidden;
white-space: nowrap` when **not** focused (so a long title reads as "Kimmo reviews &…" cleanly
instead of clipping an arbitrary character mid-word), and reverts to normal (caret visible, no
truncation) on focus/click so editing the full string is unaffected — this is a pure CSS state,
not a data or continuous-typing change. Add a native `title="…"` attribute mirroring the value
so hovering an unfocused truncated title shows the full text as a tooltip (cheap, no JS beyond
setting the attribute alongside `value` wherever the title `<input>` is built and updated). This
one still applies to **both** collapsed and expanded titles — the pill card's collapsed title
(§2-revised) also truncates + tooltips the same way.

**d. (Superseded)** The chevron mechanism described here for the header is superseded by
§3-revised's placement (top-right of the pill card's collapsed header, and top-right of the
expanded `.node-head`) — same idea, same always-visible-when-expanded rule, just drawn as part
of the new shell rather than sharing the hover-reveal strip.

## 2-revised. Collapsed header — icon badge + title (supersedes §2 for the collapsed state)

**Reference:** a rounded, solid-color icon badge (~40px, brand-color fill, white glyph) at
top-left, a bold single-line title beside it, a thin divider under the header, a one-line
muted description below the divider, then a wrapping row of tag pills. See the mockup's §4/§5
for the built version.

**Markup shape** (`data`'s call on exact class names; this is the shape, not gospel HTML):

```
.pcard                                  (was .node)
  .pcard-collapsed                      (shown when collapsed)
    .pcard-collapsed-head               (click target: expands on click, per §3-revised)
      .pcard-icon-badge.badge-{type}    (40px, solid var(--type-{type}) fill, white glyph)
      .pcard-title                      (bold, truncated + title="" tooltip, per §2c above)
      .pcard-chevron                    (expand control, top-right)
    .pcard-divider                      (1px border-top, absent... no — always present when
                                          collapsed, see below)
    .pcard-desc                         (one line, muted, truncated — absent entirely, divider
                                          included, when there's nothing to show, see §3-revised)
    .pcard-tags                         (wrapping flex row of .tag-pill; absent entirely, no
                                          padding, when there are zero tags for this node)
  .pcard-expanded                       (shown when expanded — the classic .node-head + .node-body
                                          from today's build, unchanged per §5)
```

**Note (2026-09-15b):** the header structure described here (single-row icon+title) is itself
superseded by §9's two-row eyebrow/subtitle header, which is the final, locked shape — see §9
below. This section stays as historical record of the intermediate step; `data` should build
from §9, not from this section's single-row header.

**Icon badge color:** reuse `var(--type-{type})` as a solid background (today it's used as
`color` on an outline glyph inside a neutral `--surface-2` square; here it becomes the fill,
with the glyph itself drawn in white/`--accent-ink`) — same palette, inverted treatment, so
existing type colors (agent purple, gate amber, augmented mauve, tool teal, trigger green,
output pink) still do the same "which kind of step is this" job at a glance. **New token
needed:** `--type-trigger` / `--type-trigger-bg` don't exist yet (trigger nodes currently render
with a neutral icon, no dedicated color) — `data` should pick a value consistent with the
existing type-color set if trigger gets an icon badge; the mockup uses a placeholder green
(`#3A6E4F` light / adjust for dark). Not required if Kimmo prefers trigger/output badges to
stay neutral gray instead of gaining a new color — flag for a quick decision, not a blocker.

**Chevron placement:** top-right of the collapsed header (not tucked into a hover-only strip —
Kimmo's reference doesn't have one, and the collapsed card has no other controls competing for
that space now that note/delete only exist in the expanded state). Clicking **anywhere on the
collapsed header** (not just the chevron) also expands, per the coordinator's instruction to
keep "click the card, or an explicit control" both working — the chevron is the explicit,
always-discoverable affordance; the larger click target is a convenience, not a replacement.

## 3. Collapsed default state — superseded, see §3-revised

*(Kept verbatim below as historical record — describes the first, chip-in-header exploration.)*

**Mechanism:** a chevron (▸ collapsed / ▾ expanded, reusing the existing 24px icon-button
sizing/hover treatment as `.node-note-btn`) sits at the header's far right. Clicking it toggles
`.node-body`'s visibility for that card only. This is a **discrete UI toggle**, not a
continuous-typing field (per AGENTS.md's node-internals rule) — it's exactly the same shape as
the existing mode-toggle buttons, so the rule doesn't add new constraints here, but it does mean
`data` should *not* implement it by re-running `renderNodes()` on every click (that would be
correct but wasteful and would blur the "which mutations trigger a full rebuild" line the file
already keeps clean). Recommended implementation shape for `data`: toggle a `.node-collapsed`
class directly on the card's own `<div class="node">` (same pattern already used for
`.dragging`), and keep the collapsed/expanded flag in a module-level, **non-persisted** map
keyed by node id (parallel to `laneBounds` — session-only derived state, not stored on
`n.config` and never exported), so a later `renderNodes()` call (from an unrelated edit) can
re-apply the same class without a full re-think. **Collapse state is not part of the pipeline
document** — it's a viewing preference, and AGENTS.md's document-legibility goal is about the
*data* a reader without the UI needs, not the UI's own scroll/fold state. `.node-collapsed
.node-body{ display:none; }` is the entire CSS mechanism.

**Default on load:** every node starts **collapsed**. This is the direct answer to "canvas
gives a better overview at a glance" — a 10-node SDLC pipeline currently renders as ten
150–250px-tall cards; collapsed, each card is header-height only (~40px), so the whole flow is
visible without scrolling. *(This default still holds under §3-revised — it's the mechanism and
what-fills-the-header that changed, not this decision.)*

**Exception — newly created nodes expand automatically.** *(Still holds — see §3-revised.)*

**What stays visible collapsed, per type (superseded table — retained for the record):**

| Type | Collapsed header shows | Notes |
|---|---|---|
| **Trigger** | icon, title | No cost, no stage-relevant chip pattern beyond the standard stage chip. Never has a cost chip (trigger carries no `manualMinutes`). |
| **Output** | icon, title | Same as trigger. |
| **Tool** | icon, title, stage chip | No `.node-cost-chip` today even though tools carry `manualMinutes`-based cost — see the open note below; not required for this spec's crawl slice. |
| **Agent** | icon, title, stage chip, **cost chip** | Cost chip moves from being the first child of `.node-body` (hidden when collapsed) to living **in the header**, after the stage chip — see §4. |
| **Human actor (`gate`)** | icon, title, stage chip, **cost chip**, small **"must stay human" badge** if `config.mustStayHuman` is true | The badge is a tiny static glyph — collapsed, it's not interactive; expand to actually toggle it. |
| **Augmented** | icon, title, stage chip, **cost chip**, same must-stay-human badge if set | Cost chip text is already the informative one. |

**Open note for `data` (still applies, unaffected by the direction change):** tools carry
`manualMinutes` and are priced (`nodeManualCost()`/design-cost math includes them), but
`nodeBodyHtml()` never calls `nodeCostChipHtml()` for `type === "tool"` — so a tool with 20
minutes by hand shows no cost chip today, expanded or collapsed. That's a pre-existing gap in
the "money leads" principle, not something this spec introduces; carried into §3-revised as "no
cost tag for Tool, flagged only." Worth a follow-up spec if Kimmo confirms it matters; not
blocking this one.

## 3-revised. Collapsed content — description line + tag pills, per type

Replaces the table above. Two questions, answered per type: **(a)** what's the one-line
description (§3-revised-a), **(b)** what tags/pills show (§3-revised-b). Both mirror the
mockup's §2/§3 decision tables — reproduced here as the spec of record.

**Note (2026-09-15b):** the one-line description here (§3-revised-a) is superseded by §9.3's
2-line clamp — same derivation, more room to wrap. §3-revised-b (tag pills) is unaffected and
carries forward unchanged (confirmed again in §9.4).

### 3-revised-a. One-line description, per type

No existing single-sentence description field exists in the schema — every choice below is
**derived from data already on the node**, never a new field to add or fill in (consistent with
AGENTS.md's "no onboarding, no product furniture for its own sake" — this is reusing an
existing fact, not asking the user for a new one).

| Type | Description source | Example | New field needed? |
|---|---|---|---|
| Agent | `config.model` | "Claude — Sonnet-class" | **No** — already stored; happens to match the reference image's own example almost verbatim |
| Augmented | `config.model` | "Claude — Sonnet-class" | **No** — same field as agent |
| Human actor (`gate`) | `config.fields[0].value` (the seeded "Task description" field) | "Reads the AI draft, checks tone and facts, approves or sends back" | **No** |
| Tool | `config.fields[0].value` (the seeded "Connector / note" field) | "Slack webhook, #content-review channel" | **No** |
| Trigger | — | *(none — omit the line entirely)* | No — nothing to derive; don't fabricate a placeholder |
| Output | — | *(none)* | No — same as Trigger |

**Fallback rule:** if a gate/tool's first field has been renamed, deleted, or is empty, fall back
to "omit the description line" (same `:empty{ display:none }` treatment stage chips already use)
rather than showing a different field, a placeholder string, or an index-1 field instead —
"best available first-class fact if present, otherwise nothing," never a guess.

**Implementation note for `data`:** reading `config.fields[0]` by array position is coupling the
description to seed order (`addNode()`'s `fields:[{label:"Task description",...}]` for gate,
`fields:[{label:"Connector / note",...}]` for tool) rather than to the field's label. That's
intentional for crawl (no schema field named "description" to add), but it does mean a user who
reorders or renames that first field changes what shows as the description without necessarily
meaning to. Acceptable trade for a v1 — and **now confirmed final, not just a placeholder
answer**: per §9.3, Kimmo has confirmed the description stays derived, no `config.description`
field is being added.

### 3-revised-b. Tags/pills shown collapsed, per type

Mode (Subscription vs. API) is **not** a separate pill — `nodeCostChipText()` already encodes
it in the cost text itself ("On subscription" / "API €X/mo" / "€42 · 50% human + AI"), and a
standalone "Mode: API" pill would just repeat that fact, which §1's "one fact, one sentence"
rule already argues against for this exact reason. Everything the expanded card holds beyond
these facts (model picker, minutes input, human-share %, free-text fields) stays hidden until
expanded, unchanged.

| Type | Tags shown collapsed | Not shown collapsed |
|---|---|---|
| Agent | Stage (if set) · Cost (mode-aware text, `nodeCostChipText()` verbatim) | Model picker, minutes input, free-text fields |
| Augmented | Stage (if set) · Cost (mode-aware text) · Must-stay-human (if set) | Model picker, human-share %, minutes input, free-text fields |
| Human actor (`gate`) | Stage (if set) · Cost · Must-stay-human (if set) | Minutes input, free-text fields |
| Tool | Stage (if set) only | Minutes input, free-text fields, **and cost** — see the carried-over open note in §3 above |
| Trigger / Output | Stage (if set) only — usually zero tags | Free-text fields |

**Tag styling — one deliberate deviation from the literal reference:** the reference's tags are
uniformly neutral gray pills. The **stage** tag keeps its existing stage color
(`--stage-{id}`/`--stage-{id}-bg`) instead of going fully neutral, because AGENTS.md calls the
stage chip out as *the only place `config.stage` is visible at a glance* — flattening it to gray
for the sake of matching the reference image exactly would cost real information scent for a
single card style's internal consistency. Cost and must-stay-human tags **are** neutral/gray
(cost) or a light warm accent reusing `--type-gate`/`--type-gate-bg` (must-stay-human, same
color the existing `.must-human-toggle[aria-pressed="true"]` already uses) per the reference.
Flag this deviation explicitly to Kimmo when handing off — it's a two-line CSS change either way
if he'd rather have full neutral pills.

**"Zero tags" and "zero description" are both first-class empty states**, not errors: Trigger
and Output nodes with no stage set render with just the icon-badge header and nothing below the
title — no divider floating over nothing, no empty tag row taking up padding (`.pcard-divider`
is part of the collapsed shell regardless; `.pcard-desc:empty` and `.pcard-tags:empty` collapse
to zero height/padding via `:empty` selectors, per the mockup's CSS).

**Default collapsed, new-node exception:** unchanged from §3 above — every node starts
collapsed on load; a freshly added node (via the palette) expands automatically since it has
nothing yet worth summarizing in a description/tag row.

## 4. Cost chip relocation into the header — superseded, see §0 and §5

*(Kept verbatim below as historical record.)*

`nodeCostChipHtml()` is currently the first element `nodeBodyHtml()` returns for `agent`,
`augmented`, and `gate` — i.e., it's the first thing rendered *inside* `.node-body`, which means
it disappears when `.node-body` is hidden by `.node-collapsed`. Move it out of `nodeBodyHtml()`
and into the header markup `renderNodes()` builds directly (same line that already builds
`nodeIconHtml(n) + nodeStageChipHtml(n) + …`), placed **after** the stage chip and **before**
the title, or after the title if that reads better once built — `data`'s call on the 2px-level
placement, the constraint is: **outside `.node-body`, always rendered regardless of collapse
state.** `updateNodeCostChips()` (the continuous-typing live-patch function named in AGENTS.md)
needs its `el.querySelector(".node-cost-chip")` to still resolve — it will, since it's a
class-based query, not a body-scoped one; no change needed there beyond confirming the selector
doesn't accidentally assume it's inside `.node-body`. `.node-priciest`'s `outline` targets the
whole `.node` div already (`.node.node-priciest{ border-color; outline; }`), so it keeps working
identically whether the chip that "justifies" the highlight is in the header or the body — the
highlight is a property of the card, not the chip.

**Why superseded:** this move existed to keep the cost visible while collapsed, before the
collapsed state had any content of its own. Now that collapsed content is the pill row
(§3-revised-b), the cost pill does that job instead, and the expanded card's cost chip can stay
exactly where it already lives today — first child of `.node-body` — with no header relocation
needed at all. `nodeCostChipHtml()` and `updateNodeCostChips()` need **no changes** under the
revised direction; only `nodeCostChipText()`'s return value needs to be reused for the pill's
text (same function, two call sites, per §5).

## 5. What's inside the expand, per type (unchanged content, trimmed copy)

Everything currently in `nodeBodyHtml()` stays exactly where it is *functionally* — same
inputs, same fields, same toggle — just: (a) the redundant hint/footer text is trimmed per §1,
and (b) **the header wrapping it changes shell** (from a bare `.node` to `.pcard.is-expanded
.pcard-expanded`, per §2-revised's markup shape) but its own internals — icon, title, stage
chip, hover-reveal note/delete, and the cost chip at the top of `.node-body` — are the *same*
classic `.node-head`/`.node-body` treatment shipped today, unmoved. So expanded, a `gate` card
reads: cost chip → minutes input (no inline hint) → Must-stay-human toggle (its hint stays, it's
unique info) → free-text fields (Task description / Typical role, unchanged, including
`+ Add field`) → one trimmed footer tip. That's a net removal of one full paragraph and one hint
span from the screenshot's card, with nothing else touched — the collapsed-state redesign in
§2-revised/§3-revised doesn't reach into this at all.

**One net-new element in the expanded header vs. today:** the chevron (▴ collapse), top-right,
always visible while expanded — same "always a visible way back to collapsed" rule as the
original spec's §2d, just drawn without the hover-reveal strip it used to share with note/delete.

**Note (2026-09-15b):** the expanded header's internal layout (icon/title/stage chip row) is
superseded by §9.5, which specifies the same two-row eyebrow/subtitle split for the expanded
state too, not just collapsed.

## 6. Interaction with existing behaviors — explicit compatibility check

- **Header drag.** The drag `mousedown` handler already excludes `.node-title`, `.node-del`,
  `.node-note-btn` from starting a drag. Add the new chevron button
  (`.pcard-chevron` in the revised markup) to that same exclusion list — otherwise clicking to
  expand a collapsed card, or collapse an expanded one, would also start a drag. On the
  **collapsed** card, also exclude `.pcard-collapsed-head` itself from starting a drag *only when
  the click target is the chevron or the head's own click-to-expand zone is what fired* — in
  practice this likely means: dragging still works by mousedown-and-move on the collapsed header,
  while a plain click-without-move (no `mousemove` past the drag threshold) is what triggers
  expand. `data` already has this exact pattern to copy: the existing drag handler tells a real
  drag from a click by movement distance, not by a separate DOM zone, for `.node-title` today.
  No other change to the drag mechanics; dragging a **collapsed** card works identically to
  today (position is independent of expand/collapse, exactly as it's independent of any other
  body content).
- **Stage-band drop-to-tag gesture.** Unaffected — reads/writes `n.x`, `n.y`, `NODE_W`,
  `config.stage`, none of which change with collapse. `NODE_W` (236px) stays the card's fixed
  width in both states; only height changes (collapsed pill header vs. header+body). One thing
  to verify empirically once built: the collapsed pill card's header is taller (~90–110px with
  description + tag row) than the original chip-in-header exploration's collapsed height
  (~40px) — still a large improvement over today's 150–250px expanded cards, but worth confirming
  Kimmo is fine with that height once he sees the built version, since it's less dramatic than
  the first mockup's "header-height only" pitch.
- **`.node-priciest` highlight.** Unaffected — it's an outline on the outer card
  (`.pcard`/`.node` depending on state), independent of where the cost text renders.
- **`.node-stage-chip` / stage tag.** Unaffected in logic (still driven by `config.stage`, still
  absent when unset); rendered as `.tag-pill.tag-stage` when collapsed, `.node-stage-chip` when
  expanded — two class names, same underlying data and color tokens.
- **Continuous-typing vs. discrete-action split.** No continuous-typing field changes location
  or listener — minutes inputs, human-share %, model select, field label/value inputs all stay
  exactly where `nodeBodyHtml()`/`fieldsSectionHtml()` put them, inside `.node-body`, un-rebuilt
  by expand/collapse (collapse is a CSS/DOM-visibility toggle, so it never touches these
  listeners or their focus state). The collapse toggle itself is a discrete action, and is the
  only new one added — same shape as the mode-toggle and Must-stay-human buttons already in the
  file.
- **Inspector panel (`renderInspector()`).** Out of scope, confirmed in the original Scope check
  — no changes.

## 7. Copy — before/after summary table

| Location | Before | After |
|---|---|---|
| Gate minutes field hint | "The design pays this too — a human actor saves nothing." | *(removed — redundant with footer)* |
| Gate footer tip | "How long this takes by hand. A human actor pays it in the design too, so this step saves nothing." | "By-hand time. A human actor pays it in the design too — this step never saves money, only the ladder (Analysis) can shorten it." |
| Augmented minutes field hint | "The design pays the human share of this." | *(removed — redundant with footer)* |
| Augmented footer tip | "A person and AI share this step. It costs both ways — the model, plus the human share of the by-hand time." | "Costs both ways: the model, plus the human share of by-hand time." |
| Augmented must-stay-human hint | "A person and AI share this step — the ladder won't suggest lowering the human share or moving it to a full agent." | *(unchanged — unique info)* |
| Agent / Tool hints and footers | (existing) | *(unchanged)* |

## 8. Crawl-safe slice vs. walk — revised

**Crawl-safe — build now, no schema/document changes, no backend:**
- Collapsed pill card (§2-revised/§3-revised): icon badge, bold title, divider, one-line
  description (derived from `config.model` or `config.fields[0].value`, per §3-revised-a),
  wrapping tag-pill row (stage/cost/must-stay-human per §3-revised-b). Pure CSS + markup change,
  reusing `nodeCostChipText()`'s existing return value for the cost pill's text — no new cost
  logic. **Superseded by §9's two-row header** — build from §9, this remains historical record.
- Expanded card (§5): unchanged content, cost chip back at the top of `.node-body` (i.e. §4's
  header relocation from the first exploration is **not** built — simpler, and no longer needed).
- Collapse/expand mechanic: DOM-visibility toggle (swap which of `.pcard-collapsed` /
  `.pcard-expanded` is shown, or a `.is-expanded` class per the mockup) + a session-only,
  non-persisted map of node id → expanded/collapsed, new-node-expands-by-default rule — same
  state-management shape as the first exploration, just driving different markup.
- Copy trims (§1/§7) — text-only, shippable independently.
- Must-stay-human tag pill.
- **New:** a `--type-trigger`/`--type-trigger-bg` color pair, if Kimmo confirms trigger/output
  should get a colored icon badge rather than staying neutral gray (flagged in §2-revised, not
  decided).

**Not needed even at walk — unchanged from the original spec:**
- No persistence of collapse state in the pipeline document or `localStorage`.
- The tool-card cost-chip gap is flagged, not spec'd — needs its own decision before any
  copy/layout work addresses it.
- No new `config.description` field — the derived description (§3-revised-a) is the crawl
  answer; confirmed final by §9.3, not merely a placeholder pending Kimmo's confirmation.

## Smallest shippable slice I recommend

**Superseded by §9.7** — the two-row eyebrow/subtitle header plus the 2-line description clamp is
now the locked, final shape to build. What follows was the recommendation for the intermediate
single-row pill-card state; kept for the record, not the build target.

**Ship §2-revised + §3-revised together** (the pill-card collapsed state) — they're one visual
unit and the whole point of the direction change; shipping the icon badge without the
description/tags, or vice versa, doesn't read as "the reference card" and would need a second
pass anyway. Ship §1's copy trims separately, before or after — independent and lower-risk, same
recommendation as before. §5's reversion (cost chip back in `.node-body`, not the header) rides
along with §2-revised/§3-revised since it's the same PR's expanded-state counterpart, not
separable work.

---

## 9. Direction change (2026-09-15b): fixed type-name header + editable subtitle + 2-line description

> Grounded in `docs/design/decisions/15-collapsed-node-cards-shipped.md` (what actually shipped
> from §2-revised/§3-revised above) and the live `index.html`, not just the spec prose. Mockup:
> see section 7 of `09-collapsed-node-cards-mockup.html`.
>
> **Status: LOCKED (2026-09-15).** Both open questions below have been resolved by Kimmo. This
> is the final spec — `data` should build from this section (plus §1/§5/§7 as amended), not from
> §2-revised/§3-revised, which this section supersedes for header layout.

### 9.0 Resolved — Kimmo's answers (was: open questions needing sign-off)

Both forks flagged in the previous draft of this section are now decided:

1. **Header emphasis — RESOLVED, swapped.** Kimmo's answer: his own step title is the visually
   **bold, dominant** line; the fixed type label (`AGENT`/`HUMAN ACTOR`/`TRIGGER`/etc.) is
   **small and muted**. This is the *opposite* of what the first pass of this section specced
   and what the mockup originally built (which had the type name bold-primary and the title
   muted-secondary) — that was a mistake in the initial reading of "fixed text on top, editable
   subtitle under it": "on top" described position, not emphasis, and I over-literally applied
   title/subtitle typographic convention (titles usually outrank subtitles) instead of asking
   which one Kimmo actually wanted to stand out. Corrected in §9.2 and in the mockup's section 7:
   **row 1 = icon + small muted type-label eyebrow (+ stage chip); row 2 = the editable title,
   bold/dominant.**
2. **Description source — RESOLVED, confirmed derived, no new field.** Kimmo confirmed: the
   2-line description stays fully derived (`nodeDescText()` — `config.model` for agent/augmented,
   `config.fields[0].value` for gate/tool, omitted for trigger/output), just given a taller
   `line-clamp: 2` instead of 1 line. **No `config.description` field is being added.** This was
   my recommended default in the previous draft (§9.3's original text), and it's now locked, not
   provisional — no schema, export, or `validatePipeline` change of any kind.

Everything else in this section (§9.1 same-field subtitle, §9.4 tag-pill row unchanged, §9.5
applies to both collapsed and expanded) was already decided with rationale and is unaffected by
either resolution above.

### 9.1 Is the "editable subtitle" a new field, or `n.title` relocated?

**Decision: the same `n.title` field, relocated and restyled. Not a new field.**

`n.title` is load-bearing well beyond the card header — it's what `pipelineDoc()` exports per
node, what `validatePipeline()` reads back in, what Analysis's ledger rows and findings sentences
name the step by (`escapeHtml(n.title)` throughout `renderAnalysis()`/`buildLedgerRows()`), what
the note sheet's subtitle shows (`TYPE_LABEL[n.type] + " · " + n.title`), and what a document
reader with no UI would use to identify a step (AGENTS.md's document-legibility goal). Introducing
a second, genuinely new "subtitle" field distinct from `n.title` would mean: which one exports?
Which one does Analysis quote? Which one does a bare-JSON reader trust? That's real schema
surface for no benefit — Kimmo's own framing ("Under that add space for editable subtitle")
describes *where it renders*, not a new fact about the node. So: same field, same input element,
same `input` listener and live-patch behavior already shipped (per decision 15's "title `input`
listener now also sets `.pcard-title`'s `textContent`/`title`") — only its position and type
styling change (moves from the header's single row to a second row, and — per the resolved
emphasis swap in §9.0/§9.2 — is now the **bold, dominant** line, not muted).

### 9.2 Header structure: two-row fixed header, emphasis swapped per Kimmo's decision

**Decision: this is a genuine structural change to the header — a second row, not a re-skin of
the first. Emphasis is locked: title bold/dominant, type label small/muted.**

Today's shipped collapsed header (`.pcard-collapsed-head`) is one row: icon badge + `n.title`
(bold, editable-when-expanded) + chevron. This becomes **two rows**:

- **Row 1 (fixed, never editable):** icon badge (unchanged — same `.pcard-icon-badge.badge-{type}`
  treatment shipped in decision 15, no change to its color/size/shape) + the node's **type name**
  from `TYPE_LABEL` (`"Human actor"`, `"Agent task"`, `"Augmented"`, `"Tool call"`, `"Trigger"`,
  `"Output"` — the exact strings already defined in `index.html`'s `TYPE_LABEL` map, not a new
  vocabulary), styled as a **small, muted** uppercase eyebrow caption (per the mockup:
  `.pcard-eyebrow`, ~0.62rem, `font-weight:600`, `letter-spacing:.06em`, `color:var(--text-dim)`
  — muted, **not** colored per type any more; the icon badge already carries the per-type color,
  so the eyebrow text doesn't need to repeat it). No input, no edit affordance, ever — this row
  is derived purely from `n.type`, which the user picks once at node-creation time and can't
  otherwise change.
- **Row 2 (editable):** `n.title`, indented to align under the eyebrow text (past the icon badge),
  full card width, styled **bold and primary** (`.pcard-subtitle` / `.pcard-subtitle-input`,
  ~0.92rem, `font-weight:700`, `color:var(--text)`) — same truncation + `title=""` tooltip rule as
  today's `.pcard-title` (spec §2c). This is the line that actually distinguishes one card from
  another on a canvas full of, say, Agent cards, so it carries the visual weight; the type label
  above it is context, read second.

**Where the stage chip goes:** today's shipped behavior has no stage chip in the collapsed
header at all (it lives only in the tag-pill row, per §3-revised-b — deliberately, to avoid
showing stage twice). That's **unchanged** for the collapsed state. But the **expanded** header
(today: icon, `TYPE_LABEL` is implicit via icon color only, title, stage chip after title, per
§2a) needs the stage chip to go somewhere once the title moves to its own row 2. I'm placing it
in **row 1, after the eyebrow, before the hover-reveal note/delete strip** — freeing row 2 to be
the subtitle input at full width with nothing squeezing it. This is a net improvement on the
original squeeze problem §2 was written to solve (title had "under 100px" of room); now title/
subtitle has the entire row to itself. Flag: this is a placement `data` and I are both inferring,
not something Kimmo specified — call out if he'd rather the stage chip stay pinned to the
subtitle row instead.

**Chevron:** unchanged position (top-right, spanning both header rows — see mockup's
`.pcard-head-wrap .pcard-chevron{ position:absolute; top:9px; right:6px; }`).

### 9.3 The 2-line description: derived, not a new field — LOCKED

**Decision (locked, per §9.0 resolution):** the description stays exactly what decision 15
shipped — `nodeDescText()`, i.e. `config.model` for agent/augmented, `config.fields[0].value`
for gate/tool, omitted entirely for trigger/output and whenever the source is empty. The
**only** change is the CSS: today's `.pcard-desc` truncates to one line (`white-space:nowrap;
overflow:hidden; text-overflow:ellipsis`); the new `.pcard-desc-2line` allows up to two lines
before clipping (`display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical;
overflow:hidden` — no ellipsis marker needed at the clamp point, matching how line-clamp usually
reads, though `data` can add a trailing `…` via `text-overflow` if the visual reads better once
built). "IF provided" is the existing `:empty{ display:none }` rule, unchanged — an empty derived
string still means no divider-adjacent description block, not a placeholder.

**Why derived, not a new field — confirmed, not just recommended:** AGENTS.md is explicit that
schema changes are contract changes — anything a pipeline document promises is something an
external reader (a future LLM, a hand-edited JSON file) now depends on. Decision 15 already
weighed this exact question ("No `config.description` field — the derived description stays
derived; a real field is a schema change (walk), not this slice's job") and chose derivation.
Kimmo has now confirmed this reading directly (§9.0): "allow it to wrap 2 lines instead of 1"
meant exactly that — more room for the same derived value, not a request for a new field. No
`config.description` field, no `validatePipeline`/`legend`/export change, of any kind — this is
closed, not a fork to revisit.

### 9.4 The tag-pill row: unchanged, stays below the description

**Decision: no change.** Stage (if set, colored) · Cost (mode-aware text, neutral pill) ·
Must-stay-human (if set, warm accent pill) — exactly as shipped in decision 15 / spec
§3-revised-b, unaffected by the header restructuring above. It renders directly below
`.pcard-desc-2line` (or directly below the divider if there's no description), same `:empty`
collapse-to-nothing rule as today.

### 9.5 Applies to both collapsed and expanded states

**Decision: yes, both.** The fixed-type-header/editable-subtitle split is a statement about what
a node card's identity *is* — "this is an Agent task, and its name is X" — which doesn't stop
being true just because the card is expanded for editing. Concretely, per the mockup's section 7:

- **Collapsed:** `.pcard-head-row1` (icon + eyebrow + stage chip) / `.pcard-head-row2` (subtitle,
  read-only `<span>`, same as today's `.pcard-title` display-only treatment, now bold per §9.2) /
  divider / 2-line description / tag-pill row.
- **Expanded:** same two-row split, hosted in `.node-head` instead of `.pcard-head-wrap` — row 1
  gets the hover-reveal note/delete strip back (§2b, unaffected by this change) alongside the
  eyebrow and stage chip; row 2 is the actual `<input>` for `n.title` (this is the one place it's
  genuinely editable — the collapsed subtitle stays a read-only span patched live from the same
  input's `input` listener, exactly like today's `.pcard-title` live-patch in decision 15), styled
  bold per §9.2.

The **2-line description cap is collapsed-only**, per Kimmo's own phrasing ("2 row (when
collapsed) free txt description") — expanded already shows the full underlying value (the whole
`config.model` string, or the complete first field's `<input>` inside `.node-body`, unclamped)
because expanded has no space constraint to justify clipping. Nothing here changes what's inside
`.node-body` beyond decision 15's already-shipped content.

### 9.6 Compatibility notes for `data`

- **Drag exclusion list** grows by one: whatever element the subtitle now lives in
  (`.pcard-subtitle-input` when expanded) needs the same mousedown exclusion `.node-title`
  already has today — copy the existing pattern, don't invent a new one.
- **Live-patch selector.** Decision 15's title `input` listener already patches `.pcard-title`'s
  `textContent`/`title` on every keystroke without a `renderNodes()` call (continuous-typing
  rule). That listener needs its target selector updated to whatever `data` names the new
  read-only collapsed span (`.pcard-subtitle` in the mockup) — same mechanism, new selector, no
  new listener needed.
- **`TYPE_LABEL` is read-only source data** for the eyebrow — no new lookup table, no new
  localization concern (it's already the single source of truth for the type's display name
  elsewhere in the file, e.g. the note sheet subtitle).
- **Eyebrow color:** muted (`var(--text-dim)`) uniformly across all types — do **not** carry
  over the earlier draft's per-type `.pcard-eyebrow.badge-{type}` color rules (those belonged to
  the superseded bold-eyebrow version). The icon badge remains the only place a node's type color
  shows in the header now.
- **No document/schema change** — pure markup/CSS, same as decision 15's slice. §9.0's two
  questions are both resolved with no schema fork remaining: this is unambiguously a crawl-safe
  CSS/markup slice, not a decision `data` needs to re-litigate.

### 9.7 Crawl-safe slice — final, ready to build

**Ship together** (one visual/structural unit, same reasoning as the original §"Smallest
shippable slice"): the two-row header (small muted eyebrow + bold editable subtitle, both
collapsed and expanded, per the emphasis swap in §9.0/§9.2) and the 2-line description clamp
(§9.3, locked). Splitting them doesn't produce anything coherent to look at. No schema, no
`localStorage`, no export/import changes. Tag-pill row and collapse/expand mechanic are untouched
carry-overs from decision 15 — `data` doesn't need to re-verify them, just not break them.

**Nothing deferred from this slice** — both prior open questions are resolved (§9.0), so there is
no follow-up fork riding on a future decision. This is the final, locked spec for `data` to build.

### 9.8 Follow-up (2026-09-16): row-2 geometry corrected — subtitle truncation fix

Shipped after real titles (the SDLC baseline pipeline) showed row 2 was still cramped: indented
under the icon (`padding-left:60px` collapsed / `40px` expanded) and single-line-ellipsised even
collapsed, so most real step names got cut. See
`docs/design/decisions/16-subtitle-two-line-fix.md` for the full account. Three corrections to
§9.5's geometry, all CSS/markup-only, no further schema change:

- **Row 2 is now flush left** at the card's own base padding (10px) in both shells, not indented
  to clear the icon — it starts *below* the icon, not after it. `padding-left:60px`/`40px` are
  gone; both `.pcard-head-row2` rules now read `padding-left:10px`, matching `.pcard-head-row1`'s
  own left pad exactly.
- **Font is 2px smaller** in both shells (`12.7px`, was `.92rem`/14.72px) — kept identical between
  `.pcard-subtitle` and `.pcard-subtitle-input`, per §9.5's "applies to both" rule.
- **Collapsed subtitle (`.pcard-subtitle`, the read-only `<span>`) now wraps to 2 lines** before
  ellipsising, reusing the same `display:-webkit-box; -webkit-line-clamp:2` idiom `.pcard-desc`
  already uses (§9.3) — not a new pattern. **Expanded stays single-line** (`.pcard-subtitle-input`
  is still an `<input>`, unchanged element): the editing state has the full value reachable by
  caret regardless of visible wrap, and turning it into a `<textarea>` would touch the
  continuous-typing title listener's discipline (must never trigger `renderNodes()`, and it
  live-patches `.pcard-subtitle` on every keystroke) for a cosmetic gain only. This is now a
  **deliberate, permanent asymmetry** between the two shells, not a placeholder to reconcile
  later — record it here so a future pass doesn't "fix" it into symmetry without re-reading this
  rationale.
