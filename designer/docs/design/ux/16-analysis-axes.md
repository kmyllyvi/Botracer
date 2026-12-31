# 16 — Analysis on four axes: the strip and two deepdives

> Owner: belle · Status: ready for `data` — **BL-012a (axis strip) and BL-012b (Coverage/Oversight
> deepdive) only.** BL-012c (Flow deepdive: F2, F3, `RATE_MISMATCH_RATIO`) is deferred, not
> designed beyond §7's placeholder card. Date: 2026-09-18
> Content is **binding** from
> [`../decisions/38-analysis-axes.md`](../decisions/38-analysis-axes.md) — the four axes, their
> questions, their evidence, C1/C2/C3's exact claims, the acceptance test (§4.1), and the refusal
> list (§4.3) are **not reopened here**. This spec is layout, states, interaction, and copy over
> that content, plus the §10 item 1 naming pass, which decision 38 explicitly handed to this file.
> Supersedes: [`08-analysis-view.md`](08-analysis-view.md) §2 (page order), §3.4's legend text for
> the Cost-lever category (the "no risk data" clause is now stale), §4.1 (findings ranking — the
> tier list is deleted, not reproduced), §7 (rules footer gains `RATE_MISMATCH_RATIO`'s absence
> noted, not the constant itself). Everything else in `08` — the ledger row anatomy, the
> `mustStayHuman` treatment, the process header, the empty/no-baseline/baseline states — **stands
> unchanged** and is reused wholesale as the Cost deepdive's content (§5).
> Reads: `AGENTS.md` "Analysis view" bullet · [`decisions/26-risk-marks-per-step.md`](../decisions/26-risk-marks-per-step.md)
> §3.2/§3.3 (the orthogonality prohibition, and what reporting-not-inference permits) ·
> [`product/pipeline-analysis.md`](../product/pipeline-analysis.md) §10 · `backlog.md` → BL-012,
> BL-010.

---

## 0. What `data` picks up from this file

1. The axis strip: four cards (§3), replacing the standalone data-gap banner and the undivided
   findings list that sat at the top of Analysis today.
2. The deepdive switcher (§4): one panel visible at a time, default Cost.
3. The Cost deepdive: today's ledger + today's findings, **minus** the Unmeasured category
   (§5), with one legend-text fix (§5.3).
4. The Oversight deepdive (was "Coverage" — naming decision in §2): C1/C2/C3 findings (§6.2) +
   the step × mark matrix (§6.3).
5. The Flow card, collapsed/placeholder only (§7) — no deepdive content, BL-012c is deferred.
6. The Gaps deepdive (was "Completeness" — naming decision in §2): the gap list, grouped by kind
   of gap, not by step (§8).
7. The rules footer edit (§9).

Nothing here authorizes a new schema field, a format bump, or stored analysis. Every number this
spec shows is read from functions that already exist (`AGENTS.md` "Analysis view" bullet;
`categoryFor`, `leverFor`, `computeHandoffsPickups`, `rankNodes`, `pipelineTotals`,
`subscriptionSummary`) plus one new pure graph walk decision 38 §2.2 already specifies
(`reachesOutputUnchecked`, generalized from `agent`-only to every work step).

---

## 1. The acceptance test, designed to — not just acknowledged

Decision 38 §4.1, binding: **the default page must come out shorter than today's, not longer.**
Here is the actual before/after, in DOM terms, so this isn't a promise made in prose and broken
in the build:

**Today (`08-analysis-view.md` §2), on entering Analysis:**

1. Process header
2. Data-gap banner (conditional)
3. Step ledger — legend (4 categories with definitions), bias note, axis, one row per work step
   (2–3 bars each), Seats row
4. Findings list — up to 8 tiers, each step's cost finding **plus** its reasoning flag **plus**
   its structural flags, collapsed-Good section
5. Rules footer

Every work step's full cost story (bars, category pill, reasoning) renders in full **every time**,
whether or not the reader cares about cost that visit.

**After this spec:**

1. Process header — unchanged
2. **The axis strip** — four compact cards, no bars, 1–3 counts each. This is the entire
   replacement for both the data-gap banner and the top of the findings list.
3. **One deepdive** — closed by default to everything except the selected axis. On first entry,
   that's Cost, which renders exactly what the full ledger + Cost findings rendered before
   (§5) — so a reader who never touches the strip sees a page that is functionally identical to
   today's, not a new one to learn.
4. Rules footer — unchanged in position, trimmed in content (§9)

**Why this is a reduction and not an addition:** three of today's four content blocks (data-gap
banner, most of the findings tiers, the parts of the ledger a reader wasn't looking for) are now
**behind a click**, not stacked above the fold. The strip itself is the only genuinely new
markup, and it's small — four cards, each a headline number or two and a caveat line, no bars, no
per-step rows. A reader who opens Analysis, reads the strip, and picks nothing sees **less**
vertical content than today's default page, because the findings list (which today always
renders in full, 5–15+ cards) no longer auto-renders at all.

**The one place this could regress, named so `data` catches it:** if the strip is built as a
summary *header* sitting on top of an unpartitioned page — i.e., the ledger and findings still
render in full below it, "for context" — that is exactly the regression decision 38 §4.1 warns
against and it must be rejected in review. The deepdive panel for an axis the reader hasn't
selected does not exist in the DOM (or is `hidden`), full stop.

---

## 2. The naming pass (decision 38 §10 item 1)

Two of the four axis names were flagged as contested. Deciding both here, as instructed — this is
not deferred.

### 2.1 "Coverage" → **Oversight**

**The collision, restated precisely.** BL-010's "assurance" is a **derived, per-step value**
computed later from a table that lives outside this repo — inputs include the risk marks, the
step's volume, and whether it's kept human, and the output is something like "how much checking
this step needs." It is graded and it is a judgment. Decision 38's axis is neither: it reports two
raw facts — *has anything been marked on this step at all* (C3), and *does a person sit between a
marked step and an output* (C1/C2). No grading, no table, no derivation.

"Coverage" is the wrong word for a second, independent reason beyond the assurance collision: it
already means something adjacent-but-different in software generally (test coverage — a
**percentage of something checked**), and that reading pulls it toward *this document's*
Completeness axis, not away from BL-010. A reader could plausibly guess "Coverage" means "how much
of this document is filled in" — which is exactly what the *other* new axis (§2.2) means. So
"Coverage" was at risk of colliding with **two** neighbors, not one.

**Chosen name: Oversight.** It names the actual mechanism the axis reports on — a person watching
a step's output before it leaves — without claiming a magnitude ("how much" oversight, which would
be assurance's job) or a document-completeness reading. "Oversight" and "assurance" are already
distinguishable to an ordinary reader in a way "coverage" and "assurance" are not: oversight is
*someone is there*; assurance is *how much checking that presence — and everything else — adds up
to*. The internal/wire concepts this axis touches (`riskMarks`, `mustStayHuman`, the graph walk)
don't change name or shape — only the axis's own display label changes, the same `gate` → "Human
actor" precedent this codebase already carries (`AGENTS.md`, Node types).

One more reason this holds even if Kimmo later approves BL-010: once assurance ships as a real
per-step value, it will need its own card or column somewhere, and "Oversight reports who's
watching; Assurance reports how much checking that adds up to" is a sentence a reader can actually
hold in their head. "Coverage reports whether it's covered; Assurance reports the coverage level"
is not.

**Rejected alternatives, briefly:** "Visibility" (too close to UI visibility/collapse state,
already an overloaded word in this codebase's own vocabulary — collapsed/expanded node cards);
"Watched" (reads as a verdict — "this step is watched" sounds safe, which is exactly the "absent
means safe" misreading decision 26 §1.4 prohibits); "Checked" (implies a check happened, which is
stronger than the axis can claim — it only knows a person is *on the path*, not that they looked).
"Oversight" is the only candidate that names the mechanism without claiming its outcome.

### 2.2 "Completeness" → **Gaps**

The task's framing is right: "Completeness" describes the *document*, invites a percentage
reading ("how complete is my document," 0–100%), and reads as a grade the author is being scored
against — exactly the tone decision 22 fought hard to keep out of this page for the cost axis
("Bottleneck"/"Good" → "Cost concentration"/"Nothing flagged"), and exactly the failure mode
decision 38 §2.4's own caveat line was written to pre-empt ("A complete document is not a good
process"). A caveat that has to talk a reader out of the label's obvious reading is a sign the
label is fighting the copy, not supporting it.

**Chosen name: Gaps.** It's plural, concrete, and countable — the axis's whole content *is* a
list of specific missing facts, and "Gaps" says that directly instead of implying a document-wide
score. It also matches how the deepdive is actually organized (§8): grouped by *kind of gap*, not
scored. A card that says "12 gaps" reads as a worklist; a card that says "56% complete" reads as a
report card. The former is what this axis is allowed to say; the latter is not, and would be even
if nobody typed a percentage anywhere — "Completeness" implies one is somewhere just below the
surface.

**Cost the rename against parallel structure, honestly stated:** Cost, Oversight, and Flow are
each named for the *domain* the axis inspects (money; who's watching; how work moves). "Gaps" is
named for what the axis *finds*, a different grammatical shape. I considered "Documentation" and
"Stated" to keep the domain-noun pattern, and rejected both — "Documentation" undersells it (half
these gaps are structural: an orphaned node, a missing output, not paperwork) and "Stated" reads
oddly as a card title on its own ("Stated: 12 gaps" doesn't parse without a verb). "Gaps" is the
one name that is instantly legible as a card label with zero supporting copy, which matters more
here than matching the other three axes' part of speech — this is the axis most likely to be
misread as a grade, so its name should carry the least possible ambiguity, even at the cost of a
slightly inconsistent naming pattern across the strip.

**Fixed axis order, renamed, never reordered:** **Cost · Oversight · Flow · Gaps.**

---

## 3. The axis strip

### 3.1 Container and card shape

```html
<section class="axis-strip" id="axisStrip">
  <button type="button" class="axis-card" data-axis="cost" aria-pressed="true">…</button>
  <button type="button" class="axis-card" data-axis="oversight" aria-pressed="false">…</button>
  <button type="button" class="axis-card" data-axis="flow" aria-pressed="false">…</button>
  <button type="button" class="axis-card" data-axis="gaps" aria-pressed="false">…</button>
</section>
```

Four cards, **fixed order, never reordered by count or severity** (decision 38 §2.0 rule 2/§4.3).
Each card is itself the tab trigger (§4) — clicking anywhere on the card selects that axis's
deepdive, `aria-pressed` marks the current selection. No separate "view" button inside the card;
the whole card is one hit target, same pattern the existing `.mode-toggle` buttons already use.

```css
.axis-strip{ display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin:14px 0; }
.axis-card{
  text-align:left; display:flex; flex-direction:column; gap:6px;
  padding:12px 14px; border-radius:10px; border:1px solid var(--border);
  background:var(--surface-2); cursor:pointer;
  transition: border-color .12s ease, background-color .12s ease;
}
.axis-card:hover{ border-color:var(--text-dim); }
.axis-card[aria-pressed="true"]{
  border-color:var(--text); background:var(--surface); box-shadow:0 0 0 1px var(--text) inset;
}
.axis-name{ font-size:.78rem; font-weight:700; text-transform:uppercase; letter-spacing:.04em; }
.axis-counts{ display:flex; flex-direction:column; gap:2px; }
.axis-count{ font-size:.86rem; font-weight:600; }
.axis-count .n{ font-family:var(--mono, monospace); }
.axis-caveat{ font-size:.68rem; color:var(--text-dim); line-height:1.35; }
.axis-flagged{ font-size:.68rem; color:var(--text-dim); margin-top:2px; }
.axis-flagged .n{ font-weight:700; color:var(--text); }
```

**No colour coding on any axis card, ever, in this spec.** Every count listed below (Cost's
€ figures included) renders in the same neutral text colour. This is a deliberate widening of
decision 33 §2.1's "no colour on ambiguous-direction counts" rule to the whole strip: even Cost's
figures, which *do* have magnitude, are not colour-ramped here (red for "big," say), because a
strip meant to be scanned for *which axis to open* must not pre-rank the axes by eye — that's
exactly the "look here first" weighting decision 38 §4.3 refuses. Colour stays reserved for what
the codebase already uses it for elsewhere (category pills inside the Cost deepdive itself,
unchanged from `08`) — never on the strip.

### 3.2 One card, worked: Cost

```html
<button type="button" class="axis-card" data-axis="cost" aria-pressed="true"
        aria-label="Cost. 1 step at 25% or more of design cost. €11,520 per sprint of one-rung headroom, 50% of design. 1 step flagged. Opens the cost deepdive.">
  <span class="axis-name">Cost</span>
  <span class="axis-counts">
    <span class="axis-count">1 step at <span class="n">≥25%</span> of design cost</span>
    <span class="axis-count"><span class="n">€11,520</span>/sprint one-rung headroom <span class="sub">(50% of design)</span></span>
  </span>
  <span class="axis-caveat">Prices effort at declared rates, on placeholder model prices. Says
    nothing about delay, quality or risk.</span>
  <span class="axis-flagged"><span class="n">1</span> step flagged</span>
</button>
```

**Where the counts come from — no new arithmetic:** count 1 is the existing `categoryFor()` "Cost
concentration" tally; count 2 is `leverFor()` summed across every step that clears the existing
Cost-lever threshold (decision 38 §2.1's one addition — a sum of numbers the page already
computes per row, never shown as a total until now). "1 step flagged" is the union of steps
carrying either the concentration or lever category (i.e., the same set the old "Bottleneck" +
"Could automate further" categories covered, minus Unmeasured, which no longer lives on this
axis).

**Zero-flagged state:** if no step clears either threshold, count 2 reads `"€0 headroom"` only
when that's literally true (small pipelines can be genuinely flat) — otherwise both counts still
render with real, possibly-small numbers; Cost is the one axis that (almost) never has a true
"nothing to report" state, because every document with any cost at all has *some* share number.
The zero case: `"No step reaches 25% of design cost. No one-rung move saves 10% or more."` +
`"0 steps flagged."`

### 3.3 One card, worked: Oversight

```html
<button type="button" class="axis-card" data-axis="oversight" aria-pressed="false"
        aria-label="Oversight. 0 of 17 work steps have said what they touch. 0 steps flagged. Opens the oversight deepdive.">
  <span class="axis-name">Oversight</span>
  <span class="axis-counts">
    <span class="axis-count"><span class="n">0 of 17</span> work steps have said what they touch</span>
  </span>
  <span class="axis-caveat">Reports what a step says it touches, and whether a person sits
    between it and an output. Absent means not stated, never safe.</span>
  <span class="axis-flagged"><span class="n">0</span> steps flagged — nothing has been asked
    yet, not nothing found.</span>
</button>
```

**This is the near-universal state today** (decision 38 §6: every shipped document, including the
Scrum baseline, has zero risk marks). It must read as **a capability boundary the page is honest
about**, not a to-do badge nagging the author. Three copy choices do that work:

1. **"have said what they touch," not "are unmarked" or "have no risk marks."** The passive-fact
   framing ("said" is something the author does or doesn't do) reads as a statement about the
   document's completeness on this one question, not a scold about the steps themselves.
2. **The flagged line explicitly forecloses the wrong reading.** `"0 steps flagged — nothing has
   been asked yet, not nothing found"` is a direct answer to decision 38 §8.2's named risk (C3
   reading as a nag or, worse, as reassurance that everything is fine). Without that trailing
   clause, "0 flagged" on its own would read exactly like every other axis's all-clear state,
   which for Oversight is the one reading that's actively wrong.
3. **No "0" is hidden.** Unlike Gaps (§3.5), where a true zero-gaps state is worth celebrating
   plainly, Oversight's zero is not an achievement — it's an unopened question — so this card is
   the one place in the whole strip where a bare `"0"` is deliberately *not* left to imply
   "good."

**When marks exist** (any future document, or once the Scrum baseline is dogfooded per decision
26 §9.7's seed change), the card fills in from C1/C2 instead:

```html
<span class="axis-counts">
  <span class="axis-count"><span class="n">1</span> risk-marked step, no person before the output</span>
  <span class="axis-count"><span class="n">1 of 2</span> risk-marked steps have a person on the path</span>
</span>
<span class="axis-flagged"><span class="n">1</span> step flagged</span>
```

C3 (the "haven't said" count) drops off the card entirely once C1 has something to say — it still
exists as a deepdive row (§6.2) but the card has room for at most the two live counts plus the
caveat, and C1 outranks C3 the moment it's non-zero (a real gap in watching a stated risk is a
sharper fact than "N more steps haven't been asked yet"). If C1 is zero but some steps are marked
(every marked step is watched), the card shows C2 alone: `"2 of 2 risk-marked steps have a person
on the path"` + `"0 steps flagged."` — a genuine, colour-free all-clear, distinct from the C3
"hasn't been asked" all-clear by wording alone, since colour is refused (§3.1).

### 3.4 One card, worked: Flow (slice 1 content — see §7 for the full card spec)

```html
<button type="button" class="axis-card" data-axis="flow" aria-pressed="false"
        aria-label="Flow. 9 handoffs. The run stops for a person 7 times. 5 steps run on their own cadence. Opens the flow card.">
  <span class="axis-name">Flow</span>
  <span class="axis-counts">
    <span class="axis-count"><span class="n">9</span> handoffs</span>
    <span class="axis-count">the run stops for a person <span class="n">7</span> times</span>
    <span class="axis-count"><span class="n">5</span> steps run on their own cadence</span>
  </span>
  <span class="axis-caveat">Counts structure only: handoffs and stops. No durations, so it
    can't say where delivery is constrained or how long anything takes. The deeper view isn't
    built yet.</span>
  <span class="axis-flagged"><span class="n">7</span> stops for a person</span>
</button>
```

These three counts are **not new arithmetic** — `computeHandoffsPickups()` (handoffs, pickups)
and the off-flow tally already exist and already render in the process header stat strip today
(`08-analysis-view.md` §5: "Handoffs / run", "Pickups / run"). Moving them onto this card is a
relocation, matching decision 38 §2.3's "F1... moved onto this axis instead of the tier-7
findings tail." "N steps flagged" reads as pickups (stops for a person) — the one Flow count that
names specific steps rather than a pipeline-wide structural fact, so it's the one that maps onto
"flagged" the same way the other three cards' flagged counts name steps.

**"the deeper view isn't built yet"** is the one sentence in this whole spec that names an
unfinished feature directly on a live card — deliberate, not an oversight: BL-012c is deferred,
not secret, and a reader who clicks Flow expecting F2/F3's longest-chain and rate-mismatch
findings should be told plainly why they aren't there (§7), rather than finding an unexplained
gap between what the caveat promises and what the deepdive shows.

### 3.5 One card, worked: Gaps

```html
<button type="button" class="axis-card" data-axis="gaps" aria-pressed="false"
        aria-label="Gaps. 12 steps with no reasoning recorded. 5 tool steps don't say what runs them. 12 steps flagged. Opens the gaps deepdive.">
  <span class="axis-name">Gaps</span>
  <span class="axis-counts">
    <span class="axis-count"><span class="n">12</span> steps with no reasoning recorded</span>
    <span class="axis-count"><span class="n">5</span> tool steps don't say what runs them</span>
  </span>
  <span class="axis-caveat">Counts what this document hasn't said. A complete document is not a
    good process.</span>
  <span class="axis-flagged"><span class="n">12</span> steps flagged</span>
</button>
```

Counts are chosen from a fixed priority list, top two or three non-zero entries shown (cap of
three per §4.1's "1–3 counts, never a score"):

1. steps with no `manualMinutes` recorded on a human-priced type (the old per-step Unmeasured
   flag, and the old pipeline-wide "no baseline" sentence when it's every step — one pipeline-level
   statement, decision 38 §2.4)
2. steps with empty `reasoning`
3. `tool` steps with no `toolKind` (reads the Tool stack board's existing
   `boardUnidentifiedNoteHtml()` count — a genuine reuse, not a new tally)
4. structural gaps — dead end, orphan, no `output` node, missing `purpose` — shown in the deepdive
   grouping (§8) even when not one of the card's top three, so nothing that exists today as a flag
   is silently dropped from the page, only reprioritized off the summary card

**"N steps flagged"** is the union of steps hit by 1–3 (structural/pipeline-level gaps like
missing `purpose` don't name a step, so they don't add to this count — they still show in the
deepdive).

**True zero-gaps state** (every step reasoned, every by-hand number present, every tool
identified): `"Nothing missing that this page checks for."` + `"0 steps flagged."` — this one is
allowed to read as a quiet, genuine all-clear, unlike Oversight's C3 zero (§3.3), because a filled
`reasoning` field or a stated `toolKind` really is evidence of something, where an absent risk
mark is evidence of nothing either way.

---

## 4. Deepdive interaction model

### 4.1 One panel, four triggers

```html
<section class="axis-deepdive" id="axisDeepdive" data-active="cost">
  <div class="deepdive-panel" data-axis="cost"><!-- §5 --></div>
  <div class="deepdive-panel" data-axis="oversight" hidden><!-- §6 --></div>
  <div class="deepdive-panel" data-axis="flow" hidden><!-- §7 --></div>
  <div class="deepdive-panel" data-axis="gaps" hidden><!-- §8 --></div>
</section>
```

Clicking an `.axis-card` (§3.1): sets that card's `aria-pressed="true"` (and every other card's to
`"false"`), toggles the matching `.deepdive-panel`'s `hidden` attribute, scrolls the deepdive
section into view if it's below the fold (`scrollIntoView({block:"start"})`), no page navigation,
no `setView()` call — this all happens inside the existing Analysis view. **Only the selected
panel's content is computed and rendered** — the other three panels either don't exist in the DOM
yet or are trivially `hidden`; either is acceptable, but a `hidden` unselected panel must not be
doing the deepdive's actual row-by-row rendering work if it isn't visible, per §1's acceptance
test.

### 4.2 Default selection, and what resets it

**Default: Cost**, on every fresh entry to Analysis and on every pipeline switch — matching
decision 38 §4.1 exactly ("a reader who ignores the strip sees the page that exists now").
Selection is **session-only, in-memory, not persisted** — no new `localStorage` key, the same
non-persisted treatment `nodeCollapsed` already gets (`AGENTS.md`, Node rendering). Switching
pipelines while a non-Cost deepdive is open resets to Cost, rather than trying to preserve "the
Oversight deepdive, but for the new pipeline" — simplest rule, and matches how every other
Analysis control already behaves on a pipeline switch (`08-analysis-view.md` §1.3).

### 4.3 Keyboard and a11y

Four cards are a native `<button>` group — `Tab` moves between them in order, `Enter`/`Space`
activates, no custom roving-tabindex machinery needed (four items, not a long list). Each deepdive
panel is a normal document flow section once shown — no `role="tabpanel"`/`aria-live` machinery
beyond what "hide/show a section" already needs; this avoids inventing an ARIA tabs pattern for
what is, functionally, four big buttons and four conditionally-rendered sections.

---

## 5. The Cost deepdive

**Content: `08-analysis-view.md` §3 (step ledger) and §4 (findings), scoped to Cost only, with
two changes.**

### 5.1 Unmeasured leaves the category enum

`categoryFor()` now returns one of three values on this axis — Cost concentration, Cost lever,
Nothing flagged — not four. A step that was previously classified Unmeasured (no `manualMinutes`
on a human-priced type, or a pipeline-wide zero baseline) still renders its ledger row exactly as
`08-analysis-view.md` §3.7 already specifies (the hatched "by hand: no data" placeholder bar, the
numeric design-side bar when non-zero) — **the visual encoding is unchanged**, because it's still
true that the by-hand side is unmeasured. What changes is only the **category pill**: that row now
falls out of the concentration/lever tests the normal way (an undefined share and an undefined
lever both read as "doesn't clear the threshold") and gets the **Nothing flagged** pill, not a
fourth "Unmeasured" pill. The fact that the number is missing is no longer told twice — once as a
category and once as a hatch bar — it's told once, visually, in the row itself, and the *pipeline-level* fact ("this document has no by-hand baseline") moves to the Gaps card/deepdive (§8) as a
single statement instead of N per-step category flags.

The Cost findings list drops its former Tier-1 "data-gap" entries (the no-baseline sentence, each
Unmeasured step's "priced at €0" sentence) — those move to Gaps (§8.1) verbatim. Cost's findings
list now opens directly with Cost-concentration findings (formerly Tier 2).

### 5.2 Findings ranking, Cost only

Reuse `08-analysis-view.md` §4.1's tiers 2–8, renumbered 1–7, unchanged in every rule (share
descending, lever saving descending, the marked/unmarked "no reasoning" split, kept-human-by-
decision, remaining structural flags, the pickups/handoffs sentence, collapsed Nothing-flagged).
**Delete the old Tier-7's pickups/handoffs sentence from Cost entirely** — it belongs on Flow now
(§7), not here; Cost's findings list ends with the collapsed "Nothing flagged" section.

**The tier-ranked *cross-axis* list is deleted, per decision 38 §10 item 4 — not preserved as an
"all findings" fallback anywhere in the product.** What survives is a **within-axis** ranking
(Cost's own findings are still ordered by share/saving, same as today) — that is not the thing
Kimmo asked to have removed; the removed thing is the single list that used to interleave cost
findings, structural flags and data gaps into one undifferentiated order across all four axes'
worth of facts.

### 5.3 The stale legend line, fixed

`08-analysis-view.md` §3.4's Cost-lever legend definition currently reads:

> "...It ranks by money only: the document has no throughput, quality or risk data to say whether
> it should move."

This was written before risk marks existed. It is now false on any step carrying marks — the
document *does* have risk data on that step, decision 38 §10 item 2 approved showing it (§5.4
below), and the sentence must not claim otherwise on a row where marks are in fact displayed.
New text:

> "Moving this step one rung up the automation ladder would cut cost by 10% or more, before model
> cost. It ranks by money only — see this step's marks, if it has any, on the Oversight axis for
> what it touches; this page doesn't weigh them."

The second clause does two things at once: points at where risk data now lives (so a reader isn't
left thinking Cost silently ignores something it has no access to) and states plainly that Cost's
own ranking is still money-only — the marks are shown, not factored in.

### 5.4 Risk marks on a Cost-lever row (decision 38 §10 item 2, approved)

A Cost-lever finding card and its matching ledger row may display that step's risk marks, reusing
the existing `.tag-pill.tag-riskmark` outlined badges verbatim (`ux/11-risk-marks.md` §2) — same
shape, same neutral colour, same canonical order, placed after the saving figure:

```html
<div class="finding-card" data-kind="automate">
  <p class="finding-text">
    <button class="finding-node-link" data-node-id="prod-deploy">Promote build to production</button>
    could move one rung up the ladder, saving an estimated €X/sprint before model cost.
    <span class="tag-pill tag-riskmark">Customer-facing</span>
    <span class="tag-pill tag-riskmark">Irreversible</span>
  </p>
</div>
```

**Nothing about the lever, its threshold, or its sentence changes because of the marks** — this is
reporting an existing fact next to an existing figure, not a new rule, and no rung is ever
suppressed or downweighted because a step carries a mark (decision 26 §3.2, still binding, still
unbroken by this).

---

## 6. The Oversight deepdive (BL-012b, new)

### 6.1 Layout

```html
<div class="deepdive-panel" data-axis="oversight">
  <div class="deepdive-head">
    <h3>Oversight</h3>
    <p class="deepdive-caveat">Reports what a step says it touches, and whether a person sits
      between it and an output. Absent means not stated, never safe. It cannot tell whether that
      person actually checks this step's work.</p>
  </div>
  <div class="oversight-findings" id="oversightFindings"><!-- §6.2, C1/C2/C3 --></div>
  <div class="oversight-matrix-wrap">
    <h4>Step × mark</h4>
    <table class="oversight-matrix" id="oversightMatrix"><!-- §6.3 --></table>
  </div>
</div>
```

### 6.2 C1/C2/C3 findings

Same card shape as Cost's findings (`.finding-card`, `.finding-node-link` for the step name,
click-to-jump reusing `08-analysis-view.md` §3.9/§4.2's exact pattern) — visually consistent with
the rest of the page, but this list is never interleaved with Cost's.

**Ranking:** C1 first (one card per flagged step, flow order), then C2 (one pipeline-level
sentence), then C3 (one pipeline-level sentence). C1 outranks the other two because it's the one
genuinely new, actionable claim (decision 38 §2.2: "the single most valuable sentence this
proposal produces").

**C1, worked** (one card per step that fires it):

```html
<div class="finding-card" data-kind="oversight-gap">
  <p class="finding-text">
    <button class="finding-node-link" data-node-id="prod-deploy">Promote build to production</button>
    is marked customer-facing, irreversible, and its result reaches
    <button class="finding-node-link" data-node-id="increment">Increment</button>
    with no person on the path.
  </p>
</div>
```

Copy notes, since this is the sentence decision 38 §10 flags as the one to get exactly right:

- **"is marked {marks}," not "touches {marks}."** The marks are things the *author* asserted, not
  properties the tool observed — "is marked" keeps the sentence's subject the author's own claim,
  consistent with every other place this codebase is careful to say a fact was stated, not
  discovered (decision 26 §1.4).
- **Marks render as plain lowercase text in the sentence, in canonical order, comma-separated** —
  not as the `.tag-riskmark` badges (those are for the ledger/card context, §5.4; inline in a
  sentence they'd break reading flow). Same words, different rendering, exactly as `08`'s
  findings text already treats other facts (prose, not chips, inside a `.finding-text`).
  they're an assertion, worded no more strongly than the marks themselves.
- **"with no person on the path," not "unchecked" or "unreviewed."** "Unchecked" implies a check
  was skipped (a process failure); "on the path" is the literal graph fact the tool can actually
  see — whether a `gate`/`augmented` node sits between this step and the named output. It commits
  to nothing about whether anyone *would* have caught anything.
- **The sentence ends there. No rung, no "consider adding a gate," no suggested fix** — per
  decision 38 §2.2's own instruction ("names the fact and stops") and the template's binding
  wording spec. `belle` is not improving on hal's template here; this is that template, rendered.
- **Both node names are click-to-jump** (`.finding-node-link` on the step *and* on the named
  output) — this is the one finding type in the page where naming a *second* node matters as much
  as the first, since the whole claim is about the relationship between them.

**C2, worked:**

> *1 of 2 risk-marked steps have a person on the path to an output.*

One pipeline-level sentence, no per-step cards. Rendered plainly, no `.finding-card` wrapper
needed (nothing to click-to-jump to — it's a ratio, not a claim about one step) — a simple
`<p>` under the C1 cards.

**C3, worked:**

> *0 of 17 work steps have said what they touch. Nothing has been marked safe — nothing has been
> asked.*

Same treatment as C2 — plain paragraph, no card. **Only rendered when C1/C2 have nothing marked to
report on** (i.e., no step anywhere carries any risk mark) **or always, underneath C1/C2, as the
denominator context** — belle's call: **render it always, last**, even when marks exist elsewhere,
because "N steps still haven't said anything" stays true and worth knowing regardless of whether
other steps are fully marked and watched. It just moves from being the *only* sentence (today's
universal case) to the *last* sentence once C1/C2 have content.

### 6.3 The step × mark matrix

Read-only. Rows = every work step (`agent`, `augmented`, `tool`, `gate`) in the same flow order
`rankNodes()` already gives the ledger (§5's Cost deepdive uses the identical ordering — one
sorted list, read twice, never re-derived). Columns, left to right: the four marks in canonical
order, then two structural columns:

| Step | Money | Customer-facing | Irreversible | Personal data | Person on path to output | Kept human by decision |
|---|---|---|---|---|---|---|
| PO writes and scopes the story | · | · | · | · | ✓ | — |
| … | | | | | | |
| Promote build to production | · | ✓ | ✓ | · | — | — |
| On-call triage of production issues | · | · | ✓ | ✓ | — | — |

**No score column, ever** (decision 26 §6.2, restated as binding by decision 38's own matrix
spec) — this table has exactly six data columns and a row never gets a seventh "total" cell, no
row-count badge, no shading by number-of-marks-checked. A row with four checks reads as *four
independent facts*, laid out identically to a row with one check, not as "worse."

**Cell encoding, and why it must not reuse the ledger bar's colour system:**

- **Mark columns (Money / Customer-facing / Irreversible / Personal data):** a small centred
  checkmark (`✓`) in `var(--text)` on a set mark, a dim middle-dot (`·`) in `var(--text-dim)` on
  an unset one — **never a filled cell, never a coloured cell.** A filled/coloured grid would be
  the radar-chart failure mode in table form (implying the row's "amount of colour" is a score);
  the checkmark/dot pairing is the same shape/not-colour distinction `ux/11-risk-marks.md` §2
  already established for the pills these same marks render as elsewhere on the card.
- **"Person on path to output":** ✓/— (not ✓/·) — this is a computed boolean, not an author
  assertion, so it earns a slightly stronger mark (a plain dash for "no" rather than a soft dot),
  distinguishing "the author hasn't said" (mark columns, dot) from "the graph says no" (this
  column, dash) — a small but real distinction: one is silence, the other is a checked fact.
- **"Kept human by decision":** ✓ only on `gate`/`augmented` steps with `mustStayHuman === true`;
  every `agent`/`tool` row (which can't carry that field) gets a plain **N/A**, not a dash — a
  dash would read as "checked, and no," which is wrong; this column genuinely doesn't apply to
  those two types. Rendered in the existing amber "kept human" family
  (`--type-gate`/`--type-gate-bg`, matching `ledger-human-badge`, §3.6 of `08`) since this is the
  one column that mirrors an existing, already-amber signal elsewhere on the page — the only
  colour anywhere in this table, and it's reused, not new.

```css
.oversight-matrix{ width:100%; border-collapse:collapse; font-size:.78rem; }
.oversight-matrix th{ text-align:center; font-weight:600; color:var(--text-dim);
  font-size:.66rem; text-transform:uppercase; letter-spacing:.03em; padding:6px 8px;
  border-bottom:1px solid var(--border); position:sticky; top:0; background:var(--surface); }
.oversight-matrix th:first-child, .oversight-matrix td:first-child{ text-align:left; }
.oversight-matrix td{ text-align:center; padding:6px 8px; border-bottom:1px solid var(--border); }
.oversight-matrix td.mark-set{ color:var(--text); font-weight:700; }
.oversight-matrix td.mark-unset{ color:var(--text-dim); }
.oversight-matrix td.kept-human{ color:var(--type-gate); font-weight:700; }
.oversight-matrix td.na{ color:var(--text-dim); font-style:italic; }
```

**Row click behaviour:** same click-to-jump as every other row/card on this page (`08` §3.9) —
clicking the step name scrolls to Workflow and pulses the node. The two structural columns and
the mark columns are not independently clickable; the whole row is one target, same as a ledger
row.

**Empty state:** the matrix still renders with every row, even when zero marks exist anywhere
(today's universal case) — it is not hidden behind "0 flagged." A matrix that's all dots and dashes
*is* the honest picture: seventeen unmarked rows, visibly. Hiding the table because nothing is
marked would be the one place in this spec that actually withholds a capability-boundary fact
instead of stating it.

### 6.4 What this deepdive explicitly does not do

- No assurance value, no derived per-step number of any kind (BL-010 territory, decision 38 §9).
- No suggestion attached to C1 — no "add a gate here" button, no ladder rung, nothing clickable
  beyond the existing jump-to-node behaviour every finding already has.
- No colour ramp on the matrix or the findings cards tying mark-count to severity.

---

## 7. The Flow card — collapsed, no deepdive (BL-012c deferred)

**In slice 1/2, Flow gets the strip card (§3.4) and nothing else.** Clicking it still switches the
selected panel (the interaction model in §4 doesn't special-case any axis), but the panel content
is a plain, short placeholder — not an error, not a "coming soon" marketing line, just an honest
statement of what exists and what doesn't:

```html
<div class="deepdive-panel" data-axis="flow">
  <div class="deepdive-head">
    <h3>Flow</h3>
    <p class="deepdive-caveat">Counts structure: handoffs, stops, and how far apart connected
      steps' declared frequencies are. It has no durations, so it can't say where delivery is
      constrained or how long anything takes.</p>
  </div>
  <p class="flow-placeholder">Handoffs and stops are counted above. The deeper view — the
    longest chain of steps, and where two connected steps declare frequencies that don't
    match — isn't built yet.</p>
</div>
```

```css
.flow-placeholder{ font-size:.8rem; color:var(--text-dim); padding:10px 0; }
```

No table, no findings cards, no ledger — genuinely nothing more than one sentence pointing back at
the strip card's own numbers. This is deliberately the smallest possible deepdive: it exists so
the four-card interaction model is uniform (every card opens *something*) without inventing
content decision 38 explicitly withheld. If BL-012c is later approved, this panel is replaced
wholesale by whatever `ux/16` gains as a §7 rewrite (or a new `ux/17`) at that time — nothing here
should be read as pre-designing it.

---

## 8. The Gaps deepdive

### 8.1 Grouped by kind of gap, not by step

Per decision 38 §4.2's table (*"the gaps grouped by what is missing, not by step"*) — this is a
regrouping of flags that already exist (`08-analysis-view.md`'s data-gap sentences, the
"no reasoning" flags, dead end/orphan/no-output structural flags, the Tool stack board's
unidentified-tool count), never a new computation:

```html
<div class="deepdive-panel" data-axis="gaps">
  <div class="deepdive-head">
    <h3>Gaps</h3>
    <p class="deepdive-caveat">Counts what this document hasn't said. A complete document is not
      a good process.</p>
  </div>
  <section class="gap-group">
    <h4>No by-hand minutes recorded</h4>
    <p class="gap-group-note">Every one of this design's savings figures depends on this number
      for the step it's missing from.</p>
    <ul class="gap-list">
      <li><button class="finding-node-link" data-node-id="s4">QA verifies the story</button></li>
      <!-- … -->
    </ul>
  </section>
  <section class="gap-group">
    <h4>No reasoning recorded</h4>
    <ul class="gap-list"><!-- … --></ul>
  </section>
  <section class="gap-group">
    <h4>Tool steps that don't say what runs them</h4>
    <ul class="gap-list"><!-- … --></ul>
  </section>
  <section class="gap-group">
    <h4>Structure</h4>
    <ul class="gap-list">
      <li>1 step has no connection out — <button class="finding-node-link" data-node-id="n9">Retro notes</button> (dead end)</li>
      <li>Missing <em>purpose</em> — this pipeline doesn't say what it's for</li>
    </ul>
  </section>
</div>
```

```css
.gap-group{ margin-bottom:16px; }
.gap-group h4{ font-size:.78rem; font-weight:700; margin-bottom:2px; }
.gap-group-note{ font-size:.72rem; color:var(--text-dim); margin:0 0 6px; }
.gap-list{ list-style:none; padding:0; margin:0; display:flex; flex-direction:column; gap:4px; }
.gap-list li{ font-size:.8rem; }
```

**A group with zero entries is omitted entirely** — no "Structure: none" heading, following the
same "only for what exists" rule the rest of the file already keeps (`AGENTS.md`, Node
rendering). If every group is empty, the panel shows one line: `"Nothing missing that this page
checks for."` — matching the strip card's own zero-state text (§3.5), stated once, not twice.

**Baseline-document variant** (decision 38 §6's worked SDLC-baseline case, where by-hand data is
absent for every step by construction, not by omission — decision 22's `isBaseline(p)` still
applies): the "No by-hand minutes recorded" group's note swaps to *"This is a baseline document —
every by-hand number on it is an estimate of what running it by hand would cost, not a missing
figure."* rather than the generic note above, which would otherwise read as a criticism of a
baseline for doing exactly what a baseline is for.

### 8.2 Findings vs. groups — no duplicate list

There is **no separate Gaps "findings list"** distinct from the grouped view above — the grouped
list *is* the findings content for this axis (decision 38 §4.2 names the grouped list as the
deepdive's "primary artifact," not an addition to a findings list). This differs from Cost and
Oversight, both of which keep a `.finding-card`-style list — Gaps' facts are inherently
enumerable and short (a name, sometimes a one-line reason), so a flat grouped list carries them
better than a full sentence-per-card treatment would.

---

## 9. Rules footer — what changes

`08-analysis-view.md` §7's footer stays static, same position, same "named constants" framing.
Edits:

- The four-category paragraph (`Cost concentration` / `Cost lever` / `Unmeasured` / `Nothing
  flagged`) drops `Unmeasured` — three categories now, on the Cost axis specifically. Add one
  clause: *"These three are Cost's own classification. See the Gaps card for what this document
  hasn't said, the Oversight card for what it hasn't watched, and the Flow card for how work
  moves — each is its own axis, not a rank of the others."*
- Add one line naming `RATE_MISMATCH_RATIO`'s **absence**, so the footer doesn't silently look
  incomplete to a reader who read decision 38: *"A declared-frequency-mismatch check (comparing
  how often two connected steps run) is designed but not built yet — see the Flow card."* Remove
  this line the moment BL-012c ships.
- The old bias-disclosure pointer line (*"why these rules can only ever suggest automating
  more"*) stays, unchanged in wording, but now sits under the Cost paragraph specifically, since
  it's a Cost-axis claim (the ladder only ever runs one direction) — not a whole-page disclosure
  any more, now that three of the four axes make no automate/don't-automate claim at all.

---

## 10. Explicitly refused (restating decision 38 §4.3, binding on this spec too)

- **No radar chart.** Nowhere in this design do the four axes share a visual scale. The strip is
  a grid of independent cards, not four spokes.
- **No cross-axis ranking or "flagged on 3 axes, look here first."** The strip's four cards are
  always in the same order; nothing sorts, highlights, or badges a card because it has more
  flagged items than another.
- **No composite score.** No card, no header stat, and no single number anywhere on this page
  represents more than one axis's worth of information at once.
- **No color severity ramp**, on the strip or the Oversight matrix (§3.1, §6.3) — the one
  exception, the amber "kept human by decision" column, reuses an existing non-severity signal,
  it doesn't introduce a new one.
- **No "all findings" fallback view.** The tier-ranked list some readers may miss (decision 38
  §8.6, §10 item 4) is not rebuilt as a fifth surface anywhere in this spec.

---

## 11. Build notes for `data`

| Need | Source | Notes |
|---|---|---|
| Cost categories (3, not 4), findings | `categoryFor()`, `leverFor()`, existing findings builder | Unmeasured branch removed from the enum; its rows fall through to Nothing flagged (§5.1) |
| Cost total headroom | `Σ leverFor(n)` over steps clearing `COST_LEVER_SHARE` | new sum, no new per-row arithmetic (decision 38 §2.1) |
| Oversight C1/C2/C3 | new pure function generalizing `reachesOutputUnchecked` from `agent`-only to every work step (`agent`/`augmented`/`tool`/`gate`), over flow edges only (decision 29's exclusion rule) | decision 38 §2.2 |
| Step × mark matrix rows | `rankNodes()` — same ordering function the ledger already uses | pure, no mutation |
| Flow strip counts | `computeHandoffsPickups()`, existing off-flow tally | already computed, currently rendered in the process header only |
| Gaps groups | existing per-step "no reasoning"/"€0 priced" flags, `boardUnidentifiedNoteHtml()`'s count, existing structural flags (dead end/orphan/no output), existing missing-`purpose` check | pure regrouping, no new predicate except the reuse of the tool-board's existing count in a new place |
| Deepdive switching | plain `hidden` toggle + `aria-pressed`, no routing, no `setView()` involvement | §4 |

**Seam discipline, unchanged from `08-analysis-view.md` §8.2:** everything under `#analysisView`
remains a pure read. Nothing in this spec calls `pushUndo()`, `persist()`, `renderNodes()`, or
`autoLayout()`. The matrix and every deepdive are click-to-jump only, same as today's ledger.

**Rendering approach:** plain HTML, same convention as `08` §8.1 (no SVG, no new chart component)
— the matrix is a `<table>`, the strip cards are `<button>`s, nothing here needs a canvas or an
SVG layer.

---

## 12. Crawl slice vs. deferred

### This spec's slice (BL-012a + BL-012b, both approved)

1. Axis strip: four cards, fixed order, counts + caveat + flagged line each (§3).
2. Deepdive switcher, default Cost (§4).
3. Cost deepdive: today's ledger + findings, Unmeasured removed from the category enum, legend
   text fixed, risk marks optionally shown on lever rows (§5).
4. Oversight deepdive: C1/C2/C3 findings + step × mark matrix (§6).
5. Flow card with placeholder-only deepdive (§7).
6. Gaps deepdive: grouped gap list (§8).
7. Rules footer edits (§9).

### Not in this slice, and not designed here

- Flow's real deepdive (F2 longest-chain list, F3 rate-mismatch findings, `RATE_MISMATCH_RATIO`)
  — BL-012c, deferred by Kimmo, pending review of slices 1–2 in use.
- Any change to Compare view's own three-band vocabulary (decision 38 §4.4 leaves this
  unreconciled on purpose).
- Anything from decision 38 §5's "explicitly not now" list (new schema fields, a format bump, a
  real time axis, quality/defect data, an in-product model call, stored analysis).

---

## Report back

- **File**: `docs/design/ux/16-analysis-axes.md` (this file). No mockup HTML built this round —
  the layout reuses enough of `08-analysis-view.html`'s existing conventions (card shapes,
  `.finding-card`, click-to-jump) that a fresh mockup would mostly repeat it; recommend `data`
  build straight from this spec and flag anything that reads wrong once real numbers are in it,
  same as `08` invited.
- **Naming decided**: Coverage → **Oversight** (avoids both the BL-010 "assurance" collision and
  a second, unflagged collision with "coverage" as a completeness-percentage word);
  Completeness → **Gaps** (concrete and countable, doesn't invite a grade reading the caveat line
  would otherwise have to talk the reader out of). Fixed order: **Cost · Oversight · Flow ·
  Gaps.**
- **Shape of the page**: process header (unchanged) → axis strip (new, four small cards, no bars)
  → one deepdive panel, default Cost → static rules footer (trimmed). The undivided findings list
  and the standalone data-gap banner both stop existing as always-rendered blocks; their content
  now lives inside the axis it belongs to, behind that axis's card.
- **Smallest shippable slice I recommend**: build the strip and the Cost deepdive first (§3, §5) —
  it's the axis strip's frame plus a relabel of code that already exists, and proves the "shorter
  than today" acceptance test in isolation before Oversight's genuinely new claim (§6) is added on
  top. Flow's placeholder card (§7) is nearly free and can ship alongside either half. Gaps (§8)
  can land last — it's a pure regrouping with no new predicate, the lowest-risk piece of the
  whole slice.
