# ux/38 - Six must-fix UI checks (U3, U4, U5, U6, U7, U9)

Status: built, all six (decision 79). Author: BELLE, 2026-11-13. Product name: Botracer Designer.
Source of the checks: `loop/publish/WFD-ui-ready.md` (decided must-fix list D-A). Target look: `design/designer/`
(Direction A: square corners, 2px ink borders, yellow mark; frames `01-canvas.png`, `05-expanded-card.png`).

Grounding: read `designer/AGENTS.md` (first 577 of 1413 lines: the sections on the header, node cards, connections, stage
bands, inspector and savings engine), spec 37 for format, and the real CSS/JS in `index.html` (line numbers below are from
the 2026-11-13 file and will drift; search by the name). **No live web check was run for the header (U3):** this spec
rests on the Direction A target frame and on the file's own structure, not on a fresh look at how other tools lay out a
one-row header. If the PM wants that grounding, it is a 15-minute follow-up and would not change the slice below.

**Hard rules for every slice below**
- No figure and no calculation changes. Every number shown is read from an existing function: `nodeDesignCost()`,
  `stepCount()`, `stepPeople()`, `pipelineTotals()`, `nodeCostChipText()`, `money()`, `iterationUnit()`. Nothing new is
  computed.
- Single file, `file://`, no library, no build step. Everything is plain DOM, CSS and SVG.
- All visual overrides go in the existing marked Direction A block(s) at the end of `<style>` (search "Direction A"), as a
  third marked block "ux/38". Do not edit the older rules above it.
- Node internals rule: anything that touches a card's inputs must not re-render during typing. Where a slice touches node
  editing, it says so.

Recommended build order (each is independent, smallest first): U5, U9, U7, U3, U6, U4.

---

## U3 - Header is one row in every view

**Today.** `<header class="topbar">` holds `.topbar-row1` (64px: brand, `#viewToggle`, `#openFileName`), `.topbar-row2`
(`#workflowTopbarControls`: the `#pipelineIdentity` breadcrumb with `#projectSelect`, `#workflowSelect`, `#levelNav`) and
`.topbar-row3` (`#workflowTopbarActions`: Undo, Redo, Layout, Level, File menus). `setView()` hides both `.wf-only-controls`
rows on Tools and Compare, so the header is 64px there and about 176px on Canvas and Analysis.

**Change (crawl, ships).**
1. One row. In the markup, delete the two row `<div>` shells and put their children into `.topbar-row1`, in this order:
   brand, `#viewToggle`, then a `<div class="wf-only-controls" id="workflowTopbarControls">` wrapping the existing
   `#pipelineIdentity`, then `.topbar-spacer`, `#openFileName`, then a `<div class="wf-only-controls"
   id="workflowTopbarActions">` wrapping Undo, Redo and the three menus. Keep every id, `data-menu`, `aria-*` and the hidden
   `#fileImport` input unchanged. The existing rule `.wf-only-controls{ display:contents }` already makes these wrappers
   transparent to the flex row, and `setView()` needs **no change**: it already hides all `.wf-only-controls` on Tools and
   Compare, and `.view-only-workflow` still hides Layout outside Canvas.
2. Order puts the tabs at the same x in all four views (brand then tabs come first and never hide), so the tabs do not
   jump when the identity group appears or disappears.
3. CSS: delete the `.topbar-row2/.topbar-row3` height, border-top and `display:flex` rules (about lines 337, 342-343, 1656)
   and the `@media (max-width:740px){ .topbar-row2{...} }` rule (about line 443). Row height stays `.topbar-row1{height:64px}`;
   `.topbar{border-bottom:2px solid var(--ink)}` stays. Gap in the row 20px between groups, 8px inside a group.
4. The breadcrumb keeps a real caption on each select (standing rule: a value-bearing control gets a caption, not a
   placeholder). To fit one row, **stack the caption above the value** instead of beside it: `.crumb{display:flex;
   flex-direction:column;justify-content:center}`, `.crumb-cap` as today (10px uppercase, `var(--dim)`), select 28px high
   below it. The Level select keeps its ink-filled look (`.crumb-level`). Widths: Project and Workflow selects
   `min-width:14ch; max-width:22ch; flex:0 1 auto` with ellipsis; the full value stays in `title`. Never shrink either
   below 14ch to make room (see the topbar-select lesson in `ux/15`).
5. `#openFileName` is secondary: `max-width:16ch`, ellipsis, `title` = full name; the existing rule that hides it at
   `max-width:1100px` stays.
6. Supported width for this slice: 1280px and up. Row content must not wrap. Below 1280px the Workflow select shrinks to
   its 14ch floor and `#openFileName` is already hidden; what happens on a phone is L5, later.

**Acceptance (one minute).** Open at 1440x900. Click Canvas, Tools, Analysis, Compare in turn. (a) In the console,
`document.querySelector('.topbar').offsetHeight` returns the same number every time (66: 64 plus the 2px rule). (b) The
view tabs do not move sideways between views. (c) On Canvas and Analysis, Project, Workflow and Level each show a caption
and a readable value (no `…` on "Example team", "Scrum SDLC", "L2 · walk"); Undo, Redo, Layout (Canvas only), Level, File
are in the same row. (d) Open the File menu and the Level menu: both still open and work.

**Deferred.** Showing the breadcrumb read-only on Tools and Compare; phone layout; folding Undo/Redo into a menu; changing
what is in the menus.

---

## U4 - Clicking a card shows that step in the right panel

**Today.** A plain click on a collapsed card head expands it in place (`bindHeadDrag(..., clickExpands=true)`, the `else if
(clickExpands)` branch calling `setNodeCollapsed(n.id,false)`). The panel (`#inspector`, `#inspectorBody`, heading "Budget &
tooling") only ever shows the whole pipeline.

**Change (crawl, ships).** Add a "selected step" block at the top of the panel. It is **read-only** (no inputs), so it is
safe to rebuild on every keystroke.

*State.* One module-level `var selectedId = null;` next to `nodeCollapsed`. Session-only: not in `pipelineDoc()`, not in
`snapshotWorkspace()`, not persisted. Helpers `selectNode(id)` and `clearSelection()` toggle the class `is-selected` on the
`.node` (class toggle only, no `renderNodes()`, same pattern as `setNodeCollapsed()`) and call `renderStepPanel()`.
Cleared by: `loadWorkspace()` (pipeline switch), a click on empty canvas (`click` on `#canvas` or `.stage-band` when the
target is not inside a `.node`), the Escape key (after the existing Escape handling closes menus and cards), deleting that
node (`.node-del` handler), and in `restoreSnapshot()` when the id no longer exists in `nodes`.

*Gesture.* In `bindHeadDrag`'s no-movement branch, replace `setNodeCollapsed(n.id,false)` with `selectNode(n.id)` on the
collapsed head. **Selecting no longer expands.** The chevron (`[data-role="collapse-toggle"]`) still expands/collapses, and
expanding a card also selects it. A mousedown anywhere else on the card body (tags row, description) also selects, with the
same no-movement rule. A drag still only moves the card.

*Markup.* New first child of `#inspectorBody`: `<div class="step-panel" id="stepPanel" hidden></div>`. `renderStepPanel()`
fills it, and is called from `selectNode()`, `clearSelection()` and **the tail of `renderInspector()`** (the convergence
point every continuous-typing listener already reaches, so the figures stay live while someone types in the expanded
card). It reassigns `innerHTML` of `#stepPanel` only; it contains no input, so focus is never lost. The title input's
existing `input` listener should also patch `#stepPanel .step-title` with `textContent`, like it patches the pill echoes.

*Content, top to bottom* (frame `01-canvas.png`; use the same classes as the rest of the panel and Direction A tokens):
1. Caption line `{TYPE_LABEL[type]} · selected`, 11px uppercase `.12em`, colour by type exactly as `.pcard-eyebrow` already does
   (`--cobalt` agent, `--orange` human actor, `--green` tool, `--ink` otherwise). Right-aligned text button
   "Show whole workflow" (`.vr-link` look) calls `clearSelection()`.
2. Step name, 24px, weight 800, `letter-spacing:-.02em`, wraps (never truncates).
3. Caption "THIS STEP, PER {UNIT}" then the cost, mono, 40px, weight 800: `money(nodeDesignCost(n, currentRuns(),
   currentRate()))` and `per {iterationUnit(currentIteration())}` in 14px. For trigger, tool and output the value is
   `money(0)` with the line "Not priced: triggers, tool calls and outputs carry no recurring cost." (the existing engine
   comment says the same). For an agent on a subscription the value is `money(0)` and the line is the existing
   `nodeCostChipText(n, runs, rate)` text ("On subscription"), plus "Seats are counted in the whole-pipeline figure below."
4. One mono meta line, dot-separated, each part only when it exists: `×{stepCount(n, runs)} per {unit}`; `{stepPeople(n)}
   people` when > 1; `{manualMinutes} min each` (gate, augmented); `agentModelDisplayText(n)` (agent, augmented; this is
   the "Reasoning: high" / tool identity text the card already shows); `{money(api)} per run` for agent/augmented in API
   mode; `rate {money(currentRate())}/h` for gate and augmented only (it is the rate that prices their minutes).
   This covers "its runs and rate".
5. Box, `background:var(--surface-2)`, 2px ink left rule or no border (as the frame): caption `WHOLE PIPELINE · {level label}`
   (`LEVELS` label, e.g. "L2 · walk"; omit when unfiled), `money(pipelineTotals().design)` mono 28px weight 800
   `per {unit}`, and a mono line `seats {money(seatsPerIteration)} + steps {money(design - seatsPerIteration)}`
   (both parts already returned by `pipelineTotals()`; the subtraction is display only).
6. Text button "Open card to edit" (expands the card and scrolls it into view). The panel is a reading surface; editing stays
   on the expanded card, which is why no input is duplicated here.

Everything under the block ("Where this sits", Iteration, Runs, Currency, Rate, Subscriptions, ledger) stays exactly as it
is; the new block sits above it. With nothing selected `#stepPanel` is `hidden` and the panel is as today.

*Selection look.* `.node.is-selected{ box-shadow:0 0 0 3px var(--ink), 0 0 0 7px var(--yellow); }` (ink inner ring, yellow
outer ring, no outline-offset tricks). The existing priciest highlight is a yellow ring (`.node.node-priciest`, about line
1753); the ink inner ring is what tells a selected card apart from the priciest one. Both can be true at once.

**Acceptance (one minute).** Walk example, nothing selected: panel as today. Click "Implement the ticket": the card stays
collapsed with the double ring, and the top of the panel reads "AGENT · SELECTED", the name, a cost per sprint, a meta line
with its times per sprint, and "WHOLE PIPELINE" with the same total the Analysis view shows. Click a tool card: shows
`€0` with the "Not priced" line. Click empty canvas, press Escape, or "Show whole workflow": block disappears. Expand a
gate card with the chevron and type in its minutes: the panel's cost updates while the cursor stays in the box. Switch
levels in the header: no selection carries over. Compare the step cost on the card chip and in the panel: identical.

**Deferred.** Editing in the panel; keyboard selection (Tab/arrow between cards, L6); multi-select; showing the step's
share of the total.

---

## U5 - Right panel reads at a glance

**Today.** `.iteration-row-top{display:flex;justify-content:space-between}` puts the long label and its `.sub` help beside
inputs of 96 + 56 + "weeks" (about 190px) in a 276px column, so the help text is squeezed to about 68px.
`.iteration-note` is a `.sub` placed **outside** `.iteration-row-top`, where the scoped rule `.iteration-row-top .sub{
font-size:.68rem }` does not reach it, so it inherits the 17px body size.

**Change (crawl, ships).**
1. Stack the Iteration row: `.iteration-row-top{ flex-direction:column; align-items:stretch; gap:6px; }`. Label and help
   text get the full width; `.iteration-inputs` sits on its own line below, left-aligned (`justify-content:flex-start`).
2. Note size: `.iteration-note{ font-size:.68rem; line-height:1.4; color:var(--text-dim); margin-top:6px; }` (same size and
   colour as every other `.sub` help line in the panel). Keep `:empty{display:none}`.
3. Sweep the same fault in the neighbours, in the same block: scan `#inspectorBody` for any `.sub` or note that sits outside
   its `*-row` parent and renders at body size, and any label column narrower than 120px at the panel's 308px width.
   Known others to check: `.runs-row`, `.rate-row` (Wait per pickup, long hint), `.subs-head`, `.where-hint`. Apply the same
   stack rule only to a row that fails the 120px test; leave the passing ones alone.

**Acceptance (one minute).** Nothing selected, panel scrolled top to bottom at 1440 wide: the Iteration help text spans the
panel width (no word column narrower than about half the panel). In the console, `getComputedStyle(
document.getElementById('iterationNote')).fontSize` is about 11.6px or less once a note shows (type a name with no weeks
to make it appear), and is smaller than the label's size. No other help line is larger than its label.

**Deferred.** Re-ordering the panel; collapsing rarely used rows (Currency, Wait per pickup) behind a disclosure.

---

## U6 - Wires don't cross cards

**Today.** `drawConnections()` draws one cubic bezier per connection from `portPos()` (out: `n.x + NODE_W`, in: `n.x`, y =
`n.y + 25`, a fixed point near the top of the card) with control offset `max(40, dx/2)`. A long edge sweeps over every card
in between and passes behind it (the SVG is below `.node`).

**Layout facts the rule relies on.** `autoLayout()` places cards in columns `COL_W=306` apart; cards are `NODE_W=236` wide, so
the gutter between two columns is 70px and holds no cards. Rows are `ROW_H=240` apart; collapsed cards are 86 to 212px
tall. A card's real size is read from its element, not estimated.

**Change (crawl, ships).** Replace the path computation in `drawConnections()`. Same loop, same `.conn-hit` / `.conn-visible`
pair, same click-to-delete handler (including `pushUndo()`, `splice`, `persist()`). Only `d` changes, plus an arrowhead.

*Measure first.* At the start of `drawConnections()` build `rects[id] = {l,t,r,b}` for every node from its element
(`el.offsetLeft`, `el.offsetTop`, `el.offsetWidth`, `el.offsetHeight`; fall back to `n.x`, `n.y`, `NODE_W`, 120 if the
element is not in the DOM yet). Port y stays the existing value `top + 25` so the wire meets the port dot (the dots remain
the drag-to-connect handles; the temporary drag wire keeps its bezier, unchanged).

*Routing rule, in this order; the first that applies wins.* Let S be the source rect and T the target rect.

1. **Straight.** If T is in the next column (T.l >= S.r + 24) and the port y values are within 2px: one horizontal line
   from (S.r, y) to (T.l, y).
2. **Neighbour elbow.** If T.l >= S.r + 24 (any forward edge) and the elbow's three segments touch no other card: path
   `M S.r,ys  H gx  V yt  H T.l`, where `gx = S.r + (T.l - S.r) / 2` (the middle of the gutter). The two horizontal runs and
   the vertical run all lie inside the gutter between S and T, so for a true neighbour no card can be in the way.
3. **Stacked in one column.** If the two cards overlap horizontally by at least half a card width and T is below S, and no
   other card lies between them in that column: straight vertical from (cx, S.b) to (cx, T.t), where `cx` is the centre of
   the horizontal overlap. This is the down-arrow in frame `01-canvas.png`.
4. **Bypass (everything else).** Covers edges that skip a column, edges that would touch a card in rules 2 or 3, same-column
   edges with a card between them, and back-edges (rework loops, targets to the left or above). Route through the gutters
   and one lane under all cards:
   `M S.r,ys  H (S.r + 14)  V laneY  H (T.l - 14)  V yt  H T.l`,
   with `laneY = maxBottom + 24 + 10 * k`, where `maxBottom` is the largest `b` of any card and `k` is the index of this
   bypass wire among the bypass wires (0, 1, 2 ... in `conns` order) so parallel lanes don't overlap. For a back-edge or any
   edge whose target is not to the right, swap to the right side of the target: end at `T.r` instead and approach it from
   the gutter on T's right (`... V yt  H T.r`), so the arrowhead enters from the right and never crosses T.
   The vertical legs run in the gutter beside the source column and beside the target column, where no cards sit after
   Tidy. The wire can therefore only touch a card the person has dragged into a gutter by hand; that is accepted for crawl
   (no collision avoidance, same stance as the existing "no node-overlap prevention").
5. **Fan-out.** Wires that share a vertical gutter leg get a small horizontal offset so they don't overlap: sort the wires
   that use the same gutter by source y; wire i of m uses `gx + (i - (m-1)/2) * 8`, clamped to stay within 6px of the gutter
   edges. If two wires leave the same port, they share the first horizontal run, which is fine.

*Arrowheads and style.* Put one `<defs><marker id="connArrow" markerWidth="8" markerHeight="8" refX="7" refY="4"
orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L8,4 L0,8 z"/></marker></defs>` in the static `<svg id="connSvg">`
markup, and change `svg.innerHTML = ""` to remove only `path` children (it would delete the marker otherwise). `.conn-visible`:
`stroke:var(--ink); stroke-width:2; fill:none; stroke-linejoin:round; marker-end:url(#connArrow)`; the marker path
`fill:var(--ink)`. Dark theme: `--ink` already flips, so the same token works. `.conn-hit` unchanged (14px transparent
stroke).

*Redraw triggers.* Card heights now matter, so `drawConnections()` must also run after `setNodeCollapsed()` (a card growing
or shrinking) and at the tail of `updateNodeCostChips()` only if it already changes card height (it does not; skip). It
already runs from drag, render and Tidy.

**Acceptance (one minute).** Seeded walk example (14+ edges), Stage view on, then Tidy, then Stage view off: trace each wire
with a finger. Every wire runs in the gaps between columns or in the one lane under the cards; none passes over or behind a
card. Each wire ends in an arrowhead on the target card. Then drag one card two columns to the right: its wire switches to
the lane route and still touches neither card. Click a wire: it deletes (Undo brings it back). Expand a card: wires follow
its new height.

**Deferred.** Collision avoidance for cards the person parks in a gutter; a top lane for upward edges; dashed styling for
rework back-edges; routing the temporary drag wire; rounded corners on elbows; minimum lane length optimisation.

---

## U7 - Expanded card shows its type label and title in full

**Today.** The expanded card is 236px wide (`NODE_W`). Row 1 (`.pcard-head-row1` inside `.node-head-2row`) holds the eyebrow
(`flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis`), the stage chip, the note button (24px) and the delete
button (24px) with 14px left and 34px right padding. After the two buttons and the chip, "HUMAN ACTOR" at 11px with
`letter-spacing:.12em` gets about 60px and ellipsis cuts it to "HUMAN …".

**Change (crawl, ships).**
1. Expanded width 300px, as the target frame `05-expanded-card.png`: `.node.is-expanded{ width:300px !important; }` (the inline
   `style.width = NODE_W` set in `renderNodes()` is why `!important` is needed; do not change `NODE_W`, layout and column
   maths stay as they are). The card grows to the right and floats above its neighbours as today (`z-index:2`). Wires follow
   because U6 measures `offsetWidth`.
2. Eyebrow never truncates: in the `.pcard-expanded` scope, `.pcard-eyebrow{ flex:0 0 auto; overflow:visible;
   text-overflow:clip; white-space:nowrap; }`. The stage chip takes the slack: `.node-stage-chip{ flex:0 1 auto; min-width:0;
   overflow:hidden; text-overflow:ellipsis; }`. The type label wins over the chip when space is short.
3. With 300px the row is: 14 pad + "HUMAN ACTOR" (about 95px) + chip (about 60px) + two 24px buttons + gaps + 34 pad, which
   fits. If Stage view is on (lanes already say the stage), also hide the expanded chip the way line 1917 already hides the
   collapsed one: `.stage-bands:not([hidden]) ~ .node .pcard-expanded .node-stage-chip{ display:none; }`.
4. Title: stays a single-line input at 19px. With 300px it fits titles up to about 24 characters; the full text remains in the
   `title` attribute. If any seeded title in the four Scrum documents is still cut, drop `.pcard-expanded .node-title` to 17px.
   Making the title wrap (an auto-growing text area) is **not** in this slice because it changes the node-editing input.
   This slice does not change any input element, so focus handling is untouched.

**Acceptance (one minute).** Walk example. Expand "Write the story" (human actor), "Implement the ticket" (agent) and the
trigger card. Each shows its full type label ("HUMAN ACTOR", "AGENT TASK", "TRIGGER") with no `…`, with and without Stage view,
and the title reads in full. Expand a card that has a stage chip with Stage view off ("OPERATE" is the longest): label still
complete. Click a neighbouring card: the expanded card still floats above it.

**Deferred.** Wrapping titles (auto-grow field); a per-card width the author can set; letting the stage chip move to its own
line.

---

## U9 - Empty states use the square, 2px-ink look

**Today.** Four empty boxes use a thin dashed border (`1px dashed var(--border)`), centred text, small type:
`.compare-empty` (about line 1565), `.analysis-empty` (1419), `.board-empty` (583) and `.empty-inspector` (1062, plain text,
no box). The visitor in U1 sees `.compare-empty` if their group has one level.

**Change (crawl, ships).** One shared look in the ux/38 override block, for `.compare-empty, .analysis-empty, .board-empty`:
- `border:2px solid var(--ink); border-radius:0; background:var(--surface); box-shadow:none;`
- `text-align:left; padding:24px 28px;` (Swiss signage is flush left; the old centred layout goes)
- headline `p:first-child`: 16px, weight 800, `letter-spacing:-.01em`, `color:var(--text)`, margin `0 0 8px`
- body `p.sub`: 14px, line-height 1.5, `color:var(--text-dim)`, `margin:0`
- `.compare-empty` keeps its `max-width:480px` (the box stays a readable column), left-aligned in `.compare-inner` rather
  than centred (`margin:40px 0 0`).
- `.empty-inspector`: leave unboxed, as it is inside a panel that already has its own ink rule; just ensure 13px and
  `var(--text-dim)`. (Not part of the check.)

*Copy (text only, optional but recommended; `compareEmptyHtml()`):*
- One level: headline "Only one level so far." Body: `"{Project › Workflow}" has one level. Add L1, L2 or L3 of the same
  workflow and they line up here.` Add a second sentence: "On Canvas, choose Create L… from L… in the Level box."
  (The Level box is hidden on this view, hence the pointer to Canvas.)
- No workflow name: headline "This document has no workflow name." Body: "On Canvas, type one under Where this sits
  (for example Scrum SDLC), and give another level the same name."
Apply the same headline-plus-one-line shape to the other two empty states only if their copy is touched; do not rewrite them
in this slice.

**Acceptance (one minute).** Delete the crawl, walk and run seeds (or open any workflow with one level) and open Compare. The
message box has a solid 2px black border, square corners, left-aligned text with a bold headline. Put it beside the "Where
this sits" block or any card: the borders look like one family. Check dark theme: the border is the theme's ink, not black on
black.

**Deferred.** Illustrations; a "Create L2 from L0" button inside the empty state (would add a new action); the Analysis and
Tools empty-state copy.

---

## Smallest shippable slice (if only one thing can go)

Take **U5 + U9 + U7**: three CSS-only edits (one markup change for U7's width is CSS too), no JS, no risk to figures, each
passes its check in a minute. Then **U3** (markup move plus CSS deletions, `setView()` untouched). **U6** and **U4** are the two
that change a renderer and add state; ship U6 first (U4's selection ring and panel don't depend on it, but U7's wider
expanded card is what makes U6 measure widths).

## Open questions for the PM

1. **Does a click on a card select it only, or select and expand?** Recommended: select only; the chevron expands. This is what
   the target frame shows (selected card stays collapsed while the panel holds the detail) and keeps the canvas calm.
   Cost: editing a step now takes one extra click on the chevron (or "Open card to edit" in the panel). If that proves annoying,
   the fallback is one line (call `setNodeCollapsed(n.id,false)` as well).
2. **Expanded card 300px wide (target frame 05) instead of 236px?** Recommended: yes. It is the cheapest honest fix for the cut
   label, and the card already floats above its neighbours. No layout constants change.
3. **On Tools and Compare, keep the Project / Workflow / Level boxes and the menus hidden?** Recommended: yes for now. The
   header is the same height and the tabs do not move, which is what U3 asks. A read-only breadcrumb there is a later nicety.
4. **Bypass lane under the cards (one lane, bottom), or over them?** Recommended: under. It never meets the column headers
   ("01 Plan" ...) and Tidy leaves free space there. Back-edges (rework loops) share it; dashed styling is deferred.
5. **Selected ring: ink inner ring plus yellow outer ring, distinct from the priciest card's yellow ring?** Recommended: yes.
   Otherwise a selected card and the costliest card look the same.
6. **May `data` change the Compare empty-state wording (text only)?** Recommended: yes, as drafted under U9; it does not touch
   any figure.
7. **Minimum supported width for the one-row header: 1280px?** Recommended: yes, with the phone view left to L5. Below 1280 the
   Workflow select shrinks to its 14ch floor and the file name hides; nothing wraps.

## Decided (PM, 2026-11-13)

All seven open questions go with belle's recommendation:

1. A card click selects only; the chevron expands.
2. The expanded card is 300px wide.
3. On Tools and Compare the breadcrumb and menus stay hidden; U3 is about header height and tab position.
4. One bypass lane, under the cards. Dashed rework back-edges come later.
5. The selected ring is ink plus yellow, distinct from the priciest card's ring.
6. `data` may change the Compare empty-state wording (text only).
7. 1280px is the minimum width for the one-row header; phone stays in L5.

Build order: U5, U9, U7 (CSS), then U3, U6, U4. No figure or calculation changes.

```
decidedBy: PM (delegated by Kimmo)
decidedOn: 2026-11-13
```
