# 07 — Canvas stage bands (SDLC grouping on the workflow canvas)

**Reads with:** `decisions/11-canvas-stage-bands.md` (contract: `config.stage`, `autoLayout`
change, legend). This file is layout, states and copy; if the two disagree, the decision
file wins on data model, this file wins on pixels and words.

**Trigger:** Kimmo — "I actually like the tool view that has the stages named — that would be
nice also for the workflow — somehow visually have the nodes in right steps of the SDLC (at
least). By default but optional."

---

> **Revision — 2026-09-14 (Belle), interaction model changed.** BL-002 shipped with a
> per-node `<select>` dropdown (§3, below) as the only way to set `config.stage`, and bands
> that were reference-only backdrop — dragging a node across a lane never touched its stage
> (old §8: "No drag-to-retag"). Kimmo saw it and said: *"oh I wanted rather swimlanes/boxes
> than each node having stage dropdown. Drag n drop to right state/swimlane."* That is a
> rejection of the dropdown, not an addition alongside it — sections §2c, §3, §6, §7 and §8
> below are rewritten to match. The dropdown text that follows in §3 is kept, struck through,
> for build history; everything else in this file describes the *current* intended shape.
> Ships as BL-003 (new), not a re-open of BL-002.

> **Revision 2 — 2026-09-14 (Belle), lane width made dynamic.** BL-003 shipped drag-to-assign
> against fixed `COL_W`-wide lanes. Kimmo, immediately after confirming BL-003 worked: *"perfect!
> well almost, can the swimlane width be dynamic as well, so if a card goes <50% outside it
> widens so cards can also fit next to each other?"* Reproduced independently during BL-003
> verification: two LinkedIn-seed nodes dragged toward the Build lane landed overlapping —
> `COL_W` (306px) leaves only 70px of slack past a card's own width (`NODE_W`, 236px), not
> enough room to manually place a second card beside the first without it spilling out of the
> tinted band. New **§2d** below is the full spec. Ships as
> BL-004. Everything else in this file is
> unchanged by this revision — the contract, the drag-to-assign gesture, and Tidy's behavior are
> all exactly as BL-003 left them; only the *rendered width* of a lane, and how "which lane is
> this point in" is computed, change.

## 0. What this is not

The Tool stack board (`renderStageBoard`) is a **fixed kanban**: five columns, cards belong
to exactly one column, dragging a card between columns is how you retag it. The workflow
canvas is **freeform**: nodes are absolutely positioned, connections are bezier curves that
can go anywhere, and `AGENTS.md` explicitly rules out turning it into anything more rigid
(no pan/zoom, no forced layout). This spec does **not** turn the canvas into the tool board's
kanban — node position is never snapped or constrained by stage. It now *does* borrow the
tool board's drag-to-assign mechanic directly (not just its color vocabulary): a node's
`config.stage` is set by where you drop it, the same way a tool card's stage is set by which
column you drop it in. That is a narrower gap between the two views than the original spec
drew, and it is deliberate — it's the exact thing Kimmo asked for by naming the tool view as
the model to copy.

**Revision 2 addendum:** dynamic lane width (§2d) narrows that gap by exactly zero more — it's
a rendering fix, not a new mechanic. The tool board's columns stay fixed-width kanban columns;
only the workflow canvas's *already-freeform* lanes gain the ability to grow so their tint
doesn't lie about where a card actually is. `AGENTS.md`'s "no node-overlap prevention" rough
edge (Known rough edges) is explicitly **not** overturned by this — see §2d's overlap-avoidance
call.

## 1. Data model recap (full detail in decisions/11)

Every node gets an optional `config.stage`: one of `plan | build | test | deploy | operate`
(the existing `STAGES` array, unchanged) or unset. Unset is the default for every node type
and must look identical to how nodes look today when Stage view is off — no chip, no tint,
nothing added.

**Revision note:** the field and its vocabulary are unchanged. Only *how it's authored*
changes — see §3. **Revision 2:** the field and its vocabulary are unchanged again — §2d
changes only how lane geometry is *computed for rendering*, never the document.

## 2. Visual treatment

### 2a. The stage chip (unchanged — always on, per node, zero cost when unset)

When `config.stage` is set, the node header (`.node-head`) gets a small chip immediately
after the type icon and before the title input:

- Reuse the `.block-tag` pattern already used for the "Augmented" label in the block palette
  (small uppercase pill, `font-size:.6rem`, `font-weight:700`, `letter-spacing:.04em`,
  `padding:1px 5px`, `border-radius:5px`) — new class `.node-stage-chip` rather than reusing
  `.block-tag` directly, since the color is data-driven per stage, not fixed.
- Color: `background:var(--stage-{id}-bg)`, `color:var(--stage-{id})` — the exact five token
  pairs already defined for the tool board (`--stage-plan`/`--stage-plan-bg`, etc., both
  light and dark themes already exist — no new tokens to add).
- Text: the stage's short label (`Plan`, `Build`, `Test`, `Deploy`, `Operate`) — same string
  `STAGES` already uses for the tool board's column headers, so the two views always agree.
- Unset: chip is absent entirely (not an empty/gray "Unstaged" pill).
- Does not touch `.node-body`'s first-child slot, which `AGENTS.md` reserves for the money
  chip (`nodeCostChipHtml`) — this chip lives in `.node-head`, a different row.
- Does not touch `.node-priciest` — no interaction, both can be present at once.

### 2b. The stage bands — now the input surface, not just backdrop

A background layer inside `.canvas`, below `.node` and `#connSvg` (z-index under both), above
the existing dotted background:

- Five vertical swimlanes spanning the full current canvas height (`fitCanvasSize()`'s
  existing height), in fixed order Plan → Build → Test → Deploy → Operate, left to right.
  Each lane is `COL_W` wide (306px) **by default** — see **§2d, revised by BL-004**, for when
  and how a lane grows past that. A sixth, unlabeled trailing region (no lane drawn) holds
  anything dropped or laid out past the fifth lane — this is the "no stage" zone, see §3.
- Lane background: `var(--stage-{id}-bg)`, lane header reusing `.stage-column-head`'s type
  treatment, exactly as before (unchanged from the original spec).
- **Revision — always rendered when Stage view is on.** The original spec (and shipped
  decision 11/12) skipped drawing any lanes at all until at least one node in the pipeline
  was tagged, to keep an untouched pipeline's canvas looking unchanged. That call is
  **reversed**: the lanes are now the drop target that sets `config.stage` (§3), so a pipeline
  with zero tagged nodes still needs to show them, or there is no way to tag the first node.
  See §7 for the full reasoning — the "quiet canvas" property the old call protected is still
  available, just via the Stage view toggle (§2c) rather than via a tag-count check.
- Lanes remain otherwise passive: they do not constrain connections or clicks on empty canvas,
  and dropping a node in a lane never changes its `x`/`y` — only §2c's live highlight and the
  drop outcome (§3) are new; nothing about click-through, z-index, or connection routing
  changes from the original spec. **Revision 2:** still true — §2d changes lane *width and
  left offset*, never a node's `x`/`y`.

### 2d. Dynamic lane width — NEW, BL-004

**Problem this solves:** `COL_W` (306px) is only 70px wider than a card (`NODE_W`, 236px). A
card dragged near a lane's right edge sits mostly outside the tint, and two cards manually
dropped in the same lane have almost no room to sit side by side — they land on top of each
other, which is the bug Kimmo hit right after BL-003 shipped.

**What this does *not* solve — read before building.** This is **room-making, not
collision-avoidance.** `AGENTS.md`'s Known Rough Edges already names "no node-overlap
prevention" as an intentional POC gap, and Kimmo's own phrasing — "widens so cards **can**
also fit next to each other" — asks for a lane wide enough to make side-by-side placement
*possible*, not a shelf-packing engine that *does* the placing. This spec does not add
auto-placement, does not nudge a dropped card to a free slot, and does not detect or resolve
literal card-on-card overlap. If two cards still end up exactly on top of each other after
this ships, that's the user's own drop point, same as it is anywhere else on the canvas today
— the fix here is that the lane no longer *prevents* them from being dragged apart afterward
by being too narrow to hold both.

#### Trigger condition — precise

For lane `i` (`STAGES` index 0–4) with **default** right edge at `laneLeft(i) + COL_W`
(`laneLeft` defined below, §2d-iii), take every node `n` currently tagged to that lane
(`n.config.stage === STAGES[i].id`) and compute, per node:

```
localX   = n.x - laneLeft(i)            // node's left edge, relative to this lane's own left edge
rightEdge = localX + NODE_W              // node's right edge, same relative frame
overflow  = rightEdge - COL_W            // how far past the lane's *default*-width right edge the card sits
```

- `overflow <= 0` — card fits inside the default-width lane. No growth from this node.
- `0 < overflow < NODE_W * 0.5` — **exactly** Kimmo's "goes <50% outside": the card's own width
  is the yardstick, not the lane's. The lane widens to the snug width that fully contains this
  card: `neededWidth = COL_W + overflow`.
- `overflow >= NODE_W * 0.5` — the card is dangling mostly outside the lane it's tagged to
  (fifty percent or more of its own width past the default edge). Per the literal "<50%"
  condition, this does **not** trigger growth — a card that far out is arguably not really
  "in" this lane visually and chasing it would let one wildly-placed card blow the lane wide
  open. `neededWidth` from this node is `COL_W` (i.e., it's excluded from the max below).

A lane's actual width is the largest `neededWidth` across all its tagged nodes, floored at
`COL_W`:

```
laneWidth(i) = max( COL_W, max over qualifying nodes of (COL_W + overflow) )
```

**Growth direction: rightward only.** A card whose *left* edge pokes into the previous lane
(possible since `NODE_W` is close to `COL_W`) does not push that lane's boundary left. Left-
overflow is accepted as harmless: nodes render above bands (`z-index`, unchanged), so a card
straddling two tints just shows two colors behind one card — it never clips or looks broken,
and it's the same "position is free, bands are backdrop" property this whole feature has had
since §0. Chasing left-overflow too would require re-flowing every *earlier* lane's offset
retroactively, which is the one thing rightward-only avoids (see §2d-iii).

**When this recomputes — on render, not on every drag frame.** Lane width is **not** stored;
it's computed fresh, every time `renderStageBands()` runs, from whatever `nodes` currently
holds. `renderStageBands()` is called once per `renderNodes()` (a full re-render), and once
more explicitly at the end of a node drag's `onUp` (added by this spec — see change list in
decisions/11 §8) — **not** inside `onMove`. That means:

- A lane's rendered width is stable for the whole duration of a drag (whatever it was as of
  the last render) — dragging one card around never makes a lane visibly grow/shrink frame by
  frame. This avoids the thrash a live-recompute would cause and matches the existing
  "recompute only on drop" pattern `stageIndexForX`/`.drop-target` already uses for the tag
  itself.
- The moment you *release* the drag, `renderStageBands()` runs again and every lane's width
  updates to match the new reality in one step — including the lane the dragged card left,
  and the lane it landed in.
- Pressing Tidy, switching pipelines, toggling Stage view on, and reloading the page all also
  go through `renderNodes()` → `renderStageBands()`, so lane widths are always freshly correct
  after any of those, with zero additional bookkeeping.

#### Width growth mechanics — cumulative, rightward, computed left to right

Lanes are contiguous blocks, same as today, but a lane's left offset is no longer a fixed
`i * COL_W` — it's the sum of every earlier lane's *actual* (possibly grown) width:

```
laneLeft(0) = 0
laneLeft(i) = laneLeft(i-1) + laneWidth(i-1)     for i = 1..4
```

Because `laneWidth(i)` only depends on `laneLeft(i)` and lanes 0..i-1's already-resolved
widths, this is computed in one left-to-right pass — Plan first, then Build (using Plan's
resolved width), then Test, then Deploy, then Operate. No node's `x`/`y` is read or written by
this pass; it only produces five `{left, width}` pairs used to position and size the five
`.stage-band` divs.

**Known, accepted consequence — read before treating this as a bug.** Growing an earlier lane
(say, Build) pushes every later lane's `laneLeft` further right. A node already tagged to a
later lane (say, Test) keeps its stored `x` exactly as it was — this spec never moves a node —
but the Test *band* has now shifted right to make room for Build's growth. If that Test node's
`x` was close to the old default boundary, it can end up visually sitting in the widened Build
region's tint instead of Test's, even though `config.stage` still correctly reads `"test"`.

This is accepted, not fixed, for three reasons: (1) the data is never wrong — only the
background tint is momentarily cosmetic, `config.stage` and the node's own stage chip (§2a)
are unaffected and remain the source of truth; (2) bands have been "backdrop, not a container"
since §0 of the original spec — this is a sharper instance of a property this feature already
has, not a new one; (3) it self-corrects the moment the user presses Tidy — Tidy fully
repositions every node's `x` to `ORIGIN_X + stageRank * COL_W`, which (per the note at the end
of §2d) also collapses every lane back to exactly `COL_W`, so band and node agree again. Adding
an auto-reflow that shoves other nodes sideways to keep them "under" their own band the instant
one lane grows would be new, unrequested magic-movement machinery — exactly what `AGENTS.md`'s
freeform-canvas non-goals rule out. Noting it here so `data` doesn't accidentally add it as a
"fix."

#### Shrinking back

A lane never shrinks *during* anything — width is recomputed from scratch on each
`renderStageBands()` call (§2d, "when this recomputes"), so there's no separate shrink code
path to write. If the node that was forcing Build wide is dragged to a different lane, deleted,
or its stage is cleared (dragged outside all five lanes), the next `renderStageBands()` call
(the same `onUp`-triggered one) simply finds no qualifying node with `overflow > 0` in Build
any more, and `laneWidth(Build)` comes back `COL_W` on its own. Same mechanism, not a special
case.

#### Floor width

`laneWidth(i) = max(COL_W, ...)` — a lane is never narrower than `COL_W`, including when it
has zero tagged nodes. This was already true today (every lane renders at `COL_W` regardless
of tag count, per §2b's "always rendered" rule); this spec only adds the upper direction.

#### Tidy / `autoLayout()` — no change needed, and here's why

`autoLayout()` (decision 11 §4) places every tidied, same-stage node at the **identical** `x`
(`ORIGIN_X + stageRank * COL_W`) and staggers them **vertically** instead — `n.y = ORIGIN_Y +
slots[r] * ROW_H`, incrementing per node in that stage. That means Tidy already avoids
horizontal overlap entirely, by never putting two same-stage nodes at different-but-close `x`
values in the first place; the overlap Kimmo hit is specific to **manual drag placement**,
which is the only case this spec touches.

Two consequences for `data`:

1. **`autoLayout()` needs zero changes.** With `ORIGIN_X = 30` and `NODE_W = 236`, a tidied
   node's right edge sits at `30 + rank*306 + 236 = rank*306 + 266` — 40px inside the default
   lane's right edge (`rank*306 + 306`) every time. No tidied node ever overflows its lane, so
   `laneWidth(i)` naturally evaluates to `COL_W` for every lane immediately after a Tidy. This
   is an emergent property of the existing formula, not something to special-case.
2. **The two code paths (`autoLayout`'s fixed placement, §2d's live width computation) must
   agree on one thing only: `COL_W` and `NODE_W` are the same two constants everywhere.**
   There is no shared "lane width" variable to keep in sync, because `autoLayout()` never reads
   lane width — it only ever writes `x`/`y` from the fixed `COL_W` grid, and §2d only ever reads
   node `x` to size the bands. Confirm this stays true (don't let `autoLayout()` start reading a
   dynamic lane width to "do the right thing" — it doesn't need to, and doing so would make Tidy
   depend on drag history, which is the wrong direction).

#### `stageIndexForX` must use the same (possibly grown) bounds — a real correction, not optional

`stageIndexForX(centerX)` (shipped in BL-003) currently does `Math.floor(centerX / COL_W)` —
correct only when every lane is exactly `COL_W` wide. Once lane 0 (Plan) can be wider than
`COL_W`, that formula misclassifies: a drop just past Plan's *old* boundary but inside its new,
grown width would wrongly register as Build.

**Fix, in terms of existing variables:** compute the five `{left, width}` pairs once per
`renderStageBands()` call (§2d-iii's algorithm) and cache them in a module-level array — call
it `laneBounds` — that both `renderStageBands()` (to position/size the `.stage-band` divs) and
`stageIndexForX()` read from. `stageIndexForX(centerX)` becomes a linear scan (five entries,
trivial cost) over `laneBounds`, returning the index `i` where `laneBounds[i].left <= centerX <
laneBounds[i].left + laneBounds[i].width`, or `-1` if none match (same "clear the tag" meaning
as today). This keeps the live `.drop-target` highlight (`onMove`) and the on-drop tag decision
(`onUp`) — both of which call `stageIndexForX` — consistent with whatever the bands actually
look like on screen, which is the same "one function, both call sites can't drift" property
BL-003 already established for the fixed-width case; this just makes that function correct for
the variable-width case too.

Because `laneBounds` is only refreshed inside `renderStageBands()` (§2d's "when this
recomputes" rule — on full render and at drag-end, never inside `onMove`), a drag in progress
always tests against the bounds as of drag-start, which is what makes the "no thrash during
drag" property hold for the *hit-testing*, too, not just the *visual* width.

### 2c. The toggle ("default but optional")

A small control in the canvas toolbar (same row/family as the existing "Tidy" button), a
pill-style toggle button:

- Label: **"Stage view"**. Pressed/active state uses `.mode-toggle button.active`'s treatment.
- Default: **on**.
- Off: hides the lanes and lane headers entirely — including, now, the empty/bootstrap lanes
  from §2b. The per-node stage chips (§2a) still show. **Off also disables drag-to-assign**
  (§3): with no lanes visible there is nothing to drop into, so dragging a node while Stage
  view is off is *exactly* today's behavior — reposition only, `config.stage` is never read or
  written. This is the answer to "what happens when Stage view is off" — confirmed, not just
  assumed: the stage-inference code path in `onMove`/`onUp` is gated on the same `stageViewOn`
  flag that gates rendering the bands, so there is no code path where an invisible lane still
  silently retags a node.
- **Revision — tooltip copy changed**, because the old wording ("Doesn't move or lock nodes —
  drag freely either way") is no longer accurate now that dragging *does* set `config.stage`
  when this view is on:
  - New `title` attribute: **"Show canvas grouped by SDLC stage. Drag a node into a lane to
    tag it — position stays wherever you drop it. Drag past Operate to clear the tag."**
  - This keeps the one true thing from the old copy (position is still free, never snapped)
    and states the new true thing (drag now tags) in the same sentence budget.
  - **Not further changed by Revision 2.** Dynamic width doesn't change what dragging *does*,
    so the tooltip's promise still holds exactly as written.
- Persistence: unchanged — a workspace view-state flag, own `localStorage` key
  (`gateledger.stageBands.v1`), not part of the pipeline document.

## 3. Where stage is set

> **Revision — this entire section is rewritten.** The dropdown described in the struck-out
> block below shipped with BL-002 and is being **removed**, not kept as a second control.

<details>
<summary>Original §3 (shipped, now removed) — kept for build history only</summary>

~~Add one row to `nodeBodyHtml()`, first row of `.node-body`, above the cost chip and above
everything else — including on `trigger` and `output`:~~

~~```
<select class="field-select" data-field="stage">
  <option value="">— Stage —</option>
  <option value="plan">Plan</option>
  <option value="build">Build</option>
  <option value="test">Test</option>
  <option value="deploy">Deploy</option>
  <option value="operate">Operate</option>
</select>
```~~

~~Discrete control (a `<select>`), so it follows the existing `model`/`mode` pattern.~~

</details>

**Current mechanism: drag the node's header into a lane.**

- Trigger: the existing node-drag gesture — `mousedown` on `.node-head` (excluding the title
  input, delete button, and note-toggle, exactly as today), then the existing
  `mousemove`/`mouseup` chain that already sets `n.x`/`n.y` freely. No new gesture, no new
  entry point — this reuses the drag that already exists for repositioning.
- **Only active when Stage view is on** (§2c). If it's off, this whole section doesn't apply
  and dragging is unchanged from before this feature existed.
- **Live feedback while dragging** (recommended, and specified — see §7 for the
  lightweight-vs-feature-creep call): on every drag-move frame, compute the dragged node's
  horizontal center (`n.x + NODE_W/2`) and test it against the five lane x-ranges via
  `stageIndexForX` — **revised by §2d** to test against the current `laneBounds` (possibly
  grown) rather than a fixed `i*COL_W` division; the mechanism (toggle `.drop-target` on the
  matching `.stage-band`) is unchanged. Reuses, verbatim, the class and visual treatment
  `startToolDrag()` already applies to `.stage-column` when a tool-board drag hovers a column
  (`index.html` ~line 1904–1906). No node is highlighted with a fixed border or shadow; only
  the lane gets the existing `.drop-target` tint change. When the center falls outside all five
  lanes, no lane highlights — that visually previews the "will clear the tag" outcome described
  next.
- **On drop** (`mouseup`, Stage view on): recompute the same lane-membership test at the
  node's final `x` (again via `stageIndexForX`, §2d-revised). If it lands inside one of the
  five lanes, set `n.config.stage` to that lane's id. If it lands outside all five (left of
  Plan or right of Operate), **delete** `n.config.stage` (clear the tag) — this is the
  replacement for the old dropdown's "— Stage —" option; there is deliberately no separate
  "clear stage" control, dragging a node into the unstaged margin *is* clearing it, the same
  one gesture doing both jobs. Update the chip via the existing patch path
  (`updateNodeCostChips()`'s sibling for the stage chip, or a full `renderNodes()` if that's
  simpler to build — `data`'s call, not a UX requirement) so the chip appears/disappears/
  changes without waiting for an unrelated re-render, and call `persist()`. **New in this
  revision (§2d):** also call `renderStageBands()` at the end of `onUp` (inside the same
  `if (stageViewOn)` block), unconditionally — not just when the tag changed — since a
  reposition *within* the same lane can change how far a card overflows even when its
  `config.stage` doesn't change.
- **Position is still free and unsnapped.** Dropping a node in the Build lane sets its stage
  to `build`; it does **not** move the node to any particular `x` inside that lane, or align
  it with other Build-stage nodes. That alignment still only happens when the user presses
  Tidy (§4, unchanged) — dragging alone never snaps. **§2d doesn't change this either**: lane
  width growth repositions the *band*, never the node.
- **The node card gets no stage row.** `nodeBodyHtml()` loses the `stageSelectHtml()` row
  entirely (all six node types). Nothing replaces it in the card — the stage chip in
  `.node-head` (§2a) is the only per-node stage indicator once this ships.

### Why the dropdown isn't kept as a fallback

Kimmo's phrasing — "rather swimlanes/boxes than each node having stage dropdown" — is an
explicit preference for one mechanism over the other, not a request for both. Keeping the
dropdown as a "precision" secondary control was considered and rejected for three reasons:

1. **Two sources of truth for one field invites drift**, and drift is exactly the kind of
   surprise a "legible in 30 seconds" tool can't afford — if the dropdown and the lane a node
   visually sits in ever disagreed (e.g. someone drags a node without noticing Stage view is
   on), there'd be no way to tell which one is "right" without opening the inspector or the
   JSON.
2. **The drag mechanism doesn't lose any capability the dropdown had.** Set, change, and clear
   are all still one gesture each — drop in a lane to set/change, drop outside all five to
   clear. There is no case the dropdown covered that dragging can't (see §4's bootstrap
   handling below for the one case that looked like an exception and isn't).
3. **A boundary-precision fallback isn't needed once lanes always render** (§2b's reversed
   call) and the live highlight (above) shows the target before drop — the two things a
   "precision" argument for keeping the dropdown would have leaned on (can't see lanes yet;
   can't tell which lane a drop will land in) are both solved by other parts of this revision.

## 4. Bootstrapping: tagging the first node when there are no lanes yet

This was the open question this revision had to answer: without a dropdown, and with the
original spec's "skip lanes until something is tagged" call, there was no way to tag the very
first node — no lanes exist yet to drag into.

**Resolution: reverse the skip.** §2b now specifies lanes render whenever Stage view is on,
tagged or not (five empty columns with headers is a legitimate, self-explanatory empty state —
the same judgment call the *original* spec made in its own now-superseded §2c note about "five
empty tinted lanes" being fine to show). This makes bootstrapping a non-issue: Stage view is on
by default, so the lanes are already there the first time anyone opens the canvas, tagged
pipeline or not.

The "keep demoPipeline() looking unchanged" property the old skip protected is not lost — it's
just relocated to the toggle: turning Stage view off gives the exact pre-feature canvas,
exactly as it did before this revision. Nobody who wants a quiet canvas loses that; they just
reach for the existing toggle instead of relying on a tag-count coincidence.

## 5. Tidy button behavior (unchanged)

No new button. The existing "Tidy" button (`btnTidy`, calls `autoLayout(nodes, conns)`) still
picks up the stage-aware sort described in decisions/11 §4 automatically once any node has a
stage. This revision doesn't touch `autoLayout()` or the Tidy button at all — dragging sets the
tag, Tidy (unchanged) is still the only thing that moves nodes into tidy stage-ordered columns.
**§2d confirms this stays true**, and additionally establishes that Tidy is what collapses
every lane's width back to `COL_W` — see §2d's "Tidy / autoLayout()" subsection.

## 6. Seed data: `sdlcPipeline()` stage tags (unchanged)

Per decisions/11 §6, only the SDLC seed gets pre-tagged (ten nodes, ids `s1`–`s10`):

| id | title | `config.stage` |
|---|---|---|
| s1 | Intent captured | `plan` |
| s2 | Draft backlog item | `plan` |
| s3 | PO approves backlog entry | `plan` |
| s4 | Implement change | `build` |
| s5 | CI & static verification | `test` |
| s6 | Engineer reviews & merges | `build` |
| s7 | Deploy to dev/staging | `deploy` |
| s8 | Release approval | `deploy` |
| s9 | Deploy to prod | `deploy` |
| s10 | Monitor & triage prod signals | `operate` |

`demoPipeline()` stays untagged — and, per §4 above, still renders five empty lanes when Stage
view is on, which is now the expected/normal look for an untagged pipeline, not a bug to hide.

## 7. States checklist (revised, for BL-003 acceptance criteria)

1. Fresh `localStorage`, no pipelines yet → seeded `demoPipeline()` is untagged; Stage view is
   on by default; **five empty lanes with headers render** (this is the changed behavior — the
   old spec allowed skipping them; this revision requires them, see §4).
2. Switch to the SDLC seed → five lanes render (already true, unchanged), all ten nodes show
   a matching chip.
3. Stage view **on**: drag an untagged node's header so its center sits inside the Build lane,
   release → the node's stage chip appears reading "Build" immediately; its `x`/`y` is exactly
   where it was dropped, not snapped to a column.
4. Stage view **on**: drag a Build-tagged node's header so its center sits inside the Deploy
   lane, release → chip changes to "Deploy".
5. Stage view **on**: drag a tagged node's header so its center lands left of the Plan lane or
   right of the Operate lane, release → its chip disappears (`config.stage` deleted).
6. Stage view **on**: while dragging, the lane under the node's (live, moving) center
   highlights with the same `.drop-target` treatment the tool board already uses; no lane
   highlighted when the center is outside all five.
7. Stage view **off**: drag any node anywhere → position changes, no chip appears, changes, or
   disappears, `config.stage` is provably untouched (e.g. re-enable Stage view afterward and
   confirm the chip is exactly what it was before the drag).
8. Turn Stage view off → lanes, lane headers, and the live drop-target highlight all disappear;
   node chips remain visible; toggle state survives a page reload.
9. Export a stage-tagged pipeline, re-import it → `config.stage` values round-trip exactly
   (unchanged from the original spec — drag-to-assign only changes *authoring*, not the
   contract).
10. Paste a document with `config.stage: "backlog"` (invalid value) → import succeeds with one
    warning per offending node, node imports as unstaged (unchanged).

**§2d adds new states, for BL-004 (see backlog.md for the full acceptance list):**

11. Stage view **on**: drag a node so it sits with more than 0px but less than half its own
    width (`NODE_W * 0.5`) past a lane's default right edge, release → that lane visibly widens
    to just contain the card; the next lane's left edge (and everything after it) shifts right
    by the same amount.
12. Stage view **on**: drag a second node into the same (now-widened) lane, positioned clear of
    the first card → both cards render without fully overlapping. (Not automatic — this is the
    user placing the second card in the room the wider lane now offers, per §2d's
    room-making-not-placement call.)
13. Drag the card that was forcing a lane wide either to a different lane or outside all five
    (clearing its tag) → on release, that lane's width returns to `COL_W`.
14. No lane ever renders narrower than `COL_W`, tagged or not.
15. Press Tidy on a pipeline where a lane had been manually widened → after Tidy, every lane
    renders back at exactly `COL_W` (per §2d's "Tidy/autoLayout" subsection — this is a
    consequence of Tidy's existing placement math, not new code).

## 8. Explicitly out of scope (crawl)

- **No node-card dropdown** (reversed from the original spec, which listed "no drag-to-retag"
  here instead — that line is now the *shipped* mechanism, not the excluded one).
- No snap-to-lane positioning — dropping in a lane sets the tag only, never moves/aligns the
  node; Tidy (§5) is still the only thing that arranges position.
- No per-pipeline persisted "stage view" state — still a standing workspace preference.
- No new taxonomy, no per-project custom stages — the five `STAGES` ids, unchanged.
- No inspector-panel duplicate control for stage — still true, and now more clearly the right
  call, since there's exactly one authoring mechanism instead of a risk of a second.
- ~~No lane resize, reordering, or collapse — five fixed-width lanes in fixed order,
  unchanged.~~ **Narrowed by BL-004 (§2d):** lane *width* is now dynamic, computed
  automatically from tagged-node overflow — but this is not a user-facing resize control.
  There is still no drag-to-resize handle, no manual override of a lane's width, no
  reordering of the five lanes, and no collapsing a lane. The only out-of-scope items removed
  are "width is fixed" and "width never changes" — everything else in this line still holds.
- **No collision-avoidance / shelf-packing placement (BL-004).** §2d widens lanes to make room;
  it does not auto-place a dropped card into a free slot, and does not detect or resolve two
  cards occupying the same point. This is the same "no node-overlap prevention" rough edge
  `AGENTS.md` already names as intentional for the POC — BL-004 doesn't reverse it.
- No keyboard/accessible equivalent for drag-to-assign in this crawl slice (the dropdown
  incidentally gave keyboard users a way to set stage; removing it removes that path too).
  Flagged here rather than silently dropped — if this matters before the next accessibility
  pass, the smallest fix is re-adding a *single* inspector-only `<select>` scoped to the
  currently-selected node, not reviving the per-card row this revision removes. Not scoped
  into BL-003; noted for whoever does the next accessibility pass.
