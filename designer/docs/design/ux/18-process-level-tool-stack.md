# 18 — Tools view becomes a process-level tool stack

> Owner: belle · Status: **decided 2026-09-25 — ready to build.** Static mockup at
> `docs/design/ux/18-process-level-tool-stack.mockup.html` — open it to see the design, not just
> read it. Reviewed by Kimmo against the mockup on 2026-09-25; his second-pass corrections are
> folded into the text below (marked inline where they overturn an earlier call).
> Trigger: Kimmo's direction, 2026-09-25 (verbal, captured in the task brief, one mid-task
> correction on product-vs-step-type identity, an "all recommended" on every open item in the
> first draft's §10, and a mockup-review pass that reverted one of those six calls — see §6/§10
> item 1). Supersedes the *board* half of `docs/design/decisions/32-tool-identity-on-nodes.md`
> and `docs/design/ux/14-tool-identity.md` (§3–§8 of that spec — the generated board). Does **not**
> touch either doc's §1/§2 (the `config.toolKind`/`toolModel`/`toolRuntime` field, its validation,
> its node-side picker, its collapsed chip) — those stay exactly as shipped, and no canvas/node/
> schema change is proposed anywhere in this document. Also reads
> `docs/design/decisions/33-variant-lineage-and-comparison.md` and `docs/design/ux/13-compare-view.md`
> for the grouping/level machinery this spec reuses rather than reinvents.
> Checked against `index.html` 2026-09-25: `TOOL_DEFS`/`STAGES`/`MODELS` (1544–1598),
> `boardIdentityOf`/`boardCardKey`/`toolIdentityLabel`/`boardGroupCards`/`renderStageBoard`
> (2916–3055), `setView` (3057–3081), `pipelineGroupOf` (5778–5782), `switchPipeline`
> (5801–5805), `jumpToNode` (5366–5375), `LEVELS` (1504), `uniq` (6031–6035), Compare's
> grouping/cap/ordering pattern (5851–5890, `docs/design/ux/13-compare-view.md` §3.4), the CSS
> tokens used by the mockup (`:root` 95–147, `.board-*` 358–410, `.mode-toggle`/`.view-toggle`
> 649–665, `.analysis-level-pill` 983–989, `.stage-band[data-stage=…]` 438–442, `TOOL_ICONS`
> 1528–1543, including `linear` at line 1530).
> **Coordinated with `data`:** as part of this ship, `data` is retyping the seed's `ticket-board`
> step from `toolKind: "custom"` to `toolKind: "linear"` in the built-in Scrum baseline seed and in
> `pipelines/02-scrum-sdlc-baseline.json`/`04-scrum-sdlc-crawl.json`/
> `05-scrum-sdlc-walk.json` — see §5.7 and §12.

## 0. What this is, in one paragraph

The Tools view stops being a per-pipeline board and becomes a **per-process** one: it reads every
pipeline in the current pipeline's `process` group (the exact grouping Compare already uses,
`pipelineGroupOf()`) and shows, once, every **tool/product** named anywhere across that whole
group. Columns fold the five canvas stage lanes down to three — **Intent · Build · Run** — but the
canvas itself keeps its five lanes unchanged; this is a display regrouping on the Tools view only.
Each card gains a **level badge list** (which of Baseline/Crawl/Walk/Run named this tool) and the
whole view gains a **level filter** (multi-select chips, default All). A card is identified by
**which product it is**, never by the step type that named it and never by a model's price tier —
so an `agent` step running `config.model: "Claude — Opus-class"` and a `tool` step with
`toolKind: "claude"` both contribute to **one Claude card**, and "Agent is not a tool" means the
card must never read "Agent" or "Opus-class" as its label, only "Claude." §5 works out that
mapping for every `MODELS` entry against `TOOL_DEFS`.

Everything below is still read-only, still derived on every render from documents already in the
store, still writes nothing, still shows no cost figure. No `localStorage` key, no export/import
change, no node-level or canvas change. Schema impact: **none required** — see §9.

**Status of every open question:** the first draft's §10 had six items; Kimmo accepted every
recommendation ("all recommended"). A second pass, against the built mockup, made three further
corrections: the ticket-board seed step gets a real `toolKind` instead of `custom` (§5.7), the
mockup's "Group:" line is too verbose (§12), and — reversing the earlier call — **the third column
is named "Run," not "Ship."** That reversal reopens the naming collision with the level-filter
chip; Kimmo's instruction is to leave it open and deal with it later (§6/§10 item 1). Nothing else
in §10 changed.

---

## 1. Grouping: process level, reusing Compare's exact mechanism

**Don't invent a second grouping function.** `pipelineGroupOf(p)` (index.html 5778) already does
precisely what this view needs: given the open pipeline, return every stored pipeline whose
`process` field normalizes (via `slug()`) to the same value, or `[p]` alone if `process` is unset.
The Tools view calls this same function, the same way Compare does.

- **Group of one** (no `process` set, or alone in its group): **decided — the board still
  renders, scoped to that one pipeline.** This is not an error state, it's what every pipeline
  looks like today before anyone sets `process`. §7.2.
- **Group of two or more**: the board is the union of every named product across every member, per
  §4's dedup rule.
- No cap on group size for this view (unlike Compare's hard 4-column cap) — there's no column-per-
  pipeline layout here to run out of room; a product named in six variants is one card with six
  badges worth of information, not six columns.

---

## 2. Three columns: Intent → Build → Run

`config.stage` keeps its five values and its one true source (drag a node into a canvas stage
band — nothing here changes that; **confirmed, not touched**: the canvas's five lanes, their
widths, `renderStageBands()`, drag-to-assign, `autoLayout()`'s stage-aware sort all stay exactly
as they are). This view folds those five into three **display-only** columns:

| Canvas stage(s) | Tools-view column |
|---|---|
| `plan` | **Intent** |
| `build`, `test` | **Build** |
| `deploy`, `operate` | **Run** |

A product card's column is computed the same way its lane is computed today — read the
originating node's `config.stage`, map it through this table. Because dedup now happens across
both stages *and* both step-type sources (§5), a product used across `build` and `test`, or named
by both an agent step and a tool step, still collapses to one card per column as long as every
occurrence maps to the same column — see §8.1 for the exact key.

**"Intent" — decided, kept as new vocabulary.** It is not a `STAGES` label anywhere else in the
file; it's introduced on this view only, to avoid calling the first column "Plan" next to columns
that no longer mean what `STAGES` means. It reads as *what this step is for* (plan-stage work is
about deciding what to build), matching the register `config.stage`'s own labels already use (a
plain noun, not a verb).

**The third column is named "Run" — reverted, and the resulting collision with the level-filter
chip is accepted for now, not resolved.** An earlier pass renamed this column "Ship" specifically
to avoid duplicating the word "Run," which also names an ambition level (§4). Kimmo reviewed that
against the mockup and reversed it: the column is "Run" again. See §6 for the full record of what
was tried and why it's deferred rather than fixed here.

---

## 3. Badges: which pipeline(s), by level

Each card gets one badge per **distinct level** it appears under, across the members of the group
where that product+column key is present — not one badge per pipeline. Two crawl-level variants
that both use GitHub produce a `[Crawl]` badge, not `[Crawl · Crawl]`.

```
[GitHub]                                    Crawl · Walk
```

- Badge order follows `LEVELS` (`baseline`, `crawl`, `walk`, `run`), same order Compare already
  uses for columns — one more place in the file where "level order" means the same four-item
  sequence.
- An unleveled member (`level: ""`/absent) contributes no badge text of its own; if that's the
  *only* member using a product, the card shows no badge row at all (an absent fact stays absent,
  same "only for what exists" rule every other chip in this file follows) — never a badge reading
  blank or "—".
- Reuses `.analysis-level-pill`/`.tag-pill`'s existing visual vocabulary (already used for the
  Compare column-header level pill) — no new pill shape.
- **Badges are read-only labels, not a second filter surface.** Clicking a badge does nothing;
  clicking the card (or a step name inside it, §8) is the only interaction, same as the existing
  board.

---

## 4. Filter: level chips, multi-select, default All

A row of chips above the columns:

```
[All]  [Baseline]  [Crawl]  [Walk]  [Run]
```

- **Multi-select**, not radio — Kimmo's own example ("Walk + Run") requires more than one
  selectable at once. `All` is its own chip, mutually exclusive with the other four (selecting any
  specific level deselects `All`; deselecting every specific level falls back to `All` rather than
  showing nothing) — the same "a filter with nothing selected must never mean 'show nothing'" rule
  this codebase already follows for every other absent-state chip.
- **Default: All.** Opening the view with no filter applied shows the whole group's stack, same as
  today's single-pipeline board shows everything in that one pipeline.
- Filtering by level filters **which pipelines' nodes feed the board**, not which cards are shown
  after the fact — a card whose only member is a Crawl-level pipeline disappears entirely when
  `Crawl` is deselected, rather than staying visible with an empty badge. This keeps the badge row
  (§3) and the filter in sync by construction: what's badged is what's currently included.
- Session-only state, not persisted, not part of the document — same treatment `analysisAxis`
  and `nodeCollapsed` already get (module-level variable, reset on view entry / pipeline switch).
- Chips reuse the existing filter-chip visual language already established for risk-mark toggles
  (`.tag-pill`-family buttons with an active/pressed state) rather than inventing a new control.

**This chip row's `[Run]` label is the same word as the "Run" column header (§2) — a known,
accepted collision, deferred, not resolved.** See §6.

---

## 5. Product identity: what a card is named, regardless of which step named it

**Corrected per Kimmo, 2026-09-25:** this is not "only `tool` nodes produce cards." It is: **a
card is the product**, and the tool board must never label a card by the step's *type* (agent vs.
tool) or by a model's *price tier* (Sonnet vs. Opus). "Agent is not a tool" is a rule about what
the card is allowed to say, not about which step types are allowed to contribute one.

### 5.1 Two sources, one mapping, merged into one identity space

| Source | What it names today | What this view reads it as |
|---|---|---|
| `tool` node, `config.toolKind` (+ pair for `selfhosted_llm`) | which `TOOL_DEFS` entry | the product directly — unchanged |
| `agent`/`augmented` node, `config.model` | which `MODELS` entry (a vendor **and** a price tier, e.g. "Claude — **Opus**-class") | **only the vendor/product half** — the tier is discarded for board purposes, per the table below |

### 5.2 The `MODELS` → product mapping, worked out entry by entry — decided, ships as-is

| `MODELS[].name` | Product identity | Merges with `TOOL_DEFS` kind | Outcome |
|---|---|---|---|
| `Claude — Sonnet-class` | Claude | `claude` | clean |
| `Claude — Opus-class` | Claude | `claude` | clean — **this is the case that collapses Sonnet and Opus into one "Claude" card**, and it's also the case that answers Kimmo's original example: any pipeline in the group naming either Claude tier surfaces one Claude card |
| `GPT — mainstream` | GPT | *none — `TOOL_DEFS` has no OpenAI/GPT entry* | **decided: renders as its own view-only card (§5.3)**, never merges with a `tool`-node card since no matching `toolKind` exists |
| `Gemini — mainstream` | Gemini | *none* | same treatment as GPT — decided |
| `Small/fast model` | **none** | — | **decided: no card, silently.** This entry names a price/latency *tier*, not a product — there is no vendor to point a card at. Rendering a card for it would either invent a fake product name or reintroduce the "labelled by tier" mistake this whole rule exists to forbid. It is not a `custom` card either: `custom`'s label is the node's own title, which is a fact about one step, not a shared product identity multiple steps could merge under |
| `Open-source, self-hosted` | Self-hosted LLM, **unpaired** | `selfhosted_llm` — but only the *unpaired* variant (`selfhosted_llm:?:?`) | clean in kind — merges with a `tool` node's `selfhosted_llm` card only if that tool node also has no `toolModel`/`toolRuntime` picked; a paired card stays separate, per decision 32 §3.2's existing rule |

### 5.3 View-local product identities for GPT and Gemini — decided, ships as-is

Two of the five `MODELS` entries (`GPT`, `Gemini`) are genuine products missing from `TOOL_DEFS`,
not tier names — they deserve a card, they just have no existing kind to merge into. This spec
uses a small, **view-only** lookup, `MODEL_PRODUCT`, that names a product identity and a label for
board purposes without touching `TOOL_DEFS`, the node picker, or any document field:

```js
var MODEL_PRODUCT = {
  "Claude — Sonnet-class":    "claude",          // merges with TOOL_DEFS "claude"
  "Claude — Opus-class":      "claude",           // merges with TOOL_DEFS "claude"
  "GPT — mainstream":         "product:gpt",       // no TOOL_DEFS match — stands alone
  "Gemini — mainstream":      "product:gemini",    // no TOOL_DEFS match — stands alone
  "Open-source, self-hosted": "selfhosted_llm:?:?" // merges with an unpaired tool-side card only
  // "Small/fast model" is deliberately absent — see §5.2, no card
};
```

`"product:gpt"`/`"product:gemini"` are namespaced so they can never collide with a real
`TOOL_DEFS` kind string (mirroring the existing `"custom:"`/`"selfhosted_llm:"` namespacing
convention `boardIdentityOf()` already uses). Their card labels are just `"GPT"`/`"Gemini"` — the
vendor name, not the model tier. **This is display-only and ships with the view; it makes no
change to `TOOL_DEFS`, no new node-picker option, no schema field.** If GPT or Gemini later need to
be named on a `tool` node too, that's a separate, small decision, not required to ship this view
— not raised again here since it's an accepted interim state, not an open question.

### 5.4 The label: "Claude," never "Claude Code" — decided, ships as-is

`config.model` names the model/vendor family — it says nothing about which product interface
(Claude Code, the Claude app, a raw API call, some other agent framework) actually ran it, and a
`tool` node naming `toolKind: "claude"` carries the same ambiguity (`TOOL_DEFS`'s own label for
that kind is already just `"Claude"`, tip: *"LLM for drafting, review, agents"* — not scoped to
the CLI product specifically). Labeling the merged card "Claude Code" would assert a more specific
fact than either source actually states, on every occurrence, including the ones that are plainly
just an API call. "Claude" is the honest, already-shipped label (`TOOL_DEFS`'s own text) and it's
also the label needed for the merge in §5.2 to make sense — the whole point is that the vendor is
what's shared, and the vendor is what "Claude" names.

### 5.5 What this resolves from the original brief

The earlier draft of this spec treated "the coding agent is modeled as an `agent` node with
`model: 'Claude — Opus-class'`, so it never appears on the board" as an open problem needing a
schema change. **It's resolved by §5.2–§5.4 with no schema change**: that step's model maps to the
product identity `claude`, which is exactly the card Kimmo's own example expects to see, and the
mockup (§12) shows it firing on the real crawl and walk documents.

### 5.6 What does *not* change

- The node-side picker (`toolKindFieldHtml()`), its collapsed chip, its discrete-toggle path,
  `TOOL_DEFS`'s vocabulary, `validatePipeline`'s handling of `toolKind`/`toolModel`/`toolRuntime` —
  all untouched. This spec only changes what the *board* reads and how it labels what it reads,
  not what a node can carry.
- `agent`/`augmented` nodes keep `config.model`, priced exactly as today. Nothing here changes a
  cost figure, an Analysis figure, or a Compare row — `MODEL_PRODUCT` is read only by this view.
- No card is ever labelled "Agent," "Augmented," "Opus-class," or "Sonnet-class." The step-type and
  tier facts still exist in the document and on the canvas; they simply aren't what names a card
  here. (A muted per-step note in the expanded list — "this step is an agent step" vs. "this step
  is a tool step" — is optional decoration, not required; see §8.2.)

### 5.7 A vague card is a document problem, not a view problem — new, per Kimmo's mockup review

The mockup's first pass showed a `custom` card labelled by the ticket-board step's own title,
truncated to `"Ticket system: board and transiti…"` — technically correct per §5.2's `custom`
rule (the label is the node's own title), but a poor first impression of the feature, and not
because the view did anything wrong.

**The general point, stated once so it doesn't need re-litigating per card:** `toolKind: "custom"`
is the escape hatch for a genuinely unnamed tool (decision 32 §2's *"a real answer, not a
shrug"*), not a default to reach for when a real `TOOL_DEFS` entry exists. A vague-looking `custom`
card is telling the truth about what the document says — the fix is in the **document** (pick the
real `toolKind`, or accept the escape hatch and give the step a title that reads well as a card
label), never in the view. The view must not special-case long titles, truncate more or less
aggressively, or otherwise paper over a vague `custom` card — that would hide the fact that an
author left a tool unnamed, which is exactly the "only for what exists" honesty this whole feature
depends on (§5.2, §9).

**The concrete case, resolved by `data` in the document, not by this view:** the Scrum SDLC seed's
`ticket-board` step described a real ticket system ("Jira/Linear" in its own field text) but was
typed `custom`. `data` is retyping it to `toolKind: "linear"` in the built-in seed and in
`pipelines/02-scrum-sdlc-baseline.json`/`04-scrum-sdlc-crawl.json`/
`05-scrum-sdlc-walk.json` as part of this ship — a one-line node edit, no schema change, no
migration (decision 32 already treats `toolKind` as freely re-settable). The mockup (§12) is
updated to show the resulting **Linear** card (`TOOL_ICONS.linear`, index.html line 1530) in place
of the earlier `custom` card, so the shipped worked example demonstrates a real `TOOL_DEFS` match
rather than the escape hatch.

---

## 6. The naming collision: a "Run" column beside a "Run" level chip — deferred, not resolved

**Reopened and deliberately left open, 2026-09-25.** The first draft flagged this collision,
recommended renaming the column to "Ship," and Kimmo accepted that recommendation in his first
"all recommended" pass. Reviewing the built mockup, he reversed it: **the column is named "Run"
again**, matching `deploy`+`operate` work exactly as Kimmo originally wrote it, and the resulting
overlap with the level-filter chip's own "Run" is something **he will deal with later, not
something this spec resolves.**

**What this means for `data`:** build the column as "Run," build the filter chip as "Run," and do
not apply the "Ship" rename or any other disambiguation from the first draft's §6 options. The
collision is real and is recorded here as a known, accepted state — not silently reintroduced,
not quietly fixed with a synonym nobody asked for.

(For the record, since it explains what was tried: the original §6 offered three options —
rename the column, caption the filter row, or accept the collision as-is — and recommended the
first. That option shipped in the mockup's first pass, was reviewed, and was reverted. If a future
pass wants to revisit disambiguation, those same three options are still the candidates; nothing
about trying "Ship" and reverting it rules any of them back in or out.)

---

## 7. States

### 7.1 Populated board (2+ members with 1+ identified product between them)

```
[All]  [Baseline]  [Crawl]  [Walk]  [Run]

INTENT                    BUILD                     RUN
(empty if no step         [Linear]                  [CI runner]  ci
 is stage:plan)             Baseline · Crawl · Walk    Crawl · Walk
                           [CI runner]  ci
                             Baseline · Crawl · Walk   [Sentry]  sentry
                           [Claude]                     Baseline · Crawl · Walk
                             Crawl · Walk
```

(This illustrative sketch's "Linear"/"CI runner"/"Sentry"/"Claude" labels match the real Scrum
SDLC group once `data`'s §5.7 seed change lands — the actual board, derived by hand, is in §12/
the mockup. "RUN" here is the column header per §2/§6, immediately below a filter row whose own
`[Run]` chip is the ambition level — the collision named in §6, not disambiguated in this
diagram.)

Empty columns still render their coloured header (the existing "empty Plan lane is itself a
finding" rule, decision 32 §6.3, carries over unchanged to Intent/Build/Run — an empty Intent
column on a whole process, across every variant, is a stronger finding than an empty Plan lane on
one document, not a weaker one).

### 7.2 Group of one (no `process` set, or alone in its group) — decided

Same two empty-state copy variants the Compare view already ships (`compareEmptyHtml()`'s A/B
text) do **not** apply here — Compare's empty state is "nothing to compare," this view's
group-of-one state is "the board for the one pipeline you have," and it renders the board, not an
instructional message, scoped to that single pipeline. This is a behavior difference from
Compare's pattern, stated because it's easy to copy the wrong precedent: **the Tools view has no
"too small to show" state** — one pipeline, zero `process` set, is exactly today's shipped
behavior and stays exactly that. Only the *fold* (five stages → three columns), the *product
mapping* (§5), and the *filter chips* (now filtering a group of one, functionally a no-op beyond
hiding the whole board if the one member's level is deselected) apply on top.

### 7.3 Unstaged tool/agent steps

Unchanged in kind from the existing shipped behavior (decision 32 §3.1/§7's "unplaced" region):
a step with an identified product but no `config.stage` has no column to land in and must not
vanish. It goes in the same sixth "Not yet placed in a stage" region, below the three columns now
instead of below five, with the same badge treatment as any other card. `belle`'s original
reasoning for why this can't just be folded into the nearest column (decision 32 §3.1: *"may not
vanish"* — a stage-less step has genuinely stated no stage, and Intent/Build/Run is itself derived
from stage, so there is nothing to fold it into) still holds, and now applies to agent/augmented
steps too, not only `tool` steps. **In the real Scrum SDLC group, this region is empty** — every
node in all three documents carries a `config.stage` — so the mockup shows no unplaced region at
all, per its own "don't invent" instruction.

### 7.4 Unidentified steps

Same quiet, non-warning count line the shipped board already has
(`boardUnidentifiedNoteHtml()`), widened to cover both sources and counted **across the whole
filtered group**: a `tool` step with no `toolKind`, or an agent/augmented step whose `model` has no
entry in `MODEL_PRODUCT` (today, only `"Small/fast model"`) both count — *"8 steps across this
group name no tool yet."* Same banned-word list carries over (`ux/14` §5.4): no "missing,"
"incomplete," "unconfigured," "required," "please," "fix." **In the real Scrum SDLC group, this
count is zero** — every `tool` step across all three documents carries a `toolKind` (including
`ticket-board`, once §5.7's `linear` retype lands), and every `agent`/`augmented` step uses a
mapped Claude model — so the mockup renders no note at all, rather than fabricating a non-zero
example.

### 7.5 Whole-board empty (nothing identified anywhere in the filtered group)

Same `.board-empty` treatment as shipped, copy adjusted to name the process rather than "this
process" singular when the group has more than one member: *"This process names no tools yet,
across any of its N designs."* Falls back to the existing single-pipeline wording when the group
is size 1.

---

## 8. Dedup and jump links across pipelines and step types

**Confirmed by Kimmo against the mockup, 2026-09-25: one card per `(identity, column)` is fine for
now**, even where the same tool would produce a separate card in a different column (e.g. "CI
runner" appearing once in Build and once in Run/Ship, per §2's fold) — no further collapsing
across columns is wanted at this time. This is the shipped rule, unchanged from the first draft;
recorded here because it was explicitly reviewed and kept, not merely inherited by default.

### 8.1 Card key: `(product identity, column)`, now spanning sources and pipelines

The grouping key becomes: resolve each node's product identity — via `toolKind`(+pair) for `tool`
nodes, via `MODEL_PRODUCT[config.model]` for `agent`/`augmented` nodes (§5.2/§5.3), `null` for
anything else (gate/trigger/output, or an unmapped model like `"Small/fast model"`) — then key by
`(identity, column)` across **every node in every member pipeline currently included by the
filter**, regardless of which step type or which document it came from. This is the mechanical
change from the shipped `boardIdentityOf()`/`boardCardKey()`: same shape, wider input (multiple
pipelines) and a merged identity function (§5) instead of two disjoint branches that never
overlapped.

### 8.2 Step list, now labeled by pipeline (and, optionally, by step type)

Because steps can now come from more than one document and more than one step type, each step
entry in an expanded card must say **which pipeline** it's from — today's shipped card
(`boardCardHtml()`) has no such label because it never needed one:

```
[Claude]                                           Baseline · Crawl · Walk
  Scrum SDLC — crawl · Implement the story (agent)
  Scrum SDLC — walk · Implement the story (agent)
  Scrum SDLC — walk · Ticket triage helper (tool)
```

Reuses the existing `.board-card-step` button shape with a second, muted line/prefix for the
pipeline name — same "shape carries the extra fact, not colour" rule this file already applies
everywhere else (risk marks, off-flow). The trailing `(agent)`/`(tool)` tag is **optional**: it's a
genuinely useful disambiguator once a card merges both sources, but per §5.6 it must never appear
as the card's own identity or headline — only as a small, muted, per-step annotation inside the
already-expanded list, never as the thing that names the card. The mockup includes it, since it
costs nothing and the real data has several merged cards where it's informative.

### 8.3 Jump: switch pipeline first, then jump

`jumpToNode()` (index.html 5366) operates on the currently-open workspace's DOM — it cannot jump
into a node that belongs to a pipeline that isn't loaded. Clicking a step whose pipeline isn't the
one currently open must do what Compare's column-header click already does (index.html ~5934,
`ux/13` §3.2): call `switchPipeline(pipelineId)` (persist current → swap `currentId` →
`loadWorkspace()`) and *then* `jumpToNode(nodeId)` — the exact two-call sequence already
established, reused rather than reinvented. If the step belongs to the pipeline already open,
skip the switch and jump directly (no visible pipeline-swap flicker for the common case). The
static mockup cannot demonstrate a real jump (there is no live workspace to switch), so its step
buttons are inert by design — noted in the mockup itself rather than faked with a scroll-to-nowhere
click handler.

---

## 9. Read-only, derived, no cost, no schema change

Confirmed, carried over from decision 32 §3.4/§4 and restated because this spec changes the
board's *scope and merge logic*, not its *posture*:

- **No cost figure anywhere on any card**, unchanged.
- **No stored state.** Computed live on every render from `nodes` across the group's member
  pipelines (read from the `pipelines` store, not the open workspace, for every member except the
  one currently open) — the same "derived, not stored" posture `renderAnalysis()`/Compare already
  have. No new `localStorage` key.
- **No document/schema change required.** `config.stage`, `config.toolKind`/`toolModel`/
  `toolRuntime`, `config.model`, and `process` (decision 33) all already exist and already mean
  exactly what this spec needs them to mean. The Intent/Build/Run fold and the `MODEL_PRODUCT`
  mapping (§5.3) are both display-side lookup tables, not new fields — **do not add a
  `config.column` or a `config.product`**; either would create a second place this information
  lives and a way for it to disagree with `config.stage`/`config.model`. The one optional follow-up
  this spec surfaces (§5.2: real `TOOL_DEFS` kinds for GPT/Gemini, so a `tool` node could name them
  too) remains **not authorized here** — it needs its own small decision if Kimmo wants it later,
  and the view ships correctly without it. The `ticket-board` retype (§5.7) is a data edit, not a
  schema change — `toolKind` already accepted `linear` before this spec existed.
- **Filter state and column-fold are view-local, session-only, never persisted** — same treatment
  `analysisAxis` gets.

---

## 10. Decisions Kimmo made, 2026-09-25

Every item below was an open question in the original draft; Kimmo accepted every recommendation
on first pass ("all recommended"). A second pass, against the built mockup, corrected item 1.
Kept here as the record of what was asked and what was decided, not as a live open-items list —
nothing in this section is still pending, **except item 1's collision itself, which is explicitly
deferred rather than closed.**

1. **The naming collision (§6). Reopened on mockup review, now deferred, not resolved.** First
   pass: rename the column to "Ship." Second pass, after seeing the mockup: reverted — the column
   is **"Run,"** matching Kimmo's original wording, and the resulting overlap with the level
   chip's own "Run" is a **known, accepted collision he will address later**, not a defect in this
   spec. Do not silently reintroduce "Ship" or any other disambiguation without a fresh
   instruction.
2. **The "Intent" label (§2).** Decided: kept as new, view-only vocabulary. Unchanged by the
   second pass.
3. **Group-of-one shows the board directly** (§7.2). Decided: yes, matching today's shipped
   default. Unchanged by the second pass.
4. **`"Small/fast model"` gets no card** (§5.2). Decided: confirmed — no card, silently, rather
   than a generic "Unnamed model" card. Unchanged by the second pass.
5. **GPT/Gemini as view-only identities with no `TOOL_DEFS` counterpart** (§5.3). Decided:
   accepted as the interim state; a real `TOOL_DEFS` entry for either is a separate, later
   decision if it's ever needed. Unchanged by the second pass.
6. **Card label "Claude," never "Claude Code"** (§5.4). Decided: confirmed. Unchanged by the
   second pass.

**New from the mockup-review pass, 2026-09-25:**

7. **One card per `(identity, column)` is fine, even across a column split** (§8). Confirmed as
   shipped — no further collapsing of, e.g., the two "CI runner" cards in Build and Run into one.
8. **A vague `custom` card is a document problem, not a view problem** (§5.7). The ticket-board
   seed step is being retyped to `toolKind: "linear"` by `data`, rather than the view special-
   casing long or vague `custom` titles.
9. **The mockup's "Group:" line is too verbose** (§12). Shortened to a plain process name and
   design count, since the level badges and filter chips already say which levels exist.

*(Also resolved, not by a recommendation but by the mid-task correction that produced §5: whether
the coding-agent step in the crawl/walk seeds would disappear from the board. It doesn't — §5.2's
mapping surfaces it as a Claude card, demonstrated for real in the mockup, §12.)*

---

## 11. Crawl-safe slice

One shippable unit, same reasoning `ux/13`/`ux/14` used for their own single-PR ships — a filter
with nothing to filter, a fold with nothing multi-pipeline to fold, and badges with only one level
to badge would each be a smaller feature than the one asked for for no savings in review size:

- `pipelineGroupOf()` reused as-is for the view's scope (§1).
- The Intent/Build/Run column fold, a pure lookup over `STAGES` (§2) — column named "Run," per §6,
  collision accepted and deferred.
- Level badges per card, `LEVELS`-ordered (§3).
- The multi-select level filter chips, default All, filtering which member pipelines feed the
  board (§4).
- The merged product-identity function — `toolKind`(+pair) for `tool` nodes, `MODEL_PRODUCT` for
  `agent`/`augmented` nodes, per §5 — replacing the two disjoint branches `boardIdentityOf()` has
  today, with the `MODEL_PRODUCT` table exactly as given in §5.3.
- Cross-pipeline, cross-step-type dedup by `(identity, column)`, pipeline-labeled (and optionally
  step-type-annotated) step lists, and the switch-then-jump interaction (§8).
- All five states in §7, including the group-of-one default and the unplaced/unidentified/empty
  variants carried forward from the shipped board.
- The `ticket-board` seed retype to `toolKind: "linear"` (§5.7), coordinated with `data` as part
  of the same change, so the shipped seed demonstrates a real `TOOL_DEFS` match rather than the
  `custom` escape hatch.

## Smallest shippable slice I recommend

Everything in §11, exactly as decided — no further gating decisions remain except the deliberately
open item (§6/§10 item 1, which is a "leave it" instruction, not a blocker). This is one PR, the
same size class as the original board (`ux/14`): a display-side regrouping, a merge of two
already-existing identity sources, and a filter over data the document already carries, not a new
field. `data` should look at the mockup (§12) before starting — it is built from the real Scrum
SDLC documents and shows every card, badge, and state this spec describes actually occurring, not
a hypothetical.

---

## 12. The static mockup

`docs/design/ux/18-process-level-tool-stack.mockup.html` — one self-contained file, opens from
`file://`, no build, no dependency on `index.html`. It reuses `index.html`'s own CSS tokens and
class names (topbar, `#viewToggle`, `.board-card`/`.board-lane`, `.analysis-level-pill`, the five
`--stage-*` colour tokens) rather than inventing a new visual language, and includes a small amount
of inline JS purely to toggle the level-filter chips (show/hide cards and recompute their badges;
no persistence, no network, no dependency on the real app). It reflects the mockup-review
corrections in §5.7/§6/§10: the third column is labeled **Run**, the ticket-board card is
**Linear** (`TOOL_ICONS.linear`), and the process-identifying line above the filter row is
shortened to *"Process: Scrum SDLC · 3 designs"* rather than the earlier line naming and
level-pilling each of the three documents individually.

**Data source and derivation.** Every card, column, badge and step link is derived by hand from
the three real documents named in this section's filename — `02-scrum-sdlc-baseline.json` (level
`baseline`), `04-scrum-sdlc-crawl.json` (level `crawl`), `05-scrum-sdlc-walk.json` (level `walk`),
all sharing `"process": "Scrum SDLC"` — **as they will read once `data`'s §5.7 retype lands**
(`ticket-board`'s `toolKind` becomes `"linear"` in all three). The mockup file itself carries the
full node-by-node derivation as an HTML comment near the top, and a visible, collapsible "How this
mockup was built" section at the bottom of the page repeats the same table for a reader who
doesn't want to open dev tools. Two facts about this specific group are worth stating here because
they shape what the mockup can and can't show:

- **No `run`-level document exists yet.** The `[Run]` filter chip is present and functions (it
  simply hides every card, since no pipeline in this group is at that level) — this is the correct
  behavior per §4, not a bug in the mockup, and the page says so when `Run` is selected alone.
  This is the same word, doing two different jobs, that §6 records as a deferred collision — the
  mockup does not attempt to visually disambiguate the chip from the column header.
- **Every node in every one of the three documents carries a `config.stage`, and every `tool`/
  `agent`/`augmented` step is identified** (every `toolKind` is set, including `ticket-board`'s
  `linear` once retyped; every `config.model` is a Claude tier, which `MODEL_PRODUCT` maps
  cleanly). So §7.3's unplaced region and §7.4's unidentified-count line are both genuinely empty
  on this data, and the mockup renders neither — per the task's own "don't invent" instruction. A
  reader who wants to see those states will need a document that actually has one.
