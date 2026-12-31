# 24 — Wording and legend pass for decision 52: a person before the harm

> Owner: belle · Status: **spec only, ready for `data`** · Date: 2026-09-28
> Answers: `docs/design/decisions/52-oversight-before-the-effect.md` §6 (the brief this file is).
> Binding on this file: decision 52 in full — the four-mark timing table (§1), the four run-time
> states `earlier | self | both | none` and the three output-time states
> `output node | none | no output` (§2), the worked examples on the Scrum seed and the trial
> document (§4), and the acceptance criteria (§5). This spec does not reopen any of that; it sets
> the strings and the two new matrix columns' shape, nothing else. No code is written or edited
> here, and nothing here authorizes a schema, formula, category, or `format` change — decision 52
> §4 ("Blast radius") already rules all of that out.
>
> Reads: decision 52 in full · `AGENTS.md` → Analysis view → "Risks, oversight and gaps section" ·
> `docs/design/ux/22-analysis-overview.md` §4 (today's lane legend and caveat) ·
> `docs/design/ux/16-analysis-axes.md` §6 (today's C1/C2/C3 copy and matrix, which this supersedes
> in part) · `docs/design/ux/11-risk-marks.md` (mark display labels, the "shape not colour" rule) ·
> `docs/design/decisions/51-cycles-as-rework-shipped.md` (back-edges, which every walk here reads).

---

## 0. House rules this pass has to hold (decision 52 §6's constraints, restated so every string
below is checked against them)

- **Names the fact and stops.** No sentence recommends, suggests, or implies a fix.
- **"This step" must never read as equal to "earlier."** The two are different facts (the step's
  own doer vs. someone upstream) and the wording has to keep them visibly different words, not two
  phrasings of the same idea.
- **Never use "checked," "safe," "covered," "approved," or "reviewed"** for a structural fact — the
  graph can't see what a person looked at, only that a person sits on a path.
- **Never use "prevent," "too late," or any recommendation.**
- **No colour, anywhere in this pass.** Every state below is told apart by words or shape, never
  by colour alone.
- **Absent means not stated, never safe** — carried over from decision 26 and still true of every
  mark referenced here.

One word already in the live UI breaks the first rule above and has to go as part of this pass
even though it wasn't named in the ask: the lane chart's existing per-row note, **"N unchecked,"**
uses a banned word. See §5.

---

## 1. C1 — the run-time sentence, its optional clause, and the customer-facing sentence

One card per step that fails at least one of its own marks' tests (decision 52 §1/§3). A card can
carry up to two sentences: the run-time sentence (covers `money`/`irreversible`/`personal-data`),
and the customer-facing sentence — each only when that test actually fails on this step.

### 1.1 Run-time sentence (money, irreversible, personal data)

```
{step} is marked {failing run-time marks, canonical order, comma-joined, lowercase}. For
{this mark / these marks} the tool looks for a person before the step runs, and at least one
path into it has none.
```

- List **only the run-time marks that failed their own test**, not every mark the step carries —
  if the step is also marked `customer-facing` and that test passes, `customer-facing` is not
  named here (AC 8: "names only the marks that failed").
- Singular/plural: one failing mark → "For this mark the tool looks for a person before the step
  runs, and at least one path into it has none." Two or three → "For these marks…".
- Marks render as plain lowercase words in canonical order (`money`, `irreversible`,
  `personal-data` displayed as **personal data**), comma-separated, matching the existing
  convention for the customer-facing sentence and ux/16 §6.2's copy notes — not as
  `.tag-riskmark` badges inline in a sentence.
- **Worked, one mark:** *"Promote build to production is marked irreversible. For this mark the
  tool looks for a person before the step runs, and at least one path into it has none."*
- **Worked, two marks:** *"Schema change applied straight to production Supabase is marked
  irreversible, personal data. For these marks the tool looks for a person before the step runs,
  and at least one path into it has none."* (Not fired on the trial document — see §7 — shown only
  to demonstrate the plural form.)

### 1.2 Optional "comes after it" clause

Shown only when the step has a person **after** it on some forward path (the run-time test still
fails regardless — a person after the effect doesn't change the verdict, decision 52 §1's whole
point):

```
{after} comes after it, once it has run.
```

- `{after}` is the first `gate`/`augmented` step reached over forward flow edges (F), in document
  edge order — decision 52 §3's own rule, unchanged.
- This is the sentence decision 52's Finding names as "the one the trial needed" (§0 of the
  decision). It states a fact about sequence, not a verdict — it does not say the after-step "fixes
  nothing" or "doesn't count"; it just names what's downstream and when.
- **Worked (the regression fixture, decision 52 AC 7):** *"Apply migration is marked irreversible.
  For this mark the tool looks for a person before the step runs, and at least one path into it
  has none. Eyeball comes after it, once it has run."*

### 1.3 Customer-facing sentence (unchanged wording, per decision 52 §3 — kept here for completeness since it sits in the same card)

```
{step} is marked customer-facing, and its result reaches {output} with no person on the path.
```

No "comes after it" clause on this sentence — its own test already asks "is anyone between here
and the output," so there is nothing upstream-vs-downstream left to add.

- **Worked (Scrum seed):** *"Promote build to production is marked customer-facing, and its result
  reaches Increment with no person on the path."*
- **Worked (trial document):** *"Vercel builds main and deploys to production is marked
  customer-facing, and its result reaches Change live on hubv01 — nothing watching it with no
  person on the path."*

### 1.4 Card assembly rule

If both the run-time test and the customer-facing test fail on the same step, both sentences
render in the same card, run-time sentence first (matching canonical mark order, since `money` and
`irreversible`/`personal-data` sort ahead of `customer-facing`), each ending on its own line. No
step ever produces two cards.

---

## 2. C2 and its two optional clauses

```
{k} of {n} risk-marked steps have a person where their marks need one: before the step for
money, irreversible and personal data, and before the output for customer-facing.
```

`n` counts **in-flow** marked steps only (off-flow marked steps are excluded from `n`, per §2
below). `k` counts the ones with no failing test.

**Optional clause 1** (shown only when `j` > 0 — steps whose run-time state is exactly `self`, not
`both`):

```
{j} of those rely on the person who carries out the step.
```

This is deliberately the only place `self` gets its own sentence — it names that the covering
person and the step's own doer are the same person, without using "same person" (that phrase and
its full consequence belong to BL-014e, not this decision — decision 52 §7.1/§8 Q2).

**Optional clause 2** (shown only when `m` > 0 — off-flow marked steps):

```
{m} more run off the flow, and the tool says nothing about them.
```

- **Worked (Scrum seed):** *"1 of 2 risk-marked steps have a person where their marks need one:
  before the step for money, irreversible and personal data, and before the output for
  customer-facing."* (On-call triage's state is `both`, not `self` alone, so clause 1 is silent;
  no off-flow marked steps exist on this document, so clause 2 is silent too.)
- **Worked (trial document):** identical sentence, same numbers (1 of 2) — see §7 for why the
  counts land the same despite different steps failing.

---

## 3. Section caveat and the gist line

### 3.1 Section caveat (today's text, per ux/22 §4 and ux/16 §6.1, currently: *"whether a person
sits between it and an output"*)

```
Reports what a step says it touches, and whether a person sits before the step runs (money,
irreversible, personal data) or before its result reaches an output (customer-facing). Absent
means not stated, never safe. It cannot tell whether that person actually checks this step's
work.
```

The middle sentence and the trailing "cannot tell whether… actually checks" sentence are unchanged
verbatim from today — only the first sentence's parenthetical split is new, naming both tests by
name rather than the single "between it and an output" phrasing that only ever described the
customer-facing test.

### 3.2 Gist line (today's text: *"reach an output with no person on the path"*)

```
{k} step{s} have no person where {its / their} mark{s} need{s} one.
```

- One step: *"1 step has no person where its mark needs one."*
- Several steps: *"3 steps have no person where their marks need one."*
- Zero: *"No step is missing a person where its marks need one."* — a genuine all-clear, worded to
  avoid "safe"/"clear"/"covered."

This is the "test-neutral phrasing" decision 52 §6 asks for — it covers both the run-time test and
the output-time test in one sentence without naming either, since the gist line's job is a single
headline count, not the per-mark detail (that lives in C1).

- **Worked (Scrum seed, after 52):** *"1 step has no person where its mark needs one."*
- **Worked (trial document, after 52):** *"1 step has no person where its mark needs one."*

---

## 4. Lane legend and hover text

### 4.1 Filled square ("!") — meaning changed

**Legend line:**
```
Filled square: risk-marked, no person where at least one of its marks needs one.
```

**Hover text (on the dot itself):**
```
{step} is marked {marks}. At least one of these marks has no person where it needs one —
before the step runs, or before its result reaches an output.
```

### 4.2 Hollow square — meaning changed to match

**Legend line:**
```
Hollow square: risk-marked, a person is where every mark needs one.
```

**Hover text:**
```
{step} is marked {marks}. Each of these marks has a person where it needs one.
```

### 4.3 New state: off-flow marked step

Decision 52 §2 fixes a vacuous-✓ bug: an off-flow marked step used to read as a hollow square
(nothing to walk, nothing found unchecked). It must now read as its own state, distinguishable
from both squares above and from the existing dashed-ring gap mark (§4.4) — this is new scope the
decision's Finding requires (§2: "Both now read 'off flow' and are counted apart") even though §6's
brief only named the filled/hollow hover text explicitly.

**Shape:** a dashed **square** (not the gap's dashed **ring** — square keeps it in the same visual
family as the two mark-timing states above it, ring stays reserved for "the step has a gap").
Evaluated **before** the filled/hollow test in the lane's first-match-wins order, so an off-flow
marked step never falls through into either square.

**Legend line:**
```
Dashed square: risk-marked, but runs off the flow. The tool makes no claim about it.
```

**Hover text:**
```
{step} is marked {marks} and runs off the flow. For marks on an off-flow step, the tool
makes no claim about a person before it or before an output.
```

### 4.4 Everything else in the legend — unchanged, restated for completeness

```
Dashed ring: this step has a gap (no reasoning, no by-hand minutes, or a tool step that
doesn't name its tool).
Amber ring: kept human by decision.
Amber dot: a person does this step.
Faint grey dot: nothing to report.
```

Order in the printed legend: filled square → hollow square → dashed square (off-flow mark, new) →
dashed ring (gap) → amber ring → amber dot → grey dot.

---

## 5. The per-row lane note — fixed in passing (banned word)

Today's per-row note under the lane chart reads **"N unchecked"** — "unchecked" is on the banned
list (§0). Replacement, matching the gist line's phrasing so the two never disagree:

```
{N} with no person where a mark needs one
```

Off-flow marked steps are never counted in this N (same exclusion as C2's `n` and the gist line).

---

## 6. The two new matrix columns

The single existing **"Person on path to output"** column splits in two. Both are filled for
**every** work-step row, marked or not (decision 52 §3), using plain text states — no colour, no
icon-only cell, satisfying decision 52 AC 11 by construction.

### 6.1 Column headers

```
Person before it runs
Person before an output
```

Chosen to mirror the sentence language in §1/§3.1 exactly ("before the step runs" / "before its
result reaches an output"), so a reader who has just read a C1 card recognizes the same two
phrases in the matrix without re-learning a third wording.

### 6.2 "Person before it runs" — cell states

| Wire state | Cell text |
|---|---|
| `earlier` | **Earlier step** |
| `self` | **This step** |
| `both` | **Both** |
| `none` | **None** |
| off-flow | **Off flow** |

"This step" (never "self," never "itself" alone) is the deliberate choice satisfying the
constraint that it must never read as equal to "Earlier step" — a reader scanning the column sees
four visibly different two/three-word phrases, not a term and its synonym.

### 6.3 "Person before an output" — cell states

| Wire state | Cell text |
|---|---|
| `output node found` | **Yes** |
| `none` (reaches an output, no person on the path) | **None** |
| `no output` (dead end — reaches no output at all) | **No output** |
| off-flow | **Off flow** |

"No output" is deliberately not folded into "None" — decision 52 §2's fix names this as its own
case (a step that reaches nothing is a structural gap, already named by the dead-end flag
elsewhere; the matrix should say what it found, not force a dead end to read the same as "reaches
an output but nobody's there").

### 6.4 Table caption (one line, under the matrix, per decision 52 §3)

```
Money, irreversible and personal data are read against "Person before it runs." Customer-facing
is read against "Person before an output."
```

### 6.5 What doesn't change

The matrix still doesn't highlight which column "counts" for a given row's marks — no shading, no
bold, nothing that turns the caption's rule into a per-row verdict. A row with `money` set and
`Person before it runs: None` reads exactly as plainly as a row with `customer-facing` set and
`Person before an output: Yes` — the caption is the only place the rule is stated, once.

---

## 7. `DOC_LEGEND` — the one-clause timing note

Appended to the existing `riskMarks` legend sentence (decision 26 §4.4's text), one clause, no
format change:

```
Money, irreversible and personal data take effect when the step runs; customer-facing when its
result reaches an output.
```

Per decision 52 AC 12, the in-file readme mirrors this if it restates marks at all; no other
document field changes.

---

## 8. Rendered result — Scrum SDLC baseline seed

| Step | Marks | Before it runs | Before an output | C1 fires |
|---|---|---|---|---|
| Promote build to production (tool) | customer-facing, irreversible | Earlier step | None | **Yes** — customer-facing only |
| On-call triage of production issues (gate) | irreversible, personal-data | Both | None | No |
| 5 off-flow ceremonies | — | Off flow | Off flow | No (off flow) |

**C1 card (one, only):**
> Promote build to production is marked customer-facing, and its result reaches Increment with no
> person on the path.

Irreversible does **not** get its own sentence on this card — its run-time test passes (Earlier
step: Release go/no-go), so decision 52's "names only the marks that failed" rule silences it.

**C2:**
> 1 of 2 risk-marked steps have a person where their marks need one: before the step for money,
> irreversible and personal data, and before the output for customer-facing.

**Gist:**
> 1 step has no person where its mark needs one.

**Per-row lane note, on Promote build to production:**
> 1 with no person where a mark needs one

**Matrix (marked/off-flow rows only, shown for illustration — every other work-step row is also
filled per §6, with whatever its own graph position produces):**

| Step | Money | Customer-facing | Irreversible | Personal data | Person before it runs | Person before an output | Kept human by decision |
|---|---|---|---|---|---|---|---|
| Promote build to production | · | ✓ | ✓ | · | Earlier step | None | — |
| On-call triage of production issues | · | · | ✓ | ✓ | Both | None | — |
| Refinement (off flow, unmarked) | · | · | · | · | Off flow | Off flow | — |

---

## 9. Rendered result — trial document (`trial-a-dev-baseline.json`)

Assuming decision 51 classifies `eyeball → build-cursor` and `aikido → frame-prompt` as the
back-edges (the author's stated intent, per decision 52 §4).

| Step | Marks | Before it runs | Before an output | C1 fires |
|---|---|---|---|---|
| Schema change applied straight to production Supabase (gate) | irreversible, personal-data | Both | Yes (via Builder eyeballs the result) | No |
| Vercel builds main and deploys to production (tool) | customer-facing | Earlier step | None | **Yes** — customer-facing only |
| Product spec written out (gate, off flow) | — | Off flow | Off flow | No (off flow) |

**C1 card (one, only):**
> Vercel builds main and deploys to production is marked customer-facing, and its result reaches
> Change live on hubv01 — nothing watching it with no person on the path.

**C2:**
> 1 of 2 risk-marked steps have a person where their marks need one: before the step for money,
> irreversible and personal data, and before the output for customer-facing.

**Gist:**
> 1 step has no person where its mark needs one.

**Per-row lane note, on Vercel builds main and deploys to production:**
> 1 with no person where a mark needs one

**Matrix (marked/off-flow rows, illustration):**

| Step | Money | Customer-facing | Irreversible | Personal data | Person before it runs | Person before an output | Kept human by decision |
|---|---|---|---|---|---|---|---|
| Schema change applied straight to production Supabase | · | · | ✓ | ✓ | Both | Yes | — |
| Vercel builds main and deploys to production | · | ✓ | · | · | Earlier step | None | — |
| Product spec written out (off flow) | · | · | · | · | Off flow | Off flow | — |

**What a reader now sees that they couldn't before:** the migration's row visibly separates
"Both" (a person is before it, and it's also a `gate`) from "Yes" (a person — Eyeball — is also
reachable before an output), where the old single column collapsed both facts into one ✓ credited
to Eyeball alone. Nothing here flags the migration (decision 52 ships as written, per Kimmo's
2026-09-28 call) — the same-person gap moves to BL-014e.

---

## 10. Regression fixture check (decision 52 AC 7), in this spec's final wording

`trigger → Build (agent) → Apply migration (tool, irreversible) → Eyeball (gate) → Live (output)`,
back-edge `Eyeball → Build` added:

> Apply migration is marked irreversible. For this mark the tool looks for a person before the
> step runs, and at least one path into it has none. Eyeball comes after it, once it has run.

Matrix row: **Before it runs: None · Before an output: Yes.**

With Apply migration changed to `gate`:

- Not C1.
- Matrix row: **Before it runs: This step · Before an output: Yes.**
- C2 gains one in its "rely on the person who carries out the step" clause: *"1 of {n} risk-marked
  steps have a person where their marks need one: before the step for money, irreversible and
  personal data, and before the output for customer-facing. 1 of those rely on the person who
  carries out the step."*

---

## 11. Smallest shippable slice

All of the above is one slice — it's a wording/legend/matrix-column change over a graph test
decision 52 already fully specifies (§1, §2, §5 of that decision), with no new UI surface, no new
interaction, no schema change. `data` builds decision 52's functions
(`personBeforeState`, the revised `firstUncheckedOutput`, `oversightFails`) and drops these exact
strings in at the six call sites named in decision 52 §5 (AC 1, 4, 5, 6, 12): the Risks legend
line naming `MARK_TIMING`, the C1 card template, C2's sentence + two optional clauses, the section
caveat, the gist line, the lane legend/hover text (including the new off-flow dashed-square state,
§4.3), the per-row lane note's word fix (§5), the two matrix columns and their caption, and the
`DOC_LEGEND` clause. Nothing here is separable into a smaller slice than decision 52's own crawl
slice already is.

## Question for Kimmo

None. Decision 52 §8 already resolved both open questions (`money` read at run time; ship as
written, same-person gap to BL-014e), and everything this pass adds (the off-flow dashed-square
lane state, §4.3; the "N unchecked" word fix, §5) is a direct, non-discretionary consequence of
decision 52's own Finding and AC 9 — not a new call this spec is introducing on its own.
