# 25 — Advisory steps: one three-state control, not a second toggle

> Owner: belle · Status: ready to build (crawl-safe) · Date: 2026-10-01
> Answers: `docs/design/decisions/57-advisory-steps.md` §7 (the card-control-and-wording brief),
> acting on Kimmo's 2026-10-01 decision (§9: accept the marker now, name `advisory`, E3 amends
> decision 41 §3.1, 52/55 untouched for now). Read decision 57 in full before touching any copy
> below — this spec places and words what it already decided; it re-opens none of it.
> Builds on: `docs/design/ux/12-off-flow-marker.md` (the chip/toggle vocabulary this spec extends
> rather than duplicates — read it first, this file assumes its §2 matrix and §6 interaction
> pattern), `docs/design/decisions/29-off-flow-steps.md` (the field this one sits beside),
> `docs/design/decisions/41-level-definitions.md` §3.1 (the amended checkpoint definition).
> Separate, smaller item bundled in because it ships with the same build: the Compare
> "Checkpoints (in the flow)" caption correction decision 57 §7 flags as independent of this
> feature (§5 below).

## 0. The decision this spec makes

Decision 57 §7 hands over one open question: *"you may find one control with three states … reads
better than two booleans. That's a UI choice over two wire fields, and it's welcome."*

**Taken.** One segmented, three-state control — **In the flow / Advisory / Off flow** — replaces
what would otherwise be a second standalone toggle bolted on next to `ux/12`'s off-flow toggle.
It writes `config.advisory` and `config.offFlow` as a single mutually-exclusive pair (never both
`true` at once from this UI), and it does not add a new row to the card: it **occupies the exact
slot `ux/12` §5.b gave the off-flow toggle**, as one wider control instead of one narrow one. Net
change to a gate/augmented card's toggle count: **zero new rows.** That is also hal's own hoped-for
outcome (decision 29 §8.8: *"somebody should count them before adding a seventh"* — this spec adds
a state, not a toggle).

The same logic applies to the chip: advisory and off-flow are two values of one property, so they
share **one leading slot** in the collapsed tag row and **one slot** in the expanded echo, not two.
A card never shows both.

## 1. The card control

### 1.1 Shape and markup

A three-segment pill group, visually the same family as the file's existing `.mode-toggle` pattern
(`index.html` ~683–698, used for the subscription/API mode toggle and the view switcher) but
restyled in the neutral, non-accent palette the off-flow/must-stay-human toggles already use — this
is a flow-graph *fact*, not a cost *mode*, and must not borrow `--accent`'s "this is the priced
choice" register.

```html
<div class="flowstate-toggle" data-role="flowstate-group">
  <button type="button" data-flowstate="flow"     aria-pressed="true">In the flow</button>
  <button type="button" data-flowstate="advisory" aria-pressed="false">Advisory</button>
  <button type="button" data-flowstate="offflow"  aria-pressed="false">Off flow</button>
</div>
<div class="node-tip-small">
  <strong>In the flow</strong> (default) — the work waits for this step.
  <strong>Advisory</strong> — runs every time the work reaches it, but nothing downstream waits
  for what it finds. Draw it as a branch off the step it checks, with no connection out.
  <strong>Off flow</strong> — runs on its own clock: waits for nothing upstream, and nothing waits
  for it. Not for a step you simply haven't wired up yet — that's what the Analysis view's
  unwired-step check is for.
</div>
```

Exactly one button carries `aria-pressed="true"` at a time, matching whichever of `config.advisory`
/ `config.offFlow` is set (`true`/`true` reads as `"flow"` — see §1.3 for how an illegally-doubled
import is handled, which this control can never itself produce).

```css
.flowstate-toggle{
  display:flex; border:1px solid var(--border); border-radius:999px; overflow:hidden;
}
.flowstate-toggle button{
  flex:1; border:none; background:transparent; color:var(--text-dim);
  padding:4px 10px; font-size:.72rem; font-weight:600; cursor:pointer;
  border-right:1px solid var(--border);
}
.flowstate-toggle button:last-child{ border-right:none; }
.flowstate-toggle button:hover{ background:var(--surface-2); color:var(--text); }
.flowstate-toggle button[aria-pressed="true"]{
  background:var(--surface-2); color:var(--text); font-weight:700;
}
```

No new colour tokens — `var(--border)`, `var(--surface-2)`, `var(--text-dim)`/`var(--text)` are all
already in use by the off-flow and must-stay-human toggles (`ux/12` §5.b).

### 1.2 Placement — expanded shell only, same slot `ux/12` gave the off-flow toggle

`agent`, `augmented`, `tool`, `gate` only (decision 57 §5.1 — the same four types `offFlow` and
`riskMarks` already use). Position, per `ux/12` §5.b's register-grouping convention, **unchanged**:

```
… type-specific fields …
─────────────────────────
Must-stay-human toggle         (gate/augmented only — unchanged, ux/08 §8.4)
─────────────────────────
Flow state (3-segment control)  <- replaces ux/12's standalone Off-flow toggle, same slot
─────────────────────────
Risk-marks section (4 toggles)  (ux/11 §5.b — unchanged position)
─────────────────────────
node-tip footer
```

On `agent`/`tool` cards (no must-stay-human), the sequence is simply Flow state → Risk marks, same
as `ux/12`'s off-flow toggle was.

### 1.3 Interaction — discrete action, one function, three outcomes

Same push-undo/re-render/persist path `ux/12` §6 already specified, generalized to the one control:

1. `pushUndo()`.
2. On the clicked segment:
   - **"In the flow"** → delete `config.advisory`, delete `config.offFlow`.
   - **"Advisory"** → `config.advisory = true`; delete `config.offFlow`.
   - **"Off flow"** → `config.offFlow = true`; delete `config.advisory`.
3. `renderNodes()` — full re-render, discrete action, no continuous-typing involvement.
4. `persist()`.

The control **cannot produce `advisory: true, offFlow: true` together** — that state only exists on
a pasted/imported document written outside this UI, and decision 57 §5.2 already settles it at
import time (`advisory` is dropped, `offFlow` kept, with a warning). This spec's control simply has
no path to create it; `data` does not need a fourth button state or a confirmation dialog for it.

**Reading which segment is pressed, on load/render:** `offFlow === true` → "Off flow" pressed;
`advisory === true` (and `offFlow` is not `true`) → "Advisory" pressed; neither → "In the flow"
pressed. (The one case `offFlow && advisory` both `true` — reachable only by hand-editing
`localStorage` or importing a document a future build no longer validates the same way — reads as
"Off flow", matching validatePipeline's own precedence per decision 57 §5.2.)

### 1.4 Why one control, not a second toggle — restating the brief's own reasoning

Decision 57 §7's crowding warning is about to get sharper, not milder, with risk marks, must-stay-
human and now this third axis all living on the same four-to-six-toggle card. A second standalone
button (`Advisory` beside `Off-flow`) would read as **two independent decisions available
simultaneously** — exactly the ambiguity a reader would have to resolve by noticing neither button
is a checkbox-pair constraint, which is the UI equivalent of the `offFlow`+`advisory` validation
branch leaking into the product surface. A single three-way control states the actual shape of the
fact (`29 §2.1`'s own table: "waits for nothing" / "yes, but nothing waits for it" / "yes and yes"
is one spectrum with three positions, not two yes/no questions) and removes an invalid state from
being representable at all, rather than merely refusing to save it.

## 2. Collapsed-shell chip — one shared family, two members

### 2.1 Why this is not a new cell in `ux/11`'s matrix

`ux/12` §2 placed off-flow in the fourth (round, outline, neutral) cell of the round/square ×
solid/outline matrix `ux/11` established. Advisory is **not a fifth independent fact** needing its
own cell — it is the *other value* of the same property off-flow already occupies. The two chips
share one base class and differ only in glyph and label, the same way the cost/count/people chips
already share one visual family (round, solid, neutral) and differ only in content:

```css
/* Shared base — round, outline, neutral: "a flow-graph fact, not a priced number, not a kept-
   human decision, not one of a checklist". ux/12 §2's cell, now carrying two values. */
.tag-pill.tag-flowstate{
  border-radius:999px; background:transparent; border:1px solid var(--border);
  color:var(--text-dim); font-weight:700;
}
.tag-flowstate-gap{ margin-right:6px; }  /* unchanged from .tag-offflow-gap, ux/12 §4 */
```

```html
<!-- off flow, unchanged from ux/12 -->
<span class="tag-pill tag-flowstate tag-offflow"><span aria-hidden="true">↻</span> Off-flow</span>
<!-- advisory, new -->
<span class="tag-pill tag-flowstate tag-advisory"><span aria-hidden="true">↳</span> Advisory</span>
```

### 2.2 Glyph and label

| State | Glyph | Label | Why this glyph |
|---|---|---|---|
| Off flow (unchanged) | `↻` | Off-flow | recur/clock — "this repeats on its own", `ux/12` §2 |
| **Advisory** | **`↳`** | **Advisory** | a branch-off glyph (the same shape a reply/sub-item uses in most chat and outline UIs) — it previews decision 57 §2.4's own drawing convention: *drawn as a branch off the step it checks, with no connection out.* The glyph says "this leaves the main line" before a single word is read, the same job `↻` does for "this repeats" |

Both wrapped in `<span aria-hidden="true">…</span>`, same as `ux/12` — a screen reader reads "Off-
flow" / "Advisory" cleanly, not the glyph's Unicode name.

Tooltip (`title=""`, same pattern as the off-flow chip):

> *"Runs every time the work reaches it, but nothing downstream waits for what it finds — a review
> that comments but can't stop a merge, a scan that doesn't block a deploy. Not a step you haven't
> wired up yet."*

Carries the same three jobs `ux/12` §3 asked of the off-flow tooltip: the definition, the positive
framing (it runs, it isn't broken), and the explicit negation of the forgotten-wiring misread.

**Words that must not appear, on this chip, its tooltip, or any finding that names it** (decision 57
§7, copying decision 29's list and adding two of its own): *optional, skippable, non-blocking gate,
ignored, dead end, unlinked* — plus **checked** and **approved**, since decision 52 §6 already bars
claiming a person checked or approved something from a position that can't stop the work, and an
advisory step is precisely that position.

### 2.3 Placement — the same leading slot, not a second slot

Because the two states are mutually exclusive, they occupy **one** position in the canonical tag-
pill order, not two:

```
[↳ Advisory]  |  [€840/run] [×1 / run]            (example: an advisory review, no off-flow case here)
[↻ Off-flow]  |  [€1,440/sprint] [×10 / sprint] [8 people]   (unchanged ux/12 example)
                  └── priced facts, unchanged order ──┘
```

**Canonical order, restated with one slot, not two:** Flow-state (off-flow **or** advisory **or**
absent) → Cost → Count → People → Must-stay-human → Risk marks. `ux/12`'s reasoning for leading
rather than trailing applies unchanged to advisory: it changes how the rest of the row should be
read (a priced, advisory review is still real money, but implies no handoff), so it has to be read
first.

Zero marks: nothing renders, same `:empty` discipline as every other optional tag.

## 3. Expanded-shell echo

Same slot `ux/12` §5.a gave the off-flow echo — **second child of `.node-body`**, directly after
the cost chip and before the risk-mark echo — now rendering whichever of the two states is set
(never both):

```
.node-body
 ├─ nodeCostChipHtml(n)          <- unchanged, still first child
 ├─ flowStateEchoHtml(n)         <- renamed from offFlowEchoHtml; renders the off-flow OR
 │                                   advisory chip, or nothing
 ├─ riskMarkEchoHtml(n)          <- unchanged (ux/11 §5.a)
 └─ … type-specific fields …
```

```css
.flowstate-echo{ display:flex; }
.flowstate-echo:empty{ display:none; }
```

(`data` may keep the CSS class name `.offflow-echo` and simply extend what it contains, or rename
to `.flowstate-echo` as shown — either is fine; the position and empty-collapse behaviour are what's
load-bearing, not the identifier.)

## 4. Why no separate canvas-level treatment, again

`ux/12` §7 already concluded ports and connections render identically whether a node carries a flow-
state marker or not, and that the chip is the whole treatment — nothing in decision 57 changes that
argument for advisory. An advisory step drawn per §2.4's own convention (a branch, no edge out)
looks exactly like an off-flow island or a forgotten one without its chip; the chip is still doing
all the work, now distinguishing three readings of the same bare-looking card instead of two. No
new canvas affordance is proposed here, for the same reason `ux/12` gave none.

## 5. Wording

### 5.1 `DOC_LEGEND.fields` — new sentence, appended directly after the existing `offFlow` sentence

Same technique the `toolKind` sentence already uses (`index.html` ~2847: `DOC_LEGEND.fields +=
"…"`), appended once, after the `offFlow` sentence ends ("...Only true counts; any other value is
ignored on import." — the `offFlow` sentence's own closing clause):

> `config.advisory` (optional; agent, augmented, tool and gate steps; default absent) records that
> this step runs in the flow, every time the work reaches it, but nothing downstream waits for its
> result: a review that comments but can't stop a merge, a scan that doesn't block a deploy. Draw
> it as a branch off the step it checks, with no connection out. It changes no cost, no touchpoint
> and no handoff; it stops the analysis counting the run as stopping there, stops it reporting the
> step as a dead end, and stops it counting the step as a checkpoint. Never inferred from a step
> having no connection out — an unmarked step with no connection out is still reported as a dead
> end. Only true counts; any other value is ignored on import. A step cannot be both advisory and
> off-flow: if both are set, advisory is dropped and off-flow is kept, since nothing already waits
> for an off-flow step.

### 5.2 `DOC_LEGEND.level` — the checkpoint sentence, one targeted word-for-word amendment

Current string (`index.html` ~2821, inside the `level` entry):

> "…A checkpoint is a gate or augmented step without config.offFlow; an approval is a checkpoint
> every item passes…"

Becomes:

> "…A checkpoint is a gate or augmented step without config.offFlow or config.advisory; an approval
> is a checkpoint every item passes…"

Exactly the edit decision 57 §5.3 and decision 41's 2026-10-01 amendment note both specify. No other
word in that sentence, or the rest of the `level` string, changes.

### 5.3 In-file readme — two edits, both named in decision 57 §5.3

**Terms paragraph** (`docs/design/product/in-file-readme.md` line 103–104, and the matching block
shipped inside `index.html`'s `<script id="readme">`):

Current:

> "…A *checkpoint* = a gate or augmented step without `config.offFlow: true`. An *approval* = a
> checkpoint every item passes."

Becomes:

> "…A *checkpoint* = a gate or augmented step without `config.offFlow: true` or
> `config.advisory: true`. An *approval* = a checkpoint every item passes."

**One new procedure line**, added where the readme already explains `offFlow`'s drawing convention
(the same section the `EXTRA minutes` procedure line lives in, per decision 41 §6.5 P1):

> "A check that runs every time but stops nothing is `advisory: true`, drawn as a branch with no
> connection out. Not `offFlow` (which waits for nothing and is waited on by nothing), and not a
> loop back (which re-enters as new work)."

The added clauses in parentheses are this spec's addition to decision 57 §5.3's one-line draft —
they're the two contrasts a reader with no UI most needs (advisory vs. off-flow, advisory vs. a
rework back-edge), both already argued in decision 57 §1 options A/C and §2.1's table.

### 5.4 Flow section — the restatement line

Placed in `flowFindingsHtml()` directly after the existing off-flow restatement
(`index.html` ~6523–6528, the `offCount` block), as a second, independent, optional line — not
merged into one sentence, so either can appear alone:

```js
var advisoryCount = nodeList.filter(function(n){ return isWorkType(n.type) && isAdvisory(n); }).length;
if (advisoryCount){
  html += findingCardHtml("flow-advisory", '<strong>' + advisoryCount + '</strong> ' +
    (advisoryCount === 1 ? 'step runs' : 'steps run') + ' in the flow but ' +
    (advisoryCount === 1 ? 'holds' : 'hold') + ' nothing up: nothing downstream waits for ' +
    (advisoryCount === 1 ? 'its' : 'their') + ' result.');
}
```

Rendered sentence, N=2 (matching decision 57 §3.4's trial counts): *"**2 steps** run in the flow but
hold nothing up: nothing downstream waits for their result."*

This is a restatement, not a finding — same register as the off-flow line immediately above it, and
for the same reason: a falling checkpoint count must never read as an achievement (decision 57 §3.1
E4's whole argument) or an error (decision 57 §7's banned-words list).

### 5.5 Compare — the "Advisory steps" row

New row, placed **directly after "Off-flow steps"** (`index.html` ~7189–7192), same band ("Who's in
this process"), same shape, no caption (matching the "Off-flow steps" row, which carries none
either), no colour (decision 33 §2.1, decision 57 §5.5 AC6):

```js
html += row("Advisory steps", function(d){
  var n = (d.p.nodes || []).filter(function(x){ return isWorkType(x.type) && isAdvisory(x); }).length;
  return '<div class="compare-cell"><span class="v">'+n+'</span></div>';
});
```

**Row label: "Advisory steps."** Matches "Off-flow steps"'s own naming pattern (state + "steps"),
and matches the wire name directly — no synonym needed, since `advisory` is already the plain-
English word, unlike `offFlow`/"Off-flow" which needed the hyphen to read as one adjective.

### 5.6 Compare — the corrected "Checkpoints (in the flow)" caption

This is the item decision 57 §7 flags as independent of the feature but asks to land in the same
pass if both are touched together — and this build touches both.

**The bug, stated precisely:** the shipped caption (`index.html` ~7187) reads *"Off-flow steps and
issue-report branches aren't counted here"* — but `isCheckpoint()` **does** count an issue-report
branch (it's a `gate`/`augmented` step, not marked `offFlow`, so it passes the predicate same as an
ordinary approval). The caption has been wrong since before this decision; decision 57 just adds a
second thing (`advisory`) that the same caption needs to state correctly rather than repeat the
error for.

**Corrected caption, stating both facts the way they actually compute:**

> "Off-flow and advisory steps aren't counted here — see Human touchpoints for everyone in the
> process. An issue-report branch (reached only when an agent finds a problem) **is** counted, the
> same as an approval on the ordinary path — this row can't tell the two apart."

Two clauses doing distinct, load-bearing work: *"aren't counted here"* now names both exclusions
correctly (decision 57 E3); *"is counted … can't tell the two apart"* replaces the false claim with
the true one, and tells the reader exactly what this row cannot show them (per decision 41 §3.1's
own admission that Compare "can't show approvals alone" — this caption is where that admission
belongs, not buried in a decision doc).

## 6. Acceptance checks (for `data`)

1. **Control.** The three-segment control renders on `agent`/`augmented`/`tool`/`gate` cards only,
   in the slot `ux/12` gave the off-flow toggle (after must-stay-human where present, before risk
   marks). Clicking each segment produces exactly the three `config` outcomes in §1.3 — verify by
   inspecting `n.config` after each click, not just the pressed segment. The control can never leave
   both `advisory` and `offFlow` set.
2. **Chip, both shells.** A node with `config.advisory: true` shows the `↳ Advisory` chip leading
   its collapsed tag row and as the second child of `.node-body` expanded — and shows **no**
   off-flow chip anywhere. A node with `config.offFlow: true` is unchanged from `ux/12`'s shipped
   behaviour. A node with neither shows no flow-state chip in either shell.
3. **Validation (decision 57 §5.2), one fixture per row:** absent/`null`/`false` → absent, silent;
   `true` on agent/augmented/tool/gate → stored; `true` on trigger/output → dropped, warned; non-
   boolean → dropped, warned; `advisory: true` together with `offFlow: true` → `advisory` dropped,
   `offFlow` kept, warned. Confirm the warning text matches `belle`'s copy in decision 57 §7's note
   ("belle owns every final string") — this spec's §5.1 sentence is the source for the legend; the
   import-time warning strings themselves are `data`'s own wording per the existing `offFlow`
   precedent (short, author-facing, not reproduced verbatim here).
4. **Readers E1–E4** (decision 57 §3.1) behave exactly as specified there: a pickup into an advisory
   step disappears; `dead-end` is suppressed on an advisory step but `orphan` is not; `isCheckpoint`
   excludes `advisory` the same way it excludes `offFlow`; nothing in decision 57 §3.2's "unchanged"
   table moves.
5. **The trial document, marked and redrawn per decision 57 §3.4, imports with no warnings** and
   reproduces exactly:

   | Figure | Before (today) | After (redrawn + marked) |
   |---|---|---|
   | Handoffs | 12 | **10** |
   | Pickups | 12 | **9** |
   | Checkpoints (in the flow) | 7 | **6** |
   | `frame-prompt` fan-in | 3 | **2** |
   | `dead-end` flags | 0 | **0** |
   | Advisory steps (Compare) | — | **2** |

   If any figure differs, decision 57 §5.5 AC4 is explicit: the table is corrected before building,
   the rule is not bent to match a wrong number.
6. **Scrum SDLC baseline seed is byte-identical before and after** this build (it carries no
   `advisory` marks).
7. **No colour** anywhere on the "Advisory steps" row, the amended "Checkpoints" figure, or the Flow
   restatement line (decision 33 §2.1, decision 57 §5.5 AC6).
8. **`DOC_LEGEND.level`, `DOC_LEGEND.fields`, and the in-file readme's terms paragraph + new
   procedure line** carry the exact amended text in §5.1–§5.3 above (decision 57 §5.5 AC7).
9. **The Compare "Checkpoints (in the flow)" caption** matches §5.6's corrected text exactly — this
   is a correctness fix independent of whether a given document has any advisory/off-flow steps at
   all, so it should read correctly even on a document with zero of either.

## 7. Crawl-safe slice — all of it, one unit

Same reasoning `ux/12` §9 and `ux/11` §10 used — a chip with no write surface, or a control with no
visible chip, both fail the crawl bar on their own:

- The three-segment control, its CSS, its placement, and the discrete write path (§1).
- The shared flow-state chip family (both glyph variants) in both shells (§2, §3).
- The four wording changes: `DOC_LEGEND.fields`, `DOC_LEGEND.level`, the readme's two edits, the
  Flow restatement line, the Compare row, and the Compare caption fix (§5 in full).

Nothing here needs a schema-version bump or a new `localStorage` key — `config.advisory` is decision
57's contract, not this document's. `data` builds straight from this spec plus decision 57 §1/§3/§5
for the data-layer contract (validation, the engine readers, the trial document).

## 8. What I didn't settle

- **Whether `data` implements the control as `aria-pressed` per button (the file's existing
  `.mode-toggle`/toggle convention) or as a proper `role="radiogroup"`/`role="radio"` pattern.**
  §1.1 specifies the former for consistency with every other toggle in this codebase; a stricter
  a11y reading would prefer the latter. I left it as the file's own convention rather than
  introducing a new a11y pattern for one control — flag if that's the wrong call.
- **The exact import-warning strings** for the five validation rows in §6 item 3. I gave the legend
  sentence (§5.1) and the shape of each row (decision 57 §5.2's table), but not literal warning
  copy — `data` should write these the same length and register as the existing `offFlow` warnings
  (`ux/12` doesn't specify these either; they were written at build time against the `mustStayHuman`
  precedent, and advisory's should follow the same pattern).
- **Decision 57 §8.1's open challenge** (an advisory `gate`/`augmented` kept in series still counts
  as oversight under 52/55) is explicitly not reopened here — Kimmo deferred it 2026-10-01, and
  nothing in this spec's card control or wording touches `personBeforeState`.

## Smallest shippable slice I recommend

Ship the control and both chip echoes together with the five wording changes in §5 — they're one
coherent unit and none is useful without the others (a chip with no control can't be set from the
UI; a control with no chip can't be read back; the legend/readme/Compare text is what makes the
field legible to a reader with no UI at all, which is the whole point per `AGENTS.md`). Verify
against the trial document's worked numbers (§6 item 5) before calling it done — that table is the
acceptance test decision 57 itself was built against.
