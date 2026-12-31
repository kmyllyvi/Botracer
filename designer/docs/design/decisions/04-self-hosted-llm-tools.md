# 04 — Self-hosted LLM tooling on the stack board: six cards, then one composed card

> Owner: data · Date: 2026-09-11
> Built from: first pass had no `docs/design/` artifact behind it (flagged below). Reworked, same
> session, against [`../ux/02-composed-tools.md`](../ux/02-composed-tools.md) (belle).

## The arc

This shipped twice in one uncommitted session, and both halves are worth keeping on the record.

**First pass (no artifact):** the tool stack board had no way to represent self-hosted /
open-weight LLM tooling — every LLM preset (Claude, Codex, Cursor) was a hosted product. I added
six standalone `TOOL_DEFS` presets (`ollama`, `vllm`, `goose`, `llama`, `qwen`, `deepseek`), each
with its own glyph, grouped under a new `.palette-subhead` ("Self-hosted LLMs"). Judged in-scope
to ship directly, as a pure catalog addition to an existing closed-vocabulary picker — see the
"Process note" this section used to carry, now superseded by the finding below.

**Kimmo's call:** a runner and a model can't stand alone on a stack board — Ollama with no model
loaded runs nothing, Llama with no runtime doesn't run. Six atomic cards misrepresented one
line-item (a model × runtime pairing) as six independent tools. This got named properly in
[`../ux/02-composed-tools.md`](../ux/02-composed-tools.md): **atomic tools** (Slack, GitHub,
Claude — meaningful alone) vs. **composed capabilities** (a card that names a pairing because
neither half means anything on a stack alone). Self-hosted LLMs are the first and, for this
crawl slice, only composed capability.

**Second pass (this build, per belle's spec):** the six standalone cards, their six glyphs, and
the subheading are removed. In their place: one `TOOL_DEFS` entry, `kind:"selfhosted_llm"`,
labeled "Self-hosted LLM", placed last (where "Custom tool" is), no `group`. Its placed-card form
carries a second row of two closed-vocabulary `<select>`s — model then runtime — and the card's
display label is always `{model} · {runtime}` (e.g. "Llama · Ollama").

## Shipped (second pass — this is what's in `index.html` now)

- Two new closed-vocabulary lists, same shape as `MODELS`: `SELFHOSTED_MODELS` (Llama / Qwen /
  DeepSeek) and `SELFHOSTED_RUNTIMES` (Ollama / vLLM / Goose).
- One `TOOL_DEFS` entry: `{ kind:"selfhosted_llm", label:"Self-hosted LLM", tip:"..." }`, no
  `group`. The generic `group` mechanism in `renderToolPalette()` is left in place, unused by
  this card — still there for a future composed capability if one ever earns a subheading.
- One new glyph in `TOOL_ICONS` (`selfhosted_llm`) — two stacked rects joined by a connector,
  reading as "one thing running on another," per the spec's §1 SVG. The six retired glyphs
  (`ollama`/`vllm`/`goose`/`llama`/`qwen`/`deepseek`) are deleted, not kept — no near-term reuse
  in sight, and the spec left the call to me.
- On drop, a `selfhosted_llm` item defaults to `model:"llama"`, `runtime:"ollama"`,
  `label:"Llama · Ollama"` — never lands unset, same logic as the agent node's model select
  always being pre-populated. Every other `kind`'s item shape (`{id, kind, label, stageId}`) is
  untouched; `model`/`runtime` are additive fields meaningful only on this one kind.
- `renderStageBoard()` gives `selfhosted_llm` cards a second row: two `<select class="field-select">`
  (model, then a `·` separator, then runtime), populated from the two lists, current values
  selected. Changing either recomputes `it.model`/`it.runtime`/`it.label`, calls
  `saveToolBoard()`, and re-renders — a discrete change, same category as the agent node's model
  select and the mode-toggle buttons (AGENTS.md's rendering rule).
- Sizing: side-by-side, not stacked. Verified in a real headless-Chromium render (Playwright,
  scratchpad-only, not a product dependency) at the actual `.stage-column` width — even the
  longest pairing, "DeepSeek · Goose", renders both selects with their full option text visible,
  no clipping. The `.tool-card` picks row uses `flex:1` selects at `.68rem` to fit two 3-option
  pickers plus separator inside the 220px column comfortably.
- Drag mousedown on a placed composed card now ignores clicks that land in the picks row
  (`.tool-card-picks`), so using the selects doesn't also start a stage-to-stage drag — mirrors
  the existing guard for the delete button and the custom-tool label input.

## Deferred (per spec, not this slice)

- Free-text "Custom…" model option (spec §2) — the three-model closed vocabulary is the whole
  crawl slice; if it ever feels limiting, the model select is where a "Custom…" option would go,
  copying the existing `kind:"custom"` inline-edit `input`-listener pattern exactly (must not
  call `renderStageBoard()` on `input`, per AGENTS.md's continuous-typing rule).
- Per-pick runtime icons in the card header (spec §1) — the one composed glyph is legible enough
  for crawl.
- Composing any other tool (Cursor, Goose-as-coding-agent, hosted Claude/Codex) — explicitly out
  of scope per the spec's crawl boundary; atomic-vs-composed is a distinction to apply carefully,
  not a default to retrofit everywhere.

## Verified

- `node --check` on the extracted `<script>` block: clean.
- A Playwright (scratchpad-only) headless-Chromium session loaded the real `file://index.html`,
  switched to the Tools view, dragged the "Self-hosted LLM" palette card onto a stage column via
  real mouse events, set the picks to the longest-word pairing (DeepSeek / Goose), and
  screenshotted the result — confirmed no console/page errors, correct glyph, no truncation.
- A jsdom harness ran the actual extracted `TOOL_DEFS`/`TOOL_ICONS`/`renderToolPalette`/
  `renderStageBoard`/`SELFHOSTED_MODELS`/`SELFHOSTED_RUNTIMES` source (regex-sliced from
  `index.html`, not reimplemented) inside the real HTML document, and confirmed: (a) the palette
  shows exactly one "Self-hosted LLM" card, last, no `.palette-subhead`, and the ten other cards
  are unchanged; (b) a dropped `selfhosted_llm` item's row 2 carries both selects with the right
  options and `llama`/`ollama` selected by default, label "Llama · Ollama"; (c) changing the
  model select recomputes the label ("Qwen · Ollama") and changing the runtime select recomputes
  it again ("Qwen · vLLM"); (d) `saveToolBoard()`/`loadToolBoard()` round-trip `model`/`runtime`/
  `label` through `localStorage` correctly, confirmed via a fresh document instance reloading the
  persisted board; (e) a pre-existing board with only atomic cards (`slack`, `custom`) still
  loads and renders unchanged, with no picks row.
- `gateledger.toolboard.v1`'s shape, `STAGES`, and the drag routine (`startToolDrag`) were not
  restructured — only additive per-item fields on the one new `kind`.

## Docs

- `AGENTS.md` never described the tool stack board — flagged in the first pass as pre-existing
  drift, now fixed: added a short "Tool stack board" paragraph to the Architecture section
  covering what it is (separate from the pipeline document, own storage key, not in
  export/import) and the atomic-vs-composed distinction this card introduces.
