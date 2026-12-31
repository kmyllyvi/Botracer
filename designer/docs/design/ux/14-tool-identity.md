# 14 — Tool identity: the node picker and the generated stack board

> Owner: belle · Status: ready to build (crawl-safe) · Date: 2026-09-17
> Answers: `docs/design/decisions/32-tool-identity-on-nodes.md` §7 (the board brief, hal's three
> questions) and hal's open question to me (§7, "yours to decide, not escalated further to
> Kimmo"): does the `toolKind` picker belong in row 1? Read decision 32 in full before touching
> anything below — this spec is the surface only; the field, its validation, its warnings and its
> `legend` sentence are already settled there and are not reopened here.
> Fits: `AGENTS.md` "Node rendering" / "Collapsed/expanded node cards" (decision 15/17 — a fact
> visible in one shell is visible in both; row 1 is "fixed and never editable"), `ux/11-risk-marks.md`
> and `ux/12-off-flow-marker.md` (the chip-family precedent this spec extends by one more cell, and
> the discrete-toggle/echo/collapse machinery this spec reuses near-verbatim), `ux/08-analysis-view.md`
> / decision 14 (`.node-jump-highlight`, the click-a-step-name-to-jump pattern the board reuses).
> Checked against `index.html` 2026-09-17: `TOOL_DEFS`/`TOOL_ICONS`/`STAGES` (1269–1310),
> `SELFHOSTED_MODELS`/`SELFHOSTED_RUNTIMES` (1343–1352), `MODELS` (1332–1339), `fieldRow`/
> `fieldsSectionHtml` (2797–2816), `nodeStageChipHtml` (2827–2833), `offFlowChipHtml`/
> `offFlowEchoHtml` (2921–2931), `riskMarkChipsHtml`/`riskMarkEchoHtml`/`riskMarksSectionHtml`
> (2936–2974), `nodeCostChipHtml`/`nodeCostTagHtml`/`nodeDescText` (2980–3009), `pcardTagsHtml`
> (3020–3044), `nodeEyebrowHtml` (3047–3049), `nodeBodyHtml` (3055–3123 — the `tool` branch at
> 3097–3105), `renderToolPalette`/`renderStageBoard` (2645–2770, being replaced), `.stage-column`/
> `.stage-board` CSS (239–330, 1163–1172), `.palette-note` (226–229), `.analysis-empty` (897–902),
> `jumpToNode` (5033–5041).

## 0. What this is, in one paragraph

Decision 32 settled the data model: `config.toolKind` (+ `config.toolModel`/`config.toolRuntime`
for the one composed capability) on `tool` nodes only, drawn from `TOOL_DEFS`; `agent`/`augmented`
nodes get no new field, since the board reads their existing `config.model`. This spec designs
everything visual that decision hands off: where the `toolKind` picker sits on the node card, how
a set identity is confirmed in both shells, and the generated, read-only board that replaces
`renderStageBoard()`. Nothing here changes cost, an analysis figure, or the document contract —
that's all decision 32's territory, already closed.

## 1. The row-1 question, resolved: **no, it does not go in row 1**

Decision 32 poses this directly and hands it to me. My answer is **no** — the picker lives in the
expanded card's body, not row 1 — and here is the full argument, including the case for bending
the rule, so the refusal is a decision and not a default.

**The case for row 1, stated fairly.** `toolKind` names *what this step is*, not a number about
it — it sits closer to the type eyebrow and the stage chip (both "where/what is this step,"
decision 17) than to a cost figure or a judgment mark. If row 1 is "fixed facts about the step's
identity and place," `toolKind` is exactly that kind of fact, arguably more than the stage chip is
(stage is about *where in the process*; kind is about *what it is*, closer to the eyebrow itself).

**Why I'm refusing it anyway:**

1. **Row 1 has never held a control, on any node type, ever — not even the closest precedent.**
   `config.model` is the one existing field that answers exactly the same question ("what does
   this step run on") for `agent`/`augmented`, and it has always lived in the body, as a
   `fieldRow("Model", <select>)`, never in row 1 next to the eyebrow. Decision 32 §1.4 itself
   treats `config.model` and `config.toolKind` as two names for the same *kind* of fact across two
   node types. Putting one in the body and the other in row 1 would make two structurally
   identical fields look structurally different for no reason a reader could infer — worse than
   picking either placement consistently.
2. **Decision 17's rule is categorical, not a matter of degree, and the value of a categorical
   rule is that nothing ever has to argue its way past it.** "Fixed and never editable" is doing
   real work today: it's the reason a reader can glance at row 1 on *any* node, on *any* pipeline,
   and know without checking that nothing there was just typed and nothing there needs saving.
   The moment one field earns an exception because its *subject matter* feels closer to "identity"
   than a cost number does, every future field gets to make the same argument on the same grounds
   — a stage chip, a risk mark, a must-stay-human flag are all arguably "identity" too. The rule's
   whole value is refusing that argument at the door.
3. **The crowding argument cuts the other way from what it looks like at first.** Decision 29 §7's
   closing line ("somebody should count them before adding a seventh toggle") is about total
   controls on the card, and row 1 is the tightest space on the card (`.pcard-head-row1{ padding:
   12px 34px 2px 10px }`, already holding the icon, eyebrow, optional stage chip, and — expanded —
   the note/delete buttons). Moving a control *into* the most cramped row to relieve crowding
   elsewhere is solving one budget by spending a scarcer one.
4. **The asymmetry decision 32 §1.4 already concedes** (a `tool` node must opt in, an `agent` node
   cannot opt out) means the two identity sources already don't behave identically. Putting only
   one of them in row 1 would add a second, purely cosmetic asymmetry on top of a functional one
   that's already been accepted — two divergences are harder to explain than one.

**Placement used instead:** the very first thing in the `tool` node's expanded body — ahead of
the off-flow echo, the risk-mark echo, and the cost inputs (§2 below). This gives `toolKind` the
same "leads the body" treatment the cost chip gets on other types (`AGENTS.md`: "money leads
inside the node too") without touching row 1's fixed contract — identity leads *the body*, the
same rank it would have held in row 1, just on the correct side of the line decision 17 drew.

## 2. The node-side picker — markup and placement

### 2.1 Where it sits in `nodeBodyHtml()`'s `tool` branch

```js
if (n.type === "tool"){
  return toolKindFieldHtml(n) +           // <-- new, leads the body
    offFlowEchoHtml(n) +
    riskMarkEchoHtml(n) +
    costInputsHtml(n) +
    offFlowToggleHtml(n) +
    riskMarksSectionHtml(n) +
    fieldsSectionHtml(n) +
    '<div class="node-tip">Deterministic call — no model cost. Watch rate limits and auth scope instead.</div>';
}
```

### 2.2 The control — one `<select>`, `fieldRow` shape (matches the `Model` field precedent)

```js
function toolKindFieldHtml(n){
  var opts = '<option value="">— not identified —</option>' +
    TOOL_DEFS.map(function(def){
      return '<option value="'+def.kind+'"'+(def.kind === n.config.toolKind ? ' selected' : '')+'>'+
        escapeHtml(def.label)+'</option>';
    }).join("");
  var html = fieldRow("What runs this", '<select class="field-select" data-field="toolKind">'+opts+'</select>');
  if (n.config.toolKind === "selfhosted_llm"){
    html += toolPairFieldsHtml(n);   // §2.3
  }
  return html;
}
```

Label text: **"What runs this"**, not "Tool kind" or "Identity" — matches decision 32's own
framing ("which tool in the stack this step runs on") and reads as a question a person answers
about their own process, the same register `AGENTS.md`'s field labels already use ("Minutes by
hand, each time," not "manualMinutes"). The `"— not identified —"` option is the explicit, named
absent state, never a blank/placeholder-only select — a person opening the dropdown sees the
default state named in words, not inferred from an empty-looking box.

### 2.3 The self-hosted pairing — two more selects, conditional, mirroring the old board card

```js
function toolPairFieldsHtml(n){
  var mopts = '<option value="">— model —</option>' +
    SELFHOSTED_MODELS.map(function(m){
      return '<option value="'+m.id+'"'+(m.id === n.config.toolModel ? ' selected' : '')+'>'+m.label+'</option>';
    }).join("");
  var ropts = '<option value="">— runtime —</option>' +
    SELFHOSTED_RUNTIMES.map(function(r){
      return '<option value="'+r.id+'"'+(r.id === n.config.toolRuntime ? ' selected' : '')+'>'+r.label+'</option>';
    }).join("");
  return '<div class="tool-pair-row">' +
    '<select class="field-select" data-field="toolModel">'+mopts+'</select>' +
    '<span class="tool-pair-sep">·</span>' +
    '<select class="field-select" data-field="toolRuntime">'+ropts+'</select>' +
  '</div>';
}
```

Reuses `.field-select` verbatim (no new input styling) and the `·` separator glyph the old board
card already used between model and runtime (`.tool-card-pick-sep`, now renamed `.tool-pair-sep`
since the "card" it separated no longer exists). **Both selects default to the named-absent
option**, per decision 32 §1.5/§8.6 — no `llama`/`ollama` preselection. This is the one place this
spec deliberately does *not* match its own closest visual precedent (the old board card always
landed paired) — decision 32 already argued that difference in full; this spec just implements it.

**Appears only when `toolKind === "selfhosted_llm"`.** Switching `toolKind` away from
`selfhosted_llm` doesn't clear `toolModel`/`toolRuntime` in the UI event handler — `validatePipeline`
already drops them on import per decision 32 §5.3 ("`toolModel`/`toolRuntime` … only apply to a
self-hosted LLM step — ignored"), so a stale pair sitting in memory after a kind-switch is
harmless and self-corrects on next export/import. `data` may choose to clear them on the kind-
change handler for tidiness; not required by this spec.

### 2.4 Interaction — discrete, `config.model`'s own path, not continuous typing

All three selects follow the existing `<select data-field="…">` `change` handler pattern already
wired for `config.model`/`config.mode` (`AGENTS.md`'s discrete-vs-continuous rule; decision 32
§1.1 names this explicitly: "the `config.model` `<select>` path — push undo → `renderNodes()` →
`persist()`"):

1. `pushUndo()`
2. Write the field (`n.config.toolKind = select.value || undefined` — an empty string is never
   stored, matching every other "absent means not stated" field in this codebase; same for
   `toolModel`/`toolRuntime`)
3. `renderNodes()` — full re-render, since a `toolKind` change can add/remove the conditional pair
   row and change both shells' identity chip (§3, §4)
4. `persist()`

No `updateNodeCostChips()` involvement — nothing here is derived from a field that changes
mid-keystroke, and nothing here enters a cost formula (decision 32 §4).

## 3. Collapsed shell — a confirmation chip, so a silent picker isn't a silent fact

**Why this needs a chip at all, stated up front.** For `agent`/`augmented`, `config.model` is
already visible collapsed — it's literally the card's description line (`nodeDescText()` returns
`n.config.model`). A `tool` node's description line is taken by its first free-text field
(decision 15/`ux/09`'s existing rule), so `toolKind` has **no** collapsed visibility today. A
picker an author sets once, in the expanded card, that then vanishes the moment the card
collapses, is the exact "silent picker with no on-card confirmation" risk flagged in the brief —
worse than a missing field, because the author may reasonably believe they set it and never
notice it isn't showing anywhere.

**New chip, reusing the plain, existing `.tag-pill` family — not a new visual family.** Unlike
risk marks and off-flow (`ux/11`, `ux/12`), `toolKind` is not a judgment call or a graph-reading
claim about the step — it's a structural fact of the same register as cost, count and people
(decision 32 §4: "enters no formula," but it's still a plain fact *about* the step, not an
assertion the author is making *about the world*). It gets the **filled, round, neutral**
treatment those three already use — `background:var(--surface-2)`, `border-radius:999px`,
`font-weight:600` — not the outlined-square risk-mark family and not the warm-filled
must-stay-human family. Four visual families already exist and encode a real distinction each
(plain fact / kept-human decision / touched-property checklist / graph-reading claim); a fifth
family for one more plain fact would blur that distinction rather than sharpen it.

```js
function toolKindChipHtml(n){
  if (n.type !== "tool" || !n.config.toolKind) return "";
  var label = toolIdentityLabel(n);   // §6.2 — same label logic the board uses
  return '<span class="tag-pill">'+escapeHtml(label)+'</span>';
}
```

**Placement in `pcardTagsHtml()`'s order — immediately after off-flow, before cost:**

```
[↻ Off-flow]  [CI runner]  [€…/sprint]  [×N / sprint]  [N people]  [✓ Must stay human]  |  [risk marks…]
```

Reasoning for this slot, not the very front and not buried at the end: off-flow (when set) is a
graph-reading instruction that reframes everything else in the row (`ux/12` §4's own argument),
so it still leads. Identity comes next because — like off-flow — it changes how the reader should
read the numbers that follow ("this cost is CI's cost," not an anonymous step's), but it is not
itself a graph claim, so it doesn't compete with off-flow for the lead slot. Cost/count/people
follow, unchanged from today. **Zero identity: nothing renders**, same `:empty` discipline as
every other tag here — this will be the common case immediately after ship (decision 32 §8.5),
same as every other "only for what exists" fact in this file.

**A glyph prefix is optional, not required, same call `ux/11` made for risk marks.** If `data`
wants one once this is built and viewed at real card width, reuse the tool's own `TOOL_ICONS[kind]`
glyph (already hand-drawn at the same 16×16 scale as `ICONS`) as a small inline `<span
aria-hidden="true">` before the label — never a colour change, matching every other chip's
"shape/prefix, not colour" rule in this file. Not spec'd further; the label text alone is the
requirement.

## 4. Expanded shell — read-only echo, second position after the identity field itself

Because the write surface (§2) already sits at the very top of the body, a separate read-only
echo directly underneath it would be pure duplication with nothing between them — unlike off-flow
and risk marks, whose write surface sits far down the card (after the type-specific fields), so an
echo near the top genuinely adds information a scrolled-past reader wouldn't otherwise see. Here,
the `<select>` itself already shows the current value at all times. **No separate echo block for
`toolKind` on the expanded card** — the field row *is* the confirmation, expanded. (This is a
deliberate, one-line departure from the `ux/11`/`ux/12` echo pattern, recorded because it's the
kind of thing worth explaining rather than silently varying.)

The collapsed-shell chip (§3) still appears in `pcardTagsHtml()` regardless of which shell is
active — decision 17's "visible in one shell, visible in both" rule is satisfied because the
`<select>`'s own value is that confirmation expanded, and the chip is that confirmation collapsed.

## 5. The generated board — layout

### 5.1 View chrome: same toggle, same button, new content

`#viewToggle`'s "Tools" button and `setView()` are unchanged — same third view, same place in the
toolbar. What's inside `#stageBoard` is rebuilt:

- **`#toolPalette` and its drag cards are removed entirely** (decision 32 §4: `renderToolPalette`,
  `startToolDrag`, `newToolId`, the per-card `<select>`s, delete buttons and inline label input
  all go — nothing to design, there is no more palette).
- The two-pane `.stage-board` layout (`aside.palette` + `main.stage-columns`) becomes a single
  full-width column stack: an intro line, an optional unidentified-count line (§5.4), the five
  lanes (§5.2), and an optional unplaced region (§5.3).

```html
<div class="stage-board" id="stageBoard" hidden>
  <div class="board-intro">
    <h2>Tool stack</h2>
    <p class="board-intro-sub">What this pipeline names as running it — generated from the
      current canvas, not a separate list to keep up to date.</p>
  </div>
  <div class="board-unidentified-note" id="boardUnidentifiedNote"></div>   <!-- §5.4, :empty collapses -->
  <div class="board-lanes" id="boardLanes"></div>                          <!-- §5.2 -->
  <div class="board-unplaced" id="boardUnplaced"></div>                    <!-- §5.3, :empty collapses -->
</div>
```

Why full-width lanes rather than reusing `.stage-column`'s narrower, palette-adjacent width
as-is: with the palette gone, the board owns the full canvas width and can afford a wider lane —
worth it here since cards may now carry a step count and (expanded) a list of step titles, both
of which want more room than the 220px the drag-palette layout budgeted.

### 5.2 The five lanes — reusing the canvas stage bands' visual language, not the old columns'

Two existing lane treatments exist in the file: the canvas's own `.stage-band` (a live drop
target, `AGENTS.md`'s "Canvas stage bands") and the old board's `.stage-column` (a drop target
too, now dead). **This board reuses neither's *interaction* — there is none — but its *visual*
language is closer to `.stage-band`'s**: a coloured top rule per stage
(`border-bottom:2px solid var(--stage-color)`, the same `--stage-{id}`/`--stage-{id}-bg` token
pair used everywhere else stages render) rather than the old column's boxed, bordered-card look.
Reasoning: `.stage-column` was styled to look like a drop target (a bordered box inviting a card to
land in it — `.stage-column.drop-target` existed for exactly that). A *view* with nothing to drop
into shouldn't keep that affordance; a coloured header rule over an open lane reads as "this is a
labelled group," not "drop something here."

```css
.board-lane{
  padding:0 4px 16px;
}
.board-lane-head{
  font-size:.72rem; font-weight:700; letter-spacing:.03em; text-transform:uppercase;
  padding:6px 2px 8px; border-bottom:2px solid var(--stage-color); margin-bottom:10px;
}
.board-lane[data-stage="plan"]{ --stage-color:var(--stage-plan); }
.board-lane[data-stage="build"]{ --stage-color:var(--stage-build); }
.board-lane[data-stage="test"]{ --stage-color:var(--stage-test); }
.board-lane[data-stage="deploy"]{ --stage-color:var(--stage-deploy); }
.board-lane[data-stage="operate"]{ --stage-color:var(--stage-operate); }
.board-lanes{ display:grid; grid-template-columns:repeat(5, 1fr); gap:18px; align-items:start; }
```

No new tokens — same five `--stage-*`/`--stage-*-bg` pairs every other stage-aware surface in the
file already uses (canvas bands, node stage chips). A lane with zero cards renders its coloured
header and nothing else (**the empty Plan lane in §7 is itself a finding, per decision 32 §6.3 —
it must render, visibly empty, not collapse away**; contrast with the unplaced region below, which
*does* collapse when empty, because "nothing unplaced" is not itself informative the way "nothing
tagged Plan" is).

### 5.3 The unplaced region — a sixth, visually distinct region, shown only when non-empty

An identified `tool`/`agent`/`augmented` step with no `config.stage` has a real, stated identity
and nowhere in the five-lane sequence to honestly put it (decision 32 §3.1's "may not vanish").
Placing it as a sixth lane to the right of Operate would misread as "runs after Operate" — a false
sequence claim about a step that has no place in the sequence at all. Instead:

```html
<div class="board-unplaced">
  <div class="board-unplaced-head">Not yet placed in a stage</div>
  <div class="board-unplaced-cards"><!-- same card markup as a lane, §6 --></div>
</div>
```

```css
.board-unplaced{
  margin-top:20px; padding-top:16px; border-top:1px solid var(--border);
}
.board-unplaced:empty{ display:none; }
.board-unplaced-head{
  font-size:.72rem; font-weight:700; letter-spacing:.03em; text-transform:uppercase;
  color:var(--text-dim); margin-bottom:10px;
}
```

A plain `1px var(--border)` rule and muted grey heading — no `--stage-*` colour at all, since this
region names the *absence* of a stage, and giving it a sixth stage-like colour would imply it's a
sixth stage. Sits below the five lanes, separated by the rule, so a reader's eye finishes the
ordered Plan→Operate sweep before encountering the un-ordered leftovers.

### 5.4 The unidentified-tool-steps count — quiet, not a warning, never a guess

Decision 32 §2.1/§7 sets the register precisely: *"not silent, but nearly … must not read as a
warning, must not block, and must not appear at all when the count is zero."* And decision 32
copies decision 26/29's banned-word discipline: no "missing," "incomplete," "unconfigured,"
"required," "please," "fix."

```js
function boardUnidentifiedNoteHtml(nodes){
  var n = nodes.filter(function(x){ return x.type === "tool" && !x.config.toolKind; }).length;
  if (!n) return "";
  var word = n === 1 ? "tool step names" : "tool steps name";
  return '<p class="board-unidentified-note-text">' + n + ' ' + word + ' no tool yet.</p>';
}
```

Reuses `.palette-note`'s existing quiet treatment (`.72rem`, `var(--text-dim)`, no border/icon/
background — the same muted register this file already uses for the standing "here's what this
view is" note) rather than inventing warning chrome:

```css
.board-unidentified-note-text{
  font-size:.72rem; color:var(--text-dim); line-height:1.5; margin:0 0 14px;
}
```

No icon, no colour beyond `--text-dim`, no border, not inside a lane, not styled as a banner. It
sits between the intro and the lanes — read once, in passing, the same way a reader passes over
`.palette-note` today. **"5 tool steps name no tool yet"** — the wording deliberately keeps the
*steps* as the subject that "names" or doesn't ("a tool step names no tool" mirrors "a document
names no vendor," decision 32's own phrasing in §6.1), never the tool as a missing object the
system expected and didn't get.

## 6. The card — grouping, content, and the click-to-expand interaction

### 6.1 Grouping — implements decision 32 §3.2's `cardKey` exactly, no changes

```js
function boardIdentityOf(n){
  if (n.type === "tool" && n.config.toolKind === "custom")
    return "custom:" + (n.title || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (n.type === "tool" && n.config.toolKind === "selfhosted_llm")
    return "selfhosted_llm:" + (n.config.toolModel || "?") + ":" + (n.config.toolRuntime || "?");
  if (n.type === "tool" && n.config.toolKind)
    return n.config.toolKind;
  if ((n.type === "agent" || n.type === "augmented") && n.config.model)
    return "model:" + n.config.model;
  return null;   // not on the board
}
function boardCardKey(n){
  return boardIdentityOf(n) + "@" + (n.config.stage || "(unplaced)");
}
```

Nothing here is new design — this is decision 32's own pseudocode, restated as the function this
spec's rendering code calls, so the board spec is self-contained.

### 6.2 Label and icon per family — two families, one card shape

**One shared card shape, two label/icon sources — not two visually distinct card types.**
Decision 32 §7 leaves this open ("whether they read as one row or two is yours"); I chose one
shape because both families answer the identical question ("what runs this step"), and a reader
comparing three BL-007a variants (decision 32's own stated use case, §6.3) needs to compare tool
cards and model cards at a glance without first learning two card grammars.

```js
function toolIdentityLabel(n){
  if (n.type === "tool" && n.config.toolKind === "custom") return n.title || "Untitled";
  if (n.type === "tool" && n.config.toolKind === "selfhosted_llm"){
    var m = SELFHOSTED_MODELS.filter(function(x){ return x.id === n.config.toolModel; })[0];
    var r = SELFHOSTED_RUNTIMES.filter(function(x){ return x.id === n.config.toolRuntime; })[0];
    if (m && r) return m.label + " · " + r.label;
    if (m) return m.label + " · —";
    if (r) return "— · " + r.label;
    return "Self-hosted LLM";
  }
  if (n.type === "tool") return (TOOL_DEFS.filter(function(d){ return d.kind === n.config.toolKind; })[0] || {}).label || n.config.toolKind;
  return n.config.model;   // agent/augmented
}
```

The one, small, **textual** distinction between families — not a colour, not a card border, not a
different shape, matching every other "tell facts apart by label, not by colour" precedent in this
file (`ux/11` §1): a small uppercase eyebrow, **"TOOL"** or **"MODEL"**, reusing
`.pcard-eyebrow`'s exact visual treatment (`.6rem`, `700`, uppercase, `--text-dim`) at card scale:

```css
.board-card-eyebrow{
  font-size:.6rem; font-weight:700; letter-spacing:.04em; text-transform:uppercase;
  color:var(--text-dim); margin-bottom:2px;
}
```

### 6.3 Card markup and the click-to-expand rule

**One interaction rule, uniform regardless of step count** — chosen over "single-step cards jump
directly, multi-step cards expand," which would make the same click gesture do two different
things depending on a number the reader hasn't necessarily noticed yet:

```html
<div class="board-card" data-key="ci@test">
  <button type="button" class="board-card-head" data-role="board-card-toggle" aria-expanded="false">
    <span class="board-card-icon">…TOOL_ICONS[kind] or a generic model glyph…</span>
    <span class="board-card-copy">
      <span class="board-card-eyebrow">Tool</span>
      <span class="board-card-label">CI runner</span>
    </span>
    <span class="board-card-count">2 steps</span>
    <span class="board-card-caret" aria-hidden="true">⌄</span>
  </button>
  <div class="board-card-steps" hidden>
    <button type="button" class="board-card-step" data-role="board-jump" data-node-id="ci">CI: build, unit tests, lint, SAST</button>
    <button type="button" class="board-card-step" data-role="board-jump" data-node-id="staging-deploy">Auto-deploy to staging on merge</button>
  </div>
</div>
```

- **Card header click toggles the step list open/closed** (`aria-expanded`, same caret-rotate
  pattern the node chevron already uses for collapse/expand — decision 15's own precedent, reused
  rather than invented). A single-step card still gets the caret and still expands, showing its one
  step — consistency over a one-click shortcut, per the reasoning above.
- **Each step name inside the expanded list is its own button**, `data-role="board-jump"`, wired to
  the existing `jumpToNode(nodeId)` (index.html 5033) exactly as the Analysis ledger rows already
  do — same `.node-jump-highlight` pulse, same `setView("workflow")` call inside it. A card with
  three steps offers three jump targets, never one ambiguous one (decision 32 §3.3).
- **No money anywhere on the card** (decision 32 §3.4) — confirmed here in the markup: nothing in
  `.board-card` reads a cost field, ever.
- **`"N steps"` count text** sits before the caret, always visible whether expanded or not — this
  is the fact the board exists to surface (decision 32 §6.3's whole argument), so it's never hidden
  behind the click.

```css
.board-card{
  border:1px solid var(--border); border-radius:8px; background:var(--surface); margin-bottom:10px;
}
.board-card-head{
  width:100%; display:flex; align-items:center; gap:8px; padding:9px 10px;
  background:none; border:none; cursor:pointer; text-align:left; font:inherit; color:var(--text);
}
.board-card-icon{ width:16px; height:16px; color:var(--text-dim); flex:none; }
.board-card-copy{ display:flex; flex-direction:column; min-width:0; flex:1; }
.board-card-label{ font-weight:600; font-size:.82rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.board-card-count{ font-size:.72rem; color:var(--text-dim); flex:none; }
.board-card-caret{ color:var(--text-dim); transition:transform .15s; flex:none; }
.board-card-head[aria-expanded="true"] .board-card-caret{ transform:rotate(180deg); }
.board-card-steps{ padding:0 10px 10px 34px; display:flex; flex-direction:column; gap:2px; }
.board-card-steps[hidden]{ display:none; }
.board-card-step{
  background:none; border:none; text-align:left; font-size:.76rem; color:var(--text-dim);
  padding:3px 4px; cursor:pointer; border-radius:4px;
}
.board-card-step:hover{ background:var(--surface-2); color:var(--text); }
```

A read-only card, styled with the same bordered-panel-and-buttons vocabulary the rest of the file
already uses for non-node chrome (`.icon-btn`, `.sheet`) — nothing new to the palette beyond what's
listed above.

## 7. Empty state — the board with zero identified steps

A fully-manual pipeline (no `tool` steps with a `toolKind`, no `agent`/`augmented` steps at all,
or none with `config.model` set — though `config.model` is effectively always set once an
agent/augmented node exists, since it's a `<select>` that opens pre-populated) is legal and common.
Matches `.analysis-empty`'s existing shape and register (a plain statement, a helpful sub-line, a
"go do the thing" button reusing the same `data-role="goto-workflow"` handler pattern
`renderAnalysis()` already wires):

```html
<div class="board-empty">
  <p>This process names no tools yet.</p>
  <p class="sub">Pick "What runs this" on a tool step, or a model on an agent/augmented step —
    either shows up here automatically.</p>
  <button type="button" class="icon-btn" data-role="goto-workflow">Go to Workflow</button>
</div>
```

Reuses `.analysis-empty`'s CSS verbatim (same class names, `.board-empty` mirroring
`.analysis-empty`'s rules) rather than a third near-identical empty-state style. **Never** "no
tools configured," never a hollow board with just the five empty lane headers and nothing else —
an empty board with no explanation reads as broken, exactly the risk decision 32 §7 names for the
unidentified-count case, one level up.

Note the phrasing difference from §5.4's count line: this is the *whole-board* empty state
(nothing identified anywhere, so no lanes render at all — the five coloured lane headers only
appear once there's at least one lane with content or the empty-Plan-lane case in §7 of decision
32's worked example, which is triggered by *other* lanes having cards, not by this state). §5.4's
count line, by contrast, can appear **alongside** a normal populated board — it says "some steps
are unidentified," not "nothing is identified at all."

## 8. Worked example — the Scrum SDLC baseline, both surfaces

Against `scrumBaselinePipeline()` once decision 32 §6.5's five `toolKind` keys land (`ticket-board`
→ `custom`, `ci`/`staging-deploy`/`prod-deploy` → `ci`, `alerting` → `sentry`; 0 agent/augmented
steps).

### 8.1 Node-card view (Workflow canvas)

- **`ticket-board`** (tool, `toolKind:"custom"`, stage `build`): expanded card shows "What runs
  this" set to "— not identified —"... no, wait, set to `custom` — the select shows "Custom tool"
  selected (its label), no pair-fields row (only for `selfhosted_llm`). Collapsed pill row:
  `[BUILD stage chip is row 1]` then, in `.pcard-tags`: `[Ticket system: board and transitions]`
  chip (the node's own title, since `custom`'s label rule is "the node's own title") — no cost tag
  today (tool's existing cost-chip gap, unrelated to this spec) — so this is the **only** tag on
  this card's row.
- **`ci`**, **`staging-deploy`**, **`prod-deploy`** (all `toolKind:"ci"`): each shows `[CI runner]`
  in its own collapsed tag row, alongside whatever cost/count tags that step already carries.
  Three separate node cards on the canvas, three identical `[CI runner]` chips — the repetition
  *is* the signal the board then aggregates.
- **`alerting`** (`toolKind:"sentry"`, stage `operate`): `[Sentry]` chip.
- All twelve `gate` steps and the trigger/output: no chip from this spec at all — `toolKind`
  doesn't apply to their types, so `toolKindChipHtml()` returns `""` for every one of them,
  identical to today.

### 8.2 Board view

```
Tool stack
What this pipeline names as running it — generated from the current canvas, not a separate
list to keep up to date.

PLAN      (coloured header, no cards — the finding itself, decision 32 §6.3)
BUILD     [Tool] Ticket system: board and transitions          · 1 step  ⌄
TEST      [Tool] CI runner                                     · 2 steps ⌄
DEPLOY    [Tool] CI runner                                     · 1 step  ⌄
OPERATE   [Tool] Sentry                                        · 1 step  ⌄
```

No unidentified-count line (all five tool steps carry a `toolKind` once the seed update lands —
decision 32 §6.2: "no unidentified count"). No unplaced region (every tool step in this seed
carries a `stage`). No model cards (zero agent/augmented steps — decision 32 §6.3's own point:
"zero model cards on a baseline document with €0 seats" is itself the contrast this view exists to
set up against the crawl/walk/run variants of the same process). Clicking the Test lane's "CI
runner" card expands to:

```
TEST      [Tool] CI runner                                     · 2 steps ⌃
            CI: build, unit tests, lint, SAST
            Auto-deploy to staging on merge
```

Clicking either step name jumps to Workflow and pulses that node — the exact fact hal's §6.3 named
as the one thing this whole feature produces that nothing else in the document already says.

## 9. What this spec does not touch

Confirms decision 32 §4's table holds at the visual layer too: no cost figure appears on any
identity chip or board card; no lane placement is stored (every lane's contents are recomputed on
every render from `config.stage`, same posture as `renderAnalysis()` — reads memory, mutates
nothing); no new `localStorage` key; the picker's `<select>` follows the exact discrete-action path
`config.model`/`config.mode` already use.

## 10. Crawl-safe slice — all of it, one shippable unit

Same reasoning `ux/11`/`ux/12` used: a picker with no on-card confirmation, or a board with no
picker to feed it, both fail on their own. One PR:

- `toolKindFieldHtml()`/`toolPairFieldsHtml()` on the `tool` node body, leading, per §2.
- The collapsed-shell identity chip, `.tag-pill` (plain family, no new visual class), placed after
  off-flow and before cost in `pcardTagsHtml()`, per §3.
- The discrete-toggle path (undo → write → `renderNodes()` → `persist()`) for all three selects.
- The rebuilt `#stageBoard`: intro, unidentified-count line, five coloured lanes, unplaced region,
  empty state, and the click-to-expand card with jump links — §5–§8, replacing
  `renderToolPalette()`/`renderStageBoard()` and everything decision 32 §4 lists as removed.
- The Scrum baseline seed update (decision 32 §6.5's five `toolKind` keys) — not optional; without
  it the first real look at this feature is an empty board, the exact failure mode both this spec
  and decision 32 are built to avoid.

Nothing here needs a schema version bump (decision 32 §5.5 already argued that in full) or a new
document field beyond what decision 32 specified. `data` builds straight from this spec plus
decision 32 §1/§5 for the data-layer contract.

## Smallest shippable slice I recommend

Ship the node-side picker, its collapsed chip, and the rebuilt board together, in one PR — same
"don't ship half a card shape" reasoning `ux/11`/`ux/12` and decision 15/17 already established. A
picker with nothing to show for it on the board, or a board with no way to populate it, both fail
the crawl bar independently. Build it, then run the acceptance test decision 32 §8 item 2 and §9
item 8 already named: look at the Scrum baseline's board (§8.2 above — one aggregated card, three
empty-ish lanes) and, once BL-007a's three variants exist, look at their three boards side by side.
If the boards say nothing the canvas and ledger don't already say, decision 32's own instruction is
to delete the view rather than grow it — that call is `data`-and-Kimmo's to make after building,
not mine to pre-empt here.
