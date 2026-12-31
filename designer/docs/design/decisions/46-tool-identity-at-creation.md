# 46 — Tool identity at creation: pick the tool when adding the step (shipped)

Date: 2026-09-25
Built from: `docs/design/ux/20-tool-identity-at-creation.md` (approved by Kimmo 2026-09-25 with
all §9 recommendations: modal sheet, "Decide later" wording as specified, "Custom tool" default
title for Custom).

## What shipped

- Clicking the palette's "Add tool call" block card now opens a modal picker (`#toolPickSheet`),
  reusing the file's existing `.sheet-backdrop`/`.sheet` pattern and `noteSheet`'s own
  open/close/Escape/backdrop-click wiring verbatim. It offers the eleven `TOOL_DEFS` entries by
  icon + label + tip, plus a visually separated "Decide later — add the step unidentified."
  option. Every other palette block type's click is untouched — this is a `tool`-only interception
  at the top of the existing click handler.
- `addNode(type, toolKind)` — widened with an optional second argument. The picker passes it;
  every other call site (undo/redo restore aside, which never calls `addNode`) omits it, so
  behaviour for every other type is unchanged.
- A new `toolDefaultTitle(kind)` helper: returns the matching `TOOL_DEFS[].label`, or
  `TYPE_LABEL.tool` ("Tool call") when `kind` is falsy. Used both at creation (picking a tool sets
  the step's title to that label; "Decide later" keeps "Tool call") and inside the existing
  `toolKind` `<select>` change handler on the node card: before writing the new value, if the
  step's title still exactly equals the *current* kind's default label, the title is updated to
  the *new* kind's default label; otherwise the title (having been touched by the author) is left
  alone permanently, no matter how many more times `toolKind` changes.
- Picking "Self-hosted LLM" in the sheet sets only `config.toolKind = "selfhosted_llm"` — the
  companion `config.toolModel`/`config.toolRuntime` selects stay unset, exactly per decision 32
  §1.5/§8.6's refusal to ever pre-fill that pairing. They're picked afterward from the node's own
  expanded card, unchanged.
- Escape, backdrop click, or (if ever added) an explicit close all add no step — a deliberately
  different outcome from "Decide later," which does create an unidentified step.
- Field rename: `toolKindFieldHtml()`'s label changed from "What runs this" to **"Tool"** — one
  string, no structural change. Same `<select>`, same options (including
  `"— not identified —"`), same discrete undo → write → `renderNodes()` → `persist()` path, same
  placement leading the `tool` body ahead of the off-flow echo, same collapsed-shell
  `toolKindChipHtml()` chip.
- `AGENTS.md` updated in the same turn: the Node rendering region's "What runs this" mention is
  now "Tool," with a note on the new palette-picker interception, `addNode()`'s widened signature,
  and the title-default rule; the Node types region's `tool` paragraph gains one sentence noting
  the picker as an alternate, still-explicit entry point for the same field.

## What deferred / was not touched

- No document/schema change — `config.toolKind`/`toolModel`/`toolRuntime` keep the exact shape,
  validation, warnings and `format: gate-and-ledger/v3` decision 32 defined. Nothing here is a
  contract change.
- No seed changes — none of the three shipped documents' stored `toolKind` values were touched.
- The picker uses plain `<button>`s in natural tab order, not a custom `role="listbox"` /
  roving-tabindex widget, per spec §1.4 — eleven items is small enough that this is sufficient.
- `agent`/`augmented`'s `config.model` picker is untouched — out of scope, same as decision 32
  §1.4's original boundary.

## Verification

- `node --check` on the extracted `<script>` block: clean.
- jsdom harness driving the real `index.html` (no product code changes made to support this —
  the harness only dispatches DOM events and reads DOM state):
  - Clicking "Add tool call" opens the sheet without creating a node; picking Slack closes the
    sheet, creates exactly one new `tool` node titled "Slack" with `config.toolKind = "slack"`
    and the collapsed-shell identity chip present.
  - Escape closes the sheet with no node added (count unchanged).
  - "Decide later" creates an unidentified node titled "Tool call" (`toolKind` select empty).
  - "Self-hosted LLM" creates a node titled "Self-hosted LLM" with `toolKind` set and both
    `toolModel`/`toolRuntime` selects empty.
  - Changing the Slack node's "Tool" select to GitHub (title still the untouched default)
    re-defaults the title to "GitHub." Renaming the node, then changing `toolKind` again, leaves
    the custom title untouched.
  - Zero JS errors thrown during the whole sequence.
  - The three existing seed documents (`pipelines/02-scrum-sdlc-baseline.json`,
    `04-scrum-sdlc-crawl.json`, `05-scrum-sdlc-walk.json`) imported via the paste sheet's real
    `readDocument()`/`adoptPipelines()` path with an empty `pasteMsg` each time — i.e. zero
    warnings, sheet closes silently, confirming this change didn't add any new validation
    surprise to existing documents.
