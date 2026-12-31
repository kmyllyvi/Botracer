# 54 — AI coding tools as step identity, slice A2: shipped

> Owner: data · Status: **shipped (slice A2 only)** · Date: 2026-09-30
> Built from: [`ux/23-ai-tool-on-agent-cards.md`](../ux/23-ai-tool-on-agent-cards.md) (the spec;
> Kimmo answered both §11 questions as recommended — ship the creation picker, keep tool and model
> split across two slots) and [`50-ai-coding-tools-as-step-identity.md`](50-ai-coding-tools-as-step-identity.md)
> (binding, Kimmo's call 3 at the top: stop pre-filling "Claude — Sonnet-class" on new agent/
> augmented steps). Follows: [`53-ai-coding-tools-a1-shipped.md`](53-ai-coding-tools-a1-shipped.md)
> (contract, validator, board, legend). Trigger: `backlog.md` → BL-014g.

## What shipped

Slice A2 — the on-canvas card controls and the creation picker. Slice B (seat→tool link) is
still waiting on Kimmo per his own call #2 and is untouched here.

1. **The Tool `<select>` on agent/augmented cards** (`agentToolFieldHtml()`), reusing
   `toolKindFieldHtml()`'s exact shape and discrete path, narrowed to `AI_TOOL_KINDS` (Claude,
   Codex, Cursor, GitHub Copilot, v0, Windsurf, Lovable, Custom tool) with the same named-absent
   `"— not identified —"` default. It leads the field-row section, immediately above **Model** —
   both still below the fixed cost-chip/off-flow/risk-mark echoes (ux/23 §1).
2. **The `toolName` field** (`toolNameFieldHtml()`), revealed only when `toolKind === "custom"`,
   reusing `.kv-value` styling, 1–60 chars, with a decorative `"e.g. Windsurf"` placeholder and a
   real `"Tool name"` label. Continuous-typing: its own `input` listener writes
   `n.config.toolName` directly and calls `updateNodeCostChips()` (which reassigns `.pcard-tags`
   wholesale — decorative, no inputs inside, safe mid-keystroke) — never `renderNodes()`. Verified
   the input keeps focus across a keystroke and the collapsed chip updates live.
3. **The Model `<select>` gained a named-absent `"— not stated —"` option** (`modelFieldHtml()`)
   plus a permanent `.node-tip-small` hint ("Optional — set it only if you know which model runs
   the step."). Selecting it deletes `config.model` (never writes `""`) and leaves `config.api`
   untouched — verified: setting a model then clearing it back to "not stated" left the node's
   priced cost-per-run figure unchanged, since the engine prices `config.mode`/`config.api`, never
   the model name.
4. **New agent/augmented steps no longer pre-fill a model** (`addNode()`, decision 50 Kimmo's
   call 3): `config.model`/`config.api` are absent from creation; the Model select shows
   "— not stated —". `addNode()` also accepts the same optional `toolKind` argument agent/tool
   already used, writing `config.toolKind` at creation without ever touching the title (which
   stays `TYPE_LABEL.agent`/`TYPE_LABEL.augmented`, never the tool's label — that re-default rule
   stays `type === "tool"`-only, see item 6).
5. **The collapsed-card tool-identity chip** now covers agent/augmented. `toolIdentityLabel()`
   was extended: for agent/augmented, `toolKind` (when set) resolves to its `TOOL_DEFS` label (or
   `toolName` under `custom`, or `""` when `custom` has no name yet — no chip, matching the board's
   own rule); when `toolKind` is absent it returns `""` (the model, if any, is a different fact and
   stays in the description line via `nodeDescText()`, unchanged). `toolKindChipHtml()` was widened
   to render for `tool`/`agent`/`augmented` alike, using this label. `agentModelDisplayText()` (the
   inspector's covered/API row) was simplified to `n.config.model || toolIdentityLabel(n) || "—"` —
   same fallback chain ux/23 §7 specifies, now sharing one function with the chip instead of a
   second copy of the same rule.
6. **The creation picker (`#toolPickSheet`) was generalized**, not duplicated. `openToolPickSheet()`
   now takes `{ context, returnFocusEl }`; the tool list and subtitle swap by context — `tool` still
   offers every `TOOL_DEFS` kind with the original subtitle, `agent`/`augmented` are narrowed to
   `AI_TOOL_KINDS` with the new subtitle ("Pick where this task runs…"). Palette clicks on "Add
   agent task"/"Add augmented" now open the sheet (previously only "Add tool call" did); every
   other block type still calls `addNode(type)` directly. Picking a tool never sets the title on
   agent/augmented (it stays `TYPE_LABEL`) and never sets a model, matching the tool-step sheet's
   own "Decide later — add the step unidentified" exit, reused verbatim. The `toolDefaultTitle()`
   re-default-on-change guard in the `toolKind` `<select>`'s change handler is now scoped to
   `n.type === "tool"` — verified by direct test: changing a tool step's Tool select still retitles
   it (unchanged behaviour), while changing an agent step's Tool select never touches its title,
   even when the title still equals `TYPE_LABEL.agent`.

## Verification

- `node --check` on the extracted `<script>` block: clean.
- No live GUI browser was used; verification instead drove the actual, unmodified `index.html`
  under `jsdom` (`runScripts: "dangerously"`), dispatching real `click`/`input`/`change` DOM events
  against the rendered page — clicking palette cards, the picker's buttons, node headers, typing
  into inputs — and reading back the resulting DOM and `localStorage`, with a `window.onerror`
  listener asserting zero console errors throughout. This is closer to true browser verification
  than a function-extraction harness (decision 53's method) and was used because `jsdom` was
  installable in this environment.
- **A new agent step via the picker, choosing GitHub Copilot:** `toolKind: "copilot"`, no `model`,
  title `"Agent task"` (unchanged), collapsed chip shows `[GitHub Copilot]`, model select shows
  `"— not stated —"` selected, cost text renders (`API €0/sprint`, honest zero — no price to
  invent). Appears on the Tools board as GitHub Copilot (jsdom-driven click into the Tools view
  confirmed the board's text includes "GitHub Copilot"). Matches decision 50 §7 item 11's jsdom
  check (adapted from Cursor to Copilot, both exercised).
- **The picker is filtered to `AI_TOOL_KINDS`**: read directly off the rendered
  `#toolPickList` buttons' `data-kind` attributes when opened from "Add agent task" — exactly
  `["claude","codex","cursor","copilot","v0","windsurf","lovable","custom"]`, no
  `selfhosted_llm` and none of the tool-only kinds. The "Decide later — add the step unidentified."
  exit is present and, when clicked, creates the step with no `toolKind`.
- **The title-default guard applies only to `type === "tool"`**: verified both directions in one
  run — a tool step's title still re-defaults to "Slack" after setting `toolKind: "slack"` from
  the card (unchanged behaviour); a freshly created agent step's title stays "Agent task" after
  setting `toolKind: "windsurf"` from the card (new guard holds).
- **Continuous-typing discipline**: typing into the `toolName` input kept `document.activeElement`
  on that same input across the keystroke (no focus loss), and patched the collapsed chip
  (`"Aikido"` appeared in `.pcard-tags` immediately) without a full `renderNodes()` call, verified
  by confirming the model `<select>`'s DOM node identity and the input's own value survived the
  same render pass.
- **Model "— not stated —" leaves `api` alone**: set the model to "Claude — Sonnet-class" (cost
  text became `API €0.36/sprint`), then cleared it back to "— not stated —" — the cost text stayed
  `API €0.36/sprint`, confirming `config.api` was untouched while `config.model` was deleted.
- **Back-compat, verified by numbers** (same method and same figures as decision 53, re-run against
  this build): the Scrum SDLC seed's verdict-bar total is unchanged at `€23,040/sprint`, byte-for-
  byte identical between this build and `git show HEAD:index.html` (the pre-A2 commit). The
  **unmodified** Trial-A trial document (`trial-a-dev-baseline.json`) imports with the
  migration-note panel hidden (zero warnings) and a design total of `€4,125/month`, identical
  between old and new builds; its Tools board still shows GPT and Claude, never Cursor or v0 —
  nothing was inferred from titles. The Scrum crawl and walk documents
  (`04-scrum-sdlc-crawl.json`, `05-scrum-sdlc-walk.json`) import with zero warnings and design
  totals of `€15,922.42/sprint` and `€14,904.42/sprint` respectively, matching decision 53's
  recorded figures exactly. An expanded agent card from the walk document was inspected directly
  (`.node-body.innerHTML`) to confirm field order: cost chip → off-flow echo → risk-mark echo →
  Tool select → Model select (+ hint) → Mode toggle → minutes… — exactly ux/23 §1's order, nothing
  moved or duplicated.

## Interpreted, not specified

- **`agentModelDisplayText()` was refactored to call `toolIdentityLabel()`** rather than keeping its
  own separate `TOOL_DEFS` lookup (A1 had two copies of the same "model, else tool label, else
  dash" rule). ux/23 §7's own `stepIdentityLabel()` sketch is exactly this shape; reusing the
  function the collapsed chip already needed (rather than introducing a third name for the same
  idea) keeps the codebase's existing "the chip and the board can never disagree" property (ux/23
  §5) extended to the inspector row too. No behaviour changed — verified byte-identical output for
  every case (model set; tool set, no model; custom with a name; nothing set).
- **The sheet's `<h3>` title ("Which tool?") was left unchanged** for the agent/augmented context.
  ux/23 §6 specifies the subtitle text per context but is silent on the heading; reusing the exact
  same modal chrome (per its own "one sheet, a `context` parameter" instruction) reads correctly
  for "Add agent task"/"Add augmented" too, and inventing a second heading string wasn't asked for.
- **`toolNameFieldHtml()` is only wired on agent/augmented cards**, per ux/23 §1–3's scope. `tool`
  steps still have no on-card way to set `config.toolName` (only import/hand-edit reaches it there,
  an existing A1 gap decision 50 never asked A2 to close) — noted, not fixed, since ux/23's field
  order table only inserts the new rows on the agent/augmented body.

## What was deferred, and why

Everything decision 50 §7 names as deferred (a tool price table, `selfhosted_llm` on agent steps,
`toolKind` on gate steps, a model/tool compatibility table, per-line breakeven) stays deferred.
Slice B (`subscriptions[].toolKind`, the board's seat marker, the "seat but no step" line) is
untouched — waiting on Kimmo having looked at the remapped Trial-A board, per his own call #2.
Nothing in ux/23 itself was cut: all of its §10 crawl-safe slice items (1–7) shipped in this build.

## Docs reconciled in the same turn

- `AGENTS.md`:
  - **Node rendering**: the `tool`-card-only "Tool `<select>`/picker/collapsed-chip" paragraph now
    describes the same machinery on agent/augmented cards — the Tool select, the Custom-only Tool
    name field (continuous-typing, patched via `updateNodeCostChips()`), the Model select's
    "— not stated —" option and its effect on `config.api`, the no-prefill rule for new steps, the
    generalized creation picker (`context` parameter, filtered list/subtitle, no title/model
    side-effects), the `type === "tool"`-scoped title-default guard, and the extended
    `toolKindChipHtml()`/`toolIdentityLabel()`/`agentModelDisplayText()` behaviour.
  - **Node types**: the `toolKind`/`toolName` paragraph's closing note ("a `<select>`/picker/
    creation-time equivalent for agent/augmented steps is not built yet") is replaced — agent/
    augmented now carry the same control, narrowed to `AI_TOOL_KINDS`, same discrete path, same
    generalized picker, with the title-guard scoping spelled out.
- `backlog.md`: BL-014g's status line updated — A1 and A2 both shipped; slice B still waits on
  Kimmo having seen the remapped board, per his own call.
