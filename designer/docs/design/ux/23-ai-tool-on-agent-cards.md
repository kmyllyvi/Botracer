# 23 — AI tool identity on agent/augmented cards

> Owner: belle · Status: ready to build (crawl-safe), slice A2 only · Date: 2026-09-28
> Answers: `docs/design/decisions/50-ai-coding-tools-as-step-identity.md` §6 (the belle brief) for
> slice A2 — card controls and the creation picker. Slice A1 (contract, validator, board, legend)
> is `hal`'s and `data`'s, already fully specified in decision 50 §5/§7, and is not reopened here.
> Builds on: `ux/14-tool-identity.md` (the `tool`-node picker and chip this spec extends to
> agent/augmented, reusing its component shapes verbatim — `fieldRow`, `.tag-pill`, `.field-select`),
> `ux/20-tool-identity-at-creation.md` (the `#toolPickSheet` modal this spec generalizes to a second
> caller), `ux/09-collapsed-node-cards.md` / decision 15/17 (row 1 stays fixed; a fact visible in one
> shell must be visible in both; continuous-typing fields patch echoes, never call `renderNodes()`).
> Reads decision 50 in full, especially §6.
>
> **Node internals note for `data`:** `config.toolName` is continuous-typing (like `manualMinutes`,
> `fields` values) — it must mutate `n.config` directly in its own `input` listener and patch the
> collapsed tag row via the existing `updateNodeCostChips()` call, **never** call `renderNodes()`
> on keystroke, per `AGENTS.md`'s node-internals rule. `config.toolKind` and clearing/setting
> `config.model` stay discrete actions (push undo → write → full `renderNodes()` → `persist()`),
> the same path `config.model`'s `<select>` already uses.

## 0. What this changes, in one paragraph

Decision 50 gives agent/augmented steps a second identity field: `config.toolKind` (which product
the work happens in — Claude, Codex, Cursor, Copilot, v0, Windsurf, Lovable, or Custom) alongside the existing
`config.model` (which model, now optional, no longer pre-filled). This spec places both controls on
the expanded card, decides what the collapsed card shows for each, generalizes the `ux/20` creation
picker to "Add agent task"/"Add augmented", and finalizes every string A2 needs — labels, the
collapsed chip, the picker copy, the inspector's model-or-tool fallback, and the validator warnings
decision 50 §5.3 drafted as claim specs.

**Tool leads, model is optional** is implemented as: the Tool select sits above the Model select in
the field order (both still below the fixed cost-chip/off-flow/risk-mark echoes, which keep their
existing "literal first child" position — that rule predates this feature and isn't reopened here).
The two facts get two separate on-card slots and are never merged into one string.

---

## 1. Expanded card — field order

Current agent/augmented body (fixed echoes, then field rows) gains two new rows at the top of the
field-row section, immediately after the existing echoes and before `Model`:

```
[cost chip echo]           ← unchanged, first child, always
[off-flow echo]            ← unchanged, second child
[risk-mark echo]           ← unchanged, third child
──────────────────────────
Tool          <select>     ← NEW (§2)
  Tool name   <input>      ← NEW, only when Tool = Custom (§3)
Model         <select>     ← existing, now optional (§4)
Mode          [Subscription | API]   ← unchanged
[api price / sub price fields]        ← unchanged
Minutes by hand, each time            ← unchanged
Human share (augmented only)          ← unchanged
Times / {unit}                        ← unchanged
People (augmented only)               ← unchanged
[Must stay human toggle]              ← unchanged
[risk-marks toggle section]           ← unchanged
[off-flow toggle]                     ← unchanged
[fields section]                      ← unchanged
```

Nothing below `Model` moves. This is the smallest insertion that satisfies "tool leads, model
optional": leading *the identity fields*, not overriding the pre-existing echo-stack rule.

---

## 2. The Tool select

Reuses `toolKindFieldHtml()`'s exact shape from `ux/14` §2.2, narrowed to `AI_TOOL_KINDS`:

```js
function agentToolFieldHtml(n){
  var opts = '<option value="">— not identified —</option>' +
    AI_TOOL_KINDS.map(function(kind){
      var def = TOOL_DEFS.filter(function(d){ return d.kind === kind; })[0];
      return '<option value="'+kind+'"'+(kind === n.config.toolKind ? ' selected' : '')+'>'+
        escapeHtml(def.label)+'</option>';
    }).join("");
  var html = fieldRow("Tool", '<select class="field-select" data-field="toolKind">'+opts+'</select>');
  if (n.config.toolKind === "custom") html += toolNameFieldHtml(n); // §3
  return html;
}
```

- **Label: "Tool"** — matches the rename `ux/20` already made on the `tool`-node field, so one word
  means the same thing on every card type that carries this fact. Not "AI tool" (the type already
  restricts the list to AI-capable products; saying "AI tool" on the card would just repeat what
  the dropdown's own eight options already show) and not "What runs this" (`ux/20`'s own rejected
  wording, kept rejected here for the same reason: it implies a separate runner the step doesn't
  have).
- **Options, in `AI_TOOL_KINDS` order:** Claude, Codex, Cursor, GitHub Copilot, v0, Windsurf, Lovable, Custom tool —
  the exact eight labels `TOOL_DEFS` already defines, no new label strings.
- **Default option: "— not identified —"** — the same named-absent string every other `toolKind`
  select in the file already uses (`ux/14` §2.2). Not "— none —", not blank: one absent-state
  string across the whole codebase, so a reader who has seen it on a `tool` card recognizes it
  instantly here.
- **Discrete path**, identical to `ux/14` §2.4: push undo → `n.config.toolKind = select.value ||
  undefined` → full `renderNodes()` (a kind change can reveal/hide the `toolName` row and always
  changes the collapsed chip) → `persist()`.
- Switching **away from** `custom` leaves a previously typed `config.toolName` in memory
  un-cleared, same tolerance `ux/14` §2.3 already grants `toolModel`/`toolRuntime` — the validator
  drops a stray `toolName` on import when `toolKind` isn't `custom` (decision 50 §5.3), so a stale
  value is harmless and self-corrects on export/import. `data` may clear it in the handler for
  tidiness; not required.

---

## 3. The `toolName` field — only under Custom, continuous-typing

```js
function toolNameFieldHtml(n){
  var v = n.config.toolName || "";
  return fieldRow("Tool name",
    '<input type="text" class="kv-value" data-field="toolName" maxlength="60" value="'+
    escapeHtml(v)+'">');
}
```

- **Label: "Tool name"** — plain, matches the register of every other free-text field label in the
  file ("Minutes by hand, each time," not "manualMinutes"). No placeholder-only field (house rule:
  placeholder text disappears the moment there's a value, which is exactly when a reader most needs
  to know what the box is for) — the label is a real, always-visible caption; the placeholder, if
  `data` wants one, can be an example like `"e.g. Windsurf"` but is decorative, not the label.
- **Reuses `.kv-value`**, the same single-line text input class the node's free-text `fields` rows
  already use — no new input styling.
- **Continuous-typing.** Its `input` listener writes `n.config.toolName = input.value` directly
  (trim on read, not on every keystroke — matches how other free-text fields avoid fighting the
  caret) and calls the existing `updateNodeCostChips()` — which already does a full `.pcard-tags`
  reassignment (per `AGENTS.md`'s "keep the count/people pills live" mechanism) — so the collapsed
  chip (§5) appears the instant a name is typed, with **no `renderNodes()` call** and no risk of
  losing focus.
- Blank stays blank (no default text invented). A `custom` step with an empty `toolName` shows no
  collapsed chip (§5) and is legal — decision 50 §2.2's "not on the board, counted in the
  unidentified line" is the data-layer twin of this UI rule.

---

## 4. The Model select — "— not stated —", and why it isn't cosmetic

```js
function modelFieldHtml(n){
  var opts = '<option value="">— not stated —</option>' +
    MODELS.map(function(m){
      return '<option value="'+m.name+'"'+(m.name === n.config.model ? ' selected' : '')+'>'+
        escapeHtml(m.name)+'</option>';
    }).join("");
  return fieldRow("Model", '<select class="field-select" data-field="model">'+opts+'</select>') +
    '<div class="field-hint">Optional — set it only if you know which model runs the step.</div>';
}
```

- **"— not stated —"** — the same absent-state word family as "— not identified —" (Tool) and
  "— not placed —" language elsewhere in the file, so a reader learns the vocabulary once. Not
  "unknown" and not "none": "unknown" would read as an error the tool can't resolve; "none" would
  read as "no model runs this," a claim about the world the document isn't making. "Not stated" is
  the same register decision 50 §5.4's legend sentence and readme line already use for this exact
  fact ("names the model only when it is known").
- **A permanent, one-line hint under the select** — *"Optional — set it only if you know which model
  runs the step."* — always visible, not conditional on the value, so it never needs its own
  listener or patch path. This is the concrete fix for decision 50 §6 item 2's "shown as optional":
  before this change a document with no model silently showed `MODELS[0]` selected (the browser's
  own first-option fallback), which claimed a fact the document didn't have. The hint plus the
  named-absent option together make the empty state legible instead of accidental.
- **Selecting "— not stated —" deletes `config.model`** (writes `undefined`, never `""`) and
  **leaves `config.api` untouched** — per decision 50 §2.4, the engine prices `config.mode`/
  `config.api` directly, never the model name, so clearing the model changes nothing about what the
  step costs. `data`: this is the same discrete path (`push undo → write → renderNodes() →
  persist()`), unchanged.
- `.field-hint` reuses the file's own small muted-caption class already used for the "priced as N
  people" hint (`AGENTS.md`, People field) — no new CSS.

---

## 5. Collapsed card — two facts, two slots, never merged

**Description line (`nodeDescText()`) keeps showing the model, unchanged in mechanism, now legally
empty:**

```js
function nodeDescText(n){
  if (n.type === "agent" || n.type === "augmented") return n.config.model || "";
  // tool/gate branches unchanged
}
```

When `config.model` is absent, the description line is simply omitted (the existing "omitted when
the source is empty" rule, unchanged — no placeholder text, no "no model set").

**Collapsed tag-pill row gains the tool identity chip, extending `toolKindChipHtml()`:**

```js
function toolKindChipHtml(n){
  if (!["tool","agent","augmented"].includes(n.type)) return "";
  var label = toolIdentityLabel(n);   // extended per decision 50 §3/§6.2 to read agent/augmented's config.toolKind
  if (!label) return "";              // custom + no toolName: nothing to show, matches the board rule
  return '<span class="tag-pill">'+escapeHtml(label)+'</span>';
}
```

`toolIdentityLabel(n)` is the same label function the Tools board already uses (decision 50 §3) —
the UI never computes its own copy of "which label for which kind," it reads the one function that
already exists so the chip and the board can never disagree. On `custom` with a blank `toolName`,
the chip renders nothing (not "Custom tool", not a dash) — an unnamed custom tool is exactly as
unshown here as it is on the board.

**Placement in `pcardTagsHtml()`'s order — unchanged from `ux/14` §3, now applying to
agent/augmented too:**

```
[↻ Off-flow]  [Cursor]  [€…/sprint]  [×N / sprint]  [N people]  [✓ Must stay human]  |  [risk marks…]
```

**Why the split (model in the desc line, tool in the chip row) rather than one combined string:**
decision 50's whole argument is that these are two different facts that must never be collapsed
into one ("Cursor running Claude" must never become one string a reader can't take apart). Keeping
them in the two slots the card already has — one for the dominant free-text-style fact, one for the
plain-fact chip row — costs zero new UI and matches the same split the expanded card uses (two
separate field rows). A reader sees, in order: title → what model (if stated) → tags including
which tool (if stated) → cost. See §11 Q2 if Kimmo wants a single merged line instead.

**Result on a fully-stated step:** desc line reads *"Claude — Sonnet-class"*, tag row includes a
**[Cursor]** chip — "built by prompting Claude, inside Cursor," in two glances, never one invented
sentence. On a step with only a tool stated: no desc line, one **[Cursor]** chip. On a step with
neither: no desc line, no chip — collapsed card shows only the title, exactly as an unidentified
`tool` step does today.

---

## 6. Creation — "Add agent task" / "Add augmented" open the `ux/20` picker, filtered

**Recommendation: yes**, generalizing the existing `#toolPickSheet` rather than building a second
modal. This is the smaller change: the sheet, its open/close/Escape/backdrop wiring, and its
`.tool-pick-btn`/`.tool-pick-later` styling are already built for `tool`; reuse is one parameter,
not new chrome.

**Generalization — one sheet, a `context` the caller passes:**

```js
openToolPickSheet({ context: "agent" | "augmented" | "tool" })
```

| | `tool` (unchanged, `ux/20`) | `agent` / `augmented` (new) |
|---|---|---|
| List | all 11 `TOOL_DEFS` | `AI_TOOL_KINDS` only (Claude, Codex, Cursor, Copilot, v0, Windsurf, Lovable, Custom) |
| Subtitle | "Pick what this step runs on. You can change it later from the step's own card, or skip for now." | **"Pick where this task runs. You can change it later from the step's own card, or add it without naming one now."** |
| Title default on pick | `title = TOOL_DEFS[kind].label` | **title unchanged** — stays `TYPE_LABEL.agent`/`TYPE_LABEL.augmented` ("Agent task" / "Augmented"), regardless of which tool is picked |
| Model on pick | n/a | **stays absent** — the picker never sets `config.model`, on any choice, including "Decide later" |
| "Decide later" button text | "Decide later — add the step unidentified." | **same string, unchanged** — generic enough to cover any step type without rewriting |

- **Title-default guard:** `toolDefaultTitle()`'s re-default-on-change logic (`ux/20` §3) is guarded
  to `n.type === "tool"` only. On agent/augmented, changing the Tool select later — from the sheet
  at creation or the card afterward — **never** touches the title, under any circumstance. This is
  a one-line guard, not new logic, per decision 50 §6 item 4.
- **Self-hosted LLM is not offered** here — it isn't in `AI_TOOL_KINDS` (decision 50 §2.1); the
  agent/augmented picker's list is exactly eight buttons (seven tools + Custom), never eleven.
- Picking **Custom** creates the step with `toolKind: "custom"`, `toolName` absent, title unchanged
  — the `toolName` field then appears on the expanded card (§3) for the author to fill in later; the
  sheet doesn't grow a text input of its own, matching `ux/20` §4's reasoning for keeping the
  self-hosted pairing off the sheet too (one decision per sheet visit).
- **Escape / backdrop click** — no step is added, identical to `ux/20` §1.2 item 5.

---

## 7. Inspector — the covered/API step rows (model-or-tool fallback)

Wherever a covered-step or API-step row currently prints `config.model` (the subscriptions block's
covered-steps list, the API-steps list), the value shown becomes:

```js
function stepIdentityLabel(n){
  return n.config.model || toolIdentityLabel(n) || "—";
}
```

- **Model known:** unchanged — *"Backend built by prompting — Claude — Sonnet-class"*.
- **Model absent, tool known:** *"Backend built by prompting — Cursor"* — the tool label takes the
  model's old slot in the sentence, same hyphen format, no new sentence shape.
- **Neither known:** *"Backend built by prompting — —"*. A literal em dash in the value slot, not
  an omitted clause — decision 50 §6 item 6 bans "missing"/"unknown model"/"required", and an
  omitted clause would read as a rendering gap rather than a stated fact; a plain dash reads the
  same way every other "no value" cell in this file already reads (e.g. the oversight matrix's own
  dash for "no").

This is the only inspector change A2 needs; nothing about the subscription math, the breakeven
sentence, or the seats block changes (decision 50 §2.4 — cost reads `mode`/`api`, never this label).

---

## 8. Final strings

### 8.1 New UI copy (this spec's own words)

| Element | String |
|---|---|
| Tool select label | `Tool` |
| Tool select absent option | `— not identified —` |
| Tool name field label | `Tool name` |
| Tool name placeholder (decorative only, not the label) | `e.g. Windsurf` |
| Model select absent option | `— not stated —` |
| Model field hint (always visible) | `Optional — set it only if you know which model runs the step.` |
| Picker subtitle (agent/augmented) | `Pick where this task runs. You can change it later from the step's own card, or add it without naming one now.` |
| Inspector fallback, neither known | `—` (em dash, in the model slot) |

### 8.2 Validator warnings (decision 50 §5.3, finalized wording)

These fire on import/paste, not from the card UI, but are finalized here per this task's brief.
`where` is the existing `pipeline → nodes[i] ("<title>")` prefix every other warning in the file
already uses.

| Case | Warning |
|---|---|
| `toolKind` a known kind outside `AI_TOOL_KINDS` (e.g. `slack`) | `toolKind "slack" names a tool an agent or augmented step can't run in — ignored. If the step posts to Slack, add a tool step for that.` |
| …outside subset, `selfhosted_llm` | `toolKind "selfhosted_llm" names a tool an agent or augmented step can't run in — ignored. Use model "Open-source, self-hosted" instead.` |
| `toolKind` an unrecognized string | `toolKind "X" isn't recognized — ignored. If this is a real tool not yet on the list, use custom and put the name in toolName.` |
| `toolKind` on gate/trigger/output | `toolKind only applies to tool, agent or augmented steps — ignored.` |
| `toolName` present, `toolKind` ≠ `custom` | `toolName only applies when toolKind is "custom" — ignored.` |
| `toolName` non-string, non-blank | `toolName must be text — ignored.` |
| `toolName` blank | *(silent — no warning)* |
| `toolName` over 60 characters | `toolName shortened to 60 characters.` |
| `custom` with no `toolName` | *(silent — legal; the step just isn't on the board yet)* |
| `model` absent or blank | *(silent — the model is optional)* |
| `model` unmatched by the price table | `model "X" isn't in the price table — left unstated.` |
| `mode: "api"`, no usable model, no `api` | `no model or api price given — priced at the placeholder ¤0.03 per run. Set api to the real price.` |
| `toolModel`/`toolRuntime` on agent/augmented | *(unchanged, decision 32's existing string — not respecified here)* |

**Banned words, confirmed absent from every string above and from every A2 UI string:** "missing",
"unknown model", "required", "please", "fix", "incomplete", "unconfigured" — decision 50 §6 item 6
and the existing decision 26/29 list, both honoured.

---

## 9. CSS / component reuse — nothing new

| Need | Reused from |
|---|---|
| Tool `<select>` | `.field-select` (existing) |
| Tool name `<input>` | `.kv-value` (existing, `fieldsSectionHtml`'s own text input) |
| Model hint line | `.field-hint`-equivalent class already used for the People "priced as N" hint |
| Collapsed chip | `.tag-pill` (existing, plain neutral family — same as cost/count/people, not the risk-mark or off-flow families) |
| Creation picker | `#toolPickSheet`, `.tool-pick-btn`, `.tool-pick-later` (existing, `ux/20`, parameterized by `context`) |

No new class, no new color token, no new modal.

---

## 10. Crawl-safe slice — one PR, matches decision 50's own A2 scope

1. `agentToolFieldHtml()` + `toolNameFieldHtml()` on the `agent`/`augmented` expanded body, per §1–3.
2. `modelFieldHtml()` gains the "— not stated —" option and the permanent hint line, per §4.
3. `toolKindChipHtml()` extended to `agent`/`augmented`, reusing `toolIdentityLabel()`, per §5.
   `nodeDescText()` needs no change beyond legally returning `""`.
4. `#toolPickSheet` generalized with a `context` parameter; "Add agent task"/"Add augmented" wired
   to open it filtered to `AI_TOOL_KINDS`, with the title-default guard restricted to `type ===
   "tool"`, per §6.
5. The inspector's covered/API row fallback, `stepIdentityLabel()`, per §7.
6. Undo covers the Tool select, the Model select (including clearing it), and the picker's create
   action — the `toolName` input is continuous-typing and is covered by undo only via whatever
   already covers other continuous-typing fields (per `AGENTS.md`, none of them push undo
   mid-keystroke; this is consistent with `manualMinutes`/`fields` values today, not a gap A2
   introduces).
7. A jsdom check (mirroring decision 50 §7 item 11): a new augmented step made via the picker with
   Copilot has `toolKind: "copilot"`, no `model`, `title === "Augmented"`, shows a **[GitHub
   Copilot]** collapsed chip, and appears on the Tools board as GitHub Copilot.

## Smallest shippable slice I recommend

All of §10 together, in one PR — the same "don't ship half" reasoning `ux/14`/`ux/20` already used:
a Tool select with no collapsed confirmation, or a creation picker with no card control to change
the choice afterward, both fail independently. If Kimmo wants to cut scope further, item 4 (the
creation picker) is the one piece that can be dropped without breaking anything else — see Q1 below.

---

## 11. Questions for Kimmo

> **Answered 2026-09-30 (Kimmo): both as recommended.** Q1: ship the creation picker for
> agent/augmented. Q2: keep tool and model split across two slots (chip + description line).
> Tool list corrected by the session to include Windsurf and Lovable (decision 50, Kimmo's call 1).


1. **The creation picker for agent/augmented (§6).** I'm recommending reusing `ux/20`'s sheet,
   filtered to the `AI_TOOL_KINDS` tools, same as `hal`'s recommendation in decision 50 §6 item 4. If you'd rather
   ship A2 without it — new agent/augmented steps just show "— not identified —" on the Tool select
   until set from the card, same as today's model behaviour minus the prefill — that's one line
   removed from §10 (item 4) and nothing else changes. Which do you want?
2. **The collapsed-card split (§5).** Model stays in the description line, tool identity becomes a
   new chip in the tag row — two slots, never merged into one string, matching decision 50's own
   "two facts" argument. An alternative is one combined description line, e.g. *"Cursor — Claude —
   Sonnet-class"*, which reads faster at a glance but re-introduces exactly the kind of merged
   string decision 50 was written to avoid. I recommend keeping them split; flag if you'd rather see
   the combined line.
