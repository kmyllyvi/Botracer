# 06 — Pipeline-level subscriptions, one minutes field, currency (crawl-safe)

> Owner: belle · Status: draft · Date: 2026-09-14
> Built from: [`../decisions/08-pipeline-subscriptions.md`](../decisions/08-pipeline-subscriptions.md)
> (hal, binding — cost model, contract, formulas, chip-text table and callout templates are
> **not reopened here**; this spec is layout, states, and copy only, per that doc's own "for
> belle" framing in its §7). Companion to
> [`03-visual-polish.md`](03-visual-polish.md) (cost chip / priciest-highlight infrastructure,
> reused unchanged) and [`04-color-and-controls.md`](04-color-and-controls.md) /
> [`05-type-and-icon-scale.md`](05-type-and-icon-scale.md) (button/type tokens, reused, not
> revisited).
> Audited against `index.html` as of this session: `renderInspector()` (~2237),
> `renderVerdict()` (~2200), `costInputsHtml()`/`costNumRow()`/`costPctRow()` (~1644–1670),
> `nodeBodyHtml()` (~1681), the field-edit listener (~1833), `computeAgentCost()` →
> `renderCostCallout()` (~2090–2321), the static `runsInput`/`rateInput`/`purposeInput` markup
> (~654–675). Confirmed by grep: there is **no existing per-node `sub`/`api` number input**
> anywhere in the file today — `config.sub`/`config.api` are only ever set from the `MODELS`
> table on model-select, never hand-edited on the card. That fact simplifies §3 below: removing
> "nothing priced on the node" is not a subtraction of a visible control, it's a subtraction of
> a *field pair that already didn't exist on the card* (`minutes` + `manualMinutes` merge to one
> field; `sub` was never there to remove).

---

## 0. The hard constraint, stated first (read before the rest)

Per `AGENTS.md`'s node-internals rule and decision 08 §7's closing paragraph: `renderInspector()`
does a full `innerHTML` rebuild of `#agentList` and `#totals` on **every keystroke** in
`runsInput`, `rateInput`, and every per-node cost field, because that's the one converging call
site every continuous-typing listener already hits. Any input placed inside a container that
function rebuilds will lose focus mid-keystroke the moment the user's second character lands.

Three new continuous-typing inputs are added by this spec: the **currency** input, and each
subscription line's **plan / seat price / seats** inputs. All of them must live in containers
that are rebuilt **only on discrete actions** (add line, remove line, pipeline load) — never as
a side effect of typing. Concretely:

- **Currency input**: static markup, a sibling of `runsInput`/`rateInput` in the fixed HTML
  shell (never touched by any `innerHTML` rebuild) — exactly the pattern those two already use.
- **Subscription lines**: their own container (`#subsList`, new), rebuilt by a new
  `renderSubscriptions()` function called only from add-line, remove-line, and pipeline load —
  never from `renderInspector()`. Each line's three inputs get their own `input` listener that
  mutates `pipeline.subscriptions[i]` directly and calls `renderInspector()` **only** — the same
  contract `costNumRow`'s fields and `fieldsSectionHtml`'s `kv-value`/`kv-label` inputs already
  follow (see index.html ~1840, ~1854, ~1861).
- **Live totals that depend on those inputs** (a line's own total, the seat total, money figures
  that use the new currency symbol) are **not** part of that line's own markup rebuild — they're
  patched by `textContent` from a new sibling function, e.g. `updateSubscriptionAmounts()`,
  called at the tail of `renderInspector()` right next to the existing `updateNodeCostChips()`
  call. Same shape as that function: `querySelector`-scoped, `textContent`/class only, never
  `innerHTML`. This is not a new idea, it's the exact 03-visual-polish pattern applied to a
  second family of live numbers.

Everything else in this spec (`#agentList`, `#totals`, the breakeven block, warning states, the
migration note) contains **no inputs**, only computed read-only rows and buttons — those are free
to keep rebuilding via `innerHTML` on every `renderInspector()` call exactly as today, with no
new risk.

---

## 1. Right-panel structure and order

Replacing the current `inspectorBody` flow (`purposeInput` → `runsInput` → `rateInput` →
`savingsSummary` → `costCallout` → `agentList` → `totals` → `tipsList`) with:

1. **Migration note** (§6) — only present, and only ever, for a pipeline that was just upgraded
   this page load. Sits at the very top of `inspectorBody`, above Purpose, because it's about the
   whole document and is transient — it should be the first thing seen and easiest to dismiss,
   not buried under fields someone has to scroll past every time.
2. **Purpose & context** — unchanged.
3. **Runs / month** — unchanged.
4. **Currency** (new) — a one-line row directly above Loaded rate, because the rate label reads
   it (see §2).
5. **Loaded rate** — unchanged position, label now suffixed with the live currency symbol.
6. **Subscriptions** (new) — plan lines, add line, seat total, and the two seat-related warning
   states. Placed here, before the savings block, because seats are a pipeline-level cost input
   the same way runs/rate are — they belong with the other dials, not down in the read-only
   ledger.
7. **Savings summary** (`savingsSummary`, revised formulas, §1 below in this section's detail) —
   manual → design → save, unchanged position.
8. **Priciest-step callout** (`costCallout`) — unchanged position, revised templates (decision
   08 §3, reused verbatim, see §3.4 below).
9. **Steps list** (`agentList`, restructured) — every agent/augmented step, each tagged
   On subscription / API, model, and its API-equivalent figure; augmented rows keep their
   human/AI split.
10. **Model cost & breakeven** (`totals`, restructured) — covered-steps total, API-steps total,
    model cost (= seats + API), and the pipeline breakeven block, replacing the old
    All-subscription / All-API / Current-mix rows.
11. **Touchpoints & tips** — unchanged (`verdictChips`, `tipsList`), tip copy revised (§7).

Panel order in six lines, for the report-back: **migration note → purpose → runs → currency →
rate → subscriptions → savings → callout → steps list → model cost & breakeven → tips.**

### 1.1 Currency row

```html
<div class="currency-row">
  <label for="currencyInput">Currency
    <span class="sub">display symbol only — nothing is converted</span>
  </label>
  <input class="currency-input mono" id="currencyInput" type="text" maxlength="4" value="€"
    aria-label="Currency symbol">
</div>
```

- Reuses `.runs-row`/`.rate-row`'s exact flex layout (label left, input right) — new class
  `.currency-row` is a copy of that rule block, not a new visual language.
- `.currency-input` is a copy of `.rate-input`'s CSS, narrower (`width:48px`) since it holds at
  most 4 characters.
- No validation UI beyond `maxlength="4"` — the deep validation table in decision 08 §1.8
  (`EUR`→`€` normalisation, the "isn't a short display symbol" warning) is an **import-time**
  concern (`validatePipeline()`), not something this hand-typed field needs to replicate. Typing
  garbage here just displays garbade next to every price — that's an acceptable, reversible,
  one-field mistake, not worth a live-validation affordance in a crawl tool.
- **Rate label follows it**: the existing `rate-row` label becomes:
  ```html
  <label for="rateInput">Loaded rate <span id="rateCurrencyUnit" class="mono">€</span>/hr
    <span class="sub">people cost — prices human &amp; by-hand time</span>
  </label>
  ```
  `#rateCurrencyUnit`'s `textContent` is patched (not rebuilt) by the same
  `updateSubscriptionAmounts()` pass whenever the currency input fires, alongside every other
  money figure in the panel.

---

## 2. Subscription lines — layout and editing

```html
<div class="subs-block" id="subsBlock">
  <div class="subs-head">
    <span class="field-label">Subscriptions</span>
    <span class="sub">pipeline-wide seats — never charged per step, whether zero steps use them or ten</span>
  </div>
  <div id="subsList"><!-- renderSubscriptions() rebuilds this; add/remove/load only --></div>
  <button type="button" class="add-field-btn" id="btnAddSubscription">+ Add subscription</button>
  <div class="subs-total-row" id="subsTotalRow">
    <span class="k">Seat total</span><span class="v mono" id="subsTotalAmt">€0/mo</span>
  </div>
  <div class="s-formula mono">Σ seat price × seats</div>
  <div class="panel-warning" id="subsWarning"><!-- one of the two seat warnings, or empty --></div>
</div>
```

**Empty state** (`subsList` empty, no lines yet):
```html
<div class="empty-inspector">No subscriptions yet — every agent and augmented step defaults to API pricing.</div>
```
Reuses the existing `.empty-inspector` class verbatim (already used by the empty `agentList`
state) — same visual language for "nothing here yet" everywhere in the panel.

**One line**, built by `renderSubscriptions()`:

```html
<div class="kv-field subs-line" data-idx="0">
  <div class="kv-row-top">
    <input class="kv-label" data-role="subs-plan" data-idx="0" value="Claude Team" placeholder="Plan name">
    <button class="kv-del" data-role="subs-del" data-idx="0" aria-label="Remove subscription line">×</button>
  </div>
  <div class="subs-line-nums">
    <label class="cost-input"><span>Seat price/mo</span>
      <input class="field-input mono cost-num" type="number" min="0" step="1"
        data-role="subs-seatprice" data-idx="0" value="20"></label>
    <label class="cost-input"><span>Seats</span>
      <input class="field-input mono cost-num" type="number" min="0" step="1"
        data-role="subs-seats" data-idx="0" value="3"></label>
  </div>
  <div class="subs-line-total mono" data-role="subs-line-total">€60/mo</div>
</div>
```

- Reuses `.kv-field`, `.kv-row-top`, `.kv-label`, `.kv-del`, `.cost-input`, `.cost-num` verbatim
  — zero new input styling. New CSS is layout-only: `.subs-line-nums{ display:flex; gap:8px; }`
  and `.subs-line-total{ text-align:right; color:var(--text-dim); font-size:.72rem;
  padding-top:4px; }`.
- **Add**: pushes a new line prefilled per decision 08 §2.4(b) — `plan` = the most common
  covered model's name (or `MODELS[0].name` if none are covered yet), `seatPrice` = that model's
  `sub` value, `seats` = 1. Discrete action: `pushUndo()`, mutate, `renderSubscriptions()` +
  `renderInspector()`, `persist()` — same shape as `add-field-btn`.
- **Edit** (plan text, seat price, seats): each input's own `input` listener mutates
  `pipeline.subscriptions[idx][field]` and calls `renderInspector()` only, per §0. No `pushUndo()`
  on every keystroke (matches existing convention — continuous-typing fields don't push undo
  steps; only discrete add/remove do).
- **Remove**: `pushUndo()`, splice, `renderSubscriptions()` + `renderInspector()`, `persist()`.
- Duplicate plan names: no warning, no dedupe — matches decision 08 §1.8 ("duplicate `plan`
  names are allowed without a warning").

---

## 3. The per-step mode control (node card)

**Nothing changes visually on the card's mode control.** The existing `.mode-toggle` two-button
row (`Subscription` | `API`) — already shipped, already styled by 04 — is the entire control.
Flipping it no longer touches a per-node price anywhere, because there never was a visible
per-node price field to remove (see the header note above): `config.sub`/`config.api` have only
ever been set from the model `<select>`, never hand-typed on the card. So this section is really
about **what the toggle now means and what the chip says**, not a markup change.

### 3.1 Card copy, per state

| Node | Field removed | Field kept |
|---|---|---|
| agent | — (no per-node price field ever existed) | Model select, mode toggle, minutes-by-hand (§4) |
| augmented | — | Model select, mode toggle, human share %, minutes-by-hand |

### 3.2 Node cost chip text (from decision 08 §3, reused verbatim — not renegotiated)

| Node | State | Chip text |
|---|---|---|
| agent | api | `API €0.48/mo` |
| agent | subscription, seats priced | `On subscription` |
| agent | subscription, seats = €0 | `Subscription · unpriced` |
| augmented | api | `€X · 60% human + AI` |
| augmented | subscription, seats priced | `€X · 60% human + seat` |
| augmented | subscription, seats = €0 | `€X · 60% human · no seat` |
| gate | — | `€X/mo` |

**Chip color stays type-fixed, not state-fixed** — a deliberate simplification. The agent chip
keeps its plain (no-modifier) styling and the augmented chip keeps `.chip-augmented` in **every**
state, including "unpriced"/"no seat". The unpriced warning is carried by the **words**
("unpriced", "no seat"), not by swapping the chip to the amber warning color. Reasoning:

- The alarm already has a home — the persistent panel warnings in §5 are the actual "go fix
  this" surface, visible without opening any one node.
- A node whose only job is "human + AI, together" doesn't stop being that when its seat is
  unpriced; recoloring it to a generic warning amber would blur the type signal 03/04 spent real
  effort establishing (§04's whole "type colors only exist inside the canvas" finding).
- Matches Kimmo's stated constraint directly: fewest controls/states that carry the model. No
  new chip-modifier class, no conditional styling logic in `nodeCostChipHtml()` beyond what's
  already there.

If this reads as too quiet once seen live, the escalation path is cheap (swap the modifier
conditionally on the unpriced check) — flagged as a fast follow, not built now.

### 3.3 Card node-tips (per type, revised)

| Node | Tip copy |
|---|---|
| agent | "Subscription or API — see Subscriptions in the panel for seat cost and the pipeline breakeven." |
| augmented | *(unchanged)* "A person and AI share this step. It costs both ways — the model, plus the human share of the by-hand time." |
| tool | *(unchanged)* "Deterministic call — no model cost. Watch rate limits and auth scope instead." |
| gate | "How long this takes by hand. A human actor pays it in the design too, so this step saves nothing." |

### 3.4 Priciest-step highlight and callout (from decision 08 §3, layout unchanged from 03)

The halo (`.node-priciest`, reused verbatim from 03) and `#costCallout` keep their existing
position and mechanism (`findPriciestNode()`, shared, seats excluded from any one node's cost by
construction). Only the sentence templates change, per decision 08 §3 — presented here as final
copy, not re-derived:

- **Gate is priciest:**
  > **{title}** is the priciest step — €{amt}/mo, {pct}% of this design. {minutes} min/run by
  > hand at €{rate}/hr — a human actor saves nothing, so the lever is cutting or shortening this
  > step.
- **Agent is priciest (always API-priced by construction — a subscription agent's node cost is
  €0):**
  > **{title}** is the priciest step — €{amt}/mo, {pct}% of this design. It runs on the API at
  > {runs} runs/mo — the lever is the model's price per run, or moving it onto a subscription
  > seat.
- **Augmented is priciest, human share ≥ model cost:**
  > **{title}** is the priciest step — €{amt}/mo, {pct}% of this design. The lever here is the
  > human share ({pct2}%), not the model.
- **Augmented is priciest, model cost > human share:** falls back to the agent template's second
  sentence.
- **Optional trailing clause**, appended to any of the above when `seatTotal` exceeds the
  priciest step's own cost:
  > Subscriptions (€{seatTotal}/mo) cost more than any single step.

---

## 4. Card fields per type — the merged minutes field

| Type | Fields shown | Label | Hint (small, dim, under the label) |
|---|---|---|---|
| trigger | none | — | — |
| output | none | — | — |
| tool | minutes | **Minutes by hand / run** | "What this step would save if automated." |
| agent | minutes | **Minutes by hand / run** | "What this step would save if automated." |
| augmented | human share %, minutes | **Human share %** / **Minutes by hand / run** | share: *(unchanged)* "Portion of the by-hand time a person still does." · minutes: "The design pays the human share of this." |
| gate | minutes | **Minutes by hand / run** | "The design pays this too — a human actor saves nothing." |

**Removed:** the old "Human min / run" input (`config.minutes`) on gate and augmented, and its
`costNumRow` call — one field per card now, always mapped to `manualMinutes`. `costInputsHtml()`
collapses to:

```js
function costInputsHtml(n){
  if (n.type === "augmented"){
    return costPctRow("Human share %", n.config.humanShare) +
           costNumRow("Minutes by hand / run", "manualMinutes", n.config.manualMinutes);
  }
  if (n.type === "gate" || n.type === "agent" || n.type === "tool"){
    return costNumRow("Minutes by hand / run", "manualMinutes", n.config.manualMinutes);
  }
  return "";
}
```

Markup, listener wiring (`data-field="manualMinutes"`), and the `.cost-input`/`.cost-num`
classes are all unchanged — this is a label/hint text change plus deleting one `costNumRow` call
per type, not a new input pattern.

---

## 5. Warning states (persistent, not dismissible)

Four states, each rendered by a small pure function reused across both its trigger conditions
(import-time and canvas-edit-time), all using one new shared class:

```css
.panel-warning{
  margin-top:8px; padding:7px 9px; border-radius:7px;
  background:var(--type-gate-bg); color:var(--type-gate);
  font-size:.72rem; line-height:1.4;
}
.panel-warning:empty{ display:none; }
```
(Reuses the existing `--type-gate`/`--type-gate-bg` pairing — the file's one "pay attention"
amber, already used for the gate icon and the `chip-warn` chip. No new token.)

| State | Trigger | Placement | Copy |
|---|---|---|---|
| **Unpriced** | ≥1 subscription-mode agent/augmented step, seat total = €0 | `#subsWarning`, inside the Subscriptions block | "N steps are on subscription but your seats cost €0/mo — add a seat price, or switch those steps to API." |
| **Seats cover nothing** | seat total > €0, zero subscription-mode steps | `#subsWarning` (same slot — the two are mutually exclusive) | "Seats cost €{seatTotal}/mo but no step uses them — switch a step to Subscription, or remove the line." |
| **No API price to compare** | ≥1 covered step, but every covered step's `api` = 0 (`breakevenRuns` is `null`) | Inline, replacing the breakeven line in §1 item 10 | "No API price on the covered steps yet — add one to see the breakeven." |
| **Nothing to show** | Zero agent/augmented steps *and* zero subscription lines | Resolved by the two existing empty states (§2's "No subscriptions yet…", the unchanged "No agent-task blocks yet — add one to see model cost comparisons here.") — **no new combined copy needed.** Keeping these independent, rather than writing a third "nothing at all" sentence, is the simpler answer and still tells the truth in each block. |

`#subsWarning` holds at most one of the first two — they're defined as mutually exclusive in
decision 08 (a step is either covered or not, seats are either zero or not), so no stacking logic
is needed, just an if/else.

---

## 6. Migration note

**Placement**: a single dismissible block, first element inside `inspectorBody`, above Purpose
(§1). One instance, shown once per page load, per pipeline that was actually migrated this
session (decision 08 §1.7: "held in memory and not persisted").

```html
<div class="panel-note" id="migrationNote" hidden>
  <div class="panel-note-body mono" id="migrationNoteText"></div>
  <button type="button" class="panel-note-dismiss" id="migrationNoteDismiss" aria-label="Dismiss">×</button>
</div>
```

```css
.panel-note{
  display:flex; align-items:flex-start; gap:8px; margin-bottom:12px;
  padding:10px 11px; border-radius:9px;
  background:var(--surface-2); border:1px solid var(--border);
  font-size:.74rem; color:var(--text-dim); line-height:1.4;
}
.panel-note[hidden]{ display:none; }
.panel-note-body{ flex:1; }
.panel-note-dismiss{
  flex:0 0 auto; width:22px; height:22px; border:none; background:transparent;
  color:var(--text-dim); font-size:1rem; line-height:1; cursor:pointer; border-radius:6px;
}
.panel-note-dismiss:hover{ background:var(--border); color:var(--text); }
```

Deliberately the same neutral tone as `.cost-callout` (`--surface-2`/`--border`, no accent) —
this is information, not an alarm; the amber `.panel-warning` from §5 is reserved for states
that need action.

**Copy** — the exact template from decision 08 §1.6, unchanged (it's already written for a
reader, and it's the one piece of copy in this spec that's substantially hal's, not mine, since
it names specific migrated values):

> Upgraded to gate-and-ledger/v3. Subscriptions: per-step prices moved to pipeline
> `subscriptions` (one seat per model): Claude — Sonnet-class €20 × 1. Subscription cost was
> €40/mo (charged on every step), now €20/mo — set `seats` to match who uses them. Minutes: one
> by-hand field per step now. "Finance lead approves" kept 3 min by hand, dropped 2 design min
> (design +€110/mo). "Intent captured" (trigger) dropped 5 by-hand min (baseline −€250/mo).

Only the clauses that actually apply to this pipeline are included (decision 08 §1.6: the
subscription sentence only if a line was derived; a minutes clause only for a value that actually
changed a number). If nothing changed for a given pipeline (all `minutes` already equalled
`manualMinutes`, no `sub` present), the marker still flips (so it isn't re-checked every load) but
**no note is shown** — an empty note would just be noise confirming nothing happened.

**Dismissal**: click `×` → `migrationNote.hidden = true`. In-memory only, per decision 08's own
rule — it does **not** persist a "seen" flag to `localStorage` or the pipeline document (that
would be onboarding-style state, which `AGENTS.md` rules out). Switching pipelines and back, or
reloading the page, does not need to re-show a note for a pipeline already migrated in an earlier
session — the note is tied to *this page load's* migration event, not to the pipeline forever
carrying a "you should know" flag.

---

## 7. Microcopy — everything in one place

For quick reference / copy-paste, everything new or changed, gathered from the sections above:

**Labels**
- "Currency" / sub: "display symbol only — nothing is converted"
- "Loaded rate {¤}/hr" (unchanged label text, live symbol)
- "Subscriptions" / sub: "pipeline-wide seats — never charged per step, whether zero steps use them or ten"
- "Seat price/mo", "Seats", "Seat total"
- "Minutes by hand / run" (replaces "Human min / run" and "By hand: min / run")
- "+ Add subscription"

**Hints (per type, under the minutes field)**
- tool, agent: "What this step would save if automated."
- augmented: "The design pays the human share of this."
- gate: "The design pays this too — a human actor saves nothing."

**Empty states**
- Subscriptions: "No subscriptions yet — every agent and augmented step defaults to API pricing."
- Steps list (unchanged): "No agent-task blocks yet — add one to see model cost comparisons here."

**Formula lines**
- "Σ seat price × seats" (subscriptions block)
- "Σ by-hand min × runs × {¤}rate/hr" (manual today — unchanged)
- "seats + Σ API steps + gate & augmented by-hand time" (this design — replaces "Σ agent +
  augmented + human-actor cost, per step")
- "manual − design" (you save — unchanged)

**Warnings**
- "N steps are on subscription but your seats cost {¤}0/mo — add a seat price, or switch those
  steps to API."
- "Seats cost {¤}{X}/mo but no step uses them — switch a step to Subscription, or remove the
  line."
- "No API price on the covered steps yet — add one to see the breakeven."

**Chips** — table in §3.2, reused verbatim from decision 08.

**Callouts** — templates in §3.4, reused verbatim from decision 08.

**Migration note** — template in §6, reused verbatim from decision 08.

**Node tips** — table in §3.3.

**Sidebar tips (`tipsList`)** — the agent and gate lines change:
- agent: "Seats pay off above the pipeline breakeven; unattended or spiky volume usually belongs
  on the API." (replaces "subscription wins at steady, predictable volume…")
- gate: *(unchanged)* "Give it a task description and a typical role — an unowned step is where
  delivery quietly stalls."
- augmented, tool, trigger, output: unchanged.

---

## 8. The "steps list" and "model cost & breakeven" blocks — layout detail

Kept as `#agentList` / `#totals` (same ids, same rebuild-on-every-`renderInspector()` behavior —
neither contains an input, so §0's constraint doesn't apply here; this is pure content
restructuring).

**`#agentList`**, one `.agent-row` per agent/augmented node (unchanged wrapper class), new
content:

```html
<div class="agent-row">
  <div class="agent-row-top">
    <span class="agent-row-title">Draft LinkedIn post</span>
    <span class="v-chip">On subscription</span>  <!-- or: <span class="v-chip">API</span> -->
  </div>
  <div class="agent-row-model">Claude — Sonnet-class</div>
  <div class="breakeven">If on the API: €15/mo</div>  <!-- covered steps only; API steps show nothing here, their cost IS the row -->
  <!-- augmented only, unchanged from today: -->
  <div class="agent-row-split mono">↳ human 20% — €X</div>
  <div class="agent-row-split mono">↳ AI — on subscription</div>  <!-- or "↳ AI — €Y" for API mode -->
</div>
```

- The mode pill reuses `.v-chip` verbatim (already exists, already themed) — no new pill class.
- For an **API-mode** row, the "if on the API" line is dropped entirely (that number *is* the
  step's actual cost, redundant to restate) — instead show `<div class="breakeven">€{api×runs}/mo</div>`.
- This replaces the old per-node `.cost-compare` two-box (Subscription vs. API side by side) and
  its own per-node breakeven line — both retired per decision 08 (no per-node breakeven anymore).

**`#totals`**:

```html
<div class="totals-row"><span class="k">Covered steps</span><span class="v mono">3 · €120/mo if on the API</span></div>
<div class="totals-row"><span class="k">API steps</span><span class="v mono">2 · €8/mo</span></div>
<div class="totals-row grand"><span class="k">Model cost</span><span class="v mono">€68/mo</span></div>
<div class="s-formula mono">seats + Σ API steps</div>
<div class="breakeven-block" id="breakevenBlock">
  <div class="s-row"><span class="s-k">Pipeline breakeven</span></div>
  <div>Seats save €60/mo vs. running those steps on the API — breakeven at 1,000 runs/mo, you're at 2,000.</div>
  <div class="s-formula mono">seatDelta = coveredApiTotal − seatTotal · breakevenRuns = ceil(seatTotal / coveredApiPerRun)</div>
</div>
```

- "Model cost" replaces "Current mix" as the grand total row — it's `seatTotal + apiTotal`,
  matches decision 08 §7 item 6 exactly.
- The breakeven sentence template picks the cheaper side and states the delta in the same
  sentence, per decision 08 §7 item 7 ("which is cheaper, by how much, breakeven runs vs current
  runs"):
  - Seats cheaper: "Seats save {¤}{delta}/mo vs. running those steps on the API — breakeven at
    {breakevenRuns} runs/mo, you're at {runs}."
  - API cheaper: "Seats cost {¤}{|delta|}/mo more than the API would at your current volume —
    breakeven at {breakevenRuns} runs/mo, you're at {runs}."
  - No covered steps or seatTotal = 0: `#breakevenBlock` is empty (`:empty{display:none}`,
    matching the `.savings-block`/`.cost-callout` convention already in the file) — the §5
    warnings already cover *why* nothing shows here.
  - `breakevenRuns === null`: shows the §5 "no API price to compare" line in place of the
    sentence, formula line omitted.
- `designIfAllApi` (decision 08 §2.2, marked optional) — **not included** in this spec. It's a
  third number next to an already dense block, and nothing in the "must show" list (decision 08
  §7) requires it. Cut per Kimmo's simplicity steer; can be added as a `.s-formula`-style
  footnote later if he asks for it.

---

## 9. Crawl scope vs. deferred

**Crawl (this spec, data builds all of it):**
- Currency row + live-patched rate-label unit.
- Subscriptions block: lines, add/edit/remove, empty state, seat total, the two seat warnings.
- Node card: merged minutes field + hints (§4), unchanged mode toggle, revised chip text (§3.2,
  reusing existing chip classes, no new modifier logic).
- Priciest callout + node-tip copy revisions (§3.3, §3.4).
- Steps list + model cost + breakeven block restructuring (§8).
- Migration note (§6): static markup, one render call, session-only dismiss.
- Every microcopy string in §7.

**Deferred (named in decision 08 §9, not designed here because they're not shippable in crawl):**
- Per-line breakeven / line linking (`config.plan` reference) — the panel's "covered steps"
  list already names each step's model, which is decision 08's stated mitigation; no UI for an
  explicit link is designed.
- Seat-capacity/utilisation modelling — nothing in this spec implies a seat can "run out"; the
  breakeven sentence explicitly only ever says "cheaper," never "sufficient," matching decision
  08 §8 objection 1.
- `designIfAllApi` optional readout (§8, cut above).
- Any richer validation UI on the currency input beyond `maxlength="4"`.
- A cross-pipeline subscription registry, annual billing, seat minimums, line notes — all
  decision 08 §9 items, none touched here.

**If `data` wants to split delivery, build in this order** (smallest coherent slice first):
1. **Currency + rate-label unit** — trivial, static, unlocks the display symbol everywhere else.
2. **Minutes-field merge on cards** (§4) — smallest visible change, no new containers, matches
   the existing `costNumRow` pattern exactly.
3. **Subscriptions block** (§2) — the one genuinely new interaction (add/edit/remove line), and
   the piece the hard constraint in §0 is about; get `renderSubscriptions()` +
   `updateSubscriptionAmounts()` right here before building anything that depends on
   `subscriptions` existing.
4. **Steps list + model cost + breakeven restructuring** (§8) — depends on 1–3 being in place
   (needs `seatTotal`, `currency`, per-node `mode`).
5. **Chip text, node-tips, callout template updates** (§3) — cosmetic-only once the engine
   changes underneath are in; can ship last without blocking anything.
6. **Migration note** (§6) — depends on `data`'s migration function existing; wire the UI once
   that lands, it's the smallest piece here.

---

## Report back

- **File**: `docs/design/ux/06-pipeline-subscriptions.md` (this file). No HTML mockup — the
  layout reuses so many existing classes verbatim (`.kv-field`, `.cost-input`, `.v-chip`,
  `.agent-row`, `.savings-block`, `.empty-inspector`) that a static mockup would mostly be a
  screenshot of index.html with different text; not worth the build time versus this markup-level
  spec.
- **Panel order** (six lines): migration note → purpose → runs → **currency** → rate →
  **subscriptions** → savings summary → priciest callout → steps list → **model cost &
  breakeven** → touchpoints & tips.
- **Node-card mode control**: unchanged markup and CSS — the `.mode-toggle` Subscription/API
  toggle already shipped is the entire control. What changes is meaning (flipping it no longer
  implies a per-node price) and the chip text next to it (§3.2, from decision 08, chip *color*
  deliberately left type-fixed rather than state-fixed, to keep the type-color system 03/04 built
  intact and avoid a new conditional-class branch — flagged as a simplification choice, not an
  oversight).
- **Turned out awkward, flagging for Kimmo/hal**:
  1. **Where "seat total" formula lives is genuinely dual-purpose** — it's both "how the
     Subscriptions block sums itself" (§2) and half of "Model cost" (§8's `seatTotal + apiTotal`).
     I placed the raw seat total inside the Subscriptions block (where the lines are) and only
     *reference* it in the Model cost row rather than re-deriving it — worth Kimmo/hal confirming
     that's not confusing to read as two different numbers at a glance, since they're rendered in
     two different panel sections a scroll apart.
  2. **The unpriced/no-seat states deliberately don't recolor the node chip** (§3.2) — this is a
     real simplification call I made under the "fewest controls" steer, not something decision 08
     mandated either way. If Kimmo wants the warning visible *on the canvas* without opening the
     panel, that's a one-line escalation (swap the modifier class conditionally) but it's a call
     for him, not something I want to bake in silently.
  3. **`designIfAllApi` cut entirely** (§8) — decision 08 marks it "optional" and the "must show"
     list doesn't require it; I dropped it for panel density. If hal's pipelines work
     leans on that number for comparing variants, it may need to come back as a formula-line
     footnote — flagging rather than silently deciding it's gone for good.
