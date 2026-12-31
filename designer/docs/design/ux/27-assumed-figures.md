# 27 — Assumed figures: one small toggle per input, no new row, nothing on the collapsed card

> Owner: belle · Status: ready to build (crawl-safe); the four open items were decided by Kimmo
> 2026-10-07 and are recorded in place in §12 · Date: 2026-10-07
> Answers: `docs/design/decisions/56-assumed-figures.md` §7 (the brief), acting on Kimmo's
> 2026-10-01 answers (§9 there) and the 2026-10-06 `pickupWaitHours` amendment. Read decision 56 in
> full before touching a string here. This spec places and words what it decided and re-opens none
> of it. Where a sentence quoted in 56 can't be worded honestly as written, §12 says so.
> Builds on: `ux/25-advisory-steps.md` and `ux/12-off-flow-marker.md` (chip family, discrete-toggle
> path), `ux/11-risk-marks.md` (the round/square x solid/outline matrix), `ux/26-handover-wait.md`
> (the `#pickupWaitInput` row this spec attaches to, `findingCardHtml`, the Flow wait card).
> Checked against `index.html` on 2026-10-07: `costInputsHtml()`/`costNumRow()`/`costPctRow()`/
> `costCountRow()`/`costPeopleRow()` (3727-3786), `nodeBodyHtml()` (4087), the field `input`
> listener (4487-4518), inspector markup (1513-1550), `renderSubscriptions()` (7517), the inspector
> agent rows (5290-5316), `gapsGroupsHtml()` (6786), the Flow wait card (6626-6655), `.cost-input`/
> `.cost-num`/`.cost-hint`/`.step-count-row`/`.rate-row`/`.must-human-toggle` CSS, the readme
> script (2-98). Layout claims below come from CSS arithmetic and the markup, **not a rendered
> screenshot**; `data` should look at the built result before calling §2.3 done.
> Live check: one web search on assumption-vs-actual conventions in financial models (§10 says what
> it did and didn't confirm).

## 0. The shape in one paragraph

Every priced input a mark can qualify gets one small square toggle, **`A`**, sitting between the
input's label and the input itself, on the same row. Pressing it writes the figure's name into
`config.assumed` (cards) or the document's `assumed` (inspector). When pressed, the word **assumed**
appears under the label, in the existing `.cost-hint` slot, so the state is readable in words and
not only in a border style. No new toggle row, no new section, nothing on the collapsed card. On
Analysis, one quiet sentence under the Cost money line, one sentence on the findings that rest on a
marked figure, one more group in the gaps list, one clause on the Flow wait card. Everything below
is crawl.

## 1. Findings that shape the design

1. **There is no editable API price anywhere on the canvas.** Decision 56 and its brief list "API
   price" as an input on the card. Today `costInputsHtml()` renders no `api` input (the Model select
   that used to set it was superseded by decision 61), and `config.api` is set by import or by the
   old model default. The figure shows only in the inspector's agent rows ("If on the API: ..." /
   "AI - ..."). So the `api` toggle goes **on that inspector row, next to the figure it qualifies**
   (§3.4), not on the card. Marking a number you can't type is a little odd, but it's the case the
   field exists for: a model-authored document arrives with a guessed price and the reader needs to
   see and clear the disclosure.
2. **The People and Times inputs have no room for a button.** `.step-count-row` puts the two
   `.cost-input` rows side by side. At `NODE_W` 236 and body padding 10, each half is 104px: 64px
   input + 8px gap leaves about 32px for the label. A toggle would take the rest. §2.3 stacks the
   two rows. That is also a free legibility win: "People" and "Times / sprint" currently share a
   32px label column.
3. **A `<button>` inside a `<label>` is a trap.** The label's control is its first labelable
   descendant (a button counts), and the button's text would become part of the input's accessible
   name. The toggle must sit **outside** the `<label>` (§2.2).
4. **A mark on a blank Times input has nothing to qualify.** An absent `perIteration` means "inherits
   `runs`", and import drops `perIteration` from `assumed` on a step with none (56 §4.2). The card
   has to enforce the same rule live, or the tool's own export warns on re-import (§4).

## 2. The affordance

### 2.1 Form, and why this one

Four forms were weighed against the six-toggles-on-a-gate-card count (decision 29 §8.8):

| Form | Verdict | Why |
|---|---|---|
| A fifth toggle row ("Assumed figures": five chips) | Rejected | Another row, and not next to the input it qualifies, which 56 §7 requires. Still the cheapest in height, so it is the fallback if §2.3's stacking is refused |
| A pill or checkbox with the word inside every row | Rejected | The label column is 32-112px. A word-sized control would squeeze the label, and the lessons from topbar-cleanup apply: don't truncate a value-bearing control to fit |
| Colour or underline on the number itself | Rejected | Colour-only, and the one convention that exists (blue = hard-coded input, §10) marks *what kind of cell* it is, not whether anyone was given the value |
| **One 24px square toggle per input, plus the word "assumed" under the label when pressed** | **Chosen** | Zero new rows. Sits on the input's own row. The control can be small because it is a *switch*, and the state it holds is also written in words next to the label, so no one has to read a border style to know the state |

### 2.2 Markup (cards: gate, augmented, agent, tool)

Replace the `<label class="cost-input">` that wraps span + input with a row that keeps the label for
the input and puts the toggle beside it, outside the label:

```html
<div class="cost-input cost-input-assumable">
  <label for="f-n3-manualMinutes">
    <span>Minutes by hand / person, each time
      <span class="cost-hint assume-note" data-role="assume-note">assumed</span></span>
  </label>
  <button type="button" class="assume-toggle" data-role="assume-toggle" data-fig="manualMinutes"
          aria-pressed="true" aria-label="Assumed: by-hand minutes"
          title="Marked as assumed. Click to clear the mark.">A</button>
  <input id="f-n3-manualMinutes" class="field-input mono cost-num" type="number" … data-field="manualMinutes">
</div>
```

- The `<label>` keeps `span` and the `.assume-note`, so a screen reader announces the input as
  "Minutes by hand / person, each time assumed". The button is its own control with its own name.
- `id` scheme is `data`'s call (`f-{nodeId}-{field}` is a suggestion). It only has to be unique across
  nodes, since `renderNodes()` rebuilds every node into one document.
- `.assume-note` is `.cost-hint` (block, `.62rem`, dim) with `:empty{display:none}`. Empty when the
  figure isn't marked. It sits **inside** the label's span, below the label text, after any existing
  `.cost-hint` (so Times can read "blank = same as runs (500)" and then "assumed"; People can read
  "priced as 3" and then "assumed").
- `aria-label` is **state-invariant** ("Assumed: by-hand minutes"). `aria-pressed` carries the state.
  Don't put "marked" or "clear" in the label.

```css
.assume-toggle{
  flex:none; width:24px; height:24px; padding:0; border-radius:6px;
  border:1px dashed var(--border); background:transparent; color:var(--text-dim);
  font:inherit; font-size:.76rem; font-weight:600; line-height:1; cursor:pointer;
}
.assume-toggle:hover{ border-color:var(--text-dim); color:var(--text); }
.assume-toggle[aria-pressed="true"]{
  border-style:solid; border-color:var(--text-dim); background:var(--surface-2);
  color:var(--text); font-weight:700;
}
.assume-toggle[aria-disabled="true"]{ opacity:.45; cursor:not-allowed; }
.assume-toggle[aria-disabled="true"]:hover{ border-color:var(--border); color:var(--text-dim); }
.assume-note:empty{ display:none; }
```

No new colour token. `--border`, `--surface-2`, `--text-dim`, `--text` are all already used by the
must-stay-human, flow-state and risk-mark controls. Deliberately **not** the amber of
`.must-human-toggle`, which means "kept human by decision", and **not** the `✓` that toggle prepends,
which would read as "confirmed", the exact inverse of what this mark says (56 §2.3). The shape cue is
the same one the file already uses for off/on: dashed outline = not set, solid + filled = set. The
`A` is `--text-dim` at about 5:1 on both themes, so the control is findable without the border (the
dashed border alone is low-contrast, the same as `.must-human-toggle`'s own). A plain letter says
nothing by itself; what it stands for comes from the word "assumed" that appears beside it when
pressed, the `title`, and the `aria-label`.

Focus ring: the file's global `button:focus-visible` (line 206) already applies. Nothing to add.

### 2.3 Which rows get one, and the layout change

| Card | Toggles (in row order, top to bottom) |
|---|---|
| gate | Minutes, People, Times |
| augmented | Human share, Minutes, People, Times |
| agent | Minutes, Times |
| tool | Minutes, Times |
| trigger, output | none (no priced figure) |

Row order is unchanged: `costInputsHtml()` already orders them. Only two things change structurally:

1. **`.step-count-row` stacks.** People and Times become two full-width `.cost-input` rows
   (`flex-direction:column`, no gap beyond the existing `margin-top:7px`). Net cost: about 30px of
   height on gate and augmented cards. `fitCanvasSize()` estimates a node's height (`y + estimate`);
   `data` should check the estimate isn't now short for an expanded gate card, since that is the one
   bug this file has already had.
2. **The agent/tool minutes hint gets taller.** The long "Combined by-hand time of everyone
   involved..." hint wraps in a label column that is about 112px instead of about 140px: roughly one
   more line. Accepted. Shortening that hint is out of scope; if it looks bad in the built result, the
   fix is that sentence, not the toggle.

**Availability** (`aria-disabled="true"`, not `disabled`, so it stays focusable and a keyboard user
meets the reason):

| Toggle | Unavailable when | Title when unavailable |
|---|---|---|
| Times | the Times input is blank or invalid | "Blank means this step uses the default runs. To mark that as assumed, mark Runs in the panel." |
| everything else on a card | never | |

A click on an `aria-disabled` toggle does nothing: no undo entry, no render, no persist.

People and Human share are always available. A blank People reads as 1 and Human share has a default of
50%, so each is a figure on the step whether or not the author typed it. 56 §4.2's table drops only
`perIteration` for lack of a value, and this spec follows that.

### 2.4 Write path (cards) and the node-editing rule

**The toggle is a discrete action**, the same shape as `riskmark-toggle`/`flowstate`:

1. If `aria-disabled`, return.
2. `pushUndo()`.
3. Add or remove `data-fig` in `n.config.assumed`, kept in the canonical order `manualMinutes,
   perIteration, people, humanShare, api`. **Delete the key when the set empties. Never write `[]`.**
4. `renderNodes()`.
5. `persist()`.
6. Return focus to the re-rendered toggle with the same `data-fig` on the same node. (Not required by
   any existing toggle, but a keyboard user who presses `A` otherwise lands on `<body>`.)

**Node-editing rule (`AGENTS.md`), stated for `data`:** the toggle never goes through the
continuous-typing path, and the five input listeners (`manualMinutes`, `humanSharePct`, `people`,
`perIteration`) **do not touch `assumed` when a number is edited** (56 §8.5: a typed number isn't
proof it was given). Exactly one input listener has anything to add:

- **`perIteration` becoming blank or invalid** (its existing `delete n.config.perIteration` branch)
  also removes `"perIteration"` from `n.config.assumed` (deleting the key if that empties it) and
  patches the toggle **in place** within that node's element: `aria-pressed="false"`,
  `aria-disabled="true"`, `.assume-note` text `""`. And when the value becomes valid again,
  `aria-disabled` goes back to `"false"`. These are attribute and `textContent` patches on a sibling
  of the input, **never `renderNodes()`**, so the input keeps focus mid-keystroke.

This is the one place a mark clears without a click. **Decided (Kimmo, 2026-10-07): it is not the
"auto-clear on edit" that 56 §8.5 refuses.** 56 §8.5 refuses to decide that a *typed number* is now
known. A blank Times is not a number being believed; the figure ceasing to exist (the step goes back
to inheriting `runs`), so there is nothing left for the mark to qualify, and keeping it would make the
tool's own export warn on re-import. Editing any number that still exists never touches its mark (§12
item 3).

## 3. Inspector

Same control, same CSS, same word under the label. Doc-level toggles are **static markup** next to
static inputs, so they are never rebuilt by `renderInspector()`, `renderNodes()` or
`renderSubscriptions()`.

### 3.1 Runs and Loaded rate

```html
<div class="runs-row">
  <label for="runsInput">Runs / <span id="runsUnitLabel" class="mono">month</span>
    <span class="sub">default times per … </span>
    <span class="sub assume-note" data-role="assume-note"></span></label>
  <button type="button" class="assume-toggle" data-role="assume-doc" data-fig="runs"
          aria-pressed="false" aria-label="Assumed: default runs per iteration"
          title="Mark as assumed: a number you weren't given. Changes no figure.">A</button>
  <input class="runs-input mono" id="runsInput" …>
</div>
```

The Rate row is identical with `data-fig="rate"`, `aria-label="Assumed: loaded rate"`.
`.runs-row`/`.rate-row` are `display:flex; justify-content:space-between`: give the `<label>`
`flex:1` and the toggle `margin-left:auto`-free spacing from the row's existing 10px gap, so the
toggle sits against the input, not centred in the gap. (I haven't seen `.runs-row`'s CSS; `data`
should check it matches `.rate-row`.)

The `aria-label` for Runs reads "per iteration" and not the live unit on purpose. The label text above
it already carries the live unit, and a state-invariant aria-label that changes with the unit would be
re-announced for no reason.

### 3.2 Wait per pickup (`#pickupWaitInput`)

Same row, `data-fig="pickupWaitHours"`, `aria-label="Assumed: wait per pickup"`.

| Input state | Toggle |
|---|---|
| empty, or invalid text (the ux/26 §2.2 "treated as empty while invalid" rule) | `aria-disabled="true"`, title "There's no wait per pickup to mark yet. Enter a number, 0 included." |
| `0` | **available** (0 is a set value, "picked up at once") |
| a number >= 0 | available |

**Node-editing rule:** this input's `input` listener today calls `persist()` only. It gains two lines
and still never calls `renderInspector()` or `renderNodes()`: (a) if the value is now empty/invalid,
remove `pickupWaitHours` from the document `assumed` list; (b) patch the toggle (`aria-disabled`,
`aria-pressed`, the `.assume-note` text) in place. Focus is never lost.

### 3.3 Subscriptions

One toggle for the block, not one per line: the document token is `subscriptions`, one fact about the
seat lines (price or count), and a per-line mark would need a shape the contract doesn't have.

```html
<div class="subs-head">
  <div class="subs-head-row">           <!-- flex, space-between -->
    <span class="field-label">Subscriptions</span>
    <button type="button" class="assume-toggle" data-role="assume-doc" data-fig="subscriptions"
            aria-pressed="false" aria-label="Assumed: seat prices and counts" …>A</button>
  </div>
  <span class="sub">workflow-wide seats — …</span>
  <span class="sub assume-note" data-role="assume-note"></span>
</div>
```

Unavailable while `subscriptions` is empty (title "Add a subscription line first."). Removing the
last line clears the mark (the same rule as 56 §4.2's "there are no seats to assume").

### 3.4 API price (inspector agent rows)

The one place the figure appears. In `#agentList`'s `.agent-row`, the `.breakeven` line becomes a
flex row: figure on the left, toggle on the right.

```html
<div class="agent-row-figure">
  <div class="breakeven">If on the API: €240/sprint
    <span class="cost-hint assume-note" data-role="assume-note">price per run assumed</span></div>
  <button type="button" class="assume-toggle" data-role="assume-api" data-node="n3"
          aria-pressed="true" aria-label="Assumed: API price per run" …>A</button>
</div>
```

- **Available in both modes.** The figure is on screen in both ("If on the API: ..." on a subscription
  step), and 56 §4.2 says an `api` mark survives a mode switch. R2 stays silent for it on a
  subscription step (§5.2); the Gaps group still lists it.
- Note text on this row is "price per run assumed" and not just "assumed", since the figure beside it
  is price x count and only the price is marked.
- Discrete: `pushUndo()`, toggle `"api"` in that node's `config.assumed` (canonical order, never `[]`),
  `renderInspector()`, `persist()`. **No `renderNodes()`**: nothing on any card reads the `api` mark.
  `#agentList` is rebuilt by `renderInspector()` on every input anywhere, so the handler goes by
  delegation on the container (or is re-bound each render, the way `wireSubscriptionInputs()` does).
- The augmented "AI - ..." split line has no toggle of its own. One per row.

### 3.5 Document-level storage, and what must round-trip

The document `assumed` list is pipeline-level state like `subscriptions`, not a live-read input like
`runs`. So it is a workspace variable (`docAssumed`, an array of tokens) that these four already
handle for `subscriptions`/`currency` must also carry: `persist()` (write when non-empty after
pruning, `delete` otherwise), `loadWorkspace()`, and the undo snapshot (`snapshotWorkspace()`/
`restoreSnapshot()`). On load, an absent list means "no mark pressed". Don't carry the previous
pipeline's marks across a switch.

One helper, `syncAssumedDocToggles()`, sets `aria-pressed`, `aria-disabled` and the `.assume-note`
text on the four static toggles from `docAssumed` plus the live input/subscription state. Call it
from `loadWorkspace()`, `restoreSnapshot()`, `renderSubscriptions()`'s tail (which already runs on
add/remove/load), the `pickupWaitInput` listener, and the toggle click.

**The export must never trip its own import warnings.** `persist()`/`pipelineDoc()` prune through the
same canonicalise-and-drop rule `validatePipeline` applies (56 §4.2): `pickupWaitHours` only when set,
`subscriptions` only when there is a line, `perIteration` only on a step with its own. Same function
both ways, so they can't drift.

## 4. The collapsed card: nothing

**Decision: no pill, no glyph, no echo on the collapsed shell, and no echo on the expanded shell
either** (the per-input word is the echo). Zero marks stays invisible; so do nine.

Why not one pill ("any figure on the step is assumed"):

1. **The matrix argument.** The collapsed pill row's cells are taken: round solid neutral (cost,
   count, people), round solid warm (must-stay-human), square outline (risk marks), round outline
   (flow state). The one free cell is square solid. Spending it on a hedge that sits **next to the
   cost pill** puts the disclosure on the canvas's money figure, which is exactly what 56 §3.3 decided
   against ("hedging on every money figure everywhere is noise").
2. **A pill can't say which figure.** It would say "something on this step", and 56 §1 rejected the
   one-boolean form for that very reason: the useful fact is *which* inputs, and that lives in R2 and
   the Gaps group.
3. **It rewards silence.** On the trial 9 of 9 priced steps would carry it: a wall of identical pills
   on the candid document, none on the seed. 56 §3.2 refused the lane-chart ring for the same reason.
4. **The collapsed row is already the most crowded surface in the product** (flow state, tool,
   cost, count, people, must-stay-human, up to four risk marks).

Where it is visible on the canvas: expanded cards, at each input, in words. That is where an author
works, and it's enough for "clearable where you edit". The reader of a finished map reads Analysis.

## 5. Analysis strings

Plain names, used everywhere below (the unit is live from `iterationUnit()`):

| Token | Plain name in a sentence |
|---|---|
| `manualMinutes` | by-hand minutes |
| `perIteration` | times per {unit} |
| `people` | number of people |
| `humanShare` | human share |
| `api` | API price |
| `runs` | the default runs per {unit} |
| `rate` | the loaded rate |
| `pickupWaitHours` | the average wait per pickup |
| `subscriptions` | the seat prices and counts |

List joining, everywhere: "a", "a and b", "a, b and c", in canonical vocabulary order.
Avoided throughout: unverified, unreliable, estimate, low confidence, TODO, and also **stated,
confirmed, verified, reliable** (56 §6 item 6). "Guess" and "guessed" are allowed but not used, so
the page has one word ("assumed") for one idea.

### 5.1 R1: the pipeline line (Cost, under the money line, above the findings)

Names only `runs`, `rate`, `subscriptions` (in that order). Never `pickupWaitHours`. If none of the
three is listed, it doesn't render, including when `pickupWaitHours` is the only token.

> **"{List} {is/are} marked as assumed. Every figure that uses {it/them} is computed from {it/them}
> as entered."**

| Listed tokens | Rendered |
|---|---|
| `runs` | "The default runs per sprint is marked as assumed. Every figure that uses it is computed from it as entered." |
| `rate` | "The loaded rate is marked as assumed. Every figure that uses it is computed from it as entered." |
| `subscriptions` | "The seat prices and counts are marked as assumed. Every figure that uses them is computed from them as entered." |
| `runs`, `rate` | "The default runs per sprint and the loaded rate are marked as assumed. Every figure that uses them is computed from them as entered." |
| all three | "The default runs per sprint, the loaded rate and the seat prices and counts are marked as assumed. Every figure that uses them is computed from them as entered." |

Verb and pronoun: one token: `runs`/`rate` take "is"/"it", `subscriptions` takes "are"/"them"; two or
more tokens: "are"/"them". Capitalise the first word.

Why not 56's claim spec ("Every figure below rests on them"): it overclaims. A step with its own
`perIteration` doesn't use `runs`; an agent step priced on the API doesn't use `rate`. "Every figure
that uses them" is true for any document (§12 item 1, decided).

Style: one paragraph, `.gap-group-note`'s look (`.72rem`, `--text-dim`, margin `0 0 6px`) or a
one-line alias of it. Not a card, no border, no icon, no colour.

### 5.2 R2: the per-finding clause

Appended as the **last sentence** of the finding card's own text, in the card's body weight and
colour (not dimmed: this is the disclosure, so it must read as well as the sentence above it).

> **"This rests on assumed {list}."**

Where `{list}` is the step's assumed inputs **that enter that figure**, in canonical order:

| Step type | Inputs that can appear in the clause |
|---|---|
| gate | by-hand minutes, times per {unit}, number of people |
| augmented | by-hand minutes, times per {unit}, number of people, human share, and API price **only when `mode` is `api`** |
| agent | times per {unit}, and API price **only when `mode` is `api`** |
| tool | never a concentration or a lever, so no clause |

Examples:

- The trial's Cursor step: "...54% of this process's cost ... This rests on assumed by-hand minutes,
  times per month and human share."
- A gate with only minutes marked: "This rests on assumed by-hand minutes."
- An agent on a subscription with `api` marked: no clause (the figure doesn't use it).

Rules, from 56 §3.1 and unchanged: the clause never changes the category, hides a card, suppresses a
lever, reorders findings or discounts a figure. Where it applies: **Cost concentration** and **Cost
lever** cards only (one clause per card, covering the concentration figure and the lever figure
together), plus the **Seats** finding.

**Seats finding**, when `subscriptions` is listed: "This rests on the assumed seat prices and counts."
(Same lead-in, with "the" because the plain name already carries it. It never lists steps.)

No clause on the "nothing flagged" entries, the EXTRA-minutes card, or any structural flag.

### 5.3 The Gaps group

Group order stays as 56 §3.2: after "No by-hand minutes recorded", before "No reasoning recorded".

> **Heading (`h4`):** Figures marked as assumed
>
> **Note (`.gap-group-note`):** "The document marks these numbers as assumed. Every figure on this
> page that uses them is computed the same way as any other."
>
> **Lead line** (plain paragraph, body colour, only when a document-level token is listed):
> "For the whole process: {list of the document tokens}." For example "For the whole process: the
> default runs per sprint, the loaded rate, the average wait per pickup and the seat prices and
> counts." All four tokens may appear here, `pickupWaitHours` included (56 §3.2 amended).
>
> **One `<li>` per step with a non-empty `config.assumed`:** `{nodeLink(title)}: {list}`, e.g.
> "Build in Cursor: by-hand minutes, times per month, human share". Here the list is comma-joined with
> **no "and"**, since each line is a scan target, not a sentence. Lists **every** assumed figure on
> the step, including an `api` mark on a subscription-mode step (R2 is silent on it; this list isn't,
> because it states what is marked, not what a finding rests on).

"The document marks" and not "the author marks": on a model-authored baseline the author is a model,
and the tool can't know. "A guess" is dropped from the spec's note for the same reason as elsewhere
(one word for one idea).

**Empty and all-clear.** The existing "Nothing missing that this page checks for." line must still
show when the assumed group is the *only* group: it's a disclosure, not a gap (56 §3.2, §9 Q5), and a
document whose only content here is a disclosure shouldn't lose its all-clear. So test emptiness over
the **other** groups, and render the assumed group after the all-clear line when it's alone. When
other groups exist, the order is as in 56. `isGapRow()`, `flaggedCount` and the lane chart are
untouched.

### 5.4 The Flow wait card's clause

When `pickupWaitHours` is listed, append one sentence **inside the card's main paragraph**, after the
last sentence of every state except "no pickups" (nothing there rests on it):

> **"The average wait per pickup is marked as assumed."**

Rendered, after "Flow efficiency: **31%**.": "The average wait per pickup is marked as assumed."
The formula line and the "per run" sub-line follow as before. In the "nothing waits" state (`h = 0`):
"... Work is picked up at once at every pickup, so nothing waits. ... The average wait per pickup is
marked as assumed." Legal: `0` can be marked.

Compare's "Waiting per run" / "Flow efficiency" rows get nothing (56 §3.3). Cost's R1 never names it.

## 6. Wire wording

### 6.1 `DOC_LEGEND.fields`: appended sentence

Same technique as the `advisory` sentence (`DOC_LEGEND.fields += "..."`):

> `config.assumed` (optional; agent, augmented, tool and gate steps) names which of this step's own
> figures the author assumed rather than was given: manualMinutes, perIteration, people, humanShare,
> api. List perIteration only on a step that sets its own; a step without one uses the document's
> runs. It changes no figure. The analysis names the assumed figures next to any finding that uses
> them. Absent means the author hasn't said either way, not that the figures were given. Say why in
> reasoning.

### 6.2 `DOC_LEGEND.assumed`: new top-level entry (beside `pickupWaitHours`)

> Optional list of the document-level figures the author assumed rather than was given, by name: runs,
> rate, pickupWaitHours, subscriptions. Same rules as config.assumed, and it changes no figure.
> pickupWaitHours can be listed only when it is set (0 counts as set), and subscriptions only when
> there is at least one seat line.

### 6.3 In-file readme, three edits (keep the ~80-column wrapping)

Procedure step 2 becomes:

```
2. Any number the person didn't give is listed as `ASSUMED: ...` before the JSON,
   repeated in that step's `config.reasoning`, and named in that step's
   `config.assumed` (or the document's `assumed`, for `runs`, `rate`,
   `pickupWaitHours` and `subscriptions`).
```

Procedure step 3 gains one sentence (decided, Kimmo 2026-10-07, §12 item 2):

```
3. Variants share `process`, `purpose`, `iteration`, `runs`, `rate`, `currency`.
   A shared `runs` or `rate` carries the same `assumed` mark in every variant.
```

`pickupWaitHours` is not mentioned here: it isn't a shared value (decision 59), so its mark isn't
either. Text only, like step 4's sentence: the tool never checks it, since that would need the
step-level correspondence decision 33 forbids (for document-level `runs`/`rate` the check would be
possible, but this stays a readme request, as decided).

Procedure step 4 gains one sentence, at the end of its existing text (after the `pickupWaitHours`
sentence):

```
   Minutes that move to another step in a variant keep their `assumed` mark: it
   moves with them.
```

The minimal example's `draft` step gains `"assumed": ["manualMinutes"]` after `"manualMinutes": 9`
(its reasoning already says "ASSUMED: 12 min by hand today"). It must still import with no
warnings. Mirror all four edits into `docs/design/product/in-file-readme.md`.

### 6.4 Import warnings (`where` prefix as the existing ones)

56 §4.2 says "belle words it". Same short, author-facing register as the `offFlow`/`pickupWaitHours`
warnings. Nothing here rejects a document.

| Case | Warning |
|---|---|
| on `trigger`/`output` | `` `assumed` only applies to agent, augmented, tool and gate steps — ignored. A trigger or output carries no priced figure. `` |
| not an array (step or document) | `` `assumed` must be a list of figure names, e.g. ["manualMinutes"] — ignored. `` |
| non-string entry | `` `assumed` entries must be text — an entry that wasn't was ignored. `` |
| unknown name (step) | `` `assumed` lists "{name}", which isn't a figure name — ignored. On a {type} step the names are: {this type's names}. `` |
| known name, wrong type | `` `{name}` isn't a figure on a {type} step — ignored in `assumed`. `` |
| `perIteration`, step has none | `` `assumed` lists `perIteration`, but this step has no count of its own — it happens `runs` times, so this was ignored. To mark that as assumed, list `runs` in the document's `assumed`. `` |
| unknown name (document) | `` `assumed` lists "{name}", which isn't a document figure — ignored. The names are: runs, rate, pickupWaitHours, subscriptions. `` |
| `subscriptions`, no seat lines | `` `assumed` lists `subscriptions`, but there are no seat lines to mark — ignored. `` |
| `pickupWaitHours`, none set | `` `assumed` lists `pickupWaitHours`, but no wait per pickup is set, so there is nothing to mark as assumed — ignored. `` |

`handoverHours` falls under "unknown name (document)". No alias, no special message (56 §4.2).

## 7. UI strings, in one place

| Where | String |
|---|---|
| Toggle glyph | `A` (a plain letter; `aria-hidden` is **not** set: it is the button's only visible content, and `aria-label` names it) |
| Toggle `aria-label` | "Assumed: by-hand minutes" / "Assumed: times per {unit}" (card; the unit is live) / "Assumed: number of people" / "Assumed: human share" / "Assumed: API price per run" / "Assumed: default runs per iteration" / "Assumed: loaded rate" / "Assumed: wait per pickup" / "Assumed: seat prices and counts" |
| Toggle `title`, not pressed | "Mark as assumed: a number you weren't given. Changes no figure." |
| Toggle `title`, pressed | "Marked as assumed. Click to clear the mark." |
| Toggle `title`, unavailable | the three in §2.3, §3.2, §3.3 |
| Word under the label (card, inspector rows) | "assumed" |
| Word under the API figure | "price per run assumed" |

"A number you weren't given" is the working definition of "assumed" in the readme (step 2), kept
so the control and the document speak the same way.

## 8. What this does not touch

- **Compare.** No row, no marker, no strip line (56 §3.3). The known cost (a variant that drops a mark
  reads as more certain) is carried by the readme step-3 and step-4 sentences, as decided.
- **Verdict bar, Est. cost chip, header stat row, savings block, node cost chips, ledger bars, lane
  chart (both), the Tool board.** No hedge, no tag, no colour. I'm not proposing the optional ledger
  row tag 56 §3.3 invites: R2 already sits on the one finding where it matters, and a tag on every
  bar is the wall §4.3 argues against.
- **No figure, category, lever, count or threshold moves** with or without marks (56 §6 item 4).

## 9. Accessibility

- Every toggle is a real `<button type="button">` with `aria-pressed` and a state-invariant
  `aria-label`. Native Space/Enter. The global focus ring applies.
- State is never colour-only: the word "assumed" is in the DOM (inside the input's `<label>`, so the
  input is announced "... assumed"), the border style differs, the fill differs, and `aria-pressed`
  says it.
- Unavailable is `aria-disabled`, focusable, with the reason in `title`. Known limit: a `title` is
  not shown on touch and some screen readers skip it. Crawl accepts that; the reasons are also the
  facts the visible hints state ("blank = same as runs (500)", "not set").
- The toggle is outside the `<label>`; the label's `for` points at the input, so clicking the label
  text still focuses the input and clicking `A` does not.
- Target size is 24x24px, with the 7px row gap as spacing. Above the file's other small toggles.
- R1/R2/Gaps/Flow-clause are plain text sentences. No new element depends on colour.

## 10. Grounding (what was and wasn't checked)

One live search (2026-10-07). Confirmed: financial-modelling convention flags hard-coded **inputs**
with blue font (formulas black, links green), explicitly to mark "an assumption that can be changed",
a convention about the *kind of cell*, applied to every typed number alike. That is why this spec
doesn't recolour the numbers: in that convention a guessed rate and a rate read off a contract are
both blue, so it can't carry the one fact this field exists for. **Not checked:** how spreadsheet or
planning tools mark "this input is an assumption" per cell (cell notes, assumption tabs, per-cell
flags), or any survey of toggle placement. The form here rests on the layout arithmetic, the file's
own toggle vocabulary and 56's constraints, not on a surveyed convention.

## 11. Acceptance checks (UX, for `data` alongside 56 §6)

1. Gate, augmented, agent and tool cards show exactly the toggles in §2.3. Trigger and output show
   none. No new toggle *row* on any card.
2. Pressing a card toggle writes `config.assumed` in canonical order, deletes the key when emptied,
   never writes `[]`, creates one undo entry, and returns focus to the same toggle. Undo/redo restores
   it. A click on an `aria-disabled` toggle creates no undo entry.
3. Typing in Minutes, People, Human share or Times never calls `renderNodes()`, never loses focus,
   never changes `assumed` **except** Times going blank (§2.4), which clears `perIteration` from the
   list and patches the toggle in place.
4. The toggle is never inside a `<label>`; the input's accessible name ends with "assumed" when marked.
5. People and Times stack; an expanded gate card is fully inside its node box and the canvas size.
6. Runs, Rate, Wait per pickup and Subscriptions toggles are static markup, survive
   `renderInspector()`/`renderSubscriptions()`, and round-trip through `persist()`, `loadWorkspace()`,
   undo and pipeline switching (the previous pipeline's marks never leak). `#pickupWaitInput` empty
   or invalid: unavailable and the mark cleared; `0`: available.
7. An export from the UI re-imports with **no** warnings, including after: clearing Times while marked,
   emptying the wait box while marked, removing the last seat line while marked.
8. The API toggle is on the inspector agent row only, available in both modes, survives a mode
   switch, appears in no R2 clause on a subscription step, and appears in the Gaps list.
9. Every §5 string renders exactly as written, for each row of R1's table; R1 never names
   `pickupWaitHours` and doesn't render when it is the only token.
10. Gaps: the group sits after "No by-hand minutes recorded" and before "No reasoning recorded"; with
    only this group present, "Nothing missing..." still shows; the lane chart and the section's
    flagged count are unchanged.
11. A grep of all new strings finds none of: unverified, unreliable, estimate, low confidence, TODO,
    stated, confirmed, verified, reliable, and no `✓` on the toggle.
12. Scrum seed: byte-identical before and after; no toggle is pressed on it.
13. The readme's step 3 carries the §6.3 sentence, steps 2 and 4 and the example carry their edits,
    and the example still imports with no warnings.

## 12. Decided (Kimmo, 2026-10-07)

All four answered as recommended or as directed, relayed by the coordinator. Decision 56 is not
edited here; hal records the cross-reference there.

1. **R1 wording and the legend sentence. Decided (Kimmo, 2026-10-07): accept both.** 56's quoted R1
   ("Every figure below rests on them") overclaims: a step with its own `perIteration` doesn't use
   `runs`, and an API-priced agent doesn't use `rate`. R1 reads "Every figure that uses them is
   computed from them as entered." (§5.1). 56's quoted legend sentence ended "Absent means not
   stated, not confirmed", which uses two words 56's own acceptance item 6 bans about a figure; it
   reads "Absent means the author hasn't said either way, not that the figures were given." (§6.1).
2. **Marks on shared values. Decided (Kimmo, 2026-10-07): add the readme clause.** Readme step 3
   says variants share `runs` and `rate`; without a carried mark, a variant sharing an assumed `runs`
   reads as more certain, the same laundering 56 §8.4 describes for minutes. Final sentence, appended
   to step 3 (§6.3): "A shared `runs` or `rate` carries the same `assumed` mark in every variant."
   Text only; no tool change. `pickupWaitHours` is not a shared value (decision 59), so it isn't
   named.
3. **Times clears its mark when blanked. Decided (Kimmo, 2026-10-07): accepted, and it is not the
   auto-clear 56 §8.5 refuses.** 56 §8.5 refuses to treat a *typed number* as proof the figure is now
   known. Blanking Times deletes the number: the step goes back to inheriting `runs`, so the mark has
   nothing to qualify, and import would drop it with a warning anyway. It is the one mark that clears
   without a click (§2.4); editing any figure that still has a value never touches its mark. The same
   reasoning covers emptying `#pickupWaitInput` and removing the last seat line (§3.2, §3.3).
4. **Toggle glyph. Decided (Kimmo, 2026-10-07): a plain "A" in the square, not `≈`.** `≈` read as
   "approximately", a near neighbour of the banned "estimate". The letter carries no meaning of its
   own; the word "assumed" beside it when pressed, the `title` and the `aria-label` name what it
   stands for (§2.2, §7). Applied to every glyph, tooltip and rationale in this spec.

## 13. Crawl slice, and what is deliberately later

**Ship together (one unit, per 56 §6):** §2-§3 write surface and persistence, §4 (nothing), §5 strings,
§6 wire wording and warnings, with 56's validation and readers. A write surface with no readers is
decoration; readers with no write surface go stale the first time a client confirms a number.

**Optional, small, cut first:** focus return after a toggle (§2.4 step 6); the title reasons on
unavailable toggles (the visible hints still carry the facts).

**Not built, not designed:** a collapsed-card pill or any canvas-wide indicator (§4); a ledger row tag;
a Compare marker; ranking assumed figures by the cost they carry (56 §8.3: "the assumption worth
checking first", not proposed); per-seat-line marks; `iteration` in the vocabulary (56 §9 Q4); an
"assumed" filter or a "show only assumed" canvas mode; any colour on any assumed figure.

## 14. What I didn't settle

- **Whether `data` renders the card toggles as `aria-pressed` buttons or a `role="switch"`.** I kept the
  file's own convention (`aria-pressed`), same as `ux/25` §8.
- **The id scheme for card inputs** (§2.2). Any unique scheme works; `data` owns it.
- **How the toggle looks at 112px label width in the built result.** From arithmetic only (§1 item 2,
  front matter). If the minutes label reads badly there, the least-bad fix is stacking the toggle
  *under* the input's row on that one card type, not shrinking anything.
- **Whether R1 should name which findings it covers.** It doesn't: "every figure that uses them" is
  already the claim, and a list would repeat R2.
