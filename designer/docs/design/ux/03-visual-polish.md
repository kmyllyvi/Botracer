# 03 — Visual polish pass (crawl-safe)

> Owner: belle · Status: **shipped** 2026-09-11 (data) · Date: 2026-09-11
> Built as [`../decisions/05-visual-polish.md`](../decisions/05-visual-polish.md). All four items
> (palette `NEW` tag, per-node cost chip, ledger formula-expand + augmented split + computed
> callout, priciest-step highlight) shipped as specified, including the `updateNodeCostChips()` /
> `findPriciestNode()` focus-safe approach in "Node-internals rule" below. Nothing deferred.
> Audited against: `index.html` as of this session (post-savings-math, post-Augmented-node,
> pre-composed-tools-card) and the mockup
> [`01-cost-first-redesign.html`](01-cost-first-redesign.html). Companion to
> [`01-cost-first-redesign.md`](01-cost-first-redesign.md), whose "Crawl-safe slice" already
> named these four items as deferred (see its status header and
> [`../decisions/03-augmented-node.md`](../decisions/03-augmented-node.md)'s "Deferred" section,
> which independently lists the same gaps).

## Why this pass, and why now

The verdict bar, manual baseline, savings math and the six node types are shipped — the
*structure* of the cost-first redesign exists. What's missing is the layer that makes it read
as considered rather than provisional: nodes carry no cost signal until you open the inspector,
the ledger states totals but not their arithmetic, and nothing on screen tells you where the
money actually goes. This is a paint pass over data that already exists — `nodeDesignCost()`,
`computeAgentCost()`, `humanCost()`, `pipelineTotals()` are all in place. No new inputs, no new
document fields, no new node types.

**Scope boundary, stated once up front:** nothing here adds or restates the verdict bar's AI
actions or a live `Design with AI` / `Challenge` / `Apply & re-price` loop. Checked the current
`<div class="verdict" id="verdictBar">` markup directly — it has no `.ai-actions` buttons today
(only `#verdictMoney` + `#verdictChips`). There is nothing to strip; don't add them in this pass
either. Item 3's "interpretive callout" below is explicitly **static, computed HTML text with no
button and no model call** — see "Crawl boundary" at the end.

---

## Audit: what's already shipped vs. the mockup

Before speccing deltas — don't redo these, they're done:

- **Palette icon colour.** Every `.block-icon.type-*` already has a themed colour + background
  (`--type-agent`, `--type-tool`, `--type-gate`, `--type-output`, all three theme blocks).
  Matches the mockup's `.dot` treatment.
- **Augmented icon gradient.** `.block-icon.type-augmented` / `.node-icon.type-augmented` already
  render a purple→amber gradient (`linear-gradient(135deg, var(--type-agent-bg), var(--type-gate-bg))`)
  with `--type-augmented` ink — this is the mockup's `--aug-grad` dot, done, and it's applied to
  **both** the palette card and the canvas node icon, which the mockup doesn't even do
  consistently (mockup's node dots reuse flat `--aug-grad` too, so this matches).
  Do not touch this CSS.
- **Augmented subtitle copy.** `BLOCK_DEFS` already gives the Augmented block the tip text "A
  person + AI, together. Costs both ways; set how much of the human time survives." — this *is*
  the mockup's subtitle line, already shipped, already good. Don't rewrite it.
- **Node icon consistency.** Canvas node icons (`.node-icon.type-*`) reuse the exact same type
  colour tokens as the palette. One system already, no drift to fix.

**The only real palette delta vs. the mockup is the `NEW` tag** — nothing else in item 1 needs
building.

---

## Node-internals rule — read this before the rest (applies to items 2 and 4)

`renderNodes()` does a full `innerHTML` rebuild per node and is safe to call from discrete
actions. But the per-node cost fields (`minutes`, `manualMinutes`, `humanSharePct`, `sub`,
`api`) and the pipeline-level `runsInput`/`rateInput` are continuous-typing inputs whose `input`
listeners deliberately call **`renderInspector()` only** — never `renderNodes()` — so focus
survives mid-keystroke (`AGENTS.md`, Node rendering). This spec's canvas-facing additions (the
cost chip, the priciest-step halo) are driven by exactly those fields, so they cannot live inside
a `renderNodes()`-only refresh path or they'll go stale while someone's typing.

**Recommended fix, one new function, two call sites:**

1. Add a small pure function, e.g. `nodeCostChipText(n, runs, rate)`, that returns the chip's
   string for agent/augmented/gate nodes and `null` for trigger/tool/output. `nodeBodyHtml()`
   calls it once when building each node's initial HTML (see item 2).
2. Add `updateNodeCostChips()`: loops `nodes`, recomputes each one's cost via the **already
   existing** `nodeDesignCost(n, runs, rate)`, finds the priciest node (see item 4), and for each
   node currently in the DOM (`document.querySelector('.node[data-id="'+n.id+'"]')`) patches
   just its `.node-cost-chip` (`textContent`) and toggles the `.node-priciest` class + `title`
   attribute. It never touches `innerHTML` of anything containing an input, so it's safe to call
   on every keystroke.
3. Call `updateNodeCostChips()` from **two places**: the tail of `renderNodes()` (so a full
   rebuild — add/delete node, model change, mode toggle, Tidy — is correct immediately) and the
   tail of `renderInspector()` (which is already the one converging call site every
   continuous-typing listener hits — `minutes`/`manualMinutes`/`humanSharePct`/`sub`/`api` on
   nodes, and `runsInput`/`rateInput` in the sidebar, all already call `renderInspector()`).
   No new listener wiring is needed — this rides the existing convergence point.

This is the one nontrivial engineering decision in this spec; everything else is markup + CSS
over numbers that already exist.

---

## 1. Palette — the `NEW` tag (the only real delta)

Add a small static tag after the Augmented block's title, in `renderPalette()`'s per-card
`block-title` markup, **only** when `def.type === "augmented"`:

```html
<span class="block-title">Add augmented step<span class="block-tag" aria-hidden="true">NEW</span></span>
```

- `aria-hidden="true"` — the button's accessible name is already "Add augmented step" plus its
  tip text; the tag is a decorative emphasis, not new information, so don't make a screen reader
  announce "NEW" out of context.
- New CSS (reuses existing tokens, no new colours):
  ```css
  .block-tag{
    font-size:.6rem; font-weight:700; letter-spacing:.04em; text-transform:uppercase;
    color:var(--type-augmented); background:var(--type-augmented-bg);
    padding:1px 5px; border-radius:5px; margin-left:5px; vertical-align:1px;
  }
  ```
- No expiry logic, no "seen it" dismissal state — that's onboarding furniture, out per `AGENTS.md`.
  It's a static label; if it ever needs to go away, that's a future one-line CSS/markup removal,
  not a system.

Nothing else in the palette needs work (see audit above).

---

## 2. Per-node cost chip on canvas nodes

**Placement:** first child inside `.node-body`, before the model select / mode-toggle / cost
inputs — i.e. money leads inside the node too, the same principle the verdict bar already
applies at the pipeline level. `.node-body` is already `display:flex; flex-direction:column;
gap:8px`, so this is a pure insertion, no layout CSS changes needed.

**Which types get a chip:** agent, augmented, gate. **Not** trigger, tool, output —
`nodeDesignCost()` already returns `0` for those (deterministic, no recurring cost), and a
`$0/mo` chip on every tool node would be noise, not signal. Do show the chip at `$0/mo` for a
freshly-added gate/agent with default-zero minutes, though — that's an honest current value and
nudges filling the field in, consistent with how the verdict bar already shows a `v-empty` prompt
rather than hiding when baseline is zero.

**Chip text**, computed once per render and patched by `updateNodeCostChips()` on every keystroke
(pseudocode — adapt to house style, this is the content, not literal source to paste):

```js
function nodeCostChipText(n, runs, rate){
  if (n.type === "agent"){
    var c = computeAgentCost(n, runs);
    var label = n.config.mode === "subscription" ? "Sub" : "API";
    return label + " $" + fmt(c.current) + "/mo";
  }
  if (n.type === "gate"){
    return "$" + fmt(humanCost(n.config.minutes, runs, rate)) + "/mo";
  }
  if (n.type === "augmented"){
    var share = (n.config.humanShare != null) ? n.config.humanShare : 0.5;
    var pct = Math.round(share * 100);
    return "$" + fmt(nodeDesignCost(n, runs, rate)) + " · " + pct + "% human + AI";
  }
  return null;
}
```

Note the augmented chip shows the **actual** `humanShare` percent, not a hardcoded "½" — the
task brief's `$X · ½ human + AI` example is illustrative of the 50% default, but `humanShare` is
a live 0–100% field; hardcoding "½" would go stale the moment someone edits it.

**Markup** (inside `nodeBodyHtml()`, prepended in the agent/augmented/gate branches only):
```html
<span class="node-cost-chip mono {modifier}">{text}</span>
```
where `{modifier}` is empty for agent, `chip-warn` for gate, `chip-augmented` for augmented.

**CSS:**
```css
.node-cost-chip{
  display:inline-flex; align-items:center; gap:5px; align-self:flex-start;
  font-size:.68rem; font-weight:600; padding:3px 7px; border-radius:6px;
  background:var(--surface-2); color:var(--text-dim);
}
.node-cost-chip.chip-warn{ background:var(--type-gate-bg); color:var(--type-gate); }
.node-cost-chip.chip-augmented{ background:var(--type-augmented-bg); color:var(--type-augmented); }
```
No new colour tokens — "the warn colour" in the task brief maps directly to the existing
`--type-gate` / `--type-gate-bg` pair (already reused for the human-actor icon and the
`.human-toggle-btn.active` state elsewhere in the file); there is no separate `--warn` token in
`index.html` (unlike the mockup, which happens to define `--warn` and `--type-human` as two
separate-but-identical ambers — don't import that duplication).

---

## 3. Cost ledger formula-expand + augmented split

### Interaction choice: **always-shown mono sub-line, not click-to-expand**

The task brief asks me to pick the simplest interaction. Click-to-expand needs UI state
(which rows are open) that has to survive `renderVerdict()`/`renderInspector()`'s full
`innerHTML` rebuilds on every edit — either a new tracked-open-rows variable, or the state
resets on every keystroke, which would be a worse experience than not having it. The mockup
itself doesn't actually use disclosure widgets either — every `.formula` div in
`01-cost-first-redesign.html` is permanently in the DOM, just styled smaller and dimmer than its
parent row. That's the simplest option, it's zero new state, and it matches the file's existing
`.s-foot` precedent (already an always-visible footnote line). **Recommendation: always-shown,
never collapsed.**

### 3a. Savings summary — three formula lines, one per figure

Currently `renderVerdict()`'s `#savingsSummary` block ends in one generic `.s-foot` sentence
covering only the baseline. Replace it with a formula line **under each** of the three rows,
using the existing `.s-row` markup unchanged:

```js
sumEl.innerHTML =
  '<div class="s-row"><span class="s-k">Manual today</span><span class="s-v mono">$'+fmt(t.baseline)+'/mo</span></div>' +
  '<div class="s-formula mono">Σ by-hand min × '+fmt(currentRuns(),0)+' runs × $'+fmt(currentRate(),0)+'/hr</div>' +
  '<div class="s-row"><span class="s-k">This design</span><span class="s-v mono">$'+fmt(t.design)+'/mo</span></div>' +
  '<div class="s-formula mono">Σ agent + augmented + human-actor cost, per step</div>' +
  '<div class="s-row save"><span class="s-k">You save</span><span class="s-v mono">$'+fmt(t.savings)+'/mo ('+t.pct+'%)</span></div>' +
  '<div class="s-formula mono">manual − design</div>';
```
```css
.s-formula{ font-size:.66rem; color:var(--text-dim); padding:1px 0 6px; }
```
This retires the old `.s-foot` sentence (it becomes redundant with the new per-row lines) —
leave the `.s-foot` CSS rule in place unused or repurpose it, DATA's call, just stop emitting it
from `renderVerdict()`.

### 3b. Augmented row — the two sub-lines that close a documented gap

`AGENTS.md`'s Budget-calc bullet already flags this precisely: `#agentList`'s per-node rows show
only the model-cost side (subscription vs. API comparison) for augmented nodes — "an augmented
node's human-share cost is not part of it." Close that gap: after the existing `.cost-compare` /
`.breakeven` block in `renderInspector()`'s `listEl.innerHTML` map, for `n.type === "augmented"`
only, append:

```js
var share = (n.config.humanShare != null) ? n.config.humanShare : 0.5;
var pct = Math.round(share * 100);
var humanAmt = humanCost((Number(n.config.minutes)||0) * share, runs, currentRate());
'<div class="agent-row-split mono">↳ human ' + pct + '% — $' + fmt(humanAmt) + '</div>' +
'<div class="agent-row-split mono">↳ AI (' + (n.config.mode==="subscription"?"sub":"api") + ') — $' + fmt(c.current) + '</div>'
```
(`c` is the `computeAgentCost(n, runs)` result already computed earlier in that same map
callback — reuse it, don't recompute.)
```css
.agent-row-split{ font-size:.66rem; color:var(--type-augmented); padding:2px 0 0 4px; }
```
This is the same `↳` prefix convention the mockup uses, tinted with the existing
`--type-augmented` token instead of a new hardcoded purple.

### 3c. The interpretive callout — computed, not model-driven

New element in the static HTML shell, between `#savingsSummary` and `#agentList`:
```html
<div class="cost-callout mono" id="costCallout"></div>
```
Rendered by a small function (called from wherever the priciest-node lookup already lives per
item 4 — share the computation, don't duplicate it) that:
- finds the single node with the **strictly highest** `nodeDesignCost()` among all nodes, **only
  if that maximum is > 0 and unique** (no tie). If the pipeline is empty, has no priced nodes, or
  two nodes tie for most expensive, render nothing (`costCallout.innerHTML = ""`) rather than
  guess which one is "the" priciest step.
- emits one of two fixed sentence templates depending on the winning node's type — both are
  pure string interpolation over numbers already on the node, no reasoning, no first-person
  voice:

  **If the priciest node is a gate (human-actor):**
  > **{title}** is the priciest step — ${amt}/mo, {pct}% of this design. {minutes} min/run at
  > ${rate}/hr — the lever here is minutes, not model choice.

  **If the priciest node is an agent or augmented step:**
  > **{title}** is the priciest step — ${amt}/mo, {pct}% of this design. Check whether {mode}
  > pricing is still the cheaper mode as usage changes.

  where `{mode}` is "subscription" or "API" (the node's current mode), `{pct}` is
  `Math.round(nodeCost / t.design * 100)`.

```css
.cost-callout{
  margin-top:10px; padding:9px 10px; border-radius:8px;
  background:var(--surface-2); border:1px solid var(--border);
  font-size:.74rem; color:var(--text-dim); line-height:1.4;
}
```
Deliberately plain — `--surface-2`/`--border`, no accent colour, no icon, no button. It should
read as a footnote the app computed, not as advice from something that "thought" about it.

---

## 4. Most-expensive-step highlight

Uses the same priciest-node lookup as the callout (item 3c) — share one function, e.g.
`findPriciestNode()` returning `{ node, cost, pct }` or `null` under the same "unique max > 0"
rule, called from `updateNodeCostChips()` (item 2's function).

**Treatment — reuse the file's own focus-visible language, don't invent a new one.** The file
already has a meaningful "pay attention here" visual at lines 96–99:
```css
input:focus-visible, select:focus-visible, button:focus-visible{
  outline: 2px solid var(--accent); outline-offset: 2px;
}
```
Reuse it verbatim for the priciest node, so it reads as the same visual grammar rather than a
new alert colour:
```css
.node.node-priciest{
  border-color:var(--accent);
  outline:2px solid var(--accent);
  outline-offset:2px;
}
```
No new token, no `box-shadow`/`color-mix` (not used elsewhere in the file — don't introduce it
for one rule). Add a `title` attribute on the node element itself for the hover-only confirmation
(no click needed, no added chrome):
```
title="Priciest step in this design — {pct}% of the total."
```
If `findPriciestNode()` returns `null` (tie or all-zero), no node gets the class or the title —
same "don't guess" rule as the callout.

---

## Crawl boundary (explicit)

- The verdict bar has **no** AI-action buttons today (checked the live markup) — this spec adds
  none. Nothing to strip, nothing to add.
- The item-3 callout is a **static string built from `nodeDesignCost()`/`pipelineTotals()`
  numbers already in memory**. No model call, no "Apply" button, no mutation of the design. If
  Kimmo later wants the live `Design with AI` / `Challenge` / `Apply & re-price` loop from the
  `01` mockup's §D, that's still walk — tracked there, not reopened here.
- Nothing in this spec adds a document field, changes `pipelineDoc()`'s export shape, or touches
  `validatePipeline()`. Pure display over existing computed values, per the task brief.

## Smallest shippable slice I recommend

**Items 1 + 2 + 4 together** — the palette tag, the per-node cost chip, and the priciest-step
halo. They share the same `updateNodeCostChips()` / `findPriciestNode()` infrastructure (build it
once, item 4 is then nearly free), and they're what actually fixes "looks like a wireframe": the
canvas itself starts carrying money and a visual point of attention, which is the complaint.
Item 3 (ledger formula lines + the augmented split + the callout) is independent, lower visual
urgency (it's sidebar detail, not canvas), and can ship as a fast follow-up once 1/2/4 are
verified — but note 3c's callout reuses 4's `findPriciestNode()`, so build that function once,
shared by both.

## Open note for `data`

The `.s-foot` CSS rule becomes unused once 3a ships (replaced by three `.s-formula` lines) —
your call whether to delete it or leave it dormant; not load-bearing either way.
