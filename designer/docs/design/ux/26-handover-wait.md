# 26 — Handover wait: one input, one Flow card, two Compare rows

> Owner: belle · Status: ready to build (crawl-safe), two small items open for Kimmo (§11) · Date: 2026-10-06
> Answers: `docs/design/decisions/59-handover-wait-estimates.md` §12 (the brief), acting on Kimmo's
> 2026-10-06 answers (§0 there). Read decision 59 in full before touching a string here. This spec
> places and words what it decided and re-opens none of it.
> Builds on: `ux/22-analysis-overview.md` (Flow / Risks sections, `findingCardHtml`, nested
> `<details class="inner-details">`), `ux/13-compare-view.md` (rows, bands, comparability strip),
> `ux/25-advisory-steps.md` (house style, "what I didn't settle").
> Checked against `index.html` on 2026-10-06: inspector rows (1509–1526), `.runs-row`/`.rate-row`
> CSS (759, 846), persist/snapshot/load of `rateInput` (3026, 3057, 3087, 3174), `flowFindingsHtml()`
> (6515), `gapsGroupsHtml()` (6636), `flowSectionHtml()` (6844), `costRulesFooterHtml()` (6862),
> `renderCompare()` (7132), `DOC_LEGEND` (2836), the readme script (2–98).
> Live check: one web search on flow-efficiency conventions (§9 says what it did and didn't confirm).

## 0. The shape in one paragraph

One optional number on the pipeline, **wait per pickup, in hours**, typed in the inspector next to
the loaded rate. When it is set and the process has pickups, the Flow section gains one card
(pickups × wait = waiting per run, beside hands-on time and the ratio) and Compare gains two
uncoloured rows. When it isn't set, nothing changes anywhere except one line in the gaps list. No
money, no node field, no new view, no new control beyond the one input. Everything below is crawl.

## 1. Naming (what the reader sees vs. the wire)

**UI vocabulary uses the page's own word, "pickup"** (Flow gist, Compare "Pickups" row, finding
text). The strings below never say "handover". That keeps every on-screen sentence pointing at the
count it actually multiplies, and it means the wire-name question in §11 item 2 touches no UI
string. Handoffs (a different count) never appears in these strings except where the Flow gist
already names it.

| Where | Words |
|---|---|
| Input label | **Wait per pickup, hours** |
| In sentences | "wait per pickup" / "N h per pickup" |
| Wire key | `handoverHours` as decided; see §11 item 2 for the recommended rename |

## 2. The input

### 2.1 Markup, placement, classes

A new row **directly after `.rate-row`**, before `.subs-block`. Reuse `.rate-row` and `.rate-input`
verbatim (label left, 96px mono input right, `.sub` caption under the label). No new CSS.

```html
<div class="rate-row" id="handoverRow">
  <label for="handoverInput">Wait per pickup, hours
    <span class="sub" id="handoverHint">average hours work sits each time it waits for a person —
      nights and weekends counted. A code review: often a day or more.</span>
  </label>
  <input class="rate-input mono" id="handoverInput" type="number" min="0" step="any"
         placeholder="not set" aria-describedby="handoverHint">
</div>
```

The `.sub` span is the input's accessible description (`aria-describedby`). The placeholder is not
the label: the visible label "Wait per pickup, hours" stays when the box has a value. The caption
carries the unit meaning (clock hours, nights and weekends) and the code-review example together,
in the same fragment register as the rate row's caption. Why a plain-words example and no number:
Kimmo's own framing was "sometimes days, minimum hours". A suggested figure would be a default by
the back door, and decision 59 §2 says never inferred.

The 96px input never shrinks: the longest realistic value ("168", "1,000") fits at `.85rem` mono,
and the placeholder "not set" (7 chars) fits too. Do not shorten the label to "Wait" or "Wait/pickup".

### 2.2 Empty vs 0

| Input state | Meaning | Stored |
|---|---|---|
| empty (placeholder "not set" shows) | **not estimated** | key absent |
| `0` | every pickup is picked up at once | `0` written |
| a number ≥ 0 | that average | the number |
| anything else (a lone `-`, `e`, a negative) | treated as empty while it's invalid | key absent; **do not rewrite the user's text** |

**Do not copy `currentRate()`'s `parseFloat(v) || 0` pattern.** That collapses empty into 0 and
would make "not estimated" read as "no waiting", which is the one thing decision 59 §2 forbids.
Parse as: trimmed empty string → absent; otherwise `parseFloat`, finite and ≥ 0 → value, else absent.
(`currentIteration()`'s half-typed-reads-as-absent behaviour is the precedent.)

### 2.3 Node-editing rule (continuous typing)

This is a static inspector input, a sibling of `#runsInput`/`#rateInput`/`#currencyInput`. It is
**never rebuilt** by `renderInspector()`, `renderNodes()` or `renderSubscriptions()`, so it keeps focus.

- `input` listener: `persist()` only. Nothing in the inspector or on the canvas reads this value,
  so no `renderInspector()` call and **never `renderNodes()`**. Analysis and Compare rebuild from
  the store on entry, and the inspector is hidden on those views (`setView` hides `.workspace`), so
  no live patching is needed anywhere.
- `persist()` writes `p.handoverHours` when valid (including 0) and `delete`s the key otherwise,
  the same pattern as `p.iteration`.
- Three places already round-trip `rateInput` and each needs the sibling: the **undo snapshot**
  (`snapshotWorkspace`/`restoreSnapshot`, 3057/3087), `loadWorkspace()` (3174) and `persist()`
  (3026). On load, an absent value must set the input to `""`. Don't leave the previous pipeline's
  number in the box when switching to one without it, and don't default it the way rate defaults to 60.

## 3. Number display (hours, always)

**Decision: hours only, never days, in every cell and sentence.** Hal left ≥ 48 h open.

Why not days:
1. **"Day" is ambiguous in exactly this field.** The wait is defined as clock hours, so 56 h is 2.3
   clock days. Most readers hear "days" as working days, where 56 h is 7. A unit that two reasonable
   readers read 3× apart is worse than a bigger number.
2. **The card sets waiting against hands-on and divides one by the other.** Both must be in one
   unit to be read at a glance ("24.7 h" next to "2.3 days" hides the ratio).
3. **Compare would need a per-cell unit rule.** A 47 h column beside a 49 h column would read "47 h"
   and "2 d". The point of Compare is comparing these, so one unit throughout.
4. One rule for `data`, no threshold to test.

The cost: 168 h doesn't read as "a week" instantly. Accepted. A parenthetical day count is also
rejected, since it brings back reason 1.

`fmtHours(h)` (one helper, used by Flow, Compare and the gist): one decimal at most, a trailing
`.0` dropped, thousands grouped as `fmt()` already does, suffix ` h`. Examples: `56 h`, `24.7 h`,
`0.5 h`, `1,240 h`. A positive value that would round to zero reads `<0.1 h`, never `0 h`.

`fmtPct(x)`: whole percent. A positive ratio under 1% reads `<1%`; a ratio under 100% that would
round to 100 reads `99%`. `0%` and `100%` appear only when exactly true.

## 4. The gaps line (hint, only when pickups > 0 and nothing is set)

Added to the **Structure** group in `gapsGroupsHtml()`, beside "Missing *purpose*" (decision 59
§4.1). A `gapsAxisData()` boolean `missingHandoverWait` = pickups > 0 and `handoverHours` absent.
No step list, no lane mark, no `flaggedCount` change, no import warning. With 0 pickups it never
appears. It appears on a baseline too (the Scrum seed is one).

Exact string (N from `proc.hp.pickups`):

> The process has **7 pickups**, places where work waits for a person to take it up, but no wait
> per pickup is set, so this page can't say how long work sits between steps. Set one on the
> Canvas, under Budget &amp; tooling. Whole hours are fine.

Singular: "The process has **1 pickup**, a place where work waits for a person to take it up, but no
wait per pickup is set …".

Why it names the count ("pickups") and defines it: the chain sentence in Flow already says "the
run stops for a person N times *along it*" for the longest chain. A second "the run stops for a
person" sentence with a different number (whole graph) reads as a contradiction. Both the gap line
and the Flow card therefore use the page's name for the whole-graph count, "pickups". Decision 59's
claim-spec wording ("The run stops for a person 7 times") should not be used verbatim for this reason.

The Analysis view hides the inspector, so the gap line names where the input lives. Optional
nicety, **not required for crawl**: make "Set one on the Canvas" a text link that calls
`setView("workflow")`, expands the inspector if collapsed, and focuses `#handoverInput`. Same
two-call spirit as `nodeLink`. Plain text alone ships fine.

Words avoided: "rough" (decision 59 §12), "estimate only", "missing" as an accusation. The Structure
group's heading is slightly off for a time fact ("Structure"), but decision 59 chose that group on
purpose (same kind of fact as a missing purpose: something the whole document hasn't said). Left as is.

## 5. The Flow card

### 5.1 When it renders, and where

Only when `handoverHours` is set (0 included). Otherwise the Flow section is byte-identical to today
(apart from the §6.1 caveat edit). One `findingCardHtml("flow-wait", …)` placed **directly after the
chain card**, ahead of the rework card. Plain finding card, no `flag-strong`, no colour.

### 5.2 Sentences (exact, with states)

Let P = pickups, h = wait per pickup, H = hands-on hours, E = H ÷ (H + P·h).

**Main case (P > 0, H > 0), the Scrum seed at 8 h:**

> The process has **7 pickups**, places where work waits for a person to take it up. At **8 h** per
> pickup, work waits **56 h** per run. Hands-on time is at least **24.7 h** per run.
> Flow efficiency: **31%**.
> <div class="s-formula mono">24.7 ÷ (24.7 + 56) = 31%</div>
> <span class="sub">Per run means one item passing through once, not per sprint.</span>

- No "about", no "rough", no "estimate" on the waiting figure: Kimmo said everything is rough and
  the euro figures carry no such word. **"At least" is on hands-on only**, because that one is a
  definitional floor (agent and tool run time isn't counted), not hedging. Efficiency carries no
  "at least": the other limits (§5.3) push it both ways, so a floor claim there would be false.
- The formula line reuses `.s-formula` (global class, `.66rem` dim, mono) so the ratio is checkable
  at a glance, as the savings block does for euro figures. Operands are the rounded display values.
- The unit sub-line reads the live unit (`proc.totals.unit`: "sprint", "month", …). It is the one
  figure on the page that is not per unit, so the card says so.
- Never "cycle time", "lead time", "delay cost", "idle" or "bottleneck" on or next to this card.
- `handoverHours` listed in `assumed` (decision 56, when built): append one sentence,
  *"The wait per pickup is marked as assumed."* (Cost's R1 line does not name it, decision 59 §3.)

**States:**

| State | Card shows |
|---|---|
| h absent | no card |
| h set, P = 0 | one sentence: "The process has no pickups, so there is no wait per pickup to add up." No efficiency. |
| h = 0, P > 0, H > 0 | "The process has **7 pickups** … Work is picked up at once at every pickup, so nothing waits. Hands-on time is at least **24.7 h** per run. Flow efficiency: **100%**." (Skip "At 0 h … work waits 0 h", which reads as a malfunction.) |
| h > 0, P > 0, H = 0 | the pickups and waiting sentences, then: "No hands-on time is recorded on the steps in the flow, so flow efficiency isn't shown." (A 0% here would be a missing-minutes artefact, and the "No by-hand minutes recorded" gap already exists for it. P > 0 implies person steps in the flow, so H = 0 means unrecorded minutes.) |
| h = 0, P > 0, H = 0 | the pickups sentence and the nothing-waits sentence only. Efficiency omitted (0 ÷ 0). |

**Hands-on H**, per decision 59 §4.2: in-flow (not off-flow, not advisory) `gate` → `manualMinutes`;
`augmented` → `manualMinutes × humanShare`; `agent`/`tool` → 0; per person, not × `people`, not × count; ÷ 60.

### 5.3 The limits line (nested, collapsed)

Directly under the card, only when the card shows, one nested collapsed
`<details class="inner-details">` in the same pattern as Cost's "How these are computed":

> **How waiting and flow efficiency are computed**
>
> Waiting per run = pickups × the wait per pickup. Hands-on = the minutes people spend in the
> flow's gate and augmented steps (an augmented step counts its human share), per person, per run.
> Agents and tools count 0, so hands-on is a floor. Flow efficiency = hands-on ÷ (hands-on +
> waiting). Off-flow and advisory steps are left out of both.
>
> What one average can't see:
> - Parallel branches add up as if they ran one after another.
> - Every pickup gets the same wait, and counts once per run however often that step really happens.
> - A rework loop counts as if it were taken every run, and its repeat isn't priced.
>
> Nothing here is money, and nothing feeds a flag or a category.

Collapsed by default (like every nested details), so the card's four lines stay the 30-second read
and the limits are one click away. They are stated once, here, and not repeated as hedges in the sentence.

### 5.4 Flow section gist (small, optional)

When h is set and P > 0, append to the collapsed-summary gist in `flowSectionHtml()`:
`… · 56 h waiting per run`. It puts the one number on the closed header. Cut first if the gist line
runs long. Without h, the gist is unchanged.

## 6. Rewrites of two shipped strings that contradict this feature

Decision 59 §6 says "no shipped string quotes" decision 38's old caveat. Two do, in effect, and both
become false the moment an average is set. They change **always**, set or not, so the page never
tells two stories:

1. **`flowSectionHtml()`'s `.lane-caveat`** currently ends: "— cost, not time: this page cannot say
   where work queues." Becomes: "— cost, not time: the bars say nothing about where work waits."
   Everything else in that paragraph is unchanged.
2. **`costRulesFooterHtml()`'s second `.caveat`** currently: "This page prices effort. It has no wait
   or queue times, so it cannot tell you where delivery is constrained — see 'Time as a second value
   axis' in the parking lot for what that would take." Becomes: "This page prices effort, never
   waiting: no figure here includes a wait, and it cannot tell you where delivery is constrained.
   The one wait it can show is the average you set, in the Flow section. See 'Time as a second
   value axis' in the parking lot for what more would take."

## 7. Compare

### 7.1 Rows

Two rows in the **Effort** band, directly under "Active human effort", via `row()` and the existing
`.compare-cell` / `.v` / `.sub` markup. From each column's own pipeline, never the open workspace.
`handoverHours` must be added to the plain object `renderCompare()` hands `analyzeProcessOf()` (7154).

| Row | Cell: set | Cell: not set |
|---|---|---|
| **Waiting per run** | `<span class="v">56 h</span>` + `.sub` "7 pickups × 8 h" | `.sub`-styled (dim) text **not estimated**, no `.v` |
| **Flow efficiency** | `<span class="v">31%</span>` + `.sub` "24.7 h hands-on" | `.sub`-styled **not estimated** |

Edge cells: P = 0 → waiting `0 h` with sub "0 pickups × 8 h", efficiency `—` with sub "no pickups";
H = 0 with waiting > 0 → efficiency `—` with sub "no hands-on time recorded"; h = 0 → `0 h`, sub
"7 pickups × 0 h", efficiency `100%` (when H > 0).

Never `0 h` for an absent value. **No Δ vs baseline for either row. No colour class on either**
(no `.delta`, `.cheaper`, `.costlier`): a fall can come from a reclassification (advisory, off-flow)
or a smaller typed average, not only a better design (decision 33 §2.1). Sub-lines make the operands
visible so a reader can see which one moved. Unlike other Effort rows these are **per run**, so
one note row under the pair (the "Checkpoints" caption's pattern, `.compare-row-note`):

> Both rows are per run, one item passing through once, not per iteration. Waiting is each variant's
> own pickups × its own wait per pickup.

Stays visible even when every cell reads "not estimated", so the rows aren't a mystery.

### 7.2 Comparability strip

Next to the `rate` line, in the same `stripLines` mechanism, over the **visible** columns. Compare only
columns where the value is set:

- Averages differ (two or more distinct set values): *"These variants assume different waits per
  pickup: 8 h and 4 h. Some of the difference in waiting is that assumption, not the design."*
- Set in some columns but not all: *"No wait per pickup is set in “Support replies — run”."*
  (Names as the column headers show them, curly-quoted, joined "A and B" / "A, B and C".)
- Set in none: **no line**. Every cell already says "not estimated" and a strip line would be noise.
- Both lines can appear together.

The rows stay in every case; each cell states its own figure.

### 7.3 The worked payoff

A walk variant marking *Peer code review* advisory at the same 8 h reads Pickups 7 → 6 and Waiting
per run `56 h` → `48 h`, uncoloured. That drop is the thing this feature exists to show.

## 8. Not-estimated states (everything in one place)

| Surface | Absent h | h = 0 |
|---|---|---|
| Input | empty, "not set" | `0` |
| Gaps list | one Structure line if P > 0 (§4) | none |
| Flow card / gist | none | nothing-waits card (§5.2) |
| Compare rows | "not estimated" ×2 | `0 h` / `100%` |
| Strip | line only if some, not all, columns set | none unless values differ |
| Verdict bar, Est. cost, header stat row, Cost, Risks, canvas, nodes | untouched | untouched |

The header stat row deliberately gets nothing: it is a per-unit at-a-glance row, and this is the one
per-run figure. Putting it there would mix bases at the top of the page.

## 9. Grounding (what was and wasn't checked)

One live search (2026-10-06). Confirmed: flow efficiency in Kanban tooling is the same ratio
(touch time ÷ touch time + wait time), and published conventions put typical values in the
single digits to the low 20s of percent. So **31% will read high to anyone who knows the metric**.
That is a reason for the formula line and the "at least"/limits wording, and a reason **not** to
colour or label the number "good". **Not confirmed:** how those tools choose hours vs. days; the search
returned definitions, not display rules. The hours-only decision in §3 rests on the unit-ambiguity and
comparison arguments, not on a surveyed convention.

## 10. Wire contract wording (for `data`; strings are final)

`DOC_LEGEND.handoverHours` (new top-level entry, beside `process`):

> Optional. The average time, in clock hours (nights and weekends included), that work sits before a
> person picks it up, applied at every pickup: each place the run stops for a person. 0 means picked
> up at once; absent means not estimated, never zero. It changes no cost and no count. The analysis
> multiplies it by the number of pickups to show waiting per run beside hands-on time, and never
> prices it. Never inferred from the steps.

`DOC_LEGEND.cost` gains, appended: *"Waiting is time, not money: handoverHours is in no cost figure."*

**Readme** (`<script id="readme">`, keep the ~80-column wrapping):

- Procedure step 1, item (3), appended: *"…; and, on average, how many hours work sits before a
  person picks it up."* No renumbering.
- Procedure step 3 unchanged (`handoverHours` is not a shared value, decision 59 §0 Q9).
- Procedure step 4, one added sentence: *"If a variant changes `handoverHours`, say why in the
  trigger's reasoning (e.g. reviews are now picked up within the hour)."*
- Step 2 unchanged (a guessed average is `ASSUMED:` and, under decision 56, listed in `assumed`).
- Minimal example unchanged. Mirror both edits into `docs/design/product/in-file-readme.md`.

**Import warnings** (decision 59 §5.2; "nothing here ever rejects", same short register as the
`offFlow` warnings):

| Case | Warning |
|---|---|
| not a finite number | `handoverHours must be a number of hours, 0 or more (the average wait at each pickup). Left unset.` |
| negative | `handoverHours can't be negative. Left unset.` |
| listed in `assumed`, not set (when 56 ships) | `handoverHours is listed as assumed but isn't set, so there's no wait to mark as a guess.` |

## 11. Open, for Kimmo to confirm (hal's §11, from the UX side)

> **Superseded by Kimmo, 2026-10-06:** `pickupWaitHours`, no worst case. Both items below are
> settled: item 2's rename was accepted (the input id is `pickupWaitInput`, the row `pickupWaitRow`),
> item 1 confirmed. Read `handoverHours` as `pickupWaitHours` throughout this spec. Built as
> [decision 60](../decisions/60-pickup-wait-shipped.md).

1. **No worst case (hal §11.1). Recommendation: confirm.** UX consequences of confirming: the card
   and Compare cells show one figure with no spread, so a reader may take 56 h as "typical". The
   only mitigation is the word "average" in the legend and the "every pickup gets the same wait" line
   in §5.3, and it's enough for crawl. The sharper consequence is hal's §7: a team with a one-week
   release train will raise the average for everything and overstate every review. Nothing in the UI
   can fix that without per-step config, which Kimmo declined. Adding a worst case later would
   need a two-line Compare cell and two efficiency figures per column (a range on a ratio), which is
   a bigger change to the strip and the card than a second input suggests. Not designed here.
2. **Wire name (hal §11.2). Recommendation: rename to `pickupWaitHours`.** Hal recommends keeping
   `handoverHours`. I'd go the other way, for three reasons. (a) The evidence is in the brief:
   Kimmo himself said "handover … human-human" and then chose **Pickups**, so the word and the count
   already drifted apart in his own head. (b) A model author reads `handoverHours` in a document whose
   legend also defines a separate **Handoffs** count (Compare shows both rows), and the natural
   multiplication is the wrong one. (c) Every UI string in this spec already says "pickup"; a
   `pickupWaitHours` key gives the document and the page one vocabulary instead of two. It costs
   nothing before `data` builds. Per decision 59 §10.1, it is expensive after. **If Kimmo agrees:**
   global-replace `handoverHours` → `pickupWaitHours` in §2, §4, §7, §10 and the `assumed` token, and
   the legend's sentence still reads as written. No UI string changes either way, because none of them
   use the wire name. Until he confirms, `data` builds `handoverHours` as decided.

## 12. Accessibility

- Input has a real `<label for>`, a unit in the label text, and `aria-describedby` to the caption.
  Native number input, so keyboard and spinner behaviour are free. No placeholder-only meaning.
- Every figure is text. Nothing is conveyed by colour, and there is no colour on any new element.
  "not estimated" is words (dimmed via the existing `.sub` style, at the file's existing `.sub`
  contrast).
- Compare: the cells keep the existing grid semantics. The "7 pickups × 8 h" sub-line gives a screen
  reader the working, not just the result. `—` cells carry a text sub-line saying why.
- Flow card is a plain finding card, so reading order follows the sentence order. The formula line is
  a separate block element, not inline, so it is not read mid-sentence.
- The optional gap-line link, if built, is a real `<button>` or `<a>` with its text as the name, and
  moves focus to the input.

## 13. Acceptance checks (UX, for `data` alongside decision 59 §9)

1. The input sits after the rate row, is `type=number`, shows "not set" empty, and an empty box
   persists as an absent key while `0` persists as `0`. Switching to a pipeline without the key
   empties the box. Undo/redo restores it.
2. Typing in it never triggers `renderNodes()` or loses focus, and doesn't call `renderInspector()`.
3. The Scrum seed at 8 h: card reads 7 pickups, 56 h, 24.7 h, 31%, with formula
   `24.7 ÷ (24.7 + 56) = 31%`. At 0: nothing-waits card, 100%. Absent: no card, one gaps line,
   Compare "not estimated".
4. No string on any of these surfaces contains "cycle time", "lead time", "cost of waiting", "idle",
   "rough", "bottleneck" (next to the waiting figure), "handover" (UI strings only; the wire key and
   legend may), or "days" as a unit.
5. Compare: no `.delta`/colour classes on the two rows; strip lines per §7.2; the per-run note is present.
6. The two rewritten strings in §6 ship together with the feature.
7. Flow with no `handoverHours` is byte-identical to today apart from the §6.1 caveat edit.

## 14. Crawl slice, and what is deliberately later

**Ship together (one unit):** §2 input and persistence, §3 formats, §4 gap line, §5.1–5.3 card and its
limits details, §6 string rewrites, §7 Compare rows, note and strip, §10 legend/readme/warnings.

**Optional, small, cut first:** §4 clickable "Set one" link; §5.4 gist suffix.

**Not built, not designed:** a worst case; a per-step or per-edge wait override (hal §10.2 records it,
Kimmo declined it); a days display; a header stat or verdict-bar figure; weighting pickups by frequency;
a critical path; any colour on these figures; any warning at import or connection time.

## 15. What I didn't settle

- **Whether the Structure group is the right home** for a time-shaped gap. I followed decision 59;
  if the group grows a second time-ish line, a "Time" heading may be worth it. Not now.
- **`data` formatting helper placement.** `fmtHours`/`fmtPct` are specified by behaviour; whether they
  join `fmt()`/`money()` or live local to the Flow/Compare code is `data`'s call.
- **Whether a document whose pickups all land on `mustStayHuman` steps deserves different words.** It
  doesn't change the arithmetic, and per decision 22 §4.1 the tool says nothing about whether the wait
  is fixable.
