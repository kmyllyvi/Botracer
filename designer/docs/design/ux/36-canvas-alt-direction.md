# ux/36 - Canvas, alternative visual direction "B: Quiet ledger"

Status: proposed sketch for Paper, not built. Author: BELLE, 2026-11-11. Draws one frame (1440x900, Canvas view) plus one
second artboard (expanded card). Changes no function and no data. Header is ONE row (Kimmo's decision, overriding ux/34's three rows).

Grounding: one `WebSearch` (TinyFish tools were not exposed in this run). It confirmed only that products keep the current
context always visible and keep switching apart from managing; it did not verify any product's one-row breadcrumb-with-dropdowns.
The breadcrumb treatment below is reasoned from this app's own selects, not a verified comparison.

## Mood and why it differs from A

**Mood: quiet ledger.** A is Swiss signage: black 2px rules, square corners, slabs of saturated colour, one yellow accent.
B is an accountant's drafting sheet: warm paper, 1px hairlines, soft radii, colour only as small marks (a stripe, a dot, a
word), the ink colour doing the emphasis. Same information, far lower volume, so the *meaning* marks (decision, risk, flow
state) can be told apart by shape and position rather than by shouting.

## Tokens

| Token | Hex | Role |
|---|---|---|
| ground | #F6F3EC | canvas and page |
| surface | #FFFFFF | cards, inspector, menus |
| ink | #1F2430 | text, connectors, selection ring, active tab underline (no separate accent colour) |
| dim | #6B6F7A | eyebrows, captions, descriptions |
| hairline | #DAD5C9 | every border, lane edges (1px) |
| wash | #EFEBE0 | neutral fact chips, hover, lane alternate tint (#F1EEE5) |
| agent | #3B5BDB | cobalt stripe, eyebrow, icon dot |
| human | #D9622B | orange |
| tool | #1E8E5A | green |
| augmented | half #3B5BDB over half #D9622B | stripe split top/bottom, icon dot split |
| trigger / output | #4A5160 | slate |
| kept-human (decision) | fill #FBE9C6, text #7A4B00 | the only warm-amber element on the page |

Dark mode, one line: ground #15171C, surface #1E2128, ink #ECE8DD, dim #9A9DA6, hairline #343842, type hues lightened about 12%, amber fill #3A2C12 / text #F2C879.

**Type (Google Fonts only; both already loaded by index.html):** Instrument Sans for everything; IBM Plex Mono for every number,
cost and id. Sizes: eyebrow 10/600 caps +0.08em; card title 14/600; description 12/400 dim; chip 12 mono 500; inspector title 20/600;
big cost 30 mono 500; header values 14/600, header captions 10/600 caps dim; body 13.
**Shape:** 4px grid. Card radius 10, inspector panels 12, inputs/buttons 8, fact chips 999 (round), risk chips 2 (square).
Borders 1px hairline; shadow only on cards `0 6px 14px -8px rgba(31,36,48,.18)` and the floating palette.

## Frame, top to bottom (1440x900)

**Header, 56px, white, 1px hairline below. One row, three zones.**
- Left, x=16: logo mark 28px (ink rounded square, white "W") + no wordmark.
- Breadcrumb, x=64..~520: three native selects styled as text, **each with its own caption stacked above its value** (fixes
  "placeholder is not a label"): `PROJECT / Example team v`, `WORKFLOW / Scrum SDLC v`, `LEVEL / L2 . walk v`. Widths 144 / 160 /
  112, separators a 1px hairline slash, 16px gap. No fill at rest; hover = wash fill, radius 8; focus = 2px ink ring. The value is
  14/600 ink, the chevron 10px dim. This reads as a breadcrumb (left to right, narrowing) while every segment is a real select
  with its action entries ("New project...", "New workflow...", "Create L3 from L2") as the last items after a rule. Level is
  the only segment whose value changes the document, so it is the only one with a small round wash pill behind "L2".
- Tabs, centred x=~620..960: Canvas, Tools, Analysis, Compare as **text tabs, 14/600, 2px ink underline on the active one**
  (no segmented box; A used a box).
- Right, x=~1000..1424: Undo, Redo (32px icon buttons), then text menus `Layout v`, `Level v`, `File v` (13/500, no border,
  wash on hover, 8px radius). No file name and no Est. cost chip.

**Canvas, x=0..1104, y=56..856 (800px high).** Ground colour, no grid.
- Five lanes, 220px each, left to right: **Plan, Build, Test, Deploy, Operate**. Lane header 32px: caption `Plan` 12/600 dim caps,
  left-aligned at 16px, no numerals. Lanes are tinted columns, alternating ground / #F1EEE5, separated by 1px hairline; no dashes.
  Dragging a header into a lane still tags the stage (unchanged).
- **Palette is not a rail.** It is a floating pill, 560x44, bottom-centre of the canvas (x=272, y=56+800-60), white, hairline,
  radius 22, shadow. Contents: `Add` (dim 12) then six labelled chips, each an 8px type-colour dot + word: Trigger, Agent,
  Augmented, Tool, Human, Output. Words, not just colour.

**Inspector, x=1104..1440 (336px), y=56..856,** white, 1px hairline left. Detail below.

**Baseline row, 44px, y=856..900,** wash fill, 1px hairline above, not black. Left label `Compared with L0 . baseline` (12 dim),
then four plain statements 13, 24px apart: **18% cheaper**, **34% fewer human hours**, **9 > 5 human touchpoints**,
**2 oversight gaps**. The figure is 600 weight ink, the words 400 dim. No colour on any of them (B does not even tint
"cheaper"; the page has one warm hue and it is reserved for decisions).

## Sample content and placement (canvas coordinates, origin = top-left of canvas, lane header occupies y 0..32)

Collapsed card = **188x104** (trigger/output 188x76), x = lane left + 16.

| Lane | Card | x,y |
|---|---|---|
| Plan | Trigger "Story is ready" | 16, 100 |
| Plan | Human "Write the story" EUR 84, 45 min | 16, 232 |
| Build | **Agent "Implement the ticket"** EUR 212 / sprint, x40, Claude Code, Reasoning: high - **selected** | 236, 232 |
| Test | Augmented "Review the change" EUR 96 / sprint, Stays human | 456, 232 |
| Test | Tool "CI pipeline" EUR 0 | 456, 392 |
| Deploy | Human "Approve prod deploy" EUR 31, MONEY | 676, 232 |
| Deploy | Output "Shipped increment" | 676, 392 |
| Operate | Human "Retro", off flow (dashed card + tab) | 896, 232 |

**Connectors:** elbow (orthogonal, 8px corner radius), 1.5px ink at 70% opacity, a 4px ink dot at the out-port and a small solid
triangle arrowhead at the in-port, ports on the card's vertical centre. Edges: Trigger > Write (down), Write > Agent, Agent >
Review, Review > CI (down), CI > Approve, Approve > Output (down). Retro has none (off flow).

## Card anatomy (collapsed, 188x104, white, 1px hairline, radius 10, padding 12 left of a stripe)

- **Left stripe 4px**, full height, type colour (augmented: top half cobalt, bottom half orange; trigger/output slate). Not a top bar.
- Row 1: 8px type dot + eyebrow `AGENT` in the type colour.
- Row 2: title 14/600 ink, max two lines.
- Row 3: one dim 12 line (the derived description, e.g. `Reasoning: high`); omitted when empty.
- Row 4 chips, wrapping, 22px high, **four visibly different families:**
  1. **Facts** - round wash pills, mono: `EUR 212 / sprint`, `x40`, `Claude Code`, `45 min`.
  2. **Decision (must stay human)** - round **amber** pill with a small person glyph, word `Stays human`. The only warm fill anywhere.
  3. **Risk marks** - **outlined square** chips (radius 2, 1px ink, transparent, mono caps 10): `MONEY`, `CUSTOMER-FACING`, `IRREVERSIBLE`, `PERSONAL DATA`. Never filled, never coloured.
  4. **Flow state** - not a chip at all: a **tab hanging off the card's top-left edge** (wash fill, 10 caps dim, rounded top corners, 20px high) reading `<-> OFF FLOW` (glyph ↻) or `ADVISORY` (glyph ↳), and the card body gets a **dashed 1px border at 80% opacity**. In the flow = no tab, solid border.
- **Selected:** 2px ink ring with a 3px ground-colour gap outside the border (A used yellow). Highlight priciest node: unchanged rule, shown as a 1px ink underline under the cost chip.

This fixes problem 3: filled round amber = decision, outlined square = fact about harm, tab + dashed card = where the step sits
in the flow. Three shapes, three positions, one warm colour.

## Expanded card (second artboard, 300x~640, placed beside the frame; shows **Augmented "Review the change"**, because it carries every row)

Chosen over the selected agent because the agent has no minutes or people inputs; note under the artboard: "agent card = this
minus Minutes, People, Stays human". Contents, top to bottom, padding 16, rows 12px apart:
1. Header: stripe + dot + `AUGMENTED`, right: note and delete icon buttons (24px), collapse chevron.
2. Title input (bold 14, underline-only field) `Review the change`.
3. Cost chip line `EUR 96 / sprint` (mono 18), then echo line dim `= N min of a person's time, each time` (empty until minutes set; draw it hidden).
4. Flow-state: 3-segment control, 32px, hairline outer, ink fill on the active segment: `In the flow | Advisory | Off flow` ("In the flow" active).
5. `Tool` select (Claude Code), `Model reasoning` select (`high`), each with a 11 caption above (real labels).
6. `Whole-step minutes per person, each time` number input (mono, 0), `People` input (1), `Times / sprint` input (placeholder 40).
7. `Stays human` toggle row: switch left, amber when on (on in this sample), caption `A named person keeps this step.`
8. Risk marks: 2x2 grid of outlined square toggle buttons, off = hairline, on = ink border + ink check; all off in sample.
9. Free-text fields: `Label` / `Value` pairs (two rows, e.g. `Typical role`), `+ Add field` text button.

**Editing rule (AGENTS.md):** the title, minutes, people, times, field label/value and tool-name inputs are continuous-typing; they
mutate state in their own `input` listener and must not call `renderNodes()` (focus is lost). Tool/reasoning selects, flow
segments, toggles and risk marks are discrete (undo, `renderNodes()`, persist).

## Inspector (336px, padding 20)

1. Eyebrow `STEP . AGENT` (dim caps, agent-colour dot), title `Implement the ticket` 20/600.
2. **Block "This step"** (white, 1px hairline, agent stripe on its left, radius 12): caption `THIS STEP, PER SPRINT`, `EUR 212` in
   30 mono, line `x40 times, Claude Code, Reasoning: high`.
3. **Block "Whole pipeline"** (**ground-tint fill, no stripe, smaller**, visibly one level up; pinned directly below, 8px gap):
   caption `WHOLE PIPELINE . L2 WALK`, `EUR 1,840 / sprint` 18 mono, dim line `Includes AI seats: Claude Team EUR 30 x 8`.
   Step block is white and large, pipeline block is recessed and small, so the step can never be mistaken for the total (fixes problem 4). With nothing selected, the pipeline block is shown alone, in the white style.
4. `WHERE THIS SITS`: three labelled fields Project / Workflow / Level (Project and Workflow are continuous-typing, `persist()` only; selects refresh on change).
5. `AI SEATS`: row `Claude Team   EUR 30 x 8 seats`.

## Fixes to A's problems

1. One-row header: stacked caption-over-value segments; real selects; actions as last entries.
2. Five lanes incl. Operate (Retro lives there).
3. Four chip families by shape/position; one warm hue reserved for decisions.
4. Step block large and white, pipeline block recessed and labelled "Whole pipeline".
5. Instrument Sans + IBM Plex Mono.
6. Expanded augmented card drawn on its own artboard with every control.

## What this direction trades away vs A

- Less punch at a glance: no 2px black frames or slab colour, so the 30-second demo reads calmer, less poster-like.
- Palette loses the labelled left rail's constant presence; the floating pill can be missed until someone looks at the bottom.
- Lane headers and the baseline row are quieter; the baseline numbers no longer own a full-width black bar.
- No yellow accent, so selection relies on an ink ring and may be weaker on a busy canvas.
- Two-line header segments make the breadcrumb taller-looking and cost about 60px more horizontal room than a flat breadcrumb.
- Soft radii and shadows are less distinctive and read more like a generic SaaS tool.

## Crawl vs future

All of the above is restyle of existing elements and controls (shipping slice: tokens, stripe, chip families, flow-state tab,
inspector split). Nothing here adds a feature. The floating palette and the stacked-caption header segments are layout changes
that `data` can defer without losing the direction.
