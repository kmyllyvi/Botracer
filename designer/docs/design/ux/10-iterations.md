# 10 — Iterations and people (BL-006)

> Owner: belle · Status: draft · Date: 2026-09-15
> Built from: [`../decisions/16-iterations.md`](../decisions/16-iterations.md) (hal, binding —
> contract, validation, formulas and breakeven rule are **not reopened here**; this spec answers
> that doc's §7.3 questions and is layout/states/copy only, exactly per its own framing) and
> `backlog.md`'s BL-006 entry (Kimmo's decisions: money leads per iteration with a per-month
> secondary, the key is `iteration`, people is in scope, the UI word stays "runs").
> Companion to [`06-pipeline-subscriptions.md`](06-pipeline-subscriptions.md) (inspector layout
> this spec inserts into, subscriptions block this spec extends, the continuous-typing contract
> this spec inherits) and [`09-collapsed-node-cards.md`](09-collapsed-node-cards.md) (the pill
> row this spec adds two tags to — no card-shape or collapse-mechanism changes here).
> No mockup file. Every new surface reuses an existing class family verbatim
> (`.cost-input`/`.cost-num`, `.tag-pill`, `.s-formula`, `.panel-warning`, `.v-block`/`.u`,
> `.analysis-stat`) — same call as `06` made for the same reason: a static mockup would mostly be
> a screenshot of `index.html` with different numbers, not worth the build time over this
> markup-level spec. If `data` wants one while building, the worked example in decision 16 §8.1
> (the Scrum pipeline) is the right fixture to build it against.
> **Corrected 2026-09-16** against decision 16 §12's own "docs to reconcile" list, after hal found
> this spec had drifted from what shipped in `index.html`. Five fixes, itemized where each lands
> below: (1) the `comparison-only` breakeven copy no longer claims "every covered step has its own
> count" (§7.2, §7.4); (2) the card "times" input, the card "people" input, and the iteration
> "weeks" input all use `step="any"`, not `step="1"`/`step="0.5"` (§1, §5.2); (3) the "people"
> input's round-up-on-commit behaviour and its live "priced as N" hint are now documented (§5.2);
> (4) `fmtSeats()` has four standalone call sites, not three — the priciest-step callout is the
> fourth (§8); (5) §14's "identical to today's build" claim is narrowed to "numerically identical,
> not pixel-identical" (§14). The build followed decision 16, not this spec's earlier text, so
> these fixes make this document match what shipped — they are not new design.

---

## 0. The hard constraint, restated for this spec's four new continuous-typing inputs

Per `AGENTS.md`'s node-internals rule and decision 16 §1.4: **all four** new continuous-typing
inputs — iteration name, iteration weeks, a card's "times / {unit}", a card's "people" — mutate
state directly in their own `input` listener and never call `renderNodes()`. The two iteration
inputs live in the same static, never-rebuilt markup shell as `#runsInput`/`#currencyInput`
(§1). The two card inputs live inside `.node-body` exactly like `manualMinutes`/`humanSharePct`
today — mutate `n.config`, call `renderInspector()` only, and let `updateNodeCostChips()` patch
the live-reading surfaces (chip text, pills, verdict, callout) the same way it already does for
every other cost-driving field. No new container, no new patch function is needed beyond what
`06` already built for currency/subscriptions — this spec's job is which existing patch surfaces
also need to read `iteration`/`perIteration`/`people` now, not new plumbing.

---

## 1. Where iteration lives, and the "runs" relabel (answers Q1)

**Placement: directly under Purpose, above Runs.** Decision 16 §1.1 puts `iteration` before
`runs` in the JSON "because it defines the unit of runs" — the UI should read in the same order:
name the period before showing a count that's *of* that period.

```html
<div class="iteration-row">
  <label for="iterationNameInput">Iteration
    <span class="sub">the period your team plans and counts work in — leave blank for a calendar month</span>
  </label>
  <div class="iteration-inputs">
    <input class="field-input mono" id="iterationNameInput" type="text" placeholder="month"
      maxlength="24" aria-label="Iteration name, e.g. sprint">
    <input class="field-input mono iteration-weeks" id="iterationWeeksInput" type="number"
      min="0" step="any" placeholder="—" aria-label="Iteration length in weeks">
    <span class="iteration-weeks-unit sub">weeks</span>
  </div>
</div>
<div class="runs-row">
  <label for="runsInput">Runs / <span id="runsUnitLabel" class="mono">month</span>
    <span class="sub">default times per <span id="runsUnitLabel2" class="mono">month</span> for every step, unless a step says otherwise</span>
  </label>
  <input class="runs-input mono" id="runsInput" type="number" min="0" step="10" value="500">
</div>
```

- `.iteration-row` is a copy of `.currency-row`'s layout rule (label left, controls right); new
  CSS is `.iteration-inputs{ display:flex; gap:6px; align-items:center; }` and
  `.iteration-weeks{ width:56px; }` — no new visual language, same input styling as every other
  `.field-input`/`.runs-input` in the panel.
- **`iterationWeeksInput` uses `step="any"`, not a fixed step.** Decision 16 §1.1 allows
  fractional weeks (`0.2` for a working day, `13` for a quarter); a numeric `step` narrower than
  that would flag a valid, in-contract value as `:invalid` in the browser. This mirrors the same
  fix on the card "times"/"people" inputs in §5.2.
- **Runs row label and sub-copy both carry the live unit** (`#runsUnitLabel`,
  `#runsUnitLabel2`) — this is the entire answer to "how runs is relabelled". Both spans are
  `textContent`-patched, never rebuilt, from the same tail-of-`renderInspector()` pass that
  already patches `#rateCurrencyUnit` (`06` §1.1) — one more line in that existing function, not
  a new one.
- **No placeholder text on the weeks input beyond "—"** (an em dash, not "4" or any numeric
  hint) — a placeholder that looked like a real default would read as "type this in", and there
  is no meaningful default weeks value the way there is for currency (`"€"`) or runs (`500`).
- The name input's placeholder is **`"month"`**, matching the fallback unit exactly, so an
  unfocused, empty iteration name visually previews what happens if you stop here.

---

## 2. Half-typed iteration state (answers Q2)

Two fields, three real states, each with its own visible treatment — none of them look like an
error, because none of them are:

| State | Fields | Runs unit shows | Extra copy |
|---|---|---|---|
| **No iteration** (default) | both blank | `month` | none — this is the ordinary, expected state for every pipeline that doesn't need one |
| **Half-typed** | exactly one of name/weeks filled, the other blank or invalid | `month` (live fallback, per decision 16 §1.3) | one small `.sub`-styled line under the iteration row: **"Needs both a name and a length in weeks to apply — using month for now."** |
| **Valid** | both filled, weeks > 0 | the typed name, e.g. `sprint` | none — the relabelled Runs row *is* the confirmation |

The half-typed note reuses `.sub`'s existing dim gray styling (the same class already used for
every field hint in this panel) — **not** `.panel-warning`'s amber background. This is a
deliberate contrast with the subscription warnings in `06` §5: those name a state that costs
money silently (unpriced seats). A half-typed iteration costs nothing — it just hasn't taken
effect yet — so it gets the panel's quietest register, not its loudest. The note appears and
disappears live as the two inputs are typed into (patched by the same tail-of-`renderInspector()`
pass as the unit labels, never its own rebuild), and it's gone the instant both fields are valid
or both are empty again.

---

## 3. Where the per-month secondary figure appears (answers Q3)

**Two places, both already named by decision 16 §7.1 item 3 — nowhere else.** Everything else
(top "Est. cost" chip, node cost chips and pills, inspector agent rows, formula lines) shows the
per-iteration figure only.

**a. Verdict bar** (`#verdictMoney`), each of the three blocks gains a muted secondary line under
the existing amount, present **only when an iteration is set**:

```html
<div class="v-block">
  <div class="v-cap">Manual today</div>
  <div class="v-amt strike mono">€6,000<span class="u">/sprint</span></div>
  <div class="v-amt-secondary mono">€13,000/mo</div>
</div>
```

```css
.v-amt-secondary{ font-size:.68rem; color:var(--text-dim); font-weight:400; margin-top:1px; }
```

Same treatment on "This design" and "You save". No iteration present → `.v-amt-secondary` is
never rendered (not rendered-empty, simply omitted — no `:empty` CSS needed, the string branch
just doesn't run), so a no-iteration pipeline's verdict bar is pixel-identical to today's.

**b. Analysis header money line** (`analysisHeaderHtml()`), same pattern, appended in parentheses
after the existing per-iteration line, one register down:

```html
<div class="analysis-money mono">€6,000 → €3,974 → €2,026/sprint <span class="pct">(34% saved)</span></div>
<div class="analysis-money-secondary mono">€13,000 → €8,610 → €4,390/mo</div>
```

**Nowhere else, on purpose:** the top "Est. cost" chip is one number in the topbar with no room
for a second line without either wrapping or shrinking the primary figure below legibility — and
it's the number a first-glance reader (the goaheadand.dev 30-second constraint) needs least
ambiguous, so it stays single-figure, per-iteration, exactly as the primary verdict-bar number.
Node chips and pills stay single-figure for the same reason at smaller scale — a pill that reads
"€1,800/sprint (€3,900/mo)" defeats the whole point of a pill. If Kimmo wants the per-month
figure more discoverable later, the node's own inspector-adjacent hover (not built yet) is the
right escalation, not the canvas.

---

## 4. Adding an iteration to a pipeline whose `runs` was per month (answers Q4)

**Nothing automatic. No offer to convert, no modal, no silent note that outlives the session.**
The engine never converts (decision 16 §1.1: "no conversion ever happens to `runs`" is explicit
and load-bearing), and any UI offer to convert on the author's behalf would be a second place that
claims to know what `runs` meant before — a claim the engine itself refuses to make.

What the UI *does* do, and it's small: the **half-typed note's slot** (§2) is reused, once, the
instant an iteration goes from absent to fully valid (both fields typed, weeks > 0) in the same
session, replacing the half-typed copy with a one-line, dismissible-by-editing (not by a button)
note in the same `.sub` register:

> "Runs now means per sprint, not per month — check the value if it was set for a month."

This is **read from state, not stored** — it shows only while `iteration` is valid and only until
the author edits `runsInput` themselves (any keystroke there clears it) or navigates away and
back (session-only, same non-persistence rule as the migration note in `06` §6 — it is not a
`localStorage` flag and not part of the document). It's advisory text next to a field the author
already owns, not a decision made for them.

---

## 5. Card layout: "times / {unit}" and "people" (answers Q5)

### 5.1 Which types get which input

| Type | "times / {unit}" | "people" |
|---|---|---|
| trigger, output | no (carries no count at all) | no |
| agent, tool | yes | no |
| gate, augmented | yes | yes |

### 5.2 Expanded card layout, by type

Both new inputs join `costInputsHtml()`'s existing return per type, **after** the type's own
minutes/share rows (money-shaped inputs first, frequency/headcount second — matches the existing
top-to-bottom reading order: what it costs, then how it's paid, then how often).

A step inherits the pipeline's `runs` unless it sets its own `config.perIteration` (`hasOwnCount()`
/ `stepCount()`, decision 16 §1.3) — the "times / {unit}" input is how that override is set, per
type, and it is never required.

**Agent, Tool** (one new row):
```html
<label class="cost-input cost-input-count">
  <span>Times / sprint <span class="cost-hint">blank = same as runs (15)</span></span>
  <input class="field-input mono cost-num" type="number" min="0" step="any"
    data-field="perIteration" placeholder="15">
</label>
```

**Gate, Augmented** (one new two-column row, reusing `06`'s `.subs-line-nums` flex pattern):
```html
<div class="step-count-row">
  <label class="cost-input">
    <span>People <span class="cost-hint" data-role="people-hint"></span></span>
    <input class="field-input mono cost-num" type="number" min="1" step="any"
      data-field="people" placeholder="1">
  </label>
  <label class="cost-input cost-input-count">
    <span>Times / sprint <span class="cost-hint">blank = same as runs (15)</span></span>
    <input class="field-input mono cost-num" type="number" min="0" step="any"
      data-field="perIteration" placeholder="15">
  </label>
</div>
```
```css
.step-count-row{ display:flex; gap:8px; }
.step-count-row .cost-input{ flex:1; }
```

- **Both `perIteration` and `people` use `step="any"`, not `step="1"`.** `perIteration` allows
  fractions (`0.5` = every other iteration, decision 16 §1.2); a whole-number `step` would flag
  that valid value as `:invalid`. `people` is stored as a whole number, but the *input* itself
  must still accept a typed fraction (`2.5`) so it can be rounded up and shown as such (next
  bullet) — a `step="1"` would block the fraction from ever being typed or read in the first
  place.
- **The placeholder is the live inherited value** (`runs`, and the literal unit name inline in
  the label — both read from state, patched the same way `#runsUnitLabel` is): this *is* the
  entire answer to "how does an override vs. an inherited value read." An input showing dimmed
  placeholder text `15` next to a label that already says `sprint` reads as "this step happens 15
  times a sprint unless you say otherwise" without a single extra word of copy.
- **A typed value overriding the inherited one** just looks like every other filled `.cost-num`
  input on the card — full-color text, no badge, no "(override)" label. The placeholder-vs-value
  contrast *is* the override signal; adding a second one would be redundant with what the browser
  already renders for free.
- **Clearing back to inherit**: select-all-and-delete (or backspace to empty). The input's `input`
  listener treats an empty string as "delete `config.perIteration`" exactly like `06`'s optional
  fields — the placeholder reappears the instant the field is empty, live, no page reload needed.
- **`0` vs. blank**: typing a literal `0` shows the digit `0` in full-color input text; leaving it
  blank shows the dimmed placeholder. These are visually distinct **without any new CSS** — it's
  the browser's native placeholder-vs-value rendering, the same distinction every other optional
  numeric field in this file already relies on (`06`'s seat-price fields use the identical
  mechanism for "unset"). No extra styling, no extra copy needed for this to read correctly.
- **People's placeholder is always literally `1`** (not a live-computed value — decision 16 §1.2:
  absent always means exactly 1, it isn't inherited from anywhere else), so it needs no live-patch
  wiring at all, unlike the times field's placeholder.
- **A fractional `people` value rounds up on commit, visibly.** Typing `2.5` stores `3`
  (`Math.ceil`, decision 16 §1.2/§1.3/§1.4 — the same direction-safe rule `seats` already uses, so
  a fraction can never make a design read cheaper than it is). The typed text in the input is
  **never rewritten mid-keystroke**; instead, a small `"priced as 3"` hint
  (`.cost-hint`, `data-role="people-hint"`, shown in the People label next to the field) is patched
  live from the input's own `input` listener — the same "mutate + patch, never re-render" pattern
  as every other continuous-typing field here (§0). The hint is present only while the typed value
  is a genuine fraction; a whole number or an empty field shows no hint. The same rounding applies
  on import, with a one-line warning ("2.5 people read as 3.", decision 16 §2 H4) — the live hint
  is the on-canvas echo of that same rule, so typing and pasting agree.
- **Minutes label, once `people` exists on the card** (answers Q11): gate and augmented's existing
  "Minutes by hand / run" label becomes **"Minutes by hand / person, each time"** — always, not
  conditionally on `people` being set, because decision 16 §1.2 makes every gate/augmented minute
  figure per-person by construction the moment BL-006 ships (default people = 1 is still "per
  person," it's just one person). Agent and tool's minutes label becomes **"Minutes by hand, each
  time"** (drop "/ run" — "run" is now ambiguous once a step can have its own cadence — and add a
  hint clause for the asymmetry decision 16 §1.2/§10.1 flags as its sharpest open point):
  `costNumRow`'s hint for agent/tool becomes: *"Combined by-hand time of everyone involved, each
  time it happens — there's no separate people field on this step."* That last clause is the one
  piece of copy this spec adds specifically to make the asymmetry legible on the card itself,
  not just in the legend (decision 16 §11 item 3 flags this as the sharpest self-challenge; this
  sentence is the UI's honest acknowledgment of it, not a fix for it).

### 5.3 Collapsed pill echo

**Two new pills, added to `pcardTagsHtml()`'s output, only when the underlying fact is set** —
same "pills are only for facts that exist" rule decision 15 already established (§3-revised-b):

| Pill | Shows when | Text | Class |
|---|---|---|---|
| Count | `config.perIteration` is a stored number (including `0`) | `×{n} / {unit}` e.g. `×10 / sprint` | `.tag-pill.tag-count` |
| People | `config.people` is stored (i.e. > 1 — 1 is never stored, decision 16 §1.2) | `{n} people` e.g. `6 people` | `.tag-pill.tag-people` |

Both are neutral-styled (`.tag-pill`, no color modifier) — same reasoning as the cost pill in
decision 15 §3-revised-b: this is a fact, not a warning, and stage stays the only tag that keeps
its own color. **Order in the pill row**: Stage → Cost → Count → People → Must-stay-human — cost
leads (money-first, same "money leads" rule as everywhere else in this spec), frequency and
headcount follow it since they're inputs *to* that money figure, must-stay-human stays last as
the one true flag among descriptive facts.

`×0 / sprint` is a real, intentional pill (a step with `perIteration: 0` doesn't happen this
iteration but the author said so on purpose, decision 16 §6/§2 P4) — it renders exactly like any
other count pill, no special color, no strike-through. The **cost pill for that same step already
reads `€0`** via the existing chip-text logic, so the two pills together already tell the whole
story without a third "doesn't happen" flag.

---

## 6. Subscriptions block: per-iteration conversion (answers Q6)

**Yes, shown — only when an iteration is set**, as a secondary line under the existing monthly
seat total, matching the verdict bar's secondary-figure register (§3):

```html
<div class="subs-total-row" id="subsTotalRow">
  <span class="k">Seat total</span><span class="v mono" id="subsTotalAmt">€30/mo</span>
</div>
<div class="subs-total-secondary mono" id="subsTotalSecondary">≈ €13.85 / sprint</div>
<div class="s-formula mono">Σ seat price × seats · ÷ (52/12 ÷ weeks) for the per-sprint figure</div>
```

```css
.subs-total-secondary{ font-size:.72rem; color:var(--text-dim); text-align:right; margin-top:1px; }
```

The **`≈`** is deliberate and required here (decision 16 §7.1 item 8, recommended, adopted): this
is the one figure in the whole panel that's a genuine amortisation — nobody's invoice says
"€13.85" — and the seat price entered above it (§7's monthly figure) stays the real, unrounded
bill. See §8 for the specific rounding rule this figure needs (it's the one place in the app that
needs 2 decimals, everywhere else keeps whole units).

`#subsTotalSecondary` is patched the same way `#subsTotalAmt` already is
(`updateSubscriptionAmounts()`, `06` §0) — no new render path, one more line in an existing
function. Absent entirely (not rendered-empty) when there's no iteration, same omission rule as
§3.

---

## 7. Breakeven copy, all four kinds (answers Q7 + the "from N" decision)

### 7.1 The always-shown comparison line

Every kind except `none` opens with the same comparison sentence, unit-aware, built from
`coveredApiTotal` and `seatsPerIteration`:

> "Seats {¤}{seatsPerIteration} / {unit} vs {¤}{coveredApiTotal} / {unit} if the covered steps
> were paid per API call, at their current counts — {cheaper side} by {¤}{|seatDelta|}."

`{cheaper side}` is `"seats cheaper"` when `seatDelta ≥ 0`, `"the API cheaper"` when
`seatDelta < 0`. This one sentence covers "which side is cheaper and by how much" for every kind
below — the kind only changes what, if anything, follows it.

### 7.2 Per-kind trailing sentence

| Kind | Trailing sentence |
|---|---|
| `threshold` | **"Seats pay off from {breakevenRuns} runs / {unit} — you're at {runs}."** |
| `any-volume` | "Seats are cheaper at any number of runs / {unit}." |
| `comparison-only` | "No threshold to show — nothing here scales with runs." |
| `no-api-price` | *(replaces the whole block, comparison line included — there's nothing to compare yet)* "No API price on the covered steps yet to compare." |
| `none` | *(existing states, unchanged — either "seats cover nothing" or "unpriced," both already specified in `06` §5)* |

**`comparison-only`'s wording deliberately doesn't name "own count".** The kind fires in two
different cases (decision 16 §3.4's edge-case table): no covered step inherits `runs` (every one
has its own `perIteration`) — **or** — inheriting covered steps exist, but all of them have
`api = 0`, so `inheritingCoveredApiPerRun` is 0 either way. A sentence that says "every covered
step has its own count" is only true of the first case; in the second, some steps genuinely
inherit `runs`, they just have no API price to scale. "Nothing here scales with runs" is true of
both, so it's the one sentence this trailing copy uses for the whole kind (matches the shipped
`breakevenSentence()`, decision 16 §12 correction 1).

**"From N", not "above N"** — adopted verbatim, per hal's own flagged correction (decision 16
§11 item 2, and Kimmo's note): at `N = breakevenRuns` seats are already no dearer (decision 16
§3.4's own worked check, §8.1), so "above 23" would exclude the exact run count where the two
sides tie. "From 23" is both correct and reads naturally next to "you're at 15."

### 7.3 Which covered steps are fixed vs. inheriting

The threshold only depends on the inheriting steps (decision 16 §3.4), so the breakeven block
gets one more line — plain text, not a new visual component, styled `.sub` like every other
descriptive line in this block — listing which covered steps counted which way:

```html
<div class="breakeven-covered sub">Covered: Summarise blockers ×10/sprint (fixed) · Implement story (scales with runs, 15/sprint)</div>
```

Built as `covered.map(c => c.title + (c.ownCount ? " ×"+c.count+"/"+unit+" (fixed)" : " (scales with runs, "+c.count+"/"+unit+")")).join(" · ")`.
Shown for every kind that has a comparison line (`threshold`, `any-volume`, `comparison-only`) —
it's what makes the `comparison-only` trailing sentence checkable at a glance rather than an
assertion the reader has to trust: a reader can see for themselves whether a step is listed
"(fixed)" or "(scales with runs, …)" and confirm none of the listed steps scale. Omitted for
`no-api-price`/`none` (nothing to attribute cost to yet).

### 7.4 Formula line

`.s-formula` under the block, per decision 16 §7.1 item 9's own example, adapted per kind:

- `threshold`: `"breakevenRuns = ceil((seatsPerIteration − fixedCoveredApi) / inheritingCoveredApiPerRun)"`
- `any-volume`: `"fixedCoveredApi ≥ seatsPerIteration"`
- `comparison-only`: `"inheritingCoveredApiPerRun = 0 — nothing here scales with runs"`

---

## 8. Money formatting rule for converted seat figures (answers Q8 + Kimmo's rounding note)

**Decision: `fmt()`'s existing whole-unit rule (≥10 → 0 decimals) stays untouched everywhere
except one figure — `seatsPerIteration`, wherever it's shown standalone.** Every other amount in
the app (step costs, verdict totals, node chips, the "this design" figure that happens to include
seats summed in) keeps today's formatting exactly. The problem is narrower than "money looks
wrong" — it's specifically that *this one amortised figure* loses its only interesting decimal
the moment it crosses €10, which is most of the time for a real seat price.

**Rule**: a new formatter, `fmtSeats(n)` — 2 decimals always, no whole-unit collapse, used **only**
at the four standalone `seatsPerIteration` call sites this spec adds:
1. Subscriptions block's secondary line (§6): `"≈ €13.85 / sprint"`.
2. The breakeven comparison line (§7.1)'s `{seatsPerIteration}` term.
3. The Analysis view's Seats ledger row and its findings-sentence figure (§9 below).
4. The priciest-step callout (`#costCallout`, §4.3 of decision 16), in its trailing "Subscriptions
   (¤S/{unit}) cost more than any single step" sentence, shown whenever `seatsPerIteration`
   outprices the priciest step — the same shape as §7.1's comparison, one more place the figure
   appears on its own rather than summed into a total.

Every other appearance of seats-derived money — the verdict bar's totals, the top chip, "This
design" anywhere it's a sum that happens to include `seatsPerIteration` as one term — keeps using
`fmt()`/`money()` exactly as today (whole units above €10). A reader never sees "€3,973.94" as a
headline number; they see "€13.85 / sprint" only in the places explicitly labelled as an
amortisation (with its `≈` on the subscriptions line, per §6).

**Acceptance**: check the *unrounded* engine value against decision 16 §8.1's worked table
(`seatsPerIteration = 13.846…`) at the four call sites above, and confirm the on-screen string
reads `"€13.85"` (2 decimals) — not `"€14"` (`fmt()`'s default) and not `"€13.846…"` (unrounded).
Every other money figure in the same test keeps asserting against `fmt()`'s existing whole-unit
behavior, unchanged.

---

## 9. Analysis view: units and labels (answers Q10, applies §4.1–§4.4 of decision 16)

All money in the Analysis header, ledger, findings, and rules footer follows §3/§6/§8 above —
per-`{unit}` primary, per-month secondary **only on the header money line** (§3b), `fmtSeats()`
only on the Seats row and its one findings sentence.

**The `uniformRuns()` switch** (decision 16 §4.4) changes two labels, nothing else:

| Metric | `uniformRuns()` true (today, every existing doc) | `uniformRuns()` false |
|---|---|---|
| Active effort stat | **"Active human min/run"**, value `26 → 6` (unchanged wording and figure) | **"Active human person-hours / {unit}"**, value `100 → 66` (hours, not minutes — decision 16 §4.4's own conversion, `÷60` already folded into the number by the engine, not by this spec) |
| Handoffs / Pickups stat labels | **"Handoffs / run"** / **"Pickups / run"** (unchanged) | **"Handoffs in the process graph"** / **"Pickups in the process graph"** — counts themselves unchanged (structural, unweighted, decision 16 §4.4), only the label drops the now-inaccurate "/ run" claim |

No new CSS, no new markup shape — both labels are plain string swaps inside
`analysisHeaderHtml()`'s existing `.k`/`.hint` spans, keyed off `uniformRuns()` exactly the way
the function already branches on `hasWork`/`proc.totals.baseline > 0`.

**Per-step findings sentences** (bottleneck, ladder, unmeasured — decision 16 §4.2) use the
step's own count/people in their arithmetic clause, per the formulas hal already wrote — this
spec doesn't re-word those templates beyond substituting `{unit}` for the hard-coded "run"/"sprint"
they'd otherwise need to guess at; the exact sentence shapes are decision 16 §4.2/§4.3's, reused
verbatim.

---

## 10. Long iteration names (answers Q9)

**Truncate in chips/pills; never in the two input fields themselves.** The iteration name
appears in three kinds of place:

1. **The two static inputs** (`#iterationNameInput`, `#runsInput`'s label span) — full text,
   no truncation. These are either an editable field (name has no length limit beyond the
   `maxlength="24"` HTML attribute already on the input, matching `06`'s currency-input pattern
   of a hard character cap rather than CSS ellipsis) or a short label span that's never more than
   one word wide in practice.
2. **Money units inline in prose** ("€13.85 / sprint", breakeven sentences, formula lines) — no
   truncation; these are full sentences, a long unit name just makes the sentence longer, which is
   fine, they already wrap.
3. **Tag pills and chip text** (node cost pill "€90 / program increment", count pill "×10 /
   program increment") — **these truncate**, reusing the exact CSS `.pcard-tags`/`.tag-pill`
   already applies to overlong text (`max-width` + `text-overflow:ellipsis`, the same rule
   decision 15 established for the description line), with a native `title=""` attribute carrying
   the untruncated text for hover. No new CSS class — this is the existing tag-pill overflow rule
   applied to one more kind of pill content.

`maxlength="24"` on the name input itself (chosen to comfortably fit "program increment," the
longest realistic real-world example in decision 16's own text, with room to spare) keeps the
truncation case rare without hard-blocking a genuinely long name — it just means pills are the
surface that has to cope with it, not the input.

---

## 11. Validation warning microcopy

**No new copy needed from belle.** Every V/P/H/R message in decision 16 §2 is already written
for a reader, in the same voice as every other `validatePipeline()` warning already shipping —
this spec's job is confirming they need no UI beyond the existing import-warnings list
(`readDocument()`'s warning display, already built, already handles an arbitrary list of
per-field strings). No new warning surface, no new visual treatment, no dedicated inline
validation UI on the two iteration inputs themselves (consistent with `06` §1.1's precedent for
the currency field: deep validation is an import-time concern, not something a hand-typed
workspace field needs to replicate live). The one exception is the "people" card input's live
"priced as N" hint (§5.2) — that isn't a warning surface, it's the same rounding rule H4 already
states, made visible on the canvas the instant it applies, so typing and pasting a fraction agree
without the canvas needing to look like an error state.

---

## 12. Keyboard, focus, and a11y

- **Iteration inputs**: standard `<label for>` pairing (§1), native tab order following Purpose →
  Iteration name → Iteration weeks → Runs → Currency → Rate, i.e. inserted into the existing tab
  sequence exactly where they sit visually — no `tabindex` overrides anywhere in this spec.
- **Half-typed / runs-unit-changed notes** (§2, §4) are plain text nodes, not `role="alert"` —
  they're advisory, not urgent, and don't need to interrupt a screen reader mid-typing the way an
  `aria-live="assertive"` region would. If `data` wants them announced at all, `aria-live="polite"`
  on the note's container is enough; this spec doesn't require even that, since the note is always
  adjacent to the field the reader just typed into and would be reached by normal tab/read order
  regardless.
- **Card "times / {unit}" and "people" inputs**: same `<label>`-wrapped `.cost-input` pattern as
  every existing card input (`costNumRow`/`costPctRow`) — no new pattern, so no new a11y surface.
  The placeholder-carries-the-inherited-value mechanism (§5.2) is visual-only; a screen-reader
  user hears the placeholder text via the input's accessible description exactly as they would for
  any other placeholder in the file today (this is an existing, unaddressed gap common to every
  placeholder-as-hint in this codebase, not one this spec introduces or is positioned to fix — if
  Kimmo wants placeholders read out as "inherits N," that's a small `aria-describedby` addition
  worth its own pass across every optional field in the panel, not scoped to BL-006 alone). The
  "priced as N" hint (§5.2) is a plain text span next to the People label, read in normal DOM
  order — no `aria-live` needed for the same reason as the half-typed note above.
- **New tag pills** (§5.3): plain `<span>`s like every existing `.tag-pill`, read in DOM order as
  part of the card's collapsed text content — no `aria-label` needed beyond what's already
  readable as text (`"×10 / sprint"` reads fine verbatim).
- **Truncated pills** (§10): the `title=""` attribute is the entire a11y story for overflow text,
  matching the exact pattern decision 15 already established for `.pcard-title`/`.pcard-desc`.

---

## 13. Formula-line updates (for completeness, minor copy pass)

Reusing decision 16 §7.1 item 9's own phrasing, applied to the panel's existing `.s-formula`
lines:

| Location | Before | After |
|---|---|---|
| Savings summary, "Manual today" | `Σ by-hand min × {runs} runs × {¤}rate/hr` | `Σ by-hand min × people × times / {unit} × {¤}rate/hr` |
| Savings summary, "This design" | `seats + Σ API steps + gate & augmented by-hand time` | `seats / {unit} + Σ API steps + gate & augmented by-hand time (× people × times)` |
| Subscriptions block, seat total | `Σ seat price × seats` | unchanged (still the monthly figure); the new secondary line (§6) gets its own formula, `÷ (52/12 ÷ weeks)` |
| Model cost / breakeven | `seats + Σ API steps` | `seatsPerIteration + Σ API steps` — same shape, one term renamed |

---

## 14. Empty / default states, gathered in one place

| State | What's shown |
|---|---|
| No iteration set (both blank) — **the default, and every existing document** | Runs row reads "Runs / month". Verdict bar, Analysis header, subscriptions block show **no** secondary line (§3, §6 — not blank, simply absent). Card count/people inputs show placeholder `runs`/`1`. No pills for count/people unless explicitly set. **Numerically identical to today's build** — decision 16 §3.1's identity proof holds term for term ("Finding" and §3.1, not a "§0" — there is no §0 in that doc). It is **not pixel-identical**: the iteration inputs, the card "times"/"people" inputs, and the relabelled minutes hints (§5.2) are all present and visible on every card, including one that never sets `perIteration` or `people`. |
| Half-typed iteration | §2's `.sub` note; unit stays "month" until both fields are valid. |
| Valid iteration, no step overrides | Runs row shows the real unit; every step still reads "inherits {runs}" via its placeholder; no count/people pills anywhere; secondary per-month figures appear on verdict bar + Analysis header + subscriptions block. |
| Valid iteration, some steps override | As above, plus count/people pills on the overriding cards' collapsed views (§5.3) and the fixed/inheriting breakdown line in breakeven (§7.3). |

---

## 15. Build order for `data`

Smallest coherent, independently-shippable slices, roughly in dependency order (each later item
assumes the engine changes decision 16 §3.3 names are already in place — this spec doesn't
resequence those, only the UI surfaces layered on top):

1. **Iteration inputs + Runs relabel + half-typed fallback** (§1, §2) — static markup, two new
   continuous-typing listeners following `06`'s exact pattern, one more line in the existing
   unit-label patch pass. No node-card changes yet; ships and is checkable against decision 16
   §8.3 (month fallback with an own count) even before card inputs exist, since `runs`/`rate`
   already drive everything with no per-step overrides.
2. **Card "times / {unit}" input** (agent, augmented, tool, gate — §5.1, §5.2) — smallest visible
   node-card change, one new row per type, reuses `costNumRow`'s shape closely enough that it's
   nearly a copy-paste with a placeholder wired to `runs` instead of a fixed default.
3. **Card "people" input** (gate, augmented — §5.2) + the minutes-label copy change (§5.2's last
   bullet, answers Q11) — depends on nothing from step 2 beyond sharing the same `.step-count-row`
   wrapper; could ship in the same PR as step 2 or right after.
4. **Collapsed pill echoes** (§5.3) — depends on 2–3 existing (nothing to echo otherwise); pure
   `pcardTagsHtml()` addition, no new patch machinery (reuses the pill row's existing render path).
5. **Verdict bar + Analysis header secondary figures** (§3) — depends on 1 (needs `iteration` to
   exist) but not on 2–4; can ship right after step 1 if `data` wants the money-visible payoff
   sooner than the per-card inputs.
6. **Subscriptions block per-iteration line + `fmtSeats()`** (§6, §8) — depends on step 1 for
   `iterationsPerMonth`; introduces the one new formatter this spec adds, worth its own small PR
   since it's the one place display rounding actually changes.
7. **Breakeven block rewrite** — all four kinds, "from N" wording, fixed/inheriting list (§7) —
   depends on 1–6 (needs `seatsPerIteration`, `fmtSeats()`, and per-step counts to classify fixed
   vs. inheriting); the single largest copy-and-branching change in this spec, worth reviewing
   against decision 16 §8.1's four worked variants directly before calling it done.
8. **Analysis view unit labels** (§9) — depends on `uniformRuns()` existing in the engine and on
   steps 2–3 (so real documents can actually produce `uniformRuns() === false`); otherwise a pure
   label-swap, low risk, ships last since Analysis is read-only and never blocks anything else.

---

## Report back

- **File**: `docs/design/ux/10-iterations.md` (this file). No mockup — see the header note for
  why (reused classes throughout, same call `06` made).
- **Summary**: iteration lives in two new inputs directly above Runs, which relabels live
  ("Runs / sprint"); a half-typed iteration shows a quiet `.sub` note, never an error state; the
  per-month secondary figure appears in exactly two places (verdict bar, Analysis header) per
  Kimmo's brief, nowhere else; each priced card gets a "times / {unit}" input (placeholder =
  inherited `runs`, blank-vs-typed-`0` distinguished by native placeholder styling, no new CSS,
  `step="any"` so a fraction is a valid typed value) and gate/augmented also get "people" (also
  `step="any"`, rounded up to a whole number on commit with a live "priced as N" hint); both echo
  into the collapsed pill row only when set; the breakeven block gets the always-shown comparison
  sentence plus one of four trailing sentences, "from N" (not "above N") for the threshold case,
  and a fixed-vs-inheriting breakdown line; and one new formatter (`fmtSeats()`, 2 decimals) is
  scoped narrowly to the four places `seatsPerIteration` appears standalone, leaving every other
  money figure's rounding untouched.
- **hal's questions, one line each**:
  1. Iteration sits directly above Runs; Runs relabels live to "Runs / {unit}" via a patched
     `<span>`, not a rebuilt label.
  2. Half-typed: quiet `.sub` note ("needs both… using month for now"), never `.panel-warning`
     amber — nothing here is an error state.
  3. Secondary per-month figure: verdict bar + Analysis header money line, and nowhere else — not
     the top chip, not node chips/pills.
  4. No conversion offer and no silent note — one session-only `.sub` reminder the moment the
     iteration first becomes valid, cleared the instant the author edits Runs or leaves the page.
  5. "Times / {unit}" after the money-shaped fields on every priced card, inheriting `runs` unless
     the step sets its own count; "people" alongside it in a two-column row on gate/augmented
     only, rounded up to a whole number on commit with a live "priced as N" hint; both echo to the
     pill row only when set, in the order Stage → Cost → Count → People → Must-stay-human.
  6. Yes — a muted `"≈ €13.85 / sprint"` secondary line under the seat total, iteration-gated,
     using the new 2-decimal formatter.
  7. Always-shown comparison sentence (§7.1) + one of four trailing sentences (§7.2) + a
     fixed-vs-inheriting covered-steps line (§7.3); threshold wording is "from N", adopting hal's
     own flagged fix; the `comparison-only` sentence names "nothing here scales with runs" rather
     than "every covered step has its own count", since the kind also covers the case where some
     steps inherit `runs` but have no API price.
  8. `fmt()` stays untouched everywhere; a new `fmtSeats()` (2 decimals, no whole-unit collapse)
     is used only at the four standalone `seatsPerIteration` call sites (subscriptions secondary
     line, breakeven comparison, Analysis Seats row, and the priciest-step callout's seats clause)
     — acceptance checks the unrounded engine value against decision 16 §8.1's table, not the
     rounded string.
  9. Truncate with ellipsis + `title=""` tooltip in pills/chips only; full text in the two input
     fields and in prose sentences, never truncated there.
  10. "Active human min/run" → "Active human person-hours / {unit}"; "Handoffs / run" / "Pickups /
      run" → "Handoffs in the process graph" / "Pickups in the process graph" — both keyed off
      `uniformRuns()`, counts themselves unchanged.
  11. Gate/augmented minutes label becomes "Minutes by hand / person, each time" (always, not
      conditional); agent/tool becomes "Minutes by hand, each time" with a hint clause naming the
      combined-people asymmetry explicitly.
- **Flagged**: none against the contract itself (decision 16's formulas, validation and breakeven
  rule are treated as binding, not reopened). Two things worth a second look once this is built
  live, both cosmetic, not contract-level: (a) §5.2's agent/tool hint clause about combined
  by-hand time is the one piece of copy in this spec written specifically to surface decision 16
  §11 item 3's flagged asymmetry on the card itself — if Kimmo's answer to that item ever changes
  (`people` allowed on agent/tool later), this sentence is the one to revisit first; (b) the
  breakeven block (§7) is now the single most copy-dense block in the inspector panel (comparison
  sentence + trailing sentence + covered-steps line + formula line) — worth checking it doesn't
  crowd the panel once real numbers are in it, same kind of "turned out awkward" flag `06` raised
  about its own dual-purpose seat-total placement.
