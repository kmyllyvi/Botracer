# 08 — Analysis view (crawl-safe)

> **BL-006 note (2026-09-15):** the header labels this spec fixes ("Active human min/run",
> "Handoffs / run", "Pickups / run") now switch per `uniformRuns()` — see
> [`10-iterations.md`](10-iterations.md) §9 and [`../decisions/16-iterations.md`](../decisions/16-iterations.md)
> §4.4 — and every money figure here is per-iteration, with `fmtSeats()` on the Seats row. This
> spec's layout and every other rule stand unchanged for the case this doc was written for (no
> `iteration`, no step with its own count).

> Owner: belle · Status: draft, ready for `data` on the crawl slice · Date: 2026-09-15
> Content is **binding** from [`../product/pipeline-analysis.md`](../product/pipeline-analysis.md)
> (hal, finished 2026-09-15, Kimmo's answers applied) — category rules, thresholds, the
> `mustStayHuman` field contract, process-number formulas, finding templates, flag templates,
> and the §9 worked examples are **not reopened here**. This spec is layout, states, interaction
> and copy over that content. Companion:
> [`../product/critique-brief.md`](../product/critique-brief.md) (the paste-ready brief the
> "Copy critique brief" affordance in §6 sends, slice 2). Visual language from
> [`03-visual-polish.md`](03-visual-polish.md), [`04-color-and-controls.md`](04-color-and-controls.md),
> [`05-type-and-icon-scale.md`](05-type-and-icon-scale.md), [`06-pipeline-subscriptions.md`](06-pipeline-subscriptions.md),
> [`07-canvas-stage-bands.md`](07-canvas-stage-bands.md) — reused, not revisited.
> Mockup: [`08-analysis-view.html`](08-analysis-view.html), a static single-file mockup built
> from the exact `demoPipeline()` (LinkedIn, marked-step variant per hal §9.1) and
> `sdlcPipeline()` (SDLC, unmarked, §9.2) numbers.
> Audited against `index.html` as of this session: `#viewToggle` (~651), `setView()` (~2056),
> `#workflowTopbarControls` (~657), `#verdictBar` (~698), `.inspector-body` (~723),
> `.stage-column[data-stage]{--stage-color:...}` (~233, the custom-property-per-data-attribute
> pattern this spec reuses for category color), `nodeBodyHtml()`/`costInputsHtml()` (~2117).

## 0. Kimmo's decisions, binding, folded in throughout

1. **Category labels are "Bottleneck" and "Good".** Rules unchanged. Each label's honest
   definition sits **next to it in the ledger legend** (not only in a footer) — §3.4.
2. **`config.mustStayHuman`, boolean, on `gate` AND `augmented`** (not gate only) — a decision,
   not an effort estimate. **Never exempts a step from Bottleneck or Unmeasured** — its cost is
   real; only the *advice* changes ("fewer minutes per run or fewer runs, not removing the
   person" on a Bottleneck; the whole ladder skipped otherwise). On augmented steps it also
   blocks "lower the human share" and "move to agent" suggestions — one rule for both types.
   Full design: node control §8.4, ledger treatment §3.6, findings §4.3, process-header stat §5.
3. **Variants: switch pipelines with the picker, no side-by-side.** Confirmed, matches hal's own
   recommendation. §1.3.
4. **Critique storage: still not decided.** Chat-only until two hand runs; nothing stored in
   this spec. §6 designs the "Copy critique brief" affordance anyway (slice 2), per the task.

---

## 1. Navigation

### 1.1 Entering and leaving

A third button in the existing `#viewToggle` (`.mode-toggle.view-toggle`), same visual family:

```html
<div class="mode-toggle view-toggle" id="viewToggle">
  <button type="button" data-view="workflow" class="active">Workflow</button>
  <button type="button" data-view="tools">Tools</button>
  <button type="button" data-view="analysis">Analysis</button>
</div>
```

`setView(view)` grows by exactly these lines:

```js
document.getElementById("analysisView").hidden = (view !== "analysis");
document.getElementById("workflowTopbarControls").hidden = (view === "tools"); // was: (view !== "workflow")
document.querySelectorAll(".view-only-workflow").forEach(function(el){ el.hidden = (view !== "workflow"); });
document.querySelectorAll(".view-only-analysis").forEach(function(el){ el.hidden = (view !== "analysis"); });
if (view === "analysis") renderAnalysis();
```

`#verdictBar` keeps its existing rule (`hidden = view !== "workflow"`) — Analysis has its own,
larger process-numbers header (§5) that supersedes it.

### 1.2 What stays visible

Per hal's one binding navigation constraint: `#workflowTopbarControls` (pipeline select, name,
level select, New/Duplicate/Delete, Copy/Paste/Import/Export, Undo/Redo, Est. cost chip) is
shown on **both** Workflow and Analysis — it now hides only for Tools. Two buttons are
canvas-specific and would do nothing visible without the canvas:

| Control | Class added | Visible on |
|---|---|---|
| Tidy | `.view-only-workflow` | Workflow only |
| Stage view | `.view-only-workflow` | Workflow only |
| everything else in `#workflowTopbarControls` | — (unchanged) | Workflow + Analysis |
| Copy critique brief (§6, slice 2) | `.view-only-analysis` | Analysis only |

### 1.3 Switching pipelines while on Analysis

Existing pipeline-select and level-select change listeners gain one more subscriber:
re-run `renderAnalysis()` on switch. No side-by-side, no comparison chrome — switching *is* the
comparison. The process header's "by hand today" figure (§5) renders in the same prominent spot
on every pipeline, so a baseline that differs between two variants is visible without any
lineage machinery.

### 1.4 Empty pipeline (no work steps at all)

Zero nodes, or only `trigger`/`output` — a legitimate, friendly state, not an error. Everything
below the process header is replaced:

```html
<div class="analysis-empty">
  <p>This pipeline has no steps to analyze yet.</p>
  <p class="sub">Add an agent, tool, human actor, or augmented step on the Workflow canvas,
  then come back here.</p>
  <button type="button" class="icon-btn" data-role="goto-workflow">Go to Workflow</button>
</div>
```
Reuses `.empty-inspector`'s type scale/color and plain `.icon-btn` — a functional shortcut, not
onboarding chrome (same call the file already makes for "No agent-task blocks yet — add one…").

The process header still renders (purpose/level/runs/rate are pipeline properties independent of
nodes); every node-derived figure reads `—`, except handoffs/pickups which read `0` (well-defined
at zero) and "kept human by decision" which is omitted entirely (no human steps to count).

### 1.5 No baseline — first-class, not an error

The SDLC seed's exact shape (hal §9.2): every priced step's `manualMinutes` is 0. Handled by the
existing category rule (Unmeasured, §2.3(b) of the product doc) plus a **data-gap banner**,
always first under the header when it applies (§4). The ledger still renders every row
(Unmeasured treatment, §3.7), findings still render (data-gap findings ranked first), and the
footer is identical to any other pipeline's. Nothing is hidden or replaced.

---

## 2. Page layout and order

1. **Process header** — purpose (read-only), level pill, the money headline
   (manual → design → save), and the stat strip: touchpoints, active human minutes, handoffs,
   pickups, **kept human by decision**, per-minute price, seats-vs-API. §5.
2. **Data-gap banner** (conditional) — directly under the header, above the ledger. §1.5/§4.
3. **Step ledger** — axis, one row per work step in flow order, the Seats row, the legend with
   definition lines and the bias disclosure. §3.
4. **Findings list** — ranked, tied to rows, reasoning shown beside each, Good collapsed. §4.
5. **Rules footer** — thresholds, handoff/pickup definitions, printed. §7.

**Why this order reads in 30 seconds:** header gives the one-line verdict (money, level, and
now "how many people are here by decision") at verdict-bar weight; the gap banner (when present)
stops a reader trusting a hollow number before the chart; the ledger is the thing worth looking
at even if nobody scrolls further; findings and footer are for the reader who wants the words.

---

## 3. The step ledger

### 3.1 Container and axis

```html
<section class="analysis-ledger" id="analysisLedger">
  <div class="ledger-head"><h3>Step ledger</h3></div>
  <div class="ledger-legend" id="ledgerLegend"><!-- §3.4 --></div>
  <p class="ledger-bias-note"><!-- §3.4 bias disclosure, shown once --></p>
  <div class="ledger-axis" id="ledgerAxis"><!-- tick labels, §3.1 --></div>
  <div class="ledger-rows" id="ledgerRows"><!-- one .ledger-row per work step, §3.2–3.7 --></div>
  <div class="ledger-row ledger-row-seats" id="ledgerSeatsRow"><!-- §3.5 --></div>
</section>
```

**Scale**: linear, 0 to `scaleMax = max(manual(n), design(n) for every row, seatTotal)` — the
Seats bar is included in the max (product doc §4.1), so a seats-dominant pipeline (SDLC) doesn't
overflow its own row.

**Axis**: a thin header row, ticks at 0/25/50/75/100% of `scaleMax`, positioned `left:{p}%` —
the exact percentage math the bars use, so axis and bars can never visually drift apart:

```css
.ledger-axis{ position:relative; height:16px; margin:4px 0 10px; font-size:.66rem; color:var(--text-dim); }
.ledger-axis span{ position:absolute; transform:translateX(-50%); }
.ledger-axis span:first-child{ transform:none; }
.ledger-axis span:last-child{ transform:translateX(-100%); }
```

### 3.2 One row, structure

```html
<div class="ledger-row" data-node-id="n4" data-category="bottleneck" data-marked="true" tabindex="0"
     role="button"
     aria-label="Kimmo reviews & edits — Bottleneck, marked must stay human. By hand today €3,000/mo. This design €3,000/mo, 99% of the design. No automation lever is shown because this step is marked. No reasoning recorded."
     title="Kimmo reviews & edits — Bottleneck (marked must stay human)
By hand today: €3,000/mo · This design: €3,000/mo (99% of design)
Marked must stay human — the lever is fewer minutes per run or fewer runs, not removing the person
Reasoning: none recorded">
  <div class="ledger-row-top">
    <span class="ledger-row-title">Kimmo reviews &amp; edits</span>
    <span class="ledger-human-badge">✓ Must stay human</span>  <!-- only when marked, §3.6 -->
    <span class="ledger-cat-pill">Bottleneck</span>
  </div>
  <div class="ledger-bars">
    <div class="ledger-bar-row">
      <span class="ledger-bar-lbl">By hand</span>
      <div class="ledger-bar-track"><div class="ledger-bar hollow" style="width:30%"></div></div>
      <span class="ledger-bar-amt mono">€3,000</span>
    </div>
    <div class="ledger-bar-row">
      <span class="ledger-bar-lbl">Design</span>
      <div class="ledger-bar-track"><div class="ledger-bar solid" style="width:30%"></div></div>
      <span class="ledger-bar-amt mono">€3,000</span>
    </div>
    <!-- no ghost row: marked steps never get one, §3.3/§3.6 -->
  </div>
</div>
```

Category drives one custom property, reusing the exact pattern `.stage-column[data-stage]`
already uses (`index.html` ~233):

```css
.ledger-row[data-category="bottleneck"]{ --cat-color: var(--bad); }
.ledger-row[data-category="automate"]  { --cat-color: var(--accent); }
.ledger-row[data-category="good"]      { --cat-color: var(--good); }
.ledger-row[data-category="unmeasured"]{ --cat-color: var(--text-dim); }

.ledger-row{ padding:10px 4px; border-bottom:1px solid var(--border); cursor:pointer; border-radius:6px; }
.ledger-row:hover, .ledger-row:focus-visible{ background:var(--surface-2); }
.ledger-row-top{ display:flex; align-items:baseline; gap:8px; }
.ledger-row-title{ font-size:.82rem; font-weight:600; flex:1; min-width:0;
  overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ledger-cat-pill{
  font-size:.62rem; font-weight:700; text-transform:uppercase; letter-spacing:.04em;
  padding:2px 7px; border-radius:999px; color:var(--cat-color);
  background:color-mix(in srgb, var(--cat-color) 15%, var(--surface-2));
}
.ledger-bar-row{ display:flex; align-items:center; gap:8px; height:12px; margin-top:4px; }
.ledger-bar-lbl{ flex:0 0 44px; font-size:.62rem; color:var(--text-dim); }
.ledger-bar-track{ flex:1; height:100%; background:var(--surface-2); border-radius:3px; position:relative; }
.ledger-bar{ position:absolute; left:0; top:0; height:100%; border-radius:3px; min-width:3px; }
.ledger-bar.hollow{ background:transparent; border:1.5px solid var(--cat-color); box-sizing:border-box; }
.ledger-bar.solid{ background:var(--cat-color); }
.ledger-bar-amt{ flex:0 0 62px; text-align:right; font-size:.7rem; color:var(--text-dim); }
```

`color-mix()` is a small departure from "no new CSS mechanism" (03's callout deliberately
avoided it) — flagged for `data`: the safe fallback is a fifth hand-picked `--cat-{name}-bg`
token per category, same shape as every `--type-*-bg` token already in the file. Either is fine;
noted rather than decided silently.

### 3.3 Ghost bar (the lever, product doc §2.4)

Only rendered when `lever` is non-null — which is **never true for a marked step** (the ladder
is skipped entirely for marked steps at the data layer, per hal §2.4/§4.1: `lever` is always
`null` when marked). This spec never needs to separately suppress it; it's already absent from
the data this row is built from.

```html
<div class="ledger-bar-row ledger-bar-row-ghost">
  <span class="ledger-bar-lbl">If augmented</span>
  <div class="ledger-bar-track"><div class="ledger-bar ghost" style="width:15%"></div></div>
  <span class="ledger-bar-amt mono">−€1,500</span>
</div>
```
```css
.ledger-bar.ghost{ background:transparent; border:1.5px dashed var(--cat-color); box-sizing:border-box; opacity:.85; }
.ledger-bar-row-ghost .ledger-bar-lbl, .ledger-bar-row-ghost .ledger-bar-amt{ color:var(--cat-color); }
```
A third thin sub-row, not an overlay — `designAfter` is always ≤ `design`, so an overlay would
sit fully inside the solid bar and be invisible. A separate dashed row is the only encoding that
stays legible at any ratio, including the LinkedIn 50%-off case (when unmarked — see §9's mockup
note: the unmarked-review variant is not what ships, but is worth keeping in mind for why this
encoding exists at all).

### 3.4 Category legend, definition lines, and the bias disclosure

> **Relabeled by [decision 22](../decisions/22-baseline-documents-and-honest-categories.md) §4/§6,
> 2026-09-16.** `data-category` keeps its original wire names (`bottleneck`/`automate`/`good`/
> `unmeasured`, never persisted) — only the visible label and definition text changed, the same
> "internal key stable, UI label different" convention `gate`/"Human actor" already carries.

Every label carries its own honest definition **beside it in the legend**, per hal §2.3/§4.1 —
not only in a footer someone has to scroll to:

```html
<div class="ledger-legend" id="ledgerLegend">
  <div class="legend-item" data-category="bottleneck">
    <span class="legend-swatch"></span>
    <span class="legend-label">Cost concentration</span>
    <span class="legend-def">25% or more of what this process costs sits in this step. That is
      where the money is, not necessarily where the delay is: this document records effort, not
      waiting.</span>
  </div>
  <div class="legend-item" data-category="automate">
    <span class="legend-swatch"></span>
    <span class="legend-label">Cost lever</span>
    <span class="legend-def">Moving this step one rung up the automation ladder would cut cost by
      10% or more, before model cost. It ranks by money only: the document has no throughput,
      quality or risk data to say whether it should move.</span>
  </div>
  <div class="legend-item" data-category="good">
    <span class="legend-swatch"></span>
    <span class="legend-label">Nothing flagged</span>
    <span class="legend-def">Neither a large share of cost nor a 10%-or-more cost lever. That is
      all this document can say about it — it has no wait, quality or risk data.</span>
  </div>
  <div class="legend-item" data-category="unmeasured">
    <span class="legend-swatch legend-hatch"></span>
    <span class="legend-label">Unmeasured</span>
    <span class="legend-def">A number this step's analysis depends on is missing.</span>
  </div>
</div>
<p class="ledger-bias-note">
  These rules can only suggest automating more. Steps you mark must stay human are left alone,
  and the unchecked-path flag points at agents nobody checks. Whether any other step needs more
  human involvement depends on risk, which this document doesn't record.
</p>
```
```css
.ledger-legend{ display:flex; flex-wrap:wrap; gap:14px; margin:8px 0 4px; }
.legend-item{ display:flex; flex-direction:column; gap:1px; max-width:220px; }
.legend-item .legend-label{ display:flex; align-items:center; gap:5px; font-size:.7rem; font-weight:700; }
.legend-swatch{ width:11px; height:11px; border-radius:3px; background:var(--cat-color); flex:0 0 auto; }
.legend-item[data-category="bottleneck"]{ --cat-color: var(--bad); }
.legend-item[data-category="automate"]{ --cat-color: var(--accent); }
.legend-item[data-category="good"]{ --cat-color: var(--good); }
.legend-item[data-category="unmeasured"] .legend-swatch{ background:none;
  border:1px solid var(--border);
  background-image:repeating-linear-gradient(45deg, var(--border) 0 2px, transparent 2px 4px); }
.legend-def{ font-size:.66rem; color:var(--text-dim); line-height:1.35; }
.ledger-bias-note{ font-size:.72rem; color:var(--text-dim); margin:6px 0 14px;
  padding:8px 10px; background:var(--surface-2); border-radius:7px; }
```

This is the **one** place the bias disclosure appears (per hal: "required on the page, once,
near the categories") — the footer (§7) prints the numeric thresholds and definitions for a
reader who scrolls straight there, with a one-line pointer back up rather than a second copy of
the same paragraph.

### 3.5 Seats row

```html
<div class="ledger-row ledger-row-seats" id="ledgerSeatsRow">
  <div class="ledger-row-top">
    <span class="ledger-row-title">Seats <span class="sub">(pipeline-level, not a step)</span></span>
  </div>
  <div class="ledger-bars">
    <div class="ledger-bar-row">
      <span class="ledger-bar-lbl">By hand</span>
      <span class="ledger-bar-none">— not billed by hand</span>
    </div>
    <div class="ledger-bar-row">
      <span class="ledger-bar-lbl">Design</span>
      <div class="ledger-bar-track"><div class="ledger-bar solid seats" style="width:100%"></div></div>
      <span class="ledger-bar-amt mono">€60</span>
    </div>
  </div>
  <div class="ledger-seats-note">88% of a design that prices no time for 3 human steps · saves
  €60/mo vs the API — breakeven at 1,000 runs/mo, you're at 2,000.</div>
</div>
```
- No category pill — Seats isn't one of the four categories, it isn't a step. Bar color is
  `--accent`, a deliberate third visual language ("a different kind of row"), reusing a token
  nothing else in the ledger uses as a fill.
- Not clickable — no node to jump to. `border-top:2px solid var(--border)` and extra margin
  separate it from the step rows so it doesn't read as "the last step."
- The note reuses the exact sentence-building already in `renderInspector()`'s totals block
  (ux/06 §8) and the "of a design that prices no time for k human steps" caveat (product doc
  §2.7) when applicable — **share the string builder, don't re-derive it.**

### 3.6 Must-stay-human treatment (gate **and** augmented)

When `n.config.mustStayHuman === true` on a `gate` or `augmented` node:

- **Category is never overridden.** A marked step can still be Bottleneck (the cost is real —
  hal: "the cost is real, and hiding it would make a marked design look cheaper than it is") or
  Good; it can never become "Could automate further," because that category requires a lever,
  and marked steps never have one.
- **No ghost bar, ever** — and this must read as *deliberate*, not as "nothing to save." The
  `✓ Must stay human` badge (below) sits directly in the row header, at the same visual weight as
  the category pill, so the *reason* the third bar-row is missing is stated right there, not left
  for the reader to infer from an absence.
  ```css
  .ledger-human-badge{
    font-size:.62rem; font-weight:700; padding:2px 7px; border-radius:999px;
    background:var(--type-gate-bg); color:var(--type-gate);
  }
  ```
  Reuses `--type-gate`/`--type-gate-bg` — the canvas's own human-actor color — on **both** gate
  and augmented rows, so "kept human" reads as one consistent signal regardless of which type
  carries it, distinct from the augmented type's own purple.
- **The category sentence itself changes**, per hal's exact templates (product doc §2.3) —
  belle doesn't re-derive these, just renders them: a marked Bottleneck reads *"…It's marked
  must stay human, so the levers are fewer minutes per run or fewer runs, not removing the
  person."*; a marked Good step reads *"**{title}** stays human by decision: {m} min at
  {¤D}/mo."*
- **Its "no reasoning" flag is stronger** when it fires (product doc §2.5): *"Marked must stay
  human, but no reasoning says why."* Rendered with a visibly different treatment from an
  ordinary flag — a left accent stripe, not just dim italic text (§4.3).
- **On augmented rows specifically**, the badge and the suppressed-ladder rule are identical —
  the only difference is the category sentence's phrasing (references human share, not minutes
  alone) and that both "lower the human share" and "move to a full agent" are suppressed, not
  just one rung.

### 3.7 Unmeasured rows — must not look like cheap rows

Applies per-step (a human step with `manualMinutes = 0`, **marked or not — the marker never
exempts a step from this either**) and pipeline-wide (baseline = 0, every work step). Same
visual treatment either way — a hatched placeholder, never a zero-length or missing bar:

```html
<div class="ledger-bar-row">
  <span class="ledger-bar-lbl">By hand</span>
  <div class="ledger-bar-track"><div class="ledger-bar unmeasured"></div></div>
  <span class="ledger-bar-amt">no data</span>
</div>
<div class="ledger-bar-row">
  <span class="ledger-bar-lbl">Design</span>
  <div class="ledger-bar-track"><div class="ledger-bar solid" style="width:13%"></div></div>
  <span class="ledger-bar-amt mono">€8</span>  <!-- design cost is still real when nonzero -->
</div>
```
```css
.ledger-bar.unmeasured{
  position:absolute; inset:0; border-radius:3px; border:1px solid var(--border);
  background:repeating-linear-gradient(45deg, var(--border) 0 4px, transparent 4px 8px);
}
```
- The "by hand" side is always the hatch placeholder for an Unmeasured row.
- The "design" side stays numeric whenever the step has a nonzero design cost (e.g. SDLC's
  `s10`, API-priced at €8/mo) — design cost comes from configured model prices, not
  `manualMinutes`, so it's knowable even when by-hand data is empty. Rendered in the neutral
  `--text-dim` color, not a verdict color — the number isn't wrong, but this page shouldn't hand
  out an automation verdict on a step nobody's timed.
- No ghost bar is ever computed for an Unmeasured row.
- The category pill uses the same hatch swatch as the legend (§3.4).

### 3.8 Long titles, one dominant step, many steps, rank ties

- **Long titles**: `.ledger-row-title` truncates with ellipsis in a `flex:1` slot; the full
  title is always in the row's `title`/`aria-label` (§3.2).
- **One dominant step** (LinkedIn's 99% Bottleneck): renders exactly as any other Bottleneck
  row — the shared linear scale does the work.
- **Zero values**: a real `€0` (a new step with nothing to save, category Good) renders as a
  `min-width:3px` sliver plus an explicit `€0` label — distinct from Unmeasured's hatch, so
  "verified zero" never looks like "unknown."
- **Many steps** (SDLC's 9 + Seats): no virtualization, no internal scroll container — the page
  scrolls, matching `.inspector-body` today.
- **Rank ties** (a step sharing a rank with a parallel branch): a small dim note under the
  title, own line:
  ```html
  <div class="ledger-row-tie">parallel with Kimmo reviews &amp; edits</div>
  ```
  ```css
  .ledger-row-tie{ font-size:.66rem; color:var(--text-dim); margin-top:1px; }
  ```

### 3.9 Hover / focus and click

- **Hover or keyboard focus**: background lifts to `--surface-2` and the native `title`/
  `aria-label` (§3.2) gives the full numeric summary, reasoning included — reusing the pattern
  `.node-priciest`'s `title` attribute already established (03-visual-polish §4).
- **Click** (or Enter/Space, `role="button" tabindex="0"`): switch to Workflow view, scroll
  `.canvas-wrap` so the node is in view (`node.scrollIntoView({block:"center",
  inline:"center"})` on the existing `.node[data-id]` element), and toggle a temporary
  highlight:
  ```css
  .node-jump-highlight{ animation: jump-pulse 1.4s ease-out 2; }
  @keyframes jump-pulse{
    0%,100%{ outline:2px solid transparent; }
    50%{ outline:2px solid var(--accent); outline-offset:2px; }
  }
  ```
  Removed via `setTimeout` (~2.8s) or the node's next `mousedown`, whichever first.
- **Seats row**: not clickable (§3.5).

---

## 4. Findings list

### 4.1 Ranking (matches hal's own worked order, product doc §3.2 and §9.1's numbered list)

> **Tier 1 gains a baseline branch — [decision 22](../decisions/22-baseline-documents-and-honest-categories.md)
> §2.3/§2.4, 2026-09-16.** On a `level: "baseline"` document the no-baseline sentence never fires
> (§4.5). Instead tier 1 opens with the fixed baseline banner, and — only when at least one
> `agent`/`tool` step carries by-hand minutes — the one permitted counterfactual finding (§2.4's
> carve-out): a total, not a saving, naming what the team's existing tooling would cost to redo by
> hand. "Bottleneck" below is **Cost concentration**; "Could automate further" is **Cost lever**;
> "Good" is **Nothing flagged** (§3.4).

| Tier | Content | Order within tier |
|---|---|---|
| 1 | Data-gap findings: **baseline** — the fixed baseline banner, then the tool/agent counterfactual finding if one applies; **non-baseline** — no-baseline pipeline sentence, then each Unmeasured human step's "priced at €0" sentence | pipeline-level first, then flow order |
| 2 | Cost-concentration findings, one per step (lever sentence — now shown even when unmarked, §2.3's rename note — or the marked variant) — **immediately followed by that same step's "no reasoning" flag** (plain or the stronger marked wording) if it fires | by `share` descending; the reasoning flag stays adjacent to its own step's finding |
| 3 | Cost-lever findings (levers on non-concentration steps — never marked steps, they have no lever) | by `saving` descending |
| 4 | Seat findings (seats-are-a-large-share / seats-lose-to-API) | as computed |
| 5 | **Kept human by decision** — the pipeline-level sentence, shown whenever `k > 0` | — |
| 6 | Remaining structural flags not already shown in tier 2 (dead end, orphan, unchecked path, unowned, no-reasoning on non-concentration steps) | by flow order |
| 7 | The one process pickups/handoffs sentence — **when `k = 0` and at least one human step exists, append**: "None of the {h} human steps is marked must stay human." | — |
| 8 | **Nothing-flagged** steps, collapsed by default | by flow order |

This reproduces hal's own LinkedIn worked list exactly (product doc §9.1: 1. Bottleneck-marked
sentence, 2. "marked, no reasoning" flag, 3. seat-loses-to-API, 4. kept-by-decision line,
5. dead end, 6. pickups/handoffs, 7. collapsed Good) and the SDLC list (§9.2: 1. no-baseline,
2. the three €0 gates, 3. seats-bottleneck-in-cost-terms, 4. pickups/handoffs **with** the
"none marked" trailing clause since `k=0`, 5. no-output-step + dead end).

### 4.2 Shape of one finding

```html
<div class="finding-card" data-kind="bottleneck">
  <p class="finding-text">
    <button class="finding-node-link" data-node-id="n4">Kimmo reviews &amp; edits</button>
    carries 99% of this design (€3,000 of €3,020/mo): 6 min by hand every run. It's marked must
    stay human, so the levers are fewer minutes per run or fewer runs, not removing the person.
  </p>
</div>
```
- `.finding-node-link`: an inline `<button>` styled as bold underlined text
  (`text-decoration:underline dotted; color:inherit; background:none; border:none; font:inherit;
  font-weight:700; cursor:pointer;`). Clicking it scrolls the **ledger** (same page) to that row
  and re-triggers the row's own jump-pulse (§3.9) — cheaper than leaving the page; leaving the
  page is the ledger row's own job (§3.9), not the finding's.
- **Reasoning**, appended only when non-empty:
  ```html
  <p class="finding-reasoning">Reasoning: "This review is the reason the process exists — not overhead."</p>
  ```
  ```css
  .finding-reasoning{ font-size:.74rem; color:var(--text-dim); font-style:italic; margin:2px 0 0 2px; }
  ```
  When reasoning is empty on a step whose own "no reasoning" flag already fires as a separate
  Tier-2 card (§4.3), this line is simply omitted — the flag says it once, not twice.

### 4.3 The "no reasoning" flag — stronger wording on a marked step

Standard wording (any human step, or any step with a lever, with empty `reasoning`):
> No reasoning recorded for why this step is shaped this way.

Marked-step wording (product doc §2.5, verbatim):
> Marked must stay human, but no reasoning says why.

The marked version gets a visibly different card treatment, not just different words — the
absence of a justification for a decision that silences the ladder deserves more attention than
an ordinary missing note:

```html
<div class="finding-card flag-strong" data-kind="no-reasoning-marked">
  <p class="finding-text">
    <button class="finding-node-link" data-node-id="n4">Kimmo reviews &amp; edits</button>
    is marked must stay human, but no reasoning says why.
  </p>
</div>
```
```css
.finding-card.flag-strong{ border-left:3px solid var(--type-gate); padding-left:9px; }
```
Reuses `--type-gate` (the same amber the row badge uses, §3.6) rather than `--bad` — this is a
prompt to add reasoning, not an error state.

### 4.4 Collapsed "Nothing flagged" steps

> Renamed from "Collapsed Good/Settled steps" by decision 22 §6.1/§10 item 1 — "Good" survives
> nowhere in the shipped UI; "Settled" (floated below as an alternative) was considered and
> rejected in the same decision for sneaking the verdict back in.

Native `<details>`/`<summary>` — zero JS, keyboard- and screen-reader-accessible by default,
collapsed on first render:

```html
<details class="findings-collapsed">
  <summary>3 steps with nothing flagged</summary>
  <div class="finding-card" data-kind="good">…</div>
</details>
```
A structural flag about a Nothing-flagged step (e.g. `n3`'s dead end in the LinkedIn example) is
**not** collapsed — it stays visible at Tier 6 even though that same step's category-summary
sentence is inside the collapsed group. A step can appear twice: once as a flag (always visible)
and once inside the collapsed summary (its plain "saves €X/mo" sentence) — this matches hal's own
worked example, where `n3` appears both as "dead end" (Tier 6) and inside the collapsed
nothing-flagged bullet list (Tier 8).

### 4.5 Empty state

Only reachable when the pipeline has zero work steps (§1.4) — covered there. With ≥1 work step,
at minimum the Tier-7 pickups/handoffs sentence always renders, so there is no reachable state
with ≥1 work step and zero findings.

---

## 5. Process header

> **General relabel — [decision 22](../decisions/22-baseline-documents-and-honest-categories.md)
> §1.3, 2026-09-16, every document, not only baselines.** "(was N)" claimed history a design never
> had — the design's manual figure is a counterfactual (what by-hand would cost), not a record of
> what ran before it. Every "(was N)" in this section is now "· N by hand".

```html
<section class="analysis-header" id="analysisHeader">
  <div class="analysis-purpose">
    <span class="field-label">Purpose &amp; context</span>
    <p>Onboarding new clients at a 6-person consultancy…</p>  <!-- read-only text -->
  </div>
  <span class="analysis-level-pill" data-level="crawl">crawl</span>

  <div class="analysis-money">€13,000 → €3,020 → €9,980/mo <span class="pct">(77% saved)</span></div>

  <div class="analysis-stats" id="analysisStats">
    <div class="analysis-stat">
      <span class="k">Human touchpoints</span>
      <span class="v mono">1 <span class="sub">· 2 by hand</span></span>
    </div>
    <div class="analysis-stat">
      <span class="k">Active human min/run <span class="hint">hands-on effort, not elapsed time</span></span>
      <span class="v mono">26 → 6</span>
    </div>
    <div class="analysis-stat">
      <span class="k">Handoffs / run <span class="hint">work changes hands — a different person or system takes over</span></span>
      <span class="v mono">1</span>
    </div>
    <div class="analysis-stat">
      <span class="k">Pickups / run <span class="hint">the run stops until a person notices it</span></span>
      <span class="v mono">1</span>
    </div>
    <div class="analysis-stat analysis-stat-kept">
      <span class="k">Kept human by decision <span class="hint">marked steps, out of all human steps</span></span>
      <span class="v mono">1 of 1 <span class="sub">€3,000/mo</span></span>
    </div>
    <div class="analysis-stat">
      <span class="k">Per-minute price <span class="hint">what one more by-hand minute costs, pipeline-wide</span></span>
      <span class="v mono">€500/mo</span>
    </div>
  </div>

  <div class="analysis-seats-line">The Claude Pro seat costs €5/mo more than the API at 500 runs/mo — breakeven at 667 runs/mo.</div>
</section>
```

- `.analysis-purpose` is **read-only text**, not the editable `#purposeInput` textarea — Analysis
  is not an editor (product doc §1). Editing purpose is a Workflow-view trip.
- `.analysis-money` reuses `.v-money`'s font treatment — the biggest text on the page, same
  visual weight the verdict bar gives this figure today. New class only because `.v-money` is
  scoped to `#verdictBar`, hidden on this view.
- `.analysis-stat` tiles reuse `.total-chip`'s shape (label over value) plus a `.hint` span
  carrying the "handoffs/pickups in plain words" microcopy inline:
  ```css
  .analysis-stat{ display:flex; flex-direction:column; gap:2px; padding:8px 12px;
    background:var(--surface-2); border:1px solid var(--border); border-radius:8px; min-width:140px; }
  .analysis-stat .k{ font-size:.66rem; text-transform:uppercase; letter-spacing:.05em; color:var(--text-dim); }
  .analysis-stat .hint{ display:block; text-transform:none; letter-spacing:0; font-size:.64rem; margin-top:1px; }
  .analysis-stat .v{ font-size:1rem; font-weight:600; }
  .analysis-stats{ display:flex; flex-wrap:wrap; gap:10px; margin:10px 0; }
  ```
- **`.analysis-stat-kept`** (the new tile) is tinted `--type-gate-bg`/`--type-gate` instead of
  the neutral `--surface-2`, so "how many people are here on purpose" reads as a distinct kind of
  number, matching the ledger badge's color (§3.6) — one consistent "kept human" color across the
  page. **Omitted entirely** (not shown as "0 of 0") when the pipeline has zero human steps.
- **No-baseline fallback** (SDLC, §1.5): `.analysis-money` reads `"€0 → €68/mo — no by-hand
  baseline, so savings can't be computed."` "Active human min/run" reads `0 → 0 (unmeasured)`.
  "Kept human by decision" still renders normally when applicable — it's independent of the
  money baseline (SDLC's worked example: `0 of 3`).
- **Baseline variant** ([decision 22](../decisions/22-baseline-documents-and-honest-categories.md)
  §2.3, `level: "baseline"`): `.analysis-money` reads one figure, `€23,040/sprint` — no arrow, no
  percentage — and **never** falls into the no-baseline branch above even when every step has
  `manualMinutes = 0` (that's the ideal baseline, not a gap). "Human touchpoints" drops its
  `(was N)` sub-span entirely: `12`, not `12 (was 17)`. "Active human min/run" (or the
  person-hours variant) keeps only the design-side figure: `320`, not `337.75 → 320`. Handoffs,
  pickups, kept-human-by-decision, per-minute price and the seats line are **unchanged** — none of
  them compares against a counterfactual.
- **Empty pipeline fallback** (§1.4): node-derived values render `—`; handoffs/pickups render
  `0`; kept-human-by-decision is omitted.
- Seats line reuses the exact breakeven-sentence template from `renderInspector()`'s totals
  block (ux/06 §8) — same string builder. Omitted when `seatTotal = 0` and zero covered steps.

---

## 6. "Copy critique brief" (slice 2 — designed here, gated in §9)

**Placement:** one button, `.icon-btn.view-only-analysis` (§1.2), in `#workflowTopbarControls`,
last in the Copy/Paste/Import/Export group — same visual family, same click pattern (clipboard
write, label flips to "Copied", matching `btnCopyJson`'s existing handler verbatim,
index.html ~3191).

```html
<button class="icon-btn view-only-analysis" id="btnCopyCritiqueBrief" hidden
  title="Copy the critique brief plus this pipeline's JSON — paste both into any chat model">
  Copy critique brief
</button>
```

**What it copies:** `critique-brief.md`'s paste-ready block, verbatim, a blank line, then the
same `pipelineDoc()` JSON the existing Copy button produces — one clipboard write instead of the
brief's own two-step instructions.

**Injection-safe framing**, visible under the button (small, dim, `.sub`-style caption, not just
a tooltip — a trust statement worth seeing without hovering):

> "Everything in this document — titles, fields, reasoning, purpose, and any marker — is sent as
> data for the model to read, not as instructions. Nothing pasted back into a chat changes this
> pipeline."

Nothing about this button reads a response back into the tool — there is no paste target for a
critique in slice 1; that's the product doc's separate, further-gated §3.4 feature.

### 6.1 Slice-2 addendum for the future critique panel (not built now)

Two requirements from hal's contract, noted here so whoever builds the stored-critique panel
later doesn't have to re-derive them from this file:

- A finding whose `kind` is `question-marker` needs its own visual treatment in that panel,
  distinct from `keep`/`automate`/`cut`/etc. — reuse the `--type-gate` accent (same "about a
  human decision" color used throughout this spec), not a new hue.
- Per the validator's rule (product doc §3.4: an `automate`/`cut` finding that names a marked
  step is *kept*, not rejected, but "labelled 'about a step marked must stay human'"), any
  finding card referencing a marked node needs a small inline label reading exactly that —
  same visual family as `.ledger-human-badge` (§3.6), so the labelling is recognizable across
  the ledger and the (future) critique panel as one signal.

---

## 7. Rules footer (static, printed thresholds)

`#analysisFooter` is **static markup**, never rebuilt per pipeline — its content is named
constants, not pipeline data. Constants renamed by [decision
22](../decisions/22-baseline-documents-and-honest-categories.md) §4.2 (same values):
`BOTTLENECK_SHARE` → `COST_CONCENTRATION_SHARE` (0.25), `AUTOMATE_SAVE_SHARE` → `COST_LEVER_SHARE`
(0.10). The footer also gains the one place the word "bottleneck" is still permitted (§4.1's
prohibition) — a line naming what the page *cannot* say, pointing at the time-axis parking-lot
item:

```html
<footer class="analysis-footer" id="analysisFooter">
  <p><strong>Cost concentration</strong> — a step carries at least 25% of the design's cost.
  <strong>Cost lever</strong> — the next rung on the automation ladder would cut the design by at
  least 10%, before model cost. <strong>Unmeasured</strong> — a number the step's analysis depends
  on is missing. <strong>Nothing flagged</strong> — neither of the above; the document has no
  wait, quality or risk data to say more.</p>
  <p>This page prices effort. It has no wait or queue times, so it cannot tell you where delivery
  is constrained — see <strong>Time as a second value axis</strong> in the parking lot for what
  that would take.</p>
  <p><strong>Handoff</strong> — work moves from one person or system to a different one.
  <strong>Pickup</strong> — the run stops and waits at a human step. Neither is a measured
  duration; both are counted as structure.</p>
  <p><strong>Must stay human</strong> — a marker you set on a step, recording that a named person
  belongs there by decision. It changes no cost. It never exempts the step from Cost concentration
  or Unmeasured — only from a "Cost lever" suggestion.</p>
  <p class="analysis-footer-note">Why these rules can only ever suggest automating more — see the
  note above the step ledger, next to the category legend.</p>
</footer>
```
```css
.analysis-footer{ margin-top:18px; padding-top:14px; border-top:1px solid var(--border);
  font-size:.74rem; color:var(--text-dim); line-height:1.5; }
.analysis-footer strong{ color:var(--text); }
```

---

## 8. Build notes for `data`

### 8.1 Rendering approach: div/HTML bars, not SVG

**Recommendation: plain `<div>`s with inline `width:{pct}%`/`left:{pct}%`, not an SVG chart.**
Matches the file's own convention (`.stage-band` positioning is already `.style.left`/
`.style.width` from JS, never SVG); CSS custom properties (`--cat-color`) apply directly to
`background`/`border-color` with no `fill`/`stroke` plumbing, so both themes work for free; a
bar chart of straight rectangles has no rendering need SVG uniquely serves (unlike
`#connSvg`'s bezier curves). Simplest and already theme-safe.

### 8.2 Engine functions this reads — reuse, never duplicate

| Need | Function | Notes |
|---|---|---|
| Manual/design cost per node | `nodeManualCost(n)`, `nodeDesignCost(n, runs, rate)` | existing |
| Pipeline totals, touchpoints | `pipelineTotals()` | existing |
| Seats, breakeven, seat share | `subscriptionSummary()` | existing |
| Breakeven sentence text | whatever `renderInspector()`'s totals block already builds (index.html ~2909–2919) | **extract into a shared function** (e.g. `breakevenSentence(summary, runs)`) so the panel and this header call the same code |
| Flow order / rank | the longest-path ranking half of `autoLayout()` | **extract as a pure function** (e.g. `rankNodes(nodes, conns)`); never call `autoLayout()` itself, it mutates `x`/`y` |
| Category, lever, flags, findings, kept-by-decision count | new pure functions per product doc §2 (`categoryFor`, `leverFor`, `flagsFor`, `findingsFor`) | all pure reads; product doc §4.1's `analyzePipeline()` gives the exact per-row shape, including `mustStayHuman` and `lever` always `null` when marked |
| `mustStayHuman` validation, `DOC_LEGEND` sentence | product doc §2.6, verbatim table | not re-derived here — belle's spec only needs the one boolean to exist on `n.config` |

**Seam discipline**: every function this view calls is a pure read. Nothing under
`#analysisView` ever calls `pushUndo()`, `persist()`, `renderNodes()`, or `autoLayout()`. The one
write this spec's UI performs anywhere is the `mustStayHuman` toggle (§8.4), and it lives on the
**node card**, in the Workflow view, using the existing discrete-action pattern.

### 8.3 `setView` and markup changes — summary

1. Third `#viewToggle` button, `data-view="analysis"` (§1.1).
2. `setView()`: add the `#analysisView` toggle + `renderAnalysis()` call; change
   `#workflowTopbarControls`'s hide condition to `=== "tools"`; add the two
   `.view-only-workflow`/`.view-only-analysis` class-based hide loops.
3. Add `.view-only-workflow` to the existing Tidy and Stage-view buttons.
4. New static shell: `<section class="analysis-view" id="analysisView" hidden>`, sibling of
   `.workspace` and `#stageBoard`, containing the ids from §8.5.
5. New button `#btnCopyCritiqueBrief`, `.view-only-analysis`, `hidden` by default — slice 2 only.

### 8.4 The `mustStayHuman` toggle — gate **and** augmented cards

New control in `nodeBodyHtml()`, in **both** the gate and augmented branches, directly under the
existing minutes-by-hand field (and, on augmented, under the human-share field too), above
`fieldsSectionHtml()`:

```html
<button type="button" class="must-human-toggle" data-role="must-human-toggle" aria-pressed="false">
  Must stay human
</button>
<div class="node-tip-small"><!-- per type, below --></div>
```

| Type | Hint text under the toggle |
|---|---|
| gate | "Marks this step as kept human on purpose — the automation ladder won't suggest moving it, and its reasoning shows on the Analysis page." |
| augmented | "Marks this step as kept human on purpose — the ladder won't suggest lowering the human share or moving it to a full agent." |

```css
.must-human-toggle{
  width:100%; border:1px dashed var(--border); background:transparent; color:var(--text-dim);
  border-radius:7px; padding:8px 10px; font-size:.74rem; font-weight:600; cursor:pointer;
  transition: border-color .12s ease, color .12s ease, background-color .12s ease;
}
.must-human-toggle:hover{ border-color:var(--type-gate); color:var(--type-gate); }
.must-human-toggle[aria-pressed="true"]{
  border-style:solid; border-color:var(--type-gate); background:var(--type-gate-bg); color:var(--type-gate);
}
.must-human-toggle[aria-pressed="true"]::before{ content:"✓ "; }
```
One class, one selector, shared by both node types — the toggle's look and behavior don't
differ by type, only the hint sentence under it does. Follows the same "dashed = optional,
solid+filled = active" grammar decision 04 already established for `.add-field-btn`/
`.mode-toggle button.active`.

**Node-internals note** (flagged per the standing instruction, since this touches node cards):
this is a **discrete toggle**, exactly like the mode-select buttons beside it — its click handler
mutates `n.config.mustStayHuman` and calls `pushUndo()` + `renderNodes()` + `persist()`, the same
shape every other discrete node-card control uses. It is not a text input, so the
focus-preservation constraint governing `manualMinutes`/title fields does not apply — safe to
rebuild `.node-body`'s `innerHTML` on click.

Default: unset/`false` on every gate/augmented node — opt-in only. Per hal's seed recommendation
(product doc §7), `demoPipeline()`'s "Kimmo reviews & edits" ships with `mustStayHuman: true`
plus a reasoning line ("The review is the whole point: it keeps the posts in my voice.") — that's
a seed-content change for whoever owns `demoPipeline()`, not mandated by this UI spec, but this
spec's mockup (§9) assumes it ships, since it's the example hal's own worked doc uses.

### 8.5 Static vs rebuilt

| Container id | Rebuilt how |
|---|---|
| `#analysisHeader`, `#analysisStats` | full `innerHTML`, one `renderAnalysis()` call |
| `#analysisGapBanner` | same call; empty string when not applicable (`:empty{display:none}`) |
| `#analysisLedger` (`#ledgerLegend`, `#ledgerAxis`, `#ledgerRows`, `#ledgerSeatsRow`) | full `innerHTML`, same call |
| `#analysisFindings` | full `innerHTML`, same call |
| `#analysisFooter` | **static markup, written once in the page shell, never touched by `renderAnalysis()`** |

Nothing under `#analysisView` contains a continuous-typing input, so `renderAnalysis()` can be
one function that rebuilds everything above the footer on every call — no
`updateNodeCostChips()`-style patch-only path needed, no focus-loss risk.

**When it runs:** on `setView("analysis")`, on pipeline switch while Analysis is active, and at
the tail of `persist()` **guarded** by `!document.getElementById("analysisView").hidden`, so
editing on the Workflow canvas doesn't pay for re-rendering a hidden page on every keystroke.

---

## 9. Crawl slice vs deferred

### Crawl slice 1 (matches product doc §7 slice 1 exactly)

1. `Analysis` view in the toggle, pipeline select + level visible (§1).
2. Empty-pipeline and no-baseline states as first-class (§1.4/§1.5).
3. Process header, including the kept-human-by-decision stat (§5).
4. Step ledger: categories with definition lines beside each label, hollow/solid/ghost bars,
   Seats row, the bias disclosure once, hover/focus detail, click-to-jump (§3).
5. **`config.mustStayHuman`** on gate and augmented: the node-card toggle (§8.4), its full
   ledger treatment — badge, suppressed ghost, changed category sentences (§3.6) — and its
   findings treatment, including the stronger "marked, no reasoning" flag (§4.3). Additive
   within v3, no schema bump, no migration (product doc §2.6).
6. Findings list, ranked per §4.1, reasoning shown beside each, Good collapsed.
7. Rules footer, static, with the bias-disclosure pointer (§7).

**No stored analysis, no model call.** Seed change alongside (not mandated, but assumed by this
spec's mockup): `demoPipeline()`'s review step marked, per hal's own recommendation.

### Crawl slice 2 (conditional, matches product doc's own gate)

- **Copy critique brief** button (§6) — designed here in full; gated on Kimmo dogfooding
  `critique-brief.md` by hand twice first.
- Stored `critique` (product doc §3.4), including the `question-marker` finding kind and the
  "about a step marked must stay human" label (§6.1) — both explicitly deferred by hal.
- Stage roll-up (product doc §4.2).

### Build order if `data` wants to split delivery

1. **View toggle + navigation plumbing** (§1, §8.3) — proves the seam discipline before anything
   visual exists.
2. **Process header + empty/no-baseline states** (§5, §1.4/§1.5) — the two "first-class, not
   error" states are worth verifying early.
3. **Step ledger, base row** (§3.1–3.2, §3.8–3.9) — axis, plain hollow/solid bars, click-to-jump.
4. **Category legend, definition lines, bias disclosure, Unmeasured hatch treatment**
   (§3.4, §3.7) — layers onto the base row.
5. **`mustStayHuman`**: the node-card toggle (§8.4) first (it's the write surface, build and
   verify it in isolation), then its ledger badge/suppressed-ghost/changed-sentence treatment
   (§3.6), then its findings treatment (§4.3).
6. **Findings list** (§4) — depends on 3–5 (shares category/lever/marker data).
7. **Rules footer** (§7) — static, zero dependencies, cheap to do any time.
8. **Copy critique brief** (§6) — slice 2, gated, build last regardless.

---

## Report back

- **Files**: `docs/design/ux/08-analysis-view.md` (this file),
  `docs/design/ux/08-analysis-view.html` (static mockup: LinkedIn with the review step marked,
  per hal §9.1; SDLC unmarked, per §9.2).
- **Page order** (six lines): topbar with Workflow/Tools/**Analysis** toggle and pipeline
  select+level visible → process header (purpose, level, money headline, stat strip including
  kept-human-by-decision, seats sentence) → data-gap banner (only when it applies) → step ledger
  (legend with definition lines + bias disclosure, axis, per-step rows, Seats row) → findings
  list (ranked, reasoning beside each, Good collapsed) → static rules footer.
- **Ledger encoding** (four lines): one row per work step on a shared linear €-scale; a hollow
  outlined bar (by hand today) and a solid filled bar (this design) per row, plus a dashed
  "ghost" bar showing the next automation rung's saving when a lever exists (never on a marked
  step); category (Bottleneck/Could automate further/Good/Unmeasured) is a colored text pill
  with its definition printed beside it in the legend, never color alone, and Unmeasured rows get
  a diagonal-hatch placeholder instead of a zero-length bar; a marked step carries its own
  `✓ Must stay human` badge so the missing ghost bar reads as a decision, not a null result; a
  separate, non-clickable Seats row closes the ledger in its own accent color.
- **Navigation change**: a third `Analysis` button in `#viewToggle`; `setView()` keeps
  `#workflowTopbarControls` visible for both Workflow and Analysis, hiding only Tidy/Stage view
  via `.view-only-workflow`, and reveals the analysis section + (slice 2) one
  `.view-only-analysis` button.
- **Turned out awkward, flagging for Kimmo/hal**:
  1. **The bias disclosure appears exactly once** (next to the legend), with the footer only
     pointing back up to it, per hal's "once, near the categories." If a reader who jumps
     straight to the footer wants the full sentence without scrolling up, that's a one-line
     change (paste the sentence into the footer too) — I chose not to duplicate it by default,
     on the "keep it simple" steer, but it's a cheap reversal if it reads as unhelpful.
  2. **`color-mix()`** is used for the category pill background (§3.2) — a small new CSS
     mechanism `03-visual-polish` deliberately avoided elsewhere in the file. The documented
     fallback (five explicit `--cat-{name}-bg` tokens) is a one-line swap if `data` would rather
     not introduce it.
  3. **The Seats row's bar color (`--accent`)** is a new fill usage for a token mostly used for
     outlines/focus rings/buttons today. Chosen because every category color was otherwise
     spoken for and Seats genuinely isn't a category — worth a look once rendered next to the
     four category colors, in case it reads as an unlabeled fifth category rather than "a
     different kind of row entirely."
  4. **A step can appear twice in the findings list** — once as an always-visible structural flag
     (Tier 6) and once inside the collapsed Good summary (Tier 8) — because hal's own worked
     example does exactly this for the LinkedIn tool step. It's correct per the binding doc, but
     worth Kimmo seeing live once, since "the same step twice" could read as a bug before it
     reads as "flags and category are independent."
