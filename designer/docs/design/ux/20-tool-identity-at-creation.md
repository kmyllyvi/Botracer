# 20 — Tool identity at creation: pick the tool when adding the step

> Owner: belle · Status: ready to build (crawl-safe) · Date: 2026-09-25
> Trigger: Kimmo hit this directly — adding a Tool step to the canvas, it didn't appear on the
> Tools view. Cause: a new `tool` node starts with `config.toolKind` unset ("— not identified —"
> in the "What runs this" select), so it produces no card, only the quiet count line. Kimmo's
> framing: *"Isn't it just one field: which tool is it. A tool runs itself."* The label "What runs
> this" implies a separate runner; there isn't one — the tool **is** the step.
> No document/schema change. `config.toolKind` (+ `config.toolModel`/`config.toolRuntime`) stay
> exactly the wire fields decision 32 defined, with the same validation, the same "never inferred"
> rule, the same `format: gate-and-ledger/v3`. This spec only changes **when and how the author is
> asked**, and one field label.
> Builds on: `docs/design/decisions/32-tool-identity-on-nodes.md` (the field, §1/§5, untouched),
> `docs/design/ux/14-tool-identity.md` (the node-side picker this spec relocates the *first* ask
> of, and the collapsed chip this spec doesn't change), `docs/design/ux/18-process-level-tool-stack.md`
> (why an unidentified tool step produces no card — unchanged, still the correct behaviour for a
> step whose author genuinely hasn't said).
> Checked against `index.html` 2026-09-25: `BLOCK_DEFS` (1571–1578), `TOOL_DEFS`/`TOOL_ICONS`
> (1583–1614), `renderPalette()` (2925–2940), `addNode()` (2948–2965), `toolKindFieldHtml()`/
> `toolPairFieldsHtml()` (3578–3602), `toolKindChipHtml()` (3605–3609), the existing modal pattern
> — `.sheet-backdrop`/`.sheet` (928–957), `noteSheet` open/close/Escape (1533–1538, 6696–6727) —
> `.block-card`/`.block-icon`/`.block-copy` CSS (303–343), `.field-select`/`.field-label` (669–682),
> `fieldRow()` (3301–), `TYPE_LABEL` (used at 2950 as the generic new-node title).
> Mockup: `docs/design/ux/20-tool-identity-at-creation.mockup.html` — open it, don't just read this.

## 0. What this is, in one paragraph

Today, clicking "Add tool call" in the palette immediately creates an unidentified `tool` node —
the identity question is asked later, buried in the expanded card's first field, under a label
("What runs this") that implies a separate runner rather than naming the tool itself. This spec
moves the ask to the moment of creation: clicking the Tool block opens a small modal picker (reusing
the file's own existing `.sheet` dialog pattern — no new interaction paradigm) offering the
`TOOL_DEFS` vocabulary by name and icon, plus an explicit "decide later" way out. The step is
created already carrying the chosen `toolKind`, with its title defaulted to the tool's own label.
The existing node-card field survives, renamed **"Tool"**, still editable, still the same discrete
undo/render/persist path — so a step's identity is never locked in at creation; the picker just
stops making unidentified the silent default for every new tool step.

Nothing about `agent`/`augmented`'s `config.model` picker changes — this spec is `tool`-only, same
scope as decision 32 §1.4.

---

## 1. The picker: a modal sheet, not a popover or palette sub-items

### 1.1 Why a modal, and why this specific existing pattern

Three shapes were live options: an anchored popover under the block card, sub-items that replace
the single Tool card with eleven smaller rows in the palette itself, or a picker shown at drop time
(irrelevant here — see §1.2). I'm recommending the **modal sheet**, for one concrete reason: **this
codebase has no anchored-popover pattern anywhere** (`noteSheet`, `pasteSheet`, `aboutSheet` are
all centred `.sheet-backdrop`/`.sheet` dialogs; there is no positioned dropdown-menu CSS or JS to
extend). Inventing a first popover for one picker is a new interaction paradigm for a five-minute
problem; reusing `.sheet` is zero new CSS, zero new keyboard/focus/dismiss logic — `data` copies
`noteSheet`'s open/close/Escape/backdrop-click wiring (index.html 6696–6727) nearly verbatim.

Sub-items in the palette (option two) were rejected because it changes the *palette's* shape for
every session, forever, to serve a choice that's only relevant the moment someone clicks "Add tool
call" — eleven rows permanently visible where one card and a `tip` line sat before crowds a panel
that already lists six block types plus the standing autosave note (`.palette-note`).

### 1.2 Interaction, end to end

1. Author clicks the **"Add tool call"** block card (unchanged position, unchanged look — the palette
   itself is not touched by this spec beyond this one card's click behaviour).
2. Instead of `addNode("tool")` firing immediately, a modal opens: **"Which tool?"** — a list of the
   eleven `TOOL_DEFS` entries (icon + label, `TOOL_DEFS`'s own order: Slack, Linear, GitHub, Sentry,
   Claude, Codex, Cursor, Google Drive, CI runner, Custom, Self-hosted LLM), each a full-width
   button, plus one visually separated line at the bottom: **"Decide later — add the step
   unidentified."**
3. Clicking any tool button closes the modal and creates the step with that `toolKind` already set
   (§3 — title default, §4 — the self-hosted case).
4. Clicking **"Decide later"** closes the modal and creates the step exactly as today: no
   `toolKind`, title `"Tool call"` (the existing `TYPE_LABEL.tool` default, unchanged).
5. **Escape, clicking the backdrop, or an explicit close button add no step at all** — the same
   "clicking away means I didn't mean to do this" behaviour `noteSheet` already has for closing
   without side effects. This is deliberately a *different* outcome from "Decide later": one is "I
   want a tool step now, name it later," the other is "I didn't mean to click Add tool call." Both
   need to exist as distinct, reachable actions — collapsing them into one would either force every
   accidental click to leave a stray unidentified node the author has to find and delete, or make
   "decide later" require typing Escape, which reads as cancelling rather than deferring.

**Every other block type's click behaviour is unchanged** — this is a `tool`-only interception at
the very top of the existing click handler, not a new create-step flow every type now goes through.

### 1.3 Why not "at drop time"

There is no drop gesture to hook — `renderPalette()`'s block cards are plain buttons wired to a
`click` listener calling `addNode(type)` directly (index.html 2937); nothing in this file drags a
palette card onto the canvas. "Drag-to-canvas must keep working" is accordingly a non-issue: there
is no drag today, so nothing here removes or alters one. New nodes always land at a computed
`x`/`y` offset (`addNode()`, 2950) regardless of type, and this spec doesn't touch that placement
logic.

### 1.4 Keyboard and screen-reader shape

- `role="dialog"` `aria-modal="true"` `aria-labelledby` on the sheet title, matching `noteSheet`
  exactly (index.html 1533–1538's markup shape).
- Each tool option is a real `<button>` in natural tab order — arrow-key list navigation is not
  required (a `<button>` list tabs and activates on Enter/Space, which is sufficient; don't build a
  custom `role="listbox"`/roving-tabindex widget for eleven items where plain buttons already work
  and are what the rest of this file uses for every other list of choices, e.g. the block cards
  themselves).
- Focus moves to the first tool button on open; Escape closes with no step added (§1.2 item 5);
  focus returns to the "Add tool call" block card on any close, identical to where `noteSheet`
  returns focus after closing.
- Each button's accessible name is the tool's label; the tip text (`TOOL_DEFS[].tip`, e.g. "Chat,
  alerts, human handoffs") renders as a second, muted line inside the button — the same
  `.block-title`/`.block-tip` two-line shape the palette card itself already uses, so the picker
  reads as a natural extension of the card that opened it, not a different widget language.

### 1.5 This is still an explicit author choice — decision 32 §1.5 holds unchanged

Nothing here infers a tool from anything. The picker offers a closed list; the author reads eleven
short labels and picks one, or explicitly defers. No option is pre-selected, no button is
highlighted as a suggestion, no text on the sheet references the step's (not-yet-existing) title,
fields, or stage. This is the same "the author picks it, or the step is unidentified" rule decision
32 §1.5 states — moved earlier in time, not weakened.

---

## 2. Markup and CSS — reusing `.sheet`, `.block-card`'s inner shape

```html
<div class="sheet-backdrop" id="toolPickSheet" hidden>
  <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="toolPickTitle">
    <h3 id="toolPickTitle">Which tool?</h3>
    <p class="sheet-sub">Pick what this step runs on. You can change it later from the step's own
      card, or skip for now.</p>
    <div class="tool-pick-list" role="group" aria-label="Tool">
      <!-- one per TOOL_DEFS entry, in TOOL_DEFS order -->
      <button type="button" class="tool-pick-btn" data-kind="slack">
        <span class="block-icon type-tool">…TOOL_ICONS.slack…</span>
        <span class="block-copy">
          <span class="block-title">Slack</span>
          <span class="block-tip">Chat, alerts, human handoffs.</span>
        </span>
      </button>
      <!-- … github, sentry, claude, codex, cursor, gdrive, ci, custom, selfhosted_llm … -->
    </div>
    <button type="button" class="tool-pick-later" data-role="tool-pick-skip">
      Decide later — add the step unidentified.
    </button>
  </div>
</div>
```

```css
.tool-pick-list{ display:flex; flex-direction:column; gap:6px; max-height:340px; overflow:auto; }
.tool-pick-btn{
  display:flex; align-items:center; gap:10px; width:100%; text-align:left;
  background:var(--surface); border:1px solid var(--border); border-radius:8px;
  padding:8px 10px; cursor:pointer; font:inherit; color:var(--text);
}
.tool-pick-btn:hover, .tool-pick-btn:focus-visible{ border-color:var(--accent); background:var(--surface-2); }
.tool-pick-later{
  display:block; width:100%; text-align:center; margin-top:12px; padding:8px;
  background:none; border:none; border-top:1px solid var(--border);
  color:var(--text-dim); font-size:.78rem; cursor:pointer; font:inherit;
}
.tool-pick-later:hover, .tool-pick-later:focus-visible{ color:var(--text); }
```

Every one of `.tool-pick-btn`'s children reuses `.block-icon`/`.block-copy`/`.block-title`/
`.block-tip` **verbatim** (same classes, same rules already defined at index.html 303–343) — the
only new selectors are `.tool-pick-list`/`.tool-pick-btn`/`.tool-pick-later`, which style the list
container and button chrome, not the icon/label/tip typography already solved. `.tool-pick-later`
is deliberately *not* styled as a twelfth `.tool-pick-btn` (no border, no icon, muted text, a rule
above it) — it must read as a different kind of action from the eleven tool choices, matching §1.2
item 5's point that it's a distinct, considered choice, not a lesser tool option.

---

## 3. Title default — when it applies, and how it survives a later change

**Rule, stated once:** a tool step's title defaults to its tool's label. This applies in exactly two
moments, and never silently overwrites a title the author actually wrote:

1. **At creation**, when a tool is picked from the sheet: `title = TOOL_DEFS[kind].label` (e.g.
   picking Slack creates a step titled **"Slack"**; picking Custom creates one titled **"Custom
   tool"** — `TOOL_DEFS.custom.label`, verbatim, the same string the sheet button itself showed).
   Picking "Decide later" keeps today's behaviour: `title = TYPE_LABEL.tool` ("Tool call").
2. **On a later change of `toolKind` from the node card's own "Tool" select** (§4) — **only if the
   title still exactly equals the default label for the step's *current* `toolKind`** at the moment
   of the change. If it matches, the title updates to the new kind's default label. If the author
   has typed anything else at all — even a one-character edit — the title is left alone,
   permanently, regardless of how many more times `toolKind` changes afterward.

No new field is needed to track "is this still the default": the check is a plain string
comparison against the *current* `toolKind`'s own default label (or `"Tool call"` if `toolKind` is
unset), computed at the instant of the change, before the new value is written. This is simple
enough to state in one sentence and predictable enough that an author who never touched the title
always sees it track their tool choice, while an author who renamed the step even slightly never
has that rename silently clobbered.

```js
function toolDefaultTitle(kind){
  if (!kind) return TYPE_LABEL.tool;                 // "Tool call" — unidentified
  var def = TOOL_DEFS.filter(function(d){ return d.kind === kind; })[0];
  return def ? def.label : TYPE_LABEL.tool;
}
// inside the existing toolKind <select> change handler, before overwriting n.config.toolKind:
if (n.title === toolDefaultTitle(n.config.toolKind)) {
  n.title = toolDefaultTitle(newKind);
}
n.config.toolKind = newKind || undefined;
```

This never fires for `selfhosted_llm`'s two companion selects (`toolModel`/`toolRuntime`) — those
never touch the title, only the pairing shown in the identity chip and on the Tools board.

---

## 4. Self-hosted LLM — the one composed capability

Picking **Self-hosted LLM** in the sheet closes it and creates the step with `toolKind:
"selfhosted_llm"`, title `"Self-hosted LLM"` (`TOOL_DEFS.selfhosted_llm.label`), and — per decision
32 §1.5/§8.6, unchanged — **`toolModel` and `toolRuntime` left absent**. The sheet does not grow a
second screen asking for the model/runtime pair; the two existing selects on the node's expanded
card (`toolPairFieldsHtml()`, unchanged by this spec) are exactly where that pairing gets picked,
appearing automatically the moment the card is expanded, both defaulting to their own named-absent
option. This keeps the creation moment to one decision ("which tool") rather than three, and keeps
faith with decision 32's explicit refusal to ever land a self-hosted pairing pre-filled — a picker
that asked for all three at once would be one screen further from that rule, not closer to it.

---

## 5. The node card: rename only, no structural change

**"What runs this" → "Tool."** One string change, in `toolKindFieldHtml()`:

```js
var html = fieldRow("Tool", '<select class="field-select" data-field="toolKind">'+opts+'</select>');
```

Everything else about the field is untouched: same `<select>`, same option list (still including
`"— not identified —"` as the explicit absent state — a step created via "Decide later," or an
imported document with no `toolKind`, still needs a way to show and set "unidentified" from the
card itself), same discrete undo → write → `renderNodes()` → `persist()` path (decision 32 §2.4,
unchanged), same placement leading the `tool` body ahead of the off-flow echo (ux/14 §1, unchanged
— this spec does not reopen the row-1 refusal that spec already settled), same collapsed-shell
`.tag-pill` chip (`toolKindChipHtml()`, unchanged). The rename is the whole change here: "Tool"
names the fact directly ("this step's tool is Slack"), where "What runs this" implied a search for
a separate runner the step doesn't have — Kimmo's own framing, kept as the fix.

---

## 6. Custom stays the escape hatch — unchanged

`toolKind: "custom"` still means "identified — a thing not in the list," still labelled on the
Tools board by the node's own title (ux/18 §5.2/§5.7's rule, untouched by this spec). The only
difference this spec makes to the Custom path: the title starts as **"Custom tool"** instead of
blank, so a step created via Custom and never renamed still reads as *something* on the board
rather than `"Untitled"` (`toolIdentityLabel()`'s existing fallback for a blank title, index.html
2985). An author who genuinely means "a specific vendor" is still expected to rename it — this
spec doesn't relax ux/18 §5.7's point that a vague `custom` card is a document problem, not a view
problem; it just makes the un-renamed default slightly more honest than an empty string was.

---

## 7. Legacy / imported tool steps — unchanged, stated for completeness

An existing `tool` step with no `toolKind` (created before this ships, or imported from a document
that never set one) keeps working exactly as today: fully legal, fully priced, fully analysed,
shows the quiet "N tool steps name no tool yet" count on the Tools view (ux/18 §7.4), and shows
`"— not identified —"` in the now-renamed "Tool" select. This spec changes the **moment of asking**
for a brand-new step created through the palette; it does not touch validation, import, or any
existing document's stored data.

---

## 8. What this does not change

| | Unchanged? | Note |
|---|---|---|
| `config.toolKind`/`toolModel`/`toolRuntime` — shape, validation, warnings, `format` | **yes** | decision 32 §1/§5, untouched |
| The "never infer, never pre-fill" rule | **yes** | still true; the picker asks earlier, never guesses |
| The Tools board (ux/18) — grouping, columns, badges, filter, unidentified count | **yes** | reads the same field, same way |
| `agent`/`augmented`'s `config.model` picker | **yes** | out of scope, decision 32 §1.4 |
| Row 1 / decision 17's "fixed and never editable" rule | **yes** | the "Tool" field still lives in the body, per ux/14 §1 |
| The collapsed-shell identity chip (`toolKindChipHtml()`) | **yes** | |
| Cost, touchpoints, Analysis, Compare | **yes** | this field enters no formula, unchanged |
| The palette's other five block types | **yes** | only the Tool card's click behaviour is intercepted |

---

## 9. Decisions Kimmo may want to confirm

1. **Modal sheet vs. an anchored popover.** I'm recommending the modal (§1.1: reuses an existing,
   already-built pattern with zero new interaction code) over a popover (a genuinely new widget
   this codebase has never needed before). If Kimmo wants the lighter, anchored feel instead, that's
   a real but larger ask — flag it before `data` starts, since it changes the CSS/JS shape in §2,
   not just the wording.
2. **"Decide later" wording.** Plain, no banned words per decision 32/26's list (no "skip,"
   "later," … wait — "later" is fine, the banned list is "missing/incomplete/unconfigured/required/
   please/fix"; "Decide later" doesn't use any of them). Confirm the phrase reads right; alternatives
   considered: "Not sure yet," "Add without a tool" (rejected — implies the step itself is toolless,
   when a `tool` step by definition runs on something, just unnamed).
3. **Custom's default title, "Custom tool."** Matches `TOOL_DEFS.custom.label` verbatim, so it's
   consistent with every other kind's default — but it's a slightly less useful placeholder than
   the other ten (a real vendor name vs. a category name). Acceptable per §6's framing, but worth a
   glance once built.

---

## 10. Crawl-safe slice — one PR

- The click-intercept on the Tool block card (§1.2) and the new `#toolPickSheet` markup/CSS (§2),
  reusing `.sheet-backdrop`/`.sheet`/`noteSheet`'s open-close-Escape wiring verbatim.
- `addNode()` widened to accept an optional `toolKind` argument (§1.2 items 3–4) — a one-line
  signature change, no new node-type branch.
- The title-default logic at creation and on a later `toolKind` change (§3), including the
  `toolDefaultTitle()` helper.
- The Self-hosted LLM case (§4): sheet creates the step with the kind set and both pairing fields
  left absent; no sheet-side change beyond treating it as one more list item.
- The one-string rename, "What runs this" → **"Tool"** (§5).
- No seed changes required — this spec doesn't touch any existing document's stored `toolKind`
  values (contrast ux/18 §5.7, a separate, already-landed change).

Nothing here needs a schema version bump or a new document field — every field this spec touches
already exists, already validated, already carrying `format: "gate-and-ledger/v3"` per decision 32
§5.5.

## Smallest shippable slice I recommend

Everything in §10, as one PR — a picker with no title-default logic would leave every newly
identified step titled generically ("Tool call") right after the author just told it which tool it
is, which is a worse first impression than today's single unidentified default. Ship the sheet, the
title rule, and the field rename together.
