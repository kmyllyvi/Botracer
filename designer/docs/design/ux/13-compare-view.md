# 13 — Compare view: a table of process-level measures, never a diff

> Owner: belle · Status: ready to build (crawl-safe, pending `data`'s `pipelineTotalsOf`/
> `analyzeProcessOf` refactor — decision 33 §8.3) · Date: 2026-09-17
> Answers: `docs/design/decisions/33-variant-lineage-and-comparison.md` §7 (the brief addressed to
> me) in full. Read decision 33 §1–§6 before touching any copy below — this spec places and words
> what that decision already settled (the `process` field, the twelve rows, the reference-column
> rule, the read-only interaction). It does not re-derive any number or re-argue any threshold.
> Fits: `AGENTS.md` "Analysis view" bullet (the sibling this view stands beside, and the read-only
> discipline it copies verbatim); `ux/08-analysis-view.md` (the ledger/stat/footer visual language
> this spec reuses rather than inventing a second one); `ux/11-risk-marks.md` / `ux/12-off-flow-
> marker.md` (the "shape carries the distinction, not colour" precedent, reused here for a
> different reason — see §4).

## 0. What this is, in one paragraph

A fourth view, **Compare**, sits beside Workflow / Tools / Analysis. It reads the pipeline store
for every document whose `process` field (decision 33 §1) normalizes to the same value as the
currently open pipeline, and renders up to four of them side by side as **one table**: rows are
measures (cost, touchpoints, handoffs, off-flow, effort…), columns are variants. It computes
nothing new — every cell is a number the engine already produces for one pipeline, read across
several. The one non-negotiable rule shaping every decision below (decision 33 §2.1, restated
because it is binding on this file specifically): **human touchpoints and handoffs are two
numbers, and this spec may never merge, sum, average, or co-plot them.** Read-only throughout;
its one interaction is a column header that jumps to that variant's own Analysis view.

---

## 1. The fourth toggle button

```html
<div class="mode-toggle view-toggle" id="viewToggle">
  <button type="button" data-view="workflow" class="active">Workflow</button>
  <button type="button" data-view="tools">Tools</button>
  <button type="button" data-view="analysis">Analysis</button>
  <button type="button" data-view="compare">Compare</button>
</div>
```

No new CSS — `.mode-toggle`/`.view-toggle` already handles N buttons; a fourth is a markup
change, not a style change. `setView()` gains one more case: hide `#workflowTopbarControls`
exactly as it does for Tools (the pipeline select, name, level select and cost chip name *one*
open document, which is a confusing thing to show while looking at four), and hide
`.view-only-workflow` controls (Tidy, Stage view) the same way Analysis already does.

**Always visible** (decision 33 §3.2) — never hidden, disabled, or badge-decorated based on
whether the current pipeline has siblings. Discoverability for a first-time reader depends on
the button always being there to click.

The crowding concession decision 33 §3.1 names openly (*"this is the last button"*) is accepted
as-is — no further mitigation (no overflow menu, no combining with Analysis) is proposed here.

---

## 2. The `process` input — a combo box beside Level

Per decision 33 §7 item 7, a picker over existing values, not a bare text box:

```html
<input class="process-input" id="processInput" list="processOptions"
       placeholder="Process — none" aria-label="Process this pipeline is a design of"
       title="Name the real-world process this document is a design of. Every variant that shares this exact name (case and spacing ignored) appears together on the Compare view.">
<datalist id="processOptions"></datalist>
```

- Sits in `#workflowTopbarControls`, immediately after `#levelSelect` — the two fields read
  together, matching decision 33 §1.1's "read aloud: the **crawl** design of the **Scrum SDLC**
  process." Level already answers "which ambition"; Process now sits right next to it answering
  "which process."
- Styled identically to `#levelSelect` (`.level-select` sizing/border/font) rather than
  `#wfName`'s underline-only treatment — it's a categorical/selectable field like Level, not
  free-flowing prose like the pipeline name.
- `<datalist>` options are populated (by `data`, on every pipeline-store change) from the
  **distinct `process` values already present across the store**, one `<option>` per distinct
  raw value — not deduplicated by `slug()`, since decision 33 §1.2 explicitly makes normalization
  a courtesy, not a key, and showing two near-duplicate options ("Scrum SDLC" / "Scrum SLDC") is
  exactly the moment a typo becomes visible and fixable before it's committed.
- Empty placeholder text is `"Process — none"`, matching the `"level —"` placeholder pattern
  `#levelSelect`'s own default option already sets, not a scold.
- Continuous-typing (decision 33 §1.1's own classification) — mutates `pipelines[currentId]`
  directly on `input`, no `renderX()` call, same rule `#wfName` already follows. `data`'s
  concern, noted here only because it changes what this spec may assume: the datalist itself does
  **not** need to re-render on every keystroke, only when a pipeline is saved/switched/imported.

No tooltip explaining `process` vs `purpose` is needed beyond the `title` attribute above — the
fields sit one control apart, and decision 33 §4.3's legend sentence is the canonical explanation
for anyone reading the exported JSON, not the live UI.

---

## 3. Layout — one table, two blocks, capped at four columns

```
.compare-view
 └─ .compare-inner (max-width: 1100px — wider than Analysis's 920px; four money+count
                      columns need the room Analysis's single-document prose doesn't)
     ├─ [fewer than 2 members]  →  .compare-empty                      (§5)
     └─ [2+ members]
         ├─ .compare-strip                                             (§6, comparability facts)
         ├─ .compare-table-wrap  (overflow-x:auto — the escape hatch on a narrow window;
         │    │                    first column stays position:sticky so labels don't scroll away)
         │    └─ .compare-table  (CSS grid, see §3.1)
         │        ├─ column headers row                                (§3.2)
         │        ├─ primary block, 7 rows in 3 visually grouped bands (§3.3)
         │        ├─ .compare-divider                                  (§3.4)
         │        └─ secondary block, 5 rows, muted                    (§3.4)
         ├─ .compare-more-line   ("N more in this group")   (§3.5, only when > 4 members)
         └─ .compare-footer      (static "running cost only" line)     (§7)
```

### 3.1 Grid, not `<table>`

```css
.compare-table{
  display:grid;
  grid-template-columns: 200px repeat(var(--cols), minmax(150px, 1fr));
  row-gap:0; column-gap:0;
  background:var(--surface); border:1px solid var(--border); border-radius:12px;
  overflow:hidden;
}
```

`--cols` is set inline (`style="--cols:2"` etc.) by `data` to the actual column count (2–4) so
the grid never reserves space for a fourth column that doesn't exist. A CSS grid rather than a
literal `<table>` is chosen for the sticky-first-column behavior (`position:sticky; left:0;`
inside a scroll container) and because each cell needs independent flex/column content (a header
cell holds a name, a pill and a date; a body cell holds a number and sometimes a sub-line) — a
grid keeps that without nested tables.

### 3.2 Column headers — the one clickable surface on this view

```html
<button type="button" class="compare-colhead" data-pipeline-id="…">
  <span class="cch-name">Scrum SDLC — crawl</span>
  <span class="analysis-level-pill" data-level="crawl">crawl</span>
  <span class="cch-updated">edited 3 Sep</span>  <!-- §3.2.1, pending confirmation -->
</button>
```

```css
.compare-colhead{
  display:flex; flex-direction:column; align-items:flex-start; gap:4px;
  width:100%; text-align:left; background:var(--surface); border:none;
  border-bottom:2px solid var(--border); padding:12px 14px; cursor:pointer;
  font:inherit; color:inherit;
}
.compare-colhead:hover, .compare-colhead:focus-visible{ background:var(--surface-2); }
.compare-colhead[data-is-reference="true"]{ border-bottom-color:var(--accent); }
.cch-name{ font-weight:700; font-size:.86rem; }
.cch-updated{ font-size:.66rem; color:var(--text-dim); }
```

- Reuses `.analysis-level-pill` verbatim (`AGENTS.md`'s existing token, no new pill style).
- The reference/baseline column's header carries a 2px accent underline instead of the neutral
  border every other column gets — the one place this view is allowed a visual "this is the
  anchor" cue, because §3.3's Δ row needs the reader to already know which column it's measured
  from before they reach row 3. This is structural (which column is the arithmetic reference),
  not a value judgment about which design is best — the vocabulary ban in §8 still holds.
- Click anywhere on the header (not just the name) → `switchPipeline(id)` then `setView('analysis')`
  — the exact two-call sequence a ledger-row jump already performs elsewhere in the app, reused,
  not reinvented.
- Keyboard: it's a real `<button>`, so focus/Enter/Space work with no extra wiring.

**§3.2.1 — `updated` date line, pending Kimmo's confirmation (decision 33 §9 item 2).** Include
the line if he confirms; if not, delete `.cch-updated` and its markup — nothing else in this
layout depends on it, the header simply loses one short muted line. It is `p.updatedAt` rendered
as `"edited {short date}"`, no relative time ("3 days ago"), no color, no staleness comparison
between columns — exactly the "date and nothing more" hal recommended. If two columns share a
date, nothing calls that out; this is a fact line, not a freshness verdict.

### 3.3 Primary block — 7 rows, 3 grouped bands

Row order is decision 33 §2.2's, unchanged. The three bands exist so a reader's eye can separate
"is this cheaper" from "did anyone leave the room" without the table telling them which one
matters more:

```
┌─ band: Ambition & cost ───────────────────────────────────────────┐
│ Level                                                              │
│ This design costs                                                  │
│ Δ vs baseline                                                      │
├─ band: Who's in this process ─────────────────────────────────────┤
│ Human touchpoints                                                  │
│ Handoffs                                                           │
│ Off-flow steps                                                     │
├─ band: Effort ─────────────────────────────────────────────────────┤
│ Active human effort                                                │
└──────────────────────────────────────────────────────────────────┘
```

```css
.compare-row-group{ border-top:1px solid var(--border); }
.compare-row-group:first-child{ border-top:none; }
.compare-row-group-label{
  grid-column:1 / -1; padding:8px 14px 2px; font-size:.63rem; text-transform:uppercase;
  letter-spacing:.07em; color:var(--text-dim); background:var(--surface-2);
}
```

**Why "Who's in this process" gets its own band, and why that is not the same move as summing
touchpoints and handoffs (decision 33 §2.1 binding constraint):** a shared background band and a
shared label group three rows *visually* so a reader reads them as one question asked three ways
— but each row keeps its own label, its own numbers, its own cell, its own column. Nothing is
added across the rows; nothing shares an axis, a bar, or a chip. The band is the same device
`.analysis-stats`' flex row already uses to cluster independent stat cards — proximity without
arithmetic. §5.3's worked example is the test of whether this reads correctly in practice.

**Off-flow steps sits inside the band, immediately under Handoffs, on purpose** (decision 33
§2.2's own note: row 6 is the denominator that keeps row 5 honest). No visual separator between
those two specific rows beyond the normal row border every pair gets — they are meant to be read
as one glance, not two.

**No colour on rows 4–6, ever — not even the Δ row's green/red.** This is the one place this spec
diverges from Analysis's own palette on purpose: coloring a falling handoff count green would be
exactly the "automation removed people" misread decision 33 §2.2 warns against, since a falling
count might mean a step got marked off-flow instead. Rows 4–6 render in `var(--text)`, full stop,
regardless of whether the number went up, down, or is tied across columns. Only row 3 (Δ, a real
cost comparison with an honest sign) gets colour — see §3.3.1.

```css
.compare-cell{ padding:10px 14px; font-size:.86rem; border-top:1px solid var(--border); }
.compare-row-group .compare-cell:first-of-type{ border-top:none; }
.compare-cell-label{
  font-weight:500; color:var(--text-dim); font-size:.78rem;
  position:sticky; left:0; background:var(--surface); z-index:1;
}
.compare-cell .v{ font-family:"IBM Plex Mono", ui-monospace, monospace; font-weight:600; }
.compare-cell .sub{ display:block; font-size:.68rem; color:var(--text-dim); font-weight:400; margin-top:2px; }
```

#### 3.3.1 Row 3, Δ vs baseline — the one row with colour, and the one row that can be entirely absent

```html
<!-- reference column -->
<div class="compare-cell compare-cell-ref"><span class="v">—</span><span class="sub">reference</span></div>

<!-- another column, cheaper -->
<div class="compare-cell delta cheaper">
  <span class="v">−€3,639.88 / sprint</span>
  <span class="sub">−€7,886.40 / mo · −15.8%</span>
</div>

<!-- another column, costlier -->
<div class="compare-cell delta costlier">
  <span class="v">+€820.00 / sprint</span>
</div>
```

```css
.compare-cell.delta.cheaper .v{ color:var(--good); }
.compare-cell.delta.costlier .v{ color:var(--bad); }
.compare-cell-ref .sub{ font-style:italic; }
```

Per decision 33 §3.5, the **whole row is absent** (not rendered with dashes, the row itself does
not appear — table drops from 7 primary rows to 6) in two cases: zero baseline members, or more
than one. In both cases a single line replaces it, placed where the row would have been so the
reader isn't left wondering why row count changed:

```html
<div class="compare-row-note">No baseline in this group — showing what each design costs, with nothing to measure it against.</div>
<!-- or -->
<div class="compare-row-note">This group has more than one baseline-level document, so nothing is picked as the reference.</div>
```

```css
.compare-row-note{
  grid-column:1 / -1; padding:8px 14px; font-size:.76rem; color:var(--text-dim); font-style:italic;
}
```

Same rule from decision 33 §8.1's boundary applies here at group scope, not document scope —
this is the one place §3.5's "no Δ" state is allowed to show, per the task brief's framing of
"if in doubt, treat 'alone in its group' the same as the empty state."

### 3.4 Secondary block — 5 rows, below a divider, muted, always visible

Decision 33 places these "below a divider, for the reader who is already convinced" (§2.3) and
never asks for a collapse/expand control — so none is built. No accordion, no "show more" toggle,
no `<details>`. The divider and a lighter type treatment are the entire demotion:

```css
.compare-divider{
  grid-column:1 / -1; height:1px; background:var(--border); margin:4px 0;
}
.compare-row-group.secondary{ font-size:.92em; }
.compare-row-group.secondary .compare-cell-label{ color:var(--text-dim); font-weight:400; }
.compare-row-group.secondary .compare-cell .v{ font-weight:500; }
```

Row order, unchanged from decision 33 §2.3: Pickups, Seats, Breakeven, Steps by type, Kept human
by decision. No group label header above this block beyond the divider itself — five
heterogeneous rows (a count, a money figure, a sentence, a tally string, a count) don't share one
noun the way the primary bands do, and inventing a label ("More detail"?) would be filler.

Two rows need slightly different cell treatment than a bare number:

- **Breakeven** (`breakevenSentence()`) — the cell holds a full sentence, not a number; it
  doesn't align with other columns' numeric cells and that's fine, it's prose. `font-family`
  reverts to the base sans, not mono.
- **Steps by type** — a short tally string (`"6 human · 6 augmented · 5 tool"`), same mono
  treatment as a number since it's still a fixed-width scan target, wrapped rather than truncated
  (`white-space:normal`) since it's the one cell likely to need two lines.

### 3.5 More than four members

```html
<p class="compare-more-line">4 more in this group: Scrum SDLC — run, Scrum SDLC — crawl (API), …</p>
```

```css
.compare-more-line{ font-size:.76rem; color:var(--text-dim); margin:10px 2px 0; }
```

Names only, not a link, not a picker — decision 33 §3.4 explicitly refuses column
selection/reordering/pinning on this view. The line exists so "why only four, where are the
rest" has an answer on the page itself.

---

## 4. Why this is a table and not a chart, restated for `data`

Decision 33 §3.3 already settles *that* it's a table over small-multiples. One further call that
is mine, not hal's: **no row in the primary block is rendered as a bar or sparkline**, even
though `.ledger-bar` already exists and would be a tempting reuse for, say, the cost row. A bar
implies a shared, comparable scale across the row — which is exactly true for money (all four
columns price the same process) but **not** true for touchpoints/handoffs, where a bar chart
would visually invite exactly the cross-row eyeballing (compare the touchpoints bar's length to
the handoffs bar's length) that §3.3's no-shared-axis rule forbids. Rather than build one row as
a bar and the others as plain numbers — a visual inconsistency a reader has to learn — every
primary-block cell is plain mono text, full stop. Consistency of treatment is itself part of
obeying "never on one axis": there is no axis anywhere on this table.

---

## 5. The empty state — 0 or 1 member in the group

Per decision 33 §3.2: not an error, not a scold, an instruction. Rendered whenever the current
pipeline's group (by normalized `process`) has fewer than two members — including when
`process` itself is unset.

```html
<div class="compare-empty">
  <p><strong>Nothing to compare yet.</strong></p>
  <p class="sub" id="compareEmptyDetail"><!-- variant text, see below --></p>
</div>
```

```css
.compare-empty{
  background:var(--surface); border:1px dashed var(--border); border-radius:12px;
  padding:32px 24px; text-align:center; max-width:480px; margin:40px auto 0;
}
.compare-empty p{ font-size:.88rem; color:var(--text); margin:0 0 6px; }
.compare-empty p.sub{ font-size:.8rem; color:var(--text-dim); line-height:1.5; }
```

Two copy variants, chosen by whether the open pipeline already names a process:

**A — open pipeline has no `process` set:**

> Give this pipeline a **Process** name in the topbar — for example "Scrum SDLC" — and give the
> same name to another pipeline that designs the same process at a different level of ambition.
> Once two documents share a Process name, they'll line up here.

**B — open pipeline has a `process` set, but it's alone in its group:**

> "**{process value}**" has only one document so far. Give another pipeline the same Process name
> — a baseline, or a different crawl/walk/run design of the same thing — and it'll appear here
> next to this one.

Both variants avoid "error"/"warning" framing entirely and name the actual next action. Neither
uses the word "yet" as a scold — it's descriptive ("nothing to compare *yet*" is a fact about
time, not a judgement).

---

## 6. The comparability strip

Above the table, present only when at least one of decision 33 §2.5's four disagreements is
detected across the visible columns:

```html
<div class="compare-strip">
  <p>These variants price people differently: €72/h and €80/h.</p>
</div>
```

```css
.compare-strip{
  background:var(--surface-2); border-radius:8px; padding:10px 14px; margin-bottom:12px;
  font-size:.78rem; color:var(--text); line-height:1.5;
}
.compare-strip p{ margin:0 0 4px; }
.compare-strip p:last-child{ margin-bottom:0; }
```

Deliberately **not** `.analysis-gap-banner`'s amber/gate-colored treatment — that styling is
reserved for "the tool has nothing to compute," a data gap. A rate or `runs` disagreement is not
a gap, it's a fact about the documents, so this strip uses the neutral `--surface-2` panel
(matching `.ledger-bias-note`'s existing "quiet fact, not a warning" treatment) rather than a
warm colour. Currency and `iteration` disagreements affect the whole table's rendering (§2.5's
own rules — no Δ anywhere on a currency mismatch; money rows switch primary unit to per-month on
an iteration mismatch) and are also named here, one line per disagreement type, in the exact
"states the fact" register decision 33 §7 item 6 specifies:

| Disagreement | Line |
|---|---|
| currency | *"These variants use different currencies (€ and $) — no cost comparison is shown."* |
| iteration | *"These variants use different iterations — costs below are shown per month."* |
| rate | *"These variants price people differently: €72/h and €80/h."* |
| runs | *"These variants run at different volumes: 12/sprint and 20/sprint — some of the difference below is workload, not automation."* |

Multiple disagreements stack as multiple `<p>` lines in one strip, not one strip per kind.

---

## 7. The static footer line

Below the table, reusing `.analysis-footer`'s exact box:

```html
<div class="analysis-footer compare-footer">
  <p>This table compares the cost of <strong>running</strong> each design — not the cost of
  building or maintaining the automation it depends on.</p>
</div>
```

No new CSS class needed beyond the existing `.analysis-footer` — `compare-footer` is added only
as a hook if `data` needs to distinguish it in markup, not because it looks different.

---

## 8. Vocabulary — words that must not appear on this view

Per decision 33 §7's closing list, restated here as the binding copy rule for every string this
spec or any future edit adds to Compare: **"better," "best," "recommended," "optimal," "winner,"
"score," "efficiency," "version," "revision."** None of the copy in §5–§7 above uses any of them;
any future addition (a new finding, a new row) is checked against this list before shipping.
"Cheaper" (used once, in §3.3.1's worked colour example) is accepted — it names a specific,
computed, signed money fact, not a verdict about the design as a whole.

---

## 9. Worked example A — the real Scrum baseline + crawl, from decision 33 §5

Every number below is decision 33 §5.2's table, unchanged, rendered through this spec's layout.
Two columns, both `iteration: {sprint, 2 weeks}`, `runs: 12`, `rate: €72/h`, `currency: €` — no
disagreement, so **no comparability strip renders**.

```
┌───────────────────────┬──────────────────────────┬──────────────────────────┐
│                        │ Scrum SDLC — baseline     │ Scrum SDLC — crawl        │  ← .compare-colhead
│                        │ [baseline]                │ [crawl]                   │     (baseline's header
│                        │                            │                            │      carries the accent
│                        │                            │                            │      underline)
├─ AMBITION & COST ──────┼────────────────────────────┼────────────────────────────┤
│ Level                  │ baseline                  │ crawl                      │
│ This design costs      │ €23,040 / sprint           │ €19,400.12 / sprint       │
│                        │ €49,920 / mo               │ €42,033.60 / mo           │
│ Δ vs baseline          │ — (reference)              │ −€3,639.88 / sprint  ▼green│
│                        │                             │ −€7,886.40 / mo · −15.8% │
├─ WHO'S IN THIS PROCESS ┼────────────────────────────┼────────────────────────────┤
│ Human touchpoints      │ 12                          │ 12                        │
│ Handoffs               │ 9                           │ 9                         │
│ Off-flow steps         │ 5                           │ 5                         │
├─ EFFORT ────────────────┼────────────────────────────┼────────────────────────────┤
│ Active human effort    │ 320 person-hrs / sprint     │ 268.1 person-hrs / sprint │
├─ (divider) ─────────────┼────────────────────────────┼────────────────────────────┤
│ Pickups                │ 7                           │ 7                         │
│ Seats                  │ €0.00 / sprint              │ €96.92 / sprint           │
│ Breakeven              │ none                        │ no API price on the       │
│                        │                             │ covered steps             │
│ Steps by type          │ 1 trigger · 12 human ·      │ 1 trigger · 6 human ·     │
│                        │ 5 tool · 1 output           │ 6 augmented · 5 tool ·    │
│                        │                             │ 1 output                  │
│ Kept human by decision │ 0                           │ 1                         │
└────────────────────────┴────────────────────────────┴────────────────────────────┘
```

**The reading this table is built to produce:** a glance at the "Who's in this process" band
shows `12 / 12` and `9 / 9` — flat, twice, in bold mono numerals, un-coloured, directly under a
falling green Δ two rows above. That juxtaposition — cost visibly dropping while the structure
band reads identically top to bottom — is decision 33 §5.3's whole point, arriving as a table
rather than a sentence someone has to trust. Off-flow reading `5 / 5` immediately under Handoffs
confirms the flat handoff count isn't a reclassification artifact — nothing moved between "in the
flow" and "off it" either.

---

## 10. Worked example B — extending to three columns with hal's walk sketch (illustrative only)

Decision 33 §5.4 deliberately stops at structural counts for a hypothetical walk variant,
declining to invent money figures it couldn't defend. That sketch is not a real, buildable
document — no such pipeline exists in the store — so this is **not a feature state the UI needs
to handle**; every real column always has full cost data, because `pipelineTotalsOf()` computes
it live for any pipeline that's actually in the store. This section exists only to show the
layout holds at three columns and that the structure band keeps doing its job as a column is
added:

```
                          baseline        crawl              walk (sketch, not built)
This design costs         €23,040/spr     €19,400.12/spr     (not modeled here)
Δ vs baseline              —              −15.8%             (not modeled here)
Human touchpoints          12             12                 9
Handoffs                   9              9                  7
Off-flow steps             5              5                  5
```

Reading left to right: touchpoints step down only in the third column (12→9), handoffs step down
only in the third column too but by a different amount (9→7), and off-flow stays flat at 5 the
whole way across — which is exactly decision 33 §5.4's finding (*"three touchpoints removed, two
handoffs removed — different threes and twos"*) now visible as three rows a reader can scan
without arithmetic. If `data` or a future document ever populates a real walk variant with actual
cost figures, its Δ and cost cells render exactly like crawl's in §9 — nothing here special-cases
a "sketch" column.

---

## 11. Crawl-safe slice

Everything in this spec is one shippable unit — there is no smaller cut that still answers the
epic's stated goal (*"one workflow, three strategies, three monthly costs and breakevens side by
side"*), since a table missing its Δ row, or its touchpoints/handoffs band, or its breakeven row,
answers a smaller question than the one asked. The slice **is** contingent on decision 33 §8.3's
engine refactor landing first (`pipelineTotalsOf(p)` / `analyzeProcessOf(p)`) — that is `data`'s
sizing problem, not a reason to split this spec.

What ships together:

- The fourth toggle button and `setView()` case (§1).
- The `process` combo input in the topbar, continuous-typing (§2).
- The table: column headers with the one click-to-Analysis interaction, all 7 primary rows in 3
  grouped bands, the Δ row's reference logic and its two group-level exception messages, all 5
  secondary rows below the divider (§3).
- The empty state, both copy variants (§5).
- The comparability strip, all 4 disagreement lines (§6).
- The static footer line (§7).
- The "N more in this group" line (§3.5).

**Genuinely optional, cut cleanly if `data` wants a smaller first pass, each named as its own
line in this spec so removing it needs no re-design:**

- §3.2.1's `updated` date line — pending Kimmo's confirmation (decision 33 §9 item 2) regardless;
  ship without it and add later with zero layout change.
- The reference column's accent-underline header treatment (§3.2) — a plain neutral header still
  works, the reader just has to read the "reference" label in the Δ cell instead of glancing at
  the header first.

**Not optional, because cutting it reintroduces exactly the failure decision 33 exists to
prevent:** the "Who's in this process" band and the no-colour rule on rows 4–6 (§3.3). A version
of this table that colours or bars the touchpoints/handoffs rows the same way it colours the Δ
row is not a smaller version of this spec — it's the mistake decision 33 §2.1 was written to
rule out.

## Smallest shippable slice I recommend

Ship the full table as specified, minus the two genuinely-optional items above (§11). Build and
look at it against worked example A (§9) first — the real Scrum baseline against a real crawl
variant `data` can construct by hand from decision 33 §5.1's table — since that is the concrete
case this whole design was built to make legible, not a hypothetical.
