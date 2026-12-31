# 12 — Off-flow marker: one chip, no port change, no structural redesign

> Owner: belle · Status: ready to build (crawl-safe) · Date: 2026-09-17
> Answers: `docs/design/decisions/29-off-flow-steps.md` §7 (the canvas brief), §9 items 1 and 5
> (Kimmo's answers, recorded there and honoured here). Read that file's §1–§6 before touching any
> copy below — this spec compresses and places it, it does not restate its reasoning.
> Fits: `AGENTS.md` "Node rendering" / "Collapsed/expanded node cards" (decision 15/17 — a fact
> visible in one shell is visible in both), `ux/11-risk-marks.md` (the shape-not-colour precedent
> and the discrete-toggle interaction this spec copies almost verbatim), the `mustStayHuman`
> toggle as the original interaction precedent.

## 0. What this is, in one paragraph

`config.offFlow` is an optional boolean on `agent`, `augmented`, `tool` and `gate` nodes — true
only when written — meaning "this step runs on its own clock and doesn't hand work to or from
anything." Decision 29 settles the field, the engine change and the validation contract in full;
this spec is the visual and copy design for the one thing decision 29 handed to me: a chip/pill
marker (Kimmo's answer to §9 item 5 — start small, escalate only if it doesn't read clearly once
it's on the real Scrum baseline) that has to make "deliberately off flow" read as obviously
different from "forgotten and unwired," at a glance, with no onboarding, on a card that may
already carry a stage chip, a cost pill, a count pill, a people pill, a must-stay-human pill and
up to four risk-mark chips.

## 1. The core problem, restated in one sentence

A marked ceremony and a step someone forgot to wire are the same drawing — a card with nothing
going in or out — so the chip has to carry the entire weight of the distinction. Nothing else on
the canvas will help: this spec's §6 concludes the ports and the (rare, legal) connection lines
themselves render **identically** whether a node is marked or not, so the chip is genuinely the
whole answer, not one signal among several.

## 2. Visual treatment — a fourth cell in an existing 2×2, not a new system

`ux/11` already established two independent binary properties that this file's marker chips vary
along — corner (round vs. square) and fill (solid vs. outline) — and used two of the four
combinations:

| | Corner | Fill | Colour | Used by |
|---|---|---|---|---|
| Priced facts (cost/count/people) | round (`999px`) | solid `var(--surface-2)` | neutral | existing |
| Must-stay-human | round (`999px`) | solid `var(--type-gate-bg)` | warm | existing |
| Risk marks | square (`4px`) | outline `var(--border)` | neutral | `ux/11` |
| **Off-flow** | **round (`999px`)** | **outline `var(--border)`** | **neutral** | **this spec** |

This is the fourth, unused cell — not a new hue, not a new corner radius, not a new fill. It reads
as related-but-distinct from both of its nearest neighbours for a reason, not by accident:

- **Not square-outline** (risk marks): off-flow is a single yes/no author decision, not one of a
  closed set of four independent properties being checked off. Round says "one fact, one chip,"
  matching must-stay-human's shape rather than risk-marks' checklist shape.
- **Not solid-warm** (must-stay-human): off-flow is not an ambition/kept-human decision and must
  not visually imply one — decision 29 §4 is explicit that `mustStayHuman`, `riskMarks` and
  `offFlow` are three orthogonal axes and none may read as a variant of another. Outline, not
  fill, keeps it out of the "warm decision" family must-stay-human owns alone.
- **Not solid-neutral** (cost/count/people): those are derived or typed-in numbers about *this
  step's own volume and price*. Off-flow is a claim about the step's place in the *graph*, a
  different register entirely — decision 29 §7 constraint 1 says it explicitly: "must not read as
  a variant of, or a modifier on" the frequency tags. Outline instead of fill is the same
  shape-not-colour move `ux/11` already validated for exactly this "different kind of fact"
  problem.

**One deliberate addition beyond `ux/11`'s vocabulary: a small leading glyph, `↻`.** `ux/11`
considered a glyph prefix and left it optional/skippable because label text alone was legible
enough for four checklist items a reader hovers to learn once. This chip doesn't get that luxury —
it has to win the "deliberate, not forgotten" read in the half-second before anyone reads a word,
because the alternative is a bare card with no visual event on it at all. `↻` is a loop/recur
glyph: it pre-loads "this repeats on its own" before the label is even parsed, and it is the
opposite valence of what a viewer fears ("broken" or "cut off"). It is wrapped in
`<span aria-hidden="true">↻</span>` so a screen reader reads "Off-flow" cleanly, not "clockwise
open circle arrow off-flow."

```css
/* decision 29 / ux/12 §2: off-flow — the fourth cell of the round/square × solid/outline
   matrix ux/11 established. Round like must-stay-human (one fact, one chip), outline like risk
   marks (not a warm "kept" decision), its own leading glyph since — unlike a hover-learned risk
   mark — this is the only signal on an otherwise-bare card. */
.tag-pill.tag-offflow{
  border-radius:999px; background:transparent; border:1px solid var(--border);
  color:var(--text-dim); font-weight:700;
}
.tag-offflow-gap{ margin-right:6px; }   /* separates it from whatever tag follows — see §4 */
```

No new colour tokens. `var(--border)` and `var(--text-dim)` are already used by `.tag-riskmark`
and need no new dark-mode pair.

## 3. Display label and copy

| Wire value | Display label | Why |
|---|---|---|
| `config.offFlow === true` | **Off-flow** | Matches decision 29's own vocabulary throughout ("off flow step," "off-flow node") — the sanctioned term, not a euphemism. Considered and rejected: "Own cadence" — reads warmer and more clearly intentional in isolation, but decision 29 §1.2 spends a paragraph explaining exactly why *"cadence"* is dangerous vocabulary here: it's already the name of the frequency axis (`config.perIteration`), and a viewer holding a `×10 / sprint` tag and a "cadence" chip in the same glance is the one misreading §7 constraint 1 forbids. The same argument that ruled out the wire name rules out the display label. |

Tooltip on the read-only chip (`title=""`, same pattern the truncated subtitle already uses):

> *"Runs on its own clock. Nothing waits for it and it waits for nothing — not a step you haven't
> wired up yet."*

This single sentence carries three jobs at once, deliberately: hal's §2 definition ("waits for
nothing, nothing waits for it"), the positive clock framing (not "cut off"), and the explicit
negation of the forgotten-wiring misread — in hal's own banned-word-safe register (no
"disconnected/unlinked/orphan/isolated/excluded/skipped/not counted").

## 4. Placement — collapsed shell: leading the tag row, not row 1

**Rejected: row 1 (next to the eyebrow and stage chip).** This was the first placement I tried,
and I'm recording why I moved it, since it's the obvious first instinct and `data` may reach for
it too. Row 1 is a tight, unwrapped flex row (`.pcard-head-row1{ padding:12px 34px 2px 10px }`,
`NODE_W = 236`) that on an expanded gate/augmented card already holds the icon badge, the type
eyebrow, an optional stage chip, and the always-visible note and delete buttons. Decision 29 §7's
own closing line — *"somebody should count them before adding a seventh [toggle]"* — is a
crowding warning about the card as a whole; adding a fourth chip to the one row on the card with
the least spare width is the wrong place to spend that budget, especially given the expected
density is low (§2.4: 0 on most documents, up to ~29% of steps only on a ceremony-heavy outlier
like the Scrum baseline). Row 1 stays exactly as `ux/07`/`ux/09` scoped it: type + stage, both
about where the step sits, not whether it sequences.

**Placement used: leading the `.pcard-tags` row, before the cost tag** — the first thing a viewer
reads in the tag row, ahead of every priced fact:

```
[↻ Off-flow]  |  [€1,440/sprint] [×10 / sprint] [8 people]         (must-stay-human, risk marks: none set here)
└── flow fact ┘ gap └──────────── priced facts, unchanged order ─────────────────┘
```

- Same visual gap mechanism `ux/11` already uses for its own trailing cluster (`.tag-riskmark-gap`
  is `margin-left` on the *first* risk mark when priced tags precede it; `.tag-offflow-gap` is the
  mirror — `margin-right` on the off-flow chip, applied only when at least one tag follows it — no
  new empty-state CSS, same "an absent tag contributes nothing to the string" discipline
  `pcardTagsHtml()` already has).
- **Full canonical order, updated:** Off-flow → Cost → Count → People → Must-stay-human → Risk
  marks (canonical). One extra leading slot, nothing else in `pcardTagsHtml()`'s existing order
  changes.
- **Why leading, not trailing next to risk marks:** a card with cost/count/people tags and *then*
  an off-flow chip at the very end would read as "here are this step's numbers, and, last, a
  footnote" — exactly backwards. Off-flow changes how every other tag in the row should be read
  (a `×10 / sprint` next to a priced, off-flow standup is still real money, but implies no
  handoff); it has to be read first for the rest of the row to make sense, not discovered after.
- **Zero marks: nothing renders**, same `:empty` discipline as every other tag in this row.
  Expect this on the large majority of cards (§2.4: most documents mark nothing at all).
- **The five-ceremony worked case** (§8) puts this chip alone, unaccompanied by cost/count/people
  wrapping issues, in front of a reader on the very first line of the tag row — the placement this
  spec is built to make land in under a second.

## 5. Placement — expanded shell

### 5.a Read: the chip again, directly after the cost chip

`AGENTS.md`'s "money leads inside the node too" is a stated invariant (`nodeCostChipHtml()` is the
literal first child of `.node-body`, and other code depends on that position) — this spec doesn't
touch it. The off-flow chip's read-only echo is the **second** thing in `.node-body`, immediately
after the cost chip and before the risk-mark echo (`ux/11` §5.a):

```
.node-body
 ├─ nodeCostChipHtml(n)          <- unchanged, still first child
 ├─ offFlowEchoHtml(n)           <- new: "[↻ Off-flow]" or empty
 ├─ riskMarkEchoHtml(n)          <- unchanged (ux/11 §5.a)
 └─ … type-specific fields …
```

Reasoning for putting it ahead of the risk-mark echo rather than after: it's a graph-reading fact
("read everything below as: nothing sequences off this"), which belongs closer to the cost figure
it reframes than to the four independent touched-properties checklist. Renders nothing when unset
(`:empty` collapse, identical discipline to `.riskmark-echo`).

```css
.offflow-echo{ display:flex; }
.offflow-echo:empty{ display:none; }
```

### 5.b Write: one toggle, same interaction shape as must-stay-human

A new block, `agent`/`augmented`/`tool`/`gate` only (decision 29 §1.4 — the same four types as
`riskMarks`). Position, and the ordering convention across all three write blocks a gate/augmented
card can now carry:

**Ordering convention (the crowding question decision 29 §8 item 8 asks me to at least not make
worse): group by register, not by shipping order.** `mustStayHuman` and `offFlow` are both
single, binary author *decisions*; `riskMarks` is a four-item *checklist*. Put the two decisions
together, the checklist last:

```
… type-specific fields …
─────────────────────────
Must-stay-human toggle        (gate/augmented only — unchanged position, ux/08 §8.4)
─────────────────────────
Off-flow toggle                (new — this spec)
─────────────────────────
Risk-marks section (4 toggles) (ux/11 §5.b — now sits after off-flow, was directly after
                                 must-stay-human; moving one slot down is the only reordering
                                 this spec asks for)
─────────────────────────
node-tip footer
```

On `agent`/`tool` cards (no must-stay-human), the sequence is simply Off-flow → Risk marks.

Each block keeps its own heading/no-heading convention, its own hint line, and a `margin-top` gap
between blocks (`ux/11` §5.c's "two blocks, never merged" rule extends to three now — one heading
style precedent already exists for risk marks' four-item group; a single-toggle block doesn't need
a heading, matching `mustStayHuman`'s own headingless shape):

```html
<button type="button" class="offflow-toggle" data-role="offflow-toggle"
        aria-pressed="false">Off-flow</button>
<div class="node-tip-small">Marks this step as running on its own clock — a standup, a retro,
  a nightly digest. Nothing waits for it and it waits for nothing, so any connections drawn to
  it (if you keep them) aren't read as handoffs. Not for a step you simply haven't wired up
  yet — that's what the Analysis view's unwired-step check is for.</div>
```

The hint's last clause is doing real work: it names the *other*, correct tool for the "I haven't
wired this up" case (the Analysis view's `orphan`/`dead-end` findings, decision 29 §1.5's whole
argument) rather than leaving the reader to wonder whether this toggle is also for that.

```css
.offflow-toggle{
  border:1px solid var(--border); background:transparent; color:var(--text-dim);
  border-radius:999px; padding:4px 10px; font-size:.72rem; font-weight:600; cursor:pointer;
}
.offflow-toggle:hover{ border-color:var(--text-dim); color:var(--text); }
.offflow-toggle[aria-pressed="true"]{
  border-color:var(--text); background:var(--surface-2); color:var(--text); font-weight:700;
}
```

Round corners (`999px`), matching the chip it produces — the toggle's own shape previews what
setting it will render, the same "control shape previews chip shape" relationship `must-human-
toggle` already has with `.tag-human`. No checkmark prefix, for the same reason `ux/11` §6 gives
for risk marks: adding must-stay-human's `✓` to a pressed off-flow toggle would be the exact
"reads as a variant of must-stay-human" failure both this spec and `ux/11` exist to avoid.

## 6. Interaction — discrete toggle, same path as must-stay-human and the risk marks

1. `pushUndo()`.
2. `n.config.offFlow = !isOffFlow(n)`; when the result is `false`, **delete the key entirely**
   (never store `offFlow: false` — decision 29 §1.1, the same "absence is the false state"
   discipline `mustStayHuman` and `riskMarks` already keep).
3. `renderNodes()` — full re-render. This is a discrete action, never continuous-typing; nothing
   here is derived from a field that changes mid-keystroke, so there's no `updateNodeCostChips()`
   involvement and no risk to focus.
4. `persist()`.

`aria-pressed` mirrors `n.config.offFlow === true`, identical to `must-human-toggle` and
`riskmark-toggle`.

## 7. Ports and connections: unchanged, on purpose — this is the answer to "does the chip need help"

Decision 29 §6.5 is explicit and binding: connections on a marked node are **legal, never
required, and never auto-removed or discouraged**. That settles both halves of the brief's item 6
and its item 3 (the canvas-assist question) at once:

- **Ports render identically** whether `offFlow` is set or not — same `.port`/`.port-in`/
  `.port-out` circle, same hover/pending states, same crosshair cursor, fully wireable either way.
  A port that looked different on a marked node would assert something false in both directions:
  greyed-out implies "you can't/shouldn't," which contradicts "never discouraged"; a distinct
  *active* styling implies "this port means something different," which is a second port
  semantics the field was never meant to introduce (decision 29 §8 item 4 already flags "a second
  edge type wearing a node's clothes" as the thing to resist).
- **A drawn edge on a marked node also renders identically** — same bezier, same stroke, same
  click-to-delete hit target as any other connection. §5.2's own preference (cut the edges on a
  document meant to be read by someone else) is a document-authoring convention, not a rule the
  canvas enforces, and decision 29 §6.5(b) is explicit that the tool "must never offer to" remove
  them. A visually distinct "cadence-only" edge stroke was considered and rejected here for the
  same reason as the ports: it is edge-level metadata `conns` doesn't carry (`{from, to}`, no id —
  decision 29 §1.3/§3.2), and building one honestly would need the per-edge machinery decision 29
  explicitly refuses for crawl.

**So: no additional canvas-level cue.** The chip is genuinely the whole treatment, and I did not
find a case in this spec's own worked example (§8) where the chip alone fails to read — which is
the test Kimmo's answer to §9 item 5 set. If the fixed Scrum baseline still reads as "five broken
cards" once this is built and actually looked at (§9 item 6 in decision 29 is explicitly left
open, pending exactly that look), the escalation path is already named and is *not* mine to build
speculatively here: decision 29 §8 item 2's fallback (a "Daily, 09:00"-style `trigger` wired into
each ceremony, keeping the canvas visually connected) or a genuine canvas-level grouping — either
is a bigger move than this slice and should be scoped fresh if it's ever needed, not built now on
spec.

## 8. Worked example — the Scrum baseline's five marked steps, both shells

All five, from `scrumBaselinePipeline()` (index.html 1440–1473) as they will read once `data`
lands decision 29 (their eight invented edges removed, `offFlow: true` added; none of the five
carry `riskMarks` in the shipped seed — hal's note that the worked risk-marks example only marked
`prod-deploy` and the on-call step applies here too).

| id | Title | `people` | `perIteration` | €/sprint | mustStayHuman | riskMarks |
|---|---|---|---|---|---|---|
| `refinement` | Backlog refinement session | 7 | 2 | 756 | — | — |
| `planning` | Sprint planning | 8 | 1 | 1,728 | — | — |
| `standup` | Daily standup | 8 | 10 | 1,440 | — | — |
| `sprint-review` | Sprint review / demo | 10 | 1 | 1,080 | — | — |
| `retro` | Sprint retrospective | 8 | 1 | 864 | — | — |

**Collapsed pill, e.g. `standup`:** icon badge (Human-actor amber), eyebrow "HUMAN ACTOR", stage
chip "BUILD" — all row 1, unchanged. Title "Daily standup," description line from its first field
("Whole team"). Tag row: `[↻ Off-flow]` `[€1,440/sprint]` `[×10 / sprint]` `[8 people]` — no
must-stay-human pill, no risk-mark chips (none set on this step). The off-flow chip is the first
thing read after the title/description, on a card with genuinely zero lines touching either port.

**Expanded, same node:** cost chip "€1,440/sprint" (first child, unchanged), then the off-flow
echo `[↻ Off-flow]`, then nothing from the risk-mark echo (empty, collapses). Below the existing
gate fields (task description / typical role / cadence note — the seed's own field labels), the
must-stay-human toggle (unpressed — this baseline doesn't mark any ceremony must-stay-human),
then, as its own block, the off-flow toggle (**pressed**, filled/bold/round, matching the chip
above it), then the risk-marks section (all four unpressed).

**`planning` (€1,728/sprint, the single priciest of the five) reads identically in structure** —
same chip, same position — which is the point: the marker doesn't scale with cost or people, it's
one fact, rendered one way, on every step that carries it. A reader scanning all five cards in the
canvas sees the same `[↻ Off-flow]` chip repeat five times in the same leading position — the
learnable pattern that makes the fifth one instantly recognizable from the first, well inside the
30-second legibility budget, with no legend or hover required to get the headline read right (the
hover/`title=""` text is there for the reader who wants the precise definition, not the one who
needs to tell "deliberate" from "forgotten").

**Contrast case — a genuinely forgotten node (hypothetical, not shipped):** a `tool` card dragged
onto the canvas mid-edit, no edges yet, no `offFlow` set. Collapsed tag row shows nothing from this
spec at all — no chip, priced facts only if any are set. That bare card, next to one of the five
ceremonies above, is the entire test this spec is built to pass: one has `[↻ Off-flow]` leading its
tag row, the other has nothing there to explain its silence.

## 9. Crawl-safe slice — all of it

One shippable unit, same reasoning `ux/11` §10 used:

- The `.tag-pill.tag-offflow` chip style, its leading position and gap rule in `pcardTagsHtml()`
  (§2, §4).
- The read-only echo, second child of `.node-body`, after the cost chip and before the risk-mark
  echo (§5.a).
- The single toggle block on `agent`/`augmented`/`tool`/`gate`, positioned per §5.b's convention
  (after must-stay-human where present, before risk marks — a one-slot reorder of the existing
  risk-marks block), with the discrete toggle → undo → re-render → persist path (§6).
- The display label, tooltip, and toggle hint text (§3, §5.b).
- No port change, no edge-rendering change (§7) — confirmed in scope as "nothing to build," not
  left open.

Nothing here needs a schema version bump or a new `localStorage` key — `config.offFlow` itself is
decision 29's contract, not this document's. `data` builds straight from this spec plus decision
29 §1/§6 for the data-layer contract (validation, `legend`, the Scrum baseline seed and `.json`
sibling).

## Smallest shippable slice I recommend

Ship the chip (both shells) and the toggle together — same "don't ship half a card shape"
reasoning `ux/11` and decision 15/17 already established; a chip with no write surface, or a
toggle with no visible result, both fail the crawl bar on their own. Build and look at the five
Scrum-baseline ceremonies first (§8) — they're the acceptance test decision 29 §9 item 6 left open,
and the case this spec was designed against, not a hypothetical.
