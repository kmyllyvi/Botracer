# 02 — Composed tools: the Self-hosted LLM card

> Owner: belle · Status: draft · Date: 2026-09-11
> Companion sketch: [`02-composed-tools.html`](02-composed-tools.html) (visual only, not code to lift).
> Reworks the uncommitted six-card slice described in
> [`../decisions/04-self-hosted-llm-tools.md`](../decisions/04-self-hosted-llm-tools.md), per
> Kimmo's direct call.

## The distinction, named once

The stack board has two kinds of entries now, and it's worth saying so plainly so it isn't
re-litigated per card:

- **Atomic tools** — one card names one thing that's meaningful alone (Slack, GitHub, Linear,
  Claude). Most of the board is this, and stays this.
- **Composed capabilities** — a card that names a *pairing*, because neither half means anything
  on a stack by itself. A model without a runtime can't run; a runtime without a model does
  nothing. The line-item that actually belongs on a stack board is the pair.

**Crawl boundary:** only self-hosted LLMs get this treatment for now. Cursor, Goose (as a coding
agent), and hosted Claude/Codex stay atomic — a person could argue those are "really" composed
too (an editor + a model, an agent + a model), but that's a separate call for a separate day, not
a precedent this card sets. Don't retrofit it here.

## 1. The palette entry

One card, placed where "Custom tool" is — last in `TOOL_DEFS`, no `group` set. The six standalone
cards (`ollama`, `vllm`, `goose`, `llama`, `qwen`, `deepseek`) and the "Self-hosted LLMs"
`.palette-subhead` from the uncommitted slice are removed; a single card replaces all six.

- **Title:** `Self-hosted LLM`
- **Tip:** `An open-weight model, run on your own infrastructure. Pick the model and the runtime.`
- **Glyph:** a new composed icon — two stacked layers joined by a short connector, reading as
  "one thing running on another." Not a reuse of any of the six retired glyphs (those named a
  single product each; this names a relationship).

```svg
<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"
     stroke-linecap="round" stroke-linejoin="round">
  <rect x="3" y="2.5" width="10" height="4.2" rx="1.1"/>
  <rect x="3" y="9.3" width="10" height="4.2" rx="1.1"/>
  <path d="M8 6.7v2.6"/>
</svg>
```

Same house rules as every other `TOOL_ICONS` entry: 16×16 viewBox, ~1.3 stroke, `currentColor`,
generic geometry, no logo tracing.

The six retired glyphs in `TOOL_ICONS` (`ollama`/`vllm`/`goose`/`llama`/`qwen`/`deepseek`) can be
deleted as dead code, or kept and reused later as small per-pick glyphs next to each select — no
preference from me; the new composed glyph alone is legible enough for crawl. DATA's call.

## 2. The card once placed on a stage

**Data on drop (defaults, never unset):** `model: "llama"`, `runtime: "ollama"` — Llama-on-Ollama
is the most recognizable local pairing, so a first-time drop already reads as something real
instead of a blank choice. There is no unset state to design for, by the same logic the agent
node's model `<select>` never opens blank — it's always pre-populated. Skip building an "unset"
label like "— pick a model —"; it's never reachable.

**Display label format:** `{model} · {runtime}`, e.g. `Llama · Ollama`, `Qwen · vLLM`. Model
first, since "what" (the model) is the more decision-relevant half on a stack board than "how"
(the runtime) — matches how the pipeline builder already leads with the model on the agent node.

**Layout — two selects, not one combined control.** A single `<select>` with nine
model×runtime combinations (or free text) would hide the fact these are two independent picks and
would fight the "model · runtime" reading. Two small `<select class="field-select">` elements
(same class the agent node's model picker already uses) reads correctly and needs no new CSS
component:

- Row 1 (unchanged from every other tool card): icon + composed label text, `×` delete button.
- Row 2 (new, composed cards only): `<select data-role="tool-pick-model">` then a `·` separator
  then `<select data-role="tool-pick-runtime">`, each populated from the two closed lists below.
  Selecting either updates `it.model` / `it.runtime`, recomputes `it.label`, and re-renders
  (discrete change — see §6).

`.stage-column` is `220px` wide with `10px` padding; two three-option selects side by side at
that width is tight but workable for words this short (Llama/Qwen/DeepSeek,
Ollama/vLLM/Goose) — if it reads cramped in the browser, stack the two selects vertically
instead of side by side. That sizing call is DATA's to make against the real column, not mine to
pre-litigate in Markdown.

**Free-text "Custom…" — not in crawl.** Recommend the crawl slice ships two closed 3-option
selects only, same closed-vocabulary philosophy as `STAGES` and the rest of `TOOL_DEFS`. If the
three models ever feel limiting, the cheapest next step is a "Custom…" option on the **model**
select only (open-weight model variety is the more likely gap; three runtimes covers local /
production / agent-driven well enough). If added later, it should copy the existing custom-tool
inline-edit pattern exactly — see §6. Not required for this spec's shippable slice.

## 3. Data shape (additive, `data` finalizes)

Two new closed-vocabulary lists, same shape as `MODELS`:

```js
var SELFHOSTED_RUNTIMES = [
  { id:"ollama", label:"Ollama" },
  { id:"vllm",   label:"vLLM" },
  { id:"goose",  label:"Goose" }
];
var SELFHOSTED_MODELS = [
  { id:"llama",    label:"Llama" },
  { id:"qwen",     label:"Qwen" },
  { id:"deepseek", label:"DeepSeek" }
];
```

One new `TOOL_DEFS` entry:

```js
{ kind:"selfhosted_llm", label:"Self-hosted LLM", tip:"An open-weight model, run on your own infrastructure. Pick the model and the runtime." }
```

A `toolBoard.items` entry of this kind carries two new fields, both optional/defaulted so nothing
about the existing `{id, kind, label, stageId}` shape changes for any other card:

```js
{ id, kind:"selfhosted_llm", label:"Llama · Ollama", stageId, model:"llama", runtime:"ollama" }
```

This is purely additive to `gateledger.toolboard.v1` — existing saved boards have no
`selfhosted_llm` items today (the six-card slice is uncommitted), so there's nothing to migrate.
`model`/`runtime` are meaningless on every other `kind` and can be safely ignored/absent there,
same way `stageId` is ignored on palette defs.

## 4. Subheading

Drop `.palette-subhead` for this entry — a single card doesn't need a group label of its own; the
tip line already carries the "self-hosted" framing. Leave the `group` mechanism itself in
`renderToolPalette()` alone (harmless, generic, may be useful if a second composed capability
ever earns one) — just don't set `group` on this def.

## 5. Empty/edge states + microcopy

- Model select options, in order: `Llama`, `Qwen`, `DeepSeek`. Default selected: `Llama`.
- Runtime select options, in order: `Ollama`, `vLLM`, `Goose`. Default selected: `Ollama`.
- No blank/unset state is reachable (see §2) — nothing to word for it.
- Delete (`×`) button: unchanged, same `tool-card-del`, same `aria-label="Remove tool"`.
- Palette tip (shown on the palette card, not the placed one):
  `An open-weight model, run on your own infrastructure. Pick the model and the runtime.`

## 6. Interaction rule reminder for DATA

Both selects are **discrete** picks (`change`/`click`, not continuous typing) — same category as
the agent node's model `<select>` and the mode-toggle buttons, which already call a re-render on
change. `renderStageBoard()` after updating `it.model`/`it.runtime`/`it.label` is correct and
matches the existing pattern (`nodeBodyHtml`'s model select, `AGENTS.md`'s "discrete actions ...
do call it").

Nothing in this crawl slice is continuous-typing, so the no-`renderNodes()`-on-`input` rule
doesn't get exercised here. It *does* apply if a future "Custom…" free-text model is added
(§2): that field must mutate state inside its own `input` listener **without** calling
`renderStageBoard()`, exactly like `tool-card-label` does today for `kind:"custom"` — copy that
handler, don't re-derive it.

## Crawl-safe slice (what `data` can build now)

Everything above is crawl-safe: one new palette card, one new glyph, two closed-vocabulary
selects on the placed card, an additive `{model, runtime}` pair on the item shape, removal of the
six standalone cards and the subheading. No new storage key, no drag-routine change, no `STAGES`
change, no pipeline-document contract touched.

**Left for later, not this slice:** the "Custom…" free-text model option (§2); per-pick runtime
icons swapped into the card header (§1); composing any other tool (Cursor/Goose-as-agent/Claude)
— explicitly out per the crawl boundary in the opening section.

## Smallest shippable slice I recommend

Replace the six cards with the one composed card, wired to the two closed selects and the
additive data shape in §3. That's the whole fix for the problem Kimmo named — the six-card split
reads like six atomic tools when the truth is one line-item with two attributes — and it's a
single self-contained change with no dependency on anything else in the board.
